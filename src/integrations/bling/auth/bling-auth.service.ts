import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { IntegrationAccountRepository } from '../../../domain/accounts/integration-account.repository';
import { IntegrationAccountService } from '../../../domain/accounts/integration-account.service';
import { CryptoService } from '../../../security/crypto.service';
import { BlingHttpClientFactory } from '../http/bling-http-client.factory';
import {
  BlingAuthNotConfiguredError,
  BlingOAuthRefreshError,
  BlingOAuthStateInvalidError,
  BlingOAuthTokenExchangeError,
  BlingTokenMissingError,
} from './bling-auth.errors';
import { BlingTokenResponse, BlingTokenResponseSchema } from './bling-auth.schemas';
import {
  BlingAuthorizationUrlResult,
  BlingAuthStatus,
  BlingOAuthCallbackResult,
  BlingRefreshResult,
} from './bling-auth.types';
import { BlingOAuthStateService } from './bling-oauth-state.service';

const REFRESH_MARGIN_MS = 5 * 60 * 1000;

@Injectable()
export class BlingAuthService {
  constructor(
    private readonly config: AppConfigService,
    private readonly accountService: IntegrationAccountService,
    private readonly accountRepository: IntegrationAccountRepository,
    private readonly stateService: BlingOAuthStateService,
    private readonly httpClientFactory: BlingHttpClientFactory,
    private readonly crypto: CryptoService,
  ) {}

  async buildAuthorizationUrl(accountId: string): Promise<BlingAuthorizationUrlResult> {
    const credentials = await this.accountService.getAccountCredentialsForInternalUse(accountId);

    if (!credentials.blingClientId || !credentials.blingClientSecret) {
      throw new BlingAuthNotConfiguredError();
    }

    const { state, expiresAt } = await this.stateService.generateState(
      accountId,
      this.config.blingRedirectUri,
    );
    const url = new URL(this.config.blingAuthorizeUrl);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('client_id', credentials.blingClientId);
    url.searchParams.set('redirect_uri', this.config.blingRedirectUri);
    url.searchParams.set('state', state);

    return { authorizationUrl: url.toString(), expiresAt };
  }

  async handleOAuthCallback(input: {
    code?: string;
    state?: string;
    error?: string;
  }): Promise<BlingOAuthCallbackResult> {
    if (input.error) {
      throw new BlingOAuthStateInvalidError();
    }

    if (!input.code || !input.state) {
      throw new BlingOAuthStateInvalidError();
    }

    const state = await this.stateService.validateAndConsumeState(input.state);
    const tokenData = await this.exchangeCodeForTokens(
      state.accountId,
      input.code,
      state.redirectUri,
    );
    await this.stateService.markUsedByState(input.state);

    return {
      accountId: state.accountId,
      authorized: true,
      tokenExpiresAt: tokenData.tokenExpiresAt,
    };
  }

  async exchangeCodeForTokens(
    accountId: string,
    code: string,
    redirectUri: string,
  ): Promise<{ tokenExpiresAt: Date }> {
    const credentials = await this.accountService.getAccountCredentialsForInternalUse(accountId);

    if (!credentials.blingClientId || !credentials.blingClientSecret) {
      throw new BlingAuthNotConfiguredError();
    }

    try {
      const tokenResponse = await this.requestToken({
        grantType: 'authorization_code',
        clientId: credentials.blingClientId,
        clientSecret: credentials.blingClientSecret,
        code,
        redirectUri,
        retryEnabled: false,
      });
      const tokenExpiresAt = await this.persistTokens(accountId, tokenResponse);
      return { tokenExpiresAt };
    } catch {
      throw new BlingOAuthTokenExchangeError();
    }
  }

