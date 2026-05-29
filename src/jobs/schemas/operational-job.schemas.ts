import { z } from 'zod';
import {
  FISCAL_EVENTS_QUEUE,
  INVOICES_QUEUE,
  OPERATIONAL_JOB_NAMES,
  OperationalJobName,
  OperationalQueueName,
  OPERATIONS_MAINTENANCE_QUEUE,
  ORDERS_QUEUE,
} from '../queues/operational-queue.constants';
import { assertOperationalPayloadSafe } from '../utils/operational-job-security';

const basePayloadSchema = z.object({
  accountId: z.string().trim().min(1),
  requestId: z.string().trim().min(1).optional(),
});

const forcePayloadSchema = basePayloadSchema.extend({
  force: z.boolean().optional().default(false),
});

function operationalObjectSchema<T extends z.ZodRawShape>(shape: T): z.ZodObject<T> {
  return z
    .object(shape)
    .loose()
    .superRefine((value, context) => {
      try {
        assertOperationalPayloadSafe(value);
      } catch (error) {
        context.addIssue({
          code: 'custom',
          message: error instanceof Error ? error.message : 'Unsafe operational job payload',
        });
      }
    });
}

export const PrepareMagazordOrderJobPayloadSchema = operationalObjectSchema({
  accountId: z.string().trim().min(1),
  rawMagazordOrder: z.unknown(),
  requestId: z.string().trim().min(1).optional(),
});

export const SyncOrderToBlingJobPayloadSchema = operationalObjectSchema({
  accountId: z.string().trim().min(1),
  magazordOrderId: z.string().trim().min(1),
  force: z.boolean().optional().default(false),
  requestId: z.string().trim().min(1).optional(),
});

export const PrepareBlingInvoiceJobPayloadSchema = operationalObjectSchema({
  accountId: z.string().trim().min(1),
  rawBlingInvoice: z.unknown(),
  requestId: z.string().trim().min(1).optional(),
});

export const SyncInvoiceToMagazordJobPayloadSchema = operationalObjectSchema({
  accountId: z.string().trim().min(1),
  blingInvoiceId: z.string().trim().min(1),
  force: z.boolean().optional().default(false),
  requestId: z.string().trim().min(1).optional(),
});

export const PrepareFiscalEventJobPayloadSchema = operationalObjectSchema({
  accountId: z.string().trim().min(1),
  rawFiscalEvent: z.unknown(),
  requestId: z.string().trim().min(1).optional(),
});

export const SyncFiscalEventToMagazordJobPayloadSchema = operationalObjectSchema({
  accountId: z.string().trim().min(1),
  cancellationEventId: z.string().trim().min(1),
  force: z.boolean().optional().default(false),
  requestId: z.string().trim().min(1).optional(),
});

export const ReprocessOrderJobPayloadSchema = operationalObjectSchema({
  accountId: z.string().trim().min(1),
  magazordOrderId: z.string().trim().min(1),
  force: z.boolean().optional().default(false),
  requestId: z.string().trim().min(1).optional(),
});

export const ReprocessInvoiceJobPayloadSchema = operationalObjectSchema({
  accountId: z.string().trim().min(1),
  blingInvoiceId: z.string().trim().min(1),
  force: z.boolean().optional().default(false),
  requestId: z.string().trim().min(1).optional(),
});

export const ReprocessFiscalEventJobPayloadSchema = operationalObjectSchema({
  accountId: z.string().trim().min(1),
  cancellationEventId: z.string().trim().min(1),
  force: z.boolean().optional().default(false),
  requestId: z.string().trim().min(1).optional(),
});

export const RetryFailedOperationalJobPayloadSchema = operationalObjectSchema({
  accountId: z.string().trim().min(1).optional(),
  jobAttemptId: z.string().trim().min(1),
  requestId: z.string().trim().min(1).optional(),
});

