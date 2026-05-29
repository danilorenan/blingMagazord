import { Injectable } from '@nestjs/common';
import { CATALOG_JOB_NAMES, CATALOG_VARIATION_QUEUE } from '../queues/catalog-queue.constants';
import {
  PrepareProductVariationsJobPayload,
  SyncProductVariationsJobPayload,
  SyncSingleVariationJobPayload,
} from '../schemas/catalog-job.schemas';
import {
  CatalogEnqueueResult,
  CatalogJobQueueService,
} from '../services/catalog-job-queue.service';

@Injectable()
export class CatalogVariationJobProducer {
  constructor(private readonly queue: CatalogJobQueueService) {}

  enqueuePrepareProductVariations(
    payload: PrepareProductVariationsJobPayload,
  ): Promise<CatalogEnqueueResult> {
    return this.queue.enqueue(
      CATALOG_VARIATION_QUEUE,
      CATALOG_JOB_NAMES.PREPARE_PRODUCT_VARIATIONS,
      payload,
    );
  }

  enqueueSyncProductVariations(
    payload: SyncProductVariationsJobPayload,
  ): Promise<CatalogEnqueueResult> {
    return this.queue.enqueue(
      CATALOG_VARIATION_QUEUE,
      CATALOG_JOB_NAMES.SYNC_PRODUCT_VARIATIONS,
      payload,
    );
  }

  enqueueSyncSingleVariation(
    payload: SyncSingleVariationJobPayload,
  ): Promise<CatalogEnqueueResult> {
    return this.queue.enqueue(
      CATALOG_VARIATION_QUEUE,
      CATALOG_JOB_NAMES.SYNC_SINGLE_VARIATION,
      payload,
    );
  }
}
