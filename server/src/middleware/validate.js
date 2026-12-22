const { ApiError } = require('../utils/ApiError');

const SOURCES = ['paste', 'upload', 'github'];

const fail = (message) => new ApiError(400, 'VALIDATION_ERROR', message);

function validateScanRequest(req, res, next) {
  const body = req.body;
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return next(fail('Request body must be a JSON object'));
  }

  const { projectName, source, packageJson, repoUrl } = body;

  if (typeof projectName !== 'string' || projectName.trim() === '') {
    return next(fail('projectName is required'));
  }
  const nameLength = projectName.trim().length;
  if (nameLength < 2 || nameLength > 60) {
    return next(fail('projectName must be between 2 and 60 characters'));
  }

  if (!SOURCES.includes(source)) {
    return next(fail(`source must be one of: ${SOURCES.join(', ')}`));
  }

  if (source === 'github') {
    if (typeof repoUrl !== 'string' || repoUrl.trim() === '') {
      return next(fail('repoUrl is required when source is github'));
    }
  } else {
    const hasPackageJson =
      (typeof packageJson === 'string' && packageJson.trim() !== '') ||
      (packageJson !== null && typeof packageJson === 'object');
    if (!hasPackageJson) {
      return next(fail(`packageJson is required when source is ${source}`));
    }
  }

  next();
}

module.exports = { validateScanRequest };
