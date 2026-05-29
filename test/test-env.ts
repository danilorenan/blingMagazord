export function applyTestEnv(): void {
  process.env.NODE_ENV = 'test';
  process.env.APP_NAME = 'bling-magazord-middleware';
  process.env.APP_VERSION = '0.1.0';
  process.env.APP_PORT = '3000';
  process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/bling_magazord_test';
  process.env.REDIS_HOST = 'localhost';
  process.env.REDIS_PORT = '6379';
  process.env.REDIS_PASSWORD = '';
  process.env.REDIS_DB = '0';
  process.env.LOG_LEVEL = 'fatal';
  process.env.CORS_ORIGIN = 'http://localhost:3000';
  process.env.ENCRYPTION_KEY = 'base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';
  process.env.ENCRYPTION_KEY_VERSION = 'v1';
  process.env.ADMIN_AUTH_ENABLED = 'false';
}
