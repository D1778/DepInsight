// The real limiter (10 attempts per 15 minutes) is tested in authRateLimit.test.js.
jest.mock('../../src/middleware/rateLimiter', () => ({
  scanLimiter: (req, res, next) => next(),
  authLimiter: (req, res, next) => next(),
}));

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { createUser } = require('../helpers/auth'); // also sets JWT_SECRET for the tests
const { app } = require('../../src/app');
const User = require('../../src/models/User');

const VALID = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct-horse' };

const register = (body) => request(app).post('/api/auth/register').send(body);
const login = (body) => request(app).post('/api/auth/login').send(body);

let mongod;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await User.init();
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

afterEach(async () => {
  await User.deleteMany({});
});

describe('POST /api/auth/register', () => {
  test('creates the account and returns a token and the public user', async () => {
    const res = await register(VALID);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user).toEqual({
      id: expect.any(String),
      name: 'Ada Lovelace',
      email: 'ada@example.com',
    });

    const payload = jwt.verify(res.body.data.token, process.env.JWT_SECRET);
    expect(payload.sub).toBe(res.body.data.user.id);
    expect(payload.exp).toBeGreaterThan(payload.iat);
  });

  test('never returns the password or its hash', async () => {
    const res = await register(VALID);

    const text = JSON.stringify(res.body);
    expect(text).not.toContain('passwordHash');
    expect(text).not.toContain(VALID.password);
    expect(text).not.toContain('$2'); // bcrypt hashes start with $2a / $2b
  });

  test('stores a bcrypt hash (10 rounds), not the password', async () => {
    await register(VALID);

    const user = await User.findOne({ email: VALID.email }).select('+passwordHash');
    expect(user.passwordHash).not.toBe(VALID.password);
    expect(user.passwordHash).toMatch(/^\$2[aby]\$10\$/);
    expect(await bcrypt.compare(VALID.password, user.passwordHash)).toBe(true);
  });

  test('passwordHash is not loaded by default queries', async () => {
    await register(VALID);

    const user = await User.findOne({ email: VALID.email });
    expect(user.passwordHash).toBeUndefined();
    expect(JSON.stringify(user)).not.toContain('passwordHash');
  });

  test('trims and lowercases the email', async () => {
    const res = await register({ ...VALID, email: '  Ada@Example.COM ' });

    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe('ada@example.com');
  });

  test('409 EMAIL_TAKEN for a duplicate email, whatever its casing', async () => {
    await register(VALID);

    const same = await register(VALID);
    const upper = await register({ ...VALID, email: 'ADA@example.com' });

    for (const res of [same, upper]) {
      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toMatchObject({ code: 'EMAIL_TAKEN' });
    }
    expect(await User.countDocuments()).toBe(1);
  });

  test.each([
    ['name is missing', { name: undefined }],
    ['name is 1 character', { name: 'A' }],
    ['name is 51 characters', { name: 'x'.repeat(51) }],
    ['email is missing', { email: undefined }],
    ['email is not valid', { email: 'not-an-email' }],
    ['email has no domain dot', { email: 'ada@localhost' }],
    ['password is missing', { password: undefined }],
    ['password is 7 characters', { password: '1234567' }],
    ['password is not a string', { password: 12345678 }],
  ])('400 VALIDATION_ERROR when %s', async (_label, overrides) => {
    const res = await register({ ...VALID, ...overrides });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION_ERROR', message: expect.any(String) });
    expect(await User.countDocuments()).toBe(0);
  });

  test('accepts an 8 character password and a 50 character name', async () => {
    const res = await register({ ...VALID, name: 'x'.repeat(50), password: '12345678' });
    expect(res.status).toBe(201);
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await register(VALID);
  });

  test('returns a token and the public user', async () => {
    const res = await login({ email: VALID.email, password: VALID.password });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user).toEqual({
      id: expect.any(String),
      name: 'Ada Lovelace',
      email: 'ada@example.com',
    });
    expect(jwt.verify(res.body.data.token, process.env.JWT_SECRET).sub).toBe(
      res.body.data.user.id
    );
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  test('the email is case-insensitive', async () => {
    const res = await login({ email: 'ADA@EXAMPLE.COM', password: VALID.password });
    expect(res.status).toBe(200);
  });

  test('wrong password and unknown email give the identical 401 INVALID_CREDENTIALS', async () => {
    const wrongPassword = await login({ email: VALID.email, password: 'wrong-password' });
    const unknownEmail = await login({ email: 'nobody@example.com', password: VALID.password });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error).toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(unknownEmail.body.error.code).toBe(wrongPassword.body.error.code);
    expect(unknownEmail.body.error.message).toBe(wrongPassword.body.error.message);
  });

  test.each([
    ['email is missing', { password: 'whatever' }],
    ['password is missing', { email: 'ada@example.com' }],
    ['email is not a string', { email: 123, password: 'whatever' }],
  ])('400 VALIDATION_ERROR when %s', async (_label, body) => {
    const res = await login(body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/auth/me', () => {
  const me = (header) => {
    const req = request(app).get('/api/auth/me');
    return header ? req.set('Authorization', header) : req;
  };

  test('returns the current user for a token from register', async () => {
    const reg = await register(VALID);
    const res = await me(`Bearer ${reg.body.data.token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: { user: { id: reg.body.data.user.id, name: 'Ada Lovelace', email: 'ada@example.com' } },
    });
  });

  test('a token from login is accepted by a protected route', async () => {
    await register(VALID);
    const loggedIn = await login({ email: VALID.email, password: VALID.password });

    const res = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${loggedIn.body.data.token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: [] });
  });

  describe('401 UNAUTHORIZED', () => {
    let user;
    const sign = (payload, secret = process.env.JWT_SECRET, options = {}) =>
      jwt.sign(payload, secret, options);

    beforeEach(async () => {
      user = await createUser();
    });

    test.each([
      ['no Authorization header', () => undefined],
      ['a non-Bearer scheme', () => 'Basic abc123'],
      ['Bearer with no token', () => 'Bearer '],
      ['a malformed token', () => 'Bearer not.a.jwt'],
    ])('with %s', async (_label, header) => {
      const res = await me(header());

      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({
        success: false,
        error: { code: 'UNAUTHORIZED', message: expect.any(String) },
      });
    });

    test('with a token signed by a different secret', async () => {
      const res = await me(`Bearer ${sign({ sub: user.id }, 'some-other-secret')}`);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    test('with an expired token', async () => {
      const res = await me(`Bearer ${sign({ sub: user.id }, undefined, { expiresIn: -10 })}`);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    test('with a token whose user no longer exists', async () => {
      await User.deleteMany({});
      const res = await me(user.header);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    test('with a token whose subject is not an id', async () => {
      const res = await me(`Bearer ${sign({ sub: 'nope' })}`);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    test('with a token that has no subject', async () => {
      const res = await me(`Bearer ${sign({})}`);
      expect(res.status).toBe(401);
    });
  });
});

describe('route protection', () => {
  const someId = () => new mongoose.Types.ObjectId().toString();

  test.each([
    ['POST', () => '/api/scans'],
    ['GET', () => `/api/scans/${someId()}`],
    ['GET', () => `/api/scans/compare?a=${someId()}&b=${someId()}`],
    ['GET', () => '/api/projects'],
    ['GET', () => `/api/projects/${someId()}/scans`],
    ['DELETE', () => `/api/projects/${someId()}`],
  ])('%s %s needs a token', async (method, url) => {
    const res = await request(app)[method.toLowerCase()](url());

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('a protected route is checked for authentication before anything else', async () => {
    const res = await request(app).post('/api/scans').send({}); // would also fail validation

    expect(res.status).toBe(401);
  });

  test('the health check stays public', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { status: 'ok' } });
  });
});
