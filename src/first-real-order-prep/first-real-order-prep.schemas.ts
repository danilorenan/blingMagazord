import { z } from 'zod';

export const FirstRealOrderPrepReadOnePreviewSchema = z.object({
  magazordOrderId: z.string().trim().min(1),
});

export const FirstRealOrderPrepAnalyzeSkusSchema = z.object({
  magazordOrderId: z.string().trim().min(1),
  orderPreview: z.unknown().optional(),
});

export const FirstRealOrderPrepCreateWizardSessionSchema = z.object({
  magazordOrderId: z.string().trim().min(1),
  allowedSkus: z.array(z.string().trim().min(1)).max(20).default([]),
  notes: z.string().trim().max(500).optional(),
});

export const FirstRealOrderPrepSessionOrderSchema = z.object({
  magazordOrderId: z.string().trim().min(1),
});

export const FirstRealOrderPrepCreateDryRunAndRunSchema = z.object({
  pilotRunName: z.string().trim().min(1).max(120).default('Primeiro pedido real - dry run'),
  force: z.boolean().default(false),
});

export type FirstRealOrderPrepReadOnePreviewInput = z.infer<
  typeof FirstRealOrderPrepReadOnePreviewSchema
>;
export type FirstRealOrderPrepAnalyzeSkusInput = z.infer<
  typeof FirstRealOrderPrepAnalyzeSkusSchema
>;
export type FirstRealOrderPrepCreateWizardSessionInput = z.infer<
  typeof FirstRealOrderPrepCreateWizardSessionSchema
>;
export type FirstRealOrderPrepSessionOrderInput = z.infer<
  typeof FirstRealOrderPrepSessionOrderSchema
>;
export type FirstRealOrderPrepCreateDryRunAndRunInput = z.infer<
  typeof FirstRealOrderPrepCreateDryRunAndRunSchema
>;
