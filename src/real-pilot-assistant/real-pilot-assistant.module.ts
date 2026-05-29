import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { DomainModule } from '../domain/domain.module';
import { BlingModule } from '../integrations/bling/bling.module';
import { MagazordModule } from '../integrations/magazord/magazord.module';
import { ProductionReadinessModule } from '../production-readiness/production-readiness.module';
import { ReconciliationModule } from '../reconciliation/reconciliation.module';
import { RealPilotModule } from '../real-pilot/real-pilot.module';
import { RealPilotAssistantCreateService } from './services/real-pilot-assistant-create.service';
import { RealPilotAssistantStatusService } from './services/real-pilot-assistant-status.service';
import { RealPilotDryRunOrchestratorService } from './services/real-pilot-dry-run-orchestrator.service';
import { RealPilotEnvAdvisorService } from './services/real-pilot-env-advisor.service';
import { RealPilotOperatorGuideService } from './services/real-pilot-operator-guide.service';
import { RealPilotReadyReportService } from './services/real-pilot-ready-report.service';
import { RealPilotSetupPreviewService } from './services/real-pilot-setup-preview.service';

@Module({
  imports: [
    DatabaseModule,
    DomainModule,
    BlingModule,
    MagazordModule,
    ProductionReadinessModule,
    ReconciliationModule,
    RealPilotModule,
  ],
  providers: [
    RealPilotAssistantStatusService,
    RealPilotSetupPreviewService,
    RealPilotEnvAdvisorService,
    RealPilotDryRunOrchestratorService,
    RealPilotOperatorGuideService,
    RealPilotReadyReportService,
    RealPilotAssistantCreateService,
  ],
  exports: [
    RealPilotAssistantStatusService,
    RealPilotSetupPreviewService,
    RealPilotEnvAdvisorService,
    RealPilotDryRunOrchestratorService,
    RealPilotOperatorGuideService,
    RealPilotReadyReportService,
    RealPilotAssistantCreateService,
  ],
})
export class RealPilotAssistantModule {}
