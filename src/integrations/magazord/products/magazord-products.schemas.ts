import { z } from 'zod';

const nonEmptyString = z.string().trim().min(1);
const optionalNonNegativeNumber = z.coerce.number().min(0).optional();

export const MagazordSimpleProductPayloadSchema = z
  .object({
    codigo: nonEmptyString,
    nome: nonEmptyString,
    descricao: z.string().optional(),
    descricaoCurta: z.string().optional(),
    categoriaId: nonEmptyString,
    marcaId: nonEmptyString.optional(),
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
    unidade: z.string().optional(),
    ativo: z.boolean().optional(),
    preco: optionalNonNegativeNumber,
    estoque: optionalNonNegativeNumber,
    atributos: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export const MagazordProductResponseSchema = z
  .object({
    id: z.union([z.string(), z.number()]).transform(String),
    codigo: z.union([z.string(), z.number()]).transform(String).optional(),
    sku: z.union([z.string(), z.number()]).transform(String).optional(),
    nome: z.string().optional(),
    name: z.string().optional(),
    status: z.string().optional(),
  })
  .loose()
  .transform((value) => ({
    id: value.id,
    codigo: value.codigo ?? value.sku,
    nome: value.nome ?? value.name,
    status: value.status,
    rawPayload: value,
  }));

export const MagazordProductLookupResponseSchema = z.unknown().transform((value) => {
  const product = extractProduct(value);
  if (!product) {
    return { found: false };
  }

  const parsed = MagazordProductResponseSchema.parse(product);
  return {
    found: true,
    magazordProductId: parsed.id,
    sku: parsed.codigo,
    rawPayload: parsed.rawPayload,
  };
});

export const ProductSimpleDryRunRequestSchema = z.preprocess(
  (value) => value ?? {},
  z.object({
    allowMissingBrand: z.boolean().optional().default(true),
  }),
);

export const ProductSimpleSyncRequestSchema = z.preprocess(
  (value) => value ?? {},
  z.object({
    force: z.boolean().optional().default(false),
    allowMissingBrand: z.boolean().optional().default(true),
  }),
);

export const ProductSimpleSyncResultSchema = z.object({
  sku: nonEmptyString,
  productMappingId: nonEmptyString,
  blingProductId: nonEmptyString.optional(),
  magazordProductId: nonEmptyString.optional(),
  action: z.enum(['CREATED', 'UPDATED', 'SKIPPED', 'DRY_RUN']),
  status: z.string(),
  ready: z.boolean(),
  warnings: z.array(z.string()),
  errors: z.array(z.string()),
  payloadPreview: MagazordSimpleProductPayloadSchema.optional(),
  durationMs: z.number().min(0),
});

export type MagazordSimpleProductPayloadInput = z.infer<typeof MagazordSimpleProductPayloadSchema>;

function extractProduct(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value[0];
  }

  if (!isRecord(value)) {
    return undefined;
  }

  if ('id' in value) {
    return value;
  }

  for (const key of ['data', 'dados', 'produto', 'product']) {
    const candidate = value[key];
    if (Array.isArray(candidate)) {
      return candidate[0];
    }
    if (isRecord(candidate)) {
      return candidate;
    }
  }

  if (isRecord(value.retorno)) {
    return extractProduct(value.retorno);
  }

  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
