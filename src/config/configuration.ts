import { validateEnv } from './env.schema';

export interface AppConfiguration {
  app: {
    environment: string;
    name: string;
    version: string;
    port: number;
    corsOrigin: string;
  };
  database: {
    url: string;
  };
  redis: {
    host: string;
    port: number;
    password?: string;
    db: number;
  };
  logging: {
    level: string;
  };
  security: {
    encryptionKey?: string;
    encryptionKeyVersion: string;
  };
  bling: {
    authBaseUrl: string;
    apiBaseUrl: string;
    tokenUrl: string;
    authorizeUrl: string;
    redirectUri: string;
    catalogCategoriesPath: string;
    catalogBrandsPath: string;
    catalogAttributesPath: string;
    productsPath: string;
    productByIdPath: string;
    contactsPath: string;
    contactsByDocumentPath: string;
    categoriesPath: string;
    categoryByIdPath: string;
    ordersPath: string;
    orderByIdPath: string;
    orderByExternalReferencePath: string;
    orderExternalReferencePrefix: string;
    invoicesPath: string;
    invoiceByIdPath: string;
    invoiceByOrderIdPath: string;
    invoiceXmlPath: string;
    invoicesUpdatedAfterQueryParam: string;
    invoicesPageQueryParam: string;
    invoicesLimitQueryParam: string;
  };
  magazord: {
    testConnectionPath: string;
    catalogCategoriesPath: string;
    catalogBrandsPath: string;
    catalogAttributesPath: string;
    productsPath: string;
    productByIdPath: string;
    productBySkuPath: string;
    productVariationsPath: string;
    productVariationByIdPath: string;
    productVariationBySkuPath: string;
    productImagesPath: string;
    productImageByIdPath: string;
    productImageByUrlPath: string;
    productPricePath: string;
    productVariationPricePath: string;
    productStockPath: string;
    productVariationStockPath: string;
    ordersPath: string;
    orderByIdPath: string;
    ordersUpdatedAfterQueryParam: string;
    invoicesPath: string;
    invoiceByIdPath: string;
    invoiceByAccessKeyPath: string;
    orderInvoicePath: string;
    invoiceRequireOrderMapping: boolean;
    invoiceRequireXml: boolean;
    invoiceCancelPath: string;
    invoiceFiscalEventPath: string;
    invoiceFiscalEventByAccessKeyPath: string;
    fiscalEventRequireReason: boolean;
    fiscalEventRequireMagazordInvoiceId: boolean;
    cameStockMovementRealEnabled: boolean;
    cameStockMovementAllowedDerivativeCodes: string;
    cameStockMovementAllowedDepositIds: string;
    cameStockMovementAllowedOriginMovements: string;
    cameStockMovementConfirmationPhrase: string;
    camePriceRealEnabled: boolean;
    camePriceAllowedDerivativeCodes: string;
    camePriceTableId: string;
    cameImageRealEnabled: boolean;
    cameImageAllowedDerivativeCodes: string;
    cameImageAllowedParentCodes: string;
    cameImageMaxImages: number;
    cameImageValidateHeadEnabled: boolean;
    cameProductRealEnabled: boolean;
    cameProductAllowedBlingProductIds: string;
    cameProductAllowedDerivativeCodes: string;
    cameProductAllowedCategoryIds: string;
    cameProductAllowedBrandIds: string;
    cameProductConfirmationPhrase: string;
    cameParentProductRealEnabled: boolean;
    cameProductDerivativeRealEnabled: boolean;
    cameParentProductAllowedCodes: string;
    cameProductDerivativeAllowedCodes: string;
    cameMagazordStoreId: string;
    cameMagazordSizeDerivationId: string;
    cameMagazordColorDerivationId: string;
    cameMagazordSizeDerivationItemId: string;
    cameMagazordColorDerivationItemId: string;
  };
  catalogJobs: {
    defaultAttempts: number;
    removeOnComplete: number;
    removeOnFail: boolean;
    backoffStrategy: 'fixed' | 'exponential';
    concurrency: number;
    enabled: boolean;
  };
  operationalJobs: {
    enabled: boolean;
    defaultAttempts: number;
    removeOnComplete: number;
    removeOnFail: boolean;
    backoffStrategy: 'fixed' | 'exponential';
    concurrency: number;
    rejectLargeXmlPayloads: boolean;
    maxPayloadBytes: number;
  };
  magazordHomologation: {
    realSyncEnabled: boolean;
    requireConfirmation: boolean;
    allowedSkus: string[];
    allowedAccountSlugs: string[];
    homologationMode: boolean;
    reportsEnabled: boolean;
    maxProductsPerRun: number;
    maxImagesPerRun: number;
    timeoutMs: number;
  };
  magazordOrderPolling: {
    enabled: boolean;
    scheduleEnabled: boolean;
    cron: string;
    lookbackMinutes: number;
    maxPages: number;
    pageSize: number;
    maxOrdersPerRun: number;
    enqueueSyncToBling: boolean;
    allowedAccountSlugs: string[];
    requireAccountAllowlist: boolean;
  };
  blingInvoicePolling: {
    enabled: boolean;
    scheduleEnabled: boolean;
    cron: string;
    lookbackMinutes: number;
    maxPages: number;
    pageSize: number;
    maxInvoicesPerRun: number;
    enqueueSyncToMagazord: boolean;
    enqueueFiscalEvents: boolean;
    allowedAccountSlugs: string[];
    requireAccountAllowlist: boolean;
    rejectLargeXml: boolean;
    maxXmlBytes: number;
  };
  blingHomologation: {
    realReadEnabled: boolean;
    realSyncEnabled: boolean;
    requireConfirmation: boolean;
    allowedAccountSlugs: string[];
    allowedOrderIds: string[];
    allowedOrderReferences: string[];
    allowedSkus: string[];
    homologationMode: boolean;
    reportsEnabled: boolean;
    maxOrdersPerRun: number;
    maxInvoicesPerRun: number;
    requestTimeoutMs: number;
    testConnectionPath: string;
    safeInvoiceLookupEnabled: boolean;
  };
  adminAuth: {
    enabled: boolean;
    headerName: string;
    apiKeyHash: string;
    allowPlaintextDevKey: boolean;
    devApiKey: string;
    requiredInProduction: boolean;
    auditEnabled: boolean;
    rateLimitEnabled: boolean;
    rateLimitWindowSeconds: number;
    rateLimitMaxRequests: number;
    ipAllowlist: string[];
    requireHttpsInProduction: boolean;
    scopeHeaderName: string;
    defaultScopes: string[];
    enforceScopes: boolean;
  };
  observability: {
    enabled: boolean;
    adminEndpointsEnabled: boolean;
    includeDebugDetails: boolean;
    maxRecentErrors: number;
    maxRecentRuns: number;
    maxRecentJobs: number;
    stalePollingMinutes: number;
    staleJobMinutes: number;
    errorRateWindowMinutes: number;
    errorRateAlertThreshold: number;
    slowJobThresholdSeconds: number;
    exportPrometheusText: boolean;
  };
  reconciliation: {
    enabled: boolean;
    adminEndpointsEnabled: boolean;
    maxFindings: number;
    maxFindingsPerEntity: number;
    allowRepairActions: boolean;
    requireConfirmationForRepair: boolean;
    repairConfirmationPhrase: string;
    staleOrderMinutes: number;
    staleInvoiceMinutes: number;
    staleCatalogMinutes: number;
    includeLowSeverity: boolean;
  };
  productionReadiness: {
    enabled: boolean;
    adminEndpointsEnabled: boolean;
    requireAdminAuthInProd: boolean;
    requireStrongEncryptionKey: boolean;
    minEncryptionKeyBytes: number;
    requireBackupDir: boolean;
    backupDir: string;
    allowBackupCommands: boolean;
    allowRestoreCommands: boolean;
    maxBackupAgeHours: number;
    requireRealFlagsDisabled: boolean;
    requirePollingDisabledByDefault: boolean;
    requireDockerHealthy: boolean;
    includeDebugDetails: boolean;
    backupPostgresContainerName: string;
    backupPostgresDatabase: string;
    backupPostgresUser: string;
    backupRetentionDays: number;
    backupFilenamePrefix: string;
  };
  realPilot: {
    enabled: boolean;
    adminEndpointsEnabled: boolean;
    requireAdminAuth: boolean;
    requireRecentBackup: boolean;
    maxBackupAgeHours: number;
    requireProductionReadiness: boolean;
    requireReconciliationNoCriticals: boolean;
    requireObservabilityOk: boolean;
    requireAccountAllowlist: boolean;
    allowedAccountSlugs: string[];
    allowedSkus: string[];
    allowedMagazordOrderIds: string[];
    allowedBlingInvoiceIds: string[];
    allowedAccessKeys: string[];
    maxProducts: number;
    maxOrders: number;
    maxInvoices: number;
    maxFiscalEvents: number;
    requireStepConfirmation: boolean;
    confirmationPhrase: string;
    allowRealMagazordWrite: boolean;
    allowRealBlingWrite: boolean;
    allowRealBlingRead: boolean;
    allowRealMagazordRead: boolean;
    requireDryRunBeforeWrite: boolean;
  };
  realPilotAssistant: {
    enabled: boolean;
    adminEndpointsEnabled: boolean;
    defaultAccountSlug: string;
    requireBackup: boolean;
    requireMagazordConnection: boolean;
    requireBlingOAuth: boolean;
    allowCreateDryRunRuns: boolean;
    allowExecuteDryRunSteps: boolean;
    blockRealExecution: boolean;
    maxSkus: number;
    maxOrders: number;
    maxInvoices: number;
  };
  realControlled: {
    enabled: boolean;
    adminEndpointsEnabled: boolean;
    requireExistingDryRun: boolean;
    requirePromotionPreview: boolean;
    requireBackup: boolean;
    requireProductionReadiness: boolean;
    requireObservability: boolean;
    requireReconciliation: boolean;
    requireAccountAllowlist: boolean;
    requireEntityAllowlist: boolean;
    requireConfirmation: boolean;
    confirmationPhrase: string;
    maxSkus: number;
    maxOrders: number;
    maxInvoices: number;
    maxFiscalEvents: number;
    blockCatalogRealSyncByDefault: boolean;
    blockOrderRealSyncByDefault: boolean;
    blockInvoiceRealSyncByDefault: boolean;
    blockFiscalEventRealSyncByDefault: boolean;
  };
  realOrderPilot: {
    enabled: boolean;
    adminEndpointsEnabled: boolean;
    requireBackup: boolean;
    requireBlingOAuth: boolean;
    requireMagazordConnection: boolean;
    requireProductMappings: boolean;
    requireDryRun: boolean;
    requireRealControlledRun: boolean;
    requireConfirmation: boolean;
    confirmationPhrase: string;
    maxOrders: number;
    maxItems: number;
    allowedAccountSlugs: string[];
    allowedMagazordOrderIds: string[];
    allowedSkus: string[];
    allowedCustomerDocuments: string[];
    blockExecutionByDefault: boolean;
    allowMagazordRead: boolean;
    allowBlingWrite: boolean;
  };
  orderRouting: {
    required: boolean;
    rules: unknown[];
  };
  firstRealOrderWizard: {
    enabled: boolean;
    adminEndpointsEnabled: boolean;
    requireBackup: boolean;
    requireBlingOAuth: boolean;
    requireMagazordConnection: boolean;
    requireSkuMapping: boolean;
    requireDryRun: boolean;
    requireRealControlled: boolean;
    requireManualVerify: boolean;
    maxOrders: number;
    maxItems: number;
    allowedAccountSlugs: string[];
    allowedMagazordOrderIds: string[];
    allowedSkus: string[];
    blockRealExecutionByDefault: boolean;
  };
  firstRealOrderPrep: {
    enabled: boolean;
    adminEndpointsEnabled: boolean;
    allowMagazordRead: boolean;
    requireAccountAllowlist: boolean;
    requireOrderAllowlist: boolean;
    requireSkuAllowlist: boolean;
    allowedAccountSlugs: string[];
    allowedMagazordOrderIds: string[];
    allowedSkus: string[];
    maxOrders: number;
    maxItems: number;
    blockBlingWrite: boolean;
    requireBackup: boolean;
    requireBlingOAuth: boolean;
    requireMagazordConnection: boolean;
    requireSkuMapping: boolean;
  };
  firstRealOrderOperation: {
    enabled: boolean;
    adminEndpointsEnabled: boolean;
    requirePrep: boolean;
    requireReadPreview: boolean;
    requireSkuAnalysis: boolean;
    requireMappingReady: boolean;
    requireDryRun: boolean;
    blockBlingWrite: boolean;
    maxOrders: number;
    maxItems: number;
  };
}

