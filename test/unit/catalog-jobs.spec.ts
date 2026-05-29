import { ConflictDomainError, ValidationDomainError } from '../../src/common/errors/domain-errors';
import { JobAttemptService } from '../../src/domain/sync/job-attempt.service';
import {
  CATALOG_JOB_NAMES,
  CATALOG_PRODUCT_QUEUE,
} from '../../src/jobs/queues/catalog-queue.constants';
import {
  SyncProductStockJobPayloadSchema,
  SyncSimpleProductJobPayloadSchema,
} from '../../src/jobs/schemas/catalog-job.schemas';
import { CatalogJobProcessorService } from '../../src/jobs/services/catalog-job-processor.service';
import { CatalogJobQueueService } from '../../src/jobs/services/catalog-job-queue.service';
import { CatalogJobRetryService } from '../../src/jobs/services/catalog-job-retry.service';
import { buildCatalogJobId } from '../../src/jobs/utils/catalog-job-id';
import { assertNoSensitiveJobPayload } from '../../src/jobs/utils/catalog-job-security';

describe('catalog jobs', () => {
  it('validates job payloads and rejects secrets', () => {
    expect(
      SyncSimpleProductJobPayloadSchema.parse({
        accountId: 'account-1',
        sku: 'SKU-001',
        force: false,
      }),
    ).toMatchObject({ accountId: 'account-1', sku: 'SKU-001', force: false });
    expect(() => SyncSimpleProductJobPayloadSchema.parse({ accountId: 'account-1' })).toThrow();
    expect(() =>
      SyncProductStockJobPayloadSchema.parse({
        accountId: 'account-1',
        sku: 'SKU-001',
        authorization: 'Bearer secret',
      }),
    ).toThrow();
    expect(() => {
      assertNoSensitiveJobPayload({ client_secret: 'secret' });
    }).toThrow(ValidationDomainError);
  });

  it('builds deterministic hashed job ids without leaking payload data', () => {
    const first = buildCatalogJobId(CATALOG_JOB_NAMES.SYNC_SIMPLE_PRODUCT, {
      accountId: 'account-1',
      sku: 'SKU-001',
    });
    const second = buildCatalogJobId(CATALOG_JOB_NAMES.SYNC_SIMPLE_PRODUCT, {
      sku: 'SKU-001',
      accountId: 'account-1',
    });
    const changed = buildCatalogJobId(CATALOG_JOB_NAMES.SYNC_SIMPLE_PRODUCT, {
      accountId: 'account-2',
      sku: 'SKU-001',
    });
    expect(first).toBe(second);
    expect(first).not.toBe(changed);
    expect(first).not.toContain('SKU-001');
    expect(first).toMatch(/^sync-simple-product--[a-f0-9]{32}$/);
  });

  it('producer queue validates payload and returns deterministic ids in test mode', async () => {
    const queue = new CatalogJobQueueService(testConfig());
    const result = await queue.enqueue(
      CATALOG_PRODUCT_QUEUE,
      CATALOG_JOB_NAMES.SYNC_SIMPLE_PRODUCT,
      {
        accountId: 'account-1',
        sku: 'SKU-001',
      },
    );
    expect(result).toMatchObject({
      queueName: CATALOG_PRODUCT_QUEUE,
      jobName: CATALOG_JOB_NAMES.SYNC_SIMPLE_PRODUCT,
      status: 'ENQUEUED',
    });
    await expect(
      queue.enqueue(CATALOG_PRODUCT_QUEUE, CATALOG_JOB_NAMES.SYNC_SIMPLE_PRODUCT, {
        accountId: 'account-1',
        sku: 'SKU-001',
        token: 'secret',
      }),
    ).rejects.toBeInstanceOf(Error);
  });

  it('processor marks success and dead non-retryable errors', async () => {
    const attempts = attemptService();
    const runner = new CatalogJobProcessorService(
      attempts as unknown as JobAttemptService,
      { shouldRetry: jest.fn().mockReturnValue(false), getNextDelayMs: jest.fn() } as never,
      { logInfo: jest.fn(), logSuccess: jest.fn(), logError: jest.fn() } as never,
    );

    await runner.run(
      CATALOG_PRODUCT_QUEUE,
      CATALOG_JOB_NAMES.SYNC_SIMPLE_PRODUCT,
      job({ accountId: 'account-1', sku: 'SKU-001' }),
      async () => ({ ok: true }),
    );
    expect(attempts.markSuccess).toHaveBeenCalledWith('attempt-1');

    await runner.run(
      CATALOG_PRODUCT_QUEUE,
      CATALOG_JOB_NAMES.SYNC_SIMPLE_PRODUCT,
      job({ accountId: 'account-1', sku: 'SKU-001' }),
      async () => {
        throw new ValidationDomainError('Bad data');
      },
    );
    expect(attempts.markDead).toHaveBeenCalled();
  });

  it('retry service re-enqueues failed attempts and rejects success attempts', async () => {
    const attempts = {
      findById: jest.fn().mockResolvedValue({
        id: 'attempt-1',
        status: 'DEAD',
        jobName: CATALOG_JOB_NAMES.SYNC_SIMPLE_PRODUCT,
        payload: { accountId: 'account-1', sku: 'SKU-001' },
      }),
    };
    const queues = {
      enqueue: jest.fn().mockResolvedValue({ jobId: 'job-1', status: 'ENQUEUED' }),
    };
    const service = new CatalogJobRetryService(
      attempts as unknown as JobAttemptService,
      queues as never,
    );
    await expect(service.retryJobAttempt('attempt-1')).resolves.toMatchObject({ jobId: 'job-1' });

    attempts.findById.mockResolvedValueOnce({
      id: 'attempt-2',
      status: 'SUCCESS',
      jobName: CATALOG_JOB_NAMES.SYNC_SIMPLE_PRODUCT,
      payload: { accountId: 'account-1', sku: 'SKU-001' },
    });
    await expect(service.retryJobAttempt('attempt-2')).rejects.toBeInstanceOf(ConflictDomainError);
  });
});

function testConfig() {
  return {
    environment: 'test',
    catalogJobsEnabled: true,
    catalogJobsDefaultAttempts: 5,
    catalogJobsBackoffStrategy: 'exponential',
    catalogJobsRemoveOnComplete: 1000,
    catalogJobsRemoveOnFail: false,
  } as never;
}

function attemptService() {
  return {
    createAttempt: jest.fn().mockResolvedValue({ id: 'attempt-1' }),
    markRunning: jest.fn(),
    markSuccess: jest.fn(),
    markDead: jest.fn(),
    markRetrying: jest.fn(),
    markError: jest.fn(),
  };
}

function job(data: unknown) {
  return { data, attemptsMade: 0, opts: { attempts: 5 } } as never;
}
