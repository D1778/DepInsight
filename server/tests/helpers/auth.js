// Shared by the API tests: tokens are signed with this secret.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-do-not-use-in-production';

const bcrypt = require('bcryptjs');
const request = require('supertest');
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

// Registers a user through the API and logs in with the same credentials, exactly as a
// client would. Returns the id, email, token and the Authorization header value.
async function registerAndLogin(app, overrides = {}) {
  counter += 1;
  const credentials = {
    name: `Test User ${counter}`,
    email: `api-user${counter}@example.com`,
    password: 'Password123!',
    ...overrides,
  };

  const registered = await request(app).post('/api/auth/register').send(credentials);
  if (registered.status !== 201) {
    throw new Error(`register failed with ${registered.status}: ${JSON.stringify(registered.body)}`);
  }

  const loggedIn = await request(app)
    .post('/api/auth/login')
    .send({ email: credentials.email, password: credentials.password });
  if (loggedIn.status !== 200) {
    throw new Error(`login failed with ${loggedIn.status}: ${JSON.stringify(loggedIn.body)}`);
  }

  const { token, user } = loggedIn.body.data;
  return { id: user.id, email: user.email, token, header: `Bearer ${token}` };
}

module.exports = { createUser, registerAndLogin };
