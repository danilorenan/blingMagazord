import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { DomainModule } from '../domain/domain.module';
import { BlingModule } from '../integrations/bling/bling.module';
import { MagazordModule } from '../integrations/magazord/magazord.module';
import { ObservabilityModule } from '../observability/observability.module';
import { ProductionReadinessModule } from '../production-readiness/production-readiness.module';
import { RealPilotModule } from '../real-pilot/real-pilot.module';
import { ReconciliationModule } from '../reconciliation/reconciliation.module';
import { RealControlledChecklistService } from './services/real-controlled-checklist.service';
import { RealControlledExecutionGuardDebugService } from './services/real-controlled-execution-guard-debug.service';
import { RealControlledExecutionService } from './services/real-controlled-execution.service';
import { RealControlledPromotionService } from './services/real-controlled-promotion.service';
import { RealControlledReportService } from './services/real-controlled-report.service';
import { RealControlledSafetyService } from './services/real-controlled-safety.service';
import { RealControlledStatusService } from './services/real-controlled-status.service';

const realControlledProviders = [
  RealControlledSafetyService,
  RealControlledStatusService,
  RealControlledChecklistService,
  RealControlledPromotionService,
  RealControlledExecutionGuardDebugService,
  RealControlledExecutionService,
  RealControlledReportService,
];

@Module({
  imports: [
    DatabaseModule,
    DomainModule,
    BlingModule,
    MagazordModule,
    ObservabilityModule,
    ProductionReadinessModule,
    ReconciliationModule,
    RealPilotModule,
  ],
  providers: realControlledProviders,
  exports: realControlledProviders,
})
export class RealControlledEnablementModule {}
