// No real network: the registry is replaced before anything requires the app.
jest.mock('../../src/services/registryService');
// The real limiter allows 20 scans per 15 minutes per IP, which this suite exceeds.
jest.mock('../../src/middleware/rateLimiter', () => ({
  scanLimiter: (req, res, next) => next(),
  authLimiter: (req, res, next) => next(),
}));

const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { getManyPackages } = require('../../src/services/registryService');
const { app } = require('../../src/app');
const Project = require('../../src/models/Project');
const Scan = require('../../src/models/Scan');
const User = require('../../src/models/User');
const { registerAndLogin } = require('../helpers/auth');

const recent = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

// Fake registry data, keyed by package name.
const REGISTRY = {
  fresh: { versions: ['1.0.0'], latest: '1.0.0', time: { '1.0.0': recent }, deprecated: {}, license: 'MIT' },
  behind: {
    versions: ['1.0.0', '2.0.0'],
    latest: '2.0.0',
    time: { '2.0.0': recent },
    deprecated: {},
    license: 'MIT',
  },
  'dev-tool': {
    versions: ['1.0.0', '1.3.0'],
    latest: '1.3.0',
    time: { '1.3.0': recent },
    deprecated: {},
    license: 'GPL-3.0',
  },
};

const PACKAGE_JSON = {
  dependencies: { fresh: '^1.0.0', behind: '^1.0.0', 'git-pkg': 'github:user/repo' },
  devDependencies: { 'dev-tool': '^1.0.0' },
};

const validBody = (overrides = {}) => ({
  projectName: 'my-app',
  source: 'paste',
  packageJson: PACKAGE_JSON,
  ...overrides,
});

let mongod;
let user;

// Every request is made as the same user, who registered and logged in through the API.
const as = (method, url) => request(app)[method](url).set('Authorization', user.header);
const postScan = (body) => as('post', '/api/scans').send(body);

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Promise.all([User.init(), Project.init(), Scan.init()]);
  user = await registerAndLogin(app);
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

beforeEach(() => {
  getManyPackages.mockImplementation(async (names) => {
    const map = new Map();
    for (const name of names) map.set(name, REGISTRY[name] || { notFound: true });
    return map;
  });
});

afterEach(async () => {
  jest.clearAllMocks();
  await Promise.all([Project.deleteMany({}), Scan.deleteMany({})]);
});

