import { CancellationEvent, InvoiceMapping, OrderMapping } from '@prisma/client';
import { CanonicalFiscalEvent } from '../../domain/invoices/canonical-fiscal-event.schema';
import { MagazordFiscalEventPayload } from '../../integrations/magazord/invoices/magazord-fiscal-events.types';

export interface CanonicalFiscalEventToMagazordOptions {
  requireReason?: boolean;
  requireMagazordInvoiceId?: boolean;
}

export interface CanonicalFiscalEventToMagazordResult {
  payload: MagazordFiscalEventPayload;
  warnings: string[];
  missingRequirements: string[];
}

export class CanonicalFiscalEventToMagazordMapper {
  map(
    canonical: CanonicalFiscalEvent,
    event: CancellationEvent,
    invoice?: InvoiceMapping | null,
    _order?: OrderMapping | null,
    options: CanonicalFiscalEventToMagazordOptions = {},
  ): CanonicalFiscalEventToMagazordResult {
    const accessKey = canonical.accessKey ?? event.accessKey ?? invoice?.accessKey ?? null;
    const eventType = canonical.eventType === 'UNKNOWN' ? event.eventType : canonical.eventType;
    const reason = canonical.reason ?? event.reason ?? undefined;
    const invoiceId = invoice?.magazordInvoiceId ?? event.magazordInvoiceId ?? undefined;
    const missingRequirements = [
      ...(!accessKey ? ['ACCESS_KEY_INVALID'] : []),
      ...(eventType === 'UNKNOWN' ? ['FISCAL_EVENT_TYPE_UNKNOWN'] : []),
      ...(options.requireReason !== false && eventType === 'INVOICE_CANCELED' && !reason
        ? ['FISCAL_REASON_MISSING']
        : []),
      ...(options.requireMagazordInvoiceId === true && !invoiceId
        ? ['MAGAZORD_INVOICE_ID_MISSING']
        : []),
    ];

    return {
      payload: {
        invoiceId,
        magazordInvoiceId: invoiceId,
        accessKey: accessKey ?? '',
        chaveAcesso: accessKey ?? '',
        eventType: toPayloadEventType(eventType),
        fiscalStatus: canonical.fiscalStatus,
        reason,
        motivo: reason,
        eventDate: toIso(canonical.eventDate ?? event.eventDate),
        cancellationEventId: event.id,
        blingInvoiceId: event.blingInvoiceId ?? invoice?.blingInvoiceId ?? undefined,
      },
      warnings: [...(!invoiceId ? ['MAGAZORD_INVOICE_ID_MISSING_USING_ACCESS_KEY'] : [])],
      missingRequirements: Array.from(new Set(missingRequirements)),
    };
  }
}

function toPayloadEventType(
  value: string,
): 'INVOICE_CANCELED' | 'INVOICE_REJECTED' | 'INVOICE_DENIED' {
  if (value === 'INVOICE_REJECTED') return 'INVOICE_REJECTED';
  if (value === 'INVOICE_DENIED') return 'INVOICE_DENIED';
  return 'INVOICE_CANCELED';
}

function toIso(value: Date | string | null | undefined): string | undefined {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
