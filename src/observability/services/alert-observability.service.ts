import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { ObservabilityAlert } from '../observability.types';
import { ErrorObservabilityService } from './error-observability.service';
import { IntegrationHealthService } from './integration-health.service';
import { PollingObservabilityService } from './polling-observability.service';
import { QueueObservabilityService } from './queue-observability.service';

@Injectable()
export class AlertObservabilityService {
  constructor(
    private readonly config: AppConfigService,
    private readonly health: IntegrationHealthService,
    private readonly queues: QueueObservabilityService,
    private readonly polling: PollingObservabilityService,
    private readonly errors: ErrorObservabilityService,
  ) {}

  async getAlerts(accountId?: string): Promise<ObservabilityAlert[]> {
    const createdAt = new Date().toISOString();
    const [dependencies, queues, polling, errorSummary] = await Promise.all([
      this.health.getSystemDependenciesStatus(),
      this.queues.getQueuesStatus(),
      this.polling.getPollingStatus(accountId),
      this.errors.getErrorSummary(accountId),
    ]);

    const alerts: ObservabilityAlert[] = [];

    if (dependencies.database.status !== 'OK') {
      alerts.push(
        this.alert(
          'CRITICAL',
          'DATABASE_UNAVAILABLE',
          'Database unavailable',
          'Database ping failed',
          'database',
          createdAt,
        ),
      );
    }

    if (dependencies.redis.status !== 'OK') {
      alerts.push(
        this.alert(
          'CRITICAL',
          'REDIS_UNAVAILABLE',
          'Redis unavailable',
          'Redis ping failed',
          'redis',
          createdAt,
        ),
      );
    }

    for (const queue of queues) {
      if (queue.failed > 0) {
        alerts.push(
          this.alert(
            'WARNING',
            'QUEUE_FAILED_JOBS',
            'Queue has failed jobs',
            `${queue.queueName} has ${String(queue.failed)} failed job(s)`,
            'queue',
            createdAt,
            { queueName: queue.queueName },
          ),
        );
      }
      if (queue.waiting > 100) {
        alerts.push(
          this.alert(
            'WARNING',
            'QUEUE_BACKLOG_HIGH',
            'Queue backlog is high',
            `${queue.queueName} has ${String(queue.waiting)} waiting job(s)`,
            'queue',
            createdAt,
            { queueName: queue.queueName },
          ),
        );
      }
    }

    if (polling.staleCursors > 0) {
      alerts.push(
        this.alert(
          'WARNING',
          'POLLING_STALE',
          'Polling cursor is stale',
          `${String(polling.staleCursors)} polling cursor(s) are stale`,
          'polling',
          createdAt,
        ),
      );
    }

    if (errorSummary.count >= this.config.observabilityErrorRateAlertThreshold) {
      alerts.push(
        this.alert(
          'ERROR',
          'HIGH_ERROR_RATE',
          'High recent error rate',
          `${String(errorSummary.count)} recent error(s) in the configured window`,
          'errors',
          createdAt,
        ),
      );
    }

    if (!this.config.adminAuthEnabled) {
      alerts.push(
        this.alert(
          this.config.environment === 'production' ? 'CRITICAL' : 'WARNING',
          'ADMIN_AUTH_DISABLED_WARNING',
          'Admin auth is disabled',
          'Admin endpoints are not protected in the current configuration',
          'security',
          createdAt,
        ),
      );
    }

    const realFlags = [
      this.config.magazordRealSyncEnabled ? 'MAGAZORD_REAL_SYNC_ENABLED' : null,
      this.config.blingRealReadEnabled ? 'BLING_REAL_READ_ENABLED' : null,
      this.config.blingRealSyncEnabled ? 'BLING_REAL_SYNC_ENABLED' : null,
    ].filter((value): value is string => Boolean(value));

    for (const flag of realFlags) {
      alerts.push(
        this.alert(
          'WARNING',
          'REAL_SYNC_ENABLED_WARNING',
          'Real operation flag is enabled',
          `${flag} is enabled; keep allowlists and confirmations tight`,
          'homologation',
          createdAt,
          { flag },
        ),
      );
    }

    return accountId ? alerts.map((alert) => ({ ...alert, accountId })) : alerts;
  }

  private alert(
    severity: ObservabilityAlert['severity'],
    code: string,
    title: string,
    message: string,
    source: string,
    createdAt: string,
    metadata?: Record<string, unknown>,
  ): ObservabilityAlert {
    return {
      id: `${code}:${source}:${createdAt}`,
      severity,
      code,
      title,
      message,
      source,
      createdAt,
      nextRecommendedAction: this.nextAction(code),
      metadata,
    };
  }

  private nextAction(code: string): string {
    const actions: Record<string, string> = {
      DATABASE_UNAVAILABLE: 'Check Postgres container and DATABASE_URL.',
      REDIS_UNAVAILABLE: 'Check Redis container and queue connectivity.',
      QUEUE_FAILED_JOBS: 'Inspect failed JobAttempt records and retry only after fixing blockers.',
      QUEUE_BACKLOG_HIGH: 'Check processors and Redis health before adding more load.',
      POLLING_STALE: 'Inspect polling cursor and recent PollingRun errors.',
      HIGH_ERROR_RATE: 'Open recent errors and group by entity/action.',
      ADMIN_AUTH_DISABLED_WARNING: 'Enable ADMIN_AUTH before any real pilot.',
      REAL_SYNC_ENABLED_WARNING:
        'Confirm allowlists and confirmationPhrase before running real operations.',
    };

    return actions[code] ?? 'Inspect the related observability detail endpoint.';
  }
}
