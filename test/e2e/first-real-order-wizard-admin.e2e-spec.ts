import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { FirstRealOrderWizardAdminController } from '../../src/admin/first-real-order-wizard-admin.controller';
import { AppConfigService } from '../../src/config/app-config.service';
import { FirstRealOrderWizardRealExecutionBlockedError } from '../../src/first-real-order-wizard/first-real-order-wizard.errors';
import { FirstRealOrderChecklistService } from '../../src/first-real-order-wizard/services/first-real-order-checklist.service';
import { FirstRealOrderDryRunFlowService } from '../../src/first-real-order-wizard/services/first-real-order-dry-run-flow.service';
import { FirstRealOrderExecutionFlowService } from '../../src/first-real-order-wizard/services/first-real-order-execution-flow.service';
import { FirstRealOrderPromotionFlowService } from '../../src/first-real-order-wizard/services/first-real-order-promotion-flow.service';
import { FirstRealOrderReportService } from '../../src/first-real-order-wizard/services/first-real-order-report.service';
import { FirstRealOrderSessionService } from '../../src/first-real-order-wizard/services/first-real-order-session.service';
import { FirstRealOrderSkuMappingService } from '../../src/first-real-order-wizard/services/first-real-order-sku-mapping.service';
import { FirstRealOrderWizardStatusService } from '../../src/first-real-order-wizard/services/first-real-order-wizard-status.service';
import { setupApplication } from '../../src/setup-application';

