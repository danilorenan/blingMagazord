export function isProductionReadinessAcceptable(value: unknown): boolean {
  const typed = findProductionReadinessReport(value);
  if (!typed) return false;
  const fail = numericValue(typed.summary?.fail, countChecks(typed.checks, 'FAIL'));
  const critical = numericValue(typed.summary?.critical, countCriticalFailures(typed.checks));
  const overallStatus = typed.overallStatus?.toUpperCase();
  return (
    Number.isFinite(fail) &&
    Number.isFinite(critical) &&
    critical === 0 &&
    fail === 0 &&
    blockersLength(typed.blockers) === 0 &&
    overallStatus !== 'NOT_READY'
  );
}

function findProductionReadinessReport(
  value: unknown,
  depth = 0,
): {
  summary?: { critical?: unknown; fail?: unknown };
  overallStatus?: string;
  blockers?: unknown;
  checks?: unknown;
} | null {
  if (depth > 4 || value == null || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  const typed = value as Record<string, unknown>;
  if ('summary' in typed || 'overallStatus' in typed || 'blockers' in typed || 'checks' in typed) {
    return typed;
  }
  for (const key of [
    'data',
    'result',
    'payload',
    'report',
    'productionReadiness',
    'productionReadinessReport',
  ]) {
    const nested = findProductionReadinessReport(typed[key], depth + 1);
    if (nested) return nested;
  }
  return null;
}

function blockersLength(value: unknown): number {
  return Array.isArray(value) ? value.length : 0;
}

function numericValue(value: unknown, fallback: number): number {
  const numeric = value == null ? fallback : Number(value);
  return Number.isFinite(numeric) ? numeric : Number.NaN;
}

function countChecks(value: unknown, status: string): number {
  if (!Array.isArray(value)) return 0;
  return value.filter((check) => (check as { status?: unknown }).status === status).length;
}

function countCriticalFailures(value: unknown): number {
  if (!Array.isArray(value)) return 0;
  return value.filter((check) => {
    const typed = check as { severity?: unknown; status?: unknown };
    return typed.severity === 'CRITICAL' && typed.status === 'FAIL';
  }).length;
}
