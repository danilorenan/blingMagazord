import { createHash } from 'node:crypto';

export function normalizeCatalogName(value: string): string {
  const normalized = removeAccents(value)
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s._/-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (normalized.length === 0) {
    throw new Error('Catalog name cannot be empty');
  }

  return normalized;
}

export function normalizeAttributeName(value: string): string {
  return normalizeCatalogName(value);
}

export function buildCategoryPath(parts: string[]): string {
  if (parts.length === 0) {
    throw new Error('Category path must contain at least one part');
  }

  return parts.map(normalizeCatalogName).join('/');
}

export function normalizeCategoryPath(value: string | string[]): string {
  if (Array.isArray(value)) {
    return buildCategoryPath(value);
  }

  const parts = value
    .split(/>|\/|\\/g)
    .map((part) => part.trim())
    .filter(Boolean);

  return buildCategoryPath(parts);
}

export function calculateCatalogHash(value: unknown): string {
  return createHash('sha256')
    .update(stableStringify(stripSensitive(value)))
    .digest('hex');
}

function removeAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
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
      normalizedKey.includes('password') ||
      normalizedKey.includes('authorization')
    ) {
      continue;
    }

    output[key] = stripSensitive(entry);
  }

  return output;
}
