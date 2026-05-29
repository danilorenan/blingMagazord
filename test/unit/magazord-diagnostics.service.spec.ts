import { AppConfigService } from '../../src/config/app-config.service';
import { ExternalHttpError } from '../../src/http/external-http-client.errors';
import { MagazordEndpointNotFoundError } from '../../src/integrations/magazord/auth/magazord-auth.errors';
import { MagazordAuthService } from '../../src/integrations/magazord/auth/magazord-auth.service';
import { MagazordDiagnosticsService } from '../../src/integrations/magazord/diagnostics/magazord-diagnostics.service';
import { MagazordHttpClientFactory } from '../../src/integrations/magazord/http/magazord-http-client.factory';

describe('MagazordDiagnosticsService', () => {
  const config = { magazordTestConnectionPath: '/status' } satisfies Partial<AppConfigService>;
  const authService = {
    validateMagazordReadiness: jest.fn(),
  } satisfies Partial<MagazordAuthService>;
  const client = {
    get: jest.fn(),
  };
  const httpFactory = {
    createForAccount: jest.fn(async () => client),
  };
  let service: MagazordDiagnosticsService;

  beforeEach(() => {
    jest.clearAllMocks();
    authService.validateMagazordReadiness.mockResolvedValue({
      accountId: 'account-1',
      hasBaseUrl: true,
      hasApiToken: true,
      hasApiSecret: false,
      authStrategy: 'BEARER_TOKEN',
      readyForMagazordApi: true,
      missing: [],
      warnings: [],
    });
    client.get.mockResolvedValue({
      status: 200,
      durationMs: 11,
    });
    service = new MagazordDiagnosticsService(
      config as AppConfigService,
      authService as unknown as MagazordAuthService,
      httpFactory as unknown as MagazordHttpClientFactory,
    );
  });

  it('getAuthStatus returns flags without secrets', async () => {
    const result = await service.getAuthStatus('account-1');

    expect(result.readyForMagazordApi).toBe(true);
    expect(JSON.stringify(result)).not.toContain('token');
    expect(JSON.stringify(result)).not.toContain('secret');
  });

  it('testConnection returns ok for 2xx using fake client', async () => {
    await expect(service.testConnection('account-1')).resolves.toEqual({
      accountId: 'account-1',
      ok: true,
      providerName: 'MAGAZORD',
      status: 200,
      durationMs: 11,
      testedPath: '/status',
    });
    expect(client.get).toHaveBeenCalledWith('/status', { retryEnabled: false, maxRetries: 0 });
  });

  it.each([
    [401, 'MAGAZORD_UNAUTHORIZED'],
    [403, 'MAGAZORD_FORBIDDEN'],
    [404, 'MAGAZORD_ENDPOINT_NOT_FOUND'],
    [503, 'MAGAZORD_CONNECTION_TEST_FAILED'],
  ])('classifies %s safely', async (status, code) => {
    client.get.mockRejectedValueOnce(
      new ExternalHttpError({
        providerName: 'MAGAZORD',
        method: 'GET',
        url: 'https://loja.magazord.com.br/status',
        status,
        code: status === 503 ? 'SERVICE_UNAVAILABLE' : status === 404 ? 'NOT_FOUND' : 'AUTH_ERROR',
        message: 'safe',
        retryable: false,
        requestId: 'req-1',
        durationMs: 1,
        attempt: 1,
        headersMasked: { authorization: '[REDACTED]' },
      }),
    );

    await expect(service.testConnection('account-1')).rejects.toMatchObject({ code });
  });

  it('rejects malicious absolute test path', () => {
    const unsafe = new MagazordDiagnosticsService(
      { magazordTestConnectionPath: 'https://evil.test/status' } as AppConfigService,
      authService as unknown as MagazordAuthService,
      httpFactory as unknown as MagazordHttpClientFactory,
    );

    expect(() => unsafe.getSafeTestPath()).toThrow(
      'MAGAZORD_TEST_CONNECTION_PATH must be relative',
    );
  });

  it('endpoint not found error explains configurable path', async () => {
    client.get.mockRejectedValueOnce(
      new ExternalHttpError({
        providerName: 'MAGAZORD',
        method: 'GET',
        url: 'https://loja.magazord.com.br/status',
        status: 404,
        code: 'NOT_FOUND',
        message: 'not found',
        retryable: false,
        requestId: 'req-1',
        durationMs: 1,
        attempt: 1,
      }),
    );

    await expect(service.testConnection('account-1')).rejects.toBeInstanceOf(
      MagazordEndpointNotFoundError,
    );
  });
});
