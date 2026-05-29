import { Controller, Get, Header, Param, Query } from '@nestjs/common';
import { AppConfigService } from '../config/app-config.service';
import { AdminScopes } from '../security/admin-auth/admin-auth.decorators';
import {
  ObservabilityDisabledError,
  ObservabilityMetricsExportDisabledError,
} from '../observability/observability.errors';
import { AlertObservabilityService } from '../observability/services/alert-observability.service';
import { ErrorObservabilityService } from '../observability/services/error-observability.service';
import { HomologationReadinessObservabilityService } from '../observability/services/homologation-readiness-observability.service';
import { IntegrationHealthService } from '../observability/services/integration-health.service';
import { OperationalStatusService } from '../observability/services/operational-status.service';
import { PollingObservabilityService } from '../observability/services/polling-observability.service';
import { PrometheusObservabilityService } from '../observability/services/prometheus-observability.service';
import { QueueObservabilityService } from '../observability/services/queue-observability.service';
import { SyncObservabilityService } from '../observability/services/sync-observability.service';

@Controller('admin/observability')
@AdminScopes('admin:read')
export class ObservabilityAdminController {
  constructor(
    private readonly config: AppConfigService,
    private readonly operationalStatus: OperationalStatusService,
    private readonly health: IntegrationHealthService,
    private readonly queues: QueueObservabilityService,
    private readonly polling: PollingObservabilityService,
    private readonly sync: SyncObservabilityService,
    private readonly errors: ErrorObservabilityService,
    private readonly alerts: AlertObservabilityService,
    private readonly readiness: HomologationReadinessObservabilityService,
    private readonly prometheus: PrometheusObservabilityService,
  ) {}

  @Get('status')
  getStatus(): Promise<unknown> {
    this.assertEnabled();
    return this.operationalStatus.getGlobalStatus();
  }

  @Get('accounts/:accountId/status')
  getAccountStatus(@Param('accountId') accountId: string): Promise<unknown> {
    this.assertEnabled();
    return this.operationalStatus.getAccountStatus(accountId);
  }

  @Get('accounts/:accountId/summary')
  getAccountSummary(@Param('accountId') accountId: string): Promise<unknown> {
    this.assertEnabled();
    return this.operationalStatus.getAccountOperationalSummary(accountId);
  }

  @Get('dependencies')
  getDependencies(): Promise<unknown> {
    this.assertEnabled();
    return this.health.getSystemDependenciesStatus();
  }

  @Get('queues')
  getQueues(): Promise<unknown> {
    this.assertEnabled();
    return this.queues.getQueuesStatus();
  }

  @Get('polling')
  getPolling(): Promise<unknown> {
    this.assertEnabled();
    return this.polling.getPollingStatus();
  }

  @Get('accounts/:accountId/polling')
  getAccountPolling(@Param('accountId') accountId: string): Promise<unknown> {
    this.assertEnabled();
    return this.polling.getPollingStatus(accountId);
  }

  @Get('sync')
  getSync(): Promise<unknown> {
    this.assertEnabled();
    return this.sync.getGlobalSyncStatus();
  }

  @Get('accounts/:accountId/sync')
  getAccountSync(@Param('accountId') accountId: string): Promise<unknown> {
    this.assertEnabled();
    return this.sync.getAccountSyncStatus(accountId);
  }

  @Get('errors')
  getErrors(@Query('limit') limit?: string, @Query('offset') offset?: string): Promise<unknown> {
    this.assertEnabled();
    return this.errors.listRecentErrors({
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
  }

  @Get('accounts/:accountId/errors')
  getAccountErrors(
    @Param('accountId') accountId: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ): Promise<unknown> {
    this.assertEnabled();
    return this.errors.listRecentErrors({
      accountId,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
  }

  @Get('alerts')
  getAlerts(): Promise<unknown> {
    this.assertEnabled();
    return this.alerts.getAlerts();
  }

  @Get('accounts/:accountId/alerts')
  getAccountAlerts(@Param('accountId') accountId: string): Promise<unknown> {
    this.assertEnabled();
    return this.alerts.getAlerts(accountId);
  }

  @Get('accounts/:accountId/homologation-readiness')
  getHomologationReadiness(@Param('accountId') accountId: string): Promise<unknown> {
    this.assertEnabled();
    return this.readiness.getRealOperationReadiness(accountId);
  }

  @Get('metrics.prom')
  @Header('Content-Type', 'text/plain; version=0.0.4')
  getPrometheusMetrics(): Promise<string> {
    this.assertEnabled();
    if (!this.config.observabilityExportPrometheusText) {
      throw new ObservabilityMetricsExportDisabledError();
    }
    return this.prometheus.renderMetrics();
  }

  private assertEnabled(): void {
    if (!this.config.observabilityEnabled || !this.config.observabilityAdminEndpointsEnabled) {
      throw new ObservabilityDisabledError();
    }
  }
}