describe('FirstRealOrderWizardAdminController (e2e)', () => {
  let app: INestApplication;
  const sessionId = '11111111-1111-4111-8111-111111111111';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [FirstRealOrderWizardAdminController],
      providers: [
        {
          provide: AppConfigService,
          useValue: { firstRealOrderWizardAdminEndpointsEnabled: true },
        },
        {
          provide: FirstRealOrderWizardStatusService,
          useValue: {
            getStatus: jest.fn().mockResolvedValue({
              enabled: false,
              realExecutionBlockedByDefault: true,
            }),
          },
        },
        {
          provide: FirstRealOrderSessionService,
          useValue: {
            createSession: jest.fn().mockResolvedValue({ session: { id: sessionId } }),
            getSession: jest.fn().mockResolvedValue({ id: sessionId }),
            previewOrder: jest.fn().mockResolvedValue({
              detectedSkus: ['SKU_PILOTO'],
              preview: { customer: { email: 'cl***@example.com', document: '123***01' } },
            }),
          },
        },
        {
          provide: FirstRealOrderChecklistService,
          useValue: { getChecklist: jest.fn().mockResolvedValue({ blockers: ['DRY_RUN_DONE'] }) },
        },
        {
          provide: FirstRealOrderSkuMappingService,
          useValue: {
            getChecklist: jest.fn().mockResolvedValue({
              missingMappings: [],
              readyForPrepareLocal: true,
            }),
          },
        },
        {
          provide: FirstRealOrderDryRunFlowService,
          useValue: {
            prepareLocal: jest.fn().mockResolvedValue({ readiness: { readyForDryRun: true } }),
            createDryRunPilot: jest.fn().mockResolvedValue({ pilotRunId: 'pilot-1' }),
            runDryRun: jest.fn().mockResolvedValue({ action: 'DRY_RUN' }),
          },
        },
        {
          provide: FirstRealOrderPromotionFlowService,
          useValue: {
            readyForReal: jest
              .fn()
              .mockResolvedValue({ readyForReal: false, blockers: ['FLAGS_OFF'] }),
            promotionPreview: jest.fn().mockResolvedValue({ readyToPromote: false }),
            promotionChecklist: jest.fn().mockResolvedValue({ checks: [] }),
            promote: jest
              .fn()
              .mockRejectedValue(new FirstRealOrderWizardRealExecutionBlockedError()),
          },
        },
        {
          provide: FirstRealOrderExecutionFlowService,
          useValue: {
            executionPreview: jest.fn().mockResolvedValue({ canExecuteReal: false }),
            executeOneRealOrder: jest
              .fn()
              .mockRejectedValue(new FirstRealOrderWizardRealExecutionBlockedError()),
            manualVerify: jest.fn().mockResolvedValue({ verified: true }),
            freeze: jest.fn().mockResolvedValue({ status: 'PAUSED' }),
            abort: jest.fn().mockResolvedValue({ status: 'ABORTED' }),
          },
        },
        {
          provide: FirstRealOrderReportService,
          useValue: { getFinalReport: jest.fn().mockResolvedValue({ session: { id: sessionId } }) },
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

  it('serves status, creates session and runs safe dry-run path', async () => {
    const status = await request(app.getHttpServer())
      .get('/admin/first-real-order-wizard/status')
      .expect(200);
    const created = await request(app.getHttpServer())
      .post('/admin/first-real-order-wizard/sessions')
      .send({
        accountId: '22222222-2222-4222-8222-222222222222',
        magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO',
        allowedSkus: ['SKU_PILOTO'],
      })
      .expect(201);
    await request(app.getHttpServer())
      .get(`/admin/first-real-order-wizard/sessions/${sessionId}/checklist`)
      .expect(200);
    const preview = await request(app.getHttpServer())
      .post(`/admin/first-real-order-wizard/sessions/${sessionId}/preview-order`)
      .send({ source: 'MANUAL_PAYLOAD', order: rawOrder() })
      .expect(201);
    await request(app.getHttpServer())
      .get(`/admin/first-real-order-wizard/sessions/${sessionId}/sku-mapping-checklist`)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/admin/first-real-order-wizard/sessions/${sessionId}/prepare-local`)
      .send({ source: 'MANUAL_PAYLOAD', order: rawOrder() })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/admin/first-real-order-wizard/sessions/${sessionId}/create-dry-run-pilot`)
      .send({ name: 'Primeiro pedido real controlado - DRY RUN' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/admin/first-real-order-wizard/sessions/${sessionId}/run-dry-run`)
      .send({ force: false })
      .expect(201);
    expect(created.body.data.session.id).toBe(sessionId);
    expect(JSON.stringify(preview.body)).not.toContain('cliente@example.com');
    expectNoSecrets([status.body, created.body, preview.body]);
  });

  it('reports readiness, blocks real execution and supports operator controls', async () => {
    await request(app.getHttpServer())
      .get(`/admin/first-real-order-wizard/sessions/${sessionId}/ready-for-real`)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/admin/first-real-order-wizard/sessions/${sessionId}/promotion-preview`)
      .send({})
      .expect(201);
    await request(app.getHttpServer())
      .get(`/admin/first-real-order-wizard/sessions/${sessionId}/promotion-checklist`)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/admin/first-real-order-wizard/sessions/${sessionId}/promote-real-controlled`)
      .send({
        confirmPromotion: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC',
      })
      .expect(403);
    await request(app.getHttpServer())
      .post(`/admin/first-real-order-wizard/sessions/${sessionId}/execution-preview`)
      .send({})
      .expect(201);
    await request(app.getHttpServer())
      .post(`/admin/first-real-order-wizard/sessions/${sessionId}/execute-one-real-order`)
      .send({
        confirmRealOrderPilot: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER',
      })
      .expect(403);
    await request(app.getHttpServer())
      .post(`/admin/first-real-order-wizard/sessions/${sessionId}/manual-verify`)
      .send({ verified: true, note: 'Pedido conferido no painel Bling' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/admin/first-real-order-wizard/sessions/${sessionId}/freeze`)
      .send({ reason: 'Pausar antes de nova acao' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/admin/first-real-order-wizard/sessions/${sessionId}/abort`)
      .send({ reason: 'Abortar piloto' })
      .expect(201);
    const report = await request(app.getHttpServer())
      .get(`/admin/first-real-order-wizard/sessions/${sessionId}/final-report`)
      .expect(200);
    expectNoSecrets(report.body);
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
