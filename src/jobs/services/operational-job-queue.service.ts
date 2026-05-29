import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { JobsOptions, Queue } from 'bullmq';
import { ZodError } from 'zod';
import { ValidationDomainError } from '../../common/errors/domain-errors';
import { AppConfigService } from '../../config/app-config.service';
import {
  OPERATIONAL_QUEUE_NAMES,
  OperationalJobName,
  OperationalQueueName,
} from '../queues/operational-queue.constants';
import { createRedisOptions } from '../redis-connection.factory';
import { OperationalJobPayloadSchemas } from '../schemas/operational-job.schemas';
import { buildOperationalJobId } from '../utils/operational-job-id';
import {
  assertOperationalPayloadSafe,
  sanitizeOperationalJobPayload,
} from '../utils/operational-job-security';

export interface OperationalEnqueueResult {
  queueName: OperationalQueueName;
  jobName: OperationalJobName;
  jobId: string;
  status: 'ENQUEUED';
}

@Injectable()
export class OperationalJobQueueService implements OnModuleDestroy {
  private readonly queues = new Map<OperationalQueueName, Queue>();

  constructor(private readonly config: AppConfigService) {}

  async enqueue(
    queueName: OperationalQueueName,
    jobName: OperationalJobName,
    payload: unknown,
    options?: JobsOptions,
  ): Promise<OperationalEnqueueResult> {
    const parsedPayload = parseOperationalPayload(jobName, payload);
    assertOperationalPayloadSafe(parsedPayload, {
      rejectLargeXmlPayloads: this.config.operationalJobsRejectLargeXmlPayloads,
      maxPayloadBytes: this.config.operationalJobsMaxPayloadBytes,
    });

    const jobId = buildOperationalJobId(jobName, parsedPayload);

    if (this.config.environment === 'test' || !this.config.operationalJobsEnabled) {
      return {
        queueName,
        jobName,
        jobId,
        status: 'ENQUEUED',
      };
    }

    const job = await this.getQueue(queueName).add(
      jobName,
      sanitizeOperationalJobPayload(parsedPayload),
      {
        jobId,
        attempts: this.config.operationalJobsDefaultAttempts,
        backoff: { type: this.config.operationalJobsBackoffStrategy },
        removeOnComplete: this.config.operationalJobsRemoveOnComplete,
        removeOnFail: this.config.operationalJobsRemoveOnFail,
        ...options,
      },
    );

    return {
      queueName,
      jobName,
      jobId: job.id ?? 'unknown',
      status: 'ENQUEUED',
    };
  }

  getQueue(queueName: OperationalQueueName): Queue {
    let queue = this.queues.get(queueName);
    if (!queue) {
      queue = new Queue(queueName, { connection: createRedisOptions(this.config) });
      this.queues.set(queueName, queue);
    }
    return queue;
  }

  getOperationalQueues(): Queue[] {
    return OPERATIONAL_QUEUE_NAMES.map((queueName) => this.getQueue(queueName));
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all([...this.queues.values()].map((queue) => queue.close()));
  }
}

function parseOperationalPayload(jobName: OperationalJobName, payload: unknown): unknown {
  try {
    return OperationalJobPayloadSchemas[jobName].parse(payload);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new ValidationDomainError('Invalid operational job payload', { issues: error.issues });
    }
    throw error;
  }
}
