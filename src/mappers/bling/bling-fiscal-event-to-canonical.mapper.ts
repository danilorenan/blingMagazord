import { InvoiceMapping } from '@prisma/client';
import { CanonicalInvoice } from '../../domain/invoices/canonical-invoice.schema';
import {
  CanonicalFiscalEvent,
  CanonicalFiscalEventType,
} from '../../domain/invoices/canonical-fiscal-event.schema';
import { normalizeAccessKey } from '../../domain/invoices/invoice-normalization';
import {
  normalizeFiscalEventDate,
  normalizeFiscalEventExternalId,
  normalizeFiscalEventType,
  normalizeFiscalReason,
  normalizeFiscalStatus,
} from '../../domain/invoices/invoice-cancellation-normalization';
import { BlingFiscalEventRawSchema } from '../../integrations/bling/invoices/bling-fiscal-events.schemas';

export interface BlingFiscalEventMappingResult {
  event: CanonicalFiscalEvent;
  warnings: string[];
}

export class BlingFiscalEventToCanonicalMapper {
  mapFiscalEvent(accountId: string, raw: unknown): BlingFiscalEventMappingResult {
    const parsed = BlingFiscalEventRawSchema.parse(raw);
    const statusValue = parsed.status ?? parsed.situacao;
    const eventType = toCanonicalEventType(normalizeFiscalEventType(statusValue));
    const accessKey = normalizeAccessKey(parsed.chaveAcesso);
    const blingInvoiceId = normalizeFiscalEventExternalId(
      parsed.blingInvoiceId ?? parsed.invoiceId ?? parsed.notaId,
    );
    const externalEventId = normalizeFiscalEventExternalId(parsed.id);
    const warnings = [
      ...(eventType === 'UNKNOWN' ? ['FISCAL_EVENT_TYPE_UNKNOWN'] : []),
      ...(!accessKey ? ['ACCESS_KEY_INVALID_OR_MISSING'] : []),
      ...(!blingInvoiceId && !accessKey ? ['FISCAL_EVENT_INVOICE_REFERENCE_MISSING'] : []),
    ];

    return {
      event: {
        accountId,
        externalSource: 'BLING',
        externalEventId,
        blingInvoiceId,
        blingOrderId: normalizeFiscalEventExternalId(parsed.pedidoId),
        accessKey,
        invoiceNumber: normalizeFiscalEventExternalId(parsed.numero),
        series: normalizeFiscalEventExternalId(parsed.serie),
        eventType,
        fiscalStatus: normalizeFiscalStatus(statusValue),
        reason: normalizeFiscalReason(parsed.motivo ?? parsed.mensagem),
        eventDate: normalizeFiscalEventDate(parsed.dataEvento ?? parsed.dataCancelamento),
        rawPayload: sanitizeRawPayload(parsed),
      },
      warnings,
    };
  }

  mapFromInvoice(
    accountId: string,
    invoice: InvoiceMapping | CanonicalInvoice,
  ): BlingFiscalEventMappingResult {
    const invoiceData = normalizeInvoiceData(invoice);
    const statusValue = invoiceData.fiscalStatus ?? invoiceData.status;
    const eventType = toCanonicalEventType(normalizeFiscalEventType(statusValue));
    const accessKey = invoiceData.accessKey;
    const blingInvoiceId = invoiceData.blingInvoiceId;
    const warnings = [
      ...(eventType === 'UNKNOWN' ? ['FISCAL_EVENT_TYPE_UNKNOWN'] : []),
      ...(!accessKey ? ['ACCESS_KEY_INVALID_OR_MISSING'] : []),
    ];

    return {
      event: {
        accountId,
        externalSource: 'BLING',
        externalEventId: null,
        blingInvoiceId,
        blingOrderId: invoiceData.blingOrderId,
        magazordOrderId: invoiceData.magazordOrderId,
        accessKey,
        invoiceNumber: invoiceData.invoiceNumber,
        series: invoiceData.series,
        eventType,
        fiscalStatus: statusValue ?? eventType,
        reason: normalizeFiscalReason(invoiceData.reason),
        eventDate: normalizeFiscalEventDate(invoiceData.eventDate),
        rawPayload: sanitizeRawPayload({
          blingInvoiceId,
          accessKey,
          fiscalStatus: statusValue,
        }),
      },
      warnings,
    };
  }
}

function sanitizeRawPayload(value: Record<string, unknown>): Record<string, unknown> {
  const safe = { ...value };
  delete safe.xml;
  delete safe.rawPayload;
  return safe;
}

function toCanonicalEventType(value: string): CanonicalFiscalEventType {
  return value === 'ORDER_CANCELED' ? 'UNKNOWN' : (value as CanonicalFiscalEventType);
}

function normalizeInvoiceData(invoice: InvoiceMapping | CanonicalInvoice): {
  accessKey: string | null;
  blingInvoiceId: string | null;
  blingOrderId: string | null;
  magazordOrderId: string | null | undefined;
  invoiceNumber: string | null | undefined;
  series: string | null | undefined;
  fiscalStatus: string | null | undefined;
  status: string | null | undefined;
  reason: string | null | undefined;
  eventDate: Date | string | null | undefined;
} {
  if ('externalId' in invoice) {
    return {
      accessKey: invoice.accessKey ?? null,
      blingInvoiceId: invoice.externalId,
      blingOrderId: invoice.orderExternalId ?? null,
      magazordOrderId: invoice.magazordOrderId,
      invoiceNumber: invoice.invoiceNumber,
      series: invoice.series,
      fiscalStatus: invoice.fiscalStatus,
      status: invoice.status,
      reason: null,
      eventDate: invoice.canceledAt,
    };
  }

  return {
    accessKey: invoice.accessKey,
    blingInvoiceId: invoice.blingInvoiceId,
    blingOrderId: invoice.blingOrderId,
    magazordOrderId: invoice.magazordOrderId,
    invoiceNumber: invoice.invoiceNumber,
    series: invoice.invoiceSeries,
    fiscalStatus: invoice.fiscalStatus,
    status: invoice.status,
    reason: invoice.lastError,
    eventDate: invoice.canceledAt,
  };
}
