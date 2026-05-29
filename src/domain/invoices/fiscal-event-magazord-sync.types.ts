import { MagazordFiscalEventPayload } from '../../integrations/magazord/invoices/magazord-fiscal-events.types';

export interface FiscalEventMagazordSyncOptions {
  force?: boolean;
}

export type FiscalEventMagazordSyncAction = 'SENT' | 'SKIPPED' | 'DRY_RUN';

export type FiscalEventPayloadPreview = MagazordFiscalEventPayload;

export interface FiscalEventMagazordSyncResult {
  cancellationEventId: string;
  invoiceMappingId: string | null;
  blingInvoiceId: string | null;
  magazordInvoiceId: string | null;
  accessKey: string | null;
  eventType: string;
  action: FiscalEventMagazordSyncAction;
  status: string;
  ready: boolean;
  warnings: string[];
  blockers: string[];
  payloadPreview?: FiscalEventPayloadPreview;
  durationMs: number;
}
