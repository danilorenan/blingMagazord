import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { FirstRealOrderOperationAdminController } from '../../src/admin/first-real-order-operation-admin.controller';
import { AppConfigService } from '../../src/config/app-config.service';
import { FirstRealOrderDryRunFlowService } from '../../src/first-real-order-operation/services/first-real-order-dry-run-flow.service';
import { FirstRealOrderMappingValidationService } from '../../src/first-real-order-operation/services/first-real-order-mapping-validation.service';
import { FirstRealOrderOperationPlanService } from '../../src/first-real-order-operation/services/first-real-order-operation-plan.service';
import { FirstRealOrderOperationReportService } from '../../src/first-real-order-operation/services/first-real-order-operation-report.service';
import { FirstRealOrderOperationStatusService } from '../../src/first-real-order-operation/services/first-real-order-operation-status.service';
import { FirstRealOrderRealReadFlowService } from '../../src/first-real-order-operation/services/first-real-order-real-read-flow.service';
import { FirstRealOrderSessionFlowService } from '../../src/first-real-order-operation/services/first-real-order-session-flow.service';
import { FirstRealOrderSkuResolutionFlowService } from '../../src/first-real-order-operation/services/first-real-order-sku-resolution-flow.service';
import { setupApplication } from '../../src/setup-application';

