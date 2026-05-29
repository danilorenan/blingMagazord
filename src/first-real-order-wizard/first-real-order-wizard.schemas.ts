import { z } from 'zod';

const safeText = z.string().trim().max(500).optional();
const skuArray = z.array(z.string().trim().min(1).max(120)).max(20).default([]);

export const CreateFirstRealOrderWizardSessionSchema = z.object({
  accountId: z.uuid(),
  magazordOrderId: z.string().trim().min(1).max(120),
  allowedSkus: skuArray,
  notes: safeText,
});

export const WizardPreviewOrderSchema = z.object({
  source: z.enum(['READ_REAL_MAGAZORD', 'MANUAL_PAYLOAD']),
  order: z.unknown().optional(),
});

export const WizardPrepareLocalSchema = WizardPreviewOrderSchema;

export const WizardCreateDryRunPilotSchema = z.object({
  name: z.string().trim().min(1).max(160),
});

export const WizardRunDryRunSchema = z.object({
  force: z.boolean().optional().default(false),
});

export const WizardPromoteSchema = z.object({
  confirmPromotion: z.boolean().optional(),
  confirmationPhrase: z.string().trim().optional(),
});

export const WizardExecuteOneRealOrderSchema = z.object({
  confirmRealOrderPilot: z.boolean().optional(),
  confirmationPhrase: z.string().trim().optional(),
  overrideWarnings: z.boolean().optional().default(false),
  acceptedWarnings: z.array(z.string().trim().min(1).max(120)).max(10).optional().default([]),
  warningAcceptancePhrase: z.string().trim().optional(),
  force: z.boolean().optional().default(false),
});

export const WizardManualVerifySchema = z.object({
  verified: z.boolean(),
  note: z.string().trim().max(500).optional(),
});

export const WizardReasonSchema = z.object({
  reason: z.string().trim().min(1).max(500),
});

export type CreateFirstRealOrderWizardSessionInput = z.infer<
  typeof CreateFirstRealOrderWizardSessionSchema
>;
export type WizardPreviewOrderInput = z.infer<typeof WizardPreviewOrderSchema>;
export type WizardPrepareLocalInput = z.infer<typeof WizardPrepareLocalSchema>;
export type WizardCreateDryRunPilotInput = z.infer<typeof WizardCreateDryRunPilotSchema>;
export type WizardRunDryRunInput = z.infer<typeof WizardRunDryRunSchema>;
export type WizardPromoteInput = z.infer<typeof WizardPromoteSchema>;
export type WizardExecuteOneRealOrderInput = z.input<typeof WizardExecuteOneRealOrderSchema>;
export type WizardManualVerifyInput = z.infer<typeof WizardManualVerifySchema>;
export type WizardReasonInput = z.infer<typeof WizardReasonSchema>;
