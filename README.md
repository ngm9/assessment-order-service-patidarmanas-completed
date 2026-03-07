# Task Overview

You are working on the backend of a proof-of-skills marketplace similar to Utkrusht, where candidates purchase and complete assessments. A Node.js Express service backed by MongoDB manages **assessment orders**, exposes REST APIs for querying them, and runs a background worker that periodically processes `PENDING` orders. The service is fully functional and passes basic correctness tests, but it exhibits subtle performance issues: under realistic traffic, API endpoints slow down, MongoDB CPU usage increases, and the Node.js process shows steadily growing memory usage over time. This task is **balanced** in focus: you are expected to reason about both MongoDB query behavior and Node.js API design to deliver intermediate-level performance improvements.

The existing implementation includes suboptimal query patterns, inefficient in-memory processing, and a background polling loop that stresses the database more than necessary. Your goal is to analyze how the current design interacts with MongoDB and the event loop and then refactor the code to preserve behavior while improving efficiency and scalability. You are not building a new API; you are optimizing an already working one.

---

## Objectives

- Analyze the current Node.js + MongoDB implementation and identify the main sources of API latency, excessive database load, and memory growth.
- Optimize MongoDB access patterns so that queries align with how the API and background worker actually read and write data, avoiding unnecessary full scans and redundant operations.
- Improve the performance of key REST endpoints by reducing redundant database calls, narrowing result sets, and avoiding heavy in-memory transformations for large datasets.
- Refine the background order-processing logic so that it remains correct but behaves more efficiently under load (e.g., less redundant work, better control over memory and CPU usage).
- Maintain or improve code readability and modularity while introducing performance optimizations that make sense for a production-oriented codebase.
- Ensure that after your changes, the API remains functionally equivalent (same endpoints, same responses for the same inputs), while being more responsive and resource-efficient.

---

## How to Verify

- Use a tool like Postman, curl, or a simple load-testing script to compare API response times before and after your changes, especially for endpoints that list or search orders (e.g., the endpoint returning many orders).
- Compare response times for endpoints that return summaries or statistics related to PENDING or recently processed orders.
- From a MongoDB client (mongosh, Compass), inspect slow or heavy queries using explain() before and after your changes to confirm that the database is doing less work for common requests.
- Check that frequently used queries no longer require scanning unnecessary documents or fields.
- Run the service for several minutes and observe logs and resource usage.
- Confirm that the background order-processing loop does not cause unbounded growth in memory or redundant re-processing of the same orders.
- Ensure that orders transition correctly from PENDING to COMPLETED and that related logs/records are still created as expected.
- Optionally monitor container or process-level CPU and memory usage (e.g., via docker stats or similar tools) to verify that the optimized version is more stable and less spiky under the same simulated load.
- Measurable success criteria include: reduced average response times for key endpoints, observable improvements in query plans and database workload, and more stable memory behavior over time without breaking functional behavior.

---

## Database Access

- **Host**: `<DROPLET_IP>`
- **Port**: `27017`
- **Database name**: `utkrusht`
- **Username**: `ut_user`
- **Password**: `ut_password`

---

## Helpful Tips

- Consider how the background order-processing loop interacts with MongoDB and whether it is reading or writing more data than is necessary for each cycle.
- Consider structuring Express layers so routing, controllers, services, and data access remain easy to reason about when you refactor for performance.
- Think about how asynchronous operations in the background worker and API handlers impact the event loop when they involve many concurrent database calls.
- Explore whether the API endpoints are fetching only the data actually needed for their responses or if they are over-fetching and then trimming in memory.
- Review how query patterns (filters, sorts, and joins/lookups) align with the way documents are modeled in MongoDB and how that impacts performance.
- Analyze whether any endpoints inadvertently trigger N+1 query patterns or repeatedly query related collections instead of using more efficient access patterns.
- Consider which fields are frequently used in filters and sorts and how that might influence indexing and schema choices.
- Explore resilience strategies for MongoDB access such as connection pooling tuning and defensive coding around long-running operations.
- Review how shared logic in helpers, middleware, or services might be reused or simplified to avoid redundant computation for each request.
- Analyze the trade-offs between doing work in the database versus doing work in application code when handling large result sets or complex transformations.

---

