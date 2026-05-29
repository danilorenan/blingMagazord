import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Job, Worker } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { AppConfigService } from '../../config/app-config.service';
import { createRedisOptions } from '../redis-connection.factory';
import { SYSTEM_QUEUE_NAME } from '../queues/system-queue.constants';
import { SystemHealthJobPayload } from '../producers/system-queue.producer';

@Injectable()
export class SystemQueueProcessor implements OnModuleInit, OnModuleDestroy {
  private worker?: Worker<SystemHealthJobPayload>;

  constructor(
    private readonly config: AppConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(SystemQueueProcessor.name);
  }

  onModuleInit(): void {
    if (this.config.environment === 'test') {
      return;
    }

    this.worker = new Worker<SystemHealthJobPayload>(
      SYSTEM_QUEUE_NAME,
      async (job: Job<SystemHealthJobPayload>) => {
        this.logger.info({ jobId: job.id, queue: SYSTEM_QUEUE_NAME }, 'Processed dummy system job');
        await Promise.resolve();
      },
      {
        connection: createRedisOptions(this.config),
      },
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }
}
