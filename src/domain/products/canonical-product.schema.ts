import { z } from 'zod';

export const ExternalSourceSchema = z.enum(['BLING', 'MAGAZORD', 'MIDDLEWARE']);
export const ProductTypeSchema = z.enum([
  'SIMPLE',
  'VARIATION_PARENT',
  'VARIATION_CHILD',
  'KIT',
  'UNKNOWN',
]);

export const NonNegativeNumberSchema = z.number().nonnegative();
export const RawPayloadSchema = z.record(z.string(), z.unknown()).optional();

export const DimensionsSchema = z
  .object({
    width: NonNegativeNumberSchema.optional(),
    height: NonNegativeNumberSchema.optional(),
    length: NonNegativeNumberSchema.optional(),
  })
  .optional();

export const CanonicalProductVariationSchema = z.object({
  accountId: z.string().min(1).optional(),
  externalSource: ExternalSourceSchema.optional(),
  externalId: z.string().min(1),
  parentExternalId: z.string().min(1).optional(),
  parentSku: z.string().min(1),
  sku: z.string().min(1),
  name: z.string().min(1),
  attributes: z.record(z.string(), z.string()).optional(),
  price: NonNegativeNumberSchema.optional(),
  promotionalPrice: NonNegativeNumberSchema.optional(),
  costPrice: NonNegativeNumberSchema.optional(),
  stock: NonNegativeNumberSchema.optional(),
  ean: z.string().optional(),
  ncm: z.string().optional(),
  cest: z.string().optional(),
  weight: NonNegativeNumberSchema.optional(),
  dimensions: DimensionsSchema,
  active: z.boolean(),
  rawPayload: RawPayloadSchema,
});

export const CanonicalProductImageSchema = z.object({
  accountId: z.string().min(1),
  externalSource: ExternalSourceSchema,
  externalId: z.string().min(1).optional(),
  parentProductExternalId: z.string().min(1).optional(),
  parentSku: z.string().min(1),
  variationExternalId: z.string().min(1).optional(),
  variationSku: z.string().min(1).optional(),
  url: z.url(),
  normalizedUrl: z.url(),
  position: z.number().int().min(0),
  isPrimary: z.boolean(),
  altText: z.string().optional(),
  mimeType: z.string().optional(),
  fileExtension: z.string().optional(),
  width: z.number().int().nonnegative().optional(),
  height: z.number().int().nonnegative().optional(),
  sizeBytes: z.number().int().nonnegative().optional(),
  rawPayload: RawPayloadSchema,
});

export const CanonicalProductImagesSchema = z.array(CanonicalProductImageSchema);

export const CanonicalProductPriceSchema = z
  .object({
    accountId: z.string().min(1),
    externalSource: ExternalSourceSchema,
    sku: z.string().min(1),
    productExternalId: z.string().min(1).optional(),
    variationSku: z.string().min(1).optional(),
    variationExternalId: z.string().min(1).optional(),
    price: NonNegativeNumberSchema,
    promotionalPrice: NonNegativeNumberSchema.optional(),
    costPrice: NonNegativeNumberSchema.optional(),
    currency: z
      .string()
      .trim()
      .regex(/^[A-Z]{3}$/)
      .default('BRL'),
    validFrom: z.coerce.date().optional(),
    validTo: z.coerce.date().optional(),
    active: z.boolean().default(true),
    rawPayload: RawPayloadSchema,
  })
  .superRefine((value, context) => {
    if (value.validFrom && value.validTo && value.validFrom > value.validTo) {
      context.addIssue({
        code: 'custom',
        path: ['validTo'],
        message: 'validTo must be after validFrom',
      });
    }
  });

export const CanonicalProductPriceListSchema = z.array(CanonicalProductPriceSchema);

export const CanonicalProductStockSchema = z
  .object({
    accountId: z.string().min(1),
    externalSource: ExternalSourceSchema,
    sku: z.string().min(1),
    productExternalId: z.string().min(1).optional(),
    variationSku: z.string().min(1).optional(),
    variationExternalId: z.string().min(1).optional(),
    quantity: NonNegativeNumberSchema,
    reservedQuantity: NonNegativeNumberSchema.optional(),
    availableQuantity: NonNegativeNumberSchema.optional(),
    warehouseId: z.string().min(1).optional(),
    warehouseName: z.string().min(1).optional(),
    managesStock: z.boolean().optional(),
    active: z.boolean().default(true),
    rawPayload: RawPayloadSchema,
  })
  .superRefine((value, context) => {
    if (
      value.availableQuantity !== undefined &&
      value.reservedQuantity !== undefined &&
      value.availableQuantity > value.quantity
    ) {
      context.addIssue({
        code: 'custom',
        path: ['availableQuantity'],
        message: 'availableQuantity must not exceed quantity when reservedQuantity is informed',
      });
    }
  });

export const CanonicalProductStockListSchema = z.array(CanonicalProductStockSchema);

export const CanonicalProductSchema = z.object({
  accountId: z.string().min(1),
  externalSource: ExternalSourceSchema,
  externalId: z.string().min(1),
  sku: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  shortDescription: z.string().optional(),
  type: ProductTypeSchema,
  active: z.boolean(),
  brand: z.string().optional(),
  category: z.string().optional(),
  price: NonNegativeNumberSchema.optional(),
  promotionalPrice: NonNegativeNumberSchema.optional(),
  costPrice: NonNegativeNumberSchema.optional(),
  stock: NonNegativeNumberSchema.optional(),
  ean: z.string().optional(),
  ncm: z.string().optional(),
  cest: z.string().optional(),
  weight: NonNegativeNumberSchema.optional(),
  dimensions: DimensionsSchema,
  unit: z.string().optional(),
  images: z.array(z.url()).default([]),
  variations: z.array(CanonicalProductVariationSchema).default([]),
  rawPayload: RawPayloadSchema,
});

export type ExternalSource = z.infer<typeof ExternalSourceSchema>;
export type CanonicalProduct = z.infer<typeof CanonicalProductSchema>;
export type CanonicalProductVariation = z.infer<typeof CanonicalProductVariationSchema>;
export type CanonicalProductImage = z.infer<typeof CanonicalProductImageSchema>;
export type CanonicalProductPrice = z.infer<typeof CanonicalProductPriceSchema>;
export type CanonicalProductStock = z.infer<typeof CanonicalProductStockSchema>;
