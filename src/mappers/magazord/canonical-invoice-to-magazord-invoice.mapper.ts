import { InvoiceMapping, OrderMapping } from '@prisma/client';
import { CanonicalInvoice } from '../../domain/invoices/canonical-invoice.schema';
import { MagazordInvoicePayload } from '../../integrations/magazord/invoices/magazord-invoices.types';

export interface CanonicalInvoiceToMagazordInvoiceOptions {
  requireOrderMapping?: boolean;
  requireXml?: boolean;
}

export interface CanonicalInvoiceToMagazordInvoiceResult {
  payload: MagazordInvoicePayload;
  warnings: string[];
  missingRequirements: string[];
}

export interface MagazordInvoicePayloadPreview extends Omit<MagazordInvoicePayload, 'xml'> {
  hasXml: boolean;
  xmlSize: number;
}

export class CanonicalInvoiceToMagazordInvoiceMapper {
  map(
    invoice: CanonicalInvoice,
    invoiceMapping: InvoiceMapping,
    orderMapping?: OrderMapping | null,
    options: CanonicalInvoiceToMagazordInvoiceOptions = {},
  ): CanonicalInvoiceToMagazordInvoiceResult {
    const accessKey = invoice.accessKey ?? invoiceMapping.accessKey ?? null;
    const invoiceNumber = invoice.invoiceNumber ?? invoiceMapping.invoiceNumber ?? null;
    const series = invoice.series ?? invoice.invoiceSeries ?? invoiceMapping.invoiceSeries ?? null;
    const xml = invoice.xml ?? invoiceMapping.xml ?? null;
    const xmlHash = invoice.xmlHash ?? invoiceMapping.xmlHash ?? null;
    const fiscalStatus = invoice.fiscalStatus;
    const orderId = invoiceMapping.magazordOrderId ?? orderMapping?.magazordOrderId ?? undefined;
    const missingRequirements = [
      ...(accessKey?.length !== 44 ? ['ACCESS_KEY_INVALID'] : []),
      ...(!invoiceNumber ? ['INVOICE_NUMBER_MISSING'] : []),
      ...(!series ? ['INVOICE_SERIES_MISSING'] : []),
      ...(options.requireXml !== false && !xml ? ['INVOICE_XML_MISSING'] : []),
      ...(options.requireXml !== false && !xmlHash ? ['INVOICE_XML_HASH_MISSING'] : []),
      ...(['CANCELED', 'CANCELLED', 'REJECTED', 'DENIED'].includes(fiscalStatus)
        ? [`INVOICE_${fiscalStatus === 'CANCELED' ? 'CANCELLED' : fiscalStatus}`]
        : []),
      ...(!['AUTHORIZED', 'ISSUED'].includes(fiscalStatus)
        ? ['INVOICE_STATUS_NOT_AUTHORIZED']
        : []),
      ...(options.requireOrderMapping === true && !orderMapping && !orderId
        ? ['ORDER_MAPPING_NOT_LINKED']
        : []),
    ];

    return {
      payload: {
        orderId,
        magazordOrderId: orderId,
        accessKey: accessKey ?? '',
        chaveAcesso: accessKey ?? '',
        invoiceNumber: invoiceNumber ?? '',
        numero: invoiceNumber ?? '',
        series: series ?? '',
        serie: series ?? '',
        issueDate: toIso(invoice.issueDate ?? invoiceMapping.issueDate),
        authorizedAt: toIso(invoice.authorizedAt ?? invoiceMapping.authorizedAt),
        totalAmount:
          invoice.totalAmount ??
          (invoiceMapping.totalAmount ? Number(invoiceMapping.totalAmount) : undefined),
        xml: xml ?? '',
        xmlHash: xmlHash ?? '',
        fiscalStatus: fiscalStatus === 'ISSUED' ? 'ISSUED' : 'AUTHORIZED',
        blingInvoiceId: invoiceMapping.blingInvoiceId ?? invoice.externalId,
        blingOrderId:
          invoiceMapping.blingOrderId ?? orderMapping?.blingOrderId ?? invoice.blingOrderId,
        invoiceMappingId: invoiceMapping.id,
      },
      warnings: [...(!orderMapping && !orderId ? ['ORDER_MAPPING_NOT_LINKED'] : [])],
      missingRequirements: Array.from(new Set(missingRequirements)),
    };
  }

  toPreview(payload: MagazordInvoicePayload): MagazordInvoicePayloadPreview {
    const { xml, ...safePayload } = payload;
    return {
      ...safePayload,
      hasXml: xml.trim().length > 0,
      xmlSize: xml.length,
    };
  }
}

function toIso(value: Date | string | null | undefined): string | undefined {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
