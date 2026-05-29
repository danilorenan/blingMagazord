import { SyncLogStatus } from '@prisma/client';
import { AppConfigService } from '../../src/config/app-config.service';
import { DatabaseService } from '../../src/database/database.service';
import { RedisHealthService } from '../../src/jobs/redis-health.service';
import { AlertObservabilityService } from '../../src/observability/services/alert-observability.service';
import { ErrorObservabilityService } from '../../src/observability/services/error-observability.service';
import { HomologationReadinessObservabilityService } from '../../src/observability/services/homologation-readiness-observability.service';
import { IntegrationHealthService } from '../../src/observability/services/integration-health.service';
import { PollingObservabilityService } from '../../src/observability/services/polling-observability.service';
import { QueueObservabilityService } from '../../src/observability/services/queue-observability.service';
import { SyncObservabilityService } from '../../src/observability/services/sync-observability.service';
import { PrometheusObservabilityService } from '../../src/observability/services/prometheus-observability.service';

function makeConfig(overrides: Record<string, unknown> = {}): AppConfigService {
  const values: Record<string, unknown> = {
    name: 'bling-magazord',
    version: '0.1.0',
    environment: 'test',
    blingApiBaseUrl: 'https://bling.example.test',
    blingTokenUrl: 'https://bling.example.test/token',
    magazordOrdersPath: '/pedidos',
    adminAuthEnabled: false,
    magazordRealSyncEnabled: false,
    blingRealReadEnabled: false,
    blingRealSyncEnabled: false,
    observabilityMaxRecentErrors: 50,
    observabilityMaxRecentRuns: 20,
    observabilityMaxRecentJobs: 50,
    observabilityStalePollingMinutes: 60,
    observabilityErrorRateWindowMinutes: 60,
    observabilityErrorRateAlertThreshold: 2,
    ...overrides,
  };

  return new Proxy(
    {},
    {
      get: (_target, property: string) => values[property],
    },
  ) as AppConfigService;
}

function makeDatabase(overrides: Record<string, unknown> = {}): DatabaseService {
  const count = jest.fn().mockResolvedValue(0);
  const findMany = jest.fn().mockResolvedValue([]);
  const findFirst = jest.fn().mockResolvedValue(null);
  const baseModel = { count, findMany, findFirst };
  const database = {
    ping: jest.fn().mockResolvedValue('ok'),
    integrationAccount: {
      count: jest.fn().mockResolvedValue(0),
      findUnique: jest.fn().mockResolvedValue(null),
    },
    pollingCursor: { findMany: jest.fn().mockResolvedValue([]) },
    pollingRun: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
    syncLog: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
    jobAttempt: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
    productMapping: baseModel,
    productVariationMapping: baseModel,
    productImageMapping: baseModel,
    priceSyncHistory: baseModel,
    stockSyncHistory: baseModel,
    orderMapping: baseModel,
    invoiceMapping: baseModel,
    cancellationEvent: baseModel,
    ...overrides,
  };

  return database as unknown as DatabaseService;
}

function makeQueue(failed = 0) {
  return {
    getJobCounts: jest.fn().mockResolvedValue({
      waiting: 1,
      active: 0,
      completed: 2,
      failed,
      delayed: 0,
      paused: 0,
    }),
    isPaused: jest.fn().mockResolvedValue(false),
    getJobs: jest.fn().mockResolvedValue([]),
  };
}

