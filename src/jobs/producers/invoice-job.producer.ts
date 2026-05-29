import { Injectable } from '@nestjs/common';
import {
  INVOICES_QUEUE,
  OPERATIONAL_JOB_NAMES,
  OPERATIONS_MAINTENANCE_QUEUE,
} from '../queues/operational-queue.constants';
import {
  PrepareBlingInvoiceJobPayload,
  ReprocessInvoiceJobPayload,
  SyncInvoiceToMagazordJobPayload,
} from '../schemas/operational-job.schemas';
import {
  OperationalEnqueueResult,
  OperationalJobQueueService,
} from '../services/operational-job-queue.service';

@Injectable()
export class InvoiceJobProducer {
  constructor(private readonly queue: OperationalJobQueueService) {}

  enqueuePrepareBlingInvoice(
    payload: PrepareBlingInvoiceJobPayload,
  ): Promise<OperationalEnqueueResult> {
    return this.queue.enqueue(INVOICES_QUEUE, OPERATIONAL_JOB_NAMES.PREPARE_BLING_INVOICE, payload);
  }

  enqueueSyncInvoiceToMagazord(
    payload: SyncInvoiceToMagazordJobPayload,
  ): Promise<OperationalEnqueueResult> {
    return this.queue.enqueue(
      INVOICES_QUEUE,
      OPERATIONAL_JOB_NAMES.SYNC_INVOICE_TO_MAGAZORD,
      payload,
    );
  }

  enqueueReprocessInvoice(payload: ReprocessInvoiceJobPayload): Promise<OperationalEnqueueResult> {
    return this.queue.enqueue(
      OPERATIONS_MAINTENANCE_QUEUE,
      OPERATIONAL_JOB_NAMES.REPROCESS_INVOICE,
      payload,
    );
  }
}
