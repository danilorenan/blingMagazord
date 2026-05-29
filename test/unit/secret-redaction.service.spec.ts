import { SecretRedactionService } from '../../src/security/secret-redaction.service';

describe('SecretRedactionService', () => {
  const service = new SecretRedactionService();

  it('masks a flat object', () => {
    expect(service.redact({ token: 'abc', name: 'safe' })).toEqual({
      token: '[REDACTED]',
      name: 'safe',
    });
  });

  it('masks nested objects', () => {
    expect(service.redact({ nested: { client_secret: 'abc' } })).toEqual({
      nested: { client_secret: '[REDACTED]' },
    });
  });

  it('masks arrays', () => {
    expect(service.redact([{ api_key: 'abc' }, { value: 1 }])).toEqual([
      { api_key: '[REDACTED]' },
      { value: 1 },
    ]);
  });

  it('does not mutate the original object', () => {
    const original = { authorization: 'Bearer abc', keep: 'ok' };
    const redacted = service.redact(original);

    expect(original.authorization).toBe('Bearer abc');
    expect(redacted.authorization).toBe('[REDACTED]');
  });

  it('preserves safe fields', () => {
    expect(service.redact({ count: 1, enabled: true })).toEqual({ count: 1, enabled: true });
  });

  it('masks authorization header', () => {
    expect(service.redact({ headers: { authorization: 'Bearer abc' } })).toEqual({
      headers: { authorization: '[REDACTED]' },
    });
  });

  it('masks OAuth authorization_code and token endpoint response fields', () => {
    expect(
      service.redact({
        authorization_code: 'raw-code',
        access_token: 'access',
        refresh_token: 'refresh',
        client_secret: 'secret',
      }),
    ).toEqual({
      authorization_code: '[REDACTED]',
      access_token: '[REDACTED]',
      refresh_token: '[REDACTED]',
      client_secret: '[REDACTED]',
    });
  });

  it('masks database_url and encryption_key', () => {
    expect(service.redact({ database_url: 'postgres://secret', encryption_key: 'key' })).toEqual({
      database_url: '[REDACTED]',
      encryption_key: '[REDACTED]',
    });
  });

  it('masks Magazord auth headers and fields', () => {
    expect(
      service.redact({
        headers: {
          'x-api-key': 'api-key',
          'x-api-token': 'token',
          'x-api-secret': 'secret',
        },
        body: {
          magazordApiToken: 'body-token',
          magazordApiSecret: 'body-secret',
        },
        query: {
          token: 'query-token',
          secret: 'query-secret',
        },
      }),
    ).toEqual({
      headers: {
        'x-api-key': '[REDACTED]',
        'x-api-token': '[REDACTED]',
        'x-api-secret': '[REDACTED]',
      },
      body: {
        magazordApiToken: '[REDACTED]',
        magazordApiSecret: '[REDACTED]',
      },
      query: {
        token: '[REDACTED]',
        secret: '[REDACTED]',
      },
    });
  });

  it('handles null and undefined', () => {
    expect(service.redact(null)).toBeNull();
    const input: unknown = undefined;
    const redacted = service.redact(input);
    expect(redacted).toBeUndefined();
  });
});
