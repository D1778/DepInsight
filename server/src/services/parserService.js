const semver = require('semver');
const { ApiError } = require('../utils/ApiError');

const MAX_PACKAGES = 150;

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// A range is supported only if semver can resolve it to a real constraint.
// "*", "latest", empty strings and wildcards ("x") match anything, so they are unsupported.
// file:, link:, git+, github:, http(s) URLs and workspace: are not valid semver ranges.
function isSupportedRange(range) {
  if (typeof range !== 'string') return false;
  const trimmed = range.trim();
  if (trimmed === '' || trimmed === '*' || trimmed.toLowerCase() === 'latest') return false;
  const valid = semver.validRange(trimmed);
  return valid !== null && valid !== '*';
}

function collect(section, type) {
  if (!isPlainObject(section)) return [];
  return Object.entries(section).map(([name, declaredRange]) => ({
    name,
    declaredRange,
    type,
    supported: isSupportedRange(declaredRange),
  }));
}

function parsePackageJson(input) {
  let pkg = input;

  if (typeof input === 'string') {
    try {
      pkg = JSON.parse(input);
    } catch {
      throw new ApiError(400, 'INVALID_JSON', 'package.json is not valid JSON');
    }
  }

  if (
    !isPlainObject(pkg) ||
    (!isPlainObject(pkg.dependencies) && !isPlainObject(pkg.devDependencies))
  ) {
    throw new ApiError(
      400,
      'NO_DEPENDENCIES',
      'package.json must contain "dependencies" or "devDependencies"'
    );
  }

  const packages = [
    ...collect(pkg.dependencies, 'dependency'),
    ...collect(pkg.devDependencies, 'devDependency'),
  ];

  // The sections exist but are empty ({"dependencies": {}}): nothing to scan.
  if (packages.length === 0) {
    throw new ApiError(
      400,
      'NO_DEPENDENCIES',
      'package.json must list at least one dependency or devDependency'
    );
  }

  if (packages.length > MAX_PACKAGES) {
    throw new ApiError(
      400,
      'TOO_MANY_PACKAGES',
      `A maximum of ${MAX_PACKAGES} packages is allowed (found ${packages.length})`
    );
  }

  return packages;
}

module.exports = { parsePackageJson };
