import { CanonicalInvoice } from '../../domain/invoices/canonical-invoice.schema';
import {
  calculateXmlHash,
  normalizeAccessKey,
  normalizeInvoiceDate,
  normalizeInvoiceExternalId,
  normalizeInvoiceMoney,
  normalizeInvoiceNumber,
  normalizeInvoiceSeries,
  normalizeInvoiceStatus,
  normalizeInvoiceXml,
} from '../../domain/invoices/invoice-normalization';
import { BlingInvoiceRawSchema } from '../../integrations/bling/invoices/bling-invoices.schemas';

export interface BlingInvoiceMapResult {
  invoice: CanonicalInvoice;
  warnings: string[];
}

export class BlingInvoiceToCanonicalMapper {
  mapInvoice(accountId: string, raw: unknown): BlingInvoiceMapResult {
    const parsed = BlingInvoiceRawSchema.parse(raw);
    const warnings: string[] = [];
    const accessKey = normalizeAccessKey(parsed.chaveAcesso ?? parsed.chave);
    const xml = normalizeInvoiceXml(parsed.xml);
    const status = normalizeInvoiceStatus(parsed.status ?? parsed.situacao);
    const blingOrderId = normalizeInvoiceNumber(
      parsed.pedidoId ?? parsed.idPedido ?? parsed.pedido?.id ?? parsed.pedido?.numero,
    );

    if (!accessKey) warnings.push('ACCESS_KEY_INVALID_OR_MISSING');
    if (!xml) warnings.push('INVOICE_XML_MISSING');
    if (status === 'UNKNOWN') warnings.push('INVOICE_STATUS_UNKNOWN');

    const invoice: CanonicalInvoice = {
      accountId,
      externalSource: 'BLING',
      externalId: normalizeInvoiceExternalId(parsed.id),
      orderExternalId: blingOrderId ?? undefined,
      blingOrderId: blingOrderId ?? undefined,
      invoiceNumber: normalizeInvoiceNumber(parsed.numero ?? parsed.numeroNota) ?? undefined,
      series: normalizeInvoiceSeries(parsed.serie) ?? undefined,
      invoiceSeries: normalizeInvoiceSeries(parsed.serie) ?? undefined,
      accessKey,
      status,
      fiscalStatus: status,
      issueDate: normalizeInvoiceDate(parsed.dataEmissao),
      issuedAt: normalizeInvoiceDate(parsed.dataEmissao) ?? undefined,
      authorizedAt: normalizeInvoiceDate(parsed.dataAutorizacao),
      canceledAt: normalizeInvoiceDate(parsed.dataCancelamento),
      xml,
      xmlHash: calculateXmlHash(xml),
      totalAmount: normalizeInvoiceMoney(parsed.valorNota ?? parsed.valorTotal),
      customerDocument: normalizeAccessKey(parsed.cliente?.documento) ?? null,
      rawPayload: parsed,
    };

    return { invoice, warnings };
  }
}
