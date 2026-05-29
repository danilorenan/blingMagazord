import { z } from 'zod';
import { assertNoSensitiveJobPayload } from '../../../jobs/utils/operational-job-security';
import { REAL_BLING_WRITE_CONFIRMATION_PHRASE } from './bling-homologation.types';

function rejectSensitivePayload<T extends z.ZodType>(schema: T): T {
  return schema.refine(
    (value) => {
      try {
        assertNoSensitiveJobPayload(value);
        return true;
      } catch {
        return false;
      }
    },
    {
      message: 'Payload contains sensitive fields',
    },
  );
}

export const BlingRealWriteConfirmationSchema = rejectSensitivePayload(
  z.looseObject({
    confirmRealBlingWrite: z.literal(true),
    confirmationPhrase: z.literal(REAL_BLING_WRITE_CONFIRMATION_PHRASE),
    force: z.boolean().optional().default(false),
    magazordOrderId: z.string().trim().min(1).optional(),
  }),
);

export const BlingHomologationGuardCheckQuerySchema = rejectSensitivePayload(
  z.looseObject({
    operation: z.enum(['READ', 'WRITE']).default('READ'),
    magazordOrderId: z.string().trim().min(1).optional(),
    orderReference: z.string().trim().min(1).optional(),
    sku: z.string().trim().min(1).optional(),
  }),
);

export const BlingHomologationDryRunFullSchema = rejectSensitivePayload(
  z.looseObject({
    force: z.boolean().optional().default(false),
  }),
);

export const BlingRealInvoiceListPreviewSchema = rejectSensitivePayload(
  z.looseObject({
    limit: z.coerce.number().int().positive().optional(),
    updatedAfter: z.coerce.date().optional(),
    status: z.string().trim().min(1).optional(),
  }),
);

export type BlingRealWriteConfirmation = z.infer<typeof BlingRealWriteConfirmationSchema>;
export type BlingHomologationGuardCheckQuery = z.infer<
  typeof BlingHomologationGuardCheckQuerySchema
>;
export type BlingRealInvoiceListPreviewInput = z.infer<typeof BlingRealInvoiceListPreviewSchema>;
