import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Job, Worker } from 'bullmq';
import { AppConfigService } from '../../config/app-config.service';
import { FiscalEventMagazordSyncService } from '../../domain/invoices/fiscal-event-magazord-sync.service';
import { FiscalEventPreparationService } from '../../domain/invoices/fiscal-event-preparation.service';
import { createRedisOptions } from '../redis-connection.factory';
import { FISCAL_EVENTS_QUEUE, OPERATIONAL_JOB_NAMES } from '../queues/operational-queue.constants';
import {
  PrepareFiscalEventJobPayload,
  SyncFiscalEventToMagazordJobPayload,
} from '../schemas/operational-job.schemas';
import { OperationalJobProcessorService } from '../services/operational-job-processor.service';

@Injectable()
export class FiscalEventProcessor implements OnModuleInit, OnModuleDestroy {
  private worker?: Worker;

  constructor(
    private readonly config: AppConfigService,
    private readonly runner: OperationalJobProcessorService,
    private readonly preparation: FiscalEventPreparationService,
    private readonly magazordSync: FiscalEventMagazordSyncService,
  ) {}

  onModuleInit(): void {
    if (this.config.environment === 'test' || !this.config.operationalJobsEnabled) {
      return;
    }

    this.worker = new Worker(FISCAL_EVENTS_QUEUE, (job) => this.process(job), {
      connection: createRedisOptions(this.config),
      concurrency: this.config.operationalJobsConcurrency,
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }

  private async process(job: Job): Promise<unknown> {
    switch (job.name) {
      case OPERATIONAL_JOB_NAMES.PREPARE_FISCAL_EVENT:
        return this.runner.run<PrepareFiscalEventJobPayload>(
          FISCAL_EVENTS_QUEUE,
          OPERATIONAL_JOB_NAMES.PREPARE_FISCAL_EVENT,
          job,
          (payload) =>
            this.preparation.prepareFiscalEventFromBling(payload.accountId, payload.rawFiscalEvent),
        );
      case OPERATIONAL_JOB_NAMES.SYNC_FISCAL_EVENT_TO_MAGAZORD:
        return this.runner.run<SyncFiscalEventToMagazordJobPayload>(
          FISCAL_EVENTS_QUEUE,
          OPERATIONAL_JOB_NAMES.SYNC_FISCAL_EVENT_TO_MAGAZORD,
          job,
          (payload) =>
            this.magazordSync.syncFiscalEventToMagazord(
              payload.accountId,
              payload.cancellationEventId,
              {
                force: payload.force,
              },
            ),
        );
      default:
        throw new Error(`Unknown fiscal event job: ${job.name}`);
    }
  }
}
