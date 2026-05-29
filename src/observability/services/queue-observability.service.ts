import { Injectable } from '@nestjs/common';
import { Job, Queue } from 'bullmq';
import { CATALOG_QUEUE_NAMES, CatalogQueueName } from '../../jobs/queues/catalog-queue.constants';
import {
  OPERATIONAL_QUEUE_NAMES,
  OperationalQueueName,
} from '../../jobs/queues/operational-queue.constants';
import { CatalogJobQueueService } from '../../jobs/services/catalog-job-queue.service';
import { OperationalJobQueueService } from '../../jobs/services/operational-job-queue.service';
import { ObservabilityQueueJobSummary, ObservabilityQueueStatus } from '../observability.types';
import { safeErrorMessage, safeMessage, secondsBetween } from './observability-safety';

@Injectable()
export class QueueObservabilityService {
  constructor(
    private readonly catalogQueues: CatalogJobQueueService,
    private readonly operationalQueues: OperationalJobQueueService,
  ) {}

  async getQueuesStatus(): Promise<ObservabilityQueueStatus[]> {
    const catalog = await Promise.all(
      CATALOG_QUEUE_NAMES.map((queueName) =>
        this.getQueueStatus('catalog', queueName, this.catalogQueues.getQueue(queueName)),
      ),
    );
    const operational = await Promise.all(
      OPERATIONAL_QUEUE_NAMES.map((queueName) =>
        this.getQueueStatus('operational', queueName, this.operationalQueues.getQueue(queueName)),
      ),
    );

    return [...catalog, ...operational];
  }

  private async getQueueStatus(
    group: 'catalog' | 'operational',
    queueName: CatalogQueueName | OperationalQueueName,
    queue: Queue,
  ): Promise<ObservabilityQueueStatus> {
    try {
      const [counts, isPaused, waitingJobs, failedJobs] = await Promise.all([
        queue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed', 'paused'),
        queue.isPaused(),
        queue.getJobs(['waiting'], 0, 0, false),
        queue.getJobs(['failed'], 0, 4, false),
      ]);

      return {
        queueName,
        group,
        waiting: counts.waiting,
        active: counts.active,
        completed: counts.completed,
        failed: counts.failed,
        delayed: counts.delayed,
        paused: counts.paused,
        isPaused,
        oldestWaitingAgeSeconds: this.oldestAge(waitingJobs),
        oldestFailedAgeSeconds: this.oldestAge(failedJobs),
        recentFailedJobs: failedJobs.map((job) => this.toJobSummary(job)),
        warnings: counts.failed > 0 ? ['QUEUE_FAILED_JOBS'] : [],
      };
    } catch (error) {
      return {
        queueName,
        group,
        waiting: 0,
        active: 0,
        completed: 0,
        failed: 0,
        delayed: 0,
        paused: 0,
        isPaused: false,
        oldestWaitingAgeSeconds: null,
        oldestFailedAgeSeconds: null,
        recentFailedJobs: [],
        warnings: [`QUEUE_UNAVAILABLE: ${safeErrorMessage(error)}`],
      };
    }
  }

  private oldestAge(jobs: Job[]): number | null {
    const timestamps = jobs.map((job) => job.timestamp).filter((timestamp) => timestamp > 0);
    if (timestamps.length === 0) {
      return null;
    }

    return secondsBetween(Math.min(...timestamps));
  }

  private toJobSummary(job: Job): ObservabilityQueueJobSummary {
    return {
      id: job.id ?? null,
      name: job.name,
      failedReason: job.failedReason ? safeMessage(job.failedReason) : null,
      attemptsMade: job.attemptsMade,
      timestamp: job.timestamp ? new Date(job.timestamp).toISOString() : null,
      finishedOn: job.finishedOn ? new Date(job.finishedOn).toISOString() : null,
    };
  }
}
