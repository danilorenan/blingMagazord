import { MagazordOrderPollingService } from '../../src/domain/orders/magazord-order-polling.service';
import { MagazordOrderPollingSchedulerService } from '../../src/domain/orders/magazord-order-polling-scheduler.service';
import { MagazordOrderPollingGuardService } from '../../src/domain/polling/polling-guard.service';
import { PollingCursorService } from '../../src/domain/polling/polling-cursor.service';
import { PollingRunService } from '../../src/domain/polling/polling-run.service';
import { PollingDisabledError } from '../../src/domain/polling/polling.errors';

describe('Magazord order polling', () => {
  it('guard blocks disabled polling and allows allowlisted account', async () => {
    const guard = new MagazordOrderPollingGuardService(
      config({ enabled: false }) as never,
      { findById: jest.fn().mockResolvedValue({ slug: 'loja-1', active: true }) } as never,
    );
    await expect(guard.assertPollingAllowed('account-1', 'MANUAL')).rejects.toBeInstanceOf(
      PollingDisabledError,
    );

    const allowed = new MagazordOrderPollingGuardService(
      config({ enabled: true, allowedAccountSlugs: ['loja-1'] }) as never,
      { findById: jest.fn().mockResolvedValue({ slug: 'loja-1', active: true }) } as never,
    );
    await expect(allowed.assertPollingAllowed('account-1', 'MANUAL')).resolves.toBeUndefined();
    await expect(allowed.getPollingGuardStatus('account-1')).resolves.toMatchObject({
      accountAllowed: true,
      blockers: [],
    });
  });

  it('cursor and run services persist state safely', async () => {
    const db = dbMock();
    const cursorService = new PollingCursorService(db as never);
    const runService = new PollingRunService(db as never);
    db.pollingCursor.upsert.mockResolvedValue({ id: 'cursor-1' });
    db.pollingCursor.update.mockResolvedValue({ id: 'cursor-1', status: 'IDLE' });
    db.pollingRun.create.mockResolvedValue({ id: 'run-1' });
    db.pollingRun.update.mockResolvedValue({ id: 'run-1', status: 'SUCCESS' });
    db.pollingRun.findMany.mockResolvedValue([{ id: 'run-1' }]);

    await cursorService.getOrCreateCursor('account-1', 'MAGAZORD', 'ORDERS');
    await cursorService.markRunning('cursor-1');
    await cursorService.markSuccess('cursor-1', { cursorValue: '2026-05-18T00:00:00.000Z' });
    await cursorService.markError('cursor-1', new Error('token should be safe'));
    await cursorService.resetCursor('account-1', 'MAGAZORD', 'ORDERS', {
      reason: 'test',
      lastFetchedUpdatedAt: new Date('2026-05-18T00:00:00Z'),
    });
    await runService.createRun({
      accountId: 'account-1',
      source: 'MAGAZORD',
      resource: 'ORDERS',
      mode: 'MANUAL',
    });
    await runService.markSuccess('run-1', {
      fetchedCount: 1,
      enqueuedCount: 1,
      skippedCount: 0,
      failedCount: 0,
      pageCount: 1,
    });
    await expect(runService.listRuns({ accountId: 'account-1' })).resolves.toHaveLength(1);
  });

  it('dry-run returns window without fetching or enqueuing by default', async () => {
    const service = pollingService();
    const result = await service.dryRunPollOrders('account-1', {
      updatedAfter: new Date('2026-05-18T00:00:00Z'),
      maxPages: 1,
      maxOrders: 10,
      fetchPreview: false,
    });
    expect(result.dryRun).toBe(true);
    expect(result.warnings).toContain('FETCH_PREVIEW_DISABLED');
    expect(serviceDeps.ordersClient.listOrdersUpdatedAfter).not.toHaveBeenCalled();
    expect(serviceDeps.orderJobs.enqueuePrepareMagazordOrder).not.toHaveBeenCalled();
  });

  it('run-once paginates, deduplicates and enqueues prepare jobs', async () => {
    const service = pollingService();
    serviceDeps.ordersClient.listOrdersUpdatedAfter
      .mockResolvedValueOnce([order('mag-1'), order('mag-1')])
      .mockResolvedValueOnce([order('mag-2')]);
    const result = await service.pollOrdersOnce('account-1', {
      updatedAfter: new Date('2026-05-18T00:00:00Z'),
      maxPages: 2,
      maxOrders: 10,
      enqueueSyncToBling: false,
    });
    expect(result.fetchedCount).toBe(3);
    expect(result.enqueuedCount).toBe(2);
    expect(result.skippedCount).toBe(1);
    expect(serviceDeps.orderJobs.enqueuePrepareMagazordOrder).toHaveBeenCalledTimes(2);
    expect(serviceDeps.cursorService.markSuccess).toHaveBeenCalled();
    expect(serviceDeps.runService.markSuccess).toHaveBeenCalled();
  });

  it('does not advance cursor on external error and scheduler stays disabled', async () => {
    const service = pollingService();
    serviceDeps.ordersClient.listOrdersUpdatedAfter.mockRejectedValueOnce(new Error('500'));
    await expect(
      service.pollOrdersOnce('account-1', { updatedAfter: new Date('2026-05-18T00:00:00Z') }),
    ).rejects.toThrow('500');
    expect(serviceDeps.cursorService.markError).toHaveBeenCalled();
    expect(serviceDeps.cursorService.markSuccess).not.toHaveBeenCalled();

    const accounts = { findMany: jest.fn() };
    const scheduler = new MagazordOrderPollingSchedulerService(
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
  ordersClient: { listOrdersUpdatedAfter: jest.fn() },
  orderJobs: { enqueuePrepareMagazordOrder: jest.fn(), enqueueSyncOrderToBling: jest.fn() },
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
  serviceDeps.ordersClient.listOrdersUpdatedAfter.mockResolvedValue([]);
  serviceDeps.orderJobs.enqueuePrepareMagazordOrder.mockResolvedValue({ jobId: 'job-1' });
  serviceDeps.orderJobs.enqueueSyncOrderToBling.mockResolvedValue({ jobId: 'job-2' });
  return new MagazordOrderPollingService(
    config({ enabled: true }) as never,
    serviceDeps.guard as never,
    serviceDeps.cursorService as never,
    serviceDeps.runService as never,
    serviceDeps.ordersClient as never,
    serviceDeps.orderJobs as never,
    serviceDeps.syncLogs as never,
  );
}

function config(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    magazordOrderPollingEnabled: overrides.enabled ?? true,
    magazordOrderPollingScheduleEnabled: overrides.scheduleEnabled ?? false,
    magazordOrderPollingCron: '*/10 * * * *',
    magazordOrderPollingLookbackMinutes: 30,
    magazordOrderPollingMaxPages: 3,
    magazordOrderPollingPageSize: 2,
    magazordOrderPollingMaxOrdersPerRun: 100,
    magazordOrderPollingEnqueueSyncToBling: false,
    magazordOrderPollingAllowedAccountSlugs: overrides.allowedAccountSlugs ?? [],
    magazordOrderPollingRequireAccountAllowlist: true,
  };
}

function order(id: string) {
  return { id, dataAtualizacao: `2026-05-18T00:00:0${id.endsWith('2') ? '2' : '1'}Z` };
}

function dbMock() {
  return {
    pollingCursor: { upsert: jest.fn(), update: jest.fn() },
    pollingRun: { create: jest.fn(), update: jest.fn(), findMany: jest.fn(), findFirst: jest.fn() },
  };
}
