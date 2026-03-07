const express = require('express');
const { Order, OrderProcessingLog } = require('../models/models');
const { validateCreateOrder } = require('../schemas/schemas');

const router = express.Router();

// List orders - intentionally returns all orders without pagination and does extra in-memory processing
router.get('/orders', async (req, res, next) => {
  try {
    const status = req.query.status;

    let query = {};
    if (status) {
      // Subtle inefficiency: allow partial matches instead of exact filter
      query.status = new RegExp(status, 'i');
    }

    const orders = await Order.find(query).sort({ createdAt: 1 });

    // Additional in-memory mapping of full documents instead of projecting only needed fields
    const result = orders.map((order) => ({
      id: order._id,
      userId: order.userId,
      status: order.status,
      totalAmount: order.totalAmount,
      itemCount: order.items ? order.items.length : 0,
      createdAt: order.createdAt,
      metadata: order.metadata
    }));

    res.json({ data: result, count: result.length });
  } catch (err) {
    next(err);
  }
});

// Fetch a single order with its processing history, implemented in a way that can trigger N+1 patterns
router.get('/orders/:id', async (req, res, next) => {
  try {
    const id = req.params.id;

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // N+1-style: query logs separately and then filter in memory
    const allLogs = await OrderProcessingLog.find({});
    const logs = allLogs
      .filter((log) => log.orderId === String(order._id))
      .sort((a, b) => a.createdAt - b.createdAt);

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

// Orders for a specific user - no pagination and redundant work
router.get('/users/:userId/orders', async (req, res, next) => {
  try {
    const userId = req.params.userId;

    // Subtle inefficiency: query all orders and then filter in memory
    const allOrders = await Order.find({});
    const userOrders = allOrders.filter((order) => order.userId === userId);

    res.json({ data: userOrders, count: userOrders.length });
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

// Summary endpoint that stresses both API and DB when there are many PENDING orders
router.get('/orders/pending/summary', async (req, res, next) => {
  try {
    const allPending = await Order.find({ status: 'PENDING' });

    // Subtle inefficiency: compute aggregates in application code instead of using database capabilities
    const summary = allPending.reduce(
      (acc, order) => {
        acc.count += 1;
        acc.totalAmount += order.totalAmount || 0;
        if (!acc.byUser[order.userId]) {
          acc.byUser[order.userId] = { count: 0, totalAmount: 0 };
        }
        acc.byUser[order.userId].count += 1;
        acc.byUser[order.userId].totalAmount += order.totalAmount || 0;
        return acc;
      },
      { count: 0, totalAmount: 0, byUser: {} }
    );

    res.json(summary);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
