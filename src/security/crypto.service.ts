import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { AppConfigService } from '../config/app-config.service';
import { SecretDecryptionError } from '../common/errors/domain-errors';
import { EncryptedSecret } from './types';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH_BYTES = 12;

@Injectable()
export class CryptoService {
  private readonly key: Buffer;
  private readonly version: string;

  constructor(config: AppConfigService) {
    this.key = resolveEncryptionKey(config.encryptionKey, config.environment);
    this.version = config.encryptionKeyVersion;
  }

  encryptPlainText(plainText: string): EncryptedSecret {
    const iv = randomBytes(IV_LENGTH_BYTES);
    const cipher = createCipheriv(ALGORITHM, this.key, iv);
    const ciphertext = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();

    return {
      version: this.version,
      algorithm: ALGORITHM,
      iv: iv.toString('base64'),
      authTag: authTag.toString('base64'),
      ciphertext: ciphertext.toString('base64'),
    };
  }

  decryptToPlainText(secret: EncryptedSecret): string {
    try {
      const decipher = createDecipheriv(ALGORITHM, this.key, Buffer.from(secret.iv, 'base64'));
      decipher.setAuthTag(Buffer.from(secret.authTag, 'base64'));

      return Buffer.concat([
        decipher.update(Buffer.from(secret.ciphertext, 'base64')),
        decipher.final(),
      ]).toString('utf8');
    } catch {
      throw new SecretDecryptionError();
    }
  }

  encryptJson(value: unknown): EncryptedSecret {
    return this.encryptPlainText(JSON.stringify(value));
  }

  decryptJson<T>(secret: EncryptedSecret, validator?: (value: unknown) => T): T {
    const value = JSON.parse(this.decryptToPlainText(secret)) as unknown;
    return validator ? validator(value) : (value as T);
  }

  isEncryptedPayload(value: unknown): value is EncryptedSecret {
    if (typeof value === 'string') {
      return this.isEncryptedPayload(parseJsonSafely(value));
    }

    if (!isRecord(value)) {
      return false;
    }

    return (
      value.version === this.version &&
      value.algorithm === ALGORITHM &&
      typeof value.iv === 'string' &&
      typeof value.authTag === 'string' &&
      typeof value.ciphertext === 'string'
    );
  }
}

function resolveEncryptionKey(encryptionKey: string | undefined, environment: string): Buffer {
  if (encryptionKey?.startsWith('base64:')) {
    return Buffer.from(encryptionKey.slice('base64:'.length), 'base64');
  }

  if (environment === 'development' || environment === 'test') {
    process.emitWarning(
      'Using development fallback encryption key. Set ENCRYPTION_KEY for runtime validation.',
      { code: 'DEVELOPMENT_ENCRYPTION_KEY_FALLBACK' },
    );
    return createHash('sha256').update('bling-magazord-development-only-key').digest();
  }

  throw new Error('ENCRYPTION_KEY is required');
}

function parseJsonSafely(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
