const express = require('express');
const { Order, OrderProcessingLog } = require('../models/models');
const { validateCreateOrder } = require('../schemas/schemas');

const router = express.Router();

// List orders with pagination and projection
router.get('/orders', async (req, res, next) => {
  try {
    const status = req.query.status;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    let query = {};
    if (status) {
      query.status = status.toUpperCase();
    }

    const [orders, totalCount] = await Promise.all([
      Order.find(query)
        .select('userId status totalAmount items createdAt metadata')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(query)
    ]);

    const result = orders.map((order) => ({
      id: order._id,
      userId: order.userId,
      status: order.status,
      totalAmount: order.totalAmount,
      itemCount: order.items ? order.items.length : 0,
      createdAt: order.createdAt,
      metadata: order.metadata
    }));

    res.json({ data: result, count: result.length, total: totalCount, page, limit });
  } catch (err) {
    next(err);
  }
});

// Summary endpoint using MongoDB aggregation (must be before /:id route)
router.get('/orders/pending/summary', async (req, res, next) => {
  try {
    const results = await Order.aggregate([
      { $match: { status: 'PENDING' } },
      {
        $group: {
          _id: '$userId',
          count: { $sum: 1 },
          totalAmount: { $sum: '$totalAmount' }
        }
      }
    ]);

    const summary = { count: 0, totalAmount: 0, byUser: {} };
    for (const r of results) {
      summary.count += r.count;
      summary.totalAmount += r.totalAmount;
      summary.byUser[r._id] = { count: r.count, totalAmount: r.totalAmount };
    }

    res.json(summary);
  } catch (err) {
    next(err);
  }
});

// Fetch a single order with its processing history
router.get('/orders/:id', async (req, res, next) => {
  try {
    const id = req.params.id;

    const order = await Order.findById(id).lean();
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const logs = await OrderProcessingLog.find({ orderId: String(order._id) })
      .sort({ createdAt: 1 })
      .lean();

    res.json({
      id: order._id,
      userId: order.userId,
      status: order.status,
      totalAmount: order.totalAmount,
      items: order.items,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      logs
    });
  } catch (err) {
    next(err);
  }
});

// Orders for a specific user with pagination
router.get('/users/:userId/orders', async (req, res, next) => {
  try {
    const userId = req.params.userId;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const query = { userId };

    const [userOrders, totalCount] = await Promise.all([
      Order.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Order.countDocuments(query)
    ]);

    res.json({ data: userOrders, count: userOrders.length, total: totalCount, page, limit });
  } catch (err) {
    next(err);
  }
});

// Simple order creation endpoint with validation
router.post('/orders', async (req, res, next) => {
  try {
    const { error, value } = validateCreateOrder(req.body);
    if (error) {
      return res.status(400).json({ error: error.details.map((d) => d.message).join(', ') });
    }

    const newOrder = await Order.create(value);
    res.status(201).json({ id: newOrder._id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
