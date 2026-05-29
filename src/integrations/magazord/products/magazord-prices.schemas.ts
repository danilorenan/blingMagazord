import { z } from 'zod';

const nonEmptyString = z.string().trim().min(1);
const nonNegativeNumber = z.coerce.number().min(0);

export const MagazordPricePayloadSchema = z
  .object({
    productId: nonEmptyString,
    variationId: nonEmptyString.optional(),
    sku: nonEmptyString,
    price: nonNegativeNumber,
    promotionalPrice: nonNegativeNumber.optional(),
    currency: z
      .string()
      .trim()
      .regex(/^[A-Z]{3}$/),
    active: z.boolean().optional(),
  })
  .strict();

export const MagazordPriceResponseSchema = z
  .object({
    productId: z.union([z.string(), z.number()]).transform(String).optional(),
    variationId: z.union([z.string(), z.number()]).transform(String).optional(),
    sku: z.union([z.string(), z.number()]).transform(String).optional(),
    codigo: z.union([z.string(), z.number()]).transform(String).optional(),
    price: z.coerce.number().optional(),
    preco: z.coerce.number().optional(),
    promotionalPrice: z.coerce.number().optional(),
    precoPromocional: z.coerce.number().optional(),
    status: z.string().optional(),
  })
  .loose()
  .transform((value) => ({
    productId: value.productId,
    variationId: value.variationId,
    sku: value.sku ?? value.codigo,
    price: value.price ?? value.preco,
    promotionalPrice: value.promotionalPrice ?? value.precoPromocional,
    status: value.status,
    rawPayload: value,
  }));

export const ProductPriceDryRunRequestSchema = z.preprocess(
  (value) => value ?? {},
  z.object({ force: z.boolean().optional().default(false) }),
);

export const ProductPriceSyncRequestSchema = z.preprocess(
  (value) => value ?? {},
  z.object({ force: z.boolean().optional().default(false) }),
);

export const ProductPriceSyncResultSchema = z.object({
  sku: nonEmptyString,
  isVariation: z.boolean(),
  action: z.enum(['UPDATED', 'SKIPPED', 'DRY_RUN']),
  ready: z.boolean(),
});
