import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { FirstRealOrderWizardModule } from '../first-real-order-wizard/first-real-order-wizard.module';
import { MagazordModule } from '../integrations/magazord/magazord.module';
import { FirstRealOrderDryRunPrepService } from './services/first-real-order-dry-run-prep.service';
import { FirstRealOrderEnvGuideService } from './services/first-real-order-env-guide.service';
import { FirstRealOrderMagazordReadService } from './services/first-real-order-magazord-read.service';
import { FirstRealOrderMappingGuideService } from './services/first-real-order-mapping-guide.service';
import { FirstRealOrderPrepReportService } from './services/first-real-order-prep-report.service';
import { FirstRealOrderPrepSafetyService } from './services/first-real-order-prep-safety.service';
import { FirstRealOrderPrepStatusService } from './services/first-real-order-prep-status.service';
import { FirstRealOrderSkuAnalysisService } from './services/first-real-order-sku-analysis.service';

@Module({
  imports: [DatabaseModule, MagazordModule, FirstRealOrderWizardModule],
  providers: [
    FirstRealOrderPrepStatusService,
    FirstRealOrderEnvGuideService,
    FirstRealOrderMagazordReadService,
    FirstRealOrderSkuAnalysisService,
    FirstRealOrderMappingGuideService,
    FirstRealOrderDryRunPrepService,
    FirstRealOrderPrepReportService,
    FirstRealOrderPrepSafetyService,
  ],
  exports: [
    FirstRealOrderPrepStatusService,
    FirstRealOrderEnvGuideService,
    FirstRealOrderMagazordReadService,
    FirstRealOrderSkuAnalysisService,
    FirstRealOrderMappingGuideService,
    FirstRealOrderDryRunPrepService,
    FirstRealOrderPrepReportService,
    FirstRealOrderPrepSafetyService,
  ],
})
export class FirstRealOrderPrepModule {}
