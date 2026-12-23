const { parsePackageJson } = require('../../src/services/parserService');

const manyDeps = (n) =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [`pkg-${i}`, '^1.0.0']));

describe('parserService.parsePackageJson errors', () => {
  test('INVALID_JSON for a string that is not JSON', () => {
    expect(() => parsePackageJson('{ not json')).toThrow(
      expect.objectContaining({ statusCode: 400, code: 'INVALID_JSON' })
    );
  });

  test.each([
    ['an empty object', '{}'],
    ['a JSON array', '[]'],
    ['a JSON null', 'null'],
    ['a JSON number', '42'],
    ['dependencies that are not an object', '{"dependencies": ["a"]}'],
    ['only unrelated fields', '{"name": "x", "version": "1.0.0"}'],
  ])('NO_DEPENDENCIES for %s', (_label, input) => {
    expect(() => parsePackageJson(input)).toThrow(
      expect.objectContaining({ statusCode: 400, code: 'NO_DEPENDENCIES' })
    );
  });

  test.each([
    ['empty dependencies', '{"dependencies": {}}'],
    ['empty devDependencies', '{"devDependencies": {}}'],
    ['both sections empty', '{"dependencies": {}, "devDependencies": {}}'],
  ])('NO_DEPENDENCIES for %s', (_label, input) => {
    expect(() => parsePackageJson(input)).toThrow(
      expect.objectContaining({ statusCode: 400, code: 'NO_DEPENDENCIES' })
    );
  });

  test('NO_DEPENDENCIES for an already-parsed object without dependency sections', () => {
    expect(() => parsePackageJson({ name: 'x' })).toThrow(
      expect.objectContaining({ code: 'NO_DEPENDENCIES' })
    );
  });

  test('TOO_MANY_PACKAGES above 150, counting dependencies and devDependencies together', () => {
    const input = {
      dependencies: manyDeps(100),
      devDependencies: Object.fromEntries(
        Array.from({ length: 51 }, (_, i) => [`dev-${i}`, '^1.0.0'])
      ),
    };
    expect(() => parsePackageJson(input)).toThrow(
      expect.objectContaining({ statusCode: 400, code: 'TOO_MANY_PACKAGES' })
    );
  });

  test('exactly 150 packages is allowed', () => {
    expect(parsePackageJson({ dependencies: manyDeps(150) })).toHaveLength(150);
  });
});

describe('parserService.parsePackageJson result', () => {
  test('accepts a JSON string or an object and tags dependency types', () => {
    const json = JSON.stringify({
      dependencies: { express: '^5.0.0' },
      devDependencies: { jest: '^30.0.0' },
    });
    const expected = [
      { name: 'express', declaredRange: '^5.0.0', type: 'dependency', supported: true },
      { name: 'jest', declaredRange: '^30.0.0', type: 'devDependency', supported: true },
    ];
    expect(parsePackageJson(json)).toEqual(expected);
    expect(parsePackageJson(JSON.parse(json))).toEqual(expected);
  });

  test('works with only devDependencies', () => {
    expect(parsePackageJson({ devDependencies: { jest: '^30.0.0' } })).toHaveLength(1);
  });

  test.each([
    '*',
    'latest',
    '',
    'github:user/repo',
    'git+https://github.com/user/repo.git',
    'file:../local',
    'workspace:*',
    'https://example.com/pkg.tgz',
  ])('marks range %p as unsupported', (range) => {
    const [p] = parsePackageJson({ dependencies: { a: range } });
    expect(p.supported).toBe(false);
  });

  test.each(['^1.2.3', '~1.2.3', '1.2.3', '>=1.0.0 <2.0.0', '1.x'])(
    'marks range %p as supported',
    (range) => {
      const [p] = parsePackageJson({ dependencies: { a: range } });
      expect(p.supported).toBe(true);
    }
  );
});
