import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { JobsOptions, Queue } from 'bullmq';
import { ZodError } from 'zod';
import { ValidationDomainError } from '../../common/errors/domain-errors';
import { AppConfigService } from '../../config/app-config.service';
import {
  CATALOG_QUEUE_NAMES,
  CatalogJobName,
  CatalogQueueName,
} from '../queues/catalog-queue.constants';
import { CatalogJobPayloadSchemas } from '../schemas/catalog-job.schemas';
import { createRedisOptions } from '../redis-connection.factory';
import { buildCatalogJobId } from '../utils/catalog-job-id';
import { assertNoSensitiveJobPayload, sanitizeJobPayload } from '../utils/catalog-job-security';

export interface CatalogEnqueueResult {
  queueName: CatalogQueueName;
  jobName: CatalogJobName;
  jobId: string;
  status: 'ENQUEUED';
}

@Injectable()
export class CatalogJobQueueService implements OnModuleDestroy {
  private readonly queues = new Map<CatalogQueueName, Queue>();

  constructor(private readonly config: AppConfigService) {}

  async enqueue(
    queueName: CatalogQueueName,
    jobName: CatalogJobName,
    payload: unknown,
    options?: JobsOptions,
  ): Promise<CatalogEnqueueResult> {
    const parsedPayload = parseCatalogPayload(jobName, payload);
    assertNoSensitiveJobPayload(parsedPayload);

    if (this.config.environment === 'test' || !this.config.catalogJobsEnabled) {
      return {
        queueName,
        jobName,
        jobId: buildCatalogJobId(jobName, parsedPayload),
        status: 'ENQUEUED',
      };
    }

    const job = await this.getQueue(queueName).add(jobName, sanitizeJobPayload(parsedPayload), {
      jobId: buildCatalogJobId(jobName, parsedPayload),
      attempts: this.config.catalogJobsDefaultAttempts,
      backoff: { type: this.config.catalogJobsBackoffStrategy },
      removeOnComplete: this.config.catalogJobsRemoveOnComplete,
      removeOnFail: this.config.catalogJobsRemoveOnFail,
      ...options,
    });

    return {
      queueName,
      jobName,
      jobId: job.id ?? 'unknown',
      status: 'ENQUEUED',
    };
  }

  getQueue(queueName: CatalogQueueName): Queue {
    let queue = this.queues.get(queueName);
    if (!queue) {
      queue = new Queue(queueName, { connection: createRedisOptions(this.config) });
      this.queues.set(queueName, queue);
    }
    return queue;
  }

  getCatalogQueues(): Queue[] {
    return CATALOG_QUEUE_NAMES.map((queueName) => this.getQueue(queueName));
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all([...this.queues.values()].map((queue) => queue.close()));
  }
}

function parseCatalogPayload(jobName: CatalogJobName, payload: unknown): unknown {
  try {
    return CatalogJobPayloadSchemas[jobName].parse(payload);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new ValidationDomainError('Invalid catalog job payload', { issues: error.issues });
    }
    throw error;
  }
}
