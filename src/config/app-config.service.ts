import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfiguration } from './configuration';

@Injectable()
export class AppConfigService {
  constructor(private readonly configService: ConfigService<AppConfiguration, true>) {}

  get environment(): string {
    return this.configService.get('app.environment', { infer: true });
  }

  get name(): string {
    return this.configService.get('app.name', { infer: true });
  }

  get version(): string {
    return this.configService.get('app.version', { infer: true });
  }

  get port(): number {
    return this.configService.get('app.port', { infer: true });
  }

  get corsOrigin(): string {
    return this.configService.get('app.corsOrigin', { infer: true });
  }

  get databaseUrl(): string {
    return this.configService.get('database.url', { infer: true });
  }

  get redisHost(): string {
    return this.configService.get('redis.host', { infer: true });
  }

  get redisPort(): number {
    return this.configService.get('redis.port', { infer: true });
  }

  get redisPassword(): string | undefined {
    return this.configService.get('redis.password', { infer: true });
  }

  get redisDb(): number {
    return this.configService.get('redis.db', { infer: true });
  }

  get logLevel(): string {
    return this.configService.get('logging.level', { infer: true });
  }

  get encryptionKey(): string | undefined {
    return this.configService.get('security.encryptionKey', { infer: true });
  }

  get encryptionKeyVersion(): string {
    return this.configService.get('security.encryptionKeyVersion', { infer: true });
  }

  get blingApiBaseUrl(): string {
    return this.configService.get('bling.apiBaseUrl', { infer: true });
  }

  get blingTokenUrl(): string {
    return this.configService.get('bling.tokenUrl', { infer: true });
  }

  get blingAuthorizeUrl(): string {
    return this.configService.get('bling.authorizeUrl', { infer: true });
  }

  get blingRedirectUri(): string {
    return this.configService.get('bling.redirectUri', { infer: true });
  }

  get blingCatalogCategoriesPath(): string {
    return this.configService.get('bling.catalogCategoriesPath', { infer: true });
  }

  get blingCatalogBrandsPath(): string {
    return this.configService.get('bling.catalogBrandsPath', { infer: true });
  }

  get blingCatalogAttributesPath(): string {
    return this.configService.get('bling.catalogAttributesPath', { infer: true });
  }

  get blingProductsPath(): string {
    return this.configService.get('bling.productsPath', { infer: true });
  }

  get blingProductByIdPath(): string {
    return this.configService.get('bling.productByIdPath', { infer: true });
  }

  get blingContactsPath(): string {
    return this.configService.get('bling.contactsPath', { infer: true });
  }

  get blingContactsByDocumentPath(): string {
    return this.configService.get('bling.contactsByDocumentPath', { infer: true });
  }

  get blingCategoriesPath(): string {
    return this.configService.get('bling.categoriesPath', { infer: true });
  }

  get blingCategoryByIdPath(): string {
    return this.configService.get('bling.categoryByIdPath', { infer: true });
  }

  get blingOrdersPath(): string {
    return this.configService.get('bling.ordersPath', { infer: true });
  }

  get blingOrderByIdPath(): string {
    return this.configService.get('bling.orderByIdPath', { infer: true });
  }

  get blingOrderByExternalReferencePath(): string {
    return this.configService.get('bling.orderByExternalReferencePath', { infer: true });
  }

  get blingOrderExternalReferencePrefix(): string {
    return this.configService.get('bling.orderExternalReferencePrefix', { infer: true });
  }

  get blingInvoicesPath(): string {
    return this.configService.get('bling.invoicesPath', { infer: true });
  }

  get blingInvoiceByIdPath(): string {
    return this.configService.get('bling.invoiceByIdPath', { infer: true });
  }

  get blingInvoiceByOrderIdPath(): string {
    return this.configService.get('bling.invoiceByOrderIdPath', { infer: true });
  }

  get blingInvoiceXmlPath(): string {
    return this.configService.get('bling.invoiceXmlPath', { infer: true });
  }

  get blingInvoicesUpdatedAfterQueryParam(): string {
    return this.configService.get('bling.invoicesUpdatedAfterQueryParam', { infer: true });
  }

  get blingInvoicesPageQueryParam(): string {
    return this.configService.get('bling.invoicesPageQueryParam', { infer: true });
  }

  get blingInvoicesLimitQueryParam(): string {
    return this.configService.get('bling.invoicesLimitQueryParam', { infer: true });
  }

  get magazordTestConnectionPath(): string {
    return this.configService.get('magazord.testConnectionPath', { infer: true });
  }

  get magazordCatalogCategoriesPath(): string {
    return this.configService.get('magazord.catalogCategoriesPath', { infer: true });
  }

  get magazordCatalogBrandsPath(): string {
    return this.configService.get('magazord.catalogBrandsPath', { infer: true });
  }

  get magazordCatalogAttributesPath(): string {
    return this.configService.get('magazord.catalogAttributesPath', { infer: true });
  }

  get magazordProductsPath(): string {
    return this.configService.get('magazord.productsPath', { infer: true });
  }

  get magazordProductByIdPath(): string {
    return this.configService.get('magazord.productByIdPath', { infer: true });
  }

  get magazordProductBySkuPath(): string {
    return this.configService.get('magazord.productBySkuPath', { infer: true });
  }

  get magazordProductVariationsPath(): string {
    return this.configService.get('magazord.productVariationsPath', { infer: true });
  }

  get magazordProductVariationByIdPath(): string {
    return this.configService.get('magazord.productVariationByIdPath', { infer: true });
  }

  get magazordProductVariationBySkuPath(): string {
    return this.configService.get('magazord.productVariationBySkuPath', { infer: true });
  }

  get magazordProductImagesPath(): string {
    return this.configService.get('magazord.productImagesPath', { infer: true });
  }

  get magazordProductImageByIdPath(): string {
    return this.configService.get('magazord.productImageByIdPath', { infer: true });
  }

  get magazordProductImageByUrlPath(): string {
    return this.configService.get('magazord.productImageByUrlPath', { infer: true });
  }

