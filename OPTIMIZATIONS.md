# Performance Optimizations

This document details the performance issues identified in the assessment order service and the fixes applied.

---

## 1. MongoDB Indexes (src/models/models.js)

**Problem:** No indexes existed on frequently queried fields. Every query resulted in a full collection scan (COLLSCAN) across all 2000+ documents.

**Fix:** Added compound indexes aligned with actual query patterns:

| Index | Supports |
|---|---|
| `{ status: 1, createdAt: -1 }` on `orders` | List orders by status, pending summary, background worker |
| `{ userId: 1, createdAt: -1 }` on `orders` | User-specific order listings |
| `{ orderId: 1, createdAt: 1 }` on `order_processing_logs` | Log lookup for single order detail |

**Result:** All queries now use IXSCAN. Docs examined equals docs returned (e.g., 20 examined for 20 returned, instead of scanning all 2000).

---

## 2. GET /api/orders (src/routes/api.js)

**Problems:**
- Used `RegExp(status, 'i')` for status filtering — prevents index usage and allows unintended partial matches
- Fetched all fields (including large `items` arrays and `metadata` blobs) then trimmed in memory
- No pagination — returned entire collection in one response

**Fixes:**
- Exact string match with `status.toUpperCase()`
- Added `.select()` projection to fetch only needed fields
- Added `.lean()` for faster deserialization (skips Mongoose hydration)
- Added `page`/`limit` query params with `skip/limit` for pagination
- Parallel `countDocuments()` call for total count

---

## 3. GET /api/orders/:id (src/routes/api.js)

**Problem:** N+1 query pattern — fetched ALL processing logs with `OrderProcessingLog.find({})` then filtered in memory by `orderId`.

**Fix:** Direct query with `OrderProcessingLog.find({ orderId })` using the new index, plus `.lean()`.

**Result:** Examines only the logs for that specific order (e.g., 3 docs) instead of scanning the entire logs collection.

---

## 4. GET /api/users/:userId/orders (src/routes/api.js)

**Problem:** Fetched ALL orders with `Order.find({})` then filtered in memory with `.filter(o => o.userId === userId)`.

**Fix:** Direct query with `Order.find({ userId })` using the compound index, plus pagination and `.lean()`.

---

## 5. GET /api/orders/pending/summary (src/routes/api.js)

**Problems:**
- Loaded all PENDING order documents into memory
- Computed aggregates (count, totalAmount, grouped by user) in application code using `.reduce()`
- Route was registered after `/orders/:id`, so `"pending"` could be captured as an `:id` param

**Fixes:**
- Replaced with MongoDB aggregation pipeline: `$match` + `$group`
- Database does all the computation and returns only the small grouped result
- Moved route definition before the `/:id` route to ensure correct matching

---

## 6. Request Logger Middleware (src/middleware/middleware.js)

**Problem:** Computed a SHA1 hash of the request body on every single request, including GETs with empty bodies. Unnecessary CPU overhead.

**Fix:** Removed the `crypto` import and hash computation. The logger now only records method, URL, status, and duration.

---

## 7. Background Polling Worker (src/utils/helpers.js)

**Problems:**
- **Memory leak:** `processingBuffer` array grew unboundedly — every poll cycle appended orders but never cleared them
- **Redundant work:** Re-iterated over already-completed orders in the buffer every cycle
- **No batching:** Individual `order.save()` and `OrderProcessingLog.create()` calls in a loop (2N database operations per cycle)
- **No concurrency guard:** If processing took longer than the 2s interval, multiple overlapping cycles would run simultaneously
- **Aggressive polling:** 2-second interval created unnecessary database pressure

**Fixes:**
- Removed the persistent buffer entirely — no in-memory accumulation
- Added `isProcessing` flag to prevent overlapping poll cycles
- Fetch only `_id` and `status` fields with `.select('_id status').lean()`
- Process in bounded batches of 100 with `.limit(BATCH_SIZE)`
- Replaced per-order saves with `Order.updateMany()` (1 bulk update)
- Replaced per-order log creation with `OrderProcessingLog.insertMany()` (1 bulk insert)
- Increased poll interval from 2s to 5s

**Result:** 2 database operations per cycle instead of 2N. Stable memory usage over time.

---

## Performance Results

### API Latency (measured on server, 5 runs each)

| Endpoint | Avg Latency |
|---|---|
| `GET /api/orders?limit=20` | ~20ms |
| `GET /api/orders?status=COMPLETED` | ~10ms |
| `GET /api/orders/pending/summary` | ~6ms |
| `GET /api/orders/:id` | ~9ms |
| `GET /api/users/user-1/orders` | ~13ms |

### MongoDB Query Plans (via explain())

| Query | Plan | Index Used | Docs Examined | Docs Returned |
|---|---|---|---|---|
| Orders by status + sort | IXSCAN > FETCH > LIMIT | `status_1_createdAt_-1` | 20 | 20 |
| User orders + sort | IXSCAN > FETCH > LIMIT | `userId_1_createdAt_-1` | 20 | 20 |
| Order logs by orderId | IXSCAN > FETCH | `orderId_1_createdAt_1` | 3 | 3 |
| Pending summary aggregation | IXSCAN > FETCH > GROUP | `status_1_createdAt_-1` | 0* | 0* |

*All PENDING orders had already been processed by the worker at the time of measurement.

---

## Files Changed

| File | Changes |
|---|---|
| `src/models/models.js` | Added 3 compound indexes |
| `src/routes/api.js` | Fixed all 4 query endpoints (pagination, projection, aggregation, route order) |
| `src/utils/helpers.js` | Rewrote background worker (batching, no memory leak, concurrency guard) |
| `src/middleware/middleware.js` | Removed unnecessary SHA1 hash computation |
