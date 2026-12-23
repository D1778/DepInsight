module.exports = {
  testEnvironment: 'node',
  // Jest does not read .env, so the auth settings the API tests need are set here.
  setupFiles: ['<rootDir>/tests/setupEnv.js'],
};
