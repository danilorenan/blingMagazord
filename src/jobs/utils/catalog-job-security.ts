import { ValidationDomainError } from '../../common/errors/domain-errors';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';

const sensitiveKeyPattern =
  /(^|[_-])(authorization|access[_-]?token|refresh[_-]?token|client[_-]?secret|api[_-]?key|api[_-]?secret|token|secret|password|encrypted)([_-]|$)/i;

const sensitiveValuePattern = /\bBearer\s+[a-z0-9._~+/=-]+/i;

export function assertNoSensitiveJobPayload(value: unknown): void {
  const paths = collectSensitivePaths(value);
  if (paths.length > 0) {
    throw new ValidationDomainError('Job payload contains sensitive fields', {
      fields: paths.slice(0, 10),
    });
  }
}

export function sanitizeJobPayload<T>(value: T): T {
  return maskSensitiveData(value);
}

export function sanitizeJobError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return maskSensitiveData(message).slice(0, 500);
}

function collectSensitivePaths(value: unknown, path = '$', found: string[] = []): string[] {
  if (found.length >= 25 || value === null || value === undefined) {
    return found;
  }

  if (typeof value === 'string') {
    if (sensitiveValuePattern.test(value)) {
      found.push(path);
    }
    return found;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => collectSensitivePaths(item, `${path}[${String(index)}]`, found));
    return found;
  }

  if (typeof value === 'object') {
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      const childPath = `${path}.${key}`;
      if (sensitiveKeyPattern.test(key)) {
        found.push(childPath);
      }
      collectSensitivePaths(item, childPath, found);
    }
  }

  return found;
}
