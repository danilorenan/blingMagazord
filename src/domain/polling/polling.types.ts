import { z } from 'zod';

export const PollingModeSchema = z.enum(['MANUAL', 'SCHEDULED']);

export const MagazordOrderPollingInputSchema = z.object({
  mode: PollingModeSchema.optional().default('MANUAL'),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  updatedAfter: z.coerce.date().optional(),
  pageSize: z.coerce.number().int().positive().optional(),
  maxPages: z.coerce.number().int().positive().optional(),
  maxOrders: z.coerce.number().int().positive().optional(),
  enqueueSyncToBling: z.boolean().optional(),
  dryRun: z.boolean().optional(),
  fetchPreview: z.boolean().optional(),
});

export const BlingInvoicePollingInputSchema = z.object({
  mode: PollingModeSchema.default('MANUAL'),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  updatedAfter: z.coerce.date().optional(),
  pageSize: z.coerce.number().int().positive().optional(),
  maxPages: z.coerce.number().int().positive().optional(),
  maxInvoices: z.coerce.number().int().positive().optional(),
  enqueueSyncToMagazord: z.boolean().optional(),
  enqueueFiscalEvents: z.boolean().optional(),
  dryRun: z.boolean().optional().default(false),
  fetchPreview: z.boolean().optional().default(false),
});

export const PollingCursorResetInputSchema = z.object({
  lastFetchedUpdatedAt: z.coerce.date().nullable().optional(),
  cursorValue: z.string().trim().nullable().optional(),
  lastFetchedExternalId: z.string().trim().nullable().optional(),
  reason: z.string().trim().min(1).max(500),
});

export type PollingMode = z.infer<typeof PollingModeSchema>;
export type MagazordOrderPollingInput = z.input<typeof MagazordOrderPollingInputSchema>;
export type ParsedMagazordOrderPollingInput = z.output<typeof MagazordOrderPollingInputSchema>;
export type BlingInvoicePollingInput = z.input<typeof BlingInvoicePollingInputSchema>;
export type ParsedBlingInvoicePollingInput = z.output<typeof BlingInvoicePollingInputSchema>;
export type PollingCursorResetInput = z.infer<typeof PollingCursorResetInputSchema>;

export interface PollingWindow {
  windowStart: Date;
  windowEnd: Date;
  pageSize: number;
  maxPages: number;
  maxOrders: number;
  enqueueSyncToBling: boolean;
}

export interface MagazordOrderPollingResult {
  accountId: string;
  mode: PollingMode;
  dryRun: boolean;
  runId?: string;
  windowStart: string;
  windowEnd: string;
  cursorBefore?: string | null;
  cursorAfter?: string | null;
  fetchedCount: number;
  enqueuedCount: number;
  skippedCount: number;
  failedCount: number;
  pageCount: number;
  warnings: string[];
}

export interface BlingInvoicePollingResult {
  accountId: string;
  mode: PollingMode;
  dryRun: boolean;
  runId?: string;
  windowStart: string;
  windowEnd: string;
  cursorBefore: string | null;
  cursorAfter: string | null;
  fetchedCount: number;
  enqueuedCount: number;
  skippedCount: number;
  failedCount: number;
  pageCount: number;
  warnings: string[];
}
