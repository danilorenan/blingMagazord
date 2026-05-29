import { z } from 'zod';

export const ProductionReadinessCheckStatusSchema = z.enum(['PASS', 'WARNING', 'FAIL', 'SKIPPED']);

export const ProductionReadinessSeveritySchema = z.enum(['INFO', 'WARNING', 'ERROR', 'CRITICAL']);

export const ProductionReadinessCategorySchema = z.enum([
  'ENVIRONMENT',
  'SECURITY',
  'DATABASE',
  'REDIS',
  'QUEUES',
  'BACKUP',
  'MIGRATIONS',
  'FLAGS',
  'OBSERVABILITY',
  'RECONCILIATION',
  'HOMOLOGATION',
  'DEPLOY',
]);

export const ProductionReadinessCheckSchema = z.object({
  id: z.string(),
  category: ProductionReadinessCategorySchema,
  code: z.string(),
  status: ProductionReadinessCheckStatusSchema,
  severity: ProductionReadinessSeveritySchema,
  title: z.string(),
  message: z.string(),
  nextRecommendedAction: z.string(),
  safeMetadata: z.record(z.string(), z.unknown()).optional(),
  docsReference: z.string().optional(),
});

export const ProductionReadinessReportSchema = z.object({
  generatedAt: z.string(),
  environment: z.string(),
  overallStatus: z.enum(['READY', 'READY_WITH_WARNINGS', 'NOT_READY']),
  summary: z.object({
    pass: z.number(),
    warning: z.number(),
    fail: z.number(),
    skipped: z.number(),
    critical: z.number(),
  }),
  checks: z.array(ProductionReadinessCheckSchema),
  blockers: z.array(z.string()),
  warnings: z.array(z.string()),
  nextRecommendedActions: z.array(z.string()),
});
