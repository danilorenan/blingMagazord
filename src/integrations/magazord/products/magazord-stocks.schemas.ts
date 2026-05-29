import { z } from 'zod';

const NonNegativeNumber = z.coerce.number().nonnegative();

export const MagazordStockPayloadSchema = z
  .object({
    productId: z.string().min(1),
    variationId: z.string().min(1).optional(),
    sku: z.string().min(1),
    quantity: NonNegativeNumber,
    availableQuantity: NonNegativeNumber.optional(),
    warehouseId: z.string().min(1).optional(),
    active: z.boolean().optional(),
  })
  .strict();

export const MagazordStockResponseSchema = z
  .object({
    productId: z.string().min(1),
    variationId: z.string().min(1).optional(),
    sku: z.string().min(1),
    quantity: NonNegativeNumber,
    availableQuantity: NonNegativeNumber.optional(),
    warehouseId: z.string().min(1).optional(),
    status: z.string().optional(),
    rawPayload: z.unknown().optional(),
  })
  .loose()
  .transform((value) => ({ ...value, rawPayload: value.rawPayload ?? value }));

export const MagazordStockMovementPayloadSchema = z
  .object({
    produto: z.string().min(1),
    deposito: z.coerce.number().int().positive(),
    quantidade: z.coerce.number().int().positive(),
    tipo: z.coerce
      .number()
      .int()
      .refine((value) => [1, 2, 3, 4].includes(value)),
    tipoOperacao: z.coerce
      .number()
      .int()
      .refine((value) => [0, 1, 2].includes(value)),
    origemMovimento: z.coerce.number().int().nonnegative(),
    observacao: z.string().optional(),
    dataHoraMovimento: z.string().optional(),
    valorMovimento: z.coerce.number().optional(),
    numeroSerie: z.array(z.unknown()).optional(),
  })
  .strict();

export const MagazordStockMovementResponseSchema = z
  .object({
    status: z.string().optional(),
    message: z.string().optional(),
    rawPayload: z.unknown().optional(),
  })
  .loose()
  .transform((value) => ({ ...value, rawPayload: value.rawPayload ?? value }));

export const ProductStockDryRunRequestSchema = z
  .object({
    force: z.boolean().optional().default(false),
  })
  .default({ force: false });

export const ProductStockSyncRequestSchema = z
  .object({
    force: z.boolean().optional().default(false),
  })
  .default({ force: false });

export const ProductStockSyncResultSchema = z.object({
  sku: z.string().min(1),
  isVariation: z.boolean(),
  productMappingId: z.string().min(1),
  variationMappingId: z.string().min(1).optional(),
  magazordProductId: z.string().min(1).optional(),
  magazordVariationId: z.string().min(1).optional(),
  oldStock: NonNegativeNumber.nullable(),
  newStock: NonNegativeNumber,
  availableStock: NonNegativeNumber.nullable(),
  warehouseId: z.string().nullable(),
  action: z.enum(['UPDATED', 'SKIPPED', 'DRY_RUN']),
  status: z.string(),
  ready: z.boolean(),
  warnings: z.array(z.string()),
  errors: z.array(z.string()),
  payloadPreview: MagazordStockPayloadSchema.optional(),
  durationMs: z.number().int().nonnegative(),
});

export type ProductStockDryRunRequest = z.infer<typeof ProductStockDryRunRequestSchema>;
export type ProductStockSyncRequest = z.infer<typeof ProductStockSyncRequestSchema>;
