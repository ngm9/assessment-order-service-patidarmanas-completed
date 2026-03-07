const mongoose = require('../database');

const { Schema } = mongoose;

// Subtly inefficient: userId is a string, not an ObjectId reference.
// No explicit indexes even though queries often filter on status and createdAt.
const OrderSchema = new Schema(
  {
    userId: { type: String, required: true },
    status: { type: String, default: 'PENDING' },
    totalAmount: { type: Number, required: true },
    items: [
      {
        assessmentId: { type: String, required: true },
        title: { type: String, required: true },
        price: { type: Number, required: true },
        category: { type: String },
        metadata: { type: Schema.Types.Mixed }
      }
    ],
    metadata: { type: Schema.Types.Mixed },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
  },
  {
    collection: 'orders'
  }
);

OrderSchema.index({ status: 1, createdAt: -1 });
OrderSchema.index({ userId: 1, createdAt: -1 });

const OrderProcessingLogSchema = new Schema(
  {
    orderId: { type: String, required: true },
    fromStatus: { type: String },
    toStatus: { type: String },
    note: { type: String },
    createdAt: { type: Date, default: Date.now }
  },
  {
    collection: 'order_processing_logs'
  }
);

OrderProcessingLogSchema.index({ orderId: 1, createdAt: 1 });

const Order = mongoose.model('Order', OrderSchema);
const OrderProcessingLog = mongoose.model('OrderProcessingLog', OrderProcessingLogSchema);

module.exports = {
  Order,
  OrderProcessingLog
};
