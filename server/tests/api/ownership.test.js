jest.mock('../../src/services/registryService');
jest.mock('../../src/middleware/rateLimiter', () => ({
  scanLimiter: (req, res, next) => next(),
  authLimiter: (req, res, next) => next(),
}));

const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { registerAndLogin } = require('../helpers/auth');
const { getManyPackages } = require('../../src/services/registryService');
const { app } = require('../../src/app');
const Project = require('../../src/models/Project');
const Scan = require('../../src/models/Scan');
const User = require('../../src/models/User');

const recent = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
const FRESH = { versions: ['1.0.0'], latest: '1.0.0', time: { '1.0.0': recent }, deprecated: {}, license: 'MIT' };

const PACKAGE_JSON = { dependencies: { fresh: '^1.0.0' } };

let mongod;
let alice;
let bob;

const as = (person, method, url) =>
  request(app)[method](url).set('Authorization', person.header);

const scanAs = (person, projectName = 'my-app') =>
  as(person, 'post', '/api/scans').send({ projectName, source: 'paste', packageJson: PACKAGE_JSON });

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Promise.all([User.init(), Project.init(), Scan.init()]);
  alice = await registerAndLogin(app);
  bob = await registerAndLogin(app);
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(() => {
  getManyPackages.mockImplementation(async (names) => new Map(names.map((n) => [n, FRESH])));
});

afterEach(async () => {
  jest.clearAllMocks();
  await Promise.all([Project.deleteMany({}), Scan.deleteMany({})]);
});

describe('projects belong to their owner', () => {
  test('a new project is owned by the user who scanned', async () => {
    const res = await scanAs(alice);

    const project = await Project.findById(res.body.data.project).lean();
    expect(String(project.owner)).toBe(alice.id);
  });

  test('GET /api/projects lists only the caller\'s projects', async () => {
    await scanAs(alice, 'alice-app');
    await scanAs(bob, 'bob-app');

    const forAlice = await as(alice, 'get', '/api/projects');
    const forBob = await as(bob, 'get', '/api/projects');

    expect(forAlice.body.data.map((p) => p.name)).toEqual(['alice-app']);
    expect(forBob.body.data.map((p) => p.name)).toEqual(['bob-app']);
  });

  test('two users can each have a project with the same name', async () => {
    const a = await scanAs(alice, 'my-app');
    const b = await scanAs(bob, 'my-app');

    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(a.body.data.project).not.toBe(b.body.data.project);
    expect(await Project.countDocuments({ name: 'my-app' })).toBe(2);
  });

  test('the same user scanning "MyApp" then "myapp" reuses one project', async () => {
    const first = await scanAs(alice, 'MyApp');
    const second = await scanAs(alice, 'myapp');

    expect(second.status).toBe(201);
    expect(second.body.data.project).toBe(first.body.data.project);
    expect(await Project.countDocuments({ owner: alice.id })).toBe(1);

    const project = await Project.findById(first.body.data.project).lean();
    expect(project.name).toBe('MyApp'); // keeps the name it was created with
  });

  test('the (owner, name) index is case-insensitive and unique per owner', async () => {
    await Project.create({ owner: alice.id, name: 'MyApp' });

    await expect(Project.create({ owner: alice.id, name: 'myapp' })).rejects.toMatchObject({
      code: 11000,
    });
    await expect(Project.create({ owner: bob.id, name: 'myapp' })).resolves.toBeDefined();
  });

  test('a project cannot be saved without an owner', async () => {
    await expect(Project.create({ name: 'orphan' })).rejects.toMatchObject({
      name: 'ValidationError',
    });
  });
});

describe('another user\'s data is a plain 404', () => {
  let scan;
  let projectId;

  beforeEach(async () => {
    const res = await scanAs(alice);
    scan = res.body.data;
    projectId = scan.project;
  });

  const expectNotFound = (res) => {
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  };

  test('GET /api/scans/:id', async () => {
    expect((await as(alice, 'get', `/api/scans/${scan._id}`)).status).toBe(200);
    expectNotFound(await as(bob, 'get', `/api/scans/${scan._id}`));
  });

  test('the 404 for someone else\'s scan is identical to the 404 for a scan that does not exist', async () => {
    const foreign = await as(bob, 'get', `/api/scans/${scan._id}`);
    const missing = await as(bob, 'get', `/api/scans/${new mongoose.Types.ObjectId()}`);

    expect(foreign.status).toBe(missing.status);
    expect(foreign.body.error.code).toBe(missing.body.error.code);
    expect(foreign.body.error.message).toBe(missing.body.error.message);
  });

  test('GET /api/projects/:id/scans', async () => {
    expect((await as(alice, 'get', `/api/projects/${projectId}/scans`)).status).toBe(200);
    expectNotFound(await as(bob, 'get', `/api/projects/${projectId}/scans`));
  });

  test('DELETE /api/projects/:id leaves the project and its scans untouched', async () => {
    expectNotFound(await as(bob, 'delete', `/api/projects/${projectId}`));

    expect(await Project.countDocuments({ _id: projectId })).toBe(1);
    expect(await Scan.countDocuments({ project: projectId })).toBe(1);

    const own = await as(alice, 'delete', `/api/projects/${projectId}`);
    expect(own.status).toBe(200);
  });

  test('GET /api/scans/compare for two of someone else\'s scans', async () => {
    const second = (await scanAs(alice)).body.data;

    const own = await as(alice, 'get', `/api/scans/compare?a=${scan._id}&b=${second._id}`);
    expect(own.status).toBe(200);

    expectNotFound(await as(bob, 'get', `/api/scans/compare?a=${scan._id}&b=${second._id}`));
  });

  test('GET /api/scans/compare with one own scan and one of someone else\'s', async () => {
    const bobScan = (await scanAs(bob, 'bob-app')).body.data;
    const aliceScan = scan;

    expectNotFound(
      await as(alice, 'get', `/api/scans/compare?a=${aliceScan._id}&b=${bobScan._id}`)
    );
    expectNotFound(
      await as(alice, 'get', `/api/scans/compare?a=${bobScan._id}&b=${aliceScan._id}`)
    );
  });

  test('compare still reports DIFFERENT_PROJECTS for two of the caller\'s own projects', async () => {
    const other = (await scanAs(alice, 'second-app')).body.data;

    const res = await as(alice, 'get', `/api/scans/compare?a=${scan._id}&b=${other._id}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('DIFFERENT_PROJECTS');
  });

  test('scanning a name another user already has creates a separate project', async () => {
    const res = await scanAs(bob, 'my-app');

    expect(res.body.data.project).not.toBe(projectId);
    // Alice's history is not changed by Bob's scan.
    const history = await as(alice, 'get', `/api/projects/${projectId}/scans`);
    expect(history.body.data).toHaveLength(1);
  });
});
