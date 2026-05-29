import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Job, Worker } from 'bullmq';
import { AppConfigService } from '../../config/app-config.service';
import { ProductPriceSyncService } from '../../domain/products/product-price-sync.service';
import { createRedisOptions } from '../redis-connection.factory';
import { CATALOG_JOB_NAMES, CATALOG_PRICE_QUEUE } from '../queues/catalog-queue.constants';
import {
  SyncProductPriceJobPayload,
  SyncVariationPriceJobPayload,
} from '../schemas/catalog-job.schemas';
import { CatalogJobProcessorService } from '../services/catalog-job-processor.service';

@Injectable()
export class CatalogPriceProcessor implements OnModuleInit, OnModuleDestroy {
  private worker?: Worker;

  constructor(
    private readonly config: AppConfigService,
    private readonly runner: CatalogJobProcessorService,
    private readonly sync: ProductPriceSyncService,
  ) {}

  onModuleInit(): void {
    if (this.config.environment === 'test' || !this.config.catalogJobsEnabled) {
      return;
    }
    this.worker = new Worker(CATALOG_PRICE_QUEUE, (job) => this.process(job), {
      connection: createRedisOptions(this.config),
      concurrency: this.config.catalogJobsConcurrency,
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }

  private async process(job: Job): Promise<unknown> {
    switch (job.name) {
      case CATALOG_JOB_NAMES.SYNC_PRODUCT_PRICE:
        return this.runner.run<SyncProductPriceJobPayload>(
          CATALOG_PRICE_QUEUE,
          CATALOG_JOB_NAMES.SYNC_PRODUCT_PRICE,
          job,
          (payload) =>
            this.sync.syncProductPrice(payload.accountId, payload.sku, { force: payload.force }),
        );
      case CATALOG_JOB_NAMES.SYNC_VARIATION_PRICE:
        return this.runner.run<SyncVariationPriceJobPayload>(
          CATALOG_PRICE_QUEUE,
          CATALOG_JOB_NAMES.SYNC_VARIATION_PRICE,
          job,
          (payload) =>
            this.sync.syncVariationPrice(payload.accountId, payload.variationSku, {
              force: payload.force,
            }),
        );
      default:
        throw new Error(`Unknown catalog price job: ${job.name}`);
    }
  }
}
