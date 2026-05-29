import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { DomainModule } from '../domain/domain.module';
import { InvoiceMagazordSyncService } from '../domain/invoices/invoice-magazord-sync.service';
import { OrderBlingSyncService } from '../domain/orders/order-bling-sync.service';
import { BlingModule } from '../integrations/bling/bling.module';
import { BlingHomologationService } from '../integrations/bling/homologation/bling-homologation.service';
import { BlingRealOperationGuardService } from '../integrations/bling/homologation/bling-real-operation-guard.service';
import { MagazordModule } from '../integrations/magazord/magazord.module';
import { ObservabilityModule } from '../observability/observability.module';
import { ProductionReadinessModule } from '../production-readiness/production-readiness.module';
import { ReconciliationModule } from '../reconciliation/reconciliation.module';
import { RealPilotGuardService } from './services/real-pilot-guard.service';
import { RealPilotPreflightService } from './services/real-pilot-preflight.service';
import { RealPilotReportService } from './services/real-pilot-report.service';
import { RealPilotService } from './services/real-pilot.service';
import { RealPilotStepService } from './services/real-pilot-step.service';

@Module({
  imports: [
    DatabaseModule,
    DomainModule,
    BlingModule,
    MagazordModule,
    ObservabilityModule,
    ProductionReadinessModule,
    ReconciliationModule,
  ],
  providers: [
    RealPilotStepService,
    RealPilotGuardService,
    RealPilotPreflightService,
    RealPilotReportService,
    RealPilotService,
    OrderBlingSyncService,
    InvoiceMagazordSyncService,
    BlingRealOperationGuardService,
    BlingHomologationService,
  ],
  exports: [
    RealPilotStepService,
    RealPilotGuardService,
    RealPilotPreflightService,
    RealPilotReportService,
    RealPilotService,
  ],
})
export class RealPilotModule {}