  get magazordProductPricePath(): string {
    return this.configService.get('magazord.productPricePath', { infer: true });
  }

  get magazordProductVariationPricePath(): string {
    return this.configService.get('magazord.productVariationPricePath', { infer: true });
  }

  get magazordProductStockPath(): string {
    return this.configService.get('magazord.productStockPath', { infer: true });
  }

  get magazordProductVariationStockPath(): string {
    return this.configService.get('magazord.productVariationStockPath', { infer: true });
  }

  get cameStockMovementRealEnabled(): boolean {
    return this.configService.get('magazord.cameStockMovementRealEnabled', { infer: true });
  }

  get cameStockMovementAllowedDerivativeCodes(): string[] {
    return splitCsv(
      this.configService.get('magazord.cameStockMovementAllowedDerivativeCodes', { infer: true }),
    );
  }

  get cameStockMovementAllowedDepositIds(): string[] {
    return splitCsv(
      this.configService.get('magazord.cameStockMovementAllowedDepositIds', { infer: true }),
    );
  }

  get cameStockMovementAllowedOriginMovements(): string[] {
    return splitCsv(
      this.configService.get('magazord.cameStockMovementAllowedOriginMovements', {
        infer: true,
      }),
    );
  }

  get cameStockMovementConfirmationPhrase(): string {
    return this.configService.get('magazord.cameStockMovementConfirmationPhrase', { infer: true });
  }

  get camePriceRealEnabled(): boolean {
    return this.configService.get('magazord.camePriceRealEnabled', { infer: true });
  }

  get camePriceAllowedDerivativeCodes(): string[] {
    return splitCsv(
      this.configService.get('magazord.camePriceAllowedDerivativeCodes', { infer: true }),
    );
  }

  get camePriceTableId(): string {
    return this.configService.get('magazord.camePriceTableId', { infer: true });
  }

  get cameImageRealEnabled(): boolean {
    return this.configService.get('magazord.cameImageRealEnabled', { infer: true });
  }

  get cameImageAllowedDerivativeCodes(): string[] {
    return splitCsv(
      this.configService.get('magazord.cameImageAllowedDerivativeCodes', { infer: true }),
    );
  }

  get cameImageAllowedParentCodes(): string[] {
    return splitCsv(
      this.configService.get('magazord.cameImageAllowedParentCodes', { infer: true }),
    );
  }

  get cameImageMaxImages(): number {
    return this.configService.get('magazord.cameImageMaxImages', { infer: true });
  }

  get cameImageValidateHeadEnabled(): boolean {
    return this.configService.get('magazord.cameImageValidateHeadEnabled', { infer: true });
  }

  get cameProductRealEnabled(): boolean {
    return this.configService.get('magazord.cameProductRealEnabled', { infer: true });
  }

  get cameProductAllowedBlingProductIds(): string[] {
    return splitCsv(
      this.configService.get('magazord.cameProductAllowedBlingProductIds', { infer: true }),
    );
  }

  get cameProductAllowedDerivativeCodes(): string[] {
    return splitCsv(
      this.configService.get('magazord.cameProductAllowedDerivativeCodes', { infer: true }),
    );
  }

  get cameProductAllowedCategoryIds(): string[] {
    return splitCsv(
      this.configService.get('magazord.cameProductAllowedCategoryIds', { infer: true }),
    );
  }

  get cameProductAllowedBrandIds(): string[] {
    return splitCsv(this.configService.get('magazord.cameProductAllowedBrandIds', { infer: true }));
  }

  get cameProductConfirmationPhrase(): string {
    return this.configService.get('magazord.cameProductConfirmationPhrase', { infer: true });
  }

  get cameParentProductRealEnabled(): boolean {
    return this.configService.get('magazord.cameParentProductRealEnabled', { infer: true });
  }

  get cameProductDerivativeRealEnabled(): boolean {
    return this.configService.get('magazord.cameProductDerivativeRealEnabled', { infer: true });
  }

  get cameParentProductAllowedCodes(): string[] {
    return splitCsv(
      this.configService.get('magazord.cameParentProductAllowedCodes', { infer: true }),
    );
  }

  get cameProductDerivativeAllowedCodes(): string[] {
    return splitCsv(
      this.configService.get('magazord.cameProductDerivativeAllowedCodes', { infer: true }),
    );
  }

  get cameMagazordStoreId(): string {
    return this.configService.get('magazord.cameMagazordStoreId', { infer: true });
  }

  get cameMagazordSizeDerivationId(): string {
    return this.configService.get('magazord.cameMagazordSizeDerivationId', { infer: true });
  }

  get cameMagazordColorDerivationId(): string {
    return this.configService.get('magazord.cameMagazordColorDerivationId', { infer: true });
  }

  get cameMagazordSizeDerivationItemId(): string {
    return this.configService.get('magazord.cameMagazordSizeDerivationItemId', { infer: true });
  }

  get cameMagazordColorDerivationItemId(): string {
    return this.configService.get('magazord.cameMagazordColorDerivationItemId', { infer: true });
  }

  get magazordOrdersPath(): string {
    return this.configService.get('magazord.ordersPath', { infer: true });
  }

  get magazordOrderByIdPath(): string {
    return this.configService.get('magazord.orderByIdPath', { infer: true });
  }

  get magazordOrdersUpdatedAfterQueryParam(): string {
    return this.configService.get('magazord.ordersUpdatedAfterQueryParam', { infer: true });
  }

  get magazordInvoicesPath(): string {
    return this.configService.get('magazord.invoicesPath', { infer: true });
  }

  get magazordInvoiceByIdPath(): string {
    return this.configService.get('magazord.invoiceByIdPath', { infer: true });
  }

  get magazordInvoiceByAccessKeyPath(): string {
    return this.configService.get('magazord.invoiceByAccessKeyPath', { infer: true });
  }

  get magazordOrderInvoicePath(): string {
    return this.configService.get('magazord.orderInvoicePath', { infer: true });
  }

  get magazordInvoiceRequireOrderMapping(): boolean {
    return this.configService.get('magazord.invoiceRequireOrderMapping', { infer: true });
  }

