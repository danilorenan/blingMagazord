import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { AppConfigService } from '../config/app-config.service';
import { RetryPolicyService } from '../domain/sync/retry-policy.service';
import { SecretRedactionService } from '../security/secret-redaction.service';
import { ExternalHttpClient } from './external-http-client';
import { ExternalHttpClientMetrics } from './external-http-client.metrics';
import {
  ExternalHttpClientOptions,
  ExternalHttpTransport,
  SleepFunction,
} from './external-http-client.types';
import { RateLimitService } from './rate-limit/rate-limit.service';
import { FetchExternalHttpTransport } from './transports/fetch-external-http.transport';

@Injectable()
export class ExternalHttpClientFactory {
  constructor(
    private readonly config: AppConfigService,
    private readonly redaction: SecretRedactionService,
    private readonly retryPolicy: RetryPolicyService,
    private readonly rateLimit: RateLimitService,
    private readonly metrics: ExternalHttpClientMetrics,
    private readonly transport: FetchExternalHttpTransport,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(ExternalHttpClientFactory.name);
  }

  createForProvider(
    options: ExternalHttpClientOptions,
    transport: ExternalHttpTransport = this.transport,
    sleep?: SleepFunction,
  ): ExternalHttpClient {
    return new ExternalHttpClient(
      {
        userAgent: `bling-magazord-middleware/${this.config.version}`,
        ...options,
      },
      transport,
      this.redaction,
      this.retryPolicy,
      this.rateLimit,
      this.metrics,
      this.config.environment,
      this.logger,
      sleep,
    );
  }
}
