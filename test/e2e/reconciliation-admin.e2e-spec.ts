import { INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ReconciliationAdminController } from '../../src/admin/reconciliation-admin.controller';
import { AppConfigService } from '../../src/config/app-config.service';
import { CatalogReconciliationService } from '../../src/reconciliation/services/catalog-reconciliation.service';
import { FiscalEventReconciliationService } from '../../src/reconciliation/services/fiscal-event-reconciliation.service';
import { InvoiceReconciliationService } from '../../src/reconciliation/services/invoice-reconciliation.service';
import { JobReconciliationService } from '../../src/reconciliation/services/job-reconciliation.service';
import { OrderReconciliationService } from '../../src/reconciliation/services/order-reconciliation.service';
import { PollingReconciliationService } from '../../src/reconciliation/services/polling-reconciliation.service';
import { ReconciliationActionService } from '../../src/reconciliation/services/reconciliation-action.service';
import { ReconciliationReportService } from '../../src/reconciliation/services/reconciliation-report.service';
import { setupApplication } from '../../src/setup-application';

const orderFinding = {
  id: 'finding-order-1',
  accountId: 'account-1',
  entityType: 'ORDER',
  entityId: 'mag-1',
  code: 'ORDER_READY_NOT_SYNCED_TO_BLING',
  severity: 'ERROR',
  status: 'OPEN',
  title: 'Order is not synced',
  message: 'safe',
  detectedAt: new Date().toISOString(),
  relatedEntities: [],
  blockers: [],
  warnings: [],
  suggestedActions: [
    {
      actionType: 'ENQUEUE_ORDER_SYNC_TO_BLING',
      label: 'Enqueue order sync',
      requiresConfirmation: true,
      riskLevel: 'LOW',
      jobPayloadPreview: { accountId: 'account-1', magazordOrderId: 'mag-1', force: false },
      reason: 'safe',
    },
  ],
  safeMetadata: {},
  nextRecommendedAction: 'Enqueue order sync',
};

@Module({
  controllers: [ReconciliationAdminController],
  providers: [
    { provide: AppConfigService, useValue: {} },
    { provide: ReconciliationReportService, useValue: {} },
    { provide: CatalogReconciliationService, useValue: {} },
    { provide: OrderReconciliationService, useValue: {} },
    { provide: InvoiceReconciliationService, useValue: {} },
    { provide: FiscalEventReconciliationService, useValue: {} },
    { provide: JobReconciliationService, useValue: {} },
    { provide: PollingReconciliationService, useValue: {} },
    { provide: ReconciliationActionService, useValue: {} },
  ],
})
class ReconciliationAdminTestModule {}

