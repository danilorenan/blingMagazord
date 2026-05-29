import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { IntegrationAccountRepository } from '../../../domain/accounts/integration-account.repository';
import { IntegrationAccountService } from '../../../domain/accounts/integration-account.service';
import {
  MagazordAuthNotConfiguredError,
  MagazordInvalidBaseUrlError,
  MagazordMissingSecretError,
  MagazordUnsupportedAuthStrategyError,
} from './magazord-auth.errors';
import { MagazordAuthStatus, MagazordCredentials } from './magazord-auth.types';

@Injectable()
export class MagazordAuthService {
  constructor(
    private readonly config: AppConfigService,
    private readonly accountService: IntegrationAccountService,
    private readonly accountRepository: IntegrationAccountRepository,
  ) {}

  async getCredentialsForAccount(accountId: string): Promise<MagazordCredentials> {
    const account = await this.accountService.getAccountCredentialsForInternalUse(accountId);
    const entity = await this.accountRepository.findById(accountId);

    if (!entity) {
      await this.accountService.getAccountById(accountId);
      throw new MagazordAuthNotConfiguredError();
    }

    const authStrategy = account.magazordAuthStrategy;
    const baseUrl = account.magazordBaseUrl;

    if (!baseUrl) {
      throw new MagazordAuthNotConfiguredError('Magazord base URL is missing');
    }

    const normalizedBaseUrl = this.normalizeBaseUrl(baseUrl);

    if (!account.magazordApiToken && authStrategy !== 'CUSTOM_HEADERS') {
      throw new MagazordAuthNotConfiguredError('Magazord API token is missing');
    }

    if (this.requiresSecret(authStrategy) && !account.magazordApiSecret) {
      throw new MagazordMissingSecretError();
    }

    if (authStrategy === 'CUSTOM_HEADERS') {
      throw new MagazordUnsupportedAuthStrategyError();
    }

    return {
      accountId,
      baseUrl: normalizedBaseUrl,
      apiToken: account.magazordApiToken ?? '',
      apiSecret: account.magazordApiSecret,
      authStrategy,
      active: entity.active,
    };
  }

  async getAuthHeaders(accountId: string): Promise<Record<string, string>> {
    const credentials = await this.getCredentialsForAccount(accountId);

    switch (credentials.authStrategy) {
      case 'BEARER_TOKEN':
        return { authorization: `Bearer ${credentials.apiToken}` };
      case 'X_API_KEY':
        return { 'x-api-key': credentials.apiToken };
      case 'BASIC_AUTH':
        return {
          authorization: `Basic ${Buffer.from(
            `${credentials.apiToken}:${credentials.apiSecret ?? ''}`,
          ).toString('base64')}`,
        };
      case 'TOKEN_SECRET':
        return {
          'x-api-token': credentials.apiToken,
          'x-api-secret': credentials.apiSecret ?? '',
        };
      case 'QUERY_TOKEN':
        return {};
      case 'CUSTOM_HEADERS':
        throw new MagazordUnsupportedAuthStrategyError();
      default:
        throw new MagazordUnsupportedAuthStrategyError();
    }
  }

  async getAuthStrategy(accountId: string): Promise<MagazordCredentials['authStrategy']> {
    return (await this.getCredentialsForAccount(accountId)).authStrategy;
  }

  async validateMagazordReadiness(accountId: string): Promise<MagazordAuthStatus> {
    const account = await this.accountRepository.findById(accountId);

    if (!account) {
      await this.accountService.getAccountById(accountId);
      throw new MagazordAuthNotConfiguredError();
    }

    const missing: string[] = [];
    const warnings: string[] = [];
    const authStrategy = account.magazordAuthStrategy;

    if (!account.magazordBaseUrl) missing.push('magazordBaseUrl');
    if (!account.magazordApiTokenEncrypted && authStrategy !== 'CUSTOM_HEADERS') {
      missing.push('magazordApiToken');
    }
    if (this.requiresSecret(authStrategy) && !account.magazordApiSecretEncrypted) {
      missing.push('magazordApiSecret');
    }
    if (!account.active) warnings.push('accountInactive');
    if (authStrategy === 'QUERY_TOKEN') warnings.push('queryTokenIsNotRecommended');
    if (authStrategy === 'CUSTOM_HEADERS') warnings.push('customHeadersNotConfiguredYet');

    if (account.magazordBaseUrl) {
      try {
        const normalized = this.normalizeBaseUrl(account.magazordBaseUrl);
        if (!normalized.startsWith('https://')) warnings.push('magazordBaseUrlShouldUseHttps');
      } catch {
        missing.push('magazordBaseUrlValid');
      }
    }

    const readyForMagazordApi =
      missing.length === 0 && authStrategy !== 'CUSTOM_HEADERS' && account.active;

    return {
      accountId,
      hasBaseUrl: Boolean(account.magazordBaseUrl),
      hasApiToken: Boolean(account.magazordApiTokenEncrypted),
      hasApiSecret: Boolean(account.magazordApiSecretEncrypted),
      authStrategy,
      readyForMagazordApi,
      missing,
      warnings,
    };
  }

  async assertMagazordReady(accountId: string): Promise<void> {
    const readiness = await this.validateMagazordReadiness(accountId);

    if (!readiness.readyForMagazordApi) {
      throw new MagazordAuthNotConfiguredError('Magazord account is not ready');
    }
  }

  normalizeBaseUrl(baseUrl: string): string {
    let url: URL;

    try {
      url = new URL(baseUrl);
    } catch {
      throw new MagazordInvalidBaseUrlError();
    }

    if (url.username || url.password) {
      throw new MagazordInvalidBaseUrlError('Magazord base URL must not contain credentials');
    }

    if (url.search.length > 0 || url.hash.length > 0) {
      throw new MagazordInvalidBaseUrlError('Magazord base URL must not contain query or hash');
    }

    if (url.pathname !== '/' && url.pathname !== '') {
      throw new MagazordInvalidBaseUrlError('Magazord base URL must not contain a path');
    }

    if (this.config.environment === 'production') {
      if (url.protocol !== 'https:') {
        throw new MagazordInvalidBaseUrlError('Magazord base URL must use HTTPS in production');
      }
      if (['localhost', '127.0.0.1', '::1'].includes(url.hostname)) {
        throw new MagazordInvalidBaseUrlError(
          'Magazord base URL cannot be localhost in production',
        );
      }
    }

    return `${url.protocol}//${url.host}`;
  }

  private requiresSecret(strategy: MagazordCredentials['authStrategy']): boolean {
    return strategy === 'BASIC_AUTH' || strategy === 'TOKEN_SECRET';
  }
}
