import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ApplicationError } from '../../src/common/errors/application-error';
import { setupApplication } from '../../src/setup-application';
import { BlingAuthController } from '../../src/integrations/bling/auth/bling-auth.controller';
import { BlingAuthService } from '../../src/integrations/bling/auth/bling-auth.service';
import {
  BlingOAuthStateInvalidError,
  BlingTokenMissingError,
} from '../../src/integrations/bling/auth/bling-auth.errors';

describe('Bling auth admin e2e', () => {
  let app: INestApplication;
  const service = {
    buildAuthorizationUrl: jest.fn(),
    handleOAuthCallback: jest.fn(),
    refreshAccessToken: jest.fn(),
    getAuthStatus: jest.fn(),
    disconnect: jest.fn(),
  } satisfies Partial<BlingAuthService>;

  beforeEach(() => {
    jest.clearAllMocks();
    service.buildAuthorizationUrl.mockResolvedValue({
      authorizationUrl:
        'https://www.bling.com.br/Api/v3/oauth/authorize?response_type=code&client_id=fake-client-id&state=fake-state',
      expiresAt: new Date('2026-05-15T10:10:00.000Z'),
    });
    service.handleOAuthCallback.mockResolvedValue({
      accountId: 'account-1',
      authorized: true,
      tokenExpiresAt: new Date('2026-05-15T11:00:00.000Z'),
    });
    service.refreshAccessToken.mockResolvedValue({
      accountId: 'account-1',
      authorized: true,
      tokenExpiresAt: new Date('2026-05-15T11:00:00.000Z'),
    });
    service.getAuthStatus.mockResolvedValue(authStatus(true));
    service.disconnect.mockResolvedValue(authStatus(false));
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [BlingAuthController],
      providers: [{ provide: BlingAuthService, useValue: service }],
    }).compile();

    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET authorize-url returns URL without secrets', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/bling/auth/account-1/authorize-url')
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.authorizationUrl).toContain('state=fake-state');
    expect(response.body.data.authorizationUrl).not.toContain('client_secret');
    expectNoBlingSecrets(response.body);
  });

  it('GET callback succeeds with valid code and state without returning tokens', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/bling/oauth/callback')
      .query({ code: 'fake-code', state: 'fake-state' })
      .expect(200);

    expect(service.handleOAuthCallback).toHaveBeenCalledWith({
      code: 'fake-code',
      state: 'fake-state',
    });
    expect(response.body.data).toMatchObject({ accountId: 'account-1', authorized: true });
    expectNoBlingSecrets(response.body);
  });

  it('GET callback rejects invalid state with standardized error', async () => {
    service.handleOAuthCallback.mockRejectedValueOnce(new BlingOAuthStateInvalidError());

    const response = await request(app.getHttpServer())
      .get('/admin/bling/oauth/callback')
      .query({ code: 'fake-code', state: 'invalid-state' })
      .expect(400);

    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('BLING_OAUTH_STATE_INVALID');
    expectNoBlingSecrets(response.body);
  });

  it('GET callback rejects missing code', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/bling/oauth/callback')
      .query({ state: 'fake-state' })
      .expect(400);

    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET callback returns safe provider error', async () => {
    service.handleOAuthCallback.mockRejectedValueOnce(
      new ApplicationError('BLING_OAUTH_ERROR', 'Bling OAuth authorization failed', 400),
    );

    const response = await request(app.getHttpServer())
      .get('/admin/bling/oauth/callback')
      .query({ error: 'access_denied', error_description: 'denied' })
      .expect(400);

    expect(response.body.error.message).toBe('Bling OAuth authorization failed');
    expectNoBlingSecrets(response.body);
  });

  it('POST refresh-token returns status without tokens', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/bling/auth/account-1/refresh-token')
      .expect(201);

    expect(response.body.data).toMatchObject({ accountId: 'account-1', authorized: true });
    expectNoBlingSecrets(response.body);
  });

  it('POST refresh-token handles missing refresh token safely', async () => {
    service.refreshAccessToken.mockRejectedValueOnce(new BlingTokenMissingError());

    const response = await request(app.getHttpServer())
      .post('/admin/bling/auth/account-1/refresh-token')
      .expect(400);

    expect(response.body.error.code).toBe('BLING_TOKEN_MISSING');
    expectNoBlingSecrets(response.body);
  });

  it('GET status returns flags without tokens', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/bling/auth/account-1/status')
      .expect(200);

    expect(response.body.data).toMatchObject({
      hasClientId: true,
      hasClientSecret: true,
      hasAccessToken: true,
      hasRefreshToken: true,
      authorized: true,
    });
    expectNoBlingSecrets(response.body);
  });

  it('POST disconnect removes authorization status without removing client flags', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/bling/auth/account-1/disconnect')
      .expect(201);

    expect(response.body.data).toMatchObject({
      hasClientId: true,
      hasClientSecret: true,
      hasAccessToken: false,
      hasRefreshToken: false,
      authorized: false,
    });
    expectNoBlingSecrets(response.body);
  });
});

function authStatus(authorized: boolean) {
  return {
    accountId: 'account-1',
    hasClientId: true,
    hasClientSecret: true,
    hasAccessToken: authorized,
    hasRefreshToken: authorized,
    tokenExpiresAt: authorized ? new Date('2026-05-15T11:00:00.000Z') : null,
    authorized,
    needsRefresh: false,
  };
}

function expectNoBlingSecrets(value: unknown): void {
  const serialized = JSON.stringify(value);

  expect(serialized).not.toContain('client_secret');
  expect(serialized).not.toContain('access-token');
  expect(serialized).not.toContain('refresh-token');
  expect(serialized).not.toContain('authorization-code');
  expect(serialized).not.toContain('blingAccessTokenEncrypted');
  expect(serialized).not.toContain('blingRefreshTokenEncrypted');
}