describe('Reconciliation admin e2e', () => {
  let app: INestApplication;
  let executeAction: jest.Mock;

  beforeEach(async () => {
    executeAction = jest.fn().mockResolvedValue({
      findingId: 'finding-order-1',
      actionType: 'ENQUEUE_ORDER_SYNC_TO_BLING',
      executed: true,
      queueName: 'orders-queue',
      jobName: 'sync-order-to-bling',
      jobId: 'job-id',
      status: 'ENQUEUED',
      warnings: [],
    });

    const moduleRef = await Test.createTestingModule({
      imports: [ReconciliationAdminTestModule],
    })
      .overrideProvider(AppConfigService)
      .useValue({
        reconciliationEnabled: true,
        reconciliationAdminEndpointsEnabled: true,
        reconciliationMaxFindings: 500,
        reconciliationMaxFindingsPerEntity: 100,
        reconciliationAllowRepairActions: true,
        reconciliationRequireConfirmationForRepair: true,
        reconciliationRepairConfirmationPhrase: 'I_UNDERSTAND_THIS_ENQUEUES_REPAIR_JOBS',
        reconciliationStaleOrderMinutes: 120,
        reconciliationStaleInvoiceMinutes: 120,
        reconciliationStaleCatalogMinutes: 240,
        reconciliationIncludeLowSeverity: true,
      })
      .overrideProvider(ReconciliationReportService)
      .useValue({
        getGlobalReport: jest.fn().mockResolvedValue({
          generatedAt: new Date().toISOString(),
          scope: 'GLOBAL',
          summary: { totalFindings: 1, critical: 0, errors: 1, warnings: 0, info: 0 },
          findings: [orderFinding],
          nextRecommendedActions: ['Enqueue order sync'],
          safetyWarnings: [],
        }),
        getAccountReport: jest.fn().mockResolvedValue({
          generatedAt: new Date().toISOString(),
          scope: 'ACCOUNT',
          accountId: 'account-1',
          summary: { totalFindings: 1, critical: 0, errors: 1, warnings: 0, info: 0 },
          findings: [orderFinding],
          nextRecommendedActions: ['Enqueue order sync'],
          safetyWarnings: [],
        }),
        getFindings: jest.fn().mockResolvedValue([orderFinding]),
        getFindingById: jest.fn().mockResolvedValue(orderFinding),
      })
      .overrideProvider(CatalogReconciliationService)
      .useValue({
        findFindings: jest
          .fn()
          .mockResolvedValue([{ ...orderFinding, code: 'PRODUCT_NOT_SYNCED_TO_MAGAZORD' }]),
      })
      .overrideProvider(OrderReconciliationService)
      .useValue({ findFindings: jest.fn().mockResolvedValue([orderFinding]) })
      .overrideProvider(InvoiceReconciliationService)
      .useValue({
        findFindings: jest
          .fn()
          .mockResolvedValue([{ ...orderFinding, code: 'INVOICE_READY_NOT_SYNCED_TO_MAGAZORD' }]),
      })
      .overrideProvider(FiscalEventReconciliationService)
      .useValue({
        findFindings: jest
          .fn()
          .mockResolvedValue([{ ...orderFinding, code: 'FISCAL_EVENT_READY_NOT_SYNCED' }]),
      })
      .overrideProvider(JobReconciliationService)
      .useValue({
        findFindings: jest.fn().mockResolvedValue([{ ...orderFinding, code: 'JOB_DEAD' }]),
      })
      .overrideProvider(PollingReconciliationService)
      .useValue({
        findFindings: jest.fn().mockResolvedValue([{ ...orderFinding, code: 'POLLING_STALE' }]),
      })
      .overrideProvider(ReconciliationActionService)
      .useValue({
        previewAction: jest.fn().mockResolvedValue({
          findingId: 'finding-order-1',
          actionType: 'ENQUEUE_ORDER_SYNC_TO_BLING',
          executed: false,
          status: 'PREVIEW',
          jobPayloadPreview: { accountId: 'account-1', magazordOrderId: 'mag-1' },
          warnings: [],
        }),
        executeAction,
      })
      .compile();

    app = moduleRef.createNestApplication();
    setupApplication(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('returns status, reports and domain findings without secrets', async () => {
    await request(app.getHttpServer()).get('/admin/reconciliation/status').expect(200);
    await request(app.getHttpServer()).get('/admin/reconciliation/report').expect(200);
    await request(app.getHttpServer())
      .get('/admin/reconciliation/accounts/account-1/report')
      .expect(200);
    await request(app.getHttpServer())
      .get('/admin/reconciliation/accounts/account-1/catalog')
      .expect(200);
    await request(app.getHttpServer())
      .get('/admin/reconciliation/accounts/account-1/orders')
      .expect(200);
    await request(app.getHttpServer())
      .get('/admin/reconciliation/accounts/account-1/invoices')
      .expect(200);
    await request(app.getHttpServer())
      .get('/admin/reconciliation/accounts/account-1/fiscal-events')
      .expect(200);
    await request(app.getHttpServer())
      .get('/admin/reconciliation/accounts/account-1/jobs')
      .expect(200);
    const response = await request(app.getHttpServer())
      .get('/admin/reconciliation/accounts/account-1/polling')
      .expect(200);

    expect(JSON.stringify(response.body)).not.toMatch(
      /access_token|refresh_token|client_secret|Authorization|Bearer|x-admin-api-key|<nfeProc>/i,
    );
  });

  it('previews and executes action through controller only when requested', async () => {
    const preview = await request(app.getHttpServer())
      .post(
        '/admin/reconciliation/findings/finding-order-1/actions/ENQUEUE_ORDER_SYNC_TO_BLING/preview',
      )
      .send({})
      .expect(201);

    expect(preview.body.data.executed).toBe(false);
    expect(executeAction).not.toHaveBeenCalled();

    const execute = await request(app.getHttpServer())
      .post(
        '/admin/reconciliation/findings/finding-order-1/actions/ENQUEUE_ORDER_SYNC_TO_BLING/execute',
      )
      .send({
        confirmRepairAction: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_ENQUEUES_REPAIR_JOBS',
      })
      .expect(201);

    expect(execute.body.data.status).toBe('ENQUEUED');
    expect(executeAction).toHaveBeenCalledTimes(1);
  });
});
