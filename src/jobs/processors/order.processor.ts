import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Job, Worker } from 'bullmq';
import { AppConfigService } from '../../config/app-config.service';
import { OrderBlingSyncService } from '../../domain/orders/order-bling-sync.service';
import { OrderPreparationService } from '../../domain/orders/order-preparation.service';
import { createRedisOptions } from '../redis-connection.factory';
import { OPERATIONAL_JOB_NAMES, ORDERS_QUEUE } from '../queues/operational-queue.constants';
import {
  PrepareMagazordOrderJobPayload,
  SyncOrderToBlingJobPayload,
} from '../schemas/operational-job.schemas';
import { OperationalJobProcessorService } from '../services/operational-job-processor.service';

@Injectable()
export class OrderProcessor implements OnModuleInit, OnModuleDestroy {
  private worker?: Worker;

  constructor(
    private readonly config: AppConfigService,
    private readonly runner: OperationalJobProcessorService,
    private readonly preparation: OrderPreparationService,
    private readonly blingSync: OrderBlingSyncService,
  ) {}

  onModuleInit(): void {
    if (this.config.environment === 'test' || !this.config.operationalJobsEnabled) {
      return;
    }

    this.worker = new Worker(ORDERS_QUEUE, (job) => this.process(job), {
      connection: createRedisOptions(this.config),
      concurrency: this.config.operationalJobsConcurrency,
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }

  private async process(job: Job): Promise<unknown> {
    switch (job.name) {
      case OPERATIONAL_JOB_NAMES.PREPARE_MAGAZORD_ORDER:
        return this.runner.run<PrepareMagazordOrderJobPayload>(
          ORDERS_QUEUE,
          OPERATIONAL_JOB_NAMES.PREPARE_MAGAZORD_ORDER,
          job,
          (payload) =>
            this.preparation.prepareMagazordOrder(payload.accountId, payload.rawMagazordOrder),
        );
      case OPERATIONAL_JOB_NAMES.SYNC_ORDER_TO_BLING:
        return this.runner.run<SyncOrderToBlingJobPayload>(
          ORDERS_QUEUE,
          OPERATIONAL_JOB_NAMES.SYNC_ORDER_TO_BLING,
          job,
          (payload) =>
            this.blingSync.syncOrderToBling(payload.accountId, payload.magazordOrderId, {
              force: payload.force,
            }),
        );
      default:
        throw new Error(`Unknown order job: ${job.name}`);
    }
  }
}
