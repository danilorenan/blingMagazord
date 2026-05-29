import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseService } from '../../database/database.service';
import { ObservabilityAccountNotFoundError } from '../observability.errors';
import { AccountOperationalStatus, GlobalOperationalStatus } from '../observability.types';
import { AlertObservabilityService } from './alert-observability.service';
import { ErrorObservabilityService } from './error-observability.service';
import { HomologationReadinessObservabilityService } from './homologation-readiness-observability.service';
import { IntegrationHealthService } from './integration-health.service';
import { chooseNextAction, safeDate } from './observability-safety';
import { PollingObservabilityService } from './polling-observability.service';
import { QueueObservabilityService } from './queue-observability.service';
import { SyncObservabilityService } from './sync-observability.service';

@Injectable()
export class OperationalStatusService {
  constructor(
    private readonly config: AppConfigService,
    private readonly database: DatabaseService,
    private readonly health: IntegrationHealthService,
    private readonly queues: QueueObservabilityService,
    private readonly polling: PollingObservabilityService,
    private readonly sync: SyncObservabilityService,
    private readonly errors: ErrorObservabilityService,
    private readonly alerts: AlertObservabilityService,
    private readonly readiness: HomologationReadinessObservabilityService,
  ) {}

  async getGlobalStatus(): Promise<GlobalOperationalStatus> {
    const [dependencies, queues, accountCounts, polling, sync, recentErrors, alerts] =
      await Promise.all([
        this.health.getSystemDependenciesStatus(),
        this.queues.getQueuesStatus(),
        this.getAccountCounts(),
        this.polling.getPollingStatus(),
        this.sync.getGlobalSyncStatus(),
        this.errors.getErrorSummary(),
        this.alerts.getAlerts(),
      ]);

    const warnings = [
      ...dependencies.warnings,
      ...polling.warnings,
      ...alerts.filter((alert) => alert.severity === 'WARNING').map((alert) => alert.code),
    ];
    const blockers = [
      ...dependencies.blockers,
      ...alerts.filter((alert) => alert.severity === 'CRITICAL').map((alert) => alert.code),
    ];

    return {
      app: {
        name: this.config.name,
        version: this.config.version,
        environment: this.config.environment,
        uptimeSeconds: Math.floor(process.uptime()),
        nodeVersion: process.version,
      },
      dependencies,
      queues,
      accounts: accountCounts,
      polling,
      sync,
      recentErrors,
      alerts,
      security: {
        adminAuthEnabled: this.config.adminAuthEnabled,
        realSyncFlagsEnabled: this.realFlagsEnabled(),
      },
      warnings: [...new Set(warnings)],
      blockers: [...new Set(blockers)],
    };
  }

  async getAccountStatus(accountId: string): Promise<AccountOperationalStatus> {
    const account = await this.database.integrationAccount.findUnique({
      where: { id: accountId },
      select: {
        id: true,
        slug: true,
        active: true,
        blingAccessTokenEncrypted: true,
        blingRefreshTokenEncrypted: true,
        blingTokenExpiresAt: true,
        blingLastRefreshAt: true,
        magazordBaseUrl: true,
        magazordApiTokenEncrypted: true,
        magazordApiSecretEncrypted: true,
        magazordAuthStrategy: true,
      },
    });

    if (!account) {
      throw new ObservabilityAccountNotFoundError(accountId);
    }

    const [sync, polling, recentErrors, alerts, homologation] = await Promise.all([
      this.sync.getAccountSyncStatus(accountId),
      this.polling.getPollingStatus(accountId),
      this.errors.getErrorSummary(accountId),
      this.alerts.getAlerts(accountId),
      this.readiness.getRealOperationReadiness(accountId),
    ]);

    const warnings = [...polling.warnings, ...homologation.warnings];
    const blockers = [...homologation.blockers];

    return {
      accountId,
      accountSlug: account.slug,
      active: account.active,
      blingOAuth: {
        authorized: Boolean(
          account.blingAccessTokenEncrypted && account.blingRefreshTokenEncrypted,
        ),
        hasAccessToken: Boolean(account.blingAccessTokenEncrypted),
        hasRefreshToken: Boolean(account.blingRefreshTokenEncrypted),
        tokenExpiresAt: safeDate(account.blingTokenExpiresAt),
        lastRefreshAt: safeDate(account.blingLastRefreshAt),
      },
      magazord: {
        configured: Boolean(
          account.magazordBaseUrl &&
          (account.magazordApiTokenEncrypted ?? account.magazordApiSecretEncrypted),
        ),
        authStrategy: account.magazordAuthStrategy,
        ready: Boolean(account.magazordBaseUrl),
      },
      sync,
      polling,
      recentErrors,
      alerts,
      homologation,
      warnings: [...new Set(warnings)],
      blockers: [...new Set(blockers)],
      nextRecommendedAction: chooseNextAction(blockers, warnings),
    };
  }

  async getAccountOperationalSummary(accountId: string): Promise<Record<string, unknown>> {
    const status = await this.getAccountStatus(accountId);
    return {
      accountId: status.accountId,
      accountSlug: status.accountSlug,
      active: status.active,
      blingOAuthReady: status.blingOAuth.authorized,
      magazordReady: status.magazord.ready,
      orderErrors: status.sync.orders.errors,
      invoiceErrors: status.sync.invoices.errors,
      fiscalEventErrors: status.sync.fiscalEvents.errors,
      stalePolling: status.polling.staleCursors,
      alertCount: status.alerts.length,
      blockers: status.blockers,
      warnings: status.warnings,
      nextRecommendedAction: status.nextRecommendedAction,
    };
  }

  private async getAccountCounts(): Promise<GlobalOperationalStatus['accounts']> {
    const [total, active, readyForBling, readyForMagazord] = await Promise.all([
      this.database.integrationAccount.count(),
      this.database.integrationAccount.count({ where: { active: true } }),
      this.database.integrationAccount.count({
        where: {
          active: true,
          blingAccessTokenEncrypted: { not: null },
          blingRefreshTokenEncrypted: { not: null },
        },
      }),
      this.database.integrationAccount.count({
        where: {
          active: true,
          magazordBaseUrl: { not: null },
          OR: [
            { magazordApiTokenEncrypted: { not: null } },
            { magazordApiSecretEncrypted: { not: null } },
          ],
        },
      }),
    ]);

    return {
      total,
      active,
      inactive: total - active,
      readyForBling,
      readyForMagazord,
    };
  }

  private realFlagsEnabled(): string[] {
    return [
      this.config.magazordRealSyncEnabled ? 'MAGAZORD_REAL_SYNC_ENABLED' : null,
      this.config.blingRealReadEnabled ? 'BLING_REAL_READ_ENABLED' : null,
      this.config.blingRealSyncEnabled ? 'BLING_REAL_SYNC_ENABLED' : null,
    ].filter((value): value is string => Boolean(value));
  }
}
