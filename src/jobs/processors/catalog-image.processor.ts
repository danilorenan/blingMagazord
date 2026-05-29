import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Job, Worker } from 'bullmq';
import { AppConfigService } from '../../config/app-config.service';
import { ProductImagePreparationService } from '../../domain/products/product-image-preparation.service';
import { ProductImageSyncService } from '../../domain/products/product-image-sync.service';
import { createRedisOptions } from '../redis-connection.factory';
import { CATALOG_IMAGE_QUEUE, CATALOG_JOB_NAMES } from '../queues/catalog-queue.constants';
import {
  PrepareProductImagesJobPayload,
  SyncProductImagesJobPayload,
  SyncSingleImageJobPayload,
} from '../schemas/catalog-job.schemas';
import { CatalogJobProcessorService } from '../services/catalog-job-processor.service';

@Injectable()
export class CatalogImageProcessor implements OnModuleInit, OnModuleDestroy {
  private worker?: Worker;

  constructor(
    private readonly config: AppConfigService,
    private readonly runner: CatalogJobProcessorService,
    private readonly preparation: ProductImagePreparationService,
    private readonly sync: ProductImageSyncService,
  ) {}

  onModuleInit(): void {
    if (this.config.environment === 'test' || !this.config.catalogJobsEnabled) {
      return;
    }
    this.worker = new Worker(CATALOG_IMAGE_QUEUE, (job) => this.process(job), {
      connection: createRedisOptions(this.config),
      concurrency: this.config.catalogJobsConcurrency,
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }

  private async process(job: Job): Promise<unknown> {
    switch (job.name) {
      case CATALOG_JOB_NAMES.PREPARE_PRODUCT_IMAGES:
        return this.runner.run<PrepareProductImagesJobPayload>(
          CATALOG_IMAGE_QUEUE,
          CATALOG_JOB_NAMES.PREPARE_PRODUCT_IMAGES,
          job,
          (payload) =>
            this.preparation.prepareImagesFromBlingProduct(
              payload.accountId,
              payload.parentSku,
              payload.rawBlingProduct,
            ),
        );
      case CATALOG_JOB_NAMES.SYNC_PRODUCT_IMAGES:
        return this.runner.run<SyncProductImagesJobPayload>(
          CATALOG_IMAGE_QUEUE,
          CATALOG_JOB_NAMES.SYNC_PRODUCT_IMAGES,
          job,
          (payload) =>
            this.sync.syncImages(payload.accountId, payload.parentSku, { force: payload.force }),
        );
      case CATALOG_JOB_NAMES.SYNC_SINGLE_IMAGE:
        return this.runner.run<SyncSingleImageJobPayload>(
          CATALOG_IMAGE_QUEUE,
          CATALOG_JOB_NAMES.SYNC_SINGLE_IMAGE,
          job,
          (payload) =>
            this.sync.syncImage(payload.accountId, payload.imageMappingId, {
              force: payload.force,
            }),
        );
      default:
        throw new Error(`Unknown catalog image job: ${job.name}`);
    }
  }
}
