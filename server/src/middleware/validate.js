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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isObjectBody = (body) => body !== null && typeof body === 'object' && !Array.isArray(body);

function validateRegister(req, res, next) {
  if (!isObjectBody(req.body)) return next(fail('Request body must be a JSON object'));
  const { name, email, password } = req.body;

  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 50) {
    return next(fail('name must be between 2 and 50 characters'));
  }
  if (typeof email !== 'string' || !EMAIL_RE.test(email.trim())) {
    return next(fail('email must be a valid email address'));
  }
  if (typeof password !== 'string' || password.length < 8) {
    return next(fail('password must be at least 8 characters'));
  }

  next();
}

function validateLogin(req, res, next) {
  if (!isObjectBody(req.body)) return next(fail('Request body must be a JSON object'));
  const { email, password } = req.body;

  if (typeof email !== 'string' || email.trim() === '') return next(fail('email is required'));
  if (typeof password !== 'string' || password === '') return next(fail('password is required'));

  next();
}

module.exports = { validateScanRequest, validateRegister, validateLogin };
