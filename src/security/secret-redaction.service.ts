import { Injectable } from '@nestjs/common';
import { SENSITIVE_FIELD_NAMES } from '../common/constants/sensitive-fields';

const MASK = '[REDACTED]';
const MAX_DEPTH = 20;

const sensitiveFragments = new Set<string>([
  ...SENSITIVE_FIELD_NAMES,
  'apikey',
  'x-api-key',
  'database_url',
  'connection_string',
  'encryption_key',
]);

@Injectable()
export class SecretRedactionService {
  redact<T>(value: T): T {
    return redactValue(value, 0, new WeakSet<object>()) as T;
  }
}

export function redactSensitiveData<T>(value: T): T {
  return redactValue(value, 0, new WeakSet<object>()) as T;
}

function redactValue(value: unknown, depth: number, seen: WeakSet<object>): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (depth > MAX_DEPTH) {
    return '[MAX_DEPTH]';
  }

  if (Array.isArray(value)) {
    if (seen.has(value)) {
      return '[CIRCULAR]';
    }

    seen.add(value);
    return value.map((item) => redactValue(item, depth + 1, seen));
  }

  if (isPlainObject(value)) {
    if (seen.has(value)) {
      return '[CIRCULAR]';
    }

    seen.add(value);

    return Object.fromEntries(
      Object.entries(value).map(([key, nestedValue]) => [
        key,
        isSensitiveKey(key) ? MASK : redactValue(nestedValue, depth + 1, seen),
      ]),
    );
  }

  return value;
}

function isSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase().replaceAll('-', '_');

  return [...sensitiveFragments].some((field) => normalized.includes(field.replaceAll('-', '_')));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && value.constructor === Object;
}
