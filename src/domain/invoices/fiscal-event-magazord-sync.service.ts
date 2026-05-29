import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { IdempotencyService } from '../idempotency/idempotency.service';
import { OrderMappingService } from '../orders/order-mapping.service';
import { SyncLogService } from '../sync/sync-log.service';
import { MagazordFiscalEventsClient } from '../../integrations/magazord/invoices/magazord-fiscal-events.client';
import { CanonicalFiscalEventToMagazordMapper } from '../../mappers/magazord/canonical-fiscal-event-to-magazord.mapper';
import { CancellationEventService } from './cancellation-event.service';
import { CanonicalFiscalEvent } from './canonical-fiscal-event.schema';
import { InvoiceMappingRepository } from './invoice-mapping.repository';
import { calculateFiscalEventSourceHash } from './invoice-cancellation-normalization';
import { FiscalEventReadinessService } from './fiscal-event-readiness.service';
import {
  FiscalEventMagazordSyncOptions,
  FiscalEventMagazordSyncResult,
} from './fiscal-event-magazord-sync.types';
import { FiscalEventMagazordSyncError, FiscalEventNotReadyError } from './invoice.errors';

const SCOPE = 'INVOICE_CANCELLATION_SYNC';

@Injectable()
export class FiscalEventMagazordSyncService {
  private readonly mapper = new CanonicalFiscalEventToMagazordMapper();

  constructor(
    private readonly config: AppConfigService,
    private readonly cancellationEvents: CancellationEventService,
    private readonly invoices: InvoiceMappingRepository,
    private readonly orders: OrderMappingService,
    private readonly readiness: FiscalEventReadinessService,
    private readonly magazordFiscalEvents: MagazordFiscalEventsClient,
    private readonly idempotency: IdempotencyService,
    private readonly syncLog: SyncLogService,
  ) {}

  async dryRunSyncFiscalEventToMagazord(
    accountId: string,
    cancellationEventId: string,
    options: FiscalEventMagazordSyncOptions = {},
  ): Promise<FiscalEventMagazordSyncResult> {
    void options;
    const startedAt = Date.now();
    await this.syncLog.logInfo({
      accountId,
      entity: 'fiscal_event',
      entityId: cancellationEventId,
      action: 'fiscal_event_magazord_dry_run_started',
      direction: 'BLING_TO_MAGAZORD',
      message: 'Fiscal event Magazord dry-run started',
    });
    const built = await this.buildMagazordPayloadForFiscalEvent(accountId, cancellationEventId);
    await this.syncLog.logSuccess({
      accountId,
      entity: 'fiscal_event',
      entityId: cancellationEventId,
      action: 'fiscal_event_magazord_dry_run_succeeded',
      direction: 'BLING_TO_MAGAZORD',
      message: 'Fiscal event Magazord dry-run succeeded',
      responsePayload: { ready: built.ready, blockers: built.blockers },
    });
    return this.toResult(built, 'DRY_RUN', 'READY', Date.now() - startedAt);
  }

  async syncFiscalEventToMagazord(
    accountId: string,
    cancellationEventId: string,
    options: FiscalEventMagazordSyncOptions = {},
  ): Promise<FiscalEventMagazordSyncResult> {
    const startedAt = Date.now();
    const key = this.idempotency.buildKey({
      accountId,
      scope: SCOPE,
      entity: 'FISCAL_EVENT',
      externalId: cancellationEventId,
    });
    await this.idempotency.acquireLock({
      accountId,
      scope: SCOPE,
      entity: 'FISCAL_EVENT',
      externalId: cancellationEventId,
    });

    try {
      await this.syncLog.logInfo({
        accountId,
        entity: 'fiscal_event',
        entityId: cancellationEventId,
        action: 'fiscal_event_magazord_sync_started',
        direction: 'BLING_TO_MAGAZORD',
        message: 'Fiscal event Magazord sync started',
      });
      const built = await this.buildMagazordPayloadForFiscalEvent(accountId, cancellationEventId);

      if (
        (built.event.syncStatus === 'SYNCED' || built.event.status === 'SKIPPED') &&
        !options.force
      ) {
        await this.cancellationEvents.markSkipped(built.event.id);
        await this.idempotency.markCompleted({
          accountId,
          scope: SCOPE,
          key,
          metadata: { action: 'SKIPPED' },
        });
        await this.syncLog.logSuccess({
          accountId,
          entity: 'fiscal_event',
          entityId: cancellationEventId,
          action: 'fiscal_event_magazord_sync_skipped',
          direction: 'BLING_TO_MAGAZORD',
          message: 'Fiscal event already synced to Magazord',
        });
        return this.toResult(built, 'SKIPPED', 'SKIPPED', Date.now() - startedAt);
      }

      if (!built.ready) throw new FiscalEventNotReadyError(built.blockers);

      const upsert = await this.magazordFiscalEvents.upsertFiscalEvent(accountId, built.payload);
      const targetHash = calculateFiscalEventSourceHash({
        ...built.payload,
        response: upsert.response,
      });
      await this.cancellationEvents.markSynced(built.event.id, {
        targetHash,
        rawMagazordResponse: upsert.response,
      });
      await this.idempotency.markCompleted({
        accountId,
        scope: SCOPE,
        key,
        metadata: { action: upsert.action, eventId: upsert.eventId },
      });
      await this.syncLog.logSuccess({
        accountId,
        entity: 'fiscal_event',
        entityId: cancellationEventId,
        action: 'fiscal_event_magazord_sync_succeeded',
        direction: 'BLING_TO_MAGAZORD',
        message: 'Fiscal event synced to Magazord',
        responsePayload: { action: upsert.action, eventId: upsert.eventId },
      });
      return this.toResult(built, upsert.action, 'SYNCED', Date.now() - startedAt);
    } catch (error) {
      await this.idempotency.markFailed({
        accountId,
        scope: SCOPE,
        key,
        metadata: { error: error instanceof Error ? error.message : 'Unknown error' },
      });
      const event = await this.cancellationEvents.findById(cancellationEventId);
      if (event)
        await this.cancellationEvents.markError(
          event.id,
          error instanceof Error ? error.message : 'Unknown error',
        );
      await this.syncLog.logError({
        accountId,
        entity: 'fiscal_event',
        entityId: cancellationEventId,
        action: 'fiscal_event_magazord_sync_failed',
        direction: 'BLING_TO_MAGAZORD',
        message: 'Fiscal event Magazord sync failed',
        errorCode: error instanceof Error ? error.name : 'UNKNOWN_ERROR',
      });
      throw this.toSafeSyncError(error);
    }
  }

