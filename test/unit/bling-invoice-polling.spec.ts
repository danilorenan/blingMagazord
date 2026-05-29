import { BlingInvoicePollingService } from '../../src/domain/invoices/bling-invoice-polling.service';
import { BlingInvoicePollingSchedulerService } from '../../src/domain/invoices/bling-invoice-polling-scheduler.service';
import { BlingInvoicePollingGuardService } from '../../src/domain/polling/bling-invoice-polling-guard.service';
import { PollingCursorService } from '../../src/domain/polling/polling-cursor.service';
import { PollingRunService } from '../../src/domain/polling/polling-run.service';
import { PollingDisabledError } from '../../src/domain/polling/polling.errors';

describe('Bling invoice polling', () => {
  it('guard blocks disabled polling and allows allowlisted account', async () => {
    const guard = new BlingInvoicePollingGuardService(
      config({ enabled: false }) as never,
      { findById: jest.fn().mockResolvedValue({ slug: 'loja-1', active: true }) } as never,
    );
    await expect(guard.assertPollingAllowed('account-1', 'MANUAL')).rejects.toBeInstanceOf(
      PollingDisabledError,
    );

    const allowed = new BlingInvoicePollingGuardService(
      config({ enabled: true, allowedAccountSlugs: ['loja-1'] }) as never,
      { findById: jest.fn().mockResolvedValue({ slug: 'loja-1', active: true }) } as never,
    );
    await expect(allowed.assertPollingAllowed('account-1', 'MANUAL')).resolves.toBeUndefined();
    await expect(allowed.getPollingGuardStatus('account-1')).resolves.toMatchObject({
      accountAllowed: true,
      blockers: [],
    });
  });

  it('cursor and run services support BLING + INVOICES', async () => {
    const db = dbMock();
    const cursorService = new PollingCursorService(db as never);
    const runService = new PollingRunService(db as never);
    db.pollingCursor.upsert.mockResolvedValue({ id: 'cursor-1' });
    db.pollingCursor.update.mockResolvedValue({ id: 'cursor-1', status: 'IDLE' });
    db.pollingRun.create.mockResolvedValue({ id: 'run-1' });
    db.pollingRun.update.mockResolvedValue({ id: 'run-1', status: 'SUCCESS' });
    db.pollingRun.findMany.mockResolvedValue([{ id: 'run-1' }]);

    await cursorService.getOrCreateCursor('account-1', 'BLING', 'INVOICES');
    await cursorService.markRunning('cursor-1');
    await cursorService.markSuccess('cursor-1', { cursorValue: '2026-05-18T00:00:00.000Z' });
    await cursorService.markError('cursor-1', new Error('Authorization should be safe'));
    await cursorService.resetCursor('account-1', 'BLING', 'INVOICES', {
      reason: 'test',
      lastFetchedUpdatedAt: new Date('2026-05-18T00:00:00Z'),
    });
    await runService.createRun({
      accountId: 'account-1',
      source: 'BLING',
      resource: 'INVOICES',
      mode: 'MANUAL',
    });
    await runService.markSuccess('run-1', {
      fetchedCount: 1,
      enqueuedCount: 1,
      skippedCount: 0,
      failedCount: 0,
      pageCount: 1,
    });
    await expect(
      runService.listRuns({ accountId: 'account-1', source: 'BLING', resource: 'INVOICES' }),
    ).resolves.toHaveLength(1);
  });

  it('dry-run returns window without fetching or enqueuing by default', async () => {
    const service = pollingService();
    const result = await service.dryRunPollInvoices('account-1', {
      updatedAfter: new Date('2026-05-18T00:00:00Z'),
      maxPages: 1,
      maxInvoices: 10,
      fetchPreview: false,
    });
    expect(result.dryRun).toBe(true);
    expect(result.warnings).toContain('FETCH_PREVIEW_DISABLED');
    expect(serviceDeps.invoicesClient.listInvoicesUpdatedAfter).not.toHaveBeenCalled();
    expect(serviceDeps.invoiceJobs.enqueuePrepareBlingInvoice).not.toHaveBeenCalled();
  });

  it('run-once paginates, deduplicates and enqueues invoice jobs', async () => {
    const service = pollingService();
    serviceDeps.invoicesClient.listInvoicesUpdatedAfter
      .mockResolvedValueOnce([invoice('inv-1'), invoice('inv-1')])
      .mockResolvedValueOnce([invoice('inv-2')]);
    const result = await service.pollInvoicesOnce('account-1', {
      updatedAfter: new Date('2026-05-18T00:00:00Z'),
      maxPages: 2,
      maxInvoices: 10,
      enqueueSyncToMagazord: false,
    });
    expect(result.fetchedCount).toBe(3);
    expect(result.enqueuedCount).toBe(2);
    expect(result.skippedCount).toBe(1);
    expect(serviceDeps.invoiceJobs.enqueuePrepareBlingInvoice).toHaveBeenCalledTimes(2);
    expect(serviceDeps.cursorService.markSuccess).toHaveBeenCalled();
    expect(serviceDeps.runService.markSuccess).toHaveBeenCalled();
  });

  it('enqueues optional sync and fiscal event without leaking XML', async () => {
    const service = pollingService();
    const largeXml = `<nfeProc>${'x'.repeat(70_000)}</nfeProc>`;
    serviceDeps.invoicesClient.listInvoicesUpdatedAfter.mockResolvedValueOnce([
      invoice('inv-cancel', { status: 'cancelada', xml: largeXml }),
    ]);
    const result = await service.pollInvoicesOnce('account-1', {
      updatedAfter: new Date('2026-05-18T00:00:00Z'),
      maxPages: 1,
      maxInvoices: 1,
      enqueueSyncToMagazord: true,
      enqueueFiscalEvents: true,
    });

    expect(result.enqueuedCount).toBe(3);
    expect(serviceDeps.invoiceJobs.enqueueSyncInvoiceToMagazord).toHaveBeenCalledWith(
      expect.objectContaining({ blingInvoiceId: 'inv-cancel' }),
    );
    expect(serviceDeps.fiscalEventJobs.enqueuePrepareFiscalEvent).toHaveBeenCalled();
    const payload = JSON.stringify(
      serviceDeps.invoiceJobs.enqueuePrepareBlingInvoice.mock.calls[0]?.[0],
    );
    expect(payload).not.toContain(largeXml);
    expect(payload).toContain('XML omitted from polling job payload');
  });

  it('does not advance cursor on external error and scheduler stays disabled', async () => {
    const service = pollingService();
    serviceDeps.invoicesClient.listInvoicesUpdatedAfter.mockRejectedValueOnce(new Error('500'));
    await expect(
      service.pollInvoicesOnce('account-1', { updatedAfter: new Date('2026-05-18T00:00:00Z') }),
    ).rejects.toThrow('500');
    expect(serviceDeps.cursorService.markError).toHaveBeenCalled();
    expect(serviceDeps.cursorService.markSuccess).not.toHaveBeenCalled();

    const accounts = { findMany: jest.fn() };
    const scheduler = new BlingInvoicePollingSchedulerService(
      config({ scheduleEnabled: false }) as never,
      accounts as never,
      service,
    );
    scheduler.onModuleInit();
    expect(accounts.findMany).not.toHaveBeenCalled();
  });
});