describe('FirstRealOrderOperationAdminController (e2e)', () => {
  let app: INestApplication;
  const accountId = '22222222-2222-4222-8222-222222222222';
  const sessionId = '11111111-1111-4111-8111-111111111111';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [FirstRealOrderOperationAdminController],
      providers: [
        {
          provide: AppConfigService,
          useValue: { firstRealOrderOperationAdminEndpointsEnabled: true },
        },
        {
          provide: FirstRealOrderOperationStatusService,
          useValue: {
            getStatus: jest.fn().mockResolvedValue({
              enabled: false,
              blockBlingWrite: true,
              blockers: ['FIRST_REAL_ORDER_OPERATION_DISABLED'],
            }),
          },
        },
        {
          provide: FirstRealOrderOperationPlanService,
          useValue: {
            getPlan: jest.fn().mockResolvedValue({
              envToEnableForThisStage: ['FIRST_REAL_ORDER_PREP_ALLOW_MAGAZORD_READ=true'],
              envThatMustRemainOff: ['BLING_REAL_SYNC_ENABLED=false'],
            }),
          },
        },
        {
          provide: FirstRealOrderRealReadFlowService,
          useValue: {
            readAndAnalyze: jest.fn().mockResolvedValue({
              readBlocked: true,
              blockers: ['MAGAZORD_READ_BLOCKED'],
              writesPerformed: false,
            }),
          },
        },
        {
          provide: FirstRealOrderSkuResolutionFlowService,
          useValue: {
            createRequiredMappingPreview: jest.fn().mockReturnValue({
              automaticMappingCreated: false,
              mappingCommands: [{ sku: 'SKU_PILOTO', command: 'placeholder' }],
            }),
          },
        },
        {
          provide: FirstRealOrderMappingValidationService,
          useValue: {
            validateMappings: jest
              .fn()
              .mockResolvedValueOnce({
                allMapped: false,
                missingSkus: ['SKU_FAKE'],
                blockers: ['SKU_MAPPING_MISSING:SKU_FAKE'],
              })
              .mockResolvedValue({
                allMapped: true,
                mappedSkus: ['SKU_PILOTO'],
                missingSkus: [],
              }),
          },
        },
        {
          provide: FirstRealOrderSessionFlowService,
          useValue: {
            startSessionFromOrder: jest.fn().mockResolvedValue({
              sessionId,
              sessionCreated: true,
              writesPerformed: false,
            }),
            abort: jest.fn().mockResolvedValue({ sessionId, writesPerformed: false }),
          },
        },
        {
          provide: FirstRealOrderDryRunFlowService,
          useValue: {
            prepareAndDryRun: jest.fn().mockResolvedValue({
              sessionId,
              pilotRunId: 'pilot-1',
              promotedRealControlled: false,
              writesPerformed: false,
            }),
          },
        },
        {
          provide: FirstRealOrderOperationReportService,
          useValue: {
            getOperationReport: jest.fn().mockResolvedValue({
              sessionId,
              noRealExecutionHappened: true,
              statement: 'Nenhuma escrita real no Bling foi executada nesta etapa.',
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

  it('serves status and plan safely', async () => {
    const status = await request(app.getHttpServer())
      .get('/admin/first-real-order-operation/status')
      .expect(200);
    const plan = await request(app.getHttpServer())
      .get(`/admin/first-real-order-operation/plan/${accountId}`)
      .expect(200);
    expect(JSON.stringify(status.body)).toContain('"blockBlingWrite":true');
    expect(JSON.stringify(plan.body)).toContain('FIRST_REAL_ORDER_PREP_ALLOW_MAGAZORD_READ=true');
    expectNoSecrets([status.body, plan.body]);
  });

  it('returns read blockers, mapping preview and mapping validation', async () => {
    const read = await request(app.getHttpServer())
      .post(`/admin/first-real-order-operation/${accountId}/read-and-analyze`)
      .send({ magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO' })
      .expect(201);
    const mappingPreview = await request(app.getHttpServer())
      .post(`/admin/first-real-order-operation/${accountId}/create-required-mapping-preview`)
      .send({
        magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO',
        detectedSkus: ['SKU_PILOTO'],
      })
      .expect(201);
    const missing = await request(app.getHttpServer())
      .post(`/admin/first-real-order-operation/${accountId}/validate-mappings`)
      .send({ magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO', skus: ['SKU_FAKE'] })
      .expect(201);
    const mapped = await request(app.getHttpServer())
      .post(`/admin/first-real-order-operation/${accountId}/validate-mappings`)
      .send({ magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO', skus: ['SKU_PILOTO'] })
      .expect(201);
    expect(JSON.stringify(read.body)).toContain('MAGAZORD_READ_BLOCKED');
    expect(JSON.stringify(mappingPreview.body)).toContain('automaticMappingCreated');
    expect(JSON.stringify(missing.body)).toContain('SKU_MAPPING_MISSING:SKU_FAKE');
    expect(JSON.stringify(mapped.body)).toContain('"allMapped":true');
    expectNoSecrets([read.body, mappingPreview.body, missing.body, mapped.body]);
  });

  it('starts session, runs dry-run sequence, reports and aborts safely', async () => {
    const started = await request(app.getHttpServer())
      .post(`/admin/first-real-order-operation/${accountId}/start-session-from-order`)
      .send({
        magazordOrderId: 'MAGAZORD_ORDER_ID_PILOTO',
        allowedSkus: ['SKU_PILOTO'],
        notes: 'Primeiro pedido real - preparacao',
      })
      .expect(201);
    const dryRun = await request(app.getHttpServer())
      .post(`/admin/first-real-order-operation/sessions/${sessionId}/prepare-and-dry-run`)
      .send({ pilotRunName: 'Primeiro pedido real - dry run', force: false })
      .expect(201);
    const report = await request(app.getHttpServer())
      .get(`/admin/first-real-order-operation/sessions/${sessionId}/operation-report`)
      .expect(200);
    const aborted = await request(app.getHttpServer())
      .post(`/admin/first-real-order-operation/sessions/${sessionId}/abort`)
      .send({ reason: 'Abortando teste' })
      .expect(201);
    expect(JSON.stringify(started.body)).toContain('"sessionCreated":true');
    expect(JSON.stringify(dryRun.body)).toContain('"promotedRealControlled":false');
    expect(JSON.stringify(report.body)).toContain('"noRealExecutionHappened":true');
    expect(JSON.stringify(aborted.body)).toContain('"writesPerformed":false');
    expectNoSecrets([started.body, dryRun.body, report.body, aborted.body]);
  });
});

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
