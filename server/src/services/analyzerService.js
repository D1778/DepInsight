const semver = require('semver');

// Maps semver.diff() results (including the "pre" variants) to a package status.
const DIFF_TO_STATUS = {
  major: 'major',
  premajor: 'major',
  minor: 'minor',
  preminor: 'minor',
  patch: 'patch',
  prepatch: 'patch',
  prerelease: 'patch',
};

const isStable = (v) => semver.valid(v) !== null && semver.prerelease(v) === null;

function computeActivity(publishedAt, now) {
  if (!publishedAt || Number.isNaN(publishedAt.getTime())) return 'unknown';
  const yearsAgo = (n) => {
    const d = new Date(now);
    d.setUTCFullYear(d.getUTCFullYear() - n);
    return d;
  };
  if (publishedAt >= yearsAgo(1)) return 'active';
  if (publishedAt >= yearsAgo(2)) return 'inactive';
  return 'abandoned';
}

function computeLicenseRisk(license) {
  if (typeof license !== 'string' || license.trim() === '') return 'unknown';
  return /GPL/i.test(license) ? 'review' : 'none'; // matches GPL, AGPL and LGPL
}

function emptyResult(pkg, status, note = null) {
  return {
    name: pkg.name,
    type: pkg.type,
    declaredRange: pkg.declaredRange,
    currentVersion: null,
    latestVersion: null,
    safeVersion: null,
    isBreaking: false,
    status,
    lastPublished: null,
    activity: 'unknown',
    license: null,
    licenseRisk: 'unknown',
    deprecatedMessage: null,
    note,
  };
}

function analyzePackage(pkg, info, now = new Date()) {
  if (!pkg.supported) return emptyResult(pkg, 'skipped');
  if (!info || info.error) return emptyResult(pkg, 'notFound', 'Registry lookup failed');
  if (info.notFound) return emptyResult(pkg, 'notFound');

  let current = null;
  try {
    const min = semver.minVersion(pkg.declaredRange);
    current = min ? min.version : null;
  } catch {
    current = null;
  }
  if (!current) return emptyResult(pkg, 'skipped', 'Could not resolve a version from the range');

  // Prereleases (beta, rc, ...) never count as latest or safe.
  const stable = (info.versions || []).filter(isStable);
  const latest = isStable(info.latest) ? info.latest : semver.maxSatisfying(stable, '*');
  if (!latest) return emptyResult(pkg, 'skipped', 'No stable release found');

  const safeVersion = semver.maxSatisfying(stable, `^${current}`);
  const publishedRaw = info.time && info.time[latest];
  const lastPublished = publishedRaw ? new Date(publishedRaw) : null;
  const license = typeof info.license === 'string' && info.license ? info.license : null;

  const deprecatedMessage = (info.deprecated && info.deprecated[current]) || null;

  let status;
  if (deprecatedMessage) {
    status = 'deprecated';
  } else if (semver.gte(current, latest)) {
    status = 'upToDate';
  } else {
    status = DIFF_TO_STATUS[semver.diff(current, latest)] || 'patch';
  }

  return {
    name: pkg.name,
    type: pkg.type,
    declaredRange: pkg.declaredRange,
    currentVersion: current,
    latestVersion: latest,
    safeVersion,
    isBreaking: semver.major(latest) > semver.major(current),
    status,
    lastPublished: lastPublished && !Number.isNaN(lastPublished.getTime()) ? lastPublished : null,
    activity: computeActivity(lastPublished, now),
    license,
    licenseRisk: computeLicenseRisk(license),
    deprecatedMessage,
    note: null,
  };
}

module.exports = { analyzePackage };
