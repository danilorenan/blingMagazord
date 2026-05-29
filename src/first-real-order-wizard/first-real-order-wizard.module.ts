import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { BlingModule } from '../integrations/bling/bling.module';
import { MagazordModule } from '../integrations/magazord/magazord.module';
import { ProductionReadinessModule } from '../production-readiness/production-readiness.module';
import { RealControlledEnablementModule } from '../real-controlled-enablement/real-controlled-enablement.module';
import { RealOrderPilotModule } from '../real-order-pilot/real-order-pilot.module';
import { RealPilotModule } from '../real-pilot/real-pilot.module';
import { FirstRealOrderChecklistService } from './services/first-real-order-checklist.service';
import { FirstRealOrderDryRunFlowService } from './services/first-real-order-dry-run-flow.service';
import { FirstRealOrderExecutionFlowService } from './services/first-real-order-execution-flow.service';
import { FirstRealOrderPromotionFlowService } from './services/first-real-order-promotion-flow.service';
import { FirstRealOrderReportService } from './services/first-real-order-report.service';
import { FirstRealOrderSafetyService } from './services/first-real-order-safety.service';
import { FirstRealOrderSessionService } from './services/first-real-order-session.service';
import { FirstRealOrderSkuMappingService } from './services/first-real-order-sku-mapping.service';
import { FirstRealOrderWizardStatusService } from './services/first-real-order-wizard-status.service';

@Module({
  imports: [
    DatabaseModule,
    BlingModule,
    MagazordModule,
    ProductionReadinessModule,
    RealPilotModule,
    RealControlledEnablementModule,
    RealOrderPilotModule,
  ],
  providers: [
    FirstRealOrderWizardStatusService,
    FirstRealOrderSessionService,
    FirstRealOrderChecklistService,
    FirstRealOrderSkuMappingService,
    FirstRealOrderDryRunFlowService,
    FirstRealOrderPromotionFlowService,
    FirstRealOrderExecutionFlowService,
    FirstRealOrderReportService,
    FirstRealOrderSafetyService,
  ],
  exports: [
    FirstRealOrderWizardStatusService,
    FirstRealOrderSessionService,
    FirstRealOrderChecklistService,
    FirstRealOrderSkuMappingService,
    FirstRealOrderDryRunFlowService,
    FirstRealOrderPromotionFlowService,
    FirstRealOrderExecutionFlowService,
    FirstRealOrderReportService,
    FirstRealOrderSafetyService,
  ],
})
export class FirstRealOrderWizardModule {}
