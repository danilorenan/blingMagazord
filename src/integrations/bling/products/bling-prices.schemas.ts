import { z } from 'zod';

const numberLike = z.union([z.number(), z.string()]).optional();
const idSchema = z.union([z.string(), z.number()]).transform(String).optional();

export const BlingProductPriceRawSchema = z
  .object({
    id: idSchema,
    codigo: z.union([z.string(), z.number()]).transform(String).optional(),
    sku: z.union([z.string(), z.number()]).transform(String).optional(),
    preco: numberLike,
    precoCusto: numberLike,
    precoPromocional: numberLike,
    valor: numberLike,
    valorVenda: numberLike,
    valorPromocional: numberLike,
    moeda: z.string().optional(),
    situacao: z.union([z.string(), z.number(), z.boolean()]).optional(),
    variacoes: z.unknown().optional(),
  })
  .loose();

export const BlingVariationPriceRawSchema = BlingProductPriceRawSchema;
export const BlingPriceFromProductSchema = z.unknown().transform((value) => ({
  product: BlingProductPriceRawSchema.parse(value),
  variations: extractRawPriceVariations(value),
}));

export type BlingProductPriceRaw = z.infer<typeof BlingProductPriceRawSchema>;
export type BlingVariationPriceRaw = z.infer<typeof BlingVariationPriceRawSchema>;

export function extractRawPriceVariations(value: unknown): unknown[] {
  if (!isRecord(value)) return [];
  for (const key of ['variacoes', 'variacao', 'estrutura', 'grade']) {
    const candidate = value[key];
    if (Array.isArray(candidate)) return candidate;
    if (isRecord(candidate)) {
      for (const nestedKey of ['variacoes', 'itens', 'children']) {
        if (Array.isArray(candidate[nestedKey])) return candidate[nestedKey];
      }
    }
  }
  return [];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
