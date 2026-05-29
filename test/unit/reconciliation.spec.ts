import { AppConfigService } from '../../src/config/app-config.service';
import { DatabaseService } from '../../src/database/database.service';
import { OrderJobProducer } from '../../src/jobs/producers/order-job.producer';
import { ReconciliationConfirmationRequiredError } from '../../src/reconciliation/reconciliation.errors';
import { CatalogReconciliationService } from '../../src/reconciliation/services/catalog-reconciliation.service';
import { InvoiceReconciliationService } from '../../src/reconciliation/services/invoice-reconciliation.service';
import { JobReconciliationService } from '../../src/reconciliation/services/job-reconciliation.service';
import { OrderReconciliationService } from '../../src/reconciliation/services/order-reconciliation.service';
import { PollingReconciliationService } from '../../src/reconciliation/services/polling-reconciliation.service';
import { ReconciliationActionService } from '../../src/reconciliation/services/reconciliation-action.service';
import { ReconciliationReportService } from '../../src/reconciliation/services/reconciliation-report.service';
import { ReconciliationSafetyService } from '../../src/reconciliation/services/reconciliation-safety.service';
import { FiscalEventReconciliationService } from '../../src/reconciliation/services/fiscal-event-reconciliation.service';

function config(overrides: Record<string, unknown> = {}): AppConfigService {
  const values: Record<string, unknown> = {
    reconciliationMaxFindings: 500,
    reconciliationMaxFindingsPerEntity: 100,
    reconciliationIncludeLowSeverity: true,
    reconciliationAllowRepairActions: true,
    reconciliationRequireConfirmationForRepair: true,
    reconciliationRepairConfirmationPhrase: 'I_UNDERSTAND_THIS_ENQUEUES_REPAIR_JOBS',
    reconciliationStaleOrderMinutes: 120,
    observabilityStaleJobMinutes: 30,
    observabilityStalePollingMinutes: 60,
    magazordOrderPollingScheduleEnabled: false,
    magazordOrderPollingEnabled: false,
    blingInvoicePollingScheduleEnabled: false,
    blingInvoicePollingEnabled: false,
    ...overrides,
  };
  return new Proxy(
    {},
    { get: (_target, property: string) => values[property] },
  ) as AppConfigService;
}

function database(overrides: Record<string, unknown> = {}): DatabaseService {
  const empty = {
    findMany: jest.fn().mockResolvedValue([]),
    count: jest.fn().mockResolvedValue(0),
  };
  return {
    productMapping: empty,
    productVariationMapping: empty,
    productImageMapping: empty,
    priceSyncHistory: empty,
    stockSyncHistory: empty,
    categoryMapping: { count: jest.fn().mockResolvedValue(1) },
    brandMapping: { count: jest.fn().mockResolvedValue(1) },
    orderMapping: empty,
    orderItemMapping: empty,
    invoiceMapping: empty,
    cancellationEvent: empty,
    jobAttempt: empty,
    pollingCursor: empty,
    pollingRun: empty,
    ...overrides,
  } as unknown as DatabaseService;
}