  get magazordInvoiceRequireXml(): boolean {
    return this.configService.get('magazord.invoiceRequireXml', { infer: true });
  }

  get magazordInvoiceCancelPath(): string {
    return this.configService.get('magazord.invoiceCancelPath', { infer: true });
  }

  get magazordInvoiceFiscalEventPath(): string {
    return this.configService.get('magazord.invoiceFiscalEventPath', { infer: true });
  }

  get magazordInvoiceFiscalEventByAccessKeyPath(): string {
    return this.configService.get('magazord.invoiceFiscalEventByAccessKeyPath', { infer: true });
  }

  get magazordFiscalEventRequireReason(): boolean {
    return this.configService.get('magazord.fiscalEventRequireReason', { infer: true });
  }

  get magazordFiscalEventRequireMagazordInvoiceId(): boolean {
    return this.configService.get('magazord.fiscalEventRequireMagazordInvoiceId', { infer: true });
  }

  get catalogJobsDefaultAttempts(): number {
    return this.configService.get('catalogJobs.defaultAttempts', { infer: true });
  }

  get catalogJobsRemoveOnComplete(): number {
    return this.configService.get('catalogJobs.removeOnComplete', { infer: true });
  }

  get catalogJobsRemoveOnFail(): boolean {
    return this.configService.get('catalogJobs.removeOnFail', { infer: true });
  }

  get catalogJobsBackoffStrategy(): 'fixed' | 'exponential' {
    return this.configService.get('catalogJobs.backoffStrategy', { infer: true });
  }

  get catalogJobsConcurrency(): number {
    return this.configService.get('catalogJobs.concurrency', { infer: true });
  }

  get catalogJobsEnabled(): boolean {
    return this.configService.get('catalogJobs.enabled', { infer: true });
  }

  get operationalJobsEnabled(): boolean {
    return this.configService.get('operationalJobs.enabled', { infer: true });
  }

  get operationalJobsDefaultAttempts(): number {
    return this.configService.get('operationalJobs.defaultAttempts', { infer: true });
  }

  get operationalJobsRemoveOnComplete(): number {
    return this.configService.get('operationalJobs.removeOnComplete', { infer: true });
  }

  get operationalJobsRemoveOnFail(): boolean {
    return this.configService.get('operationalJobs.removeOnFail', { infer: true });
  }

  get operationalJobsBackoffStrategy(): 'fixed' | 'exponential' {
    return this.configService.get('operationalJobs.backoffStrategy', { infer: true });
  }

  get operationalJobsConcurrency(): number {
    return this.configService.get('operationalJobs.concurrency', { infer: true });
  }

  get operationalJobsRejectLargeXmlPayloads(): boolean {
    return this.configService.get('operationalJobs.rejectLargeXmlPayloads', { infer: true });
  }

  get operationalJobsMaxPayloadBytes(): number {
    return this.configService.get('operationalJobs.maxPayloadBytes', { infer: true });
  }

  get magazordRealSyncEnabled(): boolean {
    return this.configService.get('magazordHomologation.realSyncEnabled', { infer: true });
  }

  get magazordRealSyncRequireConfirmation(): boolean {
    return this.configService.get('magazordHomologation.requireConfirmation', { infer: true });
  }

  get magazordRealSyncAllowedSkus(): string[] {
    return this.configService.get('magazordHomologation.allowedSkus', { infer: true });
  }

  get magazordRealSyncAllowedAccountSlugs(): string[] {
    return this.configService.get('magazordHomologation.allowedAccountSlugs', { infer: true });
  }

  get magazordHomologationMode(): boolean {
    return this.configService.get('magazordHomologation.homologationMode', { infer: true });
  }

  get magazordHomologationReportsEnabled(): boolean {
    return this.configService.get('magazordHomologation.reportsEnabled', { infer: true });
  }

  get magazordRealSyncMaxProductsPerRun(): number {
    return this.configService.get('magazordHomologation.maxProductsPerRun', { infer: true });
  }

  get magazordRealSyncMaxImagesPerRun(): number {
    return this.configService.get('magazordHomologation.maxImagesPerRun', { infer: true });
  }

  get magazordRealSyncTimeoutMs(): number {
    return this.configService.get('magazordHomologation.timeoutMs', { infer: true });
  }

  get magazordOrderPollingEnabled(): boolean {
    return this.configService.get('magazordOrderPolling.enabled', { infer: true });
  }

  get magazordOrderPollingScheduleEnabled(): boolean {
    return this.configService.get('magazordOrderPolling.scheduleEnabled', { infer: true });
  }

  get magazordOrderPollingCron(): string {
    return this.configService.get('magazordOrderPolling.cron', { infer: true });
  }

  get magazordOrderPollingLookbackMinutes(): number {
    return this.configService.get('magazordOrderPolling.lookbackMinutes', { infer: true });
  }

  get magazordOrderPollingMaxPages(): number {
    return this.configService.get('magazordOrderPolling.maxPages', { infer: true });
  }

  get magazordOrderPollingPageSize(): number {
    return this.configService.get('magazordOrderPolling.pageSize', { infer: true });
  }

  get magazordOrderPollingMaxOrdersPerRun(): number {
    return this.configService.get('magazordOrderPolling.maxOrdersPerRun', { infer: true });
  }

  get magazordOrderPollingEnqueueSyncToBling(): boolean {
    return this.configService.get('magazordOrderPolling.enqueueSyncToBling', { infer: true });
  }

  get magazordOrderPollingAllowedAccountSlugs(): string[] {
    return this.configService.get('magazordOrderPolling.allowedAccountSlugs', { infer: true });
  }

  get magazordOrderPollingRequireAccountAllowlist(): boolean {
    return this.configService.get('magazordOrderPolling.requireAccountAllowlist', { infer: true });
  }

  get blingInvoicePollingEnabled(): boolean {
    return this.configService.get('blingInvoicePolling.enabled', { infer: true });
  }

