import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Job, Worker } from 'bullmq';
import { AppConfigService } from '../../config/app-config.service';
import { InvoiceMagazordSyncService } from '../../domain/invoices/invoice-magazord-sync.service';
import { InvoicePreparationService } from '../../domain/invoices/invoice-preparation.service';
import { createRedisOptions } from '../redis-connection.factory';
import { INVOICES_QUEUE, OPERATIONAL_JOB_NAMES } from '../queues/operational-queue.constants';
import {
  PrepareBlingInvoiceJobPayload,
  SyncInvoiceToMagazordJobPayload,
} from '../schemas/operational-job.schemas';
import { OperationalJobProcessorService } from '../services/operational-job-processor.service';

@Injectable()
export class InvoiceProcessor implements OnModuleInit, OnModuleDestroy {
  private worker?: Worker;

  constructor(
    private readonly config: AppConfigService,
    private readonly runner: OperationalJobProcessorService,
    private readonly preparation: InvoicePreparationService,
    private readonly magazordSync: InvoiceMagazordSyncService,
  ) {}

  onModuleInit(): void {
    if (this.config.environment === 'test' || !this.config.operationalJobsEnabled) {
      return;
    }

    this.worker = new Worker(INVOICES_QUEUE, (job) => this.process(job), {
      connection: createRedisOptions(this.config),
      concurrency: this.config.operationalJobsConcurrency,
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }

  private async process(job: Job): Promise<unknown> {
    switch (job.name) {
      case OPERATIONAL_JOB_NAMES.PREPARE_BLING_INVOICE:
        return this.runner.run<PrepareBlingInvoiceJobPayload>(
          INVOICES_QUEUE,
          OPERATIONAL_JOB_NAMES.PREPARE_BLING_INVOICE,
          job,
          (payload) =>
            this.preparation.prepareBlingInvoice(payload.accountId, payload.rawBlingInvoice),
        );
      case OPERATIONAL_JOB_NAMES.SYNC_INVOICE_TO_MAGAZORD:
        return this.runner.run<SyncInvoiceToMagazordJobPayload>(
          INVOICES_QUEUE,
          OPERATIONAL_JOB_NAMES.SYNC_INVOICE_TO_MAGAZORD,
          job,
          (payload) =>
            this.magazordSync.syncInvoiceToMagazord(payload.accountId, payload.blingInvoiceId, {
              force: payload.force,
            }),
        );
      default:
        throw new Error(`Unknown invoice job: ${job.name}`);
    }
  }
}