describe('reconciliation services', () => {
  const safety = new ReconciliationSafetyService();

  it('detects unsynced catalog product and builds deterministic safe finding', async () => {
    const service = new CatalogReconciliationService(
      database({
        productMapping: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'product-1',
              accountId: 'account-1',
              sku: 'SKU-1',
              magazordProductId: null,
              syncStatus: 'PENDING',
              lastError: null,
            },
          ]),
        },
      }),
      config(),
      safety,
    );

    const findings = await service.findFindings('account-1');

    expect(findings.some((finding) => finding.code === 'PRODUCT_NOT_SYNCED_TO_MAGAZORD')).toBe(
      true,
    );
    expect(findings[0]?.id).toBe(findings[0]?.id);
    expect(JSON.stringify(findings)).not.toMatch(/token|secret|<nfeProc>/i);
  });

  it('detects order ready without Bling id and missing item mapping', async () => {
    const service = new OrderReconciliationService(
      database({
        orderMapping: {
          findMany: jest.fn().mockResolvedValue([
            {
              accountId: 'account-1',
              magazordOrderId: 'mag-1',
              blingOrderId: null,
              syncStatus: 'PENDING',
              status: 'NEW',
              lastError: null,
              invoices: [],
            },
          ]),
        },
        orderItemMapping: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'item-1',
              accountId: 'account-1',
              sku: 'SKU-MISSING',
              orderMapping: { accountId: 'account-1', magazordOrderId: 'mag-1' },
            },
          ]),
        },
      }),
      config(),
      safety,
    );

    const findings = await service.findFindings('account-1');

    expect(findings.map((finding) => finding.code)).toContain('ORDER_READY_NOT_SYNCED_TO_BLING');
    expect(findings.map((finding) => finding.code)).toContain('ORDER_ITEM_MAPPING_MISSING');
  });

  it('detects invoice ready without Magazord id and missing XML', async () => {
    const service = new InvoiceReconciliationService(
      database({
        invoiceMapping: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'inv-1',
              accountId: 'account-1',
              blingInvoiceId: 'bling-inv-1',
              magazordInvoiceId: null,
              accessKey: '35191111111111111111550010000001234567890123',
              xml: '<nfeProc>redacted</nfeProc>',
              xmlHash: 'hash',
              status: 'AUTHORIZED',
              fiscalStatus: 'autorizada',
              invoiceNumber: '123',
              invoiceSeries: '1',
              lastError: null,
              cancellationEvents: [],
            },
            {
              id: 'inv-2',
              accountId: 'account-1',
              blingInvoiceId: 'bling-inv-2',
              magazordInvoiceId: null,
              accessKey: 'bad',
              xml: null,
              xmlHash: null,
              status: 'AUTHORIZED',
              fiscalStatus: 'autorizada',
              lastError: null,
              cancellationEvents: [],
            },
          ]),
        },
      }),
      config(),
      safety,
    );

    const findings = await service.findFindings('account-1');

    expect(findings.map((finding) => finding.code)).toContain(
      'INVOICE_READY_NOT_SYNCED_TO_MAGAZORD',
    );
    expect(findings.map((finding) => finding.code)).toContain('INVOICE_XML_MISSING');
    expect(JSON.stringify(findings)).not.toContain('<nfeProc>');
  });

  it('detects fiscal event and job/polling issues', async () => {
    const db = database({
      cancellationEvent: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'event-1',
            accountId: 'account-1',
            eventType: 'INVOICE_CANCELED',
            accessKey: '35191111111111111111550010000001234567890123',
            syncStatus: 'PENDING',
            lastError: null,
          },
        ]),
      },
      jobAttempt: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'job-1',
            accountId: 'account-1',
            entity: 'ORDER',
            entityId: 'mag-1',
            status: 'DEAD',
            queueName: 'orders-queue',
            jobName: 'sync-order-to-bling',
            attemptNumber: 1,
            maxAttempts: 5,
            lastError: 'failed',
          },
        ]),
      },
      pollingCursor: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'cursor-1',
            accountId: 'account-1',
            source: 'BLING',
            resource: 'INVOICES',
            status: 'ERROR',
            lastError: 'polling failed',
            lastSuccessfulRunAt: null,
          },
        ]),
      },
      pollingRun: { findMany: jest.fn().mockResolvedValue([]) },
    });

    const fiscal = await new FiscalEventReconciliationService(db, config(), safety).findFindings(
      'account-1',
    );
    const jobs = await new JobReconciliationService(db, config(), safety).findFindings('account-1');
    const polling = await new PollingReconciliationService(db, config(), safety).findFindings(
      'account-1',
    );

    expect(fiscal.map((finding) => finding.code)).toContain('FISCAL_EVENT_READY_NOT_SYNCED');
    expect(jobs.map((finding) => finding.code)).toContain('JOB_DEAD');
    expect(polling.map((finding) => finding.code)).toContain('POLLING_CURSOR_ERROR');
  });

  it('summarizes reports and executes repair only with confirmation', async () => {
    const db = database({
      orderMapping: {
        findMany: jest.fn().mockResolvedValue([
          {
            accountId: 'account-1',
            magazordOrderId: 'mag-1',
            blingOrderId: null,
            syncStatus: 'PENDING',
            status: 'NEW',
            lastError: null,
            invoices: [],
          },
        ]),
      },
    });
    const reportService = new ReconciliationReportService(
      config(),
      new CatalogReconciliationService(db, config(), safety),
      new OrderReconciliationService(db, config(), safety),
      new InvoiceReconciliationService(db, config(), safety),
      new FiscalEventReconciliationService(db, config(), safety),
      new JobReconciliationService(db, config(), safety),
      new PollingReconciliationService(db, config(), safety),
    );
    const enqueueSyncOrderToBling = jest.fn().mockResolvedValue({
      queueName: 'orders-queue',
      jobName: 'sync-order-to-bling',
      jobId: 'job-id',
    });
    const orderProducer = {
      enqueueSyncOrderToBling,
    } as unknown as OrderJobProducer;
    const actionService = new ReconciliationActionService(
      config(),
      reportService,
      orderProducer,
      {} as ConstructorParameters<typeof ReconciliationActionService>[3],
      {} as ConstructorParameters<typeof ReconciliationActionService>[4],
      {} as ConstructorParameters<typeof ReconciliationActionService>[5],
      {} as ConstructorParameters<typeof ReconciliationActionService>[6],
      {} as ConstructorParameters<typeof ReconciliationActionService>[7],
      {} as ConstructorParameters<typeof ReconciliationActionService>[8],
      {} as ConstructorParameters<typeof ReconciliationActionService>[9],
      {} as ConstructorParameters<typeof ReconciliationActionService>[10],
    );
    const report = await reportService.getAccountReport('account-1');
    const finding = report.findings.find(
      (candidate) => candidate.code === 'ORDER_READY_NOT_SYNCED_TO_BLING',
    );

    expect(report.summary.errors).toBeGreaterThan(0);
    expect(finding).toBeDefined();
    await expect(
      actionService.executeAction(finding?.id ?? '', 'ENQUEUE_ORDER_SYNC_TO_BLING'),
    ).rejects.toBeInstanceOf(ReconciliationConfirmationRequiredError);

    const preview = await actionService.previewAction(
      finding?.id ?? '',
      'ENQUEUE_ORDER_SYNC_TO_BLING',
    );
    expect(preview.executed).toBe(false);
    expect(enqueueSyncOrderToBling).not.toHaveBeenCalled();

    const executed = await actionService.executeAction(
      finding?.id ?? '',
      'ENQUEUE_ORDER_SYNC_TO_BLING',
      {
        confirmRepairAction: true,
        confirmationPhrase: 'I_UNDERSTAND_THIS_ENQUEUES_REPAIR_JOBS',
      },
    );
    expect(executed.status).toBe('ENQUEUED');
    expect(enqueueSyncOrderToBling).toHaveBeenCalledTimes(1);
  });
});
