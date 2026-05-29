import { createHash } from 'node:crypto';

export function normalizeSku(value: string): string {
  const sku = value.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  if (sku.length === 0) {
    throw new Error('SKU cannot be empty');
  }
  return sku;
}

export function normalizeProductName(value: string): string {
  const name = value
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (name.length === 0) {
    throw new Error('Product name cannot be empty');
  }
  return name;
}

export function normalizeEan(value?: string | number | null): string | null {
  const digits = onlyDigits(value);
  return digits && [8, 12, 13, 14].includes(digits.length) ? digits : null;
}

export function normalizeNcm(value?: string | number | null): string | null {
  const digits = onlyDigits(value);
  return digits?.length === 8 ? digits : null;
}

export function normalizeCest(value?: string | number | null): string | null {
  const digits = onlyDigits(value);
  return digits && digits.length >= 6 && digits.length <= 9 ? digits : null;
}

export function normalizeWeight(value?: number | string | null): number | null {
  return normalizeNonNegativeNumber(value, 'Weight cannot be negative');
}

export function normalizeDimension(value?: number | string | null): number | null {
  return normalizeNonNegativeNumber(value, 'Dimension cannot be negative');
}

export function normalizePrice(value?: number | string | null): number | null {
  return normalizeNonNegativeNumber(value, 'Price cannot be negative');
}

export function calculateProductSourceHash(value: unknown): string {
  return createHash('sha256')
    .update(stableStringify(stripSensitive(value)))
    .digest('hex');
}

function onlyDigits(value?: string | number | null): string | null {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const digits = String(value).replace(/\D/g, '');
  return digits.length > 0 ? digits : null;
}

function normalizeNonNegativeNumber(
  value: number | string | null | undefined,
  message: string,
): number | null {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const parsed = typeof value === 'number' ? value : Number(value.replace(',', '.'));
  if (!Number.isFinite(parsed)) {
    return null;
  }
  if (parsed < 0) {
    throw new Error(message);
  }
  return parsed;
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(',')}}`;
}

function stripSensitive(value: unknown): unknown {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(stripSensitive);
  }
  const output: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    const normalizedKey = key.toLowerCase();
    if (
      normalizedKey.includes('token') ||
      normalizedKey.includes('secret') ||
      normalizedKey.includes('authorization')
    ) {
      continue;
    }
    output[key] = stripSensitive(entry);
  }
  return output;
}
