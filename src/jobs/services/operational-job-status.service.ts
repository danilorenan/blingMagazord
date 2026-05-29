import { Injectable } from '@nestjs/common';
import { OPERATIONAL_QUEUE_NAMES } from '../queues/operational-queue.constants';
import { OperationalJobQueueService } from './operational-job-queue.service';

export interface OperationalQueueStatus {
  queueName: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: number;
}

@Injectable()
export class OperationalJobStatusService {
  constructor(private readonly queueService: OperationalJobQueueService) {}

  async getOperationalQueuesStatus(): Promise<OperationalQueueStatus[]> {
    return Promise.all(
      OPERATIONAL_QUEUE_NAMES.map(async (queueName) => {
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
