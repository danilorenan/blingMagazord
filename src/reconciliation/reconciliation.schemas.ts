import { z } from 'zod';

export const ReconciliationSeveritySchema = z.enum(['INFO', 'WARNING', 'ERROR', 'CRITICAL']);
export const ReconciliationEntityTypeSchema = z.enum([
  'PRODUCT',
  'VARIATION',
  'IMAGE',
  'PRICE',
  'STOCK',
  'ORDER',
  'ORDER_ITEM',
  'INVOICE',
  'FISCAL_EVENT',
  'JOB',
  'POLLING',
  'ACCOUNT',
  'CONFIG',
]);
export const ReconciliationActionTypeSchema = z.enum([
  'ENQUEUE_CATALOG_PRODUCT_SYNC',
  'ENQUEUE_VARIATION_SYNC',
  'ENQUEUE_IMAGE_SYNC',
  'ENQUEUE_PRICE_SYNC',
  'ENQUEUE_STOCK_SYNC',
  'ENQUEUE_ORDER_SYNC_TO_BLING',
  'ENQUEUE_INVOICE_SYNC_TO_MAGAZORD',
  'ENQUEUE_FISCAL_EVENT_SYNC_TO_MAGAZORD',
  'RETRY_JOB_ATTEMPT',
  'RESET_POLLING_CURSOR',
  'MANUAL_MAPPING_REQUIRED',
  'CHECK_CREDENTIALS',
  'CHECK_CONFIGURATION',
  'NO_SAFE_AUTOMATIC_ACTION',
]);

export const ReconciliationQuerySchema = z.object({
  accountId: z.string().trim().min(1).optional(),
  entityType: ReconciliationEntityTypeSchema.optional(),
  severity: ReconciliationSeveritySchema.optional(),
  code: z.string().trim().min(1).optional(),
  repairableOnly: z.coerce.boolean().optional(),
  limit: z.coerce.number().int().positive().max(500).optional(),
  offset: z.coerce.number().int().nonnegative().optional(),
  includeResolved: z.coerce.boolean().optional(),
  includeLowSeverity: z.coerce.boolean().optional(),
});

export const ReconciliationConfirmationSchema = z
  .object({
    confirmRepairAction: z.boolean().optional(),
    confirmationPhrase: z.string().trim().optional(),
  })
  .loose();
