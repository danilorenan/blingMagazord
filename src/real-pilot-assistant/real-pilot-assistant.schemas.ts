import { z } from 'zod';
import { REAL_PILOT_STEP_KEYS } from '../real-pilot/real-pilot.types';

const limitedStringArray = z.array(z.string().trim().min(1).max(160)).default([]);

export const PilotAssistantSetupPreviewSchema = z.object({
  accountId: z.uuid(),
  mode: z.enum(['DRY_RUN_ONLY', 'REAL_CONTROLLED']).default('DRY_RUN_ONLY'),
  allowedSkus: limitedStringArray,
  allowedMagazordOrderIds: limitedStringArray,
  allowedBlingInvoiceIds: limitedStringArray,
  allowedAccessKeys: limitedStringArray,
});

export const PilotAssistantCreateDryRunSchema = z.object({
  accountId: z.uuid(),
  name: z.string().trim().min(3).max(160),
  allowedSkus: limitedStringArray,
  allowedMagazordOrderIds: limitedStringArray,
  allowedBlingInvoiceIds: limitedStringArray,
  allowedAccessKeys: limitedStringArray,
  notes: z.string().trim().max(1000).optional(),
});

export const PilotAssistantRunDrySequenceSchema = z.object({
  steps: z.array(z.enum(REAL_PILOT_STEP_KEYS)).optional(),
  stopOnFirstFailure: z.boolean().default(true),
});

export const PilotAssistantAccountParamSchema = z.object({ accountId: z.uuid() });
export const PilotAssistantRunParamSchema = z.object({ pilotRunId: z.uuid() });

export type PilotAssistantSetupPreviewInput = z.infer<typeof PilotAssistantSetupPreviewSchema>;
export type PilotAssistantCreateDryRunInput = z.infer<typeof PilotAssistantCreateDryRunSchema>;
export type PilotAssistantRunDrySequenceInput = z.infer<typeof PilotAssistantRunDrySequenceSchema>;
