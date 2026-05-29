import { z } from 'zod';

export const OrderRoutingRuleSchema = z.object({
  id: z.string().trim().min(1).optional().default('routing-rule'),
  name: z.string().trim().min(1),
  isActive: z.boolean().default(true),
  matchType: z.enum([
    'RAW_FIELD_EQUALS',
    'RAW_FIELD_CONTAINS',
    'ALL_ITEMS_FIELD_EQUALS',
    'ANY_ITEM_FIELD_EQUALS',
    'SKU_PREFIX',
    'BRAND',
    'CATEGORY',
    'MANUAL_ORDER_ALLOWLIST',
  ]),
  rawFieldPath: z.string().trim().min(1).optional(),
  expectedValue: z.string().trim().min(1),
  targetBlingAccountId: z.string().trim().min(1).optional(),
  targetBlingAccountSlug: z.string().trim().min(1).optional(),
  priority: z.coerce.number().int().default(100),
  stopProcessing: z.boolean().default(true),
});

export const OrderRoutingRulesSchema = z.array(OrderRoutingRuleSchema);

export const OrderRoutingRulesPreviewSchema = z.object({
  rules: OrderRoutingRulesSchema,
});

export const OrderRoutingRuleAgainstOrderPreviewSchema = z.object({
  sourceAccountId: z.string().trim().min(1),
  magazordOrderId: z.string().trim().min(1),
  rule: OrderRoutingRuleSchema.omit({ id: true }).extend({
    id: z.string().trim().min(1).optional(),
  }),
});

export type OrderRoutingRulesPreviewInput = z.infer<typeof OrderRoutingRulesPreviewSchema>;
export type OrderRoutingRuleAgainstOrderPreviewInput = z.infer<
  typeof OrderRoutingRuleAgainstOrderPreviewSchema
>;
