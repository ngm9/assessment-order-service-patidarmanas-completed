function requestLogger(req, res, next) {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(
      `[request] ${req.method} ${req.originalUrl} status=${res.statusCode} duration=${duration}ms`
    );
  });

  next();
}

function errorHandler(err, req, res, next) {
  console.error('Unhandled error:', err);
  if (res.headersSent) {
    return next(err);
  }
  res.status(500).json({ error: 'Internal Server Error' });
}

module.exports = {
  requestLogger,
  errorHandler
};
