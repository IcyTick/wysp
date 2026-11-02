// Runs in every test worker before modules load.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://wysp:wysp@localhost:5432/wysp_test';
process.env.WEB_ORIGIN = 'http://localhost:5173';
process.env.COOKIE_SECURE = 'false';
process.env.API_DOCS_ENABLED = 'true';
process.env.THROTTLE_DEFAULT_LIMIT = '100000';
process.env.THROTTLE_AUTH_LIMIT = '100000';
