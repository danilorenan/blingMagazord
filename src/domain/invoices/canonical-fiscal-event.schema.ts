import { z } from 'zod';
import { ExternalSourceSchema, RawPayloadSchema } from '../products/canonical-product.schema';

export const CanonicalFiscalEventTypeSchema = z.enum([
  'INVOICE_CANCELED',
  'INVOICE_REJECTED',
  'INVOICE_DENIED',
  'UNKNOWN',
]);

export const CanonicalFiscalEventStatusSchema = CanonicalFiscalEventTypeSchema;

export const CanonicalFiscalEventSchema = z.object({
  accountId: z.string().min(1),
  externalSource: ExternalSourceSchema,
  externalEventId: z.string().min(1).nullable().optional(),
  blingInvoiceId: z.string().min(1).nullable().optional(),
  blingOrderId: z.string().min(1).nullable().optional(),
  magazordOrderId: z.string().min(1).nullable().optional(),
  accessKey: z.string().nullable().optional(),
  invoiceNumber: z.string().nullable().optional(),
  series: z.string().nullable().optional(),
  eventType: CanonicalFiscalEventTypeSchema,
  fiscalStatus: z.string().min(1),
  reason: z.string().nullable().optional(),
  eventDate: z.date().nullable().optional(),
  rawPayload: RawPayloadSchema,
});

export type CanonicalFiscalEvent = z.infer<typeof CanonicalFiscalEventSchema>;
export type CanonicalFiscalEventType = z.infer<typeof CanonicalFiscalEventTypeSchema>;
