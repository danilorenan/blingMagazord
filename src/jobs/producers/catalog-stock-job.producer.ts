import { Injectable } from '@nestjs/common';
import { CATALOG_JOB_NAMES, CATALOG_STOCK_QUEUE } from '../queues/catalog-queue.constants';
import {
  SyncProductStockJobPayload,
  SyncVariationStockJobPayload,
} from '../schemas/catalog-job.schemas';
import {
  CatalogEnqueueResult,
  CatalogJobQueueService,
} from '../services/catalog-job-queue.service';

@Injectable()
export class CatalogStockJobProducer {
  constructor(private readonly queue: CatalogJobQueueService) {}

  enqueueSyncProductStock(payload: SyncProductStockJobPayload): Promise<CatalogEnqueueResult> {
    return this.queue.enqueue(CATALOG_STOCK_QUEUE, CATALOG_JOB_NAMES.SYNC_PRODUCT_STOCK, payload);
  }

  enqueueSyncVariationStock(payload: SyncVariationStockJobPayload): Promise<CatalogEnqueueResult> {
    return this.queue.enqueue(CATALOG_STOCK_QUEUE, CATALOG_JOB_NAMES.SYNC_VARIATION_STOCK, payload);
  }
}
