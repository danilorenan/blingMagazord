import { createHash } from 'crypto';
import { ProductPriceDataValidationError, ProductPriceMissingError } from './product-price.errors';

export function normalizePriceValue(value: unknown): number {
  const parsed = parsePrice(value);
  if (parsed === null) throw new ProductPriceMissingError();
  if (parsed < 0) throw new ProductPriceDataValidationError('Product price cannot be negative');
  return parsed;
}

export function normalizeOptionalPriceValue(value: unknown): number | null {
  if (value === undefined || value === null) return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  return normalizePriceValue(value);
}

export function normalizeCurrency(value?: string): string {
  const currency = (value ?? 'BRL').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new ProductPriceDataValidationError('Currency must be a 3-letter code');
  }
  return currency;
}

export function comparePriceValues(
  a: number | null | undefined,
  b: number | null | undefined,
): boolean {
  if (a === null || a === undefined || b === null || b === undefined) return a == null && b == null;
  return toCents(a) === toCents(b);
}

export function calculatePriceSourceHash(value: unknown): string {
  return createHash('sha256')
    .update(stableStringify(normalizePricePayloadForHash(value)))
    .digest('hex');
}

export function normalizePricePayloadForHash(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizePricePayloadForHash);
  if (!isRecord(value)) return typeof value === 'number' ? toFixedPrice(value) : value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(
        ([key]) =>
          !['token', 'secret', 'authorization', 'access_token'].includes(key.toLowerCase()),
      )
      .map(([key, entryValue]) => [key, normalizePricePayloadForHash(entryValue)]),
  );
}

function parsePrice(value: unknown): number | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value))
      throw new ProductPriceDataValidationError('Product price must be numeric');
    return toFixedPrice(value);
  }
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const sanitized = trimmed
    .replace(/[^\d,.-]/g, '')
    .replace(/\.(?=\d{3}(?:\D|$))/g, '')
    .replace(',', '.');
  const parsed = Number(sanitized);
  if (!Number.isFinite(parsed))
    throw new ProductPriceDataValidationError('Product price must be numeric');
  return toFixedPrice(parsed);
}

function toFixedPrice(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function toCents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100);
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (!isRecord(value)) return JSON.stringify(value);
  return `{${Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
    .join(',')}}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
