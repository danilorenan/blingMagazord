import { ConflictDomainError, ValidationDomainError } from '../../src/common/errors/domain-errors';
import { JobAttemptService } from '../../src/domain/sync/job-attempt.service';
import {
  OPERATIONAL_JOB_NAMES,
  ORDERS_QUEUE,
} from '../../src/jobs/queues/operational-queue.constants';
import {
  PrepareBlingInvoiceJobPayloadSchema,
  SyncFiscalEventToMagazordJobPayloadSchema,
  SyncOrderToBlingJobPayloadSchema,
} from '../../src/jobs/schemas/operational-job.schemas';
import { OperationalJobProcessorService } from '../../src/jobs/services/operational-job-processor.service';
import { OperationalJobQueueService } from '../../src/jobs/services/operational-job-queue.service';
import { OperationalJobRetryService } from '../../src/jobs/services/operational-job-retry.service';
import { buildOperationalJobId } from '../../src/jobs/utils/operational-job-id';
import { assertOperationalPayloadSafe } from '../../src/jobs/utils/operational-job-security';

describe('operational jobs', () => {
  it('validates payloads and rejects secrets or large XML', () => {
    expect(
      SyncOrderToBlingJobPayloadSchema.parse({
        accountId: 'account-1',
        magazordOrderId: 'mag-order-1',
        force: false,
      }),
    ).toMatchObject({ accountId: 'account-1', magazordOrderId: 'mag-order-1', force: false });

    expect(() => SyncOrderToBlingJobPayloadSchema.parse({ accountId: 'account-1' })).toThrow();
    expect(() =>
      SyncFiscalEventToMagazordJobPayloadSchema.parse({
        accountId: 'account-1',
        cancellationEventId: 'cancel-1',
        authorization: 'Bearer secret',
      }),
    ).toThrow();
    expect(() => {
      assertOperationalPayloadSafe({ client_secret: 'secret' });
    }).toThrow(ValidationDomainError);
    expect(() =>
      PrepareBlingInvoiceJobPayloadSchema.parse({
        accountId: 'account-1',
        rawBlingInvoice: { id: 'inv-1', xml: `<xml>${'x'.repeat(3000)}</xml>` },
      }),
    ).toThrow();
  });

  it('builds deterministic hashed ids without leaking XML or entity payloads', () => {
    const first = buildOperationalJobId(OPERATIONAL_JOB_NAMES.SYNC_ORDER_TO_BLING, {
      accountId: 'account-1',
      magazordOrderId: 'mag-order-1',
    });
    const second = buildOperationalJobId(OPERATIONAL_JOB_NAMES.SYNC_ORDER_TO_BLING, {
      magazordOrderId: 'mag-order-1',
      accountId: 'account-1',
    });
    const changed = buildOperationalJobId(OPERATIONAL_JOB_NAMES.SYNC_ORDER_TO_BLING, {
      accountId: 'account-2',
      magazordOrderId: 'mag-order-1',
    });
    expect(first).toBe(second);
    expect(first).not.toBe(changed);
    expect(first).not.toContain('mag-order-1');
    expect(first).toMatch(/^sync-order-to-bling--[a-f0-9]{32}$/);
  });

  it('queue validates payload and returns deterministic ids in test mode', async () => {
    const queue = new OperationalJobQueueService(testConfig());
    const result = await queue.enqueue(ORDERS_QUEUE, OPERATIONAL_JOB_NAMES.SYNC_ORDER_TO_BLING, {
      accountId: 'account-1',
      magazordOrderId: 'mag-order-1',
    });
    expect(result).toMatchObject({
      queueName: ORDERS_QUEUE,
      jobName: OPERATIONAL_JOB_NAMES.SYNC_ORDER_TO_BLING,
      status: 'ENQUEUED',
    });
    await expect(
      queue.enqueue(ORDERS_QUEUE, OPERATIONAL_JOB_NAMES.SYNC_ORDER_TO_BLING, {
        accountId: 'account-1',
        magazordOrderId: 'mag-order-1',
        token: 'secret',
      }),
    ).rejects.toBeInstanceOf(Error);
  });

  it('processor marks success and dead non-retryable errors', async () => {
    const attempts = attemptService();
    const runner = new OperationalJobProcessorService(
      attempts as unknown as JobAttemptService,
      { shouldRetry: jest.fn().mockReturnValue(false), getNextDelayMs: jest.fn() } as never,
      { logInfo: jest.fn(), logSuccess: jest.fn(), logError: jest.fn() } as never,
    );

    await runner.run(
      ORDERS_QUEUE,
      OPERATIONAL_JOB_NAMES.SYNC_ORDER_TO_BLING,
      job({ accountId: 'account-1', magazordOrderId: 'mag-order-1' }),
      async () => ({ ok: true }),
    );
    expect(attempts.markSuccess).toHaveBeenCalledWith('attempt-1');

    await runner.run(
      ORDERS_QUEUE,
      OPERATIONAL_JOB_NAMES.SYNC_ORDER_TO_BLING,
      job({ accountId: 'account-1', magazordOrderId: 'mag-order-1' }),
      async () => {
        throw new ValidationDomainError('Bad data');
      },
    );
    expect(attempts.markDead).toHaveBeenCalled();
  });

  it('retry service re-enqueues failed operational attempts and rejects success attempts', async () => {
    const attempts = {
      findById: jest.fn().mockResolvedValue({
        id: 'attempt-1',
        status: 'DEAD',
        jobName: OPERATIONAL_JOB_NAMES.SYNC_ORDER_TO_BLING,
        payload: { accountId: 'account-1', magazordOrderId: 'mag-order-1' },
      }),
    };
    const queues = {
      enqueue: jest.fn().mockResolvedValue({ jobId: 'job-1', status: 'ENQUEUED' }),
    };
    const service = new OperationalJobRetryService(
      attempts as unknown as JobAttemptService,
      queues as never,
    );
    await expect(service.retryJobAttempt('attempt-1')).resolves.toMatchObject({ jobId: 'job-1' });

    attempts.findById.mockResolvedValueOnce({
      id: 'attempt-2',
      status: 'SUCCESS',
      jobName: OPERATIONAL_JOB_NAMES.SYNC_ORDER_TO_BLING,
      payload: { accountId: 'account-1', magazordOrderId: 'mag-order-1' },
    });
    await expect(service.retryJobAttempt('attempt-2')).rejects.toBeInstanceOf(ConflictDomainError);
  });
});

function testConfig() {
  return {
    environment: 'test',
    operationalJobsEnabled: true,
    operationalJobsDefaultAttempts: 5,
    operationalJobsBackoffStrategy: 'exponential',
    operationalJobsRemoveOnComplete: 1000,
    operationalJobsRemoveOnFail: false,
    operationalJobsRejectLargeXmlPayloads: true,
    operationalJobsMaxPayloadBytes: 65_536,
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
