import { z } from 'zod';

export const SUBORDER_REAL_EXECUTION_CONFIRMATION_PHRASE =
  'I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_SUBORDER';
export const SUBORDER_ONLY_CONFIRMATION_PHRASE =
  'I_UNDERSTAND_ONLY_ITEMS_FROM_THIS_DEPOSIT_WILL_BE_SENT';
export const SUBORDER_WARNING_ACCEPTANCE_PHRASE = 'I_ACCEPT_SUBORDER_WARNINGS_FOR_ONE_ORDER';

export const ExecuteOneSuborderRealRequestSchema = z.object({
  confirmRealExecution: z.literal(true),
  confirmationPhrase: z.literal(SUBORDER_REAL_EXECUTION_CONFIRMATION_PHRASE),
  confirmSuborderOnly: z.literal(true),
  suborderConfirmationPhrase: z.literal(SUBORDER_ONLY_CONFIRMATION_PHRASE),
  overrideWarnings: z.boolean().optional().default(false),
  acceptedWarnings: z.array(z.string().trim().min(1)).optional().default([]),
  warningAcceptancePhrase: z.literal(SUBORDER_WARNING_ACCEPTANCE_PHRASE).optional(),
  force: z.boolean().optional().default(false),
});

export type ExecuteOneSuborderRealRequest = z.infer<typeof ExecuteOneSuborderRealRequestSchema>;
