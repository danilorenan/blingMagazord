import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { AppConfigService } from '../../config/app-config.service';
import { createRedisOptions } from '../redis-connection.factory';
import { SYSTEM_HEALTH_CHECK_JOB, SYSTEM_QUEUE_NAME } from '../queues/system-queue.constants';

export interface SystemHealthJobPayload {
  requestedAt: string;
}

@Injectable()
export class SystemQueueProducer implements OnModuleDestroy {
  private readonly queue?: Queue<SystemHealthJobPayload>;
  private readonly environment: string;

  constructor(config: AppConfigService) {
    this.environment = config.environment;

    if (this.environment !== 'test') {
      this.queue = new Queue<SystemHealthJobPayload>(SYSTEM_QUEUE_NAME, {
        connection: createRedisOptions(config),
      });
    }
  }

  async enqueueHealthCheck(): Promise<string> {
    if (!this.queue) {
      return 'test-job';
    }

    const job = await this.queue.add(SYSTEM_HEALTH_CHECK_JOB, {
      requestedAt: new Date().toISOString(),
    });

    return job.id ?? 'unknown';
  }

  async onModuleDestroy(): Promise<void> {
    await this.queue?.close();
  }
}
