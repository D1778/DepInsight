const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler } = require('../utils/asyncHandler');

const unauthorized = (message = 'Authentication required') =>
  new ApiError(401, 'UNAUTHORIZED', message);

// Expects "Authorization: Bearer <token>". Sets req.user = { id, name, email }.
const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw unauthorized();

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw unauthorized('Invalid or expired token');
  }

  if (!mongoose.isValidObjectId(payload.sub)) throw unauthorized('Invalid or expired token');

  // Loading the user means a token stops working once its account is gone.
  const user = await User.findById(payload.sub).lean();
  if (!user) throw unauthorized('Invalid or expired token');

  req.user = { id: String(user._id), name: user.name, email: user.email };
  next();
});

module.exports = { requireAuth };
