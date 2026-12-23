const { rateLimit } = require('express-rate-limit');
const { ApiError } = require('../utils/ApiError');

// 20 scans per 15 minutes per IP.
const scanLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res, next) =>
    next(new ApiError(429, 'RATE_LIMITED', 'Too many scans, please try again in a few minutes')),
});

// 10 login/register attempts per 15 minutes per IP (one shared counter for both).
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res, next) =>
    next(new ApiError(429, 'RATE_LIMITED', 'Too many attempts, please try again in a few minutes')),
});

module.exports = { scanLimiter, authLimiter };
