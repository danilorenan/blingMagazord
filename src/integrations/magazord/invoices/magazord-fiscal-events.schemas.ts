import { z } from 'zod';

const nonEmptyString = z.string().trim().min(1);
const accessKey = z.string().regex(/^\d{44}$/);

export const MagazordFiscalEventTypeSchema = z.enum([
  'INVOICE_CANCELED',
  'INVOICE_REJECTED',
  'INVOICE_DENIED',
]);

export const MagazordFiscalEventPayloadSchema = z
  .object({
    invoiceId: z.string().trim().optional(),
    magazordInvoiceId: z.string().trim().optional(),
    accessKey,
    chaveAcesso: accessKey.optional(),
    eventType: MagazordFiscalEventTypeSchema,
    fiscalStatus: nonEmptyString,
    reason: z.string().trim().optional(),
    motivo: z.string().trim().optional(),
    eventDate: z.string().trim().optional(),
    cancellationEventId: nonEmptyString,
    blingInvoiceId: z.string().trim().optional(),
  })
  .loose()
  .refine((value) => !JSON.stringify(value).includes('<nfeProc'), {
    message: 'Fiscal event payload must not include full XML',
  });

export const MagazordFiscalEventResponseSchema = z
  .object({
    id: z.union([z.string(), z.number()]).transform(String).optional(),
    accessKey: z.union([z.string(), z.number()]).transform(String).optional(),
    chaveAcesso: z.union([z.string(), z.number()]).transform(String).optional(),
    eventType: z.union([z.string(), z.number()]).transform(String).optional(),
    status: z.union([z.string(), z.number()]).transform(String).optional(),
  })
  .loose()
  .transform((value) => ({
    id: value.id,
    accessKey: value.accessKey ?? value.chaveAcesso,
    eventType: value.eventType,
    status: value.status,
    rawPayload: value,
  }));

export const MagazordFiscalEventLookupResponseSchema = z.unknown().transform((value) => {
  const event = extractOne(value);
  if (!event) return { found: false };
  const parsed = MagazordFiscalEventResponseSchema.parse(event);
  return {
    found: true,
    eventId: parsed.id,
    accessKey: parsed.accessKey,
    rawPayload: parsed.rawPayload,
  };
});

export const FiscalEventMagazordDryRunRequestSchema = z.preprocess(
  (value) => value ?? {},
  z.object({ force: z.boolean().optional().default(false) }),
);

export const FiscalEventMagazordSyncRequestSchema = z.preprocess(
  (value) => value ?? {},
  z.object({ force: z.boolean().optional().default(false) }),
);

export const FiscalEventMagazordSyncResultSchema = z.object({
  cancellationEventId: nonEmptyString,
  invoiceMappingId: z.string().nullable().optional(),
  blingInvoiceId: z.string().nullable().optional(),
  magazordInvoiceId: z.string().nullable().optional(),
  accessKey: z.string().nullable().optional(),
  eventType: nonEmptyString,
  action: z.enum(['SENT', 'SKIPPED', 'DRY_RUN']),
  status: nonEmptyString,
  ready: z.boolean(),
  warnings: z.array(z.string()),
  blockers: z.array(z.string()),
  payloadPreview: z.unknown().optional(),
  durationMs: z.number().nonnegative(),
});

function extractOne(value: unknown): unknown {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (record.id || record.accessKey || record.chaveAcesso) return record;
  const candidate = record.data ?? record.dados ?? record.evento ?? record.event ?? record.retorno;
  if (Array.isArray(candidate)) return candidate[0] ?? null;
  return candidate ?? null;
}

export type MagazordFiscalEventPayload = z.infer<typeof MagazordFiscalEventPayloadSchema>;
export type MagazordFiscalEventResponse = z.infer<typeof MagazordFiscalEventResponseSchema>;
