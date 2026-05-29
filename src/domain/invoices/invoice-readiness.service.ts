import { Injectable } from '@nestjs/common';
import { InvoiceMapping } from '@prisma/client';
import { InvoiceMappingListFilters, InvoiceMappingRepository } from './invoice-mapping.repository';
import { InvoiceNotFoundError } from './invoice.errors';

export interface InvoiceReadiness {
  invoiceMappingId: string;
  blingInvoiceId?: string | null;
  orderMappingId?: string | null;
  hasOrderMapping: boolean;
  hasAccessKey: boolean;
  hasInvoiceNumber: boolean;
  hasSeries: boolean;
  hasXml: boolean;
  hasXmlHash: boolean;
  hasMagazordInvoiceId: boolean;
  status: string;
  fiscalStatus?: string | null;
  readyForMagazordInvoiceSync: boolean;
  warnings: string[];
  blockers: string[];
  lastError?: string | null;
}

@Injectable()
export class InvoiceReadinessService {
  constructor(private readonly invoices: InvoiceMappingRepository) {}

  async getInvoiceReadiness(accountId: string, blingInvoiceId: string): Promise<InvoiceReadiness> {
    const invoice = await this.invoices.getByBlingInvoiceId(accountId, blingInvoiceId);
    return this.build(invoice);
  }

  async getInvoiceReadinessByAccessKey(
    accountId: string,
    accessKey: string,
  ): Promise<InvoiceReadiness> {
    const invoice = await this.invoices.findByAccessKey(accountId, accessKey);
    if (!invoice) throw new InvoiceNotFoundError();
    return this.build(invoice);
  }

  async getInvoiceReadinessByMappingId(invoiceMappingId: string): Promise<InvoiceReadiness> {
    const invoice = await this.invoices.findById(invoiceMappingId);
    if (!invoice) throw new InvoiceNotFoundError();
    return this.build(invoice);
  }

  async listInvoicePreparationStatus(
    accountId: string,
    filters: InvoiceMappingListFilters = {},
  ): Promise<InvoiceReadiness[]> {
    const invoices = await this.invoices.listByAccount(accountId, filters);
    return invoices.map((invoice) => this.build(invoice));
  }

  build(invoice: InvoiceMapping): InvoiceReadiness {
    const hasAccessKey = invoice.accessKey?.length === 44;
    const hasXml = Boolean(invoice.xml);
    const hasXmlHash = Boolean(invoice.xmlHash);
    const terminalNotReady = ['CANCELLED', 'REJECTED'].includes(invoice.status);
    const statusReady = ['AUTHORIZED', 'ISSUED'].includes(invoice.status);
    const blockers = [
      ...(!hasAccessKey ? ['ACCESS_KEY_INVALID'] : []),
      ...(!invoice.invoiceNumber ? ['INVOICE_NUMBER_MISSING'] : []),
      ...(!invoice.invoiceSeries ? ['INVOICE_SERIES_MISSING'] : []),
      ...(!hasXml ? ['INVOICE_XML_MISSING'] : []),
      ...(!hasXmlHash ? ['INVOICE_XML_HASH_MISSING'] : []),
      ...(terminalNotReady ? [`INVOICE_${invoice.status}`] : []),
      ...(!terminalNotReady && !statusReady ? ['INVOICE_STATUS_NOT_AUTHORIZED'] : []),
    ];
    const warnings = [...(!invoice.orderMappingId ? ['ORDER_MAPPING_NOT_LINKED'] : [])];

    return {
      invoiceMappingId: invoice.id,
      blingInvoiceId: invoice.blingInvoiceId,
      orderMappingId: invoice.orderMappingId,
      hasOrderMapping: Boolean(invoice.orderMappingId),
      hasAccessKey,
      hasInvoiceNumber: Boolean(invoice.invoiceNumber),
      hasSeries: Boolean(invoice.invoiceSeries),
      hasXml,
      hasXmlHash,
      hasMagazordInvoiceId: Boolean(invoice.magazordInvoiceId),
      status: invoice.status,
      fiscalStatus: invoice.fiscalStatus,
      readyForMagazordInvoiceSync: blockers.length === 0,
      warnings,
      blockers,
      lastError: invoice.lastError,
    };
  }
}
