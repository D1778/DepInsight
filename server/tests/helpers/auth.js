// Shared by the API tests: tokens are signed with this secret.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-do-not-use-in-production';

const bcrypt = require('bcryptjs');
const User = require('../../src/models/User');
const { signToken } = require('../../src/services/authService');

let counter = 0;

// Creates a user straight in the database (a cheap hash keeps the tests fast) and
// returns it with a valid token and the matching Authorization header.
async function createUser(overrides = {}) {
  counter += 1;
  const user = await User.create({
    name: `Test User ${counter}`,
    email: `user${counter}@example.com`,
    passwordHash: await bcrypt.hash('password123', 4),
    ...overrides,
  });
  const token = signToken(user);
  return { id: String(user._id), email: user.email, token, header: `Bearer ${token}` };
}

module.exports = { createUser };
