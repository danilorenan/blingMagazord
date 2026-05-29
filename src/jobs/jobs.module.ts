import { Module } from '@nestjs/common';
import { DomainModule } from '../domain/domain.module';
import { BlingModule } from '../integrations/bling/bling.module';
import { MagazordModule } from '../integrations/magazord/magazord.module';
import { ProductImageSyncService } from '../domain/products/product-image-sync.service';
import { ProductPriceSyncService } from '../domain/products/product-price-sync.service';
import { ProductSimpleSyncService } from '../domain/products/product-simple-sync.service';
import { ProductStockSyncService } from '../domain/products/product-stock-sync.service';
import { ProductVariationSyncService } from '../domain/products/product-variation-sync.service';
import { FiscalEventMagazordSyncService } from '../domain/invoices/fiscal-event-magazord-sync.service';
import { InvoiceMagazordSyncService } from '../domain/invoices/invoice-magazord-sync.service';
import { OrderBlingSyncService } from '../domain/orders/order-bling-sync.service';
import { RedisHealthService } from './redis-health.service';
import { CatalogImageProcessor } from './processors/catalog-image.processor';
import { CatalogPriceProcessor } from './processors/catalog-price.processor';
import { CatalogProductProcessor } from './processors/catalog-product.processor';
import { CatalogStockProcessor } from './processors/catalog-stock.processor';
import { CatalogVariationProcessor } from './processors/catalog-variation.processor';
import { FiscalEventProcessor } from './processors/fiscal-event.processor';
import { InvoiceProcessor } from './processors/invoice.processor';
import { OperationsMaintenanceProcessor } from './processors/operations-maintenance.processor';
import { OrderProcessor } from './processors/order.processor';
import { SystemQueueProcessor } from './processors/system-queue.processor';
import { CatalogImageJobProducer } from './producers/catalog-image-job.producer';
import { CatalogPriceJobProducer } from './producers/catalog-price-job.producer';
import { CatalogProductJobProducer } from './producers/catalog-product-job.producer';
import { CatalogStockJobProducer } from './producers/catalog-stock-job.producer';
import { CatalogVariationJobProducer } from './producers/catalog-variation-job.producer';
import { FiscalEventJobProducer } from './producers/fiscal-event-job.producer';
import { InvoiceJobProducer } from './producers/invoice-job.producer';
import { OrderJobProducer } from './producers/order-job.producer';
import { SystemQueueProducer } from './producers/system-queue.producer';
import { CatalogJobQueueService } from './services/catalog-job-queue.service';
import { CatalogJobProcessorService } from './services/catalog-job-processor.service';
import { CatalogJobRetryService } from './services/catalog-job-retry.service';
import { JobStatusService } from './services/job-status.service';
import { OperationalJobProcessorService } from './services/operational-job-processor.service';
import { OperationalJobQueueService } from './services/operational-job-queue.service';
import { OperationalJobRetryService } from './services/operational-job-retry.service';
import { OperationalJobStatusService } from './services/operational-job-status.service';

@Module({
  imports: [DomainModule, BlingModule, MagazordModule],
  providers: [
    RedisHealthService,
    SystemQueueProducer,
    SystemQueueProcessor,
    CatalogJobQueueService,
    CatalogJobProcessorService,
    CatalogJobRetryService,
    JobStatusService,
    OperationalJobQueueService,
    OperationalJobProcessorService,
    OperationalJobRetryService,
    OperationalJobStatusService,
    CatalogProductJobProducer,
    CatalogVariationJobProducer,
    CatalogImageJobProducer,
    CatalogPriceJobProducer,
    CatalogStockJobProducer,
    OrderJobProducer,
    InvoiceJobProducer,
    FiscalEventJobProducer,
    CatalogProductProcessor,
    CatalogVariationProcessor,
    CatalogImageProcessor,
    CatalogPriceProcessor,
    CatalogStockProcessor,
    OrderProcessor,
    InvoiceProcessor,
    FiscalEventProcessor,
    OperationsMaintenanceProcessor,
    ProductSimpleSyncService,
    ProductVariationSyncService,
    ProductImageSyncService,
    ProductPriceSyncService,
    ProductStockSyncService,
    OrderBlingSyncService,
    InvoiceMagazordSyncService,
    FiscalEventMagazordSyncService,
  ],
  exports: [
    RedisHealthService,
    SystemQueueProducer,
    CatalogJobQueueService,
    CatalogJobRetryService,
    JobStatusService,
    OperationalJobQueueService,
    OperationalJobRetryService,
    OperationalJobStatusService,
    CatalogProductJobProducer,
    CatalogVariationJobProducer,
    CatalogImageJobProducer,
    CatalogPriceJobProducer,
    CatalogStockJobProducer,
    OrderJobProducer,
    InvoiceJobProducer,
    FiscalEventJobProducer,
  ],
})
export class JobsModule {}
