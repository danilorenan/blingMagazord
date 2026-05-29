import { Injectable } from '@nestjs/common';
import { InvoiceStatus } from '@prisma/client';
import { SyncLogService } from '../sync/sync-log.service';
import { OrderMappingService } from '../orders/order-mapping.service';
import { BlingFiscalEventToCanonicalMapper } from '../../mappers/bling/bling-fiscal-event-to-canonical.mapper';
import { CancellationEventService } from './cancellation-event.service';
import { InvoiceMappingRepository } from './invoice-mapping.repository';
import { FiscalEventReadinessService } from './fiscal-event-readiness.service';

export interface FiscalEventPreparationResult {
  cancellationEventId: string;
  invoiceMappingId: string | null;
  orderMappingId: string | null;
  blingInvoiceId: string | null;
  accessKey: string | null;
  eventType: string;
  fiscalStatus: string | null;
  readyForMagazordFiscalEventSync: boolean;
  warnings: string[];
  blockers: string[];
  sourceHash: string | null;
}

@Injectable()
export class FiscalEventPreparationService {
  private readonly mapper = new BlingFiscalEventToCanonicalMapper();

  constructor(
    private readonly cancellationEvents: CancellationEventService,
    private readonly invoices: InvoiceMappingRepository,
    private readonly orders: OrderMappingService,
    private readonly readiness: FiscalEventReadinessService,
    private readonly syncLog: SyncLogService,
  ) {}

  async prepareFiscalEventFromBling(
    accountId: string,
    rawFiscalEvent: unknown,
  ): Promise<FiscalEventPreparationResult> {
    await this.syncLog.logInfo({
      accountId,
      entity: 'fiscal_event',
      action: 'fiscal_event_prepare_started',
      direction: 'BLING_TO_MAGAZORD',
      message: 'Fiscal event preparation started',
    });
    const mapped = this.mapper.mapFiscalEvent(accountId, rawFiscalEvent);
    const invoice = await this.resolveInvoice(
      accountId,
      mapped.event.blingInvoiceId,
      mapped.event.accessKey,
    );
    const order = invoice?.orderMappingId
      ? await this.orders.findById(invoice.orderMappingId)
      : mapped.event.blingOrderId
        ? await this.orders.findByBlingOrderId(accountId, mapped.event.blingOrderId)
        : null;
    const event = await this.cancellationEvents.upsertFromCanonicalFiscalEvent(
      accountId,
      mapped.event,
      { invoiceMappingId: invoice?.id, orderMappingId: order?.id },
    );

    if (invoice && mapped.event.eventType !== 'UNKNOWN') {
      await this.invoices.updateFiscalStatus(
        invoice.id,
        toInvoiceStatus(mapped.event.eventType),
        mapped.event.eventType,
      );
    }

    const status = this.readiness.build(event, invoice);
    await this.syncLog.logSuccess({
      accountId,
      entity: 'fiscal_event',
      entityId: event.id,
      action: 'fiscal_event_prepare_succeeded',
      direction: 'BLING_TO_MAGAZORD',
      message: 'Fiscal event preparation succeeded',
      responsePayload: { ready: status.readyForMagazordFiscalEventSync },
    });
    return {
      cancellationEventId: event.id,
      invoiceMappingId: invoice?.id ?? event.invoiceMappingId,
      orderMappingId: order?.id ?? event.orderMappingId,
      blingInvoiceId: event.blingInvoiceId,
      accessKey: event.accessKey,
      eventType: event.eventType,
      fiscalStatus: event.fiscalStatus,
      readyForMagazordFiscalEventSync: status.readyForMagazordFiscalEventSync,
      warnings: Array.from(new Set([...mapped.warnings, ...status.warnings])),
      blockers: status.blockers,
      sourceHash: event.sourceHash,
    };
  }

  async prepareFiscalEventFromInvoice(
    accountId: string,
    blingInvoiceId: string,
  ): Promise<FiscalEventPreparationResult> {
    const invoice = await this.invoices.getByBlingInvoiceId(accountId, blingInvoiceId);
    const mapped = this.mapper.mapFromInvoice(accountId, invoice);
    return this.prepareFiscalEventFromBling(accountId, {
      id: mapped.event.externalEventId,
      blingInvoiceId,
      pedidoId: invoice.blingOrderId,
      chaveAcesso: invoice.accessKey,
      status: invoice.fiscalStatus ?? invoice.status,
      motivo: invoice.lastError,
      dataEvento: invoice.canceledAt ?? invoice.updatedAt,
      numero: invoice.invoiceNumber,
      serie: invoice.invoiceSeries,
    });
  }

  async prepareFiscalEventsFromInvoices(
    accountId: string,
    rawInvoices: unknown[],
  ): Promise<FiscalEventPreparationResult[]> {
    const results: FiscalEventPreparationResult[] = [];
    for (const rawInvoice of rawInvoices) {
      results.push(await this.prepareFiscalEventFromBling(accountId, rawInvoice));
    }
    return results;
  }

  private async resolveInvoice(
    accountId: string,
    blingInvoiceId?: string | null,
    accessKey?: string | null,
  ) {
    if (blingInvoiceId) {
      const byId = await this.invoices.findByBlingInvoiceId(accountId, blingInvoiceId);
      if (byId) return byId;
    }
    return accessKey ? this.invoices.findByAccessKey(accountId, accessKey) : null;
  }
}

function toInvoiceStatus(eventType: string): InvoiceStatus {
  if (eventType === 'INVOICE_CANCELED') return 'CANCELLED';
  if (eventType === 'INVOICE_REJECTED' || eventType === 'INVOICE_DENIED') return 'REJECTED';
  return 'WAITING';
}
