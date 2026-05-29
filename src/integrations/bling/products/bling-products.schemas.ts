import { z } from 'zod';

const idSchema = z.union([z.string(), z.number()]).transform((value) => String(value));
const optionalNumberSchema = z
  .union([z.string(), z.number()])
  .optional()
  .transform((value) => (value === undefined || value === '' ? undefined : Number(value)));

export const BlingPaginationSchema = z
  .object({
    pagina: z.coerce.number().optional(),
    limite: z.coerce.number().optional(),
    total: z.coerce.number().optional(),
  })
  .loose();

export const BlingProductRawSchema = z
  .object({
    id: idSchema,
    codigo: z.string().optional(),
    nome: z.string().optional(),
    descricao: z.string().optional(),
    descricaoCurta: z.string().optional(),
    preco: optionalNumberSchema,
    precoCusto: optionalNumberSchema,
    tipo: z.string().optional(),
    situacao: z.string().optional(),
    formato: z.string().optional(),
    unidade: z.string().optional(),
    pesoLiquido: optionalNumberSchema,
    pesoBruto: optionalNumberSchema,
    gtin: z.union([z.string(), z.number()]).optional(),
    gtinEmbalagem: z.union([z.string(), z.number()]).optional(),
    ncm: z.union([z.string(), z.number()]).optional(),
    cest: z.union([z.string(), z.number()]).optional(),
    marca: z.unknown().optional(),
    categoria: z.unknown().optional(),
    dimensoes: z.record(z.string(), z.unknown()).optional(),
    estoque: z.unknown().optional(),
    variacoes: z.unknown().optional(),
    imagens: z.unknown().optional(),
    estrutura: z.unknown().optional(),
  })
  .loose();

export const BlingCategoryRawSchema = z
  .object({
    id: idSchema,
    descricao: z.string().min(1),
    idCategoriaPai: idSchema.optional(),
  })
  .loose();

export const BlingBrandRawSchema = z
  .object({
    id: idSchema.optional(),
    nome: z.string().min(1),
  })
  .loose();

export const BlingProductListResponseSchema = z
  .object({
    data: z.array(BlingProductRawSchema).optional(),
    dados: z.array(BlingProductRawSchema).optional(),
    retorno: z
      .object({
        produtos: z.array(BlingProductRawSchema).optional(),
      })
      .loose()
      .optional(),
    paginacao: BlingPaginationSchema.optional(),
  })
  .loose();

export const BlingProductDetailResponseSchema = z
  .object({
    data: BlingProductRawSchema.optional(),
    dados: BlingProductRawSchema.optional(),
    produto: BlingProductRawSchema.optional(),
    retorno: z
      .object({
        produto: BlingProductRawSchema.optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

export const BlingCategoryListResponseSchema = z
  .object({
    data: z.array(BlingCategoryRawSchema).optional(),
    dados: z.array(BlingCategoryRawSchema).optional(),
  })
  .loose();

export type BlingProductRaw = z.infer<typeof BlingProductRawSchema>;
export type BlingCategoryRaw = z.infer<typeof BlingCategoryRawSchema>;
export type BlingBrandRaw = z.infer<typeof BlingBrandRawSchema>;
export type BlingPagination = z.infer<typeof BlingPaginationSchema>;

export function parseBlingProductListResponse(response: unknown): BlingProductRaw[] {
  const parsed = BlingProductListResponseSchema.parse(response);
  return parsed.data ?? parsed.dados ?? parsed.retorno?.produtos ?? [];
}

export function parseBlingProductDetailResponse(response: unknown): BlingProductRaw {
  const parsed = BlingProductDetailResponseSchema.parse(response);
  const product = parsed.data ?? parsed.dados ?? parsed.produto ?? parsed.retorno?.produto;
  if (!product) {
    throw new Error('Invalid Bling product detail response');
  }
  return product;
}

export function parseBlingCategoryListResponse(response: unknown): BlingCategoryRaw[] {
  const parsed = BlingCategoryListResponseSchema.parse(response);
  return parsed.data ?? parsed.dados ?? [];
}
