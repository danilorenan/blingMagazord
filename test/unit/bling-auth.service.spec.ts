import { AppConfigService } from '../../src/config/app-config.service';
import { IntegrationAccountRepository } from '../../src/domain/accounts/integration-account.repository';
import { IntegrationAccountService } from '../../src/domain/accounts/integration-account.service';
import {
  BlingAuthNotConfiguredError,
  BlingOAuthTokenExchangeError,
  BlingTokenMissingError,
} from '../../src/integrations/bling/auth/bling-auth.errors';
import { BlingAuthService } from '../../src/integrations/bling/auth/bling-auth.service';
import { BlingOAuthStateService } from '../../src/integrations/bling/auth/bling-oauth-state.service';
import { BlingHttpClientFactory } from '../../src/integrations/bling/http/bling-http-client.factory';
import { CryptoService } from '../../src/security/crypto.service';
import { EncryptedSecret } from '../../src/security/types';

const config = {
  blingAuthorizeUrl: 'https://www.bling.com.br/Api/v3/oauth/authorize',
  blingTokenUrl: 'https://www.bling.com.br/Api/v3/oauth/token',
  blingRedirectUri: 'http://localhost:3000/admin/bling/oauth/callback',
  encryptionKey: 'base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  encryptionKeyVersion: 'v1',
  environment: 'test',
} satisfies Partial<AppConfigService>;

