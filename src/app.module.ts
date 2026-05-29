import { Module } from '@nestjs/common';
import { AdminModule } from './admin/admin.module';
import { AuditModule } from './audit/audit.module';
import { CommonModule } from './common/common.module';
import { BmConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { DomainModule } from './domain/domain.module';
import { HealthModule } from './health/health.module';
import { HttpModule } from './http/http.module';
import { BlingModule } from './integrations/bling/bling.module';
import { MagazordModule } from './integrations/magazord/magazord.module';
import { JobsModule } from './jobs/jobs.module';
import { ObservabilityModule } from './observability/observability.module';
import { ReconciliationModule } from './reconciliation/reconciliation.module';
import { ProductionReadinessModule } from './production-readiness/production-readiness.module';
import { RealPilotModule } from './real-pilot/real-pilot.module';
import { RealPilotAssistantModule } from './real-pilot-assistant/real-pilot-assistant.module';
import { RealControlledEnablementModule } from './real-controlled-enablement/real-controlled-enablement.module';
import { RealOrderPilotModule } from './real-order-pilot/real-order-pilot.module';
import { FirstRealOrderWizardModule } from './first-real-order-wizard/first-real-order-wizard.module';
import { FirstRealOrderPrepModule } from './first-real-order-prep/first-real-order-prep.module';
import { FirstRealOrderOperationModule } from './first-real-order-operation/first-real-order-operation.module';
import { RetryModule } from './retry/retry.module';
import { SyncModule } from './sync/sync.module';

@Module({
  imports: [
    BmConfigModule,
    CommonModule,
    DatabaseModule,
    DomainModule,
    HttpModule,
    HealthModule,
    JobsModule,
    BlingModule,
    MagazordModule,
    SyncModule,
    AdminModule,
    AuditModule,
    RetryModule,
    ObservabilityModule,
    ReconciliationModule,
    ProductionReadinessModule,
    RealPilotModule,
    RealPilotAssistantModule,
    RealControlledEnablementModule,
    RealOrderPilotModule,
    FirstRealOrderWizardModule,
    FirstRealOrderPrepModule,
    FirstRealOrderOperationModule,
  ],
})
export class AppModule {}
