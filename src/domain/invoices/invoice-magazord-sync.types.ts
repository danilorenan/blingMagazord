import { MagazordInvoicePayloadPreview } from '../../mappers/magazord/canonical-invoice-to-magazord-invoice.mapper';

export interface InvoiceMagazordSyncOptions {
  force?: boolean;
}

export type InvoiceMagazordSyncAction = 'SENT' | 'SKIPPED' | 'UPDATED' | 'DRY_RUN';

export interface InvoiceMagazordSyncResult {
  invoiceMappingId: string;
  blingInvoiceId?: string | null;
  magazordInvoiceId?: string | null;
  accessKey?: string | null;
  invoiceNumber?: string | null;
  series?: string | null;
  action: InvoiceMagazordSyncAction;
  status: string;
  ready: boolean;
  warnings: string[];
  blockers: string[];
  payloadPreview?: MagazordInvoicePayloadPreview;
  durationMs: number;
}