  get blingInvoicePollingScheduleEnabled(): boolean {
    return this.configService.get('blingInvoicePolling.scheduleEnabled', { infer: true });
  }

  get blingInvoicePollingCron(): string {
    return this.configService.get('blingInvoicePolling.cron', { infer: true });
  }

  get blingInvoicePollingLookbackMinutes(): number {
    return this.configService.get('blingInvoicePolling.lookbackMinutes', { infer: true });
  }

  get blingInvoicePollingMaxPages(): number {
    return this.configService.get('blingInvoicePolling.maxPages', { infer: true });
  }

  get blingInvoicePollingPageSize(): number {
    return this.configService.get('blingInvoicePolling.pageSize', { infer: true });
  }

  get blingInvoicePollingMaxInvoicesPerRun(): number {
    return this.configService.get('blingInvoicePolling.maxInvoicesPerRun', { infer: true });
  }

  get blingInvoicePollingEnqueueSyncToMagazord(): boolean {
    return this.configService.get('blingInvoicePolling.enqueueSyncToMagazord', { infer: true });
  }

  get blingInvoicePollingEnqueueFiscalEvents(): boolean {
    return this.configService.get('blingInvoicePolling.enqueueFiscalEvents', { infer: true });
  }

  get blingInvoicePollingAllowedAccountSlugs(): string[] {
    return this.configService.get('blingInvoicePolling.allowedAccountSlugs', { infer: true });
  }

  get blingInvoicePollingRequireAccountAllowlist(): boolean {
    return this.configService.get('blingInvoicePolling.requireAccountAllowlist', { infer: true });
  }

  get blingInvoicePollingRejectLargeXml(): boolean {
    return this.configService.get('blingInvoicePolling.rejectLargeXml', { infer: true });
  }

  get blingInvoicePollingMaxXmlBytes(): number {
    return this.configService.get('blingInvoicePolling.maxXmlBytes', { infer: true });
  }

  get blingRealReadEnabled(): boolean {
    return this.configService.get('blingHomologation.realReadEnabled', { infer: true });
  }

  get blingRealSyncEnabled(): boolean {
    return this.configService.get('blingHomologation.realSyncEnabled', { infer: true });
  }

  get blingRealSyncRequireConfirmation(): boolean {
    return this.configService.get('blingHomologation.requireConfirmation', { infer: true });
  }

  get blingRealAllowedAccountSlugs(): string[] {
    return this.configService.get('blingHomologation.allowedAccountSlugs', { infer: true });
  }

  get blingRealAllowedOrderIds(): string[] {
    return this.configService.get('blingHomologation.allowedOrderIds', { infer: true });
  }

  get blingRealAllowedOrderReferences(): string[] {
    return this.configService.get('blingHomologation.allowedOrderReferences', { infer: true });
  }

  get blingRealAllowedSkus(): string[] {
    return this.configService.get('blingHomologation.allowedSkus', { infer: true });
  }

  get blingHomologationMode(): boolean {
    return this.configService.get('blingHomologation.homologationMode', { infer: true });
  }

  get blingHomologationReportsEnabled(): boolean {
    return this.configService.get('blingHomologation.reportsEnabled', { infer: true });
  }

  get blingRealSyncMaxOrdersPerRun(): number {
    return this.configService.get('blingHomologation.maxOrdersPerRun', { infer: true });
  }

  get blingRealReadMaxInvoicesPerRun(): number {
    return this.configService.get('blingHomologation.maxInvoicesPerRun', { infer: true });
  }

  get blingRealRequestTimeoutMs(): number {
    return this.configService.get('blingHomologation.requestTimeoutMs', { infer: true });
  }

  get blingHomologationTestConnectionPath(): string {
    return this.configService.get('blingHomologation.testConnectionPath', { infer: true });
  }

  get blingHomologationSafeInvoiceLookupEnabled(): boolean {
    return this.configService.get('blingHomologation.safeInvoiceLookupEnabled', { infer: true });
  }

  get adminAuthEnabled(): boolean {
    return this.configService.get('adminAuth.enabled', { infer: true });
  }

  get adminAuthHeaderName(): string {
    return this.configService.get('adminAuth.headerName', { infer: true });
  }

  get adminAuthApiKeyHash(): string {
    return this.configService.get('adminAuth.apiKeyHash', { infer: true });
  }

  get adminAuthAllowPlaintextDevKey(): boolean {
    return this.configService.get('adminAuth.allowPlaintextDevKey', { infer: true });
  }

  get adminAuthDevApiKey(): string {
    return this.configService.get('adminAuth.devApiKey', { infer: true });
  }

  get adminAuthRequiredInProduction(): boolean {
    return this.configService.get('adminAuth.requiredInProduction', { infer: true });
  }

  get adminAuthAuditEnabled(): boolean {
    return this.configService.get('adminAuth.auditEnabled', { infer: true });
  }

  get adminAuthRateLimitEnabled(): boolean {
    return this.configService.get('adminAuth.rateLimitEnabled', { infer: true });
  }

  get adminAuthRateLimitWindowSeconds(): number {
    return this.configService.get('adminAuth.rateLimitWindowSeconds', { infer: true });
  }

  get adminAuthRateLimitMaxRequests(): number {
    return this.configService.get('adminAuth.rateLimitMaxRequests', { infer: true });
  }

  get adminAuthIpAllowlist(): string[] {
    return this.configService.get('adminAuth.ipAllowlist', { infer: true });
  }

  get adminAuthRequireHttpsInProduction(): boolean {
    return this.configService.get('adminAuth.requireHttpsInProduction', { infer: true });
  }

  get adminAuthScopeHeaderName(): string {
    return this.configService.get('adminAuth.scopeHeaderName', { infer: true });
  }

  get adminAuthDefaultScopes(): string[] {
    return this.configService.get('adminAuth.defaultScopes', { infer: true });
  }

  get adminAuthEnforceScopes(): boolean {
    return this.configService.get('adminAuth.enforceScopes', { infer: true });
  }

  get observabilityEnabled(): boolean {
    return this.configService.get('observability.enabled', { infer: true });
  }

