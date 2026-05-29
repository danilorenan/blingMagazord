import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { ExternalHttpClient } from '../../../http/external-http-client';
import { ExternalHttpClientFactory } from '../../../http/external-http-client.factory';
import { ExternalHttpTransport, SleepFunction } from '../../../http/external-http-client.types';
import { MagazordAuthService } from '../auth/magazord-auth.service';

@Injectable()
export class MagazordHttpClientFactory {
  constructor(
    private readonly config: AppConfigService,
    private readonly authService: MagazordAuthService,
    private readonly externalHttpClientFactory: ExternalHttpClientFactory,
  ) {}

  async createForAccount(
    accountId: string,
    transport?: ExternalHttpTransport,
    sleep?: SleepFunction,
  ): Promise<ExternalHttpClient> {
    const options = await this.getDefaultOptionsForAccount(accountId);
    return this.externalHttpClientFactory.createForProvider(options, transport, sleep);
  }

  createUnauthenticatedForBaseUrl(
    baseUrl: string,
    transport?: ExternalHttpTransport,
    sleep?: SleepFunction,
  ): ExternalHttpClient {
    return this.externalHttpClientFactory.createForProvider(
      {
        providerName: 'MAGAZORD',
        baseUrl: this.authService.normalizeBaseUrl(baseUrl),
        defaultHeaders: this.defaultHeaders(),
        timeoutMs: 30_000,
        maxRetries: 3,
        retryEnabled: true,
        rateLimitEnabled: true,
        rateLimit: { maxRequests: 60, windowMs: 60_000, wait: false },
      },
      transport,
      sleep,
    );
  }

  async getDefaultOptionsForAccount(accountId: string) {
    const credentials = await this.authService.getCredentialsForAccount(accountId);
    const authHeaders = await this.authService.getAuthHeaders(accountId);

    return {
      providerName: 'MAGAZORD' as const,
      baseUrl: credentials.baseUrl,
      defaultHeaders: {
        ...this.defaultHeaders(),
        ...authHeaders,
      },
      timeoutMs: 30_000,
      maxRetries: 3,
      retryEnabled: true,
      rateLimitEnabled: true,
      rateLimit: { maxRequests: 60, windowMs: 60_000, wait: false },
      sensitiveHeaders: ['authorization', 'x-api-key', 'x-api-token', 'x-api-secret', 'api-key'],
      sensitiveQueryParams: ['token', 'secret', 'api_key', 'apikey'],
      userAgent: `bling-magazord-middleware/${this.config.version}`,
    };
  }

  private defaultHeaders(): Record<string, string> {
    return {
      accept: 'application/json',
      'content-type': 'application/json',
    };
  }
}