  async refreshAccessToken(accountId: string): Promise<BlingRefreshResult> {
    const credentials = await this.accountService.getAccountCredentialsForInternalUse(accountId);

    if (!credentials.blingClientId || !credentials.blingClientSecret) {
      throw new BlingAuthNotConfiguredError();
    }

    if (!credentials.blingRefreshToken) {
      throw new BlingTokenMissingError();
    }

    try {
      const tokenResponse = await this.requestToken({
        grantType: 'refresh_token',
        clientId: credentials.blingClientId,
        clientSecret: credentials.blingClientSecret,
        refreshToken: credentials.blingRefreshToken,
        retryEnabled: true,
      });
      const tokenExpiresAt = await this.persistTokens(accountId, tokenResponse, true);
      return { accountId, authorized: true, tokenExpiresAt };
    } catch {
      throw new BlingOAuthRefreshError();
    }
  }

  async getAuthStatus(accountId: string): Promise<BlingAuthStatus> {
    const account = await this.accountRepository.findById(accountId);

    if (!account) {
      await this.accountService.getAccountById(accountId);
    }

    const loaded = account ?? (await this.accountRepository.findById(accountId));

    if (!loaded) {
      throw new BlingTokenMissingError();
    }

    return {
      accountId,
      hasClientId: Boolean(loaded.blingClientIdEncrypted),
      hasClientSecret: Boolean(loaded.blingClientSecretEncrypted),
      hasAccessToken: Boolean(loaded.blingAccessTokenEncrypted),
      hasRefreshToken: Boolean(loaded.blingRefreshTokenEncrypted),
      tokenExpiresAt: loaded.blingTokenExpiresAt,
      authorized: Boolean(loaded.blingAccessTokenEncrypted && loaded.blingRefreshTokenEncrypted),
      needsRefresh: this.shouldRefreshToken(loaded.blingTokenExpiresAt),
    };
  }

  async disconnect(accountId: string): Promise<BlingAuthStatus> {
    await this.accountService.getAccountById(accountId);
    await this.accountRepository.clearBlingTokens(accountId);
    return this.getAuthStatus(accountId);
  }

  shouldRefreshToken(expiresAt: Date | null): boolean {
    return !expiresAt || expiresAt.getTime() - Date.now() <= REFRESH_MARGIN_MS;
  }

  private async requestToken(params: {
    grantType: 'authorization_code' | 'refresh_token';
    clientId: string;
    clientSecret: string;
    code?: string;
    refreshToken?: string;
    redirectUri?: string;
    retryEnabled: boolean;
  }): Promise<BlingTokenResponse> {
    const client = this.httpClientFactory.createOAuthClient();
    const tokenUrl = new URL(this.config.blingTokenUrl);
    const body = new URLSearchParams();
    body.set('grant_type', params.grantType);
    if (params.code) body.set('code', params.code);
    if (params.refreshToken) body.set('refresh_token', params.refreshToken);
    if (params.redirectUri) body.set('redirect_uri', params.redirectUri);

    const response = await client.post<unknown>(tokenUrl.pathname, body.toString(), {
      headers: {
        authorization: `Basic ${Buffer.from(`${params.clientId}:${params.clientSecret}`).toString('base64')}`,
        'content-type': 'application/x-www-form-urlencoded',
      },
      retryEnabled: params.retryEnabled,
      maxRetries: params.retryEnabled ? 2 : 0,
    });

    return BlingTokenResponseSchema.parse(response.data);
  }

  private async persistTokens(
    accountId: string,
    tokenResponse: BlingTokenResponse,
    refresh = false,
  ): Promise<Date> {
    const tokenExpiresAt = new Date(Date.now() + tokenResponse.expires_in * 1000);
    await this.accountRepository.updateBlingTokens(accountId, {
      accessTokenEncrypted: JSON.stringify(
        this.crypto.encryptPlainText(tokenResponse.access_token),
      ),
      refreshTokenEncrypted: JSON.stringify(
        this.crypto.encryptPlainText(tokenResponse.refresh_token),
      ),
      tokenExpiresAt,
      tokenType: tokenResponse.token_type,
      scopes: tokenResponse.scope,
      refreshedAt: refresh ? new Date() : undefined,
    });
    return tokenExpiresAt;
  }
}
