import { z } from 'zod';
import {
  CATALOG_JOB_NAMES,
  CATALOG_PRODUCT_QUEUE,
  CATALOG_VARIATION_QUEUE,
  CATALOG_IMAGE_QUEUE,
  CATALOG_PRICE_QUEUE,
  CATALOG_STOCK_QUEUE,
  CATALOG_MAINTENANCE_QUEUE,
  CatalogJobName,
  CatalogQueueName,
} from '../queues/catalog-queue.constants';
import { assertNoSensitiveJobPayload } from '../utils/catalog-job-security';

const nonEmptyString = z.string().trim().min(1);
const optionalRequestId = z.string().trim().min(1).optional();
const force = z.boolean().optional().default(false);

function safeObjectSchema<T extends z.ZodType>(schema: T): T {
  return schema.superRefine((value, ctx) => {
    try {
      assertNoSensitiveJobPayload(value);
    } catch (error) {
      ctx.addIssue({
        code: 'custom',
        message: error instanceof Error ? error.message : 'Sensitive job payload',
      });
    }
  });
}

export const PrepareBlingProductJobPayloadSchema = safeObjectSchema(
  z
    .object({
      accountId: nonEmptyString,
      rawBlingProduct: z.unknown(),
      requestId: optionalRequestId,
    })
    .loose(),
);

export const SyncSimpleProductJobPayloadSchema = safeObjectSchema(
  z
    .object({
      accountId: nonEmptyString,
      sku: nonEmptyString,
      force,
      allowMissingBrand: z.boolean().optional(),
      requestId: optionalRequestId,
    })
    .loose(),
);

export const PrepareProductVariationsJobPayloadSchema = safeObjectSchema(
  z
    .object({
      accountId: nonEmptyString,
      parentSku: nonEmptyString,
      rawBlingProduct: z.unknown(),
      requestId: optionalRequestId,
    })
    .loose(),
);

export const SyncProductVariationsJobPayloadSchema = safeObjectSchema(
  z
    .object({
      accountId: nonEmptyString,
      parentSku: nonEmptyString,
      force,
      allowMissingAttributes: z.boolean().optional(),
      requestId: optionalRequestId,
    })
    .loose(),
);

export const SyncSingleVariationJobPayloadSchema = safeObjectSchema(
  z
    .object({
      accountId: nonEmptyString,
      variationSku: nonEmptyString,
      force,
      allowMissingAttributes: z.boolean().optional(),
      requestId: optionalRequestId,
    })
    .loose(),
);

export const PrepareProductImagesJobPayloadSchema = safeObjectSchema(
  z
    .object({
      accountId: nonEmptyString,
      parentSku: nonEmptyString,
      rawBlingProduct: z.unknown(),
      requestId: optionalRequestId,
    })
    .loose(),
);

export const SyncProductImagesJobPayloadSchema = safeObjectSchema(
  z
    .object({
      accountId: nonEmptyString,
      parentSku: nonEmptyString,
      force,
      requestId: optionalRequestId,
    })
    .loose(),
);

export const SyncSingleImageJobPayloadSchema = safeObjectSchema(
  z
    .object({
      accountId: nonEmptyString,
      imageMappingId: nonEmptyString,
      force,
      requestId: optionalRequestId,
    })
    .loose(),
);

export const SyncProductPriceJobPayloadSchema = safeObjectSchema(
  z
    .object({
      accountId: nonEmptyString,
      sku: nonEmptyString,
      force,
      requestId: optionalRequestId,
    })
    .loose(),
);

export const SyncVariationPriceJobPayloadSchema = safeObjectSchema(
  z
    .object({
      accountId: nonEmptyString,
      variationSku: nonEmptyString,
      force,
      requestId: optionalRequestId,
    })
    .loose(),
);

export const SyncProductStockJobPayloadSchema = safeObjectSchema(
  z
    .object({
      accountId: nonEmptyString,
      sku: nonEmptyString,
      force,
      requestId: optionalRequestId,
    })
    .loose(),
);

export const SyncVariationStockJobPayloadSchema = safeObjectSchema(
  z
    .object({
      accountId: nonEmptyString,
      variationSku: nonEmptyString,
      force,
      requestId: optionalRequestId,
    })
    .loose(),
);

export const RetryFailedJobPayloadSchema = safeObjectSchema(
  z
    .object({
      jobAttemptId: nonEmptyString,
      requestId: optionalRequestId,
    })
    .loose(),
);

