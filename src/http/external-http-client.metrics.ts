import { Injectable } from '@nestjs/common';
import { ExternalProviderName } from './external-http-client.types';

export interface ExternalHttpProviderMetricsSnapshot {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  retriedRequests: number;
  rateLimitedRequests: number;
  averageDurationMs: number;
  lastRequestAt: Date | null;
}

@Injectable()
export class ExternalHttpClientMetrics {
  private readonly metrics = new Map<ExternalProviderName, ExternalHttpProviderMetricsSnapshot>();
  private readonly totalDuration = new Map<ExternalProviderName, number>();

  recordRequest(providerName: ExternalProviderName): void {
    const current = this.getOrCreate(providerName);
    current.totalRequests += 1;
    current.lastRequestAt = new Date();
  }

  recordSuccess(providerName: ExternalProviderName, durationMs: number): void {
    const current = this.getOrCreate(providerName);
    current.successfulRequests += 1;
    this.addDuration(providerName, durationMs);
  }

  recordFailure(providerName: ExternalProviderName, durationMs: number): void {
    const current = this.getOrCreate(providerName);
    current.failedRequests += 1;
    this.addDuration(providerName, durationMs);
  }

  recordRetry(providerName: ExternalProviderName): void {
    this.getOrCreate(providerName).retriedRequests += 1;
  }

  recordRateLimited(providerName: ExternalProviderName): void {
    this.getOrCreate(providerName).rateLimitedRequests += 1;
  }

  getSnapshot(): Record<ExternalProviderName, ExternalHttpProviderMetricsSnapshot | undefined> {
    return {
      BLING: this.metrics.get('BLING'),
      MAGAZORD: this.metrics.get('MAGAZORD'),
      INTERNAL_TEST: this.metrics.get('INTERNAL_TEST'),
    };
  }

  reset(): void {
    this.metrics.clear();
    this.totalDuration.clear();
  }

  private addDuration(providerName: ExternalProviderName, durationMs: number): void {
    const current = this.getOrCreate(providerName);
    const nextTotalDuration = (this.totalDuration.get(providerName) ?? 0) + durationMs;
    this.totalDuration.set(providerName, nextTotalDuration);
    current.averageDurationMs =
      current.totalRequests === 0 ? 0 : Math.round(nextTotalDuration / current.totalRequests);
  }

  private getOrCreate(providerName: ExternalProviderName): ExternalHttpProviderMetricsSnapshot {
    const existing = this.metrics.get(providerName);

    if (existing) {
      return existing;
    }

    const created: ExternalHttpProviderMetricsSnapshot = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      retriedRequests: 0,
      rateLimitedRequests: 0,
      averageDurationMs: 0,
      lastRequestAt: null,
    };
    this.metrics.set(providerName, created);
    return created;
  }
}
