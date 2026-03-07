const express = require('express');
const morgan = require('morgan');
const apiRouter = require('./routes/api');
const { requestLogger, errorHandler } = require('./middleware/middleware');
const { startOrderPollingWorker } = require('./utils/helpers');
const { Order, OrderProcessingLog } = require('./models/models');

const app = express();

app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));
app.use(requestLogger);

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api', apiRouter);

// Generic not found handler
app.use((req, res, next) => {
  res.status(404).json({ error: 'Not Found' });
});

// Central error handler
app.use(errorHandler);

// Start background polling worker for order processing
startOrderPollingWorker(Order, OrderProcessingLog);

module.exports = app;
