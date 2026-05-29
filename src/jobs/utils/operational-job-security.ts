import { ValidationDomainError } from '../../common/errors/domain-errors';
import {
  assertNoSensitiveJobPayload,
  sanitizeJobError,
  sanitizeJobPayload,
} from './catalog-job-security';

const DEFAULT_MAX_PAYLOAD_BYTES = 65_536;
const xmlKeyPattern = /(^|[_-])(xml|nfe[_-]?xml|invoice[_-]?xml)([_-]|$)/i;

export { assertNoSensitiveJobPayload, sanitizeJobError, sanitizeJobPayload };

export function assertOperationalPayloadSafe(
  value: unknown,
  options: { rejectLargeXmlPayloads?: boolean; maxPayloadBytes?: number } = {},
): void {
  assertNoSensitiveJobPayload(value);

  const maxPayloadBytes = options.maxPayloadBytes ?? DEFAULT_MAX_PAYLOAD_BYTES;
  const payloadSize = byteLength(value);
  if (payloadSize > maxPayloadBytes) {
    throw new ValidationDomainError('Operational job payload is too large', {
      maxPayloadBytes,
      payloadBytes: payloadSize,
    });
  }

  if (options.rejectLargeXmlPayloads ?? true) {
    const xmlPaths = collectLargeXmlPaths(value, maxPayloadBytes);
    if (xmlPaths.length > 0) {
      throw new ValidationDomainError('Operational job payload contains large XML fields', {
        fields: xmlPaths.slice(0, 10),
      });
    }
  }
}

export function sanitizeOperationalJobPayload<T>(value: T): T {
  return sanitizeJobPayload(redactLargeXml(value));
}

function collectLargeXmlPaths(value: unknown, maxBytes: number, path = '$', found: string[] = []) {
  if (found.length >= 25 || value === null || value === undefined) {
    return found;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      collectLargeXmlPaths(item, maxBytes, `${path}[${String(index)}]`, found),
    );
    return found;
  }

  if (typeof value === 'object') {
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      const childPath = `${path}.${key}`;
      if (xmlKeyPattern.test(key) && typeof item === 'string' && Buffer.byteLength(item) > 2048) {
        found.push(childPath);
      }
      collectLargeXmlPaths(item, maxBytes, childPath, found);
    }
  }

  return found;
}

function redactLargeXml<T>(value: T): T {
  if (Array.isArray(value)) {
    const items = value as unknown[];
    return items.map((item) => redactLargeXml(item)) as T;
  }

  if (!value || typeof value !== 'object') {
    return value;
  }

  const record = value as Record<string, unknown>;
  const redacted = Object.keys(record).reduce<Record<string, unknown>>((acc, key) => {
    const item = record[key];
    if (xmlKeyPattern.test(key) && typeof item === 'string') {
      acc[key] = {
        redacted: true,
        reason: 'XML omitted from operational job payload',
        size: Buffer.byteLength(item),
      };
      return acc;
    }
    acc[key] = redactLargeXml(item);
    return acc;
  }, {});

  return redacted as T;
}

function byteLength(value: unknown): number {
  return Buffer.byteLength(JSON.stringify(value ?? null));
}
