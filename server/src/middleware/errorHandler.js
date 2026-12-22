const { ApiError } = require('../utils/ApiError');

function notFound(req, res, next) {
  next(new ApiError(404, 'NOT_FOUND', `Route not found: ${req.method} ${req.originalUrl}`));
}

function normalizeError(err) {
  if (err instanceof ApiError) return err;

  if (err.name === 'ValidationError' && err.errors) {
    const message = Object.values(err.errors)
      .map((e) => e.message)
      .join(', ');
    return new ApiError(400, 'VALIDATION_ERROR', message || 'Validation failed');
  }

  if (err.name === 'CastError') {
    return new ApiError(400, 'INVALID_ID', `Invalid ${err.path}: ${err.value}`);
  }

  // Malformed JSON body or oversized payload from body-parser
  if (err.type === 'entity.parse.failed') {
    return new ApiError(400, 'INVALID_JSON', 'Request body is not valid JSON');
  }
  if (err.type === 'entity.too.large') {
    return new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
  }

  return null;
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const known = normalizeError(err);
  const isProd = process.env.NODE_ENV === 'production';

  const statusCode = known ? known.statusCode : 500;
  const code = known ? known.code : 'INTERNAL_ERROR';
  const message = known
    ? known.message
    : isProd
      ? 'Internal server error'
      : err.message || 'Internal server error';

  if (statusCode >= 500) {
    console.error(err);
  }

  const error = { code, message };
  if (!isProd) error.stack = err.stack;

  res.status(statusCode).json({ success: false, error });
}

module.exports = { notFound, errorHandler };
