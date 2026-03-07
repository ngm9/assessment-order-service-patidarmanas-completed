const POLL_INTERVAL_MS = 5000;
const BATCH_SIZE = 100;

let isProcessing = false;

async function pollAndProcessOrders(Order, OrderProcessingLog) {
  if (isProcessing) return;
  isProcessing = true;

  try {
    // Process in batches to limit memory usage
    const pendingOrders = await Order.find({ status: 'PENDING' })
      .select('_id status')
      .limit(BATCH_SIZE)
      .lean();

    if (pendingOrders.length === 0) return;

    const orderIds = pendingOrders.map((o) => o._id);
    const now = new Date();

    // Bulk update all pending orders to COMPLETED
    await Order.updateMany(
      { _id: { $in: orderIds }, status: 'PENDING' },
      { $set: { status: 'COMPLETED', updatedAt: now } }
    );

    // Bulk insert processing logs
    const logEntries = orderIds.map((id) => ({
      orderId: String(id),
      fromStatus: 'PENDING',
      toStatus: 'COMPLETED',
      note: 'Auto-processed by polling worker',
      createdAt: now
    }));

    await OrderProcessingLog.insertMany(logEntries);
  } finally {
    isProcessing = false;
  }
}

function startOrderPollingWorker(Order, OrderProcessingLog) {
  setInterval(() => {
    pollAndProcessOrders(Order, OrderProcessingLog).catch((err) => {
      console.error('Error in order polling worker:', err.message);
      isProcessing = false;
    });
  }, POLL_INTERVAL_MS);
}

module.exports = {
  startOrderPollingWorker
};
