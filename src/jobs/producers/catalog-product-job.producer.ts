import { Injectable } from '@nestjs/common';
import { CATALOG_JOB_NAMES, CATALOG_PRODUCT_QUEUE } from '../queues/catalog-queue.constants';
import {
  PrepareBlingProductJobPayload,
  SyncSimpleProductJobPayload,
} from '../schemas/catalog-job.schemas';
import {
  CatalogEnqueueResult,
  CatalogJobQueueService,
} from '../services/catalog-job-queue.service';

@Injectable()
export class CatalogProductJobProducer {
  constructor(private readonly queue: CatalogJobQueueService) {}

  enqueuePrepareBlingProduct(
    payload: PrepareBlingProductJobPayload,
  ): Promise<CatalogEnqueueResult> {
    return this.queue.enqueue(
      CATALOG_PRODUCT_QUEUE,
      CATALOG_JOB_NAMES.PREPARE_BLING_PRODUCT,
      payload,
    );
  }

  enqueueSyncSimpleProduct(payload: SyncSimpleProductJobPayload): Promise<CatalogEnqueueResult> {
    return this.queue.enqueue(
      CATALOG_PRODUCT_QUEUE,
      CATALOG_JOB_NAMES.SYNC_SIMPLE_PRODUCT,
      payload,
    );
  }
}
