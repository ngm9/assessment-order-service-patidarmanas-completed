const crypto = require('crypto');

// Subtle inefficiency: logs and computes a hash of the body on every request, even GET
async function requestLogger(req, res, next) {
  const start = Date.now();

  // Stringify body even when empty; hash computation is unnecessary but small
  const bodyString = JSON.stringify(req.body || {});
  const hash = crypto.createHash('sha1').update(bodyString).digest('hex');

  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(
      `[request] ${req.method} ${req.originalUrl} status=${res.statusCode} duration=${duration}ms bodyHash=${hash}`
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
