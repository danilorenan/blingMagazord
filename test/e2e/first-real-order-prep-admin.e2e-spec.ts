import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { FirstRealOrderPrepAdminController } from '../../src/admin/first-real-order-prep-admin.controller';
import { AppConfigService } from '../../src/config/app-config.service';
import { FirstRealOrderPrepReadBlockedError } from '../../src/first-real-order-prep/first-real-order-prep.errors';
import { FirstRealOrderDryRunPrepService } from '../../src/first-real-order-prep/services/first-real-order-dry-run-prep.service';
import { FirstRealOrderEnvGuideService } from '../../src/first-real-order-prep/services/first-real-order-env-guide.service';
import { FirstRealOrderMagazordReadService } from '../../src/first-real-order-prep/services/first-real-order-magazord-read.service';
import { FirstRealOrderPrepReportService } from '../../src/first-real-order-prep/services/first-real-order-prep-report.service';
import { FirstRealOrderPrepStatusService } from '../../src/first-real-order-prep/services/first-real-order-prep-status.service';
import { FirstRealOrderSkuAnalysisService } from '../../src/first-real-order-prep/services/first-real-order-sku-analysis.service';
import { setupApplication } from '../../src/setup-application';

describe('FirstRealOrderPrepAdminController (e2e)', () => {
  let app: INestApplication;
  const accountId = '22222222-2222-4222-8222-222222222222';
  const sessionId = '11111111-1111-4111-8111-111111111111';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [FirstRealOrderPrepAdminController],
      providers: [
        {
          provide: AppConfigService,
          useValue: { firstRealOrderPrepAdminEndpointsEnabled: true },
        },
        {
          provide: FirstRealOrderPrepStatusService,
          useValue: {
            getStatus: jest.fn().mockResolvedValue({
              enabled: false,
              allowMagazordRead: false,
              blockBlingWrite: true,
            }),
          },
        },
        {
          provide: FirstRealOrderEnvGuideService,
          useValue: {
            getEnvGuide: jest.fn().mockResolvedValue({
              envToSetForReadOnlyPreparation: [
                'FIRST_REAL_ORDER_PREP_ALLOWED_MAGAZORD_ORDER_IDS=MAGAZORD_ORDER_ID_PILOTO',
              ],
              envToKeepOff: ['BLING_REAL_SYNC_ENABLED=false'],
            }),
          },
        },
        {
          provide: FirstRealOrderMagazordReadService,
          useValue: {
            readOnePreview: jest.fn().mockRejectedValue(new FirstRealOrderPrepReadBlockedError()),
          },
        },
        {
          provide: FirstRealOrderSkuAnalysisService,
          useValue: {
            analyze: jest.fn().mockResolvedValue({
              detectedSkus: ['SKU_PILOTO'],
              missingMappings: ['SKU_PILOTO'],
              readyForPrepare: false,
              mappingCommands: [{ sku: 'SKU_PILOTO' }],
            }),
          },
        },
        {
          provide: FirstRealOrderDryRunPrepService,
          useValue: {
            createWizardSession: jest.fn().mockResolvedValue({ sessionId }),
            previewFromRealRead: jest
              .fn()
              .mockRejectedValue(new FirstRealOrderPrepReadBlockedError()),
            prepareFromRealRead: jest
              .fn()
              .mockResolvedValue({ readiness: { readyForDryRun: true } }),
            createDryRunAndRun: jest.fn().mockResolvedValue({
              sessionId,
              pilotRunId: 'pilot-1',
              realBlingWritePerformed: false,
            }),
          },
        },
        {
          provide: FirstRealOrderPrepReportService,
          useValue: {
            getPreRealExecutionReport: jest.fn().mockResolvedValue({
              sessionId,
              noRealExecutionHappened: true,
              blockers: ['BLING_DRY_RUN_MISSING'],
            }),
          },
        },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves status, env guide, SKU analysis and blocked read preview safely', async () => {
    const status = await request(app.getHttpServer())
      .get('/admin/first-real-order-prep/status')
      .expect(200);
    const envGuide = await request(app.getHttpServer())
      .get(`/admin/first-real-order-prep/env-guide/${accountId}`)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/admin/first-real-order-prep/${accountId}/magazord-orders/read-one-preview`)
      .send({ magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO' })
      .expect(403);
    const analysis = await request(app.getHttpServer())
      .post(`/admin/first-real-order-prep/${accountId}/magazord-orders/analyze-skus`)
      .send({ magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO', orderPreview: rawOrder() })
      .expect(201);
    expect(JSON.stringify(analysis.body)).toContain('SKU_PILOTO');
    expectNoSecrets([status.body, envGuide.body, analysis.body]);
  });

  it('creates wizard session, blocks real-read preview by default and returns prep report', async () => {
    const created = await request(app.getHttpServer())
      .post(`/admin/first-real-order-prep/${accountId}/magazord-orders/create-wizard-session`)
      .send({
        magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO',
        allowedSkus: ['SKU_PILOTO'],
        notes: 'Preparacao primeiro pedido real',
      })
      .expect(201);
    expect(created.body.data.sessionId).toBe(sessionId);
    await request(app.getHttpServer())
      .post(`/admin/first-real-order-prep/sessions/${sessionId}/preview-from-real-read`)
      .send({ magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO' })
      .expect(403);
    await request(app.getHttpServer())
      .post(`/admin/first-real-order-prep/sessions/${sessionId}/prepare-from-real-read`)
      .send({ magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO' })
      .expect(201);
    const dryRun = await request(app.getHttpServer())
      .post(`/admin/first-real-order-prep/sessions/${sessionId}/create-dry-run-and-run`)
      .send({ pilotRunName: 'Primeiro pedido real - dry run', force: false })
      .expect(201);
    const report = await request(app.getHttpServer())
      .get(`/admin/first-real-order-prep/sessions/${sessionId}/pre-real-execution-report`)
      .expect(200);
    expect(JSON.stringify(dryRun.body)).toContain('"realBlingWritePerformed":false');
    expect(JSON.stringify(report.body)).toContain('"noRealExecutionHappened":true');
    expectNoSecrets([created.body, dryRun.body, report.body]);
  });
});

function rawOrder() {
  return {
    id: 'MAGAZORD_ORDER_ID_PILOTO',
    cliente: { nome: 'Cliente Teste', documento: '12345678901', email: 'cliente@example.com' },
    itens: [{ sku: 'SKU_PILOTO', quantidade: 1, valorUnitario: 99.9 }],
    valorTotal: 99.9,
  };
}

function expectNoSecrets(value: unknown): void {
  const serialized = JSON.stringify(value);
  expect(serialized).not.toContain('access_token');
  expect(serialized).not.toContain('refresh_token');
  expect(serialized).not.toContain('client_secret');
  expect(serialized).not.toContain('Authorization');
  expect(serialized).not.toContain('Bearer');
  expect(serialized).not.toContain('x-admin-api-key');
  expect(serialized).not.toContain('ADMIN_AUTH_API_KEY_HASH');
  expect(serialized).not.toContain('ENCRYPTION_KEY');
  expect(serialized).not.toContain('magazordApiToken');
  expect(serialized).not.toContain('magazordApiSecret');
  expect(serialized).not.toContain('12345678901');
  expect(serialized).not.toContain('cliente@example.com');
}
