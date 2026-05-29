import { createHash } from 'crypto';
import { ProductStockDataValidationError, ProductStockMissingError } from './product-stock.errors';

const SECRET_KEYS = new Set([
  'authorization',
  'access_token',
  'refresh_token',
  'client_secret',
  'magazordapitoken',
  'magazordapisecret',
  'token',
  'secret',
]);

export function normalizeStockQuantity(value: unknown): number {
  const normalized = parseStockValue(value);
  if (normalized === null) throw new ProductStockMissingError();
  if (normalized < 0) throw new ProductStockDataValidationError('Product stock cannot be negative');
  return normalized;
}

export function normalizeOptionalStockQuantity(value: unknown): number | null {
  const normalized = parseStockValue(value);
  if (normalized === null) return null;
  if (normalized < 0) throw new ProductStockDataValidationError('Product stock cannot be negative');
  return normalized;
}

export function normalizeWarehouseId(value?: string | number | null): string | null {
  if (value === undefined || value === null) return null;
  const normalized = String(value).trim();
  return normalized.length > 0 ? normalized : null;
}

export function compareStockValues(a: unknown, b: unknown): boolean {
  const left = normalizeOptionalStockQuantity(a);
  const right = normalizeOptionalStockQuantity(b);
  if (left === null || right === null) return left === right;
  return Math.abs(left - right) < 0.0001;
}

export function calculateStockSourceHash(value: unknown): string {
  return createHash('sha256')
    .update(JSON.stringify(normalizeStockPayloadForHash(value)))
    .digest('hex');
}

export function normalizeStockPayloadForHash(value: unknown): unknown {
  return sortAndRedact(value);
}

function parseStockValue(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value === 'number') {
    if (!Number.isFinite(value))
      throw new ProductStockDataValidationError('Product stock must be finite');
    return roundStock(value);
  }
  if (typeof value !== 'string') {
    throw new ProductStockDataValidationError('Product stock must be a number');
  }

  const trimmed = value.trim();
  if (!trimmed) return null;
  const sanitized = trimmed
    .replace(/\s/g, '')
    .replace(/[^\d,.-]/g, '')
    .replace(',', '.');
  const parsed = Number(sanitized);
  if (!Number.isFinite(parsed))
    throw new ProductStockDataValidationError('Product stock must be finite');
  return roundStock(parsed);
}

function roundStock(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function sortAndRedact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortAndRedact);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => [
        key,
        SECRET_KEYS.has(key.toLowerCase().replace(/[_-]/g, ''))
          ? '[REDACTED]'
          : sortAndRedact(item),
      ]),
  );
}
