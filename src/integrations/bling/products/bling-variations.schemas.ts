import { z } from 'zod';

const idSchema = z.union([z.string(), z.number()]).transform(String).optional();
const numberLike = z.union([z.string(), z.number()]).optional();

export const BlingVariationAttributesSchema = z
  .union([z.record(z.string(), z.unknown()), z.array(z.unknown()), z.string()])
  .optional();

export const BlingProductVariationRawSchema = z
  .object({
    id: idSchema,
    codigo: z.union([z.string(), z.number()]).transform(String).optional(),
    sku: z.union([z.string(), z.number()]).transform(String).optional(),
    nome: z.string().optional(),
    descricao: z.string().optional(),
    preco: numberLike,
    precoCusto: numberLike,
    situacao: z.union([z.string(), z.number(), z.boolean()]).optional(),
    gtin: z.union([z.string(), z.number()]).transform(String).optional(),
    ncm: z.union([z.string(), z.number()]).transform(String).optional(),
    cest: z.union([z.string(), z.number()]).transform(String).optional(),
    pesoLiquido: numberLike,
    pesoBruto: numberLike,
    dimensoes: z.record(z.string(), z.unknown()).optional(),
    estoque: z.record(z.string(), z.unknown()).or(numberLike).optional(),
    variacao: BlingVariationAttributesSchema,
    atributos: BlingVariationAttributesSchema,
    grade: BlingVariationAttributesSchema,
    estrutura: z.unknown().optional(),
    produtoPai: z.unknown().optional(),
  })
  .loose();

export const BlingProductVariationsFromProductSchema = z
  .unknown()
  .transform((value) =>
    extractRawVariations(value).map((variation) => BlingProductVariationRawSchema.parse(variation)),
  );

export type BlingProductVariationRaw = z.infer<typeof BlingProductVariationRawSchema>;

export function extractRawVariations(value: unknown): unknown[] {
  if (!isRecord(value)) {
    return [];
  }

  for (const key of ['variacoes', 'variations']) {
    const candidate = value[key];
    if (Array.isArray(candidate)) {
      return candidate;
    }
  }

  for (const key of ['estrutura', 'grade', 'variacao']) {
    const candidate = value[key];
    if (Array.isArray(candidate)) {
      return candidate;
    }
    if (isRecord(candidate)) {
      for (const nestedKey of ['variacoes', 'itens', 'items']) {
        const nested = candidate[nestedKey];
        if (Array.isArray(nested)) {
          return nested;
        }
      }
    }
  }

  return [];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