  get observabilityAdminEndpointsEnabled(): boolean {
    return this.configService.get('observability.adminEndpointsEnabled', { infer: true });
  }

  get observabilityIncludeDebugDetails(): boolean {
    return this.configService.get('observability.includeDebugDetails', { infer: true });
  }

  get observabilityMaxRecentErrors(): number {
    return this.configService.get('observability.maxRecentErrors', { infer: true });
  }

  get observabilityMaxRecentRuns(): number {
    return this.configService.get('observability.maxRecentRuns', { infer: true });
  }

  get observabilityMaxRecentJobs(): number {
    return this.configService.get('observability.maxRecentJobs', { infer: true });
  }

  get observabilityStalePollingMinutes(): number {
    return this.configService.get('observability.stalePollingMinutes', { infer: true });
  }

  get observabilityStaleJobMinutes(): number {
    return this.configService.get('observability.staleJobMinutes', { infer: true });
  }

  get observabilityErrorRateWindowMinutes(): number {
    return this.configService.get('observability.errorRateWindowMinutes', { infer: true });
  }

  get observabilityErrorRateAlertThreshold(): number {
    return this.configService.get('observability.errorRateAlertThreshold', { infer: true });
  }

  get observabilitySlowJobThresholdSeconds(): number {
    return this.configService.get('observability.slowJobThresholdSeconds', { infer: true });
  }

  get observabilityExportPrometheusText(): boolean {
    return this.configService.get('observability.exportPrometheusText', { infer: true });
  }

  get reconciliationEnabled(): boolean {
    return this.configService.get('reconciliation.enabled', { infer: true });
  }

  get reconciliationAdminEndpointsEnabled(): boolean {
    return this.configService.get('reconciliation.adminEndpointsEnabled', { infer: true });
  }

  get reconciliationMaxFindings(): number {
    return this.configService.get('reconciliation.maxFindings', { infer: true });
  }

  get reconciliationMaxFindingsPerEntity(): number {
    return this.configService.get('reconciliation.maxFindingsPerEntity', { infer: true });
  }

  get reconciliationAllowRepairActions(): boolean {
    return this.configService.get('reconciliation.allowRepairActions', { infer: true });
  }

  get reconciliationRequireConfirmationForRepair(): boolean {
    return this.configService.get('reconciliation.requireConfirmationForRepair', { infer: true });
  }

  get reconciliationRepairConfirmationPhrase(): string {
    return this.configService.get('reconciliation.repairConfirmationPhrase', { infer: true });
  }

  get reconciliationStaleOrderMinutes(): number {
    return this.configService.get('reconciliation.staleOrderMinutes', { infer: true });
  }

  get reconciliationStaleInvoiceMinutes(): number {
    return this.configService.get('reconciliation.staleInvoiceMinutes', { infer: true });
  }

  get reconciliationStaleCatalogMinutes(): number {
    return this.configService.get('reconciliation.staleCatalogMinutes', { infer: true });
  }

  get reconciliationIncludeLowSeverity(): boolean {
    return this.configService.get('reconciliation.includeLowSeverity', { infer: true });
  }

  get productionReadinessEnabled(): boolean {
    return this.configService.get('productionReadiness.enabled', { infer: true });
  }

  get productionReadinessAdminEndpointsEnabled(): boolean {
    return this.configService.get('productionReadiness.adminEndpointsEnabled', { infer: true });
  }

  get productionReadinessRequireAdminAuthInProd(): boolean {
    return this.configService.get('productionReadiness.requireAdminAuthInProd', { infer: true });
  }

  get productionReadinessRequireStrongEncryptionKey(): boolean {
    return this.configService.get('productionReadiness.requireStrongEncryptionKey', {
      infer: true,
    });
  }

  get productionReadinessMinEncryptionKeyBytes(): number {
    return this.configService.get('productionReadiness.minEncryptionKeyBytes', { infer: true });
  }

  get productionReadinessRequireBackupDir(): boolean {
    return this.configService.get('productionReadiness.requireBackupDir', { infer: true });
  }

  get productionReadinessBackupDir(): string {
    return this.configService.get('productionReadiness.backupDir', { infer: true });
  }

  get productionReadinessAllowBackupCommands(): boolean {
    return this.configService.get('productionReadiness.allowBackupCommands', { infer: true });
  }

  get productionReadinessAllowRestoreCommands(): boolean {
    return this.configService.get('productionReadiness.allowRestoreCommands', { infer: true });
  }

  get productionReadinessMaxBackupAgeHours(): number {
    return this.configService.get('productionReadiness.maxBackupAgeHours', { infer: true });
  }

  get productionReadinessRequireRealFlagsDisabled(): boolean {
    return this.configService.get('productionReadiness.requireRealFlagsDisabled', { infer: true });
  }

  get productionReadinessRequirePollingDisabledByDefault(): boolean {
    return this.configService.get('productionReadiness.requirePollingDisabledByDefault', {
      infer: true,
    });
  }

  get productionReadinessRequireDockerHealthy(): boolean {
    return this.configService.get('productionReadiness.requireDockerHealthy', { infer: true });
  }

  get productionReadinessIncludeDebugDetails(): boolean {
    return this.configService.get('productionReadiness.includeDebugDetails', { infer: true });
  }

  get backupPostgresContainerName(): string {
    return this.configService.get('productionReadiness.backupPostgresContainerName', {
      infer: true,
    });
  }

  get backupPostgresDatabase(): string {
    return this.configService.get('productionReadiness.backupPostgresDatabase', { infer: true });
  }

  get backupPostgresUser(): string {
    return this.configService.get('productionReadiness.backupPostgresUser', { infer: true });
  }

  get backupRetentionDays(): number {
    return this.configService.get('productionReadiness.backupRetentionDays', { infer: true });
  }

  get backupFilenamePrefix(): string {
    return this.configService.get('productionReadiness.backupFilenamePrefix', { infer: true });
  }

  get realPilotEnabled(): boolean {
    return this.configService.get('realPilot.enabled', { infer: true });
  }

