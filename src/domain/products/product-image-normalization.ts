import { createHash } from 'crypto';
import {
  ProductImageDataValidationError,
  ProductImageInvalidUrlError,
  ProductImageUrlMissingError,
} from './product-image.errors';

const invisibleCharsRegex = /[\u200B-\u200D\uFEFF]/g;
const imageExtensions = new Map([
  ['jpg', 'image/jpeg'],
  ['jpeg', 'image/jpeg'],
  ['png', 'image/png'],
  ['webp', 'image/webp'],
  ['gif', 'image/gif'],
]);
const sensitiveQueryKeys = new Set([
  'token',
  'access_token',
  'api_key',
  'apikey',
  'key',
  'signature',
  'secret',
  'password',
  'auth',
  'awsaccesskeyid',
  'expires',
  'x-amz-algorithm',
  'x-amz-credential',
  'x-amz-date',
  'x-amz-expires',
  'x-amz-security-token',
  'x-amz-signature',
  'x-amz-signedheaders',
]);

export function normalizeImageUrl(value: string): string {
  const trimmed = value.replace(invisibleCharsRegex, '').trim();
  if (!trimmed) throw new ProductImageUrlMissingError();

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ProductImageInvalidUrlError();
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new ProductImageInvalidUrlError();
  }
  if (parsed.username || parsed.password) {
    throw new ProductImageInvalidUrlError();
  }

  return parsed.toString();
}

export function validateImageUrl(value: string): boolean {
  try {
    normalizeImageUrl(value);
    return true;
  } catch {
    return false;
  }
}

export function inferImageFileExtension(url: string): string | null {
  const pathname = safeUrl(url)?.pathname ?? '';
  const extension = pathname.split('.').pop()?.toLowerCase();
  return extension && imageExtensions.has(extension) ? extension : null;
}

export function inferImageMimeType(url: string): string | null {
  const extension = inferImageFileExtension(url);
  return extension ? (imageExtensions.get(extension) ?? null) : null;
}

export function normalizeImageAltText(value?: string): string | null {
  const normalized = value?.replace(invisibleCharsRegex, '').trim().replace(/\s+/g, ' ');
  if (!normalized) return null;
  return normalized;
}

export function normalizeImagePosition(value?: number | string, fallback = 0): number {
  const candidate = value ?? fallback;
  const parsed = typeof candidate === 'string' ? Number.parseInt(candidate.trim(), 10) : candidate;
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new ProductImageDataValidationError('Product image position must be non-negative');
  }
  return parsed;
}

export function normalizeIsPrimary(value: unknown, position: number): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  if (typeof value === 'string') {
    return ['true', '1', 'sim', 's', 'principal', 'primary'].includes(value.trim().toLowerCase());
  }
  return position === 0;
}

export function calculateImageSourceHash(value: unknown): string {
  return createHash('sha256')
    .update(stableStringify(stripSensitive(value)))
    .digest('hex');
}

export function sanitizeImageUrlForLogs(url: string): string {
  const parsed = safeUrl(url);
  if (!parsed) return '[invalid-url]';
  for (const key of Array.from(parsed.searchParams.keys())) {
    if (sensitiveQueryKeys.has(key.toLowerCase())) {
      parsed.searchParams.set(key, '[REDACTED]');
    }
  }
  return parsed.toString();
}

function safeUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

function stripSensitive(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripSensitive);
  if (!isRecord(value)) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !sensitiveQueryKeys.has(key.toLowerCase()))
      .map(([key, entryValue]) => [key, stripSensitive(entryValue)]),
  );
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
