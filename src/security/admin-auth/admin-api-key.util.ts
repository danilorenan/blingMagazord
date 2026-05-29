import { createHash, timingSafeEqual } from 'node:crypto';
import { AdminAuthNotConfiguredError } from './admin-auth.errors';

const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/i;

export function hashAdminApiKey(plain: string): string {
  if (plain.length === 0) {
    throw new AdminAuthNotConfiguredError('Admin API key cannot be empty');
  }

  return `sha256:${createHash('sha256').update(plain).digest('hex')}`;
}

export function normalizeAdminApiKeyHash(hash: string): string {
  const trimmed = hash.trim();
  const value = trimmed.toLowerCase().startsWith('sha256:')
    ? trimmed.slice('sha256:'.length)
    : trimmed;

  if (!SHA256_HEX_PATTERN.test(value)) {
    throw new AdminAuthNotConfiguredError(
      'ADMIN_AUTH_API_KEY_HASH must be sha256:<hex> or a SHA-256 hex value',
    );
  }

  return value.toLowerCase();
}

export function verifyAdminApiKey(plain: string, expectedHash: string): boolean {
  if (plain.length === 0 || expectedHash.trim().length === 0) {
    return false;
  }

  try {
    const expected = Buffer.from(normalizeAdminApiKeyHash(expectedHash), 'hex');
    const actual = Buffer.from(createHash('sha256').update(plain).digest('hex'), 'hex');

    if (actual.length !== expected.length) {
      return false;
    }

    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function maskAdminApiKey(value: string): string {
  if (value.length === 0) {
    return '[EMPTY]';
  }

  return '[REDACTED_ADMIN_API_KEY]';
}