const serviceDeps = {
  guard: { assertPollingAllowed: jest.fn(), getPollingGuardStatus: jest.fn() },
  cursorService: {
    getOrCreateCursor: jest.fn(),
    markRunning: jest.fn(),
    markSuccess: jest.fn(),
    markError: jest.fn(),
  },
  runService: {
    createRun: jest.fn(),
    markSuccess: jest.fn(),
    markPartial: jest.fn(),
    markError: jest.fn(),
  },
  invoicesClient: { listInvoicesUpdatedAfter: jest.fn() },
  invoiceJobs: {
    enqueuePrepareBlingInvoice: jest.fn(),
    enqueueSyncInvoiceToMagazord: jest.fn(),
  },
  fiscalEventJobs: { enqueuePrepareFiscalEvent: jest.fn() },
  syncLogs: { logInfo: jest.fn(), logSuccess: jest.fn(), logError: jest.fn() },
};

function pollingService() {
  jest.clearAllMocks();
  serviceDeps.guard.assertPollingAllowed.mockResolvedValue(undefined);
  serviceDeps.cursorService.getOrCreateCursor.mockResolvedValue({
    id: 'cursor-1',
    cursorValue: null,
    lastFetchedUpdatedAt: null,
    lastFetchedExternalId: null,
  });
  serviceDeps.runService.createRun.mockResolvedValue({ id: 'run-1' });
  serviceDeps.invoicesClient.listInvoicesUpdatedAfter.mockResolvedValue([]);
  serviceDeps.invoiceJobs.enqueuePrepareBlingInvoice.mockResolvedValue({ jobId: 'job-1' });
  serviceDeps.invoiceJobs.enqueueSyncInvoiceToMagazord.mockResolvedValue({ jobId: 'job-2' });
  serviceDeps.fiscalEventJobs.enqueuePrepareFiscalEvent.mockResolvedValue({ jobId: 'job-3' });
  return new BlingInvoicePollingService(
    config({ enabled: true }) as never,
    serviceDeps.guard as never,
    serviceDeps.cursorService as never,
    serviceDeps.runService as never,
    serviceDeps.invoicesClient as never,
    serviceDeps.invoiceJobs as never,
    serviceDeps.fiscalEventJobs as never,
    serviceDeps.syncLogs as never,
  );
}

function config(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    blingInvoicePollingEnabled: overrides.enabled ?? true,
    blingInvoicePollingScheduleEnabled: overrides.scheduleEnabled ?? false,
    blingInvoicePollingCron: '*/15 * * * *',
    blingInvoicePollingLookbackMinutes: 60,
    blingInvoicePollingMaxPages: 3,
    blingInvoicePollingPageSize: 2,
    blingInvoicePollingMaxInvoicesPerRun: 100,
    blingInvoicePollingEnqueueSyncToMagazord: false,
    blingInvoicePollingEnqueueFiscalEvents: false,
    blingInvoicePollingAllowedAccountSlugs: overrides.allowedAccountSlugs ?? [],
    blingInvoicePollingRequireAccountAllowlist: true,
    blingInvoicePollingRejectLargeXml: true,
    blingInvoicePollingMaxXmlBytes: 65_536,
  };
}

function invoice(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    chaveAcesso: `35191111111111111111550010000001234567890${id.endsWith('2') ? '222' : '111'}`,
    dataEmissao: `2026-05-18T00:00:0${id.endsWith('2') ? '2' : '1'}Z`,
    status: 'autorizada',
    ...overrides,
  };
}

function dbMock() {
  return {
    pollingCursor: { upsert: jest.fn(), update: jest.fn() },
    pollingRun: { create: jest.fn(), update: jest.fn(), findMany: jest.fn(), findFirst: jest.fn() },
  };
}
