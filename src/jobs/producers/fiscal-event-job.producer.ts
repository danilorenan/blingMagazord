import { Injectable } from '@nestjs/common';
import {
  FISCAL_EVENTS_QUEUE,
  OPERATIONAL_JOB_NAMES,
  OPERATIONS_MAINTENANCE_QUEUE,
} from '../queues/operational-queue.constants';
import {
  PrepareFiscalEventJobPayload,
  ReprocessFiscalEventJobPayload,
  SyncFiscalEventToMagazordJobPayload,
} from '../schemas/operational-job.schemas';
import {
  OperationalEnqueueResult,
  OperationalJobQueueService,
} from '../services/operational-job-queue.service';

@Injectable()
export class FiscalEventJobProducer {
  constructor(private readonly queue: OperationalJobQueueService) {}

  enqueuePrepareFiscalEvent(
    payload: PrepareFiscalEventJobPayload,
  ): Promise<OperationalEnqueueResult> {
    return this.queue.enqueue(
      FISCAL_EVENTS_QUEUE,
      OPERATIONAL_JOB_NAMES.PREPARE_FISCAL_EVENT,
      payload,
    );
  }

  enqueueSyncFiscalEventToMagazord(
    payload: SyncFiscalEventToMagazordJobPayload,
  ): Promise<OperationalEnqueueResult> {
    return this.queue.enqueue(
      FISCAL_EVENTS_QUEUE,
      OPERATIONAL_JOB_NAMES.SYNC_FISCAL_EVENT_TO_MAGAZORD,
      payload,
    );
  }

  enqueueReprocessFiscalEvent(
    payload: ReprocessFiscalEventJobPayload,
  ): Promise<OperationalEnqueueResult> {
    return this.queue.enqueue(
      OPERATIONS_MAINTENANCE_QUEUE,
      OPERATIONAL_JOB_NAMES.REPROCESS_FISCAL_EVENT,
      payload,
    );
  }
}