describe('observability services', () => {
  it('reports local dependency health without external calls', async () => {
    const service = new IntegrationHealthService(makeConfig(), makeDatabase(), {
      ping: jest.fn().mockResolvedValue('ok'),
    } as unknown as RedisHealthService);

    const status = await service.getSystemDependenciesStatus();

    expect(status.database.status).toBe('OK');
    expect(status.redis.status).toBe('OK');
    expect(status.bling.message).toContain('no external call');
  });

  it('sanitizes queue status and never returns job payload data', async () => {
    const queue = makeQueue(1);
    queue.getJobs = jest.fn().mockResolvedValue([
      {
        id: 'job-1',
        name: 'sync',
        failedReason: 'boom Authorization: Bearer secret',
        attemptsMade: 1,
        timestamp: Date.now(),
        finishedOn: Date.now(),
      },
    ]);
    const service = new QueueObservabilityService(
      { getQueue: jest.fn().mockReturnValue(queue) } as unknown as ConstructorParameters<
        typeof QueueObservabilityService
      >[0],
      { getQueue: jest.fn().mockReturnValue(makeQueue()) } as unknown as ConstructorParameters<
        typeof QueueObservabilityService
      >[1],
    );

    const statuses = await service.getQueuesStatus();

    expect(statuses[0]?.failed).toBe(1);
    expect(JSON.stringify(statuses)).not.toContain('data');
    expect(JSON.stringify(statuses)).not.toContain('<nfeProc>');
  });

  it('detects stale polling and sanitizes polling errors', async () => {
    const database = makeDatabase({
      pollingCursor: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'cursor-1',
            accountId: 'account-1',
            source: 'BLING',
            resource: 'INVOICES',
            status: 'ERROR',
            lastSuccessfulRunAt: new Date(Date.now() - 120 * 60_000),
            lastAttemptedRunAt: null,
            lastFetchedUpdatedAt: null,
            lastFetchedExternalId: null,
            lastError: '<nfeProc>secret xml</nfeProc>',
          },
        ]),
      },
      pollingRun: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
    });
    const service = new PollingObservabilityService(database, makeConfig());

    const status = await service.getPollingStatus('account-1');

    expect(status.staleCursors).toBe(1);
    expect(JSON.stringify(status)).not.toContain('secret xml');
  });

  it('summarizes sync counts safely', async () => {
    const database = makeDatabase();
    const service = new SyncObservabilityService(database);

    const status = await service.getGlobalSyncStatus();

    expect(status.catalog.products.total).toBe(0);
    expect(status.jobs.dead).toBe(0);
  });

  it('lists recent errors without stack, XML or secrets', async () => {
    const database = makeDatabase({
      syncLog: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'log-1',
            entity: 'INVOICE',
            entityId: 'inv-1',
            status: SyncLogStatus.ERROR,
            message: '<nfeProc>xml</nfeProc> access_token=secret',
            errorCode: 'ERR',
            retryable: false,
            requestId: 'req-1',
            createdAt: new Date(),
          },
        ]),
      },
      jobAttempt: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      pollingRun: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      orderMapping: { findMany: jest.fn().mockResolvedValue([]) },
      invoiceMapping: { findMany: jest.fn().mockResolvedValue([]) },
      cancellationEvent: { findMany: jest.fn().mockResolvedValue([]) },
    });
    const service = new ErrorObservabilityService(database, makeConfig());

    const errors = await service.listRecentErrors();

    expect(errors).toHaveLength(1);
    expect(JSON.stringify(errors)).not.toContain('<nfeProc>');
    expect(JSON.stringify(errors)).not.toContain('secret');
  });

  it('derives alerts for failed queues, stale polling and disabled admin auth', async () => {
    const service = new AlertObservabilityService(
      makeConfig({ adminAuthEnabled: false }),
      {
        getSystemDependenciesStatus: jest
          .fn()
          .mockResolvedValue({ database: { status: 'OK' }, redis: { status: 'OK' } }),
      } as unknown as IntegrationHealthService,
      {
        getQueuesStatus: jest
          .fn()
          .mockResolvedValue([{ queueName: 'orders-queue', failed: 1, waiting: 0 }]),
      } as unknown as QueueObservabilityService,
      {
        getPollingStatus: jest.fn().mockResolvedValue({ staleCursors: 1 }),
      } as unknown as PollingObservabilityService,
      {
        getErrorSummary: jest.fn().mockResolvedValue({ count: 2, items: [] }),
      } as unknown as ErrorObservabilityService,
    );

    const alerts = await service.getAlerts();

    expect(alerts.map((alert) => alert.code)).toEqual(
      expect.arrayContaining(['QUEUE_FAILED_JOBS', 'POLLING_STALE', 'ADMIN_AUTH_DISABLED_WARNING']),
    );
  });

  it('builds homologation readiness without exposing encrypted fields', async () => {
    const database = makeDatabase({
      integrationAccount: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'account-1',
          active: true,
          blingAccessTokenEncrypted: 'encrypted-token',
          blingRefreshTokenEncrypted: 'encrypted-refresh',
          blingTokenExpiresAt: new Date(),
          magazordBaseUrl: 'https://magazord.example.test',
          magazordApiTokenEncrypted: 'encrypted-mag-token',
          magazordApiSecretEncrypted: null,
        }),
      },
    });
    const service = new HomologationReadinessObservabilityService(
      makeConfig({ adminAuthEnabled: true }),
      database,
      {
        getQueuesStatus: jest.fn().mockResolvedValue([]),
      } as unknown as QueueObservabilityService,
    );

    const readiness = await service.getRealOperationReadiness('account-1');

    expect(readiness.ready).toBe(true);
    expect(JSON.stringify(readiness)).not.toContain('encrypted-token');
  });

  it('renders optional Prometheus text without sensitive labels', async () => {
    const service = new PrometheusObservabilityService(
      {
        getQueuesStatus: jest
          .fn()
          .mockResolvedValue([{ queueName: 'orders-queue', waiting: 1, failed: 0 }]),
      } as unknown as QueueObservabilityService,
      {
        getPollingStatus: jest.fn().mockResolvedValue({
          cursors: [{ source: 'BLING', resource: 'INVOICES', stale: false }],
        }),
      } as unknown as PollingObservabilityService,
      {
        getErrorSummary: jest.fn().mockResolvedValue({ count: 0 }),
      } as unknown as ErrorObservabilityService,
      {
        getGlobalSyncStatus: jest.fn().mockResolvedValue({ jobs: { dead: 0 } }),
      } as unknown as SyncObservabilityService,
    );

    const text = await service.renderMetrics();

    expect(text).toContain('bling_magazord_queue_waiting');
    expect(text).not.toContain('token');
  });
});
