import { Injectable } from '@nestjs/common';
import {
  OPERATIONAL_JOB_NAMES,
  OPERATIONS_MAINTENANCE_QUEUE,
  ORDERS_QUEUE,
} from '../queues/operational-queue.constants';
import {
  PrepareMagazordOrderJobPayload,
  ReprocessOrderJobPayload,
  SyncOrderToBlingJobPayload,
} from '../schemas/operational-job.schemas';
import {
  OperationalEnqueueResult,
  OperationalJobQueueService,
} from '../services/operational-job-queue.service';

@Injectable()
export class OrderJobProducer {
  constructor(private readonly queue: OperationalJobQueueService) {}

  enqueuePrepareMagazordOrder(
    payload: PrepareMagazordOrderJobPayload,
  ): Promise<OperationalEnqueueResult> {
    return this.queue.enqueue(ORDERS_QUEUE, OPERATIONAL_JOB_NAMES.PREPARE_MAGAZORD_ORDER, payload);
  }

  enqueueSyncOrderToBling(payload: SyncOrderToBlingJobPayload): Promise<OperationalEnqueueResult> {
    return this.queue.enqueue(ORDERS_QUEUE, OPERATIONAL_JOB_NAMES.SYNC_ORDER_TO_BLING, payload);
  }

  enqueueReprocessOrder(payload: ReprocessOrderJobPayload): Promise<OperationalEnqueueResult> {
    return this.queue.enqueue(
      OPERATIONS_MAINTENANCE_QUEUE,
      OPERATIONAL_JOB_NAMES.REPROCESS_ORDER,
      payload,
    );
  }
}
