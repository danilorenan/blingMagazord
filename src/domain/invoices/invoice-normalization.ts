import { createHash } from 'node:crypto';
import { CanonicalInvoiceStatus } from './canonical-invoice.schema';
import { InvoiceDataValidationError } from './invoice.errors';

export function normalizeInvoiceExternalId(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') {
    const normalized = String(value).trim();
    if (normalized.length > 0) return normalized;
  }
  throw new InvoiceDataValidationError('Invoice external id is required');
}

export function normalizeAccessKey(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  const digits = stringFromUnknown(value).replace(/\D/g, '');
  return digits.length === 44 ? digits : null;
}

export function normalizeInvoiceNumber(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  const normalized = stringFromUnknown(value).trim();
  return normalized.length > 0 ? normalized : null;
}

export function normalizeInvoiceSeries(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  const normalized = stringFromUnknown(value).trim();
  return normalized.length > 0 ? normalized : null;
}

export function normalizeInvoiceStatus(value: unknown): CanonicalInvoiceStatus {
  const normalized = stringFromUnknown(value).trim().toUpperCase();
  if (['AUTORIZADA', 'AUTORIZADO', 'AUTHORIZED'].includes(normalized)) return 'AUTHORIZED';
  if (['EMITIDA', 'EMITIDO', 'ISSUED'].includes(normalized)) return 'ISSUED';
  if (['CANCELADA', 'CANCELADO', 'CANCELED', 'CANCELLED'].includes(normalized)) return 'CANCELED';
  if (['REJEITADA', 'REJEITADO', 'REJECTED'].includes(normalized)) return 'REJECTED';
  if (['DENEGADA', 'DENEGADO', 'DENIED'].includes(normalized)) return 'DENIED';
  if (['PROCESSANDO', 'PROCESSING', 'PENDENTE', 'WAITING'].includes(normalized)) {
    return 'PROCESSING';
  }
  return 'UNKNOWN';
}

export function normalizeInvoiceDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const date = new Date(value instanceof Date ? value.toISOString() : stringFromUnknown(value));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function normalizeInvoiceMoney(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const text =
    typeof value === 'number'
      ? String(value)
      : stringFromUnknown(value)
          .trim()
          .replace(/\s/g, '')
          .replace(/^R\$/i, '')
          .replace(/\.(?=\d{3}(?:\D|$))/g, '')
          .replace(',', '.');
  const parsed = Number(text);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new InvoiceDataValidationError('Invoice amount must be non-negative');
  }
  return Math.round(parsed * 100) / 100;
}

export function normalizeInvoiceXml(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const xml = typeof value === 'string' ? value.trim() : '';
  return xml.length > 0 ? xml : null;
}

export function calculateXmlHash(xml: string | null): string | null {
  return xml ? createHash('sha256').update(xml).digest('hex') : null;
}

export function calculateInvoiceSourceHash(value: unknown): string {
  return createHash('sha256')
    .update(JSON.stringify(normalizeForHash(value)))
    .digest('hex');
}

export function sanitizeInvoiceXmlForLogs(xml: string | null): string | null {
  if (!xml) return null;
  const firstTag = /<([A-Za-z0-9:_-]+)/.exec(xml)?.[0] ?? '<xml';
  return `${firstTag}... [xml redacted, ${String(xml.length)} chars]`;
}

function normalizeForHash(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizeForHash);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => key.toLowerCase() !== 'xml')
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, normalizeForHash(item)]),
    );
  }
  return value;
}

function stringFromUnknown(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return '';
}
