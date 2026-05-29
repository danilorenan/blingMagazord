import { ExternalHttpTransport, SleepFunction } from '../../../http/external-http-client.types';
import { MagazordInvoicePayload, MagazordInvoiceResponse } from './magazord-invoices.schemas';

export type { MagazordInvoicePayload, MagazordInvoiceResponse };

export interface MagazordInvoiceLookupResult {
  found: boolean;
  magazordInvoiceId?: string;
  accessKey?: string;
  rawPayload?: unknown;
}

export interface MagazordInvoiceClientOptions {
  transport?: ExternalHttpTransport;
  sleep?: SleepFunction;
}

export interface MagazordInvoiceUpsertResult {
  action: 'SENT' | 'SKIPPED';
  magazordInvoiceId?: string;
  response: MagazordInvoiceResponse | MagazordInvoiceLookupResult;
}
