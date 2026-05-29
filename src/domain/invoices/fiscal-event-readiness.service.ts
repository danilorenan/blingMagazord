import { CancellationEvent, InvoiceMapping } from '@prisma/client';
import { Injectable } from '@nestjs/common';
import { CancellationEventService } from './cancellation-event.service';
import { InvoiceMappingRepository } from './invoice-mapping.repository';

export interface FiscalEventReadiness {
  cancellationEventId: string;
  invoiceMappingId: string | null;
  orderMappingId: string | null;
  hasInvoiceMapping: boolean;
  hasAccessKey: boolean;
  hasMagazordInvoiceId: boolean;
  eventType: string;
  fiscalStatus: string | null;
  hasReason: boolean;
  readyForMagazordFiscalEventSync: boolean;
  warnings: string[];
  blockers: string[];
  lastError: string | null;
}

@Injectable()
export class FiscalEventReadinessService {
  constructor(
    private readonly cancellationEvents: CancellationEventService,
    private readonly invoices: InvoiceMappingRepository,
  ) {}

  async getFiscalEventReadiness(
    accountId: string,
    cancellationEventId: string,
  ): Promise<FiscalEventReadiness> {
    const event = await this.cancellationEvents.getById(accountId, cancellationEventId);
    const invoice = await this.resolveInvoice(event);
    return this.build(event, invoice);
  }

  async getFiscalEventReadinessByAccessKey(
    accountId: string,
    accessKey: string,
  ): Promise<FiscalEventReadiness[]> {
    const events = await this.cancellationEvents.findByAccessKey(accountId, accessKey);
    const result: FiscalEventReadiness[] = [];
    for (const event of events) {
      result.push(this.build(event, await this.resolveInvoice(event)));
    }
    return result;
  }

  async listFiscalEventStatus(accountId: string): Promise<FiscalEventReadiness[]> {
    const events = await this.cancellationEvents.listByAccount(accountId);
    const result: FiscalEventReadiness[] = [];
    for (const event of events) {
      result.push(this.build(event, await this.resolveInvoice(event)));
    }
    return result;
  }

  build(event: CancellationEvent, invoice?: InvoiceMapping | null): FiscalEventReadiness {
    const hasAccessKey = Boolean(event.accessKey);
    const hasInvoiceMapping = Boolean(invoice ?? event.invoiceMappingId);
    const hasMagazordInvoiceId = Boolean(invoice?.magazordInvoiceId ?? event.magazordInvoiceId);
    const hasReason = Boolean(event.reason);
    const blockers = [
      ...(event.eventType === 'UNKNOWN' ? ['FISCAL_EVENT_TYPE_UNKNOWN'] : []),
      ...(!['INVOICE_CANCELED', 'INVOICE_REJECTED', 'INVOICE_DENIED'].includes(event.eventType)
        ? ['FISCAL_EVENT_TYPE_NOT_SUPPORTED']
        : []),
      ...(!hasAccessKey ? ['ACCESS_KEY_INVALID'] : []),
      ...(!hasInvoiceMapping ? ['INVOICE_MAPPING_MISSING'] : []),
      ...(event.eventType === 'INVOICE_CANCELED' && !hasReason ? ['FISCAL_REASON_MISSING'] : []),
    ];
    const warnings = [
      ...(!hasMagazordInvoiceId ? ['MAGAZORD_INVOICE_ID_MISSING_USING_ACCESS_KEY_LOOKUP'] : []),
    ];

    return {
      cancellationEventId: event.id,
      invoiceMappingId: invoice?.id ?? event.invoiceMappingId,
      orderMappingId: invoice?.orderMappingId ?? event.orderMappingId,
      hasInvoiceMapping,
      hasAccessKey,
      hasMagazordInvoiceId,
      eventType: event.eventType,
      fiscalStatus: event.fiscalStatus,
      hasReason,
      readyForMagazordFiscalEventSync: blockers.length === 0,
      warnings,
      blockers,
      lastError: event.lastError,
    };
  }

  private async resolveInvoice(event: CancellationEvent): Promise<InvoiceMapping | null> {
    if (event.invoiceMappingId) return this.invoices.findById(event.invoiceMappingId);
    if (event.accessKey) return this.invoices.findByAccessKey(event.accountId, event.accessKey);
    if (event.blingInvoiceId) {
      return this.invoices.findByBlingInvoiceId(event.accountId, event.blingInvoiceId);
    }
    return null;
  }
}
