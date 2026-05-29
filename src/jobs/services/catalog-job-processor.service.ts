import { Injectable } from '@nestjs/common';
import { Job } from 'bullmq';
import { ApplicationError } from '../../common/errors/application-error';
import { JobAttemptService } from '../../domain/sync/job-attempt.service';
import { RetryPolicyService } from '../../domain/sync/retry-policy.service';
import { SyncLogService } from '../../domain/sync/sync-log.service';
import { CatalogJobName, CatalogQueueName } from '../queues/catalog-queue.constants';
import { CatalogJobPayloadSchemas } from '../schemas/catalog-job.schemas';
import { sanitizeJobError, sanitizeJobPayload } from '../utils/catalog-job-security';

export type CatalogJobHandler<T> = (payload: T) => Promise<unknown>;

@Injectable()
export class CatalogJobProcessorService {
  constructor(
    private readonly attempts: JobAttemptService,
    private readonly retryPolicy: RetryPolicyService,
    private readonly syncLogs: SyncLogService,
  ) {}

  async run<T>(
    queueName: CatalogQueueName,
    jobName: CatalogJobName,
    job: Job,
    handler: CatalogJobHandler<T>,
  ): Promise<unknown> {
    const payload = CatalogJobPayloadSchemas[jobName].parse(job.data) as unknown as T &
      CatalogJobIdentity;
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
      payload: sanitizeJobPayload(payload),
    });

    await this.attempts.markRunning(attempt.id);
    await this.syncLogs.logInfo({
      accountId: payload.accountId,
      entity: identity.entity,
      entityId: identity.entityId,
      action: `${jobName}_started`,
      direction: 'INTERNAL',
      message: `Catalog job ${jobName} started`,
      requestPayload: payload,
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
        message: `Catalog job ${jobName} succeeded`,
        responsePayload: result,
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
        message: `Catalog job ${jobName} failed`,
        requestPayload: payload,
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

interface CatalogJobIdentity {
  accountId?: string;
  requestId?: string;
  sku?: string;
  parentSku?: string;
  variationSku?: string;
  imageMappingId?: string;
}

function inferIdentity(payload: CatalogJobIdentity): { entity: string; entityId?: string } {
  if (payload.imageMappingId) {
    return { entity: 'PRODUCT_IMAGE', entityId: payload.imageMappingId };
  }
  if (payload.variationSku) {
    return { entity: 'PRODUCT_VARIATION', entityId: payload.variationSku };
  }
  if (payload.parentSku) {
    return { entity: 'PRODUCT', entityId: payload.parentSku };
  }
  if (payload.sku) {
    return { entity: 'PRODUCT', entityId: payload.sku };
  }
  return { entity: 'CATALOG_JOB' };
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
