import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { JobsModule } from '../jobs/jobs.module';
import { SecurityModule } from '../security/security.module';
import { AlertObservabilityService } from './services/alert-observability.service';
import { ErrorObservabilityService } from './services/error-observability.service';
import { HomologationReadinessObservabilityService } from './services/homologation-readiness-observability.service';
import { IntegrationHealthService } from './services/integration-health.service';
import { OperationalStatusService } from './services/operational-status.service';
import { PollingObservabilityService } from './services/polling-observability.service';
import { PrometheusObservabilityService } from './services/prometheus-observability.service';
import { QueueObservabilityService } from './services/queue-observability.service';
import { SyncObservabilityService } from './services/sync-observability.service';

const observabilityProviders = [
  OperationalStatusService,
  IntegrationHealthService,
  QueueObservabilityService,
  PollingObservabilityService,
  SyncObservabilityService,
  ErrorObservabilityService,
  AlertObservabilityService,
  HomologationReadinessObservabilityService,
  PrometheusObservabilityService,
];

@Module({
  imports: [DatabaseModule, JobsModule, SecurityModule],
  providers: observabilityProviders,
  exports: observabilityProviders,
})
export class ObservabilityModule {}
