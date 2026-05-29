import { z } from 'zod';
import { BlingInvoiceRawSchema, BlingInvoiceXmlResponseSchema } from './bling-invoices.schemas';
import { ExternalHttpTransport, SleepFunction } from '../../../http/external-http-client.types';

export type BlingInvoiceRaw = z.infer<typeof BlingInvoiceRawSchema>;
export type BlingInvoiceXmlResponse = z.infer<typeof BlingInvoiceXmlResponseSchema>;

export interface BlingInvoiceListParams {
  page?: number;
  limit?: number;
  status?: string;
  issuedAfter?: string;
  updatedAfter?: string;
  [key: string]: string | number | undefined;
}

export interface BlingInvoiceClientOptions {
  transport?: ExternalHttpTransport;
  sleep?: SleepFunction;
}
