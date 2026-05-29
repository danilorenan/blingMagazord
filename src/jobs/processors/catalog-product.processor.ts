import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Job, Worker } from 'bullmq';
import { AppConfigService } from '../../config/app-config.service';
import { ProductPreparationService } from '../../domain/products/product-preparation.service';
import { ProductSimpleSyncService } from '../../domain/products/product-simple-sync.service';
import { createRedisOptions } from '../redis-connection.factory';
import { CATALOG_JOB_NAMES, CATALOG_PRODUCT_QUEUE } from '../queues/catalog-queue.constants';
import {
  PrepareBlingProductJobPayload,
  SyncSimpleProductJobPayload,
} from '../schemas/catalog-job.schemas';
import { CatalogJobProcessorService } from '../services/catalog-job-processor.service';

@Injectable()
export class CatalogProductProcessor implements OnModuleInit, OnModuleDestroy {
  private worker?: Worker;

  constructor(
    private readonly config: AppConfigService,
    private readonly runner: CatalogJobProcessorService,
    private readonly preparation: ProductPreparationService,
    private readonly simpleSync: ProductSimpleSyncService,
  ) {}

  onModuleInit(): void {
    if (this.config.environment === 'test' || !this.config.catalogJobsEnabled) {
      return;
    }

    this.worker = new Worker(CATALOG_PRODUCT_QUEUE, (job) => this.process(job), {
      connection: createRedisOptions(this.config),
      concurrency: this.config.catalogJobsConcurrency,
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }

  private async process(job: Job): Promise<unknown> {
    switch (job.name) {
      case CATALOG_JOB_NAMES.PREPARE_BLING_PRODUCT:
        return this.runner.run<PrepareBlingProductJobPayload>(
          CATALOG_PRODUCT_QUEUE,
          CATALOG_JOB_NAMES.PREPARE_BLING_PRODUCT,
          job,
          (payload) =>
            this.preparation.prepareBlingProduct(payload.accountId, payload.rawBlingProduct),
        );
      case CATALOG_JOB_NAMES.SYNC_SIMPLE_PRODUCT:
        return this.runner.run<SyncSimpleProductJobPayload>(
          CATALOG_PRODUCT_QUEUE,
          CATALOG_JOB_NAMES.SYNC_SIMPLE_PRODUCT,
          job,
          (payload) =>
            this.simpleSync.syncSimpleProduct(payload.accountId, payload.sku, {
              force: payload.force,
              allowMissingBrand: payload.allowMissingBrand,
            }),
        );
      default:
        throw new Error(`Unknown catalog product job: ${job.name}`);
    }
  }
}
