import { Injectable } from '@nestjs/common';
import { CATALOG_IMAGE_QUEUE, CATALOG_JOB_NAMES } from '../queues/catalog-queue.constants';
import {
  PrepareProductImagesJobPayload,
  SyncProductImagesJobPayload,
  SyncSingleImageJobPayload,
} from '../schemas/catalog-job.schemas';
import {
  CatalogEnqueueResult,
  CatalogJobQueueService,
} from '../services/catalog-job-queue.service';

@Injectable()
export class CatalogImageJobProducer {
  constructor(private readonly queue: CatalogJobQueueService) {}

  enqueuePrepareProductImages(
    payload: PrepareProductImagesJobPayload,
  ): Promise<CatalogEnqueueResult> {
    return this.queue.enqueue(
      CATALOG_IMAGE_QUEUE,
      CATALOG_JOB_NAMES.PREPARE_PRODUCT_IMAGES,
      payload,
    );
  }

  enqueueSyncProductImages(payload: SyncProductImagesJobPayload): Promise<CatalogEnqueueResult> {
    return this.queue.enqueue(CATALOG_IMAGE_QUEUE, CATALOG_JOB_NAMES.SYNC_PRODUCT_IMAGES, payload);
  }

  enqueueSyncSingleImage(payload: SyncSingleImageJobPayload): Promise<CatalogEnqueueResult> {
    return this.queue.enqueue(CATALOG_IMAGE_QUEUE, CATALOG_JOB_NAMES.SYNC_SINGLE_IMAGE, payload);
  }
}
