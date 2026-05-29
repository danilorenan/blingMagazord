import { createHash } from 'node:crypto';
import { OrderDataValidationError } from './order.errors';

export type DocumentType = 'CPF' | 'CNPJ' | 'UNKNOWN';

export function normalizeOrderExternalId(value: unknown): string {
  const normalized = stringValue(value);
  if (!normalized) throw new OrderDataValidationError('Order external id is required');
  return normalized;
}

export function normalizeOrderNumber(value: unknown): string | null {
  return stringValue(value);
}

export function normalizeOrderStatus(value: unknown): string {
  const normalized = stringValue(value)?.toUpperCase() ?? 'UNKNOWN';
  if (['CANCELADO', 'CANCELADA', 'CANCELLED', 'CANCELED'].includes(normalized)) {
    return 'CANCELLED';
  }
  return normalized;
}

export function normalizeCustomerName(value: unknown): string {
  const normalized = stringValue(value);
  return normalized ?? 'Cliente sem nome';
}

export function normalizeDocument(value: unknown): string | null {
  const normalized = stringValue(value)?.replace(/\D/g, '') ?? null;
  return normalized && normalized.length > 0 ? normalized : null;
}

export function detectDocumentType(document: string | null): DocumentType {
  if (!document) return 'UNKNOWN';
  if (document.length === 11) return 'CPF';
  if (document.length === 14) return 'CNPJ';
  return 'UNKNOWN';
}

export function normalizeEmail(value: unknown): string | null {
  const normalized = stringValue(value)?.toLowerCase() ?? null;
  if (!normalized) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) ? normalized : null;
}

export function normalizePhone(value: unknown): string | null {
  const normalized = stringValue(value)?.replace(/\D/g, '') ?? null;
  return normalized && normalized.length > 0 ? normalized : null;
}

export function normalizePostalCode(value: unknown): string | null {
  const normalized = stringValue(value)?.replace(/\D/g, '') ?? null;
  return normalized && normalized.length > 0 ? normalized : null;
}

export function normalizeAddressText(value: unknown): string | null {
  return stringValue(value);
}

export function normalizeState(value: unknown): string | null {
  const normalized = stringValue(value)?.toUpperCase() ?? null;
  return normalized && /^[A-Z]{2}$/.test(normalized) ? normalized : null;
}

export function normalizeOrderMoney(value: unknown): number {
  const normalized = normalizeOptionalOrderMoney(value);
  if (normalized === null) throw new OrderDataValidationError('Order money value is required');
  return normalized;
}

export function normalizeOptionalOrderMoney(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const numeric = typeof value === 'number' ? value : Number(normalizeNumericString(value));
  if (!Number.isFinite(numeric) || numeric < 0) {
    throw new OrderDataValidationError('Order money value must be non-negative');
  }
  return Math.round(numeric * 100) / 100;
}

function normalizeNumericString(value: unknown): string {
  if (!['string', 'number', 'boolean'].includes(typeof value)) return 'NaN';
  const stripped = String(value)
    .trim()
    .replace(/[R$\s]/g, '');
  if (stripped.includes(',')) return stripped.replace(/\./g, '').replace(',', '.');
  return stripped;
}

export function normalizeOrderQuantity(value: unknown): number {
  const numeric =
    typeof value === 'number' ? value : Number(String(value).trim().replace(',', '.'));
  if (!Number.isFinite(numeric) || numeric <= 0) {
    throw new OrderDataValidationError('Order item quantity must be greater than zero');
  }
  return Math.round(numeric * 10000) / 10000;
}

export function calculateOrderSourceHash(value: unknown): string {
  return createHash('sha256')
    .update(JSON.stringify(stable(value)))
    .digest('hex');
}

export function compareOrderTotals(input: {
  items: { total: number }[];
  shippingAmount: number;
  discountAmount: number;
  totalAmount: number;
}): string[] {
  const itemsTotal = input.items.reduce((sum, item) => sum + item.total, 0);
  const expected =
    Math.round((itemsTotal + input.shippingAmount - input.discountAmount) * 100) / 100;
  return Math.abs(expected - input.totalAmount) > 0.01
    ? [`ORDER_TOTAL_DIVERGENCE expected=${String(expected)} actual=${String(input.totalAmount)}`]
    : [];
}

function stringValue(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const normalized =
    typeof value === 'string'
      ? value.trim().replace(/[\u200B-\u200D\uFEFF]/g, '')
      : typeof value === 'number' || typeof value === 'boolean'
        ? String(value)
        : '';
  return normalized.length > 0 ? normalized : null;
}

function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, entry]) => [key, stable(entry)]),
    );
  }
  return value;
}
