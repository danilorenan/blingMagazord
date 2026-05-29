import { createHash } from 'node:crypto';
import { CancellationEventType } from '@prisma/client';

const MAX_REASON_LENGTH = 500;

export function normalizeFiscalEventExternalId(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'bigint') {
    return null;
  }
  const normalized = String(value).trim();
  return normalized.length > 0 ? normalized : null;
}

export function normalizeFiscalEventType(value: unknown): CancellationEventType {
  const normalized = normalizeText(value)?.toLowerCase() ?? '';
  if (['cancelada', 'cancelado', 'canceled', 'cancelled', 'cancelamento'].includes(normalized)) {
    return 'INVOICE_CANCELED';
  }
  if (['rejeitada', 'rejeitado', 'rejected', 'rejeicao', 'rejeição'].includes(normalized)) {
    return 'INVOICE_REJECTED';
  }
  if (['denegada', 'denegado', 'denied', 'denegacao', 'denegação'].includes(normalized)) {
    return 'INVOICE_DENIED';
  }
  return 'UNKNOWN';
}

export function normalizeFiscalStatus(value: unknown): string {
  return normalizeFiscalEventType(value);
}

export function normalizeFiscalReason(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return sanitizeFiscalReason(normalizeText(value));
}

export function sanitizeFiscalReason(value: string | null): string | null {
  if (!value) return null;
  const withoutXml = value.replace(/<[^>]+>/g, '[xml]');
  const trimmed = withoutXml.replace(/\s+/g, ' ').trim();
  if (!trimmed) return null;
  return trimmed.slice(0, MAX_REASON_LENGTH);
}

export function normalizeFiscalEventDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const text = normalizeText(value);
  if (!text && !(value instanceof Date)) return null;
  const date = value instanceof Date ? value : new Date(text ?? '');
  return Number.isNaN(date.getTime()) ? null : date;
}

export function calculateFiscalEventSourceHash(value: unknown): string {
  const normalized = normalizeFiscalEventPayloadForHash(value);
  return createHash('sha256').update(stableStringify(normalized)).digest('hex');
}

export function normalizeFiscalEventPayloadForHash(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizeFiscalEventPayloadForHash);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([key]) => key.toLowerCase() !== 'xml')
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, item]) => [key, normalizeFiscalEventPayloadForHash(item)]),
  );
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

function normalizeText(value: unknown): string | null {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'bigint' || typeof value === 'boolean') {
    return String(value).trim();
  }
  return null;
}
