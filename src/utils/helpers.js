const POLL_INTERVAL_MS = 2000;

// Subtle inefficiencies:
// - Uses a growing in-memory buffer that is never cleared, causing memory growth.
// - Re-reads and re-processes orders that may have already been processed.
// - Performs many separate writes instead of batching.
const processingBuffer = [];

async function pollAndProcessOrders(Order, OrderProcessingLog) {
  const pendingOrders = await Order.find({ status: 'PENDING' });

  // Append to buffer without clearing previous entries
  processingBuffer.push(...pendingOrders);

  for (const order of processingBuffer) {
    if (order.status === 'PENDING') {
      const previousStatus = order.status;
      order.status = 'COMPLETED';
      order.updatedAt = new Date();
      await order.save();

      await OrderProcessingLog.create({
        orderId: String(order._id),
        fromStatus: previousStatus,
        toStatus: order.status,
        note: 'Auto-processed by polling worker',
        createdAt: new Date()
      });
    }
  }
}

function startOrderPollingWorker(Order, OrderProcessingLog) {
  // Fire and forget interval; no backpressure or concurrency control
  setInterval(() => {
    pollAndProcessOrders(Order, OrderProcessingLog).catch((err) => {
      console.error('Error in order polling worker:', err.message);
    });
  }, POLL_INTERVAL_MS);
}

module.exports = {
  startOrderPollingWorker
};
