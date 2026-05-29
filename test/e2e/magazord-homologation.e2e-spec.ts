import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { setupApplication } from '../../src/setup-application';
import { MagazordHomologationController } from '../../src/integrations/magazord/homologation/magazord-homologation.controller';
import { MagazordRealSyncDisabledError } from '../../src/integrations/magazord/homologation/magazord-homologation.errors';
import { MagazordHomologationService } from '../../src/integrations/magazord/homologation/magazord-homologation.service';
import { REAL_MAGAZORD_WRITE_CONFIRMATION_PHRASE } from '../../src/integrations/magazord/homologation/magazord-homologation.types';
import { MagazordRealSyncGuardService } from '../../src/integrations/magazord/homologation/magazord-real-sync-guard.service';

describe('Magazord homologation admin e2e', () => {
  let app: INestApplication;
  const homologation = {
    getHomologationStatus: jest.fn().mockResolvedValue({
      accountId: 'account-1',
      realSyncEnabled: false,
      homologationMode: true,
      requiresConfirmation: true,
      allowedSkus: [],
      accountAllowed: false,
      magazordReady: true,
      warnings: [],
    }),
    validateRealConnection: jest.fn().mockResolvedValue({ ok: true, testedPath: '/status' }),
    validateCatalogPaths: jest.fn().mockReturnValue({ writesPerformed: false, paths: [] }),
    dryRunFullCatalogPayload: jest.fn().mockResolvedValue({
      accountId: 'account-1',
      sku: 'SKU-001',
      writesPerformed: false,
      payloads: { product: { ok: true, data: { action: 'DRY_RUN' } } },
      blockers: ['REAL_SYNC_DISABLED'],
    }),
    runRealSimpleProductSync: jest.fn().mockRejectedValue(new MagazordRealSyncDisabledError()),
    runRealPriceSync: jest.fn().mockRejectedValue(new MagazordRealSyncDisabledError()),
    runRealStockSync: jest.fn().mockRejectedValue(new MagazordRealSyncDisabledError()),
    runRealImageSync: jest.fn().mockRejectedValue(new MagazordRealSyncDisabledError()),
    runRealVariationSync: jest
      .fn()
      .mockResolvedValue({ writesPerformed: true, result: { ok: true } }),
    generateHomologationReport: jest.fn().mockResolvedValue({
      accountId: 'account-1',
      sku: 'SKU-001',
      blockers: ['REAL_SYNC_DISABLED'],
      warnings: [],
      nextRecommendedAction: 'Enable MAGAZORD_REAL_SYNC_ENABLED only when ready',
    }),
  };
  const guard = {
    getGuardStatus: jest.fn().mockResolvedValue({
      accountId: 'account-1',
      sku: 'SKU-001',
      realSyncEnabled: false,
      homologationMode: true,
      requiresConfirmation: true,
      allowedSkus: [],
      allowedAccountSlugs: [],
      skuAllowed: false,
      accountAllowed: false,
      blocked: true,
      blockers: ['REAL_SYNC_DISABLED', 'SKU_NOT_ALLOWLISTED_FOR_REAL_SYNC'],
      warnings: [],
    }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [MagazordHomologationController],
      providers: [
        { provide: MagazordHomologationService, useValue: homologation },
        { provide: MagazordRealSyncGuardService, useValue: guard },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns status, guard-check and report without secrets', async () => {
    const status = await request(app.getHttpServer())
      .get('/admin/magazord/homologation/account-1/status')
      .expect(200);
    const guardCheck = await request(app.getHttpServer())
      .get('/admin/magazord/homologation/account-1/guard-check/SKU-001')
      .expect(200);
    const report = await request(app.getHttpServer())
      .get('/admin/magazord/homologation/account-1/products/SKU-001/report')
      .expect(200);

    expect(status.body.data.realSyncEnabled).toBe(false);
    expect(guardCheck.body.data.blocked).toBe(true);
    expect(report.body.data.nextRecommendedAction).toContain('MAGAZORD_REAL_SYNC_ENABLED');
    expectNoSecrets([status.body, guardCheck.body, report.body]);
  });

  it('runs dry-run-full without writing', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/magazord/homologation/account-1/products/SKU-001/dry-run-full')
      .send({})
      .expect(201);

    expect(response.body.data.writesPerformed).toBe(false);
    expect(homologation.dryRunFullCatalogPayload).toHaveBeenCalledWith(
      'account-1',
      'SKU-001',
      expect.objectContaining({ includePrice: true }),
    );
    expectNoSecrets(response.body);
  });

  it('blocks real sync by default and requires explicit confirmation', async () => {
    const missingConfirmation = await request(app.getHttpServer())
      .post('/admin/magazord/homologation/account-1/products/SKU-001/sync-simple-real')
      .send({ sku: 'SKU-001' })
      .expect(400);
    expect(missingConfirmation.body.error.code).toBe('MAGAZORD_REAL_WRITE_CONFIRMATION_REQUIRED');

    const disabled = await request(app.getHttpServer())
      .post('/admin/magazord/homologation/account-1/products/SKU-001/sync-simple-real')
      .send({
        confirmRealMagazordWrite: true,
        confirmationPhrase: REAL_MAGAZORD_WRITE_CONFIRMATION_PHRASE,
        sku: 'SKU-001',
      })
      .expect(403);
    expect(disabled.body.error.code).toBe('MAGAZORD_REAL_SYNC_DISABLED');
    expectNoSecrets([missingConfirmation.body, disabled.body]);
  });

  it('rejects payloads with secrets safely', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/magazord/homologation/account-1/products/SKU-001/variations-real')
      .send({
        confirmRealMagazordWrite: true,
        confirmationPhrase: REAL_MAGAZORD_WRITE_CONFIRMATION_PHRASE,
        sku: 'SKU-001',
        authorization: 'Bearer secret',
      })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expectNoSecrets(response.body);
    expect(homologation.runRealVariationSync).not.toHaveBeenCalled();
  });

  it('can route an allowed mocked real wrapper without external calls', async () => {
    const response = await request(app.getHttpServer())
      .post('/admin/magazord/homologation/account-1/products/SKU-001/variations-real')
      .send({
        confirmRealMagazordWrite: true,
        confirmationPhrase: REAL_MAGAZORD_WRITE_CONFIRMATION_PHRASE,
        sku: 'SKU-001',
      })
      .expect(201);

    expect(response.body.data.writesPerformed).toBe(true);
    expectNoSecrets(response.body);
  });
});

function expectNoSecrets(value: unknown): void {
  const serialized = JSON.stringify(value);
  expect(serialized).not.toContain('Authorization');
  expect(serialized).not.toContain('Bearer');
  expect(serialized).not.toContain('access_token');
  expect(serialized).not.toContain('refresh_token');
  expect(serialized).not.toContain('magazordApiToken');
  expect(serialized).not.toContain('magazordApiSecret');
  expect(serialized).not.toContain('encrypted token');
  expect(serialized).not.toContain('encrypted secret');
}
