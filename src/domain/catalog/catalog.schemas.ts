import { z } from 'zod';

export const ExternalSourceSchema = z.enum(['BLING', 'MAGAZORD']);
export const AttributeTypeSchema = z.enum([
  'TEXT',
  'NUMBER',
  'BOOLEAN',
  'SELECT',
  'MULTI_SELECT',
  'UNKNOWN',
]);
export const SyncStatusSchema = z.enum([
  'PENDING',
  'VALIDATING',
  'CREATING',
  'UPDATING',
  'SYNCED',
  'ERROR',
  'DISABLED',
  'SKIPPED',
]);

const nonEmptyString = z.string().trim().min(1);

export const CanonicalCategorySchema = z.object({
  accountId: nonEmptyString,
  externalSource: ExternalSourceSchema,
  externalId: nonEmptyString,
  parentExternalId: nonEmptyString.optional(),
  name: nonEmptyString,
  path: z.union([nonEmptyString, z.array(nonEmptyString)]).optional(),
  active: z.boolean().optional(),
  level: z.number().int().min(0).optional(),
  rawPayload: z.unknown().optional(),
});

export const CanonicalBrandSchema = z.object({
  accountId: nonEmptyString,
  externalSource: ExternalSourceSchema,
  externalId: nonEmptyString,
  name: nonEmptyString,
  active: z.boolean().optional(),
  rawPayload: z.unknown().optional(),
});

export const CanonicalAttributeSchema = z.object({
  accountId: nonEmptyString,
  externalSource: ExternalSourceSchema,
  externalId: nonEmptyString,
  name: nonEmptyString,
  type: AttributeTypeSchema.default('UNKNOWN'),
  values: z.union([z.array(z.unknown()), z.record(z.string(), z.unknown())]).optional(),
  required: z.boolean().optional(),
  rawPayload: z.unknown().optional(),
});

export const CanonicalCategoryAttributeSchema = z.object({
  accountId: nonEmptyString,
  categoryExternalId: nonEmptyString,
  attributeExternalId: nonEmptyString,
  required: z.boolean().default(false),
  position: z.number().int().min(0).optional(),
  rawPayload: z.unknown().optional(),
});

const atLeastOneExternalId = (
  value: { blingCategoryId?: string; magazordCategoryId?: string },
  context: z.RefinementCtx,
) => {
  if (!value.blingCategoryId && !value.magazordCategoryId) {
    context.addIssue({
      code: 'custom',
      path: ['blingCategoryId'],
      message: 'At least one external category id is required',
    });
  }
};

export const ManualCategoryMappingSchema = z
  .object({
    blingCategoryId: nonEmptyString.optional(),
    magazordCategoryId: nonEmptyString.optional(),
    name: nonEmptyString,
    path: nonEmptyString.optional(),
    syncStatus: SyncStatusSchema.optional(),
  })
  .superRefine(atLeastOneExternalId);

export const ManualBrandMappingSchema = z
  .object({
    blingBrandId: nonEmptyString.optional(),
    magazordBrandId: nonEmptyString.optional(),
    name: nonEmptyString,
    syncStatus: SyncStatusSchema.optional(),
  })
  .superRefine((value, context) => {
    if (!value.blingBrandId && !value.magazordBrandId) {
      context.addIssue({
        code: 'custom',
        path: ['blingBrandId'],
        message: 'At least one external brand id is required',
      });
    }
  });

export const ManualAttributeMappingSchema = z
  .object({
    blingAttributeId: nonEmptyString.optional(),
    magazordAttributeId: nonEmptyString.optional(),
    name: nonEmptyString,
    type: AttributeTypeSchema.default('UNKNOWN'),
    values: z.union([z.array(z.unknown()), z.record(z.string(), z.unknown())]).optional(),
    syncStatus: SyncStatusSchema.optional(),
  })
  .superRefine((value, context) => {
    if (!value.blingAttributeId && !value.magazordAttributeId) {
      context.addIssue({
        code: 'custom',
        path: ['blingAttributeId'],
        message: 'At least one external attribute id is required',
      });
    }
  });

export type ExternalSource = z.infer<typeof ExternalSourceSchema>;
export type AttributeTypeValue = z.infer<typeof AttributeTypeSchema>;
export type CanonicalCategory = z.infer<typeof CanonicalCategorySchema>;
export type CanonicalBrand = z.infer<typeof CanonicalBrandSchema>;
export type CanonicalAttribute = z.infer<typeof CanonicalAttributeSchema>;
export type CanonicalCategoryAttribute = z.infer<typeof CanonicalCategoryAttributeSchema>;
export type ManualCategoryMappingInput = z.infer<typeof ManualCategoryMappingSchema>;
export type ManualBrandMappingInput = z.infer<typeof ManualBrandMappingSchema>;
export type ManualAttributeMappingInput = z.infer<typeof ManualAttributeMappingSchema>;
