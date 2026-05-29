import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Job, Worker } from 'bullmq';
import { AppConfigService } from '../../config/app-config.service';
import { OrderBlingSyncService } from '../../domain/orders/order-bling-sync.service';
import { InvoiceMagazordSyncService } from '../../domain/invoices/invoice-magazord-sync.service';
import { FiscalEventMagazordSyncService } from '../../domain/invoices/fiscal-event-magazord-sync.service';
import { createRedisOptions } from '../redis-connection.factory';
import {
  OPERATIONAL_JOB_NAMES,
  OPERATIONS_MAINTENANCE_QUEUE,
} from '../queues/operational-queue.constants';
import {
  ReprocessFiscalEventJobPayload,
  ReprocessInvoiceJobPayload,
  ReprocessOrderJobPayload,
} from '../schemas/operational-job.schemas';
import { OperationalJobProcessorService } from '../services/operational-job-processor.service';
import { OperationalJobRetryService } from '../services/operational-job-retry.service';

@Injectable()
export class OperationsMaintenanceProcessor implements OnModuleInit, OnModuleDestroy {
  private worker?: Worker;

  constructor(
    private readonly config: AppConfigService,
    private readonly runner: OperationalJobProcessorService,
    private readonly retry: OperationalJobRetryService,
    private readonly orderSync: OrderBlingSyncService,
    private readonly invoiceSync: InvoiceMagazordSyncService,
    private readonly fiscalEventSync: FiscalEventMagazordSyncService,
  ) {}

  onModuleInit(): void {
    if (this.config.environment === 'test' || !this.config.operationalJobsEnabled) {
      return;
    }

    this.worker = new Worker(OPERATIONS_MAINTENANCE_QUEUE, (job) => this.process(job), {
      connection: createRedisOptions(this.config),
      concurrency: this.config.operationalJobsConcurrency,
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }

  private async process(job: Job): Promise<unknown> {
    switch (job.name) {
      case OPERATIONAL_JOB_NAMES.RETRY_FAILED_OPERATIONAL_JOB:
        return this.retry.retryJobAttempt(
          String((job.data as Record<string, unknown>).jobAttemptId),
        );
      case OPERATIONAL_JOB_NAMES.REPROCESS_ORDER:
        return this.runner.run<ReprocessOrderJobPayload>(
          OPERATIONS_MAINTENANCE_QUEUE,
          OPERATIONAL_JOB_NAMES.REPROCESS_ORDER,
          job,
          (payload) =>
            this.orderSync.syncOrderToBling(payload.accountId, payload.magazordOrderId, {
              force: payload.force,
            }),
        );
      case OPERATIONAL_JOB_NAMES.REPROCESS_INVOICE:
        return this.runner.run<ReprocessInvoiceJobPayload>(
          OPERATIONS_MAINTENANCE_QUEUE,
          OPERATIONAL_JOB_NAMES.REPROCESS_INVOICE,
          job,
          (payload) =>
            this.invoiceSync.syncInvoiceToMagazord(payload.accountId, payload.blingInvoiceId, {
              force: payload.force,
            }),
        );
      case OPERATIONAL_JOB_NAMES.REPROCESS_FISCAL_EVENT:
        return this.runner.run<ReprocessFiscalEventJobPayload>(
          OPERATIONS_MAINTENANCE_QUEUE,
          OPERATIONAL_JOB_NAMES.REPROCESS_FISCAL_EVENT,
          job,
          (payload) =>
            this.fiscalEventSync.syncFiscalEventToMagazord(
              payload.accountId,
              payload.cancellationEventId,
              {
                force: payload.force,
              },
            ),
        );
      default:
        throw new Error(`Unknown operations maintenance job: ${job.name}`);
    }
  }
}
