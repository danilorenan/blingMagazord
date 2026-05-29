import { z } from 'zod';
import { REAL_PILOT_CONFIRMATION_PHRASE, REAL_PILOT_STEP_KEYS } from './real-pilot.types';

const stringListSchema = z.array(z.string().trim().min(1)).default([]);

export const CreatePilotRunSchema = z.object({
  accountId: z.string().trim().min(1),
  name: z.string().trim().min(1).max(160),
  mode: z.enum(['DRY_RUN_ONLY', 'REAL_CONTROLLED']).default('DRY_RUN_ONLY'),
  allowedSkus: stringListSchema.optional(),
  allowedMagazordOrderIds: stringListSchema.optional(),
  allowedBlingInvoiceIds: stringListSchema.optional(),
  allowedAccessKeys: stringListSchema.optional(),
  notes: z.string().trim().max(500).optional(),
});

export const PilotStepKeyParamSchema = z.object({
  stepKey: z.enum(REAL_PILOT_STEP_KEYS),
});

export const PilotRunIdParamSchema = z.object({
  pilotRunId: z.string().trim().min(1),
});

export const PilotStepConfirmationSchema = z.object({
  confirmRealPilot: z.literal(true).optional(),
  confirmationPhrase: z.literal(REAL_PILOT_CONFIRMATION_PHRASE).optional(),
  force: z.boolean().optional().default(false),
});

export const PilotManualVerifySchema = z.object({
  verified: z.boolean(),
  note: z.string().trim().max(500).optional(),
});

export const PilotAbortSchema = z.object({
  reason: z.string().trim().min(1).max(500),
});

export const PilotListQuerySchema = z.object({
  accountId: z.string().trim().min(1).optional(),
  status: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().positive().max(100).optional().default(50),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

export type CreatePilotRunInput = z.infer<typeof CreatePilotRunSchema>;
export type PilotStepConfirmationInput = z.infer<typeof PilotStepConfirmationSchema>;
export type PilotManualVerifyInput = z.infer<typeof PilotManualVerifySchema>;
export type PilotAbortInput = z.infer<typeof PilotAbortSchema>;
export type PilotListQueryInput = z.infer<typeof PilotListQuerySchema>;
