import { createHash } from 'crypto';
import { maskSensitiveData } from '../../common/utils/mask-sensitive-data';

const XML_PATTERNS = ['<?xml', '<nfeProc', '<NFe', '<infNFe'];

export function safeErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return safeText(error.message);
  }
  return safeText(String(error));
}

export function safeText(value: string, maxLength = 500): string {
  let output = value;
  for (const pattern of XML_PATTERNS) {
    if (output.includes(pattern)) {
      output = '[REDACTED_XML]';
      break;
    }
  }
  const masked = maskSensitiveData({ value: output }) as { value?: unknown };
  output = typeof masked.value === 'string' ? masked.value : '[REDACTED]';
  return output.length > maxLength ? `${output.slice(0, maxLength)}...` : output;
}

export function safeBooleanMetadata(value: boolean): boolean {
  return value;
}

export function hashSafeId(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 16);
}

export function decodedBase64ByteLength(value: string | undefined): number {
  if (!value?.startsWith('base64:')) {
    return 0;
  }
  try {
    return Buffer.from(value.slice('base64:'.length), 'base64').length;
  } catch {
    return 0;
  }
}
