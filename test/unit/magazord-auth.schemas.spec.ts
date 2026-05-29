import {
  MagazordAuthStatusSchema,
  MagazordAuthStrategySchema,
  MagazordConnectionTestResultSchema,
  MagazordCredentialsSchema,
} from '../../src/integrations/magazord/auth/magazord-auth.schemas';

describe('Magazord auth schemas', () => {
  it.each(['BEARER_TOKEN', 'X_API_KEY', 'BASIC_AUTH', 'TOKEN_SECRET'] as const)(
    'accepts strategy %s',
    (strategy) => {
      expect(MagazordAuthStrategySchema.parse(strategy)).toBe(strategy);
    },
  );

  it('rejects invalid strategy', () => {
    expect(() => MagazordAuthStrategySchema.parse('BAD')).toThrow();
  });

  it('accepts bearer credentials', () => {
    expect(
      MagazordCredentialsSchema.parse({
        accountId: 'account-1',
        baseUrl: 'https://loja.magazord.com.br',
        apiToken: 'token',
        authStrategy: 'BEARER_TOKEN',
        active: true,
      }),
    ).toMatchObject({ authStrategy: 'BEARER_TOKEN' });
  });

  it('accepts X API key credentials', () => {
    expect(
      MagazordCredentialsSchema.parse({
        accountId: 'account-1',
        baseUrl: 'https://loja.magazord.com.br',
        apiToken: 'token',
        authStrategy: 'X_API_KEY',
        active: true,
      }),
    ).toMatchObject({ authStrategy: 'X_API_KEY' });
  });

  it('accepts basic auth and token secret credentials with secret', () => {
    for (const authStrategy of ['BASIC_AUTH', 'TOKEN_SECRET'] as const) {
      expect(
        MagazordCredentialsSchema.parse({
          accountId: 'account-1',
          baseUrl: 'https://loja.magazord.com.br',
          apiToken: 'token',
          apiSecret: 'secret',
          authStrategy,
          active: true,
        }),
      ).toMatchObject({ authStrategy, apiSecret: 'secret' });
    }
  });

  it('rejects invalid base URL and empty token', () => {
    expect(() =>
      MagazordCredentialsSchema.parse({
        accountId: 'account-1',
        baseUrl: 'not-url',
        apiToken: 'token',
      }),
    ).toThrow();
    expect(() =>
      MagazordCredentialsSchema.parse({
        accountId: 'account-1',
        baseUrl: 'https://loja.magazord.com.br',
        apiToken: '',
      }),
    ).toThrow();
  });

  it('rejects empty or missing secret when required', () => {
    expect(() =>
      MagazordCredentialsSchema.parse({
        accountId: 'account-1',
        baseUrl: 'https://loja.magazord.com.br',
        apiToken: 'token',
        authStrategy: 'TOKEN_SECRET',
      }),
    ).toThrow();
    expect(() =>
      MagazordCredentialsSchema.parse({
        accountId: 'account-1',
        baseUrl: 'https://loja.magazord.com.br',
        apiToken: 'token',
        apiSecret: '',
        authStrategy: 'BASIC_AUTH',
      }),
    ).toThrow();
  });

  it('accepts valid status and test result', () => {
    expect(
      MagazordAuthStatusSchema.parse({
        accountId: 'account-1',
        hasBaseUrl: true,
        hasApiToken: true,
        hasApiSecret: false,
        authStrategy: 'BEARER_TOKEN',
        readyForMagazordApi: true,
        missing: [],
        warnings: [],
      }),
    ).toMatchObject({ readyForMagazordApi: true });

    expect(
      MagazordConnectionTestResultSchema.parse({
        accountId: 'account-1',
        ok: true,
        providerName: 'MAGAZORD',
        status: 200,
        durationMs: 12,
        testedPath: '/status',
      }),
    ).toMatchObject({ ok: true });
  });

  it('rejects inconsistent test result', () => {
    expect(() =>
      MagazordConnectionTestResultSchema.parse({
        accountId: 'account-1',
        ok: true,
        providerName: 'MAGAZORD',
        durationMs: 12,
      }),
    ).toThrow();
  });
});
