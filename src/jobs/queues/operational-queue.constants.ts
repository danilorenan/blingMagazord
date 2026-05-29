export const ORDERS_QUEUE = 'orders-queue';
export const INVOICES_QUEUE = 'invoices-queue';
export const FISCAL_EVENTS_QUEUE = 'fiscal-events-queue';
export const OPERATIONS_MAINTENANCE_QUEUE = 'operations-maintenance-queue';

export const OPERATIONAL_QUEUE_NAMES = [
  ORDERS_QUEUE,
  INVOICES_QUEUE,
  FISCAL_EVENTS_QUEUE,
  OPERATIONS_MAINTENANCE_QUEUE,
] as const;

export type OperationalQueueName = (typeof OPERATIONAL_QUEUE_NAMES)[number];

export const OPERATIONAL_JOB_NAMES = {
  PREPARE_MAGAZORD_ORDER: 'prepare-magazord-order',
  SYNC_ORDER_TO_BLING: 'sync-order-to-bling',
  PREPARE_BLING_INVOICE: 'prepare-bling-invoice',
  SYNC_INVOICE_TO_MAGAZORD: 'sync-invoice-to-magazord',
  PREPARE_FISCAL_EVENT: 'prepare-fiscal-event',
  SYNC_FISCAL_EVENT_TO_MAGAZORD: 'sync-fiscal-event-to-magazord',
  RETRY_FAILED_OPERATIONAL_JOB: 'retry-failed-operational-job',
  REPROCESS_ORDER: 'reprocess-order',
  REPROCESS_INVOICE: 'reprocess-invoice',
  REPROCESS_FISCAL_EVENT: 'reprocess-fiscal-event',
} as const;

export type OperationalJobName = (typeof OPERATIONAL_JOB_NAMES)[keyof typeof OPERATIONAL_JOB_NAMES];
