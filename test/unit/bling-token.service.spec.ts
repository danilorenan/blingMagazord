import { IntegrationAccountService } from '../../src/domain/accounts/integration-account.service';
import { BlingAuthService } from '../../src/integrations/bling/auth/bling-auth.service';
import { BlingTokenMissingError } from '../../src/integrations/bling/auth/bling-auth.errors';
import { BlingTokenService } from '../../src/integrations/bling/auth/bling-token.service';

describe('BlingTokenService', () => {
  const accountService = {
    getAccountCredentialsForInternalUse: jest.fn(),
  } satisfies Partial<IntegrationAccountService>;
  const authService = {
    shouldRefreshToken: jest.fn(),
    refreshAccessToken: jest.fn(),
  } satisfies Partial<BlingAuthService>;
  let service: BlingTokenService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new BlingTokenService(
      accountService as unknown as IntegrationAccountService,
      authService as unknown as BlingAuthService,
    );
  });

  it('returns internal access token when still valid', async () => {
    accountService.getAccountCredentialsForInternalUse.mockResolvedValueOnce({
      id: 'account-1',
      slug: 'loja',
      blingAccessToken: 'valid-access-token',
      blingRefreshToken: 'refresh-token',
      blingTokenExpiresAt: new Date(Date.now() + 3_600_000),
    });
    authService.shouldRefreshToken.mockReturnValue(false);

    await expect(service.getValidAccessToken('account-1')).resolves.toBe('valid-access-token');
  });

  it('renews token when near expiration', async () => {
    accountService.getAccountCredentialsForInternalUse
      .mockResolvedValueOnce({
        id: 'account-1',
        slug: 'loja',
        blingAccessToken: 'old-access-token',
        blingRefreshToken: 'refresh-token',
        blingTokenExpiresAt: new Date(Date.now() + 60_000),
      })
      .mockResolvedValueOnce({
        id: 'account-1',
        slug: 'loja',
        blingAccessToken: 'new-access-token',
        blingRefreshToken: 'new-refresh-token',
        blingTokenExpiresAt: new Date(Date.now() + 3_600_000),
      });
    authService.shouldRefreshToken.mockReturnValue(true);
    authService.refreshAccessToken.mockResolvedValue({
      accountId: 'account-1',
      authorized: true,
      tokenExpiresAt: new Date(Date.now() + 3_600_000),
    });

    await expect(service.getValidAccessToken('account-1')).resolves.toBe('new-access-token');
    expect(authService.refreshAccessToken).toHaveBeenCalledWith('account-1');
  });

  it('fails when account is not authorized', async () => {
    accountService.getAccountCredentialsForInternalUse.mockResolvedValueOnce({
      id: 'account-1',
      slug: 'loja',
    });

    await expect(service.getValidAccessToken('account-1')).rejects.toBeInstanceOf(
      BlingTokenMissingError,
    );
  });

  it('does not expose token in refresh failure error', async () => {
    accountService.getAccountCredentialsForInternalUse.mockResolvedValueOnce({
      id: 'account-1',
      slug: 'loja',
      blingAccessToken: 'old-access-token',
      blingRefreshToken: 'sensitive-refresh-token',
      blingTokenExpiresAt: new Date(Date.now() + 60_000),
    });
    authService.shouldRefreshToken.mockReturnValue(true);
    authService.refreshAccessToken.mockRejectedValue(new Error('safe refresh failure'));

    await expect(service.getValidAccessToken('account-1')).rejects.not.toThrow(
      'sensitive-refresh-token',
    );
  });
});