  get realPilotAdminEndpointsEnabled(): boolean {
    return this.configService.get('realPilot.adminEndpointsEnabled', { infer: true });
  }

  get realPilotRequireAdminAuth(): boolean {
    return this.configService.get('realPilot.requireAdminAuth', { infer: true });
  }

  get realPilotRequireRecentBackup(): boolean {
    return this.configService.get('realPilot.requireRecentBackup', { infer: true });
  }

  get realPilotMaxBackupAgeHours(): number {
    return this.configService.get('realPilot.maxBackupAgeHours', { infer: true });
  }

  get realPilotRequireProductionReadiness(): boolean {
    return this.configService.get('realPilot.requireProductionReadiness', { infer: true });
  }

  get realPilotRequireReconciliationNoCriticals(): boolean {
    return this.configService.get('realPilot.requireReconciliationNoCriticals', { infer: true });
  }

  get realPilotRequireObservabilityOk(): boolean {
    return this.configService.get('realPilot.requireObservabilityOk', { infer: true });
  }

  get realPilotRequireAccountAllowlist(): boolean {
    return this.configService.get('realPilot.requireAccountAllowlist', { infer: true });
  }

  get realPilotAllowedAccountSlugs(): string[] {
    return this.configService.get('realPilot.allowedAccountSlugs', { infer: true });
  }

  get realPilotAllowedSkus(): string[] {
    return this.configService.get('realPilot.allowedSkus', { infer: true });
  }

  get realPilotAllowedMagazordOrderIds(): string[] {
    return this.configService.get('realPilot.allowedMagazordOrderIds', { infer: true });
  }

  get realPilotAllowedBlingInvoiceIds(): string[] {
    return this.configService.get('realPilot.allowedBlingInvoiceIds', { infer: true });
  }

  get realPilotAllowedAccessKeys(): string[] {
    return this.configService.get('realPilot.allowedAccessKeys', { infer: true });
  }

  get realPilotMaxProducts(): number {
    return this.configService.get('realPilot.maxProducts', { infer: true });
  }

  get realPilotMaxOrders(): number {
    return this.configService.get('realPilot.maxOrders', { infer: true });
  }

  get realPilotMaxInvoices(): number {
    return this.configService.get('realPilot.maxInvoices', { infer: true });
  }

  get realPilotMaxFiscalEvents(): number {
    return this.configService.get('realPilot.maxFiscalEvents', { infer: true });
  }

  get realPilotRequireStepConfirmation(): boolean {
    return this.configService.get('realPilot.requireStepConfirmation', { infer: true });
  }

  get realPilotConfirmationPhrase(): string {
    return this.configService.get('realPilot.confirmationPhrase', { infer: true });
  }

  get realPilotAllowRealMagazordWrite(): boolean {
    return this.configService.get('realPilot.allowRealMagazordWrite', { infer: true });
  }

  get realPilotAllowRealBlingWrite(): boolean {
    return this.configService.get('realPilot.allowRealBlingWrite', { infer: true });
  }

  get realPilotAllowRealBlingRead(): boolean {
    return this.configService.get('realPilot.allowRealBlingRead', { infer: true });
  }

  get realPilotAllowRealMagazordRead(): boolean {
    return this.configService.get('realPilot.allowRealMagazordRead', { infer: true });
  }

  get realPilotRequireDryRunBeforeWrite(): boolean {
    return this.configService.get('realPilot.requireDryRunBeforeWrite', { infer: true });
  }

  get realPilotAssistantEnabled(): boolean {
    return this.configService.get('realPilotAssistant.enabled', { infer: true });
  }

  get realPilotAssistantAdminEndpointsEnabled(): boolean {
    return this.configService.get('realPilotAssistant.adminEndpointsEnabled', { infer: true });
  }

  get realPilotAssistantDefaultAccountSlug(): string {
    return this.configService.get('realPilotAssistant.defaultAccountSlug', { infer: true });
  }

  get realPilotAssistantRequireBackup(): boolean {
    return this.configService.get('realPilotAssistant.requireBackup', { infer: true });
  }

  get realPilotAssistantRequireMagazordConnection(): boolean {
    return this.configService.get('realPilotAssistant.requireMagazordConnection', { infer: true });
  }

  get realPilotAssistantRequireBlingOAuth(): boolean {
    return this.configService.get('realPilotAssistant.requireBlingOAuth', { infer: true });
  }

  get realPilotAssistantAllowCreateDryRunRuns(): boolean {
    return this.configService.get('realPilotAssistant.allowCreateDryRunRuns', { infer: true });
  }

  get realPilotAssistantAllowExecuteDryRunSteps(): boolean {
    return this.configService.get('realPilotAssistant.allowExecuteDryRunSteps', { infer: true });
  }

  get realPilotAssistantBlockRealExecution(): boolean {
    return this.configService.get('realPilotAssistant.blockRealExecution', { infer: true });
  }

  get realPilotAssistantMaxSkus(): number {
    return this.configService.get('realPilotAssistant.maxSkus', { infer: true });
  }

  get realPilotAssistantMaxOrders(): number {
    return this.configService.get('realPilotAssistant.maxOrders', { infer: true });
  }

  get realPilotAssistantMaxInvoices(): number {
    return this.configService.get('realPilotAssistant.maxInvoices', { infer: true });
  }

  get realControlledEnabled(): boolean {
    return this.configService.get('realControlled.enabled', { infer: true });
  }

  get realControlledAdminEndpointsEnabled(): boolean {
    return this.configService.get('realControlled.adminEndpointsEnabled', { infer: true });
  }

  get realControlledRequireExistingDryRun(): boolean {
    return this.configService.get('realControlled.requireExistingDryRun', { infer: true });
  }

  get realControlledRequirePromotionPreview(): boolean {
    return this.configService.get('realControlled.requirePromotionPreview', { infer: true });
  }

  get realControlledRequireBackup(): boolean {
    return this.configService.get('realControlled.requireBackup', { infer: true });
  }

