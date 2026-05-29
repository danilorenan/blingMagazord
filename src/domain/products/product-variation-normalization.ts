import { createHash } from 'node:crypto';
import { normalizeCatalogName } from '../catalog/catalog-normalization';

export interface NormalizedVariationAttribute {
  name: string;
  normalizedName: string;
  value: string;
  normalizedValue: string;
  rawValue: unknown;
}

export function normalizeVariationSku(value: string): string {
  const sku = value.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  if (sku.length === 0) {
    throw new Error('Variation SKU cannot be empty');
  }
  return sku;
}

export function normalizeVariationName(
  parentName: string,
  variationName?: string,
  attributes: Record<string, unknown> = {},
): string {
  const explicit = variationName
    ?.replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (explicit) {
    return explicit;
  }
  const summary = buildVariationOptionSummary(
    Object.entries(attributes).map(([name, value]) => ({
      name,
      normalizedName: normalizeVariationAttributeName(name),
      value: normalizeVariationAttributeValue(value),
      normalizedValue: normalizeCatalogName(normalizeVariationAttributeValue(value)),
      rawValue: value,
    })),
  );
  const generated = [parentName, summary].filter(Boolean).join(' - ').trim();
  if (!generated) {
    throw new Error('Variation name cannot be empty');
  }
  return generated;
}

export function normalizeVariationAttributes(raw: unknown): NormalizedVariationAttribute[] {
  const entries = extractAttributeEntries(raw);
  return entries
    .map(([name, value]) => {
      const cleanName = name.trim();
      if (!cleanName) {
        return undefined;
      }
      const normalizedValue = normalizeVariationAttributeValue(value);
      if (!normalizedValue) {
        return undefined;
      }
      return {
        name: cleanName,
        normalizedName: normalizeVariationAttributeName(cleanName),
        value: normalizedValue,
        normalizedValue: normalizeCatalogName(normalizedValue),
        rawValue: value,
      };
    })
    .filter((value): value is NormalizedVariationAttribute => value !== undefined);
}

export function normalizeVariationAttributeName(value: string): string {
  return normalizeCatalogName(value);
}

export function normalizeVariationAttributeValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'string') {
    return value
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value)
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return '';
}

export function buildVariationOptionSummary(attributes: NormalizedVariationAttribute[]): string {
  return [...attributes]
    .sort((left, right) => left.normalizedName.localeCompare(right.normalizedName))
    .map((attribute) => `${attribute.name}=${attribute.value}`)
    .join(' / ');
}

export function calculateVariationSourceHash(value: unknown): string {
  return createHash('sha256')
    .update(stableStringify(stripSensitive(value)))
    .digest('hex');
}

function extractAttributeEntries(raw: unknown): [string, unknown][] {
  if (!raw) {
    return [];
  }
  if (Array.isArray(raw)) {
    return raw.flatMap((item) => {
      if (!isRecord(item)) {
        return [];
      }
      const name = item.name ?? item.nome ?? item.chave ?? item.key;
      const value = item.value ?? item.valor ?? item.opcao ?? item.option;
      return typeof name === 'string' ? [[name, value]] : [];
    });
  }
  if (isRecord(raw)) {
    return Object.entries(raw);
  }
  if (typeof raw === 'string') {
    return raw
      .split(/[;/|]/)
      .map((part) => part.split(/[:=]/))
      .filter((parts): parts is [string, string] => parts.length >= 2)
      .map(([name, value]) => [name.trim(), value.trim()]);
  }
  return [];
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(',')}}`;
}

function stripSensitive(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(stripSensitive);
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
