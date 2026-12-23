const env = require('../config/env');

function errorHandler(err, req, res, next) {
  console.error('[SERVER ERROR]:', err);

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    // Show the actual reason (which field and why) instead of a bare "Validation Error"
    return res.status(400).json({ message: `Please check your details: ${messages.join(' ')}`, errors: messages });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ message: `Invalid ID format: ${err.value}` });
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return res.status(409).json({ message: `Duplicate value entered for ${field}.` });
  }

  if (err.message && err.message.includes('Invalid file type')) {
    return res.status(400).json({ message: err.message });
  }

  const statusCode = err.status || err.statusCode || (res.statusCode && res.statusCode !== 200 ? res.statusCode : 500);
  // Never echo internal error details (DB/driver messages, paths) to clients in production
  const hideDetails = statusCode >= 500 && env.NODE_ENV === 'production';
  res.status(statusCode).json({
    message: hideDetails ? 'Internal Server Error' : err.message || 'Internal Server Error',
  });
}

module.exports = errorHandler;
