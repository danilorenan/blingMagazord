import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { FirstRealOrderPrepModule } from '../first-real-order-prep/first-real-order-prep.module';
import { FirstRealOrderWizardModule } from '../first-real-order-wizard/first-real-order-wizard.module';
import { FirstRealOrderDryRunFlowService } from './services/first-real-order-dry-run-flow.service';
import { FirstRealOrderMappingValidationService } from './services/first-real-order-mapping-validation.service';
import { FirstRealOrderOperationPlanService } from './services/first-real-order-operation-plan.service';
import { FirstRealOrderOperationReportService } from './services/first-real-order-operation-report.service';
import { FirstRealOrderOperationSafetyService } from './services/first-real-order-operation-safety.service';
import { FirstRealOrderOperationStatusService } from './services/first-real-order-operation-status.service';
import { FirstRealOrderRealReadFlowService } from './services/first-real-order-real-read-flow.service';
import { FirstRealOrderSessionFlowService } from './services/first-real-order-session-flow.service';
import { FirstRealOrderSkuResolutionFlowService } from './services/first-real-order-sku-resolution-flow.service';

@Module({
  imports: [DatabaseModule, FirstRealOrderPrepModule, FirstRealOrderWizardModule],
  providers: [
    FirstRealOrderOperationStatusService,
    FirstRealOrderOperationPlanService,
    FirstRealOrderRealReadFlowService,
    FirstRealOrderSkuResolutionFlowService,
    FirstRealOrderMappingValidationService,
    FirstRealOrderSessionFlowService,
    FirstRealOrderDryRunFlowService,
    FirstRealOrderOperationReportService,
    FirstRealOrderOperationSafetyService,
  ],
  exports: [
    FirstRealOrderOperationStatusService,
    FirstRealOrderOperationPlanService,
    FirstRealOrderRealReadFlowService,
    FirstRealOrderSkuResolutionFlowService,
    FirstRealOrderMappingValidationService,
    FirstRealOrderSessionFlowService,
    FirstRealOrderDryRunFlowService,
    FirstRealOrderOperationReportService,
    FirstRealOrderOperationSafetyService,
  ],
})
export class FirstRealOrderOperationModule {}