  get realControlledRequireProductionReadiness(): boolean {
    return this.configService.get('realControlled.requireProductionReadiness', { infer: true });
  }

  get realControlledRequireObservability(): boolean {
    return this.configService.get('realControlled.requireObservability', { infer: true });
  }

  get realControlledRequireReconciliation(): boolean {
    return this.configService.get('realControlled.requireReconciliation', { infer: true });
  }

  get realControlledRequireAccountAllowlist(): boolean {
    return this.configService.get('realControlled.requireAccountAllowlist', { infer: true });
  }

  get realControlledRequireEntityAllowlist(): boolean {
    return this.configService.get('realControlled.requireEntityAllowlist', { infer: true });
  }

  get realControlledRequireConfirmation(): boolean {
    return this.configService.get('realControlled.requireConfirmation', { infer: true });
  }

  get realControlledConfirmationPhrase(): string {
    return this.configService.get('realControlled.confirmationPhrase', { infer: true });
  }

  get realControlledMaxSkus(): number {
    return this.configService.get('realControlled.maxSkus', { infer: true });
  }

  get realControlledMaxOrders(): number {
    return this.configService.get('realControlled.maxOrders', { infer: true });
  }

  get realControlledMaxInvoices(): number {
    return this.configService.get('realControlled.maxInvoices', { infer: true });
  }

  get realControlledMaxFiscalEvents(): number {
    return this.configService.get('realControlled.maxFiscalEvents', { infer: true });
  }

  get realControlledBlockCatalogRealSyncByDefault(): boolean {
    return this.configService.get('realControlled.blockCatalogRealSyncByDefault', { infer: true });
  }

  get realControlledBlockOrderRealSyncByDefault(): boolean {
    return this.configService.get('realControlled.blockOrderRealSyncByDefault', { infer: true });
  }

  get realControlledBlockInvoiceRealSyncByDefault(): boolean {
    return this.configService.get('realControlled.blockInvoiceRealSyncByDefault', { infer: true });
  }

  get realControlledBlockFiscalEventRealSyncByDefault(): boolean {
    return this.configService.get('realControlled.blockFiscalEventRealSyncByDefault', {
      infer: true,
    });
  }

  get realOrderPilotEnabled(): boolean {
    return this.configService.get('realOrderPilot.enabled', { infer: true });
  }

  get realOrderPilotAdminEndpointsEnabled(): boolean {
    return this.configService.get('realOrderPilot.adminEndpointsEnabled', { infer: true });
  }

  get realOrderPilotRequireBackup(): boolean {
    return this.configService.get('realOrderPilot.requireBackup', { infer: true });
  }

  get realOrderPilotRequireBlingOAuth(): boolean {
    return this.configService.get('realOrderPilot.requireBlingOAuth', { infer: true });
  }

  get realOrderPilotRequireMagazordConnection(): boolean {
    return this.configService.get('realOrderPilot.requireMagazordConnection', { infer: true });
  }

  get realOrderPilotRequireProductMappings(): boolean {
    return this.configService.get('realOrderPilot.requireProductMappings', { infer: true });
  }

  get realOrderPilotRequireDryRun(): boolean {
    return this.configService.get('realOrderPilot.requireDryRun', { infer: true });
  }

  get realOrderPilotRequireRealControlledRun(): boolean {
    return this.configService.get('realOrderPilot.requireRealControlledRun', { infer: true });
  }

  get realOrderPilotRequireConfirmation(): boolean {
    return this.configService.get('realOrderPilot.requireConfirmation', { infer: true });
  }

  get realOrderPilotConfirmationPhrase(): string {
    return this.configService.get('realOrderPilot.confirmationPhrase', { infer: true });
  }

  get realOrderPilotMaxOrders(): number {
    return this.configService.get('realOrderPilot.maxOrders', { infer: true });
  }

  get realOrderPilotMaxItems(): number {
    return this.configService.get('realOrderPilot.maxItems', { infer: true });
  }

  get realOrderPilotAllowedAccountSlugs(): string[] {
    return this.configService.get('realOrderPilot.allowedAccountSlugs', { infer: true });
  }

  get realOrderPilotAllowedMagazordOrderIds(): string[] {
    return this.configService.get('realOrderPilot.allowedMagazordOrderIds', { infer: true });
  }

  get realOrderPilotAllowedSkus(): string[] {
    return this.configService.get('realOrderPilot.allowedSkus', { infer: true });
  }

  get realOrderPilotAllowedCustomerDocuments(): string[] {
    return this.configService.get('realOrderPilot.allowedCustomerDocuments', { infer: true });
  }

  get realOrderPilotBlockExecutionByDefault(): boolean {
    return this.configService.get('realOrderPilot.blockExecutionByDefault', { infer: true });
  }

  get realOrderPilotAllowMagazordRead(): boolean {
    return this.configService.get('realOrderPilot.allowMagazordRead', { infer: true });
  }

  get realOrderPilotAllowBlingWrite(): boolean {
    return this.configService.get('realOrderPilot.allowBlingWrite', { infer: true });
  }

  get orderRoutingRequired(): boolean {
    return this.configService.get('orderRouting.required', { infer: true });
  }

  get orderRoutingRules(): unknown[] {
    return this.configService.get('orderRouting.rules', { infer: true });
  }

  get firstRealOrderWizardEnabled(): boolean {
    return this.configService.get('firstRealOrderWizard.enabled', { infer: true });
  }

  get firstRealOrderWizardAdminEndpointsEnabled(): boolean {
    return this.configService.get('firstRealOrderWizard.adminEndpointsEnabled', { infer: true });
  }

  get firstRealOrderWizardRequireBackup(): boolean {
    return this.configService.get('firstRealOrderWizard.requireBackup', { infer: true });
  }

  get firstRealOrderWizardRequireBlingOAuth(): boolean {
    return this.configService.get('firstRealOrderWizard.requireBlingOAuth', { infer: true });
  }

  get firstRealOrderWizardRequireMagazordConnection(): boolean {
    return this.configService.get('firstRealOrderWizard.requireMagazordConnection', {
      infer: true,
    });
  }

