import { z } from 'zod';

const nonEmptyString = z.string().trim().min(1);
const optionalNonNegativeNumber = z.coerce.number().min(0).optional();

export const MagazordProductVariationPayloadSchema = z
  .object({
    parentProductId: nonEmptyString,
    codigo: nonEmptyString,
    nome: nonEmptyString,
    opcoes: z.array(
      z.object({ id: z.string().optional(), nome: nonEmptyString, valor: nonEmptyString }),
    ),
    preco: optionalNonNegativeNumber,
    estoque: optionalNonNegativeNumber,
    gtin: z.string().optional(),
    ncm: z
      .string()
      .regex(/^\d{8}$/)
      .optional(),
    cest: z.string().optional(),
    peso: optionalNonNegativeNumber,
    dimensoes: z
      .object({
        largura: optionalNonNegativeNumber,
        altura: optionalNonNegativeNumber,
        profundidade: optionalNonNegativeNumber,
      })
      .optional(),
    ativo: z.boolean().optional(),
  })
  .strict();

export const MagazordProductVariationResponseSchema = z
  .object({
    id: z.union([z.string(), z.number()]).transform(String),
    codigo: z.union([z.string(), z.number()]).transform(String).optional(),
    sku: z.union([z.string(), z.number()]).transform(String).optional(),
    parentProductId: z.union([z.string(), z.number()]).transform(String).optional(),
    status: z.string().optional(),
  })
  .loose()
  .transform((value) => ({
    id: value.id,
    codigo: value.codigo ?? value.sku,
    parentProductId: value.parentProductId,
    status: value.status,
    rawPayload: value,
  }));

export const MagazordVariationLookupResponseSchema = z.unknown().transform((value) => {
  const variation = extractVariation(value);
  if (!variation) return { found: false };
  const parsed = MagazordProductVariationResponseSchema.parse(variation);
  return {
    found: true,
    magazordVariationId: parsed.id,
    sku: parsed.codigo,
    rawPayload: parsed.rawPayload,
  };
});

export const ProductVariationDryRunRequestSchema = z.preprocess(
  (value) => value ?? {},
  z.object({ allowMissingAttributes: z.boolean().optional().default(true) }),
);

export const ProductVariationSyncRequestSchema = z.preprocess(
  (value) => value ?? {},
  z.object({
    force: z.boolean().optional().default(false),
    allowMissingAttributes: z.boolean().optional().default(true),
  }),
);

function extractVariation(value: unknown): unknown {
  if (Array.isArray(value)) return value[0];
  if (!isRecord(value)) return undefined;
  if ('id' in value) return value;
  for (const key of ['data', 'dados', 'variacao', 'variation']) {
    const candidate = value[key];
    if (Array.isArray(candidate)) return candidate[0];
    if (isRecord(candidate)) return candidate;
  }
  if (isRecord(value.retorno)) return extractVariation(value.retorno);
  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