describe('BlingAuthService', () => {
  const accountService = {
    getAccountCredentialsForInternalUse: jest.fn(),
    getAccountById: jest.fn(),
  } satisfies Partial<IntegrationAccountService>;
  const accountRepository = {
    findById: jest.fn(),
    updateBlingTokens: jest.fn(),
    clearBlingTokens: jest.fn(),
  } satisfies Partial<IntegrationAccountRepository>;
  const stateService = {
    generateState: jest.fn(),
    validateAndConsumeState: jest.fn(),
    markUsedByState: jest.fn(),
  } satisfies Partial<BlingOAuthStateService>;
  const oauthClient = {
    post: jest.fn(),
  };
  const httpClientFactory = {
    createOAuthClient: jest.fn(() => oauthClient),
  };
  const crypto = new CryptoService(config as AppConfigService);
  let service: BlingAuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    accountService.getAccountCredentialsForInternalUse.mockResolvedValue({
      id: 'account-1',
      slug: 'loja',
      blingClientId: 'client-id',
      blingClientSecret: 'client-secret',
      blingRefreshToken: 'refresh-token',
    });
    stateService.generateState.mockResolvedValue({
      state: 'state-value',
      expiresAt: new Date('2026-05-15T10:10:00.000Z'),
    });
    stateService.validateAndConsumeState.mockResolvedValue({
      accountId: 'account-1',
      redirectUri: config.blingRedirectUri,
    });
    stateService.markUsedByState.mockResolvedValue(undefined);
    oauthClient.post.mockResolvedValue({
      data: {
        access_token: 'access-token',
        refresh_token: 'new-refresh-token',
        expires_in: 3600,
        token_type: 'Bearer',
        scope: 'read write',
      },
    });
    accountRepository.updateBlingTokens.mockResolvedValue(accountRow());
    accountRepository.findById.mockResolvedValue(accountRow());
    accountRepository.clearBlingTokens.mockResolvedValue(accountRow({ tokens: false }));
    service = new BlingAuthService(
      config as AppConfigService,
      accountService as unknown as IntegrationAccountService,
      accountRepository as unknown as IntegrationAccountRepository,
      stateService as unknown as BlingOAuthStateService,
      httpClientFactory as unknown as BlingHttpClientFactory,
      crypto,
    );
  });

  it('buildAuthorizationUrl generates a safe HTTPS authorization URL', async () => {
    const result = await service.buildAuthorizationUrl('account-1');
    const url = new URL(result.authorizationUrl);

    expect(url.protocol).toBe('https:');
    expect(url.searchParams.get('client_id')).toBe('client-id');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('state')).toBe('state-value');
    expect(url.searchParams.get('redirect_uri')).toBe(config.blingRedirectUri);
    expect(result.authorizationUrl).not.toContain('client-secret');
    expect(stateService.generateState).toHaveBeenCalledWith('account-1', config.blingRedirectUri);
  });

  it('buildAuthorizationUrl fails when client credentials are missing', async () => {
    accountService.getAccountCredentialsForInternalUse.mockResolvedValueOnce({
      id: 'account-1',
      slug: 'loja',
    });

    await expect(service.buildAuthorizationUrl('account-1')).rejects.toBeInstanceOf(
      BlingAuthNotConfiguredError,
    );
  });

  it('exchanges authorization code with Basic Auth and form body', async () => {
    const result = await service.exchangeCodeForTokens(
      'account-1',
      'authorization-code',
      config.blingRedirectUri,
    );
    const call = oauthClient.post.mock.calls[0];
    const headers = call[2]?.headers as Record<string, string>;

    expect(call[0]).toBe('/Api/v3/oauth/token');
    expect(call[1]).toContain('grant_type=authorization_code');
    expect(call[1]).toContain('code=authorization-code');
    expect(headers.authorization).toBe(
      `Basic ${Buffer.from('client-id:client-secret').toString('base64')}`,
    );
    expect(headers['content-type']).toBe('application/x-www-form-urlencoded');
    expect(call[2]?.retryEnabled).toBe(false);
    expect(result.tokenExpiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(accountRepository.updateBlingTokens).toHaveBeenCalledWith(
      'account-1',
      expect.objectContaining({
        accessTokenEncrypted: expect.any(String),
        refreshTokenEncrypted: expect.any(String),
      }),
    );
    expectEncryptedTokenDoesNotExposePlaintext('access-token');
  });

  it('fails safely when token response is invalid', async () => {
    oauthClient.post.mockResolvedValueOnce({ data: { access_token: 'only-access-token' } });

    await expect(
      service.exchangeCodeForTokens('account-1', 'authorization-code', config.blingRedirectUri),
    ).rejects.toBeInstanceOf(BlingOAuthTokenExchangeError);
  });

  it('refreshes access token with refresh_token grant', async () => {
    const result = await service.refreshAccessToken('account-1');
    const call = oauthClient.post.mock.calls[0];

    expect(call[1]).toContain('grant_type=refresh_token');
    expect(call[1]).toContain('refresh_token=refresh-token');
    expect(call[2]?.retryEnabled).toBe(true);
    expect(result.authorized).toBe(true);
    expect(accountRepository.updateBlingTokens).toHaveBeenCalledWith(
      'account-1',
      expect.objectContaining({ refreshedAt: expect.any(Date) }),
    );
  });

  it('fails refresh when refresh token is missing', async () => {
    accountService.getAccountCredentialsForInternalUse.mockResolvedValueOnce({
      id: 'account-1',
      slug: 'loja',
      blingClientId: 'client-id',
      blingClientSecret: 'client-secret',
    });

    await expect(service.refreshAccessToken('account-1')).rejects.toBeInstanceOf(
      BlingTokenMissingError,
    );
  });

  it('fails refresh safely on external auth error', async () => {
    oauthClient.post.mockRejectedValueOnce(new Error('401 client-secret refresh-token'));

    await expect(service.refreshAccessToken('account-1')).rejects.toMatchObject({
      code: 'BLING_OAUTH_REFRESH_FAILED',
    });
    await expect(service.refreshAccessToken('account-1')).resolves.not.toEqual(
      expect.stringContaining('refresh-token'),
    );
  });

  it('handleOAuthCallback validates state, exchanges code and marks state used', async () => {
    const result = await service.handleOAuthCallback({ code: 'code-1', state: 'state-1' });

    expect(result).toMatchObject({ accountId: 'account-1', authorized: true });
    expect(stateService.validateAndConsumeState).toHaveBeenCalledWith('state-1');
    expect(stateService.markUsedByState).toHaveBeenCalledWith('state-1');
  });

  it('returns auth status without tokens', async () => {
    const result = await service.getAuthStatus('account-1');

    expect(result).toEqual({
      accountId: 'account-1',
      hasClientId: true,
      hasClientSecret: true,
      hasAccessToken: true,
      hasRefreshToken: true,
      tokenExpiresAt: expect.any(Date),
      authorized: true,
      needsRefresh: false,
    });
    expect(JSON.stringify(result)).not.toContain('access-token');
    expect(JSON.stringify(result)).not.toContain('refresh-token');
  });

  it('disconnect clears only Bling tokens and returns safe status', async () => {
    accountRepository.findById.mockResolvedValueOnce(accountRow({ tokens: false }));

    const result = await service.disconnect('account-1');

    expect(accountRepository.clearBlingTokens).toHaveBeenCalledWith('account-1');
    expect(result.authorized).toBe(false);
    expect(result.hasClientId).toBe(true);
    expect(result.hasClientSecret).toBe(true);
  });

  function expectEncryptedTokenDoesNotExposePlaintext(plainText: string): void {
    const updateCall = accountRepository.updateBlingTokens.mock.calls[0]?.[1];
    const encrypted = JSON.parse(updateCall?.accessTokenEncrypted ?? '{}') as EncryptedSecret;

    expect(updateCall?.accessTokenEncrypted).not.toContain(plainText);
    expect(crypto.decryptToPlainText(encrypted)).toBe(plainText);
  }
});

function accountRow(params: { tokens?: boolean } = {}) {
  const hasTokens = params.tokens ?? true;
  return {
    id: 'account-1',
    name: 'Loja',
    slug: 'loja',
    active: true,
    blingClientIdEncrypted: 'encrypted-client-id',
    blingClientSecretEncrypted: 'encrypted-client-secret',
    blingAccessTokenEncrypted: hasTokens ? 'encrypted-access-token' : null,
    blingRefreshTokenEncrypted: hasTokens ? 'encrypted-refresh-token' : null,
    blingTokenExpiresAt: hasTokens ? new Date(Date.now() + 3_600_000) : null,
    blingTokenType: hasTokens ? 'Bearer' : null,
    blingScopes: hasTokens ? 'read write' : null,
    blingAuthorizedAt: hasTokens ? new Date('2026-05-15T10:00:00.000Z') : null,
    blingLastRefreshAt: null,
    magazordBaseUrl: null,
    magazordApiTokenEncrypted: null,
    settings: {},
    createdAt: new Date('2026-05-15T10:00:00.000Z'),
    updatedAt: new Date('2026-05-15T10:00:00.000Z'),
  };
}
