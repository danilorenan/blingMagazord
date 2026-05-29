import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { DomainModule } from '../../domain/domain.module';
import { ProductImageSyncService } from '../../domain/products/product-image-sync.service';
import { ProductPriceSyncService } from '../../domain/products/product-price-sync.service';
import { ProductSimpleSyncService } from '../../domain/products/product-simple-sync.service';
import { ProductStockSyncService } from '../../domain/products/product-stock-sync.service';
import { ProductVariationSyncService } from '../../domain/products/product-variation-sync.service';
import { HttpModule } from '../../http/http.module';
import { MagazordAuthService } from './auth/magazord-auth.service';
import { MagazordCatalogClient } from './catalog/magazord-catalog.client';
import { MagazordDiagnosticsController } from './diagnostics/magazord-diagnostics.controller';
import { MagazordDiagnosticsService } from './diagnostics/magazord-diagnostics.service';
import { MagazordHomologationController } from './homologation/magazord-homologation.controller';
import { MagazordHomologationService } from './homologation/magazord-homologation.service';
import { MagazordRealSyncGuardService } from './homologation/magazord-real-sync-guard.service';
import { MagazordHttpClientFactory } from './http/magazord-http-client.factory';
import { MagazordFiscalEventsClient } from './invoices/magazord-fiscal-events.client';
import { MagazordInvoicesClient } from './invoices/magazord-invoices.client';
import { MagazordOrdersClient } from './orders/magazord-orders.client';
import { MagazordProductsClient } from './products/magazord-products.client';
import { MagazordProductImagesClient } from './products/magazord-product-images.client';
import { MagazordProductPricesClient } from './products/magazord-product-prices.client';
import { MagazordProductStocksClient } from './products/magazord-product-stocks.client';
import { MagazordProductVariationsClient } from './products/magazord-product-variations.client';

@Module({
  imports: [DatabaseModule, DomainModule, HttpModule],
  controllers: [MagazordDiagnosticsController, MagazordHomologationController],
  providers: [
    MagazordAuthService,
    MagazordHttpClientFactory,
    MagazordDiagnosticsService,
    MagazordRealSyncGuardService,
    MagazordHomologationService,
    MagazordCatalogClient,
    MagazordProductsClient,
    MagazordProductVariationsClient,
    MagazordProductImagesClient,
    MagazordProductPricesClient,
    MagazordProductStocksClient,
    MagazordOrdersClient,
    MagazordInvoicesClient,
    MagazordFiscalEventsClient,
    ProductSimpleSyncService,
    ProductVariationSyncService,
    ProductImageSyncService,
    ProductPriceSyncService,
    ProductStockSyncService,
  ],
  exports: [
    MagazordAuthService,
    MagazordHttpClientFactory,
    MagazordDiagnosticsService,
    MagazordCatalogClient,
    MagazordProductsClient,
    MagazordProductVariationsClient,
    MagazordProductImagesClient,
    MagazordProductPricesClient,
    MagazordProductStocksClient,
    MagazordOrdersClient,
    MagazordInvoicesClient,
    MagazordFiscalEventsClient,
    MagazordRealSyncGuardService,
    MagazordHomologationService,
  ],
})
export class MagazordModule {}
