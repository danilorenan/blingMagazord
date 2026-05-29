import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../config/app-config.service';
import { ExternalHttpClientFactory } from '../../../http/external-http-client.factory';
import { ExternalHttpClient } from '../../../http/external-http-client';
import { ExternalHttpTransport, SleepFunction } from '../../../http/external-http-client.types';

@Injectable()
export class BlingHttpClientFactory {
  constructor(
    private readonly config: AppConfigService,
    private readonly externalHttpClientFactory: ExternalHttpClientFactory,
  ) {}

  createApiClient(transport?: ExternalHttpTransport, sleep?: SleepFunction): ExternalHttpClient {
    return this.externalHttpClientFactory.createForProvider(
      {
        providerName: 'BLING',
        baseUrl: this.config.blingApiBaseUrl,
        timeoutMs: 30_000,
        maxRetries: 3,
        retryEnabled: true,
        rateLimitEnabled: true,
        rateLimit: { maxRequests: 3, windowMs: 1000, wait: false },
      },
      transport,
      sleep,
    );
  }

  createOAuthClient(transport?: ExternalHttpTransport, sleep?: SleepFunction): ExternalHttpClient {
    const tokenUrl = new URL(this.config.blingTokenUrl);

    return this.externalHttpClientFactory.createForProvider(
      {
        providerName: 'BLING',
        baseUrl: `${tokenUrl.protocol}//${tokenUrl.host}`,
        timeoutMs: 30_000,
        maxRetries: 0,
        retryEnabled: false,
        rateLimitEnabled: false,
      },
      transport,
      sleep,
    );
  }
}
