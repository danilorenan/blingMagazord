import { ExternalHttpClientFactory } from '../../src/http/external-http-client.factory';
import { ExternalHttpClientOptions } from '../../src/http/external-http-client.types';
import { MagazordAuthService } from '../../src/integrations/magazord/auth/magazord-auth.service';
import { MagazordHttpClientFactory } from '../../src/integrations/magazord/http/magazord-http-client.factory';

describe('MagazordHttpClientFactory', () => {
  const config = { version: '0.1.0' };
  const authService = {
    getCredentialsForAccount: jest.fn(),
    getAuthHeaders: jest.fn(),
    normalizeBaseUrl: jest.fn((value: string) => value.replace(/\/+$/, '')),
  } satisfies Partial<MagazordAuthService>;
  const createForProvider = jest.fn<
    { request: jest.Mock },
    [ExternalHttpClientOptions, unknown?, unknown?]
  >(() => ({ request: jest.fn() }));
  const externalFactory = {
    createForProvider,
  };
  let factory: MagazordHttpClientFactory;

  beforeEach(() => {
    jest.clearAllMocks();
    authService.getCredentialsForAccount.mockResolvedValue({
      accountId: 'account-1',
      baseUrl: 'https://loja.magazord.com.br',
      apiToken: 'token',
      authStrategy: 'BEARER_TOKEN',
      active: true,
    });
    authService.getAuthHeaders.mockResolvedValue({ authorization: 'Bearer token' });
    factory = new MagazordHttpClientFactory(
      config as never,
      authService as unknown as MagazordAuthService,
      externalFactory as unknown as ExternalHttpClientFactory,
    );
  });

  it('creates ExternalHttpClient options for MAGAZORD with defaults', async () => {
    await factory.createForAccount('account-1');

    expect(externalFactory.createForProvider).toHaveBeenCalledWith(
      expect.objectContaining({
        providerName: 'MAGAZORD',
        baseUrl: 'https://loja.magazord.com.br',
        timeoutMs: 30000,
        rateLimitEnabled: true,
        defaultHeaders: expect.objectContaining({
          accept: 'application/json',
          'content-type': 'application/json',
          authorization: 'Bearer token',
        }),
        userAgent: 'bling-magazord-middleware/0.1.0',
      }),
      undefined,
      undefined,
    );
  });

  it('applies X-API-Key, Basic and token/secret headers from auth service', async () => {
    for (const headers of [
      { 'x-api-key': 'token' },
      { authorization: `Basic ${Buffer.from('token:secret').toString('base64')}` },
      { 'x-api-token': 'token', 'x-api-secret': 'secret' },
    ]) {
      jest.clearAllMocks();
      authService.getAuthHeaders.mockResolvedValueOnce(headers);

      await factory.createForAccount('account-1');

      expect(externalFactory.createForProvider).toHaveBeenCalledWith(
        expect.objectContaining({
          defaultHeaders: expect.objectContaining(headers),
        }),
        undefined,
        undefined,
      );
    }
  });

  it('does not expose token or secret in top-level options', async () => {
    await factory.createForAccount('account-1');
    const options = createForProvider.mock.calls[0]?.[0] as ExternalHttpClientOptions | undefined;

    expect(options?.baseUrl).not.toContain('token');
    expect(options?.baseUrl).not.toContain('secret');
    const serializedPublicOptions = JSON.stringify({ ...options, defaultHeaders: undefined });
    expect(serializedPublicOptions).not.toContain('Bearer token');
    expect(serializedPublicOptions).not.toContain('token:secret');
  });

  it('creates unauthenticated client for normalized base URL', () => {
    factory.createUnauthenticatedForBaseUrl('https://loja.magazord.com.br/');

    expect(authService.normalizeBaseUrl).toHaveBeenCalledWith('https://loja.magazord.com.br/');
    expect(externalFactory.createForProvider).toHaveBeenCalledWith(
      expect.objectContaining({
        providerName: 'MAGAZORD',
        baseUrl: 'https://loja.magazord.com.br',
      }),
      undefined,
      undefined,
    );
  });
});
