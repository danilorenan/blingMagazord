import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { JobsModule } from '../jobs/jobs.module';
import { CatalogReconciliationService } from './services/catalog-reconciliation.service';
import { FiscalEventReconciliationService } from './services/fiscal-event-reconciliation.service';
import { InvoiceReconciliationService } from './services/invoice-reconciliation.service';
import { JobReconciliationService } from './services/job-reconciliation.service';
import { OrderReconciliationService } from './services/order-reconciliation.service';
import { PollingReconciliationService } from './services/polling-reconciliation.service';
import { ReconciliationActionService } from './services/reconciliation-action.service';
import { ReconciliationReportService } from './services/reconciliation-report.service';
import { ReconciliationSafetyService } from './services/reconciliation-safety.service';

@Module({
  imports: [DatabaseModule, JobsModule],
  providers: [
    ReconciliationSafetyService,
    CatalogReconciliationService,
    OrderReconciliationService,
    InvoiceReconciliationService,
    FiscalEventReconciliationService,
    JobReconciliationService,
    PollingReconciliationService,
    ReconciliationReportService,
    ReconciliationActionService,
  ],
  exports: [
    ReconciliationSafetyService,
    CatalogReconciliationService,
    OrderReconciliationService,
    InvoiceReconciliationService,
    FiscalEventReconciliationService,
    JobReconciliationService,
    PollingReconciliationService,
    ReconciliationReportService,
    ReconciliationActionService,
  ],
})
export class ReconciliationModule {}
