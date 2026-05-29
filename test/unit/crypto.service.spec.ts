import { CryptoService } from '../../src/security/crypto.service';

const config = {
  encryptionKey: 'base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  encryptionKeyVersion: 'v1',
  environment: 'test',
};

describe('CryptoService', () => {
  const service = new CryptoService(config as never);

  it('encrypts and decrypts a string', () => {
    const encrypted = service.encryptPlainText('secret-value');

    expect(service.decryptToPlainText(encrypted)).toBe('secret-value');
  });

  it('encrypts and decrypts JSON', () => {
    const encrypted = service.encryptJson({ token: 'secret', enabled: true });

    expect(service.decryptJson<{ token: string; enabled: boolean }>(encrypted)).toEqual({
      token: 'secret',
      enabled: true,
    });
  });

  it('generates different ciphertext for the same plaintext', () => {
    const first = service.encryptPlainText('same-secret');
    const second = service.encryptPlainText('same-secret');

    expect(first.ciphertext).not.toBe(second.ciphertext);
    expect(first.iv).not.toBe(second.iv);
  });

  it('fails when encrypted payload is tampered', () => {
    const encrypted = service.encryptPlainText('secret-value');

    expect(() =>
      service.decryptToPlainText({
        ...encrypted,
        ciphertext:
          encrypted.ciphertext.slice(0, -1) + (encrypted.ciphertext.endsWith('A') ? 'B' : 'A'),
      }),
    ).toThrow('Unable to decrypt secret');
  });

  it('does not consider random strings encrypted payloads', () => {
    expect(service.isEncryptedPayload('not-json')).toBe(false);
  });

  it('encrypted payload contains version and algorithm', () => {
    const encrypted = service.encryptPlainText('secret-value');

    expect(encrypted).toMatchObject({
      version: 'v1',
      algorithm: 'aes-256-gcm',
    });
  });

  it('does not expose plaintext in encrypted object', () => {
    const encrypted = service.encryptPlainText('plain-secret');

    expect(JSON.stringify(encrypted)).not.toContain('plain-secret');
  });
});
