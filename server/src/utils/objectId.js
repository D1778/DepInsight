const { ApiError } = require('./ApiError');

const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

function assertObjectId(value, label = 'id') {
  if (typeof value !== 'string' || !OBJECT_ID_RE.test(value)) {
    throw new ApiError(400, 'INVALID_ID', `Invalid ${label}: ${value}`);
  }
}

module.exports = { assertObjectId };
