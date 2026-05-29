import { Injectable } from '@nestjs/common';
import { CATALOG_JOB_NAMES, CATALOG_PRICE_QUEUE } from '../queues/catalog-queue.constants';
import {
  SyncProductPriceJobPayload,
  SyncVariationPriceJobPayload,
} from '../schemas/catalog-job.schemas';
import {
  CatalogEnqueueResult,
  CatalogJobQueueService,
} from '../services/catalog-job-queue.service';

@Injectable()
export class CatalogPriceJobProducer {
  constructor(private readonly queue: CatalogJobQueueService) {}

  enqueueSyncProductPrice(payload: SyncProductPriceJobPayload): Promise<CatalogEnqueueResult> {
    return this.queue.enqueue(CATALOG_PRICE_QUEUE, CATALOG_JOB_NAMES.SYNC_PRODUCT_PRICE, payload);
  }

  enqueueSyncVariationPrice(payload: SyncVariationPriceJobPayload): Promise<CatalogEnqueueResult> {
    return this.queue.enqueue(CATALOG_PRICE_QUEUE, CATALOG_JOB_NAMES.SYNC_VARIATION_PRICE, payload);
  }
}
