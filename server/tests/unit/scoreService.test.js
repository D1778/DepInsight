const {
  packageScore,
  projectScore,
  grade,
  buildSummary,
} = require('../../src/services/scoreService');

describe('scoreService.packageScore', () => {
  test.each([
    ['upToDate', 100],
    ['patch', 90],
    ['minor', 75],
    ['major', 40],
    ['deprecated', 0],
  ])('%s scores %i', (status, expected) => {
    expect(packageScore({ status, activity: 'active' })).toBe(expected);
  });

  test('abandoned subtracts 10', () => {
    expect(packageScore({ status: 'upToDate', activity: 'abandoned' })).toBe(90);
    expect(packageScore({ status: 'major', activity: 'abandoned' })).toBe(30);
  });

  test('inactive and unknown activity are not penalised', () => {
    expect(packageScore({ status: 'minor', activity: 'inactive' })).toBe(75);
    expect(packageScore({ status: 'minor', activity: 'unknown' })).toBe(75);
  });

  test('never goes below 0', () => {
    expect(packageScore({ status: 'deprecated', activity: 'abandoned' })).toBe(0);
  });

  test('skipped and notFound do not count', () => {
    expect(packageScore({ status: 'skipped', activity: 'unknown' })).toBeNull();
    expect(packageScore({ status: 'notFound', activity: 'unknown' })).toBeNull();
  });
});

describe('scoreService.projectScore', () => {
  test('weights dependencies 1 and devDependencies 0.5', () => {
    // (100*1 + 40*0.5) / 1.5 = 80
    const score = projectScore([
      { type: 'dependency', packageScore: 100 },
      { type: 'devDependency', packageScore: 40 },
    ]);
    expect(score).toBe(80);
  });

  test('differs from a plain average because of the weights', () => {
    // plain average would be 70; weighted is (40 + 100*0.5) / 1.5 = 60
    const score = projectScore([
      { type: 'dependency', packageScore: 40 },
      { type: 'devDependency', packageScore: 100 },
    ]);
    expect(score).toBe(60);
  });

  test('rounds the result', () => {
    expect(
      projectScore([
        { type: 'dependency', packageScore: 100 },
        { type: 'dependency', packageScore: 75 },
      ])
    ).toBe(88); // 87.5 rounds up
    expect(
      projectScore([
        { type: 'dependency', packageScore: 100 },
        { type: 'dependency', packageScore: 90 },
        { type: 'dependency', packageScore: 90 },
      ])
    ).toBe(93); // 93.33 rounds down
  });

  test('ignores packages without a score', () => {
    const score = projectScore([
      { type: 'dependency', packageScore: 90 },
      { type: 'dependency', packageScore: null },
      { type: 'devDependency' },
    ]);
    expect(score).toBe(90);
  });

  test('is null when nothing is scorable', () => {
    expect(projectScore([])).toBeNull();
    expect(projectScore([{ type: 'dependency', packageScore: null }])).toBeNull();
  });
});

describe('scoreService.grade', () => {
  test.each([
    [100, 'A'],
    [90, 'A'],
    [89, 'B'],
    [75, 'B'],
    [74, 'C'],
    [60, 'C'],
    [59, 'D'],
    [40, 'D'],
    [39, 'F'],
    [0, 'F'],
  ])('%i -> %s', (score, expected) => {
    expect(grade(score)).toBe(expected);
  });

  test('no score means no grade', () => {
    expect(grade(null)).toBeNull();
    expect(grade(undefined)).toBeNull();
  });
});

describe('scoreService.buildSummary', () => {
  test('counts statuses and abandoned packages', () => {
    const summary = buildSummary([
      { status: 'upToDate', activity: 'active' },
      { status: 'upToDate', activity: 'abandoned' },
      { status: 'patch', activity: 'active' },
      { status: 'minor', activity: 'inactive' },
      { status: 'major', activity: 'unknown' },
      { status: 'deprecated', activity: 'active' },
      { status: 'notFound', activity: 'unknown' },
      { status: 'skipped', activity: 'unknown' },
    ]);
    expect(summary).toEqual({
      total: 8,
      upToDate: 2,
      patch: 1,
      minor: 1,
      major: 1,
      deprecated: 1,
      abandoned: 1,
      notFound: 1,
      skipped: 1,
    });
  });

  test('an empty scan is all zeros', () => {
    expect(buildSummary([]).total).toBe(0);
  });
});
