import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { DomainModule } from '../domain/domain.module';
import { OrderBlingSyncService } from '../domain/orders/order-bling-sync.service';
import { BlingModule } from '../integrations/bling/bling.module';
import { MagazordModule } from '../integrations/magazord/magazord.module';
import { RealControlledEnablementModule } from '../real-controlled-enablement/real-controlled-enablement.module';
import { RealOrderPilotDryRunService } from './services/real-order-pilot-dry-run.service';
import { RealOrderPilotBlingVerificationService } from './services/real-order-pilot-bling-verification.service';
import { RealOrderPilotContactFlowService } from './services/real-order-pilot-contact-flow.service';
import { RealOrderPilotExecutionService } from './services/real-order-pilot-execution.service';
import { RealOrderPilotPreparationService } from './services/real-order-pilot-preparation.service';
import { RealOrderPilotReadinessService } from './services/real-order-pilot-readiness.service';
import { RealOrderPilotReportService } from './services/real-order-pilot-report.service';
import { RealOrderPilotRawDataDebugService } from './services/real-order-pilot-raw-data-debug.service';
import { RealOrderPilotRoutingDebugService } from './services/real-order-pilot-routing-debug.service';
import { RealOrderPilotSafetyService } from './services/real-order-pilot-safety.service';
import { RealOrderPilotSelectionService } from './services/real-order-pilot-selection.service';
import { RealOrderPilotStatusService } from './services/real-order-pilot-status.service';

@Module({
  imports: [
    DatabaseModule,
    DomainModule,
    BlingModule,
    MagazordModule,
    RealControlledEnablementModule,
  ],
  providers: [
    OrderBlingSyncService,
    RealOrderPilotStatusService,
    RealOrderPilotSelectionService,
    RealOrderPilotPreparationService,
    RealOrderPilotReadinessService,
    RealOrderPilotDryRunService,
    RealOrderPilotExecutionService,
    RealOrderPilotReportService,
    RealOrderPilotRawDataDebugService,
    RealOrderPilotRoutingDebugService,
    RealOrderPilotSafetyService,
    RealOrderPilotBlingVerificationService,
    RealOrderPilotContactFlowService,
  ],
  exports: [
    RealOrderPilotStatusService,
    RealOrderPilotSelectionService,
    RealOrderPilotPreparationService,
    RealOrderPilotReadinessService,
    RealOrderPilotDryRunService,
    RealOrderPilotExecutionService,
    RealOrderPilotReportService,
    RealOrderPilotRawDataDebugService,
    RealOrderPilotRoutingDebugService,
    RealOrderPilotSafetyService,
    RealOrderPilotBlingVerificationService,
    RealOrderPilotContactFlowService,
  ],
})
export class RealOrderPilotModule {}
