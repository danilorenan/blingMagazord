import { Injectable } from '@nestjs/common';
import { SyncLogService } from '../sync/sync-log.service';
import { OrderMappingService } from '../orders/order-mapping.service';
import { BlingInvoiceToCanonicalMapper } from '../../mappers/bling/bling-invoice-to-canonical.mapper';
import { InvoiceMappingRepository } from './invoice-mapping.repository';
import { InvoiceReadinessService } from './invoice-readiness.service';

export interface InvoicePreparationResult {
  invoiceMappingId: string;
  blingInvoiceId: string | null;
  orderMappingId?: string | null;
  accessKey?: string | null;
  invoiceNumber?: string | null;
  series?: string | null;
  status: string;
  readyForMagazordInvoiceSync: boolean;
  warnings: string[];
  blockers: string[];
  sourceHash?: string | null;
  xmlHash?: string | null;
}

@Injectable()
export class InvoicePreparationService {
  private readonly mapper = new BlingInvoiceToCanonicalMapper();

  constructor(
    private readonly invoices: InvoiceMappingRepository,
    private readonly orders: OrderMappingService,
    private readonly readiness: InvoiceReadinessService,
    private readonly syncLog: SyncLogService,
  ) {}

  async prepareBlingInvoice(
    accountId: string,
    rawBlingInvoice: unknown,
  ): Promise<InvoicePreparationResult> {
    await this.syncLog.logInfo({
      accountId,
      entity: 'invoice',
      action: 'bling_invoice_prepare_started',
      direction: 'BLING_TO_MAGAZORD',
      message: 'Preparing Bling invoice locally',
    });

    try {
      const mapped = this.mapper.mapInvoice(accountId, rawBlingInvoice);
      const orderMappingId = await this.resolveOrderMappingId(accountId, mapped.invoice);
      const invoice = await this.invoices.upsertFromCanonicalInvoice(
        accountId,
        mapped.invoice,
        orderMappingId,
      );
      const readiness = this.readiness.build(invoice);

      await this.syncLog.logSuccess({
        accountId,
        entity: 'invoice',
        entityId: invoice.blingInvoiceId ?? invoice.id,
        action: 'bling_invoice_prepare_succeeded',
        direction: 'BLING_TO_MAGAZORD',
        message: 'Bling invoice prepared locally',
        responsePayload: {
          invoiceMappingId: invoice.id,
          ready: readiness.readyForMagazordInvoiceSync,
          blockers: readiness.blockers,
          xmlHash: invoice.xmlHash,
        },
      });

      return {
        invoiceMappingId: invoice.id,
        blingInvoiceId: invoice.blingInvoiceId,
        orderMappingId: invoice.orderMappingId,
        accessKey: invoice.accessKey,
        invoiceNumber: invoice.invoiceNumber,
        series: invoice.invoiceSeries,
        status: invoice.status,
        readyForMagazordInvoiceSync: readiness.readyForMagazordInvoiceSync,
        warnings: [...mapped.warnings, ...readiness.warnings],
        blockers: readiness.blockers,
        sourceHash: invoice.sourceHash,
        xmlHash: invoice.xmlHash,
      };
    } catch (error) {
      await this.syncLog.logError({
        accountId,
        entity: 'invoice',
        action: 'bling_invoice_prepare_failed',
        direction: 'BLING_TO_MAGAZORD',
        message: 'Bling invoice preparation failed',
        errorCode: error instanceof Error ? error.name : 'UNKNOWN_ERROR',
        responsePayload: { error: error instanceof Error ? error.message : 'Unknown error' },
      });
      throw error;
    }
  }

  prepareBlingInvoices(
    accountId: string,
    rawInvoices: unknown[],
  ): Promise<InvoicePreparationResult[]> {
    return Promise.all(rawInvoices.map((invoice) => this.prepareBlingInvoice(accountId, invoice)));
  }

  private async resolveOrderMappingId(
    accountId: string,
    invoice: { blingOrderId?: string; magazordOrderId?: string; orderExternalId?: string },
  ): Promise<string | null> {
    if (invoice.blingOrderId) {
      const byBling = await this.orders.findByBlingOrderId(accountId, invoice.blingOrderId);
      if (byBling) return byBling.id;
    }
    if (invoice.magazordOrderId ?? invoice.orderExternalId) {
      const byMagazord = await this.orders.findByMagazordOrderId(
        accountId,
        invoice.magazordOrderId ?? invoice.orderExternalId ?? '',
      );
      if (byMagazord) return byMagazord.id;
    }
    return null;
  }
}
