import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { RealOrderPilotAdminController } from '../../src/admin/real-order-pilot-admin.controller';
import { AppConfigService } from '../../src/config/app-config.service';
import {
  RealOrderPilotDisabledError,
  RealOrderPilotReadBlockedError,
} from '../../src/real-order-pilot/real-order-pilot.errors';
import { RealOrderPilotDryRunService } from '../../src/real-order-pilot/services/real-order-pilot-dry-run.service';
import { RealOrderPilotExecutionService } from '../../src/real-order-pilot/services/real-order-pilot-execution.service';
import { RealOrderPilotPreparationService } from '../../src/real-order-pilot/services/real-order-pilot-preparation.service';
import { RealOrderPilotReadinessService } from '../../src/real-order-pilot/services/real-order-pilot-readiness.service';
import { RealOrderPilotReportService } from '../../src/real-order-pilot/services/real-order-pilot-report.service';
import { RealOrderPilotSelectionService } from '../../src/real-order-pilot/services/real-order-pilot-selection.service';
import { RealOrderPilotStatusService } from '../../src/real-order-pilot/services/real-order-pilot-status.service';
import { setupApplication } from '../../src/setup-application';
import { RealOrderPilotBlingVerificationService } from '../../src/real-order-pilot/services/real-order-pilot-bling-verification.service';
import { RealOrderPilotRawDataDebugService } from '../../src/real-order-pilot/services/real-order-pilot-raw-data-debug.service';
import { OrderBlingSyncService } from '../../src/domain/orders/order-bling-sync.service';
import { OrderDepositSplitService } from '../../src/domain/orders/order-deposit-split.service';
import { RealOrderPilotContactFlowService } from '../../src/real-order-pilot/services/real-order-pilot-contact-flow.service';
import { RealOrderPilotRoutingDebugService } from '../../src/real-order-pilot/services/real-order-pilot-routing-debug.service';