  get firstRealOrderWizardRequireSkuMapping(): boolean {
    return this.configService.get('firstRealOrderWizard.requireSkuMapping', { infer: true });
  }

  get firstRealOrderWizardRequireDryRun(): boolean {
    return this.configService.get('firstRealOrderWizard.requireDryRun', { infer: true });
  }

  get firstRealOrderWizardRequireRealControlled(): boolean {
    return this.configService.get('firstRealOrderWizard.requireRealControlled', { infer: true });
  }

  get firstRealOrderWizardRequireManualVerify(): boolean {
    return this.configService.get('firstRealOrderWizard.requireManualVerify', { infer: true });
  }

  get firstRealOrderWizardMaxOrders(): number {
    return this.configService.get('firstRealOrderWizard.maxOrders', { infer: true });
  }

  get firstRealOrderWizardMaxItems(): number {
    return this.configService.get('firstRealOrderWizard.maxItems', { infer: true });
  }

  get firstRealOrderWizardAllowedAccountSlugs(): string[] {
    return this.configService.get('firstRealOrderWizard.allowedAccountSlugs', { infer: true });
  }

  get firstRealOrderWizardAllowedMagazordOrderIds(): string[] {
    return this.configService.get('firstRealOrderWizard.allowedMagazordOrderIds', { infer: true });
  }

  get firstRealOrderWizardAllowedSkus(): string[] {
    return this.configService.get('firstRealOrderWizard.allowedSkus', { infer: true });
  }

  get firstRealOrderWizardBlockRealExecutionByDefault(): boolean {
    return this.configService.get('firstRealOrderWizard.blockRealExecutionByDefault', {
      infer: true,
    });
  }

  get firstRealOrderPrepEnabled(): boolean {
    return this.configService.get('firstRealOrderPrep.enabled', { infer: true });
  }

  get firstRealOrderPrepAdminEndpointsEnabled(): boolean {
    return this.configService.get('firstRealOrderPrep.adminEndpointsEnabled', { infer: true });
  }

  get firstRealOrderPrepAllowMagazordRead(): boolean {
    return this.configService.get('firstRealOrderPrep.allowMagazordRead', { infer: true });
  }

  get firstRealOrderPrepRequireAccountAllowlist(): boolean {
    return this.configService.get('firstRealOrderPrep.requireAccountAllowlist', { infer: true });
  }

  get firstRealOrderPrepRequireOrderAllowlist(): boolean {
    return this.configService.get('firstRealOrderPrep.requireOrderAllowlist', { infer: true });
  }

  get firstRealOrderPrepRequireSkuAllowlist(): boolean {
    return this.configService.get('firstRealOrderPrep.requireSkuAllowlist', { infer: true });
  }

  get firstRealOrderPrepAllowedAccountSlugs(): string[] {
    return this.configService.get('firstRealOrderPrep.allowedAccountSlugs', { infer: true });
  }

  get firstRealOrderPrepAllowedMagazordOrderIds(): string[] {
    return this.configService.get('firstRealOrderPrep.allowedMagazordOrderIds', { infer: true });
  }

  get firstRealOrderPrepAllowedSkus(): string[] {
    return this.configService.get('firstRealOrderPrep.allowedSkus', { infer: true });
  }

  get firstRealOrderPrepMaxOrders(): number {
    return this.configService.get('firstRealOrderPrep.maxOrders', { infer: true });
  }

  get firstRealOrderPrepMaxItems(): number {
    return this.configService.get('firstRealOrderPrep.maxItems', { infer: true });
  }

  get firstRealOrderPrepBlockBlingWrite(): boolean {
    return this.configService.get('firstRealOrderPrep.blockBlingWrite', { infer: true });
  }

  get firstRealOrderPrepRequireBackup(): boolean {
    return this.configService.get('firstRealOrderPrep.requireBackup', { infer: true });
  }

  get firstRealOrderPrepRequireBlingOAuth(): boolean {
    return this.configService.get('firstRealOrderPrep.requireBlingOAuth', { infer: true });
  }

  get firstRealOrderPrepRequireMagazordConnection(): boolean {
    return this.configService.get('firstRealOrderPrep.requireMagazordConnection', { infer: true });
  }

  get firstRealOrderPrepRequireSkuMapping(): boolean {
    return this.configService.get('firstRealOrderPrep.requireSkuMapping', { infer: true });
  }

  get firstRealOrderOperationEnabled(): boolean {
    return this.configService.get('firstRealOrderOperation.enabled', { infer: true });
  }

  get firstRealOrderOperationAdminEndpointsEnabled(): boolean {
    return this.configService.get('firstRealOrderOperation.adminEndpointsEnabled', {
      infer: true,
    });
  }

  get firstRealOrderOperationRequirePrep(): boolean {
    return this.configService.get('firstRealOrderOperation.requirePrep', { infer: true });
  }

  get firstRealOrderOperationRequireReadPreview(): boolean {
    return this.configService.get('firstRealOrderOperation.requireReadPreview', { infer: true });
  }

  get firstRealOrderOperationRequireSkuAnalysis(): boolean {
    return this.configService.get('firstRealOrderOperation.requireSkuAnalysis', { infer: true });
  }

  get firstRealOrderOperationRequireMappingReady(): boolean {
    return this.configService.get('firstRealOrderOperation.requireMappingReady', { infer: true });
  }

  get firstRealOrderOperationRequireDryRun(): boolean {
    return this.configService.get('firstRealOrderOperation.requireDryRun', { infer: true });
  }

  get firstRealOrderOperationBlockBlingWrite(): boolean {
    return this.configService.get('firstRealOrderOperation.blockBlingWrite', { infer: true });
  }

  get firstRealOrderOperationMaxOrders(): number {
    return this.configService.get('firstRealOrderOperation.maxOrders', { infer: true });
  }

  get firstRealOrderOperationMaxItems(): number {
    return this.configService.get('firstRealOrderOperation.maxItems', { infer: true });
  }
}

function splitCsv(value: string): string[] {
  return value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}
