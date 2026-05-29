import { IntegrationAccountRepository } from '../../src/domain/accounts/integration-account.repository';
import { IntegrationAccountService } from '../../src/domain/accounts/integration-account.service';
import {
  MagazordAuthNotConfiguredError,
  MagazordInvalidBaseUrlError,
  MagazordMissingSecretError,
} from '../../src/integrations/magazord/auth/magazord-auth.errors';
import { MagazordAuthService } from '../../src/integrations/magazord/auth/magazord-auth.service';

describe('MagazordAuthService', () => {
  const config = { environment: 'development' };
  const accountService = {
    getAccountCredentialsForInternalUse: jest.fn(),
    getAccountById: jest.fn(),
  } satisfies Partial<IntegrationAccountService>;
  const repository = {
    findById: jest.fn(),
  } satisfies Partial<IntegrationAccountRepository>;
  let service: MagazordAuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    repository.findById.mockResolvedValue(accountRow());
    accountService.getAccountCredentialsForInternalUse.mockResolvedValue(credentials());
    service = new MagazordAuthService(
      config as never,
      accountService as unknown as IntegrationAccountService,
      repository as unknown as IntegrationAccountRepository,
    );
  });

  it('returns internal credentials with token and secret', async () => {
    accountService.getAccountCredentialsForInternalUse.mockResolvedValueOnce(
      credentials({ magazordAuthStrategy: 'TOKEN_SECRET', magazordApiSecret: 'secret' }),
    );
    repository.findById.mockResolvedValueOnce(
      accountRow({ magazordAuthStrategy: 'TOKEN_SECRET', magazordApiSecretEncrypted: 'encrypted' }),
    );

    await expect(service.getCredentialsForAccount('account-1')).resolves.toEqual({
      accountId: 'account-1',
      baseUrl: 'https://loja.magazord.com.br',
      apiToken: 'token',
      apiSecret: 'secret',
      authStrategy: 'TOKEN_SECRET',
      active: true,
    });
  });

  it('fails when baseUrl or token are missing', async () => {
    accountService.getAccountCredentialsForInternalUse.mockResolvedValueOnce(
      credentials({ magazordBaseUrl: undefined }),
    );

    await expect(service.getCredentialsForAccount('account-1')).rejects.toBeInstanceOf(
      MagazordAuthNotConfiguredError,
    );

    accountService.getAccountCredentialsForInternalUse.mockResolvedValueOnce(
      credentials({ magazordApiToken: undefined }),
    );

    await expect(service.getCredentialsForAccount('account-1')).rejects.toBeInstanceOf(
      MagazordAuthNotConfiguredError,
    );
  });

  it('fails when secret is required and missing', async () => {
    accountService.getAccountCredentialsForInternalUse.mockResolvedValueOnce(
      credentials({ magazordAuthStrategy: 'BASIC_AUTH', magazordApiSecret: undefined }),
    );
    repository.findById.mockResolvedValueOnce(accountRow({ magazordAuthStrategy: 'BASIC_AUTH' }));

    await expect(service.getCredentialsForAccount('account-1')).rejects.toBeInstanceOf(
      MagazordMissingSecretError,
    );
  });

  it('builds auth headers for each implemented strategy', async () => {
    await expect(service.getAuthHeaders('account-1')).resolves.toEqual({
      authorization: 'Bearer token',
    });

    accountService.getAccountCredentialsForInternalUse.mockResolvedValueOnce(
      credentials({ magazordAuthStrategy: 'X_API_KEY' }),
    );
    repository.findById.mockResolvedValueOnce(accountRow({ magazordAuthStrategy: 'X_API_KEY' }));
    await expect(service.getAuthHeaders('account-1')).resolves.toEqual({ 'x-api-key': 'token' });

    accountService.getAccountCredentialsForInternalUse.mockResolvedValueOnce(
      credentials({ magazordAuthStrategy: 'BASIC_AUTH', magazordApiSecret: 'secret' }),
    );
    repository.findById.mockResolvedValueOnce(
      accountRow({ magazordAuthStrategy: 'BASIC_AUTH', magazordApiSecretEncrypted: 'encrypted' }),
    );
    await expect(service.getAuthHeaders('account-1')).resolves.toEqual({
      authorization: `Basic ${Buffer.from('token:secret').toString('base64')}`,
    });

    accountService.getAccountCredentialsForInternalUse.mockResolvedValueOnce(
      credentials({ magazordAuthStrategy: 'TOKEN_SECRET', magazordApiSecret: 'secret' }),
    );
    repository.findById.mockResolvedValueOnce(
      accountRow({ magazordAuthStrategy: 'TOKEN_SECRET', magazordApiSecretEncrypted: 'encrypted' }),
    );
    await expect(service.getAuthHeaders('account-1')).resolves.toEqual({
      'x-api-token': 'token',
      'x-api-secret': 'secret',
    });
  });

  it('validates readiness and missing fields', async () => {
    await expect(service.validateMagazordReadiness('account-1')).resolves.toMatchObject({
      readyForMagazordApi: true,
      missing: [],
    });

    repository.findById.mockResolvedValueOnce(
      accountRow({
        magazordBaseUrl: null,
        magazordApiTokenEncrypted: null,
        magazordAuthStrategy: 'TOKEN_SECRET',
      }),
    );
    await expect(service.validateMagazordReadiness('account-1')).resolves.toMatchObject({
      readyForMagazordApi: false,
      missing: ['magazordBaseUrl', 'magazordApiToken', 'magazordApiSecret'],
    });
  });

  it('adds warnings for inactive, HTTP in dev and query token', async () => {
    repository.findById.mockResolvedValueOnce(
      accountRow({
        active: false,
        magazordBaseUrl: 'http://loja.magazord.com.br',
        magazordAuthStrategy: 'QUERY_TOKEN',
      }),
    );

    await expect(service.validateMagazordReadiness('account-1')).resolves.toMatchObject({
      warnings: expect.arrayContaining([
        'accountInactive',
        'magazordBaseUrlShouldUseHttps',
        'queryTokenIsNotRecommended',
      ]),
    });
  });

  it('blocks insecure and suspicious production base URLs', () => {
    const productionService = new MagazordAuthService(
      { environment: 'production' } as never,
      accountService as unknown as IntegrationAccountService,
      repository as unknown as IntegrationAccountRepository,
    );

    expect(() => productionService.normalizeBaseUrl('http://loja.magazord.com.br')).toThrow(
      MagazordInvalidBaseUrlError,
    );
    expect(() => productionService.normalizeBaseUrl('https://user:pass@loja.com')).toThrow(
      MagazordInvalidBaseUrlError,
    );
    expect(() => productionService.normalizeBaseUrl('https://localhost')).toThrow(
      MagazordInvalidBaseUrlError,
    );
  });
});

function credentials(overrides: Record<string, unknown> = {}) {
  return {
    id: 'account-1',
    slug: 'loja',
    magazordBaseUrl: 'https://loja.magazord.com.br',
    magazordApiToken: 'token',
    magazordApiSecret: undefined,
    magazordAuthStrategy: 'BEARER_TOKEN',
    blingTokenExpiresAt: null,
    ...overrides,
  };
}

function accountRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'account-1',
    name: 'Loja',
    slug: 'loja',
    active: true,
    blingAccessTokenEncrypted: null,
    blingRefreshTokenEncrypted: null,
    blingTokenExpiresAt: null,
    blingClientIdEncrypted: null,
    blingClientSecretEncrypted: null,
    blingTokenType: null,
    blingScopes: null,
    blingAuthorizedAt: null,
    blingLastRefreshAt: null,
    magazordBaseUrl: 'https://loja.magazord.com.br',
    magazordApiTokenEncrypted: 'encrypted',
    magazordApiSecretEncrypted: null,
    magazordAuthStrategy: 'BEARER_TOKEN',
    settings: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}
