import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AdminIntegrationAccountsController } from '../../src/admin/integration-accounts.controller';
import { IntegrationAccountService } from '../../src/domain/accounts/integration-account.service';
import { setupApplication } from '../../src/setup-application';

const publicAccount = {
  id: 'account-1',
  name: 'Loja Teste',
  slug: 'loja-teste',
  active: true,
  hasBlingClientId: true,
  hasBlingClientSecret: true,
  hasBlingAccessToken: false,
  hasBlingRefreshToken: false,
  blingTokenExpiresAt: null,
  hasMagazordBaseUrl: true,
  hasMagazordApiToken: true,
  hasMagazordApiSecret: true,
  magazordAuthStrategy: 'TOKEN_SECRET',
  settings: {},
  createdAt: new Date('2026-05-15T10:00:00.000Z'),
  updatedAt: new Date('2026-05-15T10:00:00.000Z'),
};

describe('Admin integration accounts e2e', () => {
  let app: INestApplication;
  const service = {
    createAccount: jest.fn(),
    listAccounts: jest.fn(),
    getAccountById: jest.fn(),
    updateAccount: jest.fn(),
    deactivateAccount: jest.fn(),
    reactivateAccount: jest.fn(),
    validateAccountReadiness: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service.createAccount.mockResolvedValue(publicAccount);
    service.listAccounts.mockResolvedValue([publicAccount]);
    service.getAccountById.mockResolvedValue(publicAccount);
    service.updateAccount.mockResolvedValue({ ...publicAccount, name: 'Loja Nova' });
    service.deactivateAccount.mockResolvedValue({ ...publicAccount, active: false });
    service.reactivateAccount.mockResolvedValue({ ...publicAccount, active: true });
    service.validateAccountReadiness.mockResolvedValue({
      accountId: 'account-1',
      readyForBlingAuth: true,
      readyForMagazordApi: true,
      missing: [],
      warnings: [],
    });
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AdminIntegrationAccountsController],
      providers: [{ provide: IntegrationAccountService, useValue: service }],
    }).compile();

    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST creates account without returning secrets', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/integration-accounts')
      .send({
        name: 'Loja Teste',
        blingClientId: 'fake-client-id',
        blingClientSecret: 'fake-client-secret',
        magazordBaseUrl: 'https://example.magazord.com.br',
        magazordApiToken: 'fake-token',
        magazordApiSecret: 'fake-secret',
        magazordAuthStrategy: 'TOKEN_SECRET',
      })
      .expect(201);

    expect(response.body.data).toMatchObject({ id: 'account-1', slug: 'loja-teste' });
    expectNoSecrets(response.body);
  });

  it('GET lists accounts', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/integration-accounts')
      .expect(200);

    expect(response.body.data).toHaveLength(1);
    expectNoSecrets(response.body);
  });

  it('GET by id returns account', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/integration-accounts/account-1')
      .expect(200);

    expect(response.body.data.id).toBe('account-1');
    expectNoSecrets(response.body);
  });

  it('PATCH updates account', async () => {
    const response = await request(app.getHttpServer())
      .patch('/admin/integration-accounts/account-1')
      .send({ name: 'Loja Nova' })
      .expect(200);

    expect(response.body.data.name).toBe('Loja Nova');
    expectNoSecrets(response.body);
  });

  it('POST deactivate deactivates account', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/integration-accounts/account-1/deactivate')
      .expect(201);

    expect(response.body.data.active).toBe(false);
  });

  it('POST reactivate reactivates account', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/integration-accounts/account-1/reactivate')
      .expect(201);

    expect(response.body.data.active).toBe(true);
  });

  it('GET readiness returns status', async () => {
    const response = await request(app.getHttpServer())
      .get('/admin/integration-accounts/account-1/readiness')
      .expect(200);

    expect(response.body.data).toMatchObject({
      readyForBlingAuth: true,
      readyForMagazordApi: true,
    });
  });
});

function expectNoSecrets(value: unknown): void {
  const serialized = JSON.stringify(value);

  expect(serialized).not.toContain('fake-client-secret');
  expect(serialized).not.toContain('fake-token');
  expect(serialized).not.toContain('fake-secret');
  expect(serialized).not.toContain('blingClientSecretEncrypted');
  expect(serialized).not.toContain('magazordApiTokenEncrypted');
  expect(serialized).not.toContain('magazordApiSecretEncrypted');
  expect(serialized).not.toContain('blingAccessTokenEncrypted');
}
