import { validateEnv } from '../../src/config/env.schema';
import { AppConfigService } from '../../src/config/app-config.service';
import { hashAdminApiKey } from '../../src/security/admin-auth/admin-api-key.util';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const validEnv = {
  NODE_ENV: 'development',
  APP_NAME: 'bling-magazord-middleware',
  APP_VERSION: '0.1.0',
  APP_PORT: '3000',
  DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/bling_magazord',
  REDIS_HOST: 'localhost',
  REDIS_PORT: '6379',
  REDIS_PASSWORD: '',
  REDIS_DB: '0',
  LOG_LEVEL: 'debug',
  CORS_ORIGIN: 'http://localhost:3000',
  ENCRYPTION_KEY: 'base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  ENCRYPTION_KEY_VERSION: 'v1',
};

describe('validateEnv', () => {
  it('fails when DATABASE_URL is missing', () => {
    const envWithoutDatabaseUrl: Partial<typeof validEnv> = { ...validEnv };
    delete envWithoutDatabaseUrl.DATABASE_URL;

    expect(() => validateEnv(envWithoutDatabaseUrl)).toThrow('DATABASE_URL');
  });

  it('fails when APP_PORT is invalid', () => {
    expect(() => validateEnv({ ...validEnv, APP_PORT: 'invalid' })).toThrow('APP_PORT');
  });

  it('accepts a valid NODE_ENV', () => {
    expect(
      validateEnv({
        ...validEnv,
        NODE_ENV: 'production',
        ADMIN_AUTH_ENABLED: 'true',
        ADMIN_AUTH_API_KEY_HASH: hashAdminApiKey('prod-admin-key'),
      }).NODE_ENV,
    ).toBe('production');
  });

  it('requires ENCRYPTION_KEY in production', () => {
    const env = { ...validEnv, NODE_ENV: 'production', ENCRYPTION_KEY: '' };

    expect(() => validateEnv(env)).toThrow('ENCRYPTION_KEY');
  });

  it('fails when ENCRYPTION_KEY is weak', () => {
    expect(() => validateEnv({ ...validEnv, ENCRYPTION_KEY: 'base64:weak' })).toThrow(
      'ENCRYPTION_KEY',
    );
  });

  it('accepts a valid ENCRYPTION_KEY', () => {
    expect(validateEnv(validEnv).ENCRYPTION_KEY).toBe(
      'base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
    );
  });

  it('parses CAME stock movement derivative allowlist with trimmed non-empty values', () => {
    const config = new AppConfigService({
      get: jest.fn().mockReturnValue('  vestido-gatinho-fluflu-cinza-04, , OUTRO  '),
    } as never);

    expect(config.cameStockMovementAllowedDerivativeCodes).toEqual([
      'vestido-gatinho-fluflu-cinza-04',
      'OUTRO',
    ]);
  });

  it('parses CAME stock movement origin allowlist preserving zero', () => {
    const config = new AppConfigService({
      get: jest.fn().mockReturnValue(' 0, 7, , '),
    } as never);

    expect(config.cameStockMovementAllowedOriginMovements).toEqual(['0', '7']);
  });

  it('parses CAME product allowlists with trimmed non-empty values', () => {
    const config = new AppConfigService({
      get: jest.fn().mockReturnValue(' 16654503584, ,  outro  '),
    } as never);

    expect(config.cameProductAllowedBlingProductIds).toEqual(['16654503584', 'outro']);
    expect(config.cameProductAllowedDerivativeCodes).toEqual(['16654503584', 'outro']);
    expect(config.cameProductAllowedCategoryIds).toEqual(['16654503584', 'outro']);
    expect(config.cameProductAllowedBrandIds).toEqual(['16654503584', 'outro']);
  });

  it('parses CAME_PRODUCT_REAL_ENABLED true and false independently from stock flag', () => {
    expect(
      validateEnv({
        ...validEnv,
        CAME_PRODUCT_REAL_ENABLED: 'true',
        CAME_STOCK_MOVEMENT_REAL_ENABLED: 'false',
      }).CAME_PRODUCT_REAL_ENABLED,
    ).toBe(true);
    expect(
      validateEnv({
        ...validEnv,
        CAME_PRODUCT_REAL_ENABLED: 'false',
        CAME_STOCK_MOVEMENT_REAL_ENABLED: 'true',
      }).CAME_PRODUCT_REAL_ENABLED,
    ).toBe(false);
  });

  it('accepts CAME price pilot env values', () => {
    const parsed = validateEnv({
      ...validEnv,
      CAME_PRICE_REAL_ENABLED: 'false',
      CAME_PRICE_ALLOWED_DERIVATIVE_CODES: 'vgatinho-fluflu-04',
      CAME_PRICE_TABLE_ID: '1',
    });

    expect(parsed.CAME_PRICE_REAL_ENABLED).toBe(false);
    expect(parsed.CAME_PRICE_ALLOWED_DERIVATIVE_CODES).toBe('vgatinho-fluflu-04');
    expect(parsed.CAME_PRICE_TABLE_ID).toBe('1');
  });

  it('accepts CAME stock pilot allowlist env values', () => {
    const parsed = validateEnv({
      ...validEnv,
      CAME_STOCK_MOVEMENT_REAL_ENABLED: 'false',
      CAME_STOCK_MOVEMENT_ALLOWED_DERIVATIVE_CODES: 'vgatinho-fluflu-04',
      CAME_STOCK_MOVEMENT_ALLOWED_DEPOSIT_IDS: '251',
      CAME_STOCK_MOVEMENT_ALLOWED_ORIGIN_MOVEMENTS: '1',
    });

    expect(parsed.CAME_STOCK_MOVEMENT_REAL_ENABLED).toBe(false);
    expect(parsed.CAME_STOCK_MOVEMENT_ALLOWED_DERIVATIVE_CODES).toBe('vgatinho-fluflu-04');
    expect(parsed.CAME_STOCK_MOVEMENT_ALLOWED_DEPOSIT_IDS).toBe('251');
    expect(parsed.CAME_STOCK_MOVEMENT_ALLOWED_ORIGIN_MOVEMENTS).toBe('1');
  });

  it('accepts CAME image readiness env values', () => {
    const parsed = validateEnv({
      ...validEnv,
      CAME_IMAGE_REAL_ENABLED: 'false',
      CAME_IMAGE_ALLOWED_DERIVATIVE_CODES: 'vgatinho-fluflu-04',
      CAME_IMAGE_ALLOWED_PARENT_CODES: 'vgatinho-fluflu',
      CAME_IMAGE_MAX_IMAGES: '1',
      CAME_IMAGE_VALIDATE_HEAD_ENABLED: 'false',
    });

    expect(parsed.CAME_IMAGE_REAL_ENABLED).toBe(false);
    expect(parsed.CAME_IMAGE_ALLOWED_DERIVATIVE_CODES).toBe('vgatinho-fluflu-04');
    expect(parsed.CAME_IMAGE_ALLOWED_PARENT_CODES).toBe('vgatinho-fluflu');
    expect(parsed.CAME_IMAGE_MAX_IMAGES).toBe(1);
    expect(parsed.CAME_IMAGE_VALIDATE_HEAD_ENABLED).toBe(false);
  });

  it('passes CAME price env values through docker compose app service', () => {
    const compose = readFileSync(join(process.cwd(), 'docker-compose.yml'), 'utf8');

    expect(compose).toContain('CAME_PRICE_REAL_ENABLED: ${CAME_PRICE_REAL_ENABLED:-false}');
    expect(compose).toContain(
      'CAME_PRICE_ALLOWED_DERIVATIVE_CODES: ${CAME_PRICE_ALLOWED_DERIVATIVE_CODES:-}',
    );
    expect(compose).toContain('CAME_PRICE_TABLE_ID: ${CAME_PRICE_TABLE_ID:-}');
  });

  it('passes CAME stock allowlist env values through docker compose app service', () => {
    const compose = readFileSync(join(process.cwd(), 'docker-compose.yml'), 'utf8');

    expect(compose).toContain(
      'CAME_STOCK_MOVEMENT_ALLOWED_DERIVATIVE_CODES: ${CAME_STOCK_MOVEMENT_ALLOWED_DERIVATIVE_CODES:-}',
    );
    expect(compose).toContain(
      'CAME_STOCK_MOVEMENT_ALLOWED_DEPOSIT_IDS: ${CAME_STOCK_MOVEMENT_ALLOWED_DEPOSIT_IDS:-251}',
    );
    expect(compose).toContain(
      'CAME_STOCK_MOVEMENT_ALLOWED_ORIGIN_MOVEMENTS: ${CAME_STOCK_MOVEMENT_ALLOWED_ORIGIN_MOVEMENTS:-}',
    );
    expect(compose).toContain(
      'CAME_STOCK_MOVEMENT_REAL_ENABLED: ${CAME_STOCK_MOVEMENT_REAL_ENABLED:-false}',
    );
  });

  it('passes CAME image env values through docker compose app service', () => {
    const compose = readFileSync(join(process.cwd(), 'docker-compose.yml'), 'utf8');

    expect(compose).toContain('CAME_IMAGE_REAL_ENABLED: ${CAME_IMAGE_REAL_ENABLED:-false}');
    expect(compose).toContain(
      'CAME_IMAGE_ALLOWED_DERIVATIVE_CODES: ${CAME_IMAGE_ALLOWED_DERIVATIVE_CODES:-}',
    );
    expect(compose).toContain(
      'CAME_IMAGE_ALLOWED_PARENT_CODES: ${CAME_IMAGE_ALLOWED_PARENT_CODES:-}',
    );
    expect(compose).toContain('CAME_IMAGE_MAX_IMAGES: ${CAME_IMAGE_MAX_IMAGES:-1}');
    expect(compose).toContain(
      'CAME_IMAGE_VALIDATE_HEAD_ENABLED: ${CAME_IMAGE_VALIDATE_HEAD_ENABLED:-false}',
    );
  });
});
