import { Module } from '@nestjs/common';
import { DomainModule } from '../domain/domain.module';
import { SecurityModule } from '../security/security.module';
import { ExternalHttpClientFactory } from './external-http-client.factory';
import { ExternalHttpClientMetrics } from './external-http-client.metrics';
import { InMemoryRateLimitStore } from './rate-limit/in-memory-rate-limit-store';
import { RateLimitService } from './rate-limit/rate-limit.service';
import { FetchExternalHttpTransport } from './transports/fetch-external-http.transport';

@Module({
  imports: [DomainModule, SecurityModule],
  providers: [
    ExternalHttpClientFactory,
    ExternalHttpClientMetrics,
    InMemoryRateLimitStore,
    {
      provide: 'RATE_LIMIT_SLEEP',
      useValue: (delayMs: number) =>
        new Promise<void>((resolve) => {
          setTimeout(resolve, delayMs);
        }),
    },
    RateLimitService,
    FetchExternalHttpTransport,
  ],
  exports: [ExternalHttpClientFactory, ExternalHttpClientMetrics, RateLimitService],
})
export class HttpModule {}
