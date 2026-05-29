import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { DomainModule } from '../../domain/domain.module';
import { HttpModule } from '../../http/http.module';
import { SecurityModule } from '../../security/security.module';
import { BlingAuthController } from './auth/bling-auth.controller';
import { BlingAuthService } from './auth/bling-auth.service';
import { BlingOAuthStateRepository } from './auth/bling-oauth-state.repository';
import { BlingOAuthStateService } from './auth/bling-oauth-state.service';
import { BlingTokenService } from './auth/bling-token.service';
import { BlingCatalogClient } from './catalog/bling-catalog.client';
import { BlingHttpClientFactory } from './http/bling-http-client.factory';
import { BlingOrderDiagnosticsService } from './orders/bling-order-diagnostics.service';
import { BlingOrdersClient } from './orders/bling-orders.client';
import { BlingInvoicesClient } from './invoices/bling-invoices.client';
import { BlingProductsReadClient } from './products/bling-products-read.client';
import { BlingContactsClient } from './contacts/bling-contacts.client';
import { BlingContactDiagnosticsService } from './contacts/bling-contact-diagnostics.service';

@Module({
  imports: [DatabaseModule, DomainModule, HttpModule, SecurityModule],
  controllers: [BlingAuthController],
  providers: [
    BlingAuthService,
    BlingOAuthStateRepository,
    BlingOAuthStateService,
    BlingTokenService,
    BlingHttpClientFactory,
    BlingCatalogClient,
    BlingOrdersClient,
    BlingOrderDiagnosticsService,
    BlingInvoicesClient,
    BlingProductsReadClient,
    BlingContactsClient,
    BlingContactDiagnosticsService,
  ],
  exports: [
    BlingAuthService,
    BlingTokenService,
    BlingHttpClientFactory,
    BlingCatalogClient,
    BlingOrdersClient,
    BlingOrderDiagnosticsService,
    BlingInvoicesClient,
    BlingProductsReadClient,
    BlingContactsClient,
    BlingContactDiagnosticsService,
  ],
})
export class BlingModule {}