export function configuration(): AppConfiguration {
  const env = validateEnv(process.env);

  return {
    app: {
      environment: env.NODE_ENV,
      name: env.APP_NAME,
      version: env.APP_VERSION,
      port: env.APP_PORT,
      corsOrigin: env.CORS_ORIGIN,
    },
    database: {
      url: env.DATABASE_URL,
    },
    redis: {
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
      password: env.REDIS_PASSWORD || undefined,
      db: env.REDIS_DB,
    },
    logging: {
      level: env.LOG_LEVEL,
    },
    security: {
      encryptionKey: env.ENCRYPTION_KEY || undefined,
      encryptionKeyVersion: env.ENCRYPTION_KEY_VERSION,
    },
    bling: {
      authBaseUrl: env.BLING_AUTH_BASE_URL,
      apiBaseUrl: env.BLING_API_BASE_URL,
      tokenUrl: env.BLING_TOKEN_URL,
      authorizeUrl: env.BLING_AUTHORIZE_URL,
      redirectUri: env.BLING_REDIRECT_URI,
      catalogCategoriesPath: env.BLING_CATALOG_CATEGORIES_PATH,
      catalogBrandsPath: env.BLING_CATALOG_BRANDS_PATH,
      catalogAttributesPath: env.BLING_CATALOG_ATTRIBUTES_PATH,
      productsPath: env.BLING_PRODUCTS_PATH,
      productByIdPath: env.BLING_PRODUCT_BY_ID_PATH,
      contactsPath: env.BLING_CONTACTS_PATH,
      contactsByDocumentPath: env.BLING_CONTACTS_BY_DOCUMENT_PATH,
      categoriesPath: env.BLING_CATEGORIES_PATH,
      categoryByIdPath: env.BLING_CATEGORY_BY_ID_PATH,
      ordersPath: env.BLING_ORDERS_PATH,
      orderByIdPath: env.BLING_ORDER_BY_ID_PATH,
      orderByExternalReferencePath: env.BLING_ORDER_BY_EXTERNAL_REFERENCE_PATH,
      orderExternalReferencePrefix: env.BLING_ORDER_EXTERNAL_REFERENCE_PREFIX,
      invoicesPath: env.BLING_INVOICES_PATH,
      invoiceByIdPath: env.BLING_INVOICE_BY_ID_PATH,
      invoiceByOrderIdPath: env.BLING_INVOICE_BY_ORDER_ID_PATH,
      invoiceXmlPath: env.BLING_INVOICE_XML_PATH,
      invoicesUpdatedAfterQueryParam: env.BLING_INVOICES_UPDATED_AFTER_QUERY_PARAM,
      invoicesPageQueryParam: env.BLING_INVOICES_PAGE_QUERY_PARAM,
      invoicesLimitQueryParam: env.BLING_INVOICES_LIMIT_QUERY_PARAM,
    },
    magazord: {
      testConnectionPath: env.MAGAZORD_TEST_CONNECTION_PATH,
      catalogCategoriesPath: env.MAGAZORD_CATALOG_CATEGORIES_PATH,
      catalogBrandsPath: env.MAGAZORD_CATALOG_BRANDS_PATH,
      catalogAttributesPath: env.MAGAZORD_CATALOG_ATTRIBUTES_PATH,
      productsPath: env.MAGAZORD_PRODUCTS_PATH,
      productByIdPath: env.MAGAZORD_PRODUCT_BY_ID_PATH,
      productBySkuPath: env.MAGAZORD_PRODUCT_BY_SKU_PATH,
      productVariationsPath: env.MAGAZORD_PRODUCT_VARIATIONS_PATH,
      productVariationByIdPath: env.MAGAZORD_PRODUCT_VARIATION_BY_ID_PATH,
      productVariationBySkuPath: env.MAGAZORD_PRODUCT_VARIATION_BY_SKU_PATH,
      productImagesPath: env.MAGAZORD_PRODUCT_IMAGES_PATH,
      productImageByIdPath: env.MAGAZORD_PRODUCT_IMAGE_BY_ID_PATH,
      productImageByUrlPath: env.MAGAZORD_PRODUCT_IMAGE_BY_URL_PATH,
      productPricePath: env.MAGAZORD_PRODUCT_PRICE_PATH,
      productVariationPricePath: env.MAGAZORD_PRODUCT_VARIATION_PRICE_PATH,
      productStockPath: env.MAGAZORD_PRODUCT_STOCK_PATH,
      productVariationStockPath: env.MAGAZORD_PRODUCT_VARIATION_STOCK_PATH,
      ordersPath: env.MAGAZORD_ORDERS_PATH,
      orderByIdPath: env.MAGAZORD_ORDER_BY_ID_PATH,
      ordersUpdatedAfterQueryParam: env.MAGAZORD_ORDERS_UPDATED_AFTER_QUERY_PARAM,
      invoicesPath: env.MAGAZORD_INVOICES_PATH,
      invoiceByIdPath: env.MAGAZORD_INVOICE_BY_ID_PATH,
      invoiceByAccessKeyPath: env.MAGAZORD_INVOICE_BY_ACCESS_KEY_PATH,
      orderInvoicePath: env.MAGAZORD_ORDER_INVOICE_PATH,
      invoiceRequireOrderMapping: env.MAGAZORD_INVOICE_REQUIRE_ORDER_MAPPING,
      invoiceRequireXml: env.MAGAZORD_INVOICE_REQUIRE_XML,
      invoiceCancelPath: env.MAGAZORD_INVOICE_CANCEL_PATH,
      invoiceFiscalEventPath: env.MAGAZORD_INVOICE_FISCAL_EVENT_PATH,
      invoiceFiscalEventByAccessKeyPath: env.MAGAZORD_INVOICE_FISCAL_EVENT_BY_ACCESS_KEY_PATH,
      fiscalEventRequireReason: env.MAGAZORD_FISCAL_EVENT_REQUIRE_REASON,
      fiscalEventRequireMagazordInvoiceId: env.MAGAZORD_FISCAL_EVENT_REQUIRE_MAGAZORD_INVOICE_ID,
      cameStockMovementRealEnabled: env.CAME_STOCK_MOVEMENT_REAL_ENABLED,
      cameStockMovementAllowedDerivativeCodes: env.CAME_STOCK_MOVEMENT_ALLOWED_DERIVATIVE_CODES,
      cameStockMovementAllowedDepositIds: env.CAME_STOCK_MOVEMENT_ALLOWED_DEPOSIT_IDS,
      cameStockMovementAllowedOriginMovements: env.CAME_STOCK_MOVEMENT_ALLOWED_ORIGIN_MOVEMENTS,
      cameStockMovementConfirmationPhrase: env.CAME_STOCK_MOVEMENT_CONFIRMATION_PHRASE,
      camePriceRealEnabled: env.CAME_PRICE_REAL_ENABLED,
      camePriceAllowedDerivativeCodes: env.CAME_PRICE_ALLOWED_DERIVATIVE_CODES,
      camePriceTableId: env.CAME_PRICE_TABLE_ID,
      cameImageRealEnabled: env.CAME_IMAGE_REAL_ENABLED,
      cameImageAllowedDerivativeCodes: env.CAME_IMAGE_ALLOWED_DERIVATIVE_CODES,
      cameImageAllowedParentCodes: env.CAME_IMAGE_ALLOWED_PARENT_CODES,
      cameImageMaxImages: env.CAME_IMAGE_MAX_IMAGES,
      cameImageValidateHeadEnabled: env.CAME_IMAGE_VALIDATE_HEAD_ENABLED,
      cameProductRealEnabled: env.CAME_PRODUCT_REAL_ENABLED,
      cameProductAllowedBlingProductIds: env.CAME_PRODUCT_ALLOWED_BLING_PRODUCT_IDS,
      cameProductAllowedDerivativeCodes: env.CAME_PRODUCT_ALLOWED_DERIVATIVE_CODES,
      cameProductAllowedCategoryIds: env.CAME_PRODUCT_ALLOWED_CATEGORY_IDS,
      cameProductAllowedBrandIds: env.CAME_PRODUCT_ALLOWED_BRAND_IDS,
      cameProductConfirmationPhrase: env.CAME_PRODUCT_CONFIRMATION_PHRASE,
      cameParentProductRealEnabled: env.CAME_PARENT_PRODUCT_REAL_ENABLED,
      cameProductDerivativeRealEnabled: env.CAME_PRODUCT_DERIVATIVE_REAL_ENABLED,
      cameParentProductAllowedCodes: env.CAME_PARENT_PRODUCT_ALLOWED_CODES,
      cameProductDerivativeAllowedCodes: env.CAME_PRODUCT_DERIVATIVE_ALLOWED_CODES,
      cameMagazordStoreId: env.CAME_MAGAZORD_STORE_ID,
      cameMagazordSizeDerivationId: env.CAME_MAGAZORD_SIZE_DERIVATION_ID,
      cameMagazordColorDerivationId: env.CAME_MAGAZORD_COLOR_DERIVATION_ID,
      cameMagazordSizeDerivationItemId: env.CAME_MAGAZORD_SIZE_DERIVATION_ITEM_ID,
      cameMagazordColorDerivationItemId: env.CAME_MAGAZORD_COLOR_DERIVATION_ITEM_ID,
    },
    catalogJobs: {
      defaultAttempts: env.CATALOG_JOBS_DEFAULT_ATTEMPTS,
      removeOnComplete: env.CATALOG_JOBS_REMOVE_ON_COMPLETE,
      removeOnFail: env.CATALOG_JOBS_REMOVE_ON_FAIL,
      backoffStrategy: env.CATALOG_JOBS_BACKOFF_STRATEGY,
      concurrency: env.CATALOG_JOBS_CONCURRENCY,
      enabled: env.CATALOG_JOBS_ENABLED,
    },
    operationalJobs: {
      enabled: env.OPERATIONAL_JOBS_ENABLED,
      defaultAttempts: env.OPERATIONAL_JOBS_DEFAULT_ATTEMPTS,
      removeOnComplete: env.OPERATIONAL_JOBS_REMOVE_ON_COMPLETE,
      removeOnFail: env.OPERATIONAL_JOBS_REMOVE_ON_FAIL,
      backoffStrategy: env.OPERATIONAL_JOBS_BACKOFF_STRATEGY,
      concurrency: env.OPERATIONAL_JOBS_CONCURRENCY,
      rejectLargeXmlPayloads: env.OPERATIONAL_JOBS_REJECT_LARGE_XML_PAYLOADS,
      maxPayloadBytes: env.OPERATIONAL_JOBS_MAX_PAYLOAD_BYTES,
    },
    magazordHomologation: {
      realSyncEnabled: env.MAGAZORD_REAL_SYNC_ENABLED,
      requireConfirmation: env.MAGAZORD_REAL_SYNC_REQUIRE_CONFIRMATION,
      allowedSkus: parseCsv(env.MAGAZORD_REAL_SYNC_ALLOWED_SKUS),
      allowedAccountSlugs: parseCsv(env.MAGAZORD_REAL_SYNC_ALLOWED_ACCOUNT_SLUGS),
      homologationMode: env.MAGAZORD_HOMOLOGATION_MODE,
      reportsEnabled: env.MAGAZORD_HOMOLOGATION_REPORTS_ENABLED,
      maxProductsPerRun: env.MAGAZORD_REAL_SYNC_MAX_PRODUCTS_PER_RUN,
      maxImagesPerRun: env.MAGAZORD_REAL_SYNC_MAX_IMAGES_PER_RUN,
      timeoutMs: env.MAGAZORD_REAL_SYNC_TIMEOUT_MS,
    },
    magazordOrderPolling: {
      enabled: env.MAGAZORD_ORDER_POLLING_ENABLED,
      scheduleEnabled: env.MAGAZORD_ORDER_POLLING_SCHEDULE_ENABLED,
      cron: env.MAGAZORD_ORDER_POLLING_CRON,
      lookbackMinutes: env.MAGAZORD_ORDER_POLLING_LOOKBACK_MINUTES,
      maxPages: env.MAGAZORD_ORDER_POLLING_MAX_PAGES,
      pageSize: env.MAGAZORD_ORDER_POLLING_PAGE_SIZE,
      maxOrdersPerRun: env.MAGAZORD_ORDER_POLLING_MAX_ORDERS_PER_RUN,
      enqueueSyncToBling: env.MAGAZORD_ORDER_POLLING_ENQUEUE_SYNC_TO_BLING,
      allowedAccountSlugs: parseCsv(env.MAGAZORD_ORDER_POLLING_ALLOWED_ACCOUNT_SLUGS),
      requireAccountAllowlist: env.MAGAZORD_ORDER_POLLING_REQUIRE_ACCOUNT_ALLOWLIST,
    },
    blingInvoicePolling: {
      enabled: env.BLING_INVOICE_POLLING_ENABLED,
      scheduleEnabled: env.BLING_INVOICE_POLLING_SCHEDULE_ENABLED,
      cron: env.BLING_INVOICE_POLLING_CRON,
      lookbackMinutes: env.BLING_INVOICE_POLLING_LOOKBACK_MINUTES,
      maxPages: env.BLING_INVOICE_POLLING_MAX_PAGES,
      pageSize: env.BLING_INVOICE_POLLING_PAGE_SIZE,
      maxInvoicesPerRun: env.BLING_INVOICE_POLLING_MAX_INVOICES_PER_RUN,
      enqueueSyncToMagazord: env.BLING_INVOICE_POLLING_ENQUEUE_SYNC_TO_MAGAZORD,
      enqueueFiscalEvents: env.BLING_INVOICE_POLLING_ENQUEUE_FISCAL_EVENTS,
      allowedAccountSlugs: parseCsv(env.BLING_INVOICE_POLLING_ALLOWED_ACCOUNT_SLUGS),
      requireAccountAllowlist: env.BLING_INVOICE_POLLING_REQUIRE_ACCOUNT_ALLOWLIST,
      rejectLargeXml: env.BLING_INVOICE_POLLING_REJECT_LARGE_XML,
      maxXmlBytes: env.BLING_INVOICE_POLLING_MAX_XML_BYTES,
    },
    blingHomologation: {
      realReadEnabled: env.BLING_REAL_READ_ENABLED,
      realSyncEnabled: env.BLING_REAL_SYNC_ENABLED,
      requireConfirmation: env.BLING_REAL_SYNC_REQUIRE_CONFIRMATION,
      allowedAccountSlugs: parseCsv(env.BLING_REAL_ALLOWED_ACCOUNT_SLUGS),
      allowedOrderIds: parseCsv(env.BLING_REAL_ALLOWED_ORDER_IDS),
      allowedOrderReferences: parseCsv(env.BLING_REAL_ALLOWED_ORDER_REFERENCES),
      allowedSkus: parseCsv(env.BLING_REAL_ALLOWED_SKUS),
      homologationMode: env.BLING_HOMOLOGATION_MODE,
      reportsEnabled: env.BLING_HOMOLOGATION_REPORTS_ENABLED,
      maxOrdersPerRun: env.BLING_REAL_SYNC_MAX_ORDERS_PER_RUN,
      maxInvoicesPerRun: env.BLING_REAL_READ_MAX_INVOICES_PER_RUN,
      requestTimeoutMs: env.BLING_REAL_REQUEST_TIMEOUT_MS,
      testConnectionPath: env.BLING_HOMOLOGATION_TEST_CONNECTION_PATH,
      safeInvoiceLookupEnabled: env.BLING_HOMOLOGATION_SAFE_INVOICE_LOOKUP_ENABLED,
    },
    adminAuth: {
      enabled: env.ADMIN_AUTH_ENABLED,
      headerName: env.ADMIN_AUTH_HEADER_NAME.toLowerCase(),
      apiKeyHash: env.ADMIN_AUTH_API_KEY_HASH,
      allowPlaintextDevKey: env.ADMIN_AUTH_ALLOW_PLAINTEXT_DEV_KEY,
      devApiKey: env.ADMIN_AUTH_DEV_API_KEY,
      requiredInProduction: env.ADMIN_AUTH_REQUIRED_IN_PRODUCTION,
      auditEnabled: env.ADMIN_AUTH_AUDIT_ENABLED,
      rateLimitEnabled: env.ADMIN_AUTH_RATE_LIMIT_ENABLED,
      rateLimitWindowSeconds: env.ADMIN_AUTH_RATE_LIMIT_WINDOW_SECONDS,
      rateLimitMaxRequests: env.ADMIN_AUTH_RATE_LIMIT_MAX_REQUESTS,
      ipAllowlist: parseCsv(env.ADMIN_AUTH_IP_ALLOWLIST),
      requireHttpsInProduction: env.ADMIN_AUTH_REQUIRE_HTTPS_IN_PRODUCTION,
      scopeHeaderName: env.ADMIN_AUTH_SCOPE_HEADER_NAME.toLowerCase(),
      defaultScopes: parseCsv(env.ADMIN_AUTH_DEFAULT_SCOPES),
      enforceScopes: env.ADMIN_AUTH_ENFORCE_SCOPES,
    },
    observability: {
      enabled: env.OBSERVABILITY_ENABLED,
      adminEndpointsEnabled: env.OBSERVABILITY_ADMIN_ENDPOINTS_ENABLED,
      includeDebugDetails: env.OBSERVABILITY_INCLUDE_DEBUG_DETAILS,
      maxRecentErrors: env.OBSERVABILITY_MAX_RECENT_ERRORS,
      maxRecentRuns: env.OBSERVABILITY_MAX_RECENT_RUNS,
      maxRecentJobs: env.OBSERVABILITY_MAX_RECENT_JOBS,
      stalePollingMinutes: env.OBSERVABILITY_STALE_POLLING_MINUTES,
      staleJobMinutes: env.OBSERVABILITY_STALE_JOB_MINUTES,
      errorRateWindowMinutes: env.OBSERVABILITY_ERROR_RATE_WINDOW_MINUTES,
      errorRateAlertThreshold: env.OBSERVABILITY_ERROR_RATE_ALERT_THRESHOLD,
      slowJobThresholdSeconds: env.OBSERVABILITY_SLOW_JOB_THRESHOLD_SECONDS,
      exportPrometheusText: env.OBSERVABILITY_EXPORT_PROMETHEUS_TEXT,
    },
    reconciliation: {
      enabled: env.RECONCILIATION_ENABLED,
      adminEndpointsEnabled: env.RECONCILIATION_ADMIN_ENDPOINTS_ENABLED,
      maxFindings: env.RECONCILIATION_MAX_FINDINGS,
      maxFindingsPerEntity: env.RECONCILIATION_MAX_FINDINGS_PER_ENTITY,
      allowRepairActions: env.RECONCILIATION_ALLOW_REPAIR_ACTIONS,
      requireConfirmationForRepair: env.RECONCILIATION_REQUIRE_CONFIRMATION_FOR_REPAIR,
      repairConfirmationPhrase: env.RECONCILIATION_REPAIR_CONFIRMATION_PHRASE,
      staleOrderMinutes: env.RECONCILIATION_STALE_ORDER_MINUTES,
      staleInvoiceMinutes: env.RECONCILIATION_STALE_INVOICE_MINUTES,
      staleCatalogMinutes: env.RECONCILIATION_STALE_CATALOG_MINUTES,
      includeLowSeverity: env.RECONCILIATION_INCLUDE_LOW_SEVERITY,
    },
    productionReadiness: {
      enabled: env.PRODUCTION_READINESS_ENABLED,
      adminEndpointsEnabled: env.PRODUCTION_READINESS_ADMIN_ENDPOINTS_ENABLED,
      requireAdminAuthInProd: env.PRODUCTION_READINESS_REQUIRE_ADMIN_AUTH_IN_PROD,
      requireStrongEncryptionKey: env.PRODUCTION_READINESS_REQUIRE_STRONG_ENCRYPTION_KEY,
      minEncryptionKeyBytes: env.PRODUCTION_READINESS_MIN_ENCRYPTION_KEY_BYTES,
      requireBackupDir: env.PRODUCTION_READINESS_REQUIRE_BACKUP_DIR,
      backupDir: env.PRODUCTION_READINESS_BACKUP_DIR,
      allowBackupCommands: env.PRODUCTION_READINESS_ALLOW_BACKUP_COMMANDS,
      allowRestoreCommands: env.PRODUCTION_READINESS_ALLOW_RESTORE_COMMANDS,
      maxBackupAgeHours: env.PRODUCTION_READINESS_MAX_BACKUP_AGE_HOURS,
      requireRealFlagsDisabled: env.PRODUCTION_READINESS_REQUIRE_REAL_FLAGS_DISABLED,
      requirePollingDisabledByDefault: env.PRODUCTION_READINESS_REQUIRE_POLLING_DISABLED_BY_DEFAULT,
      requireDockerHealthy: env.PRODUCTION_READINESS_REQUIRE_DOCKER_HEALTHY,
      includeDebugDetails: env.PRODUCTION_READINESS_INCLUDE_DEBUG_DETAILS,
      backupPostgresContainerName: env.BACKUP_POSTGRES_CONTAINER_NAME,
      backupPostgresDatabase: env.BACKUP_POSTGRES_DATABASE,
      backupPostgresUser: env.BACKUP_POSTGRES_USER,
      backupRetentionDays: env.BACKUP_RETENTION_DAYS,
      backupFilenamePrefix: env.BACKUP_FILENAME_PREFIX,
    },
    realPilot: {
      enabled: env.REAL_PILOT_ENABLED,
      adminEndpointsEnabled: env.REAL_PILOT_ADMIN_ENDPOINTS_ENABLED,
      requireAdminAuth: env.REAL_PILOT_REQUIRE_ADMIN_AUTH,
      requireRecentBackup: env.REAL_PILOT_REQUIRE_RECENT_BACKUP,
      maxBackupAgeHours: env.REAL_PILOT_MAX_BACKUP_AGE_HOURS,
      requireProductionReadiness: env.REAL_PILOT_REQUIRE_PRODUCTION_READINESS,
      requireReconciliationNoCriticals: env.REAL_PILOT_REQUIRE_RECONCILIATION_NO_CRITICALS,
      requireObservabilityOk: env.REAL_PILOT_REQUIRE_OBSERVABILITY_OK,
      requireAccountAllowlist: env.REAL_PILOT_REQUIRE_ACCOUNT_ALLOWLIST,
      allowedAccountSlugs: parseCsv(env.REAL_PILOT_ALLOWED_ACCOUNT_SLUGS),
      allowedSkus: parseCsv(env.REAL_PILOT_ALLOWED_SKUS),
      allowedMagazordOrderIds: parseCsv(env.REAL_PILOT_ALLOWED_MAGAZORD_ORDER_IDS),
      allowedBlingInvoiceIds: parseCsv(env.REAL_PILOT_ALLOWED_BLING_INVOICE_IDS),
      allowedAccessKeys: parseCsv(env.REAL_PILOT_ALLOWED_ACCESS_KEYS),
      maxProducts: env.REAL_PILOT_MAX_PRODUCTS,
      maxOrders: env.REAL_PILOT_MAX_ORDERS,
      maxInvoices: env.REAL_PILOT_MAX_INVOICES,
      maxFiscalEvents: env.REAL_PILOT_MAX_FISCAL_EVENTS,
      requireStepConfirmation: env.REAL_PILOT_REQUIRE_STEP_CONFIRMATION,
      confirmationPhrase: env.REAL_PILOT_CONFIRMATION_PHRASE,
      allowRealMagazordWrite: env.REAL_PILOT_ALLOW_REAL_MAGAZORD_WRITE,
      allowRealBlingWrite: env.REAL_PILOT_ALLOW_REAL_BLING_WRITE,
      allowRealBlingRead: env.REAL_PILOT_ALLOW_REAL_BLING_READ,
      allowRealMagazordRead: env.REAL_PILOT_ALLOW_REAL_MAGAZORD_READ,
      requireDryRunBeforeWrite: env.REAL_PILOT_REQUIRE_DRY_RUN_BEFORE_WRITE,
    },
    realPilotAssistant: {
      enabled: env.REAL_PILOT_ASSISTANT_ENABLED,
      adminEndpointsEnabled: env.REAL_PILOT_ASSISTANT_ADMIN_ENDPOINTS_ENABLED,
      defaultAccountSlug: env.REAL_PILOT_ASSISTANT_DEFAULT_ACCOUNT_SLUG,
      requireBackup: env.REAL_PILOT_ASSISTANT_REQUIRE_BACKUP,
      requireMagazordConnection: env.REAL_PILOT_ASSISTANT_REQUIRE_MAGAZORD_CONNECTION,
      requireBlingOAuth: env.REAL_PILOT_ASSISTANT_REQUIRE_BLING_OAUTH,
      allowCreateDryRunRuns: env.REAL_PILOT_ASSISTANT_ALLOW_CREATE_DRY_RUN_RUNS,
      allowExecuteDryRunSteps: env.REAL_PILOT_ASSISTANT_ALLOW_EXECUTE_DRY_RUN_STEPS,
      blockRealExecution: env.REAL_PILOT_ASSISTANT_BLOCK_REAL_EXECUTION,
      maxSkus: env.REAL_PILOT_ASSISTANT_MAX_SKUS,
      maxOrders: env.REAL_PILOT_ASSISTANT_MAX_ORDERS,
      maxInvoices: env.REAL_PILOT_ASSISTANT_MAX_INVOICES,
    },
    realControlled: {
      enabled: env.REAL_CONTROLLED_ENABLEMENT_ENABLED,
      adminEndpointsEnabled: env.REAL_CONTROLLED_ENABLEMENT_ADMIN_ENDPOINTS_ENABLED,
      requireExistingDryRun: env.REAL_CONTROLLED_REQUIRE_EXISTING_DRY_RUN,
      requirePromotionPreview: env.REAL_CONTROLLED_REQUIRE_PROMOTION_PREVIEW,
      requireBackup: env.REAL_CONTROLLED_REQUIRE_BACKUP,
      requireProductionReadiness: env.REAL_CONTROLLED_REQUIRE_PRODUCTION_READINESS,
      requireObservability: env.REAL_CONTROLLED_REQUIRE_OBSERVABILITY,
      requireReconciliation: env.REAL_CONTROLLED_REQUIRE_RECONCILIATION,
      requireAccountAllowlist: env.REAL_CONTROLLED_REQUIRE_ACCOUNT_ALLOWLIST,
      requireEntityAllowlist: env.REAL_CONTROLLED_REQUIRE_ENTITY_ALLOWLIST,
      requireConfirmation: env.REAL_CONTROLLED_REQUIRE_CONFIRMATION,
      confirmationPhrase: env.REAL_CONTROLLED_CONFIRMATION_PHRASE,
      maxSkus: env.REAL_CONTROLLED_MAX_SKUS,
      maxOrders: env.REAL_CONTROLLED_MAX_ORDERS,
      maxInvoices: env.REAL_CONTROLLED_MAX_INVOICES,
      maxFiscalEvents: env.REAL_CONTROLLED_MAX_FISCAL_EVENTS,
      blockCatalogRealSyncByDefault: env.REAL_CONTROLLED_BLOCK_CATALOG_REAL_SYNC_BY_DEFAULT,
      blockOrderRealSyncByDefault: env.REAL_CONTROLLED_BLOCK_ORDER_REAL_SYNC_BY_DEFAULT,
      blockInvoiceRealSyncByDefault: env.REAL_CONTROLLED_BLOCK_INVOICE_REAL_SYNC_BY_DEFAULT,
      blockFiscalEventRealSyncByDefault:
        env.REAL_CONTROLLED_BLOCK_FISCAL_EVENT_REAL_SYNC_BY_DEFAULT,
    },
    realOrderPilot: {
      enabled: env.REAL_ORDER_PILOT_ENABLED,
      adminEndpointsEnabled: env.REAL_ORDER_PILOT_ADMIN_ENDPOINTS_ENABLED,
      requireBackup: env.REAL_ORDER_PILOT_REQUIRE_BACKUP,
      requireBlingOAuth: env.REAL_ORDER_PILOT_REQUIRE_BLING_OAUTH,
      requireMagazordConnection: env.REAL_ORDER_PILOT_REQUIRE_MAGAZORD_CONNECTION,
      requireProductMappings: env.REAL_ORDER_PILOT_REQUIRE_PRODUCT_MAPPINGS,
      requireDryRun: env.REAL_ORDER_PILOT_REQUIRE_DRY_RUN,
      requireRealControlledRun: env.REAL_ORDER_PILOT_REQUIRE_REAL_CONTROLLED_RUN,
      requireConfirmation: env.REAL_ORDER_PILOT_REQUIRE_CONFIRMATION,
      confirmationPhrase: env.REAL_ORDER_PILOT_CONFIRMATION_PHRASE,
      maxOrders: env.REAL_ORDER_PILOT_MAX_ORDERS,
      maxItems: env.REAL_ORDER_PILOT_MAX_ITEMS,
      allowedAccountSlugs: parseCsv(env.REAL_ORDER_PILOT_ALLOWED_ACCOUNT_SLUGS),
      allowedMagazordOrderIds: parseCsv(env.REAL_ORDER_PILOT_ALLOWED_MAGAZORD_ORDER_IDS),
      allowedSkus: parseCsv(env.REAL_ORDER_PILOT_ALLOWED_SKUS),
      allowedCustomerDocuments: parseCsv(env.REAL_ORDER_PILOT_ALLOWED_CUSTOMER_DOCUMENTS),
      blockExecutionByDefault: env.REAL_ORDER_PILOT_BLOCK_EXECUTION_BY_DEFAULT,
      allowMagazordRead: env.REAL_ORDER_PILOT_ALLOW_MAGAZORD_READ,
      allowBlingWrite: env.REAL_ORDER_PILOT_ALLOW_BLING_WRITE,
    },
    orderRouting: {
      required: env.ORDER_ROUTING_REQUIRED,
      rules: parseJsonArray(env.ORDER_ROUTING_RULES_JSON),
    },
    firstRealOrderWizard: {
      enabled: env.FIRST_REAL_ORDER_WIZARD_ENABLED,
      adminEndpointsEnabled: env.FIRST_REAL_ORDER_WIZARD_ADMIN_ENDPOINTS_ENABLED,
      requireBackup: env.FIRST_REAL_ORDER_WIZARD_REQUIRE_BACKUP,
      requireBlingOAuth: env.FIRST_REAL_ORDER_WIZARD_REQUIRE_BLING_OAUTH,
      requireMagazordConnection: env.FIRST_REAL_ORDER_WIZARD_REQUIRE_MAGAZORD_CONNECTION,
      requireSkuMapping: env.FIRST_REAL_ORDER_WIZARD_REQUIRE_SKU_MAPPING,
      requireDryRun: env.FIRST_REAL_ORDER_WIZARD_REQUIRE_DRY_RUN,
      requireRealControlled: env.FIRST_REAL_ORDER_WIZARD_REQUIRE_REAL_CONTROLLED,
      requireManualVerify: env.FIRST_REAL_ORDER_WIZARD_REQUIRE_MANUAL_VERIFY,
      maxOrders: env.FIRST_REAL_ORDER_WIZARD_MAX_ORDERS,
      maxItems: env.FIRST_REAL_ORDER_WIZARD_MAX_ITEMS,
      allowedAccountSlugs: parseCsv(env.FIRST_REAL_ORDER_WIZARD_ALLOWED_ACCOUNT_SLUGS),
      allowedMagazordOrderIds: parseCsv(env.FIRST_REAL_ORDER_WIZARD_ALLOWED_MAGAZORD_ORDER_IDS),
      allowedSkus: parseCsv(env.FIRST_REAL_ORDER_WIZARD_ALLOWED_SKUS),
      blockRealExecutionByDefault: env.FIRST_REAL_ORDER_WIZARD_BLOCK_REAL_EXECUTION_BY_DEFAULT,
    },
    firstRealOrderPrep: {
      enabled: env.FIRST_REAL_ORDER_PREP_ENABLED,
      adminEndpointsEnabled: env.FIRST_REAL_ORDER_PREP_ADMIN_ENDPOINTS_ENABLED,
      allowMagazordRead: env.FIRST_REAL_ORDER_PREP_ALLOW_MAGAZORD_READ,
      requireAccountAllowlist: env.FIRST_REAL_ORDER_PREP_REQUIRE_ACCOUNT_ALLOWLIST,
      requireOrderAllowlist: env.FIRST_REAL_ORDER_PREP_REQUIRE_ORDER_ALLOWLIST,
      requireSkuAllowlist: env.FIRST_REAL_ORDER_PREP_REQUIRE_SKU_ALLOWLIST,
      allowedAccountSlugs: parseCsv(env.FIRST_REAL_ORDER_PREP_ALLOWED_ACCOUNT_SLUGS),
      allowedMagazordOrderIds: parseCsv(env.FIRST_REAL_ORDER_PREP_ALLOWED_MAGAZORD_ORDER_IDS),
      allowedSkus: parseCsv(env.FIRST_REAL_ORDER_PREP_ALLOWED_SKUS),
      maxOrders: env.FIRST_REAL_ORDER_PREP_MAX_ORDERS,
      maxItems: env.FIRST_REAL_ORDER_PREP_MAX_ITEMS,
      blockBlingWrite: env.FIRST_REAL_ORDER_PREP_BLOCK_BLING_WRITE,
      requireBackup: env.FIRST_REAL_ORDER_PREP_REQUIRE_BACKUP,
      requireBlingOAuth: env.FIRST_REAL_ORDER_PREP_REQUIRE_BLING_OAUTH,
      requireMagazordConnection: env.FIRST_REAL_ORDER_PREP_REQUIRE_MAGAZORD_CONNECTION,
      requireSkuMapping: env.FIRST_REAL_ORDER_PREP_REQUIRE_SKU_MAPPING,
    },
    firstRealOrderOperation: {
      enabled: env.FIRST_REAL_ORDER_OPERATION_ENABLED,
      adminEndpointsEnabled: env.FIRST_REAL_ORDER_OPERATION_ADMIN_ENDPOINTS_ENABLED,
      requirePrep: env.FIRST_REAL_ORDER_OPERATION_REQUIRE_PREP,
      requireReadPreview: env.FIRST_REAL_ORDER_OPERATION_REQUIRE_READ_PREVIEW,
      requireSkuAnalysis: env.FIRST_REAL_ORDER_OPERATION_REQUIRE_SKU_ANALYSIS,
      requireMappingReady: env.FIRST_REAL_ORDER_OPERATION_REQUIRE_MAPPING_READY,
      requireDryRun: env.FIRST_REAL_ORDER_OPERATION_REQUIRE_DRY_RUN,
      blockBlingWrite: env.FIRST_REAL_ORDER_OPERATION_BLOCK_BLING_WRITE,
      maxOrders: env.FIRST_REAL_ORDER_OPERATION_MAX_ORDERS,
      maxItems: env.FIRST_REAL_ORDER_OPERATION_MAX_ITEMS,
    },
  };
}

function parseCsv(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseJsonArray(value: string | undefined): unknown[] {
  if (!value?.trim()) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
