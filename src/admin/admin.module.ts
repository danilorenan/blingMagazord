import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { DomainModule } from '../domain/domain.module';
import { BlingModule } from '../integrations/bling/bling.module';
import { MagazordModule } from '../integrations/magazord/magazord.module';
import { JobsModule } from '../jobs/jobs.module';
import { ProductSimpleSyncService } from '../domain/products/product-simple-sync.service';
import { ProductImageSyncService } from '../domain/products/product-image-sync.service';
import { ProductPriceSyncService } from '../domain/products/product-price-sync.service';
import { ProductStockSyncService } from '../domain/products/product-stock-sync.service';
import { ProductVariationSyncService } from '../domain/products/product-variation-sync.service';
import { CameCatalogPrepService } from '../domain/products/came-catalog-prep.service';
import { CameMagazordCatalogSearchService } from '../domain/products/came-magazord-catalog-search.service';
import { CameStockMovementPrepService } from '../domain/products/came-stock-movement-prep.service';
import { MagazordDepositDiscoveryService } from '../domain/products/magazord-deposit-discovery.service';
import { OrderBlingSyncService } from '../domain/orders/order-bling-sync.service';
import { InvoiceMagazordSyncService } from '../domain/invoices/invoice-magazord-sync.service';
import { FiscalEventMagazordSyncService } from '../domain/invoices/fiscal-event-magazord-sync.service';
import { MagazordOrderPollingService } from '../domain/orders/magazord-order-polling.service';
import { MagazordOrderPollingSchedulerService } from '../domain/orders/magazord-order-polling-scheduler.service';
import { BlingInvoicePollingService } from '../domain/invoices/bling-invoice-polling.service';
import { BlingInvoicePollingSchedulerService } from '../domain/invoices/bling-invoice-polling-scheduler.service';
import { BlingHomologationController } from '../integrations/bling/homologation/bling-homologation.controller';
import { BlingHomologationService } from '../integrations/bling/homologation/bling-homologation.service';
import { BlingRealOperationGuardService } from '../integrations/bling/homologation/bling-real-operation-guard.service';
import { SecurityModule } from '../security/security.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { BlingCatalogAdminController } from './bling-catalog-admin.controller';
import { CameCatalogAdminController } from './came-catalog-admin.controller';
import { BlingContactsAdminController } from './bling-contacts-admin.controller';
import { BlingInvoicesAdminController } from './bling-invoices-admin.controller';
import { BlingOrdersAdminController } from './bling-orders-admin.controller';
import { CatalogJobsAdminController } from './catalog-jobs-admin.controller';
import { OperationalJobsAdminController } from './operational-jobs-admin.controller';
import { AdminCatalogController } from './catalog.controller';
import { AdminIntegrationAccountsController } from './integration-accounts.controller';
import { ProductImagesAdminController } from './product-images-admin.controller';
import { MagazordOrdersAdminController } from './magazord-orders-admin.controller';
import { MagazordCatalogDepositDebugAdminController } from './magazord-catalog-deposit-debug-admin.controller';
import { ProductPricesAdminController } from './product-prices-admin.controller';
import { ProductStocksAdminController } from './product-stocks-admin.controller';
import { ProductSyncAdminController } from './product-sync-admin.controller';
import { ProductVariationsAdminController } from './product-variations-admin.controller';
import { FiscalEventsAdminController } from './fiscal-events-admin.controller';
import { MagazordOrderPollingAdminController } from './magazord-order-polling-admin.controller';
import { BlingInvoicePollingAdminController } from './bling-invoice-polling-admin.controller';
import { SecurityAdminController } from './security-admin.controller';
import { AdminAuthModule } from '../security/admin-auth/admin-auth.module';
import { ObservabilityModule } from '../observability/observability.module';
import { ObservabilityAdminController } from './observability-admin.controller';
import { ReconciliationModule } from '../reconciliation/reconciliation.module';
import { ReconciliationAdminController } from './reconciliation-admin.controller';
import { ProductionReadinessModule } from '../production-readiness/production-readiness.module';
import { ProductionReadinessAdminController } from './production-readiness-admin.controller';
import { RealPilotModule } from '../real-pilot/real-pilot.module';
import { RealPilotAssistantModule } from '../real-pilot-assistant/real-pilot-assistant.module';
import { RealControlledEnablementModule } from '../real-controlled-enablement/real-controlled-enablement.module';
import { RealOrderPilotModule } from '../real-order-pilot/real-order-pilot.module';
import { FirstRealOrderWizardModule } from '../first-real-order-wizard/first-real-order-wizard.module';
import { FirstRealOrderPrepModule } from '../first-real-order-prep/first-real-order-prep.module';
import { FirstRealOrderOperationModule } from '../first-real-order-operation/first-real-order-operation.module';
import { RealPilotAdminController } from './real-pilot-admin.controller';
import { RealPilotAssistantAdminController } from './real-pilot-assistant-admin.controller';
import { RealControlledAdminController } from './real-controlled-admin.controller';
import { RealOrderPilotAdminController } from './real-order-pilot-admin.controller';
import { FirstRealOrderWizardAdminController } from './first-real-order-wizard-admin.controller';
import { FirstRealOrderPrepAdminController } from './first-real-order-prep-admin.controller';
import { FirstRealOrderOperationAdminController } from './first-real-order-operation-admin.controller';
import { OrderRoutingAdminController } from './order-routing-admin.controller';
import { OrderSubMappingsAdminController } from './order-sub-mappings-admin.controller';

@Module({
  imports: [
    DatabaseModule,
    DomainModule,
    BlingModule,
    MagazordModule,
    JobsModule,
    SecurityModule,
    AdminAuthModule,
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
  controllers: [
    AdminController,
    AdminIntegrationAccountsController,
    AdminCatalogController,
    BlingCatalogAdminController,
    CameCatalogAdminController,
    BlingContactsAdminController,
    BlingInvoicesAdminController,
    BlingOrdersAdminController,
    ProductSyncAdminController,
    ProductVariationsAdminController,
    ProductImagesAdminController,
    ProductPricesAdminController,
    ProductStocksAdminController,
    CatalogJobsAdminController,
    OperationalJobsAdminController,
    MagazordOrdersAdminController,
    MagazordCatalogDepositDebugAdminController,
    FiscalEventsAdminController,
    MagazordOrderPollingAdminController,
    BlingInvoicePollingAdminController,
    BlingHomologationController,
    SecurityAdminController,
    ObservabilityAdminController,
    ReconciliationAdminController,
    ProductionReadinessAdminController,
    RealPilotAdminController,
    RealPilotAssistantAdminController,
    RealControlledAdminController,
    RealOrderPilotAdminController,
    FirstRealOrderWizardAdminController,
    FirstRealOrderPrepAdminController,
    FirstRealOrderOperationAdminController,
    OrderRoutingAdminController,
    OrderSubMappingsAdminController,
  ],
  providers: [
    AdminService,
    ProductSimpleSyncService,
    ProductVariationSyncService,
    ProductImageSyncService,
    ProductPriceSyncService,
    ProductStockSyncService,
    CameCatalogPrepService,
    CameMagazordCatalogSearchService,
    CameStockMovementPrepService,
    MagazordDepositDiscoveryService,
    OrderBlingSyncService,
    InvoiceMagazordSyncService,
    FiscalEventMagazordSyncService,
    MagazordOrderPollingService,
    MagazordOrderPollingSchedulerService,
    BlingInvoicePollingService,
    BlingInvoicePollingSchedulerService,
    BlingRealOperationGuardService,
    BlingHomologationService,
  ],
})
export class AdminModule {}