export type PrepareMagazordOrderJobPayload = z.infer<typeof PrepareMagazordOrderJobPayloadSchema>;
export type SyncOrderToBlingJobPayload = z.infer<typeof SyncOrderToBlingJobPayloadSchema>;
export type PrepareBlingInvoiceJobPayload = z.infer<typeof PrepareBlingInvoiceJobPayloadSchema>;
export type SyncInvoiceToMagazordJobPayload = z.infer<typeof SyncInvoiceToMagazordJobPayloadSchema>;
export type PrepareFiscalEventJobPayload = z.infer<typeof PrepareFiscalEventJobPayloadSchema>;
export type SyncFiscalEventToMagazordJobPayload = z.infer<
  typeof SyncFiscalEventToMagazordJobPayloadSchema
>;
export type ReprocessOrderJobPayload = z.infer<typeof ReprocessOrderJobPayloadSchema>;
export type ReprocessInvoiceJobPayload = z.infer<typeof ReprocessInvoiceJobPayloadSchema>;
export type ReprocessFiscalEventJobPayload = z.infer<typeof ReprocessFiscalEventJobPayloadSchema>;

export const OperationalJobPayloadSchemas = {
  [OPERATIONAL_JOB_NAMES.PREPARE_MAGAZORD_ORDER]: PrepareMagazordOrderJobPayloadSchema,
  [OPERATIONAL_JOB_NAMES.SYNC_ORDER_TO_BLING]: SyncOrderToBlingJobPayloadSchema,
  [OPERATIONAL_JOB_NAMES.PREPARE_BLING_INVOICE]: PrepareBlingInvoiceJobPayloadSchema,
  [OPERATIONAL_JOB_NAMES.SYNC_INVOICE_TO_MAGAZORD]: SyncInvoiceToMagazordJobPayloadSchema,
  [OPERATIONAL_JOB_NAMES.PREPARE_FISCAL_EVENT]: PrepareFiscalEventJobPayloadSchema,
  [OPERATIONAL_JOB_NAMES.SYNC_FISCAL_EVENT_TO_MAGAZORD]: SyncFiscalEventToMagazordJobPayloadSchema,
  [OPERATIONAL_JOB_NAMES.RETRY_FAILED_OPERATIONAL_JOB]: RetryFailedOperationalJobPayloadSchema,
  [OPERATIONAL_JOB_NAMES.REPROCESS_ORDER]: ReprocessOrderJobPayloadSchema,
  [OPERATIONAL_JOB_NAMES.REPROCESS_INVOICE]: ReprocessInvoiceJobPayloadSchema,
  [OPERATIONAL_JOB_NAMES.REPROCESS_FISCAL_EVENT]: ReprocessFiscalEventJobPayloadSchema,
} satisfies Record<OperationalJobName, z.ZodType>;

export const OperationalJobQueueByName = {
  [OPERATIONAL_JOB_NAMES.PREPARE_MAGAZORD_ORDER]: ORDERS_QUEUE,
  [OPERATIONAL_JOB_NAMES.SYNC_ORDER_TO_BLING]: ORDERS_QUEUE,
  [OPERATIONAL_JOB_NAMES.PREPARE_BLING_INVOICE]: INVOICES_QUEUE,
  [OPERATIONAL_JOB_NAMES.SYNC_INVOICE_TO_MAGAZORD]: INVOICES_QUEUE,
  [OPERATIONAL_JOB_NAMES.PREPARE_FISCAL_EVENT]: FISCAL_EVENTS_QUEUE,
  [OPERATIONAL_JOB_NAMES.SYNC_FISCAL_EVENT_TO_MAGAZORD]: FISCAL_EVENTS_QUEUE,
  [OPERATIONAL_JOB_NAMES.RETRY_FAILED_OPERATIONAL_JOB]: OPERATIONS_MAINTENANCE_QUEUE,
  [OPERATIONAL_JOB_NAMES.REPROCESS_ORDER]: OPERATIONS_MAINTENANCE_QUEUE,
  [OPERATIONAL_JOB_NAMES.REPROCESS_INVOICE]: OPERATIONS_MAINTENANCE_QUEUE,
  [OPERATIONAL_JOB_NAMES.REPROCESS_FISCAL_EVENT]: OPERATIONS_MAINTENANCE_QUEUE,
} satisfies Record<OperationalJobName, OperationalQueueName>;

export const OperationalBaseRequestSchema = basePayloadSchema;
export const OperationalForceRequestSchema = forcePayloadSchema;
