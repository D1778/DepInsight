const { analyzePackage } = require('../../src/services/analyzerService');

// Fixed "now" so activity checks never depend on the real clock.
const NOW = new Date('2026-01-01T00:00:00Z');

const pkg = (name, declaredRange, overrides = {}) => ({
  name,
  declaredRange,
  type: 'dependency',
  supported: true,
  ...overrides,
});

// Fake registry document, already reduced to the fields the analyzer reads.
const info = (opts) => ({
  versions: opts.versions,
  latest: opts.latest ?? opts.versions[opts.versions.length - 1],
  time: opts.time ?? {},
  deprecated: opts.deprecated ?? {},
  // An explicit `license: undefined` must stay missing, so check the key, not the value.
  license: 'license' in opts ? opts.license : 'MIT',
});

describe('analyzerService.analyzePackage', () => {
  describe('version status', () => {
    test('up to date when the declared version is the latest', () => {
      const r = analyzePackage(pkg('a', '^2.0.0'), info({ versions: ['1.0.0', '2.0.0'] }), NOW);
      expect(r).toMatchObject({
        status: 'upToDate',
        currentVersion: '2.0.0',
        latestVersion: '2.0.0',
        safeVersion: '2.0.0',
        isBreaking: false,
      });
    });

    test('patch behind', () => {
      const r = analyzePackage(pkg('a', '1.0.0'), info({ versions: ['1.0.0', '1.0.1', '1.0.3'] }), NOW);
      expect(r).toMatchObject({
        status: 'patch',
        currentVersion: '1.0.0',
        latestVersion: '1.0.3',
        safeVersion: '1.0.3',
        isBreaking: false,
      });
    });

    test('minor behind', () => {
      const r = analyzePackage(pkg('a', '^1.0.0'), info({ versions: ['1.0.0', '1.2.0', '1.4.0'] }), NOW);
      expect(r).toMatchObject({
        status: 'minor',
        latestVersion: '1.4.0',
        safeVersion: '1.4.0',
        isBreaking: false,
      });
    });

    test('major behind: safe version stays on the current major, latest is breaking', () => {
      const r = analyzePackage(
        pkg('a', '^1.0.0'),
        info({ versions: ['1.0.0', '1.5.0', '2.0.0', '2.1.0'] }),
        NOW
      );
      expect(r).toMatchObject({
        status: 'major',
        currentVersion: '1.0.0',
        latestVersion: '2.1.0',
        safeVersion: '1.5.0',
        isBreaking: true,
      });
    });

    test('deprecated current version wins over the version comparison', () => {
      const r = analyzePackage(
        pkg('a', '1.0.0'),
        info({
          versions: ['1.0.0', '1.1.0'],
          deprecated: { '1.0.0': 'Use something else' },
        }),
        NOW
      );
      expect(r.status).toBe('deprecated');
      expect(r.deprecatedMessage).toBe('Use something else');
    });

    test('deprecation of a different version does not mark the package deprecated', () => {
      const r = analyzePackage(
        pkg('a', '^1.1.0'),
        info({ versions: ['1.0.0', '1.1.0'], deprecated: { '1.0.0': 'old' } }),
        NOW
      );
      expect(r.status).toBe('upToDate');
      expect(r.deprecatedMessage).toBeNull();
    });

    test('0.x package: safe upgrade stays inside the same minor (^0.2.0 means <0.3.0)', () => {
      const r = analyzePackage(
        pkg('a', '^0.2.0'),
        info({ versions: ['0.2.0', '0.2.5', '0.3.0'] }),
        NOW
      );
      expect(r.currentVersion).toBe('0.2.0');
      expect(r.safeVersion).toBe('0.2.5');
      expect(r.latestVersion).toBe('0.3.0');
      expect(r.status).toBe('minor');
    });

    test('prereleases never count as latest or safe', () => {
      const r = analyzePackage(
        pkg('a', '^1.0.0'),
        info({ versions: ['1.0.0', '1.1.0', '2.0.0-beta.1'], latest: '2.0.0-beta.1' }),
        NOW
      );
      expect(r.latestVersion).toBe('1.1.0');
      expect(r.safeVersion).toBe('1.1.0');
      expect(r.status).toBe('minor');
    });
  });

  describe('activity (relative to a fixed now)', () => {
    const withPublishDate = (iso) =>
      analyzePackage(
        pkg('a', '1.0.0'),
        info({ versions: ['1.0.0'], time: iso ? { '1.0.0': iso } : {} }),
        NOW
      );

    test('published less than a year ago is active', () => {
      const r = withPublishDate('2025-06-01T00:00:00Z');
      expect(r.activity).toBe('active');
      expect(r.lastPublished).toEqual(new Date('2025-06-01T00:00:00Z'));
    });

    test('published 1-2 years ago is inactive', () => {
      expect(withPublishDate('2024-06-01T00:00:00Z').activity).toBe('inactive');
    });

    test('published more than 2 years ago is abandoned', () => {
      expect(withPublishDate('2023-06-01T00:00:00Z').activity).toBe('abandoned');
    });

    test('exactly one year and exactly two years ago sit on the newer side', () => {
      expect(withPublishDate('2025-01-01T00:00:00Z').activity).toBe('active');
      expect(withPublishDate('2024-01-01T00:00:00Z').activity).toBe('inactive');
    });

    test('no publish date is unknown', () => {
      const r = withPublishDate(null);
      expect(r.activity).toBe('unknown');
      expect(r.lastPublished).toBeNull();
    });

    test('an unparseable publish date is unknown', () => {
      const r = withPublishDate('not-a-date');
      expect(r.activity).toBe('unknown');
      expect(r.lastPublished).toBeNull();
    });
  });

  describe('license risk', () => {
    const withLicense = (license) =>
      analyzePackage(pkg('a', '1.0.0'), info({ versions: ['1.0.0'], license }), NOW);

    test.each(['GPL-3.0', 'GPL-2.0-only', 'AGPL-3.0-or-later', 'LGPL-2.1'])(
      '%s needs review',
      (license) => {
        const r = withLicense(license);
        expect(r.license).toBe(license);
        expect(r.licenseRisk).toBe('review');
      }
    );

    test.each(['MIT', 'Apache-2.0', 'ISC', 'BSD-3-Clause'])('%s has no risk', (license) => {
      expect(withLicense(license).licenseRisk).toBe('none');
    });

    test('a missing license is unknown', () => {
      const r = withLicense(undefined);
      expect(r.license).toBeNull();
      expect(r.licenseRisk).toBe('unknown');
    });

    test('an empty license string is unknown', () => {
      expect(withLicense('  ').licenseRisk).toBe('unknown');
    });
  });

  describe('packages that cannot be analyzed', () => {
    test('unsupported ranges are skipped without touching registry data', () => {
      const r = analyzePackage(pkg('a', 'github:user/repo', { supported: false }), undefined, NOW);
      expect(r).toMatchObject({
        name: 'a',
        status: 'skipped',
        currentVersion: null,
        latestVersion: null,
        activity: 'unknown',
        licenseRisk: 'unknown',
      });
    });

    test('a registry 404 is notFound', () => {
      const r = analyzePackage(pkg('a', '^1.0.0'), { notFound: true }, NOW);
      expect(r.status).toBe('notFound');
    });

    test('a failed registry lookup is notFound with a note', () => {
      const r = analyzePackage(pkg('a', '^1.0.0'), { error: true }, NOW);
      expect(r.status).toBe('notFound');
      expect(r.note).toBe('Registry lookup failed');
    });

    test('missing registry info is notFound', () => {
      expect(analyzePackage(pkg('a', '^1.0.0'), undefined, NOW).status).toBe('notFound');
    });

    test('a package with only prereleases is skipped', () => {
      const r = analyzePackage(
        pkg('a', '^1.0.0-beta.1'),
        info({ versions: ['1.0.0-beta.1', '1.0.0-beta.2'], latest: '1.0.0-beta.2' }),
        NOW
      );
      expect(r.status).toBe('skipped');
    });

    test('the dependency type is carried through', () => {
      const r = analyzePackage(
        pkg('a', '1.0.0', { type: 'devDependency' }),
        info({ versions: ['1.0.0'] }),
        NOW
      );
      expect(r.type).toBe('devDependency');
    });
  });
});
