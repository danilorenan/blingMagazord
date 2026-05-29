import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { setupApplication } from '../../src/setup-application';
import { MagazordAuthNotConfiguredError } from '../../src/integrations/magazord/auth/magazord-auth.errors';
import { MagazordDiagnosticsController } from '../../src/integrations/magazord/diagnostics/magazord-diagnostics.controller';
import { MagazordDiagnosticsService } from '../../src/integrations/magazord/diagnostics/magazord-diagnostics.service';

describe('Magazord auth admin e2e', () => {
  let app: INestApplication;
  const service = {
    getAuthStatus: jest.fn(),
    testConnection: jest.fn(),
  } satisfies Partial<MagazordDiagnosticsService>;

  beforeEach(() => {
    jest.clearAllMocks();
    service.getAuthStatus.mockResolvedValue({
      accountId: 'account-1',
      hasBaseUrl: true,
      hasApiToken: true,
      hasApiSecret: true,
      authStrategy: 'TOKEN_SECRET',
      readyForMagazordApi: true,
      missing: [],
      warnings: [],
    });
    service.testConnection.mockResolvedValue({
      accountId: 'account-1',
      ok: true,
      providerName: 'MAGAZORD',
      status: 200,
      durationMs: 12,
      testedPath: '/status',
    });
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [MagazordDiagnosticsController],
      providers: [{ provide: MagazordDiagnosticsService, useValue: service }],
    }).compile();

    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET status returns readiness without secrets', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/magazord/auth/account-1/status')
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      data: {
        hasBaseUrl: true,
        hasApiToken: true,
        hasApiSecret: true,
        authStrategy: 'TOKEN_SECRET',
        readyForMagazordApi: true,
      },
      meta: { requestId: expect.any(String), timestamp: expect.any(String) },
    });
    expectNoMagazordSecrets(response.body);
  });

  it('POST test-connection returns ok with fake service', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/magazord/auth/account-1/test-connection')
      .expect(201);

    expect(response.body.data).toMatchObject({
      ok: true,
      providerName: 'MAGAZORD',
      status: 200,
      testedPath: '/status',
    });
    expectNoMagazordSecrets(response.body);
  });

  it('POST test-connection returns safe error when account lacks token', async () => {
    service.testConnection.mockRejectedValueOnce(
      new MagazordAuthNotConfiguredError('Magazord API token is missing'),
    );

    const response = await request(app.getHttpServer())
      .post('/admin/magazord/auth/account-1/test-connection')
      .expect(400);

    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('MAGAZORD_AUTH_NOT_CONFIGURED');
    expectNoMagazordSecrets(response.body);
  });
});

function expectNoMagazordSecrets(value: unknown): void {
  const serialized = JSON.stringify(value);

  expect(serialized).not.toContain('magazordApiToken');
  expect(serialized).not.toContain('magazordApiSecret');
  expect(serialized).not.toContain('magazordApiTokenEncrypted');
  expect(serialized).not.toContain('magazordApiSecretEncrypted');
  expect(serialized).not.toContain('Authorization');
  expect(serialized).not.toContain('X-API-Key');
  expect(serialized).not.toContain('X-API-Token');
  expect(serialized).not.toContain('X-API-Secret');
  expect(serialized).not.toContain('Bearer fake-token');
  expect(serialized).not.toContain('token-plaintext');
  expect(serialized).not.toContain('secret-plaintext');
}
