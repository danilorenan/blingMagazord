import { Injectable } from '@nestjs/common';
import { CatalogJobQueueService } from './catalog-job-queue.service';
import { CATALOG_QUEUE_NAMES } from '../queues/catalog-queue.constants';

export interface CatalogQueueStatus {
  queueName: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: number;
}

@Injectable()
export class JobStatusService {
  constructor(private readonly queueService: CatalogJobQueueService) {}

  async getCatalogQueuesStatus(): Promise<CatalogQueueStatus[]> {
    return Promise.all(
      CATALOG_QUEUE_NAMES.map(async (queueName) => {
        const counts = await this.queueService
          .getQueue(queueName)
          .getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed', 'paused');

        return {
          queueName,
          waiting: counts.waiting,
          active: counts.active,
          completed: counts.completed,
          failed: counts.failed,
          delayed: counts.delayed,
          paused: counts.paused,
        };
      }),
    );
  }
}
