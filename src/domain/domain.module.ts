import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { IdempotencyService } from './idempotency/idempotency.service';
import { IntegrationAccountRepository } from './accounts/integration-account.repository';
import { ProductMappingRepository } from './products/product-mapping.repository';
import { ProductMappingService } from './products/product-mapping.service';
import { ProductPreparationService } from './products/product-preparation.service';
import { ProductReadinessService } from './products/product-readiness.service';
import { ProductImageMappingService } from './products/product-image-mapping.service';
import { ProductImagePreparationService } from './products/product-image-preparation.service';
import { ProductImageReadinessService } from './products/product-image-readiness.service';
import { ProductPriceHistoryService } from './products/product-price-history.service';
import { ProductPriceReadinessService } from './products/product-price-readiness.service';
import { ProductStockHistoryService } from './products/product-stock-history.service';
import { ProductStockReadinessService } from './products/product-stock-readiness.service';
import { ProductVariationMappingService } from './products/product-variation-mapping.service';
import { ProductVariationPreparationService } from './products/product-variation-preparation.service';
import { ProductVariationReadinessService } from './products/product-variation-readiness.service';
import { OrderItemMappingService } from './orders/order-item-mapping.service';
import { OrderMappingRepository } from './orders/order-mapping.repository';
import { OrderMappingService } from './orders/order-mapping.service';
import { OrderDepositSplitService } from './orders/order-deposit-split.service';
import { OrderSubMappingService } from './orders/order-sub-mapping.service';
import { OrderSuborderReadinessService } from './orders/order-suborder-readiness.service';
import { OrderPreparationService } from './orders/order-preparation.service';
import { OrderReadinessService } from './orders/order-readiness.service';
import { OrderRoutingEvidenceService } from './orders/order-routing-evidence.service';
import { OrderRoutingResolverService } from './orders/order-routing-resolver.service';
import { MagazordOrderPollingGuardService } from './polling/polling-guard.service';
import { BlingInvoicePollingGuardService } from './polling/bling-invoice-polling-guard.service';
import { PollingCursorService } from './polling/polling-cursor.service';
import { PollingRunService } from './polling/polling-run.service';
import { InvoiceMappingRepository } from './invoices/invoice-mapping.repository';
import { InvoicePreparationService } from './invoices/invoice-preparation.service';
import { InvoiceReadinessService } from './invoices/invoice-readiness.service';
import { CancellationEventService } from './invoices/cancellation-event.service';
import { FiscalEventPreparationService } from './invoices/fiscal-event-preparation.service';
import { FiscalEventReadinessService } from './invoices/fiscal-event-readiness.service';
import { SyncLogService } from './sync/sync-log.service';
import { JobAttemptService } from './sync/job-attempt.service';
import { RetryPolicyService } from './sync/retry-policy.service';
import { SecurityModule } from '../security/security.module';
import { IntegrationAccountService } from './accounts/integration-account.service';
import { AttributeMappingService } from './catalog/attribute-mapping.service';
import { BrandMappingService } from './catalog/brand-mapping.service';
import { CatalogMappingPreparationService } from './catalog/catalog-mapping-preparation.service';
import { CatalogResolverService } from './catalog/catalog-resolver.service';
import { CategoryAttributeMappingService } from './catalog/category-attribute-mapping.service';
import { CategoryMappingService } from './catalog/category-mapping.service';

@Module({
  imports: [DatabaseModule, SecurityModule],
  providers: [
    IdempotencyService,
    IntegrationAccountRepository,
    ProductMappingRepository,
    OrderMappingRepository,
    InvoiceMappingRepository,
    InvoiceReadinessService,
    InvoicePreparationService,
    CancellationEventService,
    FiscalEventReadinessService,
    FiscalEventPreparationService,
    SyncLogService,
    JobAttemptService,
    RetryPolicyService,
    IntegrationAccountService,
    CategoryMappingService,
    BrandMappingService,
    AttributeMappingService,
    CategoryAttributeMappingService,
    CatalogResolverService,
    CatalogMappingPreparationService,
    ProductMappingService,
    ProductPreparationService,
    ProductReadinessService,
    ProductImageMappingService,
    ProductImagePreparationService,
    ProductImageReadinessService,
    ProductPriceHistoryService,
    ProductPriceReadinessService,
    ProductStockHistoryService,
    ProductStockReadinessService,
    ProductVariationMappingService,
    ProductVariationPreparationService,
    ProductVariationReadinessService,
    OrderMappingService,
    OrderSubMappingService,
    OrderSuborderReadinessService,
    OrderDepositSplitService,
    OrderItemMappingService,
    OrderReadinessService,
    OrderPreparationService,
    OrderRoutingEvidenceService,
    OrderRoutingResolverService,
    MagazordOrderPollingGuardService,
    BlingInvoicePollingGuardService,
    PollingCursorService,
    PollingRunService,
  ],
  exports: [
    IdempotencyService,
    IntegrationAccountRepository,
    ProductMappingRepository,
    OrderMappingRepository,
    InvoiceMappingRepository,
    InvoiceReadinessService,
    InvoicePreparationService,
    CancellationEventService,
    FiscalEventReadinessService,
    FiscalEventPreparationService,
    SyncLogService,
    JobAttemptService,
    RetryPolicyService,
    IntegrationAccountService,
    CategoryMappingService,
    BrandMappingService,
    AttributeMappingService,
    CategoryAttributeMappingService,
    CatalogResolverService,
    CatalogMappingPreparationService,
    ProductMappingService,
    ProductPreparationService,
    ProductReadinessService,
    ProductImageMappingService,
    ProductImagePreparationService,
    ProductImageReadinessService,
    ProductPriceHistoryService,
    ProductPriceReadinessService,
    ProductStockHistoryService,
    ProductStockReadinessService,
    ProductVariationMappingService,
    ProductVariationPreparationService,
    ProductVariationReadinessService,
    OrderMappingService,
    OrderSubMappingService,
    OrderSuborderReadinessService,
    OrderDepositSplitService,
    OrderItemMappingService,
    OrderReadinessService,
    OrderPreparationService,
    OrderRoutingEvidenceService,
    OrderRoutingResolverService,
    MagazordOrderPollingGuardService,
    BlingInvoicePollingGuardService,
    PollingCursorService,
    PollingRunService,
  ],
})
export class DomainModule {}
