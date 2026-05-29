import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Job, Worker } from 'bullmq';
import { AppConfigService } from '../../config/app-config.service';
import { ProductVariationPreparationService } from '../../domain/products/product-variation-preparation.service';
import { ProductVariationSyncService } from '../../domain/products/product-variation-sync.service';
import { createRedisOptions } from '../redis-connection.factory';
import { CATALOG_JOB_NAMES, CATALOG_VARIATION_QUEUE } from '../queues/catalog-queue.constants';
import {
  PrepareProductVariationsJobPayload,
  SyncProductVariationsJobPayload,
  SyncSingleVariationJobPayload,
} from '../schemas/catalog-job.schemas';
import { CatalogJobProcessorService } from '../services/catalog-job-processor.service';

@Injectable()
export class CatalogVariationProcessor implements OnModuleInit, OnModuleDestroy {
  private worker?: Worker;

  constructor(
    private readonly config: AppConfigService,
    private readonly runner: CatalogJobProcessorService,
    private readonly preparation: ProductVariationPreparationService,
    private readonly sync: ProductVariationSyncService,
  ) {}

  onModuleInit(): void {
    if (this.config.environment === 'test' || !this.config.catalogJobsEnabled) {
      return;
    }
    this.worker = new Worker(CATALOG_VARIATION_QUEUE, (job) => this.process(job), {
      connection: createRedisOptions(this.config),
      concurrency: this.config.catalogJobsConcurrency,
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }

  private async process(job: Job): Promise<unknown> {
    switch (job.name) {
      case CATALOG_JOB_NAMES.PREPARE_PRODUCT_VARIATIONS:
        return this.runner.run<PrepareProductVariationsJobPayload>(
          CATALOG_VARIATION_QUEUE,
          CATALOG_JOB_NAMES.PREPARE_PRODUCT_VARIATIONS,
          job,
          (payload) =>
            this.preparation.prepareVariationsFromBlingProduct(
              payload.accountId,
              payload.parentSku,
              payload.rawBlingProduct,
            ),
        );
      case CATALOG_JOB_NAMES.SYNC_PRODUCT_VARIATIONS:
        return this.runner.run<SyncProductVariationsJobPayload>(
          CATALOG_VARIATION_QUEUE,
          CATALOG_JOB_NAMES.SYNC_PRODUCT_VARIATIONS,
          job,
          (payload) =>
            this.sync.syncVariations(payload.accountId, payload.parentSku, {
              force: payload.force,
              allowMissingAttributes: payload.allowMissingAttributes,
            }),
        );
      case CATALOG_JOB_NAMES.SYNC_SINGLE_VARIATION:
        return this.runner.run<SyncSingleVariationJobPayload>(
          CATALOG_VARIATION_QUEUE,
          CATALOG_JOB_NAMES.SYNC_SINGLE_VARIATION,
          job,
          (payload) =>
            this.sync.syncVariation(payload.accountId, payload.variationSku, {
              force: payload.force,
              allowMissingAttributes: payload.allowMissingAttributes,
            }),
        );
      default:
        throw new Error(`Unknown catalog variation job: ${job.name}`);
    }
  }
}
