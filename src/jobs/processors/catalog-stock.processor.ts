import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Job, Worker } from 'bullmq';
import { AppConfigService } from '../../config/app-config.service';
import { ProductStockSyncService } from '../../domain/products/product-stock-sync.service';
import { createRedisOptions } from '../redis-connection.factory';
import { CATALOG_JOB_NAMES, CATALOG_STOCK_QUEUE } from '../queues/catalog-queue.constants';
import {
  SyncProductStockJobPayload,
  SyncVariationStockJobPayload,
} from '../schemas/catalog-job.schemas';
import { CatalogJobProcessorService } from '../services/catalog-job-processor.service';

@Injectable()
export class CatalogStockProcessor implements OnModuleInit, OnModuleDestroy {
  private worker?: Worker;

  constructor(
    private readonly config: AppConfigService,
    private readonly runner: CatalogJobProcessorService,
    private readonly sync: ProductStockSyncService,
  ) {}

  onModuleInit(): void {
    if (this.config.environment === 'test' || !this.config.catalogJobsEnabled) {
      return;
    }
    this.worker = new Worker(CATALOG_STOCK_QUEUE, (job) => this.process(job), {
      connection: createRedisOptions(this.config),
      concurrency: this.config.catalogJobsConcurrency,
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }

  private async process(job: Job): Promise<unknown> {
    switch (job.name) {
      case CATALOG_JOB_NAMES.SYNC_PRODUCT_STOCK:
        return this.runner.run<SyncProductStockJobPayload>(
          CATALOG_STOCK_QUEUE,
          CATALOG_JOB_NAMES.SYNC_PRODUCT_STOCK,
          job,
          (payload) =>
            this.sync.syncProductStock(payload.accountId, payload.sku, { force: payload.force }),
        );
      case CATALOG_JOB_NAMES.SYNC_VARIATION_STOCK:
        return this.runner.run<SyncVariationStockJobPayload>(
          CATALOG_STOCK_QUEUE,
          CATALOG_JOB_NAMES.SYNC_VARIATION_STOCK,
          job,
          (payload) =>
            this.sync.syncVariationStock(payload.accountId, payload.variationSku, {
              force: payload.force,
            }),
        );
      default:
        throw new Error(`Unknown catalog stock job: ${job.name}`);
    }
  }
}
