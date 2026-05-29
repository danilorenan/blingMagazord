import { createHash } from 'crypto';
import { ApplicationError } from '../../common/errors/application-error';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';

const XML_PATTERN = /<\s*(nfeProc|NFe|infNFe|cteProc|xml)[\s>]/i;
const SECRET_PATTERN =
  /(access_token|refresh_token|client_secret|authorization|bearer|x-admin-api-key|api key|encrypted|magazordApiToken|magazordApiSecret)/i;

export function sanitizePilotData<T>(value: T): T {
  return maskSensitiveData(redactXml(value)) as T;
}

export function assertSafePilotText(value: unknown): void {
  const serialized = JSON.stringify(value ?? {});
  if (
    serialized.length > 65_536 ||
    SECRET_PATTERN.test(serialized) ||
    XML_PATTERN.test(serialized)
  ) {
    throw new Error('REAL_PILOT_UNSAFE_PAYLOAD');
  }
}

export function safeErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const details = error instanceof ApplicationError ? error.details : undefined;
  const suffix = details ? ` | details=${JSON.stringify(sanitizePilotData(details))}` : '';
  return sanitizePilotData(`${message}${suffix}`).slice(0, 2000);
}

export function hashSafe(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function redactXml(value: unknown): unknown {
  if (typeof value === 'string') {
    return XML_PATTERN.test(value) ? '[xml-redacted]' : value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactXml(item));
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).map(([key, item]) => [
      key,
      key.toLowerCase().includes('xml') ? '[xml-redacted]' : redactXml(item),
    ]);
    return Object.fromEntries(entries);
  }
  return value;
}