  async validateReadyForFiscalEventSync(accountId: string, cancellationEventId: string) {
    const built = await this.buildMagazordPayloadForFiscalEvent(accountId, cancellationEventId);
    return { ready: built.ready, blockers: built.blockers, warnings: built.warnings };
  }

  async buildMagazordPayloadForFiscalEvent(accountId: string, cancellationEventId: string) {
    const event = await this.cancellationEvents.getById(accountId, cancellationEventId);
    const invoice = event.invoiceMappingId
      ? await this.invoices.findById(event.invoiceMappingId)
      : event.accessKey
        ? await this.invoices.findByAccessKey(accountId, event.accessKey)
        : null;
    const order = event.orderMappingId
      ? await this.orders.findById(event.orderMappingId)
      : invoice?.orderMappingId
        ? await this.orders.findById(invoice.orderMappingId)
        : null;
    const canonical = toCanonicalFiscalEvent(event);
    const readiness = this.readiness.build(event, invoice);
    const mapped = this.mapper.map(canonical, event, invoice, order, {
      requireReason: this.config.magazordFiscalEventRequireReason,
      requireMagazordInvoiceId: this.config.magazordFiscalEventRequireMagazordInvoiceId,
    });
    const blockers = Array.from(new Set([...readiness.blockers, ...mapped.missingRequirements]));
    const warnings = Array.from(new Set([...readiness.warnings, ...mapped.warnings]));

    return {
      event,
      invoice,
      order,
      payload: mapped.payload,
      ready: blockers.length === 0,
      warnings,
      blockers,
    };
  }

  private toResult(
    built: Awaited<
      ReturnType<FiscalEventMagazordSyncService['buildMagazordPayloadForFiscalEvent']>
    >,
    action: FiscalEventMagazordSyncResult['action'],
    status: string,
    durationMs: number,
  ): FiscalEventMagazordSyncResult {
    return {
      cancellationEventId: built.event.id,
      invoiceMappingId: built.event.invoiceMappingId,
      blingInvoiceId: built.event.blingInvoiceId,
      magazordInvoiceId: built.invoice?.magazordInvoiceId ?? built.event.magazordInvoiceId,
      accessKey: built.event.accessKey,
      eventType: built.event.eventType,
      action,
      status,
      ready: built.ready,
      warnings: built.warnings,
      blockers: built.blockers,
      payloadPreview: action === 'DRY_RUN' ? built.payload : undefined,
      durationMs,
    };
  }

  private toSafeSyncError(error: unknown): Error {
    if (error instanceof FiscalEventNotReadyError) return error;
    if (error instanceof Error) return error;
    return new FiscalEventMagazordSyncError();
  }
}

function toCanonicalFiscalEvent(
  event: Awaited<ReturnType<CancellationEventService['getById']>>,
): CanonicalFiscalEvent {
  return {
    accountId: event.accountId,
    externalSource: 'BLING',
    externalEventId: event.externalEventId,
    blingInvoiceId: event.blingInvoiceId,
    accessKey: event.accessKey,
    eventType:
      event.eventType === 'ORDER_CANCELED' || event.eventType === 'UNKNOWN'
        ? 'UNKNOWN'
        : event.eventType,
    fiscalStatus: event.fiscalStatus ?? event.eventType,
    reason: event.reason,
    eventDate: event.eventDate,
    rawPayload: {},
  };
}