describe('Real order pilot admin e2e', () => {
  let app: INestApplication;
  const status = { getStatus: jest.fn().mockResolvedValue({ enabled: false, blockers: [] }) };
  const selection = {
    previewOrder: jest.fn().mockRejectedValue(new RealOrderPilotReadBlockedError()),
  };
  const preparation = {
    prepareLocal: jest.fn().mockResolvedValue({
      prepared: { magazordOrderId: 'mag-order-1', itemCount: 1 },
      readiness: { readyForDryRun: true, blockers: [] },
    }),
  };
  const readiness = {
    getReadiness: jest.fn().mockResolvedValue({ readyForDryRun: true, blockers: [] }),
  };
  const dryRun = {
    dryRunBling: jest.fn().mockResolvedValue({
      action: 'DRY_RUN',
      dryRunRegistered: true,
      payloadPreview: { numeroLoja: 'MAGAZORD-mag-order-1' },
    }),
  };
  const execution = {
    preview: jest.fn().mockResolvedValue({ canExecuteReal: false, blockers: ['FLAGS_OFF'] }),
    execute: jest.fn().mockRejectedValue(new RealOrderPilotDisabledError()),
    manualVerify: jest.fn().mockResolvedValue({ verified: true }),
  };
  const report = {
    getPostExecutionReport: jest.fn().mockResolvedValue({
      orderMapping: { magazordOrderId: 'mag-order-1', blingOrderIdPresent: false },
    }),
    getFinalReport: jest.fn().mockResolvedValue({
      reportType: 'FIRST_REAL_ORDER_STAGE_38_FINAL_REPORT',
      writesPerformed: false,
      noExternalWritesPerformedByReport: true,
      antiDuplicationEvidence: { localHasBlingOrderId: true },
      environmentSafety: { blingRealSyncBlocked: true },
    }),
  };
  const blingVerification = {
    verify: jest.fn().mockResolvedValue({
      localMapping: { magazordOrderId: 'mag-order-1', blingOrderId: 'bling-order-1' },
      consistency: { apiFoundById: true },
    }),
  };
  const orderBlingSync = {
    debugBlingPayloadForRealExecution: jest.fn().mockResolvedValue({
      validForRealExecution: false,
      blockers: ['CUSTOMER_DOCUMENT_MISSING'],
      warnings: [],
      payloadPreview: { numeroLoja: 'MAGAZORD-mag-order-1' },
      suspectedRiskFields: ['contato.numeroDocumento'],
      localValidationErrors: [
        { path: 'contato.numeroDocumento', message: 'Customer CPF/CNPJ is required.' },
      ],
      providerErrorSample: {
        providerStatus: 400,
        providerErrorCode: 'VALIDATION_ERROR',
        providerMessage: 'Campo invalido',
      },
    }),
  };
  const orderDepositSplit = {
    preview: jest.fn().mockResolvedValue({
      orderSplitPreview: {
        splitRequired: true,
        modelReadiness: {
          orderSubMappingSupported: true,
          migrationRequired: false,
          executionAllowed: false,
        },
        groups: [
          {
            depositId: '251',
            targetBlingAccountSlug: 'loja-real-oauth',
            skus: ['SKU-1'],
            idempotencyPreview: { idempotencyStatus: 'BLOCKED' },
          },
          {
            depositId: '250',
            targetBlingAccountSlug: 'bling-determine',
            skus: ['SKU-2'],
            idempotencyPreview: { idempotencyStatus: 'BLOCKED' },
          },
        ],
        globalBlockers: ['MULTI_DEPOSIT_ORDER_SPLIT_REQUIRED'],
        writesPerformed: false,
      },
      writesPerformed: false,
    }),
  };
  const rawDataDebug = {
    debug: jest.fn().mockResolvedValue({
      topLevelKeys: ['pessoaNome', 'pessoaCpfCnpj'],
      candidateCustomerPaths: [
        { path: 'pessoaNome', found: true, value: 'Cli***' },
        { path: 'pessoaCpfCnpj', found: true, value: '123***01' },
      ],
      candidateAddressPaths: [],
      candidatePaymentPaths: [],
      candidateTotalsPaths: [],
      requiredFieldsFound: { customerName: true, customerDocument: true },
      missingRequiredFields: [],
      piiRedactionApplied: true,
    }),
  };
  const contactFlow = {
    preview: jest.fn().mockResolvedValue({
      action: 'PREVIEW',
      validForContactExecution: true,
      contactPreview: { nome: 'Cliente ***', numeroDocumento: '123***01' },
      writesPerformed: false,
    }),
    dryRun: jest.fn().mockResolvedValue({
      action: 'DRY_RUN',
      validForContactExecution: true,
      writesPerformed: false,
    }),
    execute: jest.fn().mockResolvedValue({
      action: 'SKIPPED',
      blingContactId: 'bling-contact-1',
      foundBeforeCreate: true,
      writesPerformed: false,
      saleCreated: false,
      orderCreated: false,
    }),
    verifyByDocument: jest.fn().mockResolvedValue({
      found: true,
      blingContactId: 'bling-contact-1',
      writesPerformed: false,
    }),
  };
  const routingDebug = {
    debug: jest.fn().mockResolvedValue({
      routingIdentityStatus: 'NOT_FOUND',
      routingEvidenceDiscovery: {
        rawTopLevelKeys: ['data'],
        candidateRoutingFields: [],
        itemRoutingConsistency: {
          itemCount: 1,
          distinctDepositoIds: ['251'],
          distinctDepositoNomes: ['CAME KIDS'],
          allItemsSameDeposito: true,
          status: 'CONSISTENT',
          recommendedRoutingField: 'arrayPedidoRastreio[*].pedidoItem[*].deposito',
          blockers: [],
          warnings: [],
        },
        missingRoutingEvidence: ['No strong merchant/store field was found.'],
      },
      confidence: 0,
      writesPerformed: false,
    }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [RealOrderPilotAdminController],
      providers: [
        { provide: AppConfigService, useValue: { realOrderPilotAdminEndpointsEnabled: true } },
        { provide: RealOrderPilotStatusService, useValue: status },
        { provide: RealOrderPilotSelectionService, useValue: selection },
        { provide: RealOrderPilotPreparationService, useValue: preparation },
        { provide: RealOrderPilotReadinessService, useValue: readiness },
        { provide: RealOrderPilotDryRunService, useValue: dryRun },
        { provide: RealOrderPilotExecutionService, useValue: execution },
        { provide: RealOrderPilotReportService, useValue: report },
        { provide: RealOrderPilotBlingVerificationService, useValue: blingVerification },
        { provide: OrderBlingSyncService, useValue: orderBlingSync },
        { provide: OrderDepositSplitService, useValue: orderDepositSplit },
        { provide: RealOrderPilotRawDataDebugService, useValue: rawDataDebug },
        { provide: RealOrderPilotContactFlowService, useValue: contactFlow },
        { provide: RealOrderPilotRoutingDebugService, useValue: routingDebug },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('exposes safe status and blocks real read by default', async () => {
    await request(app.getHttpServer()).get('/admin/real-order-pilot/status').expect(200);
    await request(app.getHttpServer())
      .post('/admin/real-order-pilot/account-1/magazord-orders/preview')
      .send({ magazordOrderId: 'mag-order-1' })
      .expect(403);
  });

  it('prepares, checks readiness, dry-runs, previews execution and reports safely', async () => {
    const prepare = await request(app.getHttpServer())
      .post('/admin/real-order-pilot/account-1/magazord-orders/prepare-local')
      .send({ magazordOrderId: 'mag-order-1', source: 'MANUAL_PAYLOAD', order: rawOrder() })
      .expect(201);
    const ready = await request(app.getHttpServer())
      .get('/admin/real-order-pilot/account-1/magazord-orders/mag-order-1/readiness')
      .expect(200);
    const dry = await request(app.getHttpServer())
      .post('/admin/real-order-pilot/account-1/magazord-orders/mag-order-1/dry-run-bling')
      .send({ pilotRunId: 'run-1' })
      .expect(201);
    const preview = await request(app.getHttpServer())
      .post('/admin/real-order-pilot/account-1/magazord-orders/mag-order-1/real-execution-preview')
      .send({ pilotRunId: 'run-1' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/admin/real-order-pilot/account-1/magazord-orders/mag-order-1/execute-real-bling')
      .send({ pilotRunId: 'run-1' })
      .expect(403);
    const verify = await request(app.getHttpServer())
      .post('/admin/real-order-pilot/account-1/magazord-orders/mag-order-1/manual-verify-bling')
      .send({ pilotRunId: 'run-1', verified: true, note: 'Pedido conferido no painel do Bling' })
      .expect(201);
    const finalReport = await request(app.getHttpServer())
      .get('/admin/real-order-pilot/account-1/magazord-orders/mag-order-1/post-execution-report')
      .expect(200);
    const stage38FinalReport = await request(app.getHttpServer())
      .get('/admin/real-order-pilot/account-1/magazord-orders/mag-order-1/final-report')
      .expect(200);
    const verification = await request(app.getHttpServer())
      .get('/admin/real-order-pilot/account-1/magazord-orders/mag-order-1/bling-verification')
      .expect(200);
    const payloadDebug = await request(app.getHttpServer())
      .get('/admin/real-order-pilot/account-1/magazord-orders/mag-order-1/bling-payload-debug')
      .expect(200);
    const rawDebug = await request(app.getHttpServer())
      .get('/admin/real-order-pilot/account-1/magazord-orders/mag-order-1/raw-data-debug')
      .expect(200);
    const routingDebugResponse = await request(app.getHttpServer())
      .get('/admin/real-order-pilot/account-1/magazord-orders/mag-order-1/routing-debug')
      .expect(200);
    const splitPreview = await request(app.getHttpServer())
      .get('/admin/real-order-pilot/account-1/magazord-orders/mag-order-1/split-preview')
      .expect(200);
    const contactPreview = await request(app.getHttpServer())
      .get('/admin/real-order-pilot/account-1/magazord-orders/mag-order-1/bling-contact-preview')
      .expect(200);
    const contactDryRun = await request(app.getHttpServer())
      .post('/admin/real-order-pilot/account-1/magazord-orders/mag-order-1/dry-run-bling-contact')
      .send({})
      .expect(201);
    const contactUpsert = await request(app.getHttpServer())
      .post('/admin/real-order-pilot/account-1/magazord-orders/mag-order-1/upsert-one-real-contact')
      .send({
        confirmRealContact: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_CONTACT',
      })
      .expect(201);
    const contactVerification = await request(app.getHttpServer())
      .get(
        '/admin/real-order-pilot/account-1/magazord-orders/mag-order-1/bling-contact-verification',
      )
      .expect(200);

    expect(prepare.body.data.prepared.itemCount).toBe(1);
    expect(ready.body.data.readyForDryRun).toBe(true);
    expect(dry.body.data.action).toBe('DRY_RUN');
    expect(preview.body.data.canExecuteReal).toBe(false);
    expect(verify.body.data.verified).toBe(true);
    expect(finalReport.body.data.orderMapping.blingOrderIdPresent).toBe(false);
    expect(stage38FinalReport.body.data.writesPerformed).toBe(false);
    expect(stage38FinalReport.body.data.noExternalWritesPerformedByReport).toBe(true);
    expect(verification.body.data.consistency.apiFoundById).toBe(true);
    expect(payloadDebug.body.data.validForRealExecution).toBe(false);
    expect(payloadDebug.body.data.blockers).toContain('CUSTOMER_DOCUMENT_MISSING');
    expect(payloadDebug.body.data.providerErrorSample.providerStatus).toBe(400);
    expect(rawDebug.body.data.piiRedactionApplied).toBe(true);
    expect(routingDebugResponse.body.data.writesPerformed).toBe(false);
    expect(routingDebugResponse.body.data.routingEvidenceDiscovery).toBeDefined();
    expect(
      routingDebugResponse.body.data.routingEvidenceDiscovery.itemRoutingConsistency.status,
    ).toBe('CONSISTENT');
    expect(contactPreview.body.data.writesPerformed).toBe(false);
    expect(splitPreview.body.data.orderSplitPreview.splitRequired).toBe(true);
    expect(splitPreview.body.data.orderSplitPreview.modelReadiness.executionAllowed).toBe(false);
    expect(splitPreview.body.data.writesPerformed).toBe(false);
    expect(contactDryRun.body.data.action).toBe('DRY_RUN');
    expect(contactDryRun.body.data.writesPerformed).toBe(false);
    expect(contactUpsert.body.data.action).toBe('SKIPPED');
    expect(contactUpsert.body.data.orderCreated).toBe(false);
    expect(contactVerification.body.data.found).toBe(true);
    expectNoSecrets([
      prepare.body,
      ready.body,
      dry.body,
      preview.body,
      verify.body,
      finalReport.body,
      stage38FinalReport.body,
      verification.body,
      payloadDebug.body,
      rawDebug.body,
      routingDebugResponse.body,
      splitPreview.body,
      contactPreview.body,
      contactDryRun.body,
      contactUpsert.body,
      contactVerification.body,
    ]);
  });
});

function rawOrder() {
  return {
    id: 'mag-order-1',
    cliente: { nome: 'Cliente Teste', documento: '12345678901', email: 'cliente@example.com' },
    itens: [{ sku: 'SKU-001', quantidade: 1, valorUnitario: 99.9, valorTotal: 99.9 }],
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
}
