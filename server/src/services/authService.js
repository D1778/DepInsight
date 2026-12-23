const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { ApiError } = require('../utils/ApiError');

const SALT_ROUNDS = 10;
// Compared against when the email is unknown, so a wrong email and a wrong
// password take about the same time and cannot be told apart.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', SALT_ROUNDS);

const normalizeEmail = (email) => String(email).trim().toLowerCase();

const emailTaken = () => new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists');

const toPublicUser = (user) => ({ id: String(user._id), name: user.name, email: user.email });

function signToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set');
  return jwt.sign({ sub: String(user._id) }, secret, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

async function register({ name, email, password }) {
  const normalized = normalizeEmail(email);
  if (await User.exists({ email: normalized })) throw emailTaken();

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  let user;
  try {
    user = await User.create({ name, email: normalized, passwordHash });
  } catch (err) {
    if (err.code === 11000) throw emailTaken(); // lost a race with the same email
    throw err;
  }

  return { token: signToken(user), user: toPublicUser(user) };
}

async function login({ email, password }) {
  const user = await User.findOne({ email: normalizeEmail(email) }).select('+passwordHash');
  const matches = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

  if (!user || !matches) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  return { token: signToken(user), user: toPublicUser(user) };
}

module.exports = { register, login, signToken, toPublicUser };
