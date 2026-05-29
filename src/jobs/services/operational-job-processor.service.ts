import { Injectable } from '@nestjs/common';
import { Job } from 'bullmq';
import { ApplicationError } from '../../common/errors/application-error';
import { JobAttemptService } from '../../domain/sync/job-attempt.service';
import { RetryPolicyService } from '../../domain/sync/retry-policy.service';
import { SyncLogService } from '../../domain/sync/sync-log.service';
import { OperationalJobName, OperationalQueueName } from '../queues/operational-queue.constants';
import { OperationalJobPayloadSchemas } from '../schemas/operational-job.schemas';
import { sanitizeJobError, sanitizeOperationalJobPayload } from '../utils/operational-job-security';

export type OperationalJobHandler<T> = (payload: T) => Promise<unknown>;

@Injectable()
export class OperationalJobProcessorService {
  constructor(
    private readonly attempts: JobAttemptService,
    private readonly retryPolicy: RetryPolicyService,
    private readonly syncLogs: SyncLogService,
  ) {}

  async run<T>(
    queueName: OperationalQueueName,
    jobName: OperationalJobName,
    job: Job,
    handler: OperationalJobHandler<T>,
  ): Promise<unknown> {
    const payload = OperationalJobPayloadSchemas[jobName].parse(job.data) as unknown as T &
      OperationalJobIdentity;
    const attemptNumber = job.attemptsMade + 1;
    const maxAttempts = job.opts.attempts ?? 1;
    const identity = inferIdentity(payload);
    const attempt = await this.attempts.createAttempt({
      accountId: payload.accountId,
      jobName,
      queueName,
      entity: identity.entity,
      entityId: identity.entityId,
      attemptNumber,
      maxAttempts,
      payload: sanitizeOperationalJobPayload(payload),
    });

    await this.attempts.markRunning(attempt.id);
    await this.syncLogs.logInfo({
      accountId: payload.accountId,
      entity: identity.entity,
      entityId: identity.entityId,
      action: `${jobName}_started`,
      direction: 'INTERNAL',
      message: `Operational job ${jobName} started`,
      requestPayload: sanitizeOperationalJobPayload(payload),
      requestId: payload.requestId,
    });

    try {
      const result = await handler(payload);
      await this.attempts.markSuccess(attempt.id);
      await this.syncLogs.logSuccess({
        accountId: payload.accountId,
        entity: identity.entity,
        entityId: identity.entityId,
        action: `${jobName}_succeeded`,
        direction: 'INTERNAL',
        message: `Operational job ${jobName} succeeded`,
        responsePayload: sanitizeOperationalJobPayload(result),
        requestId: payload.requestId,
      });
      return result;
    } catch (error) {
      const retryable = this.retryPolicy.shouldRetry(
        toRetryableError(error),
        attemptNumber,
        maxAttempts,
      );
      const safeError = sanitizeJobError(error);

      if (retryable) {
        const delayMs = this.retryPolicy.getNextDelayMs(attemptNumber);
        if (delayMs) {
          await this.attempts.markRetrying(attempt.id, new Date(Date.now() + delayMs));
        } else {
          await this.attempts.markError(attempt.id, safeError, true);
        }
      } else {
        await this.attempts.markDead(attempt.id, safeError);
      }

      await this.syncLogs.logError({
        accountId: payload.accountId,
        entity: identity.entity,
        entityId: identity.entityId,
        action: `${jobName}_failed`,
        direction: 'INTERNAL',
        message: `Operational job ${jobName} failed`,
        requestPayload: sanitizeOperationalJobPayload(payload),
        errorCode: error instanceof ApplicationError ? error.code : 'JOB_ERROR',
        errorStack: safeError,
        retryable,
        requestId: payload.requestId,
      });

      if (retryable) {
        throw error;
      }

      return {
        status: 'DEAD',
        error: safeError,
      };
    }
  }
}

interface OperationalJobIdentity {
  accountId?: string;
  requestId?: string;
  magazordOrderId?: string;
  blingInvoiceId?: string;
  cancellationEventId?: string;
}

function inferIdentity(payload: OperationalJobIdentity): { entity: string; entityId?: string } {
  if (payload.cancellationEventId) {
    return { entity: 'FISCAL_EVENT', entityId: payload.cancellationEventId };
  }
  if (payload.blingInvoiceId) {
    return { entity: 'INVOICE', entityId: payload.blingInvoiceId };
  }
  if (payload.magazordOrderId) {
    return { entity: 'ORDER', entityId: payload.magazordOrderId };
  }
  return { entity: 'OPERATIONAL_JOB' };
}

function toRetryableError(error: unknown): {
  code?: string;
  statusCode?: number;
  message?: string;
} {
  if (error instanceof ApplicationError) {
    return { code: error.code, statusCode: error.statusCode, message: error.message };
  }
  if (error instanceof Error) {
    return { message: error.message };
  }
  return { message: String(error) };
}
