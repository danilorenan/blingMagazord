import { z } from 'zod';

const nonEmptyString = z.string().trim().min(1);
const accessKey = z.string().regex(/^\d{44}$/);
const nonNegativeNumber = z.coerce.number().min(0);

export const MagazordInvoicePayloadSchema = z
  .object({
    orderId: z.string().trim().optional(),
    magazordOrderId: z.string().trim().optional(),
    accessKey,
    chaveAcesso: accessKey.optional(),
    invoiceNumber: nonEmptyString,
    numero: nonEmptyString.optional(),
    series: nonEmptyString,
    serie: nonEmptyString.optional(),
    issueDate: z.string().trim().optional(),
    authorizedAt: z.string().trim().optional(),
    totalAmount: nonNegativeNumber.optional(),
    xml: nonEmptyString,
    xmlHash: nonEmptyString,
    fiscalStatus: z.enum(['ISSUED', 'AUTHORIZED']),
    blingInvoiceId: nonEmptyString,
    blingOrderId: z.string().trim().optional(),
    invoiceMappingId: nonEmptyString,
  })
  .loose();

export const MagazordInvoiceResponseSchema = z
  .object({
    id: z.union([z.string(), z.number()]).transform(String),
    accessKey: z.union([z.string(), z.number()]).transform(String).optional(),
    chaveAcesso: z.union([z.string(), z.number()]).transform(String).optional(),
    invoiceNumber: z.union([z.string(), z.number()]).transform(String).optional(),
    numero: z.union([z.string(), z.number()]).transform(String).optional(),
    series: z.union([z.string(), z.number()]).transform(String).optional(),
    serie: z.union([z.string(), z.number()]).transform(String).optional(),
    status: z.union([z.string(), z.number()]).transform(String).optional(),
  })
  .loose()
  .transform((value) => ({
    id: value.id,
    accessKey: value.accessKey ?? value.chaveAcesso,
    invoiceNumber: value.invoiceNumber ?? value.numero,
    series: value.series ?? value.serie,
    status: value.status,
    rawPayload: value,
  }));

export const MagazordInvoiceLookupResponseSchema = z.unknown().transform((value) => {
  const invoice = extractOne(value);
  if (!invoice) return { found: false };
  const parsed = MagazordInvoiceResponseSchema.parse(invoice);
  return {
    found: true,
    magazordInvoiceId: parsed.id,
    accessKey: parsed.accessKey,
    rawPayload: parsed.rawPayload,
  };
});

export const InvoiceMagazordDryRunRequestSchema = z.preprocess(
  (value) => value ?? {},
  z.object({ force: z.boolean().optional().default(false) }),
);

export const InvoiceMagazordSyncRequestSchema = z.preprocess(
  (value) => value ?? {},
  z.object({ force: z.boolean().optional().default(false) }),
);

export const InvoiceMagazordSyncResultSchema = z.object({
  invoiceMappingId: nonEmptyString,
  blingInvoiceId: nonEmptyString.nullable().optional(),
  magazordInvoiceId: z.string().nullable().optional(),
  accessKey: z.string().nullable().optional(),
  invoiceNumber: z.string().nullable().optional(),
  series: z.string().nullable().optional(),
  action: z.enum(['SENT', 'SKIPPED', 'UPDATED', 'DRY_RUN']),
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
  const candidate =
    record.data ??
    record.dados ??
    record.notaFiscal ??
    record.nota ??
    record.invoice ??
    record.retorno ??
    null;
  if (Array.isArray(candidate)) return candidate[0] ?? null;
  if (candidate && typeof candidate === 'object') {
    const nested = candidate as Record<string, unknown>;
    if (Array.isArray(nested.data)) return nested.data[0] ?? null;
    if (Array.isArray(nested.dados)) return nested.dados[0] ?? null;
  }
  return candidate;
}

export type MagazordInvoicePayload = z.infer<typeof MagazordInvoicePayloadSchema>;
export type MagazordInvoiceResponse = z.infer<typeof MagazordInvoiceResponseSchema>;
