import { z } from 'zod';
import { ExternalSourceSchema, RawPayloadSchema } from '../products/canonical-product.schema';

export const CanonicalInvoiceStatusSchema = z.enum([
  'WAITING',
  'ISSUED',
  'AUTHORIZED',
  'CANCELED',
  'CANCELLED',
  'REJECTED',
  'DENIED',
  'PROCESSING',
  'UNKNOWN',
  'SENT_TO_MAGAZORD',
  'ERROR',
  'SKIPPED',
]);

export const CanonicalInvoiceSchema = z.object({
  accountId: z.string().min(1),
  externalSource: ExternalSourceSchema,
  externalId: z.string().min(1),
  orderExternalId: z.string().min(1).optional(),
  blingOrderId: z.string().min(1).optional(),
  magazordOrderId: z.string().min(1).optional(),
  invoiceNumber: z.string().optional(),
  series: z.string().optional(),
  invoiceSeries: z.string().optional(),
  accessKey: z.string().nullable().optional(),
  status: CanonicalInvoiceStatusSchema,
  fiscalStatus: CanonicalInvoiceStatusSchema,
  issueDate: z.date().nullable().optional(),
  issuedAt: z.date().optional(),
  authorizedAt: z.date().nullable().optional(),
  canceledAt: z.date().nullable().optional(),
  xml: z.string().nullable().optional(),
  xmlHash: z.string().nullable().optional(),
  totalAmount: z.number().min(0).nullable().optional(),
  customerDocument: z.string().nullable().optional(),
  rawPayload: RawPayloadSchema,
});

export const CanonicalInvoiceXmlSchema = z.object({
  xml: z.string().nullable(),
  xmlHash: z.string().nullable(),
});

export type CanonicalInvoice = z.infer<typeof CanonicalInvoiceSchema>;
export type CanonicalInvoiceStatus = z.infer<typeof CanonicalInvoiceStatusSchema>;
