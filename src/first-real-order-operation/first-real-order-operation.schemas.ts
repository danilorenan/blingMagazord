import { z } from 'zod';

export const FirstRealOrderOperationReadAndAnalyzeSchema = z.object({
  magazordOrderId: z.string().trim().min(1),
});

export const FirstRealOrderOperationMappingPreviewSchema = z.object({
  magazordOrderId: z.string().trim().min(1),
  detectedSkus: z.array(z.string().trim().min(1)).min(1).max(20),
});

export const FirstRealOrderOperationValidateMappingsSchema = z.object({
  magazordOrderId: z.string().trim().min(1),
  skus: z.array(z.string().trim().min(1)).min(1).max(20),
});

export const FirstRealOrderOperationStartSessionSchema = z.object({
  magazordOrderId: z.string().trim().min(1),
  allowedSkus: z.array(z.string().trim().min(1)).min(1).max(20),
  notes: z.string().trim().max(500).optional(),
});

export const FirstRealOrderOperationPrepareAndDryRunSchema = z.object({
  pilotRunName: z.string().trim().min(1).max(120).default('Primeiro pedido real - dry run'),
  force: z.boolean().default(false),
});

export const FirstRealOrderOperationAbortSchema = z.object({
  reason: z.string().trim().min(1).max(500),
});

export type FirstRealOrderOperationReadAndAnalyzeInput = z.infer<
  typeof FirstRealOrderOperationReadAndAnalyzeSchema
>;
export type FirstRealOrderOperationMappingPreviewInput = z.infer<
  typeof FirstRealOrderOperationMappingPreviewSchema
>;
export type FirstRealOrderOperationValidateMappingsInput = z.infer<
  typeof FirstRealOrderOperationValidateMappingsSchema
>;
export type FirstRealOrderOperationStartSessionInput = z.infer<
  typeof FirstRealOrderOperationStartSessionSchema
>;
export type FirstRealOrderOperationPrepareAndDryRunInput = z.infer<
  typeof FirstRealOrderOperationPrepareAndDryRunSchema
>;
export type FirstRealOrderOperationAbortInput = z.infer<typeof FirstRealOrderOperationAbortSchema>;
