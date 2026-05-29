import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { setupApplication } from '../../src/setup-application';
import { BlingHomologationController } from '../../src/integrations/bling/homologation/bling-homologation.controller';
import {
  BlingRealReadDisabledError,
  BlingRealSyncDisabledError,
} from '../../src/integrations/bling/homologation/bling-homologation.errors';
import { BlingHomologationService } from '../../src/integrations/bling/homologation/bling-homologation.service';
import { REAL_BLING_WRITE_CONFIRMATION_PHRASE } from '../../src/integrations/bling/homologation/bling-homologation.types';
import { BlingRealOperationGuardService } from '../../src/integrations/bling/homologation/bling-real-operation-guard.service';

describe('Bling homologation admin e2e', () => {
  let app: INestApplication;
  const homologation = {
    getHomologationStatus: jest.fn().mockResolvedValue({
      accountId: 'account-1',
      realReadEnabled: false,
      realSyncEnabled: false,
      homologationMode: true,
      requiresConfirmation: true,
      accountAllowed: false,
      oauthReady: false,
      warnings: [],
      blockers: ['BLING_REAL_SYNC_DISABLED'],
    }),
    validateRealReadConnection: jest.fn(),
    dryRunOrderToBling: jest.fn().mockResolvedValue({
      accountId: 'account-1',
      magazordOrderId: 'mag-order-1',
      writesPerformed: false,
      readiness: { ok: true },
      payloadValidation: {
        ok: true,
        data: { payloadPreview: { numeroLoja: 'MAGAZORD-mag-order-1' } },
      },
      blockers: ['BLING_REAL_SYNC_DISABLED'],
    }),
    runRealOrderSync: jest.fn().mockRejectedValue(new BlingRealSyncDisabledError()),
    runRealInvoiceLookup: jest.fn(),
    runRealInvoicesSafeList: jest.fn(),
    generateBlingHomologationReport: jest.fn().mockResolvedValue({
      accountId: 'account-1',
      blockers: ['BLING_REAL_SYNC_DISABLED'],
      warnings: [],
      nextRecommendedAction: 'Enable BLING_REAL_SYNC_ENABLED only after dry-run-full is clean',
    }),
  };
  const guard = {
    getGuardStatus: jest.fn().mockResolvedValue({
      accountId: 'account-1',
      operation: 'WRITE',
      realReadEnabled: false,
      realSyncEnabled: false,
      homologationMode: true,
      requiresConfirmation: true,
      accountAllowed: false,
      orderAllowed: false,
      blocked: true,
      blockers: ['BLING_REAL_SYNC_DISABLED', 'ORDER_NOT_ALLOWLISTED'],
      warnings: [],
    }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [BlingHomologationController],
      providers: [
        { provide: BlingHomologationService, useValue: homologation },
        { provide: BlingRealOperationGuardService, useValue: guard },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterEach(() => {
    jest.clearAllMocks();
    homologation.runRealOrderSync.mockRejectedValue(new BlingRealSyncDisabledError());
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns status, guard-check and report without secrets', async () => {
    const status = await request(app.getHttpServer())
      .get('/admin/bling/homologation/account-1/status')
      .expect(200);
    const guardCheck = await request(app.getHttpServer())
      .get(
        '/admin/bling/homologation/account-1/guard-check?operation=WRITE&magazordOrderId=mag-order-1',
      )
      .expect(200);
    const report = await request(app.getHttpServer())
      .get('/admin/bling/homologation/account-1/report?magazordOrderId=mag-order-1')
      .expect(200);

    expect(status.body.data.realSyncEnabled).toBe(false);
    expect(guardCheck.body.data.blocked).toBe(true);
    expect(report.body.data.nextRecommendedAction).toContain('BLING_REAL_SYNC_ENABLED');
    expectNoSecrets([status.body, guardCheck.body, report.body]);
  });

  it('runs dry-run-full without calling real Bling', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/bling/homologation/account-1/orders/mag-order-1/dry-run-full')
      .send({})
      .expect(201);

    expect(response.body.data.writesPerformed).toBe(false);
    expect(homologation.dryRunOrderToBling).toHaveBeenCalledWith('account-1', 'mag-order-1');
    expectNoSecrets(response.body);
  });

  it('blocks sync-real without confirmation or with default disabled flag', async () => {
    const missingConfirmation = await request(app.getHttpServer())
      .post('/admin/bling/homologation/account-1/orders/mag-order-1/sync-real')
      .send({ force: false })
      .expect(400);
    expect(missingConfirmation.body.error.code).toBe('BLING_REAL_WRITE_CONFIRMATION_REQUIRED');
    expect(homologation.runRealOrderSync).not.toHaveBeenCalled();

    const disabled = await request(app.getHttpServer())
      .post('/admin/bling/homologation/account-1/orders/mag-order-1/sync-real')
      .send({
        confirmRealBlingWrite: true,
        confirmationPhrase: REAL_BLING_WRITE_CONFIRMATION_PHRASE,
        force: false,
      })
      .expect(403);
    expect(disabled.body.error.code).toBe('BLING_REAL_SYNC_DISABLED');
    expectNoSecrets([missingConfirmation.body, disabled.body]);
  });

  it('routes allowed mocked sync-real without external calls', async () => {
    homologation.runRealOrderSync.mockResolvedValueOnce({
      writesPerformed: true,
      result: { action: 'CREATED', status: 'SYNCED' },
    });
    const response = await request(app.getHttpServer())
      .post('/admin/bling/homologation/account-1/orders/mag-order-1/sync-real')
      .send({
        confirmRealBlingWrite: true,
        confirmationPhrase: REAL_BLING_WRITE_CONFIRMATION_PHRASE,
        force: false,
      })
      .expect(201);

    expect(response.body.data.writesPerformed).toBe(true);
    expectNoSecrets(response.body);
  });

  it('blocks real invoice reads by default and rejects secret payloads', async () => {
    homologation.runRealInvoiceLookup.mockRejectedValueOnce(new BlingRealReadDisabledError());
    await request(app.getHttpServer())
      .post('/admin/bling/homologation/account-1/invoices/bling-inv-1/read-real')
      .send({})
      .expect(403);
    expect(homologation.runRealInvoiceLookup).toHaveBeenCalledTimes(1);

    const secretPayload = await request(app.getHttpServer())
      .post('/admin/bling/homologation/account-1/orders/mag-order-1/dry-run-full')
      .send({ authorization: 'Bearer secret' })
      .expect(400);
    expect(secretPayload.body.error.code).toBe('VALIDATION_ERROR');
    expectNoSecrets(secretPayload.body);
  });
});

function expectNoSecrets(value: unknown): void {
  const serialized = JSON.stringify(value);
  expect(serialized).not.toContain('Authorization');
  expect(serialized).not.toContain('Bearer');
  expect(serialized).not.toContain('access_token');
  expect(serialized).not.toContain('refresh_token');
  expect(serialized).not.toContain('client_secret');
  expect(serialized).not.toContain('encrypted token');
  expect(serialized).not.toContain('encrypted secret');
  expect(serialized).not.toContain('<nfeProc>');
}
