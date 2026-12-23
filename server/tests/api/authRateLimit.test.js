// Uses the real authLimiter (not mocked). Requests are deliberately invalid so they are
// rejected by validation without touching the database; the limiter still counts them.
require('../helpers/auth'); // sets JWT_SECRET

const request = require('supertest');
const { app } = require('../../src/app');

const badLogin = () => request(app).post('/api/auth/login').send({});
const badRegister = () => request(app).post('/api/auth/register').send({});

test('login and register share a limit of 10 requests per 15 minutes per IP', async () => {
  for (let i = 0; i < 6; i++) {
    const res = await badLogin();
    expect(res.status).toBe(400);
  }
  for (let i = 0; i < 4; i++) {
    const res = await badRegister();
    expect(res.status).toBe(400);
  }

  const blockedRegister = await badRegister();
  expect(blockedRegister.status).toBe(429);
  expect(blockedRegister.body).toMatchObject({
    success: false,
    error: { code: 'RATE_LIMITED', message: expect.any(String) },
  });

  const blockedLogin = await badLogin();
  expect(blockedLogin.status).toBe(429);
  expect(blockedLogin.body.error.code).toBe('RATE_LIMITED');
});

test('the scan routes are not affected by the auth limit', async () => {
  // Without a token this is a 401 from requireAuth, not a 429 from the auth limiter.
  const res = await request(app).get('/api/projects');
  expect(res.status).toBe(401);
});
