// Runs before every test file (see jest.config.js). Test-only values, never real secrets.
process.env.JWT_SECRET = 'test-secret-do-not-use-in-production';
process.env.JWT_EXPIRES_IN = '1h';
