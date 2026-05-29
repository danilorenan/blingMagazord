import { z } from 'zod';

export const RealOrderPilotAccountParamSchema = z.object({
  accountId: z.string().min(1),
});

export const RealOrderPilotOrderParamSchema = RealOrderPilotAccountParamSchema.extend({
  magazordOrderId: z.string().min(1),
});

export const RealOrderPilotPreviewSchema = z.object({
  magazordOrderId: z.string().min(1),
});

export const RealOrderPilotPrepareLocalSchema = z.object({
  magazordOrderId: z.string().min(1),
  source: z.enum(['READ_REAL_MAGAZORD', 'MANUAL_PAYLOAD']),
  order: z.unknown().optional(),
});

export const RealOrderPilotDryRunSchema = z.object({
  pilotRunId: z.string().min(1),
  force: z.boolean().optional().default(false),
});

export const RealOrderPilotExecutionPreviewSchema = z.object({
  pilotRunId: z.string().min(1),
});

export const RealOrderPilotExecuteSchema = z.object({
  pilotRunId: z.string().min(1),
  confirmRealOrderPilot: z.boolean().optional(),
  confirmationPhrase: z.string().optional(),
  overrideWarnings: z.boolean().optional().default(false),
  acceptedWarnings: z.array(z.string().trim().min(1).max(120)).max(10).optional().default([]),
  warningAcceptancePhrase: z.string().trim().optional(),
  force: z.boolean().optional().default(false),
});

export const RealOrderPilotManualVerifySchema = z.object({
  pilotRunId: z.string().min(1),
  verified: z.boolean(),
  note: z.string().max(1000).optional(),
});

export const RealOrderPilotContactDryRunSchema = z.object({
  force: z.boolean().optional().default(false),
});

export const RealOrderPilotContactExecuteSchema = z.object({
  confirmRealContact: z.boolean().optional(),
  confirmationPhrase: z.string().optional(),
  force: z.boolean().optional().default(false),
});

export type RealOrderPilotPrepareLocalInput = z.infer<typeof RealOrderPilotPrepareLocalSchema>;
export type RealOrderPilotDryRunInput = z.infer<typeof RealOrderPilotDryRunSchema>;
export type RealOrderPilotExecutionPreviewInput = z.infer<
  typeof RealOrderPilotExecutionPreviewSchema
>;
export type RealOrderPilotExecuteInput = z.input<typeof RealOrderPilotExecuteSchema>;
export type RealOrderPilotManualVerifyInput = z.infer<typeof RealOrderPilotManualVerifySchema>;
export type RealOrderPilotContactDryRunInput = z.infer<typeof RealOrderPilotContactDryRunSchema>;
export type RealOrderPilotContactExecuteInput = z.input<typeof RealOrderPilotContactExecuteSchema>;
