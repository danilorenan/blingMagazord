import { z } from 'zod';
import { REAL_PILOT_STEP_KEYS } from '../real-pilot/real-pilot.types';

export const RealControlledRunParamSchema = z.object({
  pilotRunId: z.uuid(),
});

export const RealControlledStepParamSchema = z.object({
  pilotRunId: z.uuid(),
  stepKey: z.enum(REAL_PILOT_STEP_KEYS),
});

export const RealControlledExecutionGuardDebugQuerySchema = z.object({
  stepKey: z.enum(REAL_PILOT_STEP_KEYS),
});

export const RealControlledPromotionSchema = z.object({
  confirmPromotion: z.literal(true),
  confirmationPhrase: z.string().trim().min(1).max(120),
});

export const RealControlledExecutionSchema = z.object({
  confirmRealExecution: z.literal(true),
  confirmationPhrase: z.string().trim().min(1).max(120),
  force: z.boolean().optional().default(false),
});

export const RealControlledFreezeSchema = z.object({
  reason: z.string().trim().min(1).max(500),
});

export const RealControlledAbortSchema = z.object({
  reason: z.string().trim().min(1).max(500),
});

export type RealControlledPromotionInput = z.infer<typeof RealControlledPromotionSchema>;
export type RealControlledExecutionInput = z.infer<typeof RealControlledExecutionSchema>;
export type RealControlledFreezeInput = z.infer<typeof RealControlledFreezeSchema>;
export type RealControlledAbortInput = z.infer<typeof RealControlledAbortSchema>;