describe('POST /api/scans', () => {
  test('creates a scan and returns 201 with the scan shape', async () => {
    const res = await postScan(validBody());

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);

    const scan = res.body.data;
    expect(scan).toEqual(
      expect.objectContaining({
        _id: expect.any(String),
        project: expect.any(String),
        score: 71, // (100*1 + 40*1 + 75*0.5) / 2.5
        grade: 'C',
        summary: expect.objectContaining({
          total: 4,
          upToDate: 1,
          major: 1,
          minor: 1,
          skipped: 1,
          abandoned: 0,
        }),
        createdAt: expect.any(String),
      })
    );
    expect(scan.packages).toHaveLength(4);

    const byName = Object.fromEntries(scan.packages.map((p) => [p.name, p]));
    expect(byName.fresh).toMatchObject({
      status: 'upToDate',
      packageScore: 100,
      type: 'dependency',
      activity: 'active',
    });
    expect(byName.behind).toMatchObject({
      status: 'major',
      currentVersion: '1.0.0',
      latestVersion: '2.0.0',
      safeVersion: '1.0.0',
      isBreaking: true,
      packageScore: 40,
    });
    expect(byName['dev-tool']).toMatchObject({
      status: 'minor',
      type: 'devDependency',
      licenseRisk: 'review',
      packageScore: 75,
    });
    expect(byName['git-pkg']).toMatchObject({ status: 'skipped' });
    expect(byName['git-pkg'].packageScore).toBeNull();
    expect(byName.fresh).not.toHaveProperty('note');
  });

  test('only looks up supported packages in the registry', async () => {
    await postScan(validBody());

    expect(getManyPackages).toHaveBeenCalledTimes(1);
    expect(getManyPackages.mock.calls[0][0].sort()).toEqual(['behind', 'dev-tool', 'fresh']);
  });

  test('saves the project with its latest score and grade', async () => {
    const res = await postScan(validBody());

    const project = await Project.findById(res.body.data.project).lean();
    expect(project).toMatchObject({
      name: 'my-app',
      source: 'paste',
      latestScore: 71,
      latestGrade: 'C',
    });
  });

  test('scanning the same project name reuses the project', async () => {
    const first = await postScan(validBody());
    const second = await postScan(validBody({ projectName: '  my-app  ' }));

    expect(second.status).toBe(201);
    expect(second.body.data.project).toBe(first.body.data.project);
    expect(await Project.countDocuments()).toBe(1);
    expect(await Scan.countDocuments()).toBe(2);
  });

  test('accepts packageJson as a string (uploaded file contents)', async () => {
    const res = await postScan(
      validBody({ source: 'upload', packageJson: JSON.stringify(PACKAGE_JSON) })
    );
    expect(res.status).toBe(201);
    expect(res.body.data.packages).toHaveLength(4);
  });

  describe('validation errors', () => {
    test('400 VALIDATION_ERROR when projectName is missing', async () => {
      const res = await postScan({ source: 'paste', packageJson: PACKAGE_JSON });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toMatchObject({ code: 'VALIDATION_ERROR', message: expect.any(String) });
      expect(getManyPackages).not.toHaveBeenCalled();
    });

    test.each([
      ['projectName is too short', { projectName: 'a' }],
      ['projectName is too long', { projectName: 'x'.repeat(61) }],
      ['source is not allowed', { source: 'ftp' }],
      ['packageJson is missing for paste', { packageJson: undefined }],
      ['repoUrl is missing for github', { source: 'github', packageJson: undefined }],
    ])('400 VALIDATION_ERROR when %s', async (_label, overrides) => {
      const res = await postScan(validBody(overrides));

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    test('400 INVALID_JSON when packageJson is a string that is not JSON', async () => {
      const res = await postScan(validBody({ packageJson: '{ nope' }));

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_JSON');
    });

    test('400 NO_DEPENDENCIES for empty dependency sections, and nothing is saved', async () => {
      const res = await postScan(
        validBody({ packageJson: { dependencies: {}, devDependencies: {} } })
      );

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('NO_DEPENDENCIES');
      expect(await Scan.countDocuments()).toBe(0);
      expect(await Project.countDocuments()).toBe(0);
    });

    test('400 NO_DEPENDENCIES when package.json has no dependency sections', async () => {
      const res = await postScan(validBody({ packageJson: { name: 'x' } }));

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('NO_DEPENDENCIES');
      expect(await Scan.countDocuments()).toBe(0);
      expect(await Project.countDocuments()).toBe(0);
    });
  });
});

describe('GET /api/scans/:id', () => {
  test('returns the scan with the project name populated', async () => {
    const created = await postScan(validBody());
    const res = await as('get', `/api/scans/${created.body.data._id}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data._id).toBe(created.body.data._id);
    expect(res.body.data.project).toMatchObject({ name: 'my-app' });
    expect(res.body.data.packages).toHaveLength(4);
  });

  test('400 INVALID_ID for a malformed id', async () => {
    const res = await as('get', '/api/scans/not-an-id');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toMatchObject({ code: 'INVALID_ID', message: expect.any(String) });
  });

  test('404 NOT_FOUND for a well-formed id that does not exist', async () => {
    const res = await as('get', `/api/scans/${new mongoose.Types.ObjectId()}`);

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toMatchObject({ code: 'NOT_FOUND', message: 'Scan not found' });
  });
});

describe('GET /api/projects/:id/scans', () => {
  test('returns scan history, newest first, without the package lists', async () => {
    const first = await postScan(validBody());
    const projectId = first.body.data.project;
    const second = await postScan(validBody({ packageJson: { dependencies: { fresh: '^1.0.0' } } }));

    const res = await as('get', `/api/projects/${projectId}/scans`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(2);

    const ids = res.body.data.map((s) => s._id);
    expect(ids).toEqual(expect.arrayContaining([first.body.data._id, second.body.data._id]));
    expect(ids[0]).toBe(second.body.data._id);

    for (const entry of res.body.data) {
      expect(entry).toEqual(
        expect.objectContaining({
          score: expect.any(Number),
          grade: expect.any(String),
          summary: expect.objectContaining({ total: expect.any(Number) }),
          createdAt: expect.any(String),
        })
      );
      expect(entry).not.toHaveProperty('packages');
    }
    expect(res.body.data[0]).toMatchObject({ score: 100, grade: 'A' });
    expect(res.body.data[1]).toMatchObject({ score: 71, grade: 'C' });
  });

  test('only includes scans of that project', async () => {
    const mine = await postScan(validBody());
    await postScan(validBody({ projectName: 'other-app' }));

    const res = await as('get', `/api/projects/${mine.body.data.project}/scans`);

    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]._id).toBe(mine.body.data._id);
  });

  test('400 INVALID_ID for a malformed id', async () => {
    const res = await as('get', '/api/projects/nope/scans');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_ID');
  });

  test('404 NOT_FOUND for an unknown project', async () => {
    const res = await as('get', `/api/projects/${new mongoose.Types.ObjectId()}/scans`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('DELETE /api/projects/:id', () => {
  test('deletes the project and all of its scans', async () => {
    const first = await postScan(validBody());
    const projectId = first.body.data.project;
    await postScan(validBody());
    const otherProject = await postScan(validBody({ projectName: 'other-app' }));

    const res = await as('delete', `/api/projects/${projectId}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { deleted: true, scansDeleted: 2 } });

    expect(await Project.findById(projectId)).toBeNull();
    expect(await Scan.countDocuments({ project: projectId })).toBe(0);

    // The other project is untouched.
    expect(await Project.countDocuments()).toBe(1);
    const stillThere = await as('get', `/api/scans/${otherProject.body.data._id}`);
    expect(stillThere.status).toBe(200);

    // The deleted project and its scans are gone from the API too.
    const history = await as('get', `/api/projects/${projectId}/scans`);
    expect(history.status).toBe(404);
    const scan = await as('get', `/api/scans/${first.body.data._id}`);
    expect(scan.status).toBe(404);
  });

  test('400 INVALID_ID for a malformed id', async () => {
    const res = await as('delete', '/api/projects/nope');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_ID');
  });

  test('404 NOT_FOUND for an unknown project', async () => {
    const res = await as('delete', `/api/projects/${new mongoose.Types.ObjectId()}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