export const CatalogJobPayloadSchemas = {
  [CATALOG_JOB_NAMES.PREPARE_BLING_PRODUCT]: PrepareBlingProductJobPayloadSchema,
  [CATALOG_JOB_NAMES.SYNC_SIMPLE_PRODUCT]: SyncSimpleProductJobPayloadSchema,
  [CATALOG_JOB_NAMES.PREPARE_PRODUCT_VARIATIONS]: PrepareProductVariationsJobPayloadSchema,
  [CATALOG_JOB_NAMES.SYNC_PRODUCT_VARIATIONS]: SyncProductVariationsJobPayloadSchema,
  [CATALOG_JOB_NAMES.SYNC_SINGLE_VARIATION]: SyncSingleVariationJobPayloadSchema,
  [CATALOG_JOB_NAMES.PREPARE_PRODUCT_IMAGES]: PrepareProductImagesJobPayloadSchema,
  [CATALOG_JOB_NAMES.SYNC_PRODUCT_IMAGES]: SyncProductImagesJobPayloadSchema,
  [CATALOG_JOB_NAMES.SYNC_SINGLE_IMAGE]: SyncSingleImageJobPayloadSchema,
  [CATALOG_JOB_NAMES.SYNC_PRODUCT_PRICE]: SyncProductPriceJobPayloadSchema,
  [CATALOG_JOB_NAMES.SYNC_VARIATION_PRICE]: SyncVariationPriceJobPayloadSchema,
  [CATALOG_JOB_NAMES.SYNC_PRODUCT_STOCK]: SyncProductStockJobPayloadSchema,
  [CATALOG_JOB_NAMES.SYNC_VARIATION_STOCK]: SyncVariationStockJobPayloadSchema,
  [CATALOG_JOB_NAMES.RETRY_FAILED_JOB]: RetryFailedJobPayloadSchema,
} satisfies Record<CatalogJobName, z.ZodType>;

export const CatalogJobQueueByName = {
  [CATALOG_JOB_NAMES.PREPARE_BLING_PRODUCT]: CATALOG_PRODUCT_QUEUE,
  [CATALOG_JOB_NAMES.SYNC_SIMPLE_PRODUCT]: CATALOG_PRODUCT_QUEUE,
  [CATALOG_JOB_NAMES.PREPARE_PRODUCT_VARIATIONS]: CATALOG_VARIATION_QUEUE,
  [CATALOG_JOB_NAMES.SYNC_PRODUCT_VARIATIONS]: CATALOG_VARIATION_QUEUE,
  [CATALOG_JOB_NAMES.SYNC_SINGLE_VARIATION]: CATALOG_VARIATION_QUEUE,
  [CATALOG_JOB_NAMES.PREPARE_PRODUCT_IMAGES]: CATALOG_IMAGE_QUEUE,
  [CATALOG_JOB_NAMES.SYNC_PRODUCT_IMAGES]: CATALOG_IMAGE_QUEUE,
  [CATALOG_JOB_NAMES.SYNC_SINGLE_IMAGE]: CATALOG_IMAGE_QUEUE,
  [CATALOG_JOB_NAMES.SYNC_PRODUCT_PRICE]: CATALOG_PRICE_QUEUE,
  [CATALOG_JOB_NAMES.SYNC_VARIATION_PRICE]: CATALOG_PRICE_QUEUE,
  [CATALOG_JOB_NAMES.SYNC_PRODUCT_STOCK]: CATALOG_STOCK_QUEUE,
  [CATALOG_JOB_NAMES.SYNC_VARIATION_STOCK]: CATALOG_STOCK_QUEUE,
  [CATALOG_JOB_NAMES.RETRY_FAILED_JOB]: CATALOG_MAINTENANCE_QUEUE,
} satisfies Record<CatalogJobName, CatalogQueueName>;

export type PrepareBlingProductJobPayload = z.infer<typeof PrepareBlingProductJobPayloadSchema>;
export type SyncSimpleProductJobPayload = z.infer<typeof SyncSimpleProductJobPayloadSchema>;
export type PrepareProductVariationsJobPayload = z.infer<
  typeof PrepareProductVariationsJobPayloadSchema
>;
export type SyncProductVariationsJobPayload = z.infer<typeof SyncProductVariationsJobPayloadSchema>;
export type SyncSingleVariationJobPayload = z.infer<typeof SyncSingleVariationJobPayloadSchema>;
export type PrepareProductImagesJobPayload = z.infer<typeof PrepareProductImagesJobPayloadSchema>;
export type SyncProductImagesJobPayload = z.infer<typeof SyncProductImagesJobPayloadSchema>;
export type SyncSingleImageJobPayload = z.infer<typeof SyncSingleImageJobPayloadSchema>;
export type SyncProductPriceJobPayload = z.infer<typeof SyncProductPriceJobPayloadSchema>;
export type SyncVariationPriceJobPayload = z.infer<typeof SyncVariationPriceJobPayloadSchema>;
export type SyncProductStockJobPayload = z.infer<typeof SyncProductStockJobPayloadSchema>;
export type SyncVariationStockJobPayload = z.infer<typeof SyncVariationStockJobPayloadSchema>;
