import { z } from 'zod';

const BlingStockValueSchema = z.union([z.string(), z.number()]).optional();

export const BlingProductStockRawSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    codigo: z.string().optional(),
    estoque: BlingStockValueSchema,
    saldo: BlingStockValueSchema,
    quantidade: BlingStockValueSchema,
    quantidadeDisponivel: BlingStockValueSchema,
    estoqueAtual: BlingStockValueSchema,
    estoqueMinimo: BlingStockValueSchema,
    depositos: z.unknown().optional(),
    deposito: z.unknown().optional(),
    variacoes: z.unknown().optional(),
    rawPayload: z.unknown().optional(),
  })
  .loose();

export const BlingVariationStockRawSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    codigo: z.string().optional(),
    estoque: BlingStockValueSchema,
    saldo: BlingStockValueSchema,
    quantidade: BlingStockValueSchema,
    quantidadeDisponivel: BlingStockValueSchema,
    estoqueAtual: BlingStockValueSchema,
    depositos: z.unknown().optional(),
    deposito: z.unknown().optional(),
    rawPayload: z.unknown().optional(),
  })
  .loose();

export const BlingStockFromProductSchema = BlingProductStockRawSchema.extend({
  variacoes: z.unknown().optional(),
});

export type BlingProductStockRaw = z.infer<typeof BlingProductStockRawSchema>;
export type BlingVariationStockRaw = z.infer<typeof BlingVariationStockRawSchema>;

export function extractRawStockVariations(raw: unknown): unknown[] {
  const product = BlingStockFromProductSchema.parse(raw);
  const candidates = [product.variacoes, product.estrutura, product.grade]
    .flatMap((value) => normalizeArray(value))
    .filter(Boolean);
  return candidates;
}

function normalizeArray(value: unknown): unknown[] {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of ['variacoes', 'itens', 'items', 'data', 'dados']) {
      if (Array.isArray(record[key])) return record[key];
    }
  }
  return [];
}
