import { z } from 'zod';

export const ObservabilityStatusSchema = z.enum(['OK', 'DEGRADED', 'ERROR', 'UNKNOWN']);
export const ObservabilitySeveritySchema = z.enum(['INFO', 'WARNING', 'ERROR', 'CRITICAL']);

export const QueueStatusSchema = z
  .object({
    queueName: z.string(),
    group: z.enum(['catalog', 'operational']),
    waiting: z.number(),
    active: z.number(),
    completed: z.number(),
    failed: z.number(),
    delayed: z.number(),
    paused: z.number(),
    isPaused: z.boolean(),
    warnings: z.array(z.string()),
  })
  .loose();

export const PollingObservabilitySchema = z
  .object({
    cursors: z.array(z.record(z.string(), z.unknown())),
    recentRuns: z.array(z.record(z.string(), z.unknown())),
    staleCursors: z.number(),
    warnings: z.array(z.string()),
  })
  .loose();

export const SyncObservabilitySchema = z.record(z.string(), z.unknown());

export const ObservabilityErrorSchema = z
  .object({
    id: z.string(),
    source: z.string(),
    entityType: z.string(),
    message: z.string(),
    occurredAt: z.string(),
  })
  .loose();

export const ObservabilityAlertSchema = z
  .object({
    id: z.string(),
    severity: ObservabilitySeveritySchema,
    code: z.string(),
    title: z.string(),
    message: z.string(),
    source: z.string(),
    createdAt: z.string(),
    nextRecommendedAction: z.string(),
  })
  .loose();

export const HomologationReadinessSchema = z
  .object({
    accountId: z.string(),
    ready: z.boolean(),
    warnings: z.array(z.string()),
    blockers: z.array(z.string()),
    nextRecommendedAction: z.string(),
  })
  .loose();

export const OperationalStatusSchema = z.record(z.string(), z.unknown());
export const AccountOperationalStatusSchema = z.record(z.string(), z.unknown());
