import { z } from 'zod';

const nodeEnvSchema = z.enum(['development', 'test', 'staging', 'production']);
const logLevelSchema = z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']);
const urlSchema = z.url();
const booleanStringSchema = z.preprocess((value) => {
  if (typeof value === 'string') {
    return value.trim().toLowerCase() === 'true';
  }
  return value;
}, z.boolean());
const encryptionKeySchema = z
  .string()
  .min(1)
  .refine((value) => {
    if (!value.startsWith('base64:')) {
      return false;
    }

    const decoded = Buffer.from(value.slice('base64:'.length), 'base64');
    return decoded.length === 32;
  }, 'ENCRYPTION_KEY must be a base64: encoded 32-byte key');

export const envSchema = z
  .object({
    NODE_ENV: nodeEnvSchema.default('development'),
    APP_NAME: z.string().min(1).default('bling-magazord-middleware'),
    APP_VERSION: z.string().min(1).default('0.1.0'),
    APP_PORT: z.coerce.number().int().positive().max(65535).default(3000),
    DATABASE_URL: z.string().min(1),
    REDIS_HOST: z.string().min(1),
    REDIS_PORT: z.coerce.number().int().positive().max(65535),
    REDIS_PASSWORD: z.string().optional().default(''),
    REDIS_DB: z.coerce.number().int().min(0).default(0),
    LOG_LEVEL: logLevelSchema.default('info'),
    CORS_ORIGIN: z.string().min(1).default('http://localhost:3000'),
    ENCRYPTION_KEY: z.string().optional().default(''),
    ENCRYPTION_KEY_VERSION: z.string().min(1).default('v1'),
    BLING_AUTH_BASE_URL: urlSchema.default('https://www.bling.com.br/Api/v3/oauth'),
    BLING_API_BASE_URL: urlSchema.default('https://api.bling.com.br/Api/v3'),
    BLING_TOKEN_URL: urlSchema.default('https://www.bling.com.br/Api/v3/oauth/token'),
    BLING_AUTHORIZE_URL: urlSchema.default('https://www.bling.com.br/Api/v3/oauth/authorize'),
    BLING_REDIRECT_URI: urlSchema.default('http://localhost:3000/admin/bling/oauth/callback'),
    BLING_CATALOG_CATEGORIES_PATH: z.string().trim().min(1).default('/categorias'),
    BLING_CATALOG_BRANDS_PATH: z.string().trim().min(1).default('/marcas'),
    BLING_CATALOG_ATTRIBUTES_PATH: z.string().trim().min(1).default('/caracteristicas'),
    BLING_PRODUCTS_PATH: z.string().trim().min(1).default('/produtos'),
    BLING_PRODUCT_BY_ID_PATH: z.string().trim().min(1).default('/produtos/{id}'),
    BLING_CONTACTS_PATH: z.string().trim().min(1).default('/contatos'),
    BLING_CONTACTS_BY_DOCUMENT_PATH: z
      .string()
      .trim()
      .min(1)
      .default('/contatos?pesquisa={document}'),
    BLING_CATEGORIES_PATH: z.string().trim().min(1).default('/categorias/produtos'),
    BLING_CATEGORY_BY_ID_PATH: z.string().trim().min(1).default('/categorias/produtos/{id}'),
    BLING_ORDERS_PATH: z.string().trim().min(1).default('/pedidos/vendas'),
    BLING_ORDER_BY_ID_PATH: z.string().trim().min(1).default('/pedidos/vendas/{id}'),
    BLING_ORDER_BY_EXTERNAL_REFERENCE_PATH: z
      .string()
      .trim()
      .min(1)
      .default('/pedidos/vendas?numeroLoja={externalReference}'),
    BLING_ORDER_EXTERNAL_REFERENCE_PREFIX: z.string().trim().min(1).default('MAGAZORD'),
    BLING_INVOICES_PATH: z.string().trim().min(1).default('/notas/fiscais'),
    BLING_INVOICE_BY_ID_PATH: z.string().trim().min(1).default('/notas/fiscais/{id}'),
    BLING_INVOICE_BY_ORDER_ID_PATH: z
      .string()
      .trim()
      .min(1)
      .default('/notas/fiscais?pedidoId={blingOrderId}'),
    BLING_INVOICE_XML_PATH: z.string().trim().min(1).default('/notas/fiscais/{id}/xml'),
    BLING_INVOICES_UPDATED_AFTER_QUERY_PARAM: z.string().trim().min(1).default('updatedAfter'),
    BLING_INVOICES_PAGE_QUERY_PARAM: z.string().trim().min(1).default('page'),
    BLING_INVOICES_LIMIT_QUERY_PARAM: z.string().trim().min(1).default('limit'),
    MAGAZORD_TEST_CONNECTION_PATH: z.string().trim().min(1).default('/status'),
    MAGAZORD_CATALOG_CATEGORIES_PATH: z.string().trim().min(1).default('/categorias'),
    MAGAZORD_CATALOG_BRANDS_PATH: z.string().trim().min(1).default('/marcas'),
    MAGAZORD_CATALOG_ATTRIBUTES_PATH: z.string().trim().min(1).default('/caracteristicas'),
    MAGAZORD_PRODUCTS_PATH: z.string().trim().min(1).default('/produtos'),
    MAGAZORD_PRODUCT_BY_ID_PATH: z.string().trim().min(1).default('/produtos/{id}'),
    MAGAZORD_PRODUCT_BY_SKU_PATH: z.string().trim().min(1).default('/produtos?codigo={sku}'),
    MAGAZORD_PRODUCT_VARIATIONS_PATH: z
      .string()
      .trim()
      .min(1)
      .default('/produtos/{productId}/variacoes'),
    MAGAZORD_PRODUCT_VARIATION_BY_ID_PATH: z
      .string()
      .trim()
      .min(1)
      .default('/produtos/{productId}/variacoes/{variationId}'),
    MAGAZORD_PRODUCT_VARIATION_BY_SKU_PATH: z
      .string()
      .trim()
      .min(1)
      .default('/produtos/{productId}/variacoes?codigo={sku}'),
    MAGAZORD_PRODUCT_IMAGES_PATH: z.string().trim().min(1).default('/produtos/{productId}/imagens'),
    MAGAZORD_PRODUCT_IMAGE_BY_ID_PATH: z
      .string()
      .trim()
      .min(1)
      .default('/produtos/{productId}/imagens/{imageId}'),
    MAGAZORD_PRODUCT_IMAGE_BY_URL_PATH: z
      .string()
      .trim()
      .min(1)
      .default('/produtos/{productId}/imagens?url={url}'),
    MAGAZORD_PRODUCT_PRICE_PATH: z.string().trim().min(1).default('/produtos/{productId}/preco'),
    MAGAZORD_PRODUCT_VARIATION_PRICE_PATH: z
      .string()
      .trim()
      .min(1)
      .default('/produtos/{productId}/variacoes/{variationId}/preco'),
    MAGAZORD_PRODUCT_STOCK_PATH: z.string().trim().min(1).default('/produtos/{productId}/estoque'),
    MAGAZORD_PRODUCT_VARIATION_STOCK_PATH: z
      .string()
      .trim()
      .min(1)
      .default('/produtos/{productId}/variacoes/{variationId}/estoque'),
    MAGAZORD_ORDERS_PATH: z.string().trim().min(1).default('/pedidos'),
    MAGAZORD_ORDER_BY_ID_PATH: z.string().trim().min(1).default('/pedidos/{id}'),
    MAGAZORD_ORDERS_UPDATED_AFTER_QUERY_PARAM: z.string().trim().min(1).default('updatedAfter'),
    MAGAZORD_INVOICES_PATH: z.string().trim().min(1).default('/notas-fiscais'),
    MAGAZORD_INVOICE_BY_ID_PATH: z.string().trim().min(1).default('/notas-fiscais/{id}'),
    MAGAZORD_INVOICE_BY_ACCESS_KEY_PATH: z
      .string()
      .trim()
      .min(1)
      .default('/notas-fiscais?chaveAcesso={accessKey}'),
    MAGAZORD_ORDER_INVOICE_PATH: z.string().trim().min(1).default('/pedidos/{orderId}/nota-fiscal'),
    MAGAZORD_INVOICE_REQUIRE_ORDER_MAPPING: booleanStringSchema.default(true),
    MAGAZORD_INVOICE_REQUIRE_XML: booleanStringSchema.default(true),
    MAGAZORD_INVOICE_CANCEL_PATH: z
      .string()
      .trim()
      .min(1)
      .default('/notas-fiscais/{invoiceId}/cancelamento'),
    MAGAZORD_INVOICE_FISCAL_EVENT_PATH: z
      .string()
      .trim()
      .min(1)
      .default('/notas-fiscais/{invoiceId}/eventos'),
    MAGAZORD_INVOICE_FISCAL_EVENT_BY_ACCESS_KEY_PATH: z
      .string()
      .trim()
      .min(1)
      .default('/notas-fiscais/eventos?chaveAcesso={accessKey}'),
    MAGAZORD_FISCAL_EVENT_REQUIRE_REASON: booleanStringSchema.default(true),
    MAGAZORD_FISCAL_EVENT_REQUIRE_MAGAZORD_INVOICE_ID: booleanStringSchema.default(false),
    CATALOG_JOBS_DEFAULT_ATTEMPTS: z.coerce.number().int().positive().default(5),
    CATALOG_JOBS_REMOVE_ON_COMPLETE: z.coerce.number().int().nonnegative().default(1000),
    CATALOG_JOBS_REMOVE_ON_FAIL: booleanStringSchema.default(false),
    CATALOG_JOBS_BACKOFF_STRATEGY: z.enum(['fixed', 'exponential']).default('exponential'),
    CATALOG_JOBS_CONCURRENCY: z.coerce.number().int().positive().default(3),
    CATALOG_JOBS_ENABLED: booleanStringSchema.default(true),
    OPERATIONAL_JOBS_ENABLED: booleanStringSchema.default(true),
    OPERATIONAL_JOBS_DEFAULT_ATTEMPTS: z.coerce.number().int().positive().default(5),
    OPERATIONAL_JOBS_REMOVE_ON_COMPLETE: z.coerce.number().int().nonnegative().default(1000),
    OPERATIONAL_JOBS_REMOVE_ON_FAIL: booleanStringSchema.default(false),
    OPERATIONAL_JOBS_BACKOFF_STRATEGY: z.enum(['fixed', 'exponential']).default('exponential'),
    OPERATIONAL_JOBS_CONCURRENCY: z.coerce.number().int().positive().default(2),
    OPERATIONAL_JOBS_REJECT_LARGE_XML_PAYLOADS: booleanStringSchema.default(true),
    OPERATIONAL_JOBS_MAX_PAYLOAD_BYTES: z.coerce.number().int().positive().default(65_536),
    MAGAZORD_REAL_SYNC_ENABLED: booleanStringSchema.default(false),
    MAGAZORD_REAL_SYNC_REQUIRE_CONFIRMATION: booleanStringSchema.default(true),
    MAGAZORD_REAL_SYNC_ALLOWED_SKUS: z.string().optional().default(''),
    MAGAZORD_REAL_SYNC_ALLOWED_ACCOUNT_SLUGS: z.string().optional().default(''),
    MAGAZORD_HOMOLOGATION_MODE: booleanStringSchema.default(true),
    MAGAZORD_HOMOLOGATION_REPORTS_ENABLED: booleanStringSchema.default(true),
    MAGAZORD_REAL_SYNC_MAX_PRODUCTS_PER_RUN: z.coerce.number().int().positive().default(1),
    MAGAZORD_REAL_SYNC_MAX_IMAGES_PER_RUN: z.coerce.number().int().positive().default(5),
    MAGAZORD_REAL_SYNC_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
    CAME_STOCK_MOVEMENT_REAL_ENABLED: booleanStringSchema.default(false),
    CAME_STOCK_MOVEMENT_ALLOWED_DERIVATIVE_CODES: z.string().optional().default(''),
    CAME_STOCK_MOVEMENT_ALLOWED_DEPOSIT_IDS: z.string().optional().default('251'),
    CAME_STOCK_MOVEMENT_ALLOWED_ORIGIN_MOVEMENTS: z.string().optional().default(''),
    CAME_STOCK_MOVEMENT_CONFIRMATION_PHRASE: z
      .string()
      .trim()
      .min(1)
      .default('I_UNDERSTAND_THIS_MOVES_REAL_MAGAZORD_STOCK_FOR_CAME_251'),
    CAME_PRICE_REAL_ENABLED: booleanStringSchema.default(false),
    CAME_PRICE_ALLOWED_DERIVATIVE_CODES: z.string().optional().default(''),
    CAME_PRICE_TABLE_ID: z.string().optional().default(''),
    CAME_IMAGE_REAL_ENABLED: booleanStringSchema.default(false),
    CAME_IMAGE_ALLOWED_DERIVATIVE_CODES: z.string().optional().default(''),
    CAME_IMAGE_ALLOWED_PARENT_CODES: z.string().optional().default(''),
    CAME_IMAGE_MAX_IMAGES: z.coerce.number().int().positive().max(5).default(1),
    CAME_IMAGE_VALIDATE_HEAD_ENABLED: booleanStringSchema.default(false),
    CAME_PRODUCT_REAL_ENABLED: booleanStringSchema.default(false),
    CAME_PRODUCT_ALLOWED_BLING_PRODUCT_IDS: z.string().optional().default(''),
    CAME_PRODUCT_ALLOWED_DERIVATIVE_CODES: z.string().optional().default(''),
    CAME_PRODUCT_ALLOWED_CATEGORY_IDS: z.string().optional().default(''),
    CAME_PRODUCT_ALLOWED_BRAND_IDS: z.string().optional().default(''),
    CAME_PRODUCT_CONFIRMATION_PHRASE: z
      .string()
      .trim()
      .min(1)
      .default('I_UNDERSTAND_THIS_CREATES_REAL_MAGAZORD_PRODUCT_FOR_CAME_251'),
    CAME_PARENT_PRODUCT_REAL_ENABLED: booleanStringSchema.default(false),
    CAME_PRODUCT_DERIVATIVE_REAL_ENABLED: booleanStringSchema.default(false),
    CAME_PARENT_PRODUCT_ALLOWED_CODES: z.string().optional().default(''),
    CAME_PRODUCT_DERIVATIVE_ALLOWED_CODES: z.string().optional().default(''),
    CAME_MAGAZORD_STORE_ID: z.string().optional().default(''),
    CAME_MAGAZORD_SIZE_DERIVATION_ID: z.string().optional().default(''),
    CAME_MAGAZORD_COLOR_DERIVATION_ID: z.string().optional().default(''),
    CAME_MAGAZORD_SIZE_DERIVATION_ITEM_ID: z.string().optional().default(''),
    CAME_MAGAZORD_COLOR_DERIVATION_ITEM_ID: z.string().optional().default(''),
    MAGAZORD_ORDER_POLLING_ENABLED: booleanStringSchema.default(false),
    MAGAZORD_ORDER_POLLING_SCHEDULE_ENABLED: booleanStringSchema.default(false),
    MAGAZORD_ORDER_POLLING_CRON: z.string().trim().min(1).default('*/10 * * * *'),
    MAGAZORD_ORDER_POLLING_LOOKBACK_MINUTES: z.coerce.number().int().positive().default(30),
    MAGAZORD_ORDER_POLLING_MAX_PAGES: z.coerce.number().int().positive().default(3),
    MAGAZORD_ORDER_POLLING_PAGE_SIZE: z.coerce.number().int().positive().default(50),
    MAGAZORD_ORDER_POLLING_MAX_ORDERS_PER_RUN: z.coerce.number().int().positive().default(100),
    MAGAZORD_ORDER_POLLING_ENQUEUE_SYNC_TO_BLING: booleanStringSchema.default(false),
    MAGAZORD_ORDER_POLLING_ALLOWED_ACCOUNT_SLUGS: z.string().optional().default(''),
    MAGAZORD_ORDER_POLLING_REQUIRE_ACCOUNT_ALLOWLIST: booleanStringSchema.default(true),
    BLING_INVOICE_POLLING_ENABLED: booleanStringSchema.default(false),
    BLING_INVOICE_POLLING_SCHEDULE_ENABLED: booleanStringSchema.default(false),
    BLING_INVOICE_POLLING_CRON: z.string().trim().min(1).default('*/15 * * * *'),
    BLING_INVOICE_POLLING_LOOKBACK_MINUTES: z.coerce.number().int().positive().default(60),
    BLING_INVOICE_POLLING_MAX_PAGES: z.coerce.number().int().positive().default(3),
    BLING_INVOICE_POLLING_PAGE_SIZE: z.coerce.number().int().positive().default(50),
    BLING_INVOICE_POLLING_MAX_INVOICES_PER_RUN: z.coerce.number().int().positive().default(100),
    BLING_INVOICE_POLLING_ENQUEUE_SYNC_TO_MAGAZORD: booleanStringSchema.default(false),
    BLING_INVOICE_POLLING_ENQUEUE_FISCAL_EVENTS: booleanStringSchema.default(false),
    BLING_INVOICE_POLLING_ALLOWED_ACCOUNT_SLUGS: z.string().optional().default(''),
    BLING_INVOICE_POLLING_REQUIRE_ACCOUNT_ALLOWLIST: booleanStringSchema.default(true),
    BLING_INVOICE_POLLING_REJECT_LARGE_XML: booleanStringSchema.default(true),
    BLING_INVOICE_POLLING_MAX_XML_BYTES: z.coerce.number().int().positive().default(65_536),
    BLING_REAL_READ_ENABLED: booleanStringSchema.default(false),
    BLING_REAL_SYNC_ENABLED: booleanStringSchema.default(false),
    BLING_REAL_SYNC_REQUIRE_CONFIRMATION: booleanStringSchema.default(true),
    BLING_REAL_ALLOWED_ACCOUNT_SLUGS: z.string().optional().default(''),
    BLING_REAL_ALLOWED_ORDER_IDS: z.string().optional().default(''),
    BLING_REAL_ALLOWED_ORDER_REFERENCES: z.string().optional().default(''),
    BLING_REAL_ALLOWED_SKUS: z.string().optional().default(''),
    BLING_HOMOLOGATION_MODE: booleanStringSchema.default(true),
    BLING_HOMOLOGATION_REPORTS_ENABLED: booleanStringSchema.default(true),
    BLING_REAL_SYNC_MAX_ORDERS_PER_RUN: z.coerce.number().int().positive().default(1),
    BLING_REAL_READ_MAX_INVOICES_PER_RUN: z.coerce.number().int().positive().default(5),
    BLING_REAL_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
    BLING_HOMOLOGATION_TEST_CONNECTION_PATH: z.string().trim().min(1).default('/produtos'),
    BLING_HOMOLOGATION_SAFE_INVOICE_LOOKUP_ENABLED: booleanStringSchema.default(false),
    ADMIN_AUTH_ENABLED: booleanStringSchema.default(false),
    ADMIN_AUTH_HEADER_NAME: z.string().trim().min(1).default('x-admin-api-key'),
    ADMIN_AUTH_API_KEY_HASH: z.string().optional().default(''),
    ADMIN_AUTH_ALLOW_PLAINTEXT_DEV_KEY: booleanStringSchema.default(false),
    ADMIN_AUTH_DEV_API_KEY: z.string().optional().default(''),
    ADMIN_AUTH_REQUIRED_IN_PRODUCTION: booleanStringSchema.default(true),
    ADMIN_AUTH_AUDIT_ENABLED: booleanStringSchema.default(true),
    ADMIN_AUTH_RATE_LIMIT_ENABLED: booleanStringSchema.default(true),
    ADMIN_AUTH_RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().positive().default(60),
    ADMIN_AUTH_RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(120),
    ADMIN_AUTH_IP_ALLOWLIST: z.string().optional().default(''),
    ADMIN_AUTH_REQUIRE_HTTPS_IN_PRODUCTION: booleanStringSchema.default(true),
    ADMIN_AUTH_SCOPE_HEADER_NAME: z.string().trim().min(1).default('x-admin-scope'),
    ADMIN_AUTH_DEFAULT_SCOPES: z.string().trim().min(1).default('admin:read,admin:write'),
    ADMIN_AUTH_ENFORCE_SCOPES: booleanStringSchema.default(true),
    OBSERVABILITY_ENABLED: booleanStringSchema.default(true),
    OBSERVABILITY_ADMIN_ENDPOINTS_ENABLED: booleanStringSchema.default(true),
    OBSERVABILITY_INCLUDE_DEBUG_DETAILS: booleanStringSchema.default(false),
    OBSERVABILITY_MAX_RECENT_ERRORS: z.coerce.number().int().positive().default(50),
    OBSERVABILITY_MAX_RECENT_RUNS: z.coerce.number().int().positive().default(20),
    OBSERVABILITY_MAX_RECENT_JOBS: z.coerce.number().int().positive().default(50),
    OBSERVABILITY_STALE_POLLING_MINUTES: z.coerce.number().int().positive().default(60),
    OBSERVABILITY_STALE_JOB_MINUTES: z.coerce.number().int().positive().default(30),
    OBSERVABILITY_ERROR_RATE_WINDOW_MINUTES: z.coerce.number().int().positive().default(60),
    OBSERVABILITY_ERROR_RATE_ALERT_THRESHOLD: z.coerce.number().int().positive().default(10),
    OBSERVABILITY_SLOW_JOB_THRESHOLD_SECONDS: z.coerce.number().int().positive().default(120),
    OBSERVABILITY_EXPORT_PROMETHEUS_TEXT: booleanStringSchema.default(false),
    RECONCILIATION_ENABLED: booleanStringSchema.default(true),
    RECONCILIATION_ADMIN_ENDPOINTS_ENABLED: booleanStringSchema.default(true),
    RECONCILIATION_MAX_FINDINGS: z.coerce.number().int().positive().default(500),
    RECONCILIATION_MAX_FINDINGS_PER_ENTITY: z.coerce.number().int().positive().default(100),
    RECONCILIATION_ALLOW_REPAIR_ACTIONS: booleanStringSchema.default(true),
    RECONCILIATION_REQUIRE_CONFIRMATION_FOR_REPAIR: booleanStringSchema.default(true),
    RECONCILIATION_REPAIR_CONFIRMATION_PHRASE: z
      .string()
      .trim()
      .min(1)
      .default('I_UNDERSTAND_THIS_ENQUEUES_REPAIR_JOBS'),
    RECONCILIATION_STALE_ORDER_MINUTES: z.coerce.number().int().positive().default(120),
    RECONCILIATION_STALE_INVOICE_MINUTES: z.coerce.number().int().positive().default(120),
    RECONCILIATION_STALE_CATALOG_MINUTES: z.coerce.number().int().positive().default(240),
    RECONCILIATION_INCLUDE_LOW_SEVERITY: booleanStringSchema.default(true),
    PRODUCTION_READINESS_ENABLED: booleanStringSchema.default(true),
    PRODUCTION_READINESS_ADMIN_ENDPOINTS_ENABLED: booleanStringSchema.default(true),
    PRODUCTION_READINESS_REQUIRE_ADMIN_AUTH_IN_PROD: booleanStringSchema.default(true),
    PRODUCTION_READINESS_REQUIRE_STRONG_ENCRYPTION_KEY: booleanStringSchema.default(true),
    PRODUCTION_READINESS_MIN_ENCRYPTION_KEY_BYTES: z.coerce.number().int().positive().default(32),
    PRODUCTION_READINESS_REQUIRE_BACKUP_DIR: booleanStringSchema.default(true),
    PRODUCTION_READINESS_BACKUP_DIR: z.string().trim().min(1).default('./backups'),
    PRODUCTION_READINESS_ALLOW_BACKUP_COMMANDS: booleanStringSchema.default(false),
    PRODUCTION_READINESS_ALLOW_RESTORE_COMMANDS: booleanStringSchema.default(false),
    PRODUCTION_READINESS_MAX_BACKUP_AGE_HOURS: z.coerce.number().int().positive().default(24),
    PRODUCTION_READINESS_REQUIRE_REAL_FLAGS_DISABLED: booleanStringSchema.default(true),
    PRODUCTION_READINESS_REQUIRE_POLLING_DISABLED_BY_DEFAULT: booleanStringSchema.default(true),
    PRODUCTION_READINESS_REQUIRE_DOCKER_HEALTHY: booleanStringSchema.default(true),
    PRODUCTION_READINESS_INCLUDE_DEBUG_DETAILS: booleanStringSchema.default(false),
    BACKUP_POSTGRES_CONTAINER_NAME: z.string().trim().min(1).default('bling-magazord-postgres'),
    BACKUP_POSTGRES_DATABASE: z.string().trim().min(1).default('bling_magazord'),
    BACKUP_POSTGRES_USER: z.string().trim().min(1).default('postgres'),
    BACKUP_RETENTION_DAYS: z.coerce.number().int().positive().default(7),
    BACKUP_FILENAME_PREFIX: z.string().trim().min(1).default('bling-magazord'),
    REAL_PILOT_ENABLED: booleanStringSchema.default(false),
    REAL_PILOT_ADMIN_ENDPOINTS_ENABLED: booleanStringSchema.default(true),
    REAL_PILOT_REQUIRE_ADMIN_AUTH: booleanStringSchema.default(true),
    REAL_PILOT_REQUIRE_RECENT_BACKUP: booleanStringSchema.default(true),
    REAL_PILOT_MAX_BACKUP_AGE_HOURS: z.coerce.number().int().positive().default(24),
    REAL_PILOT_REQUIRE_PRODUCTION_READINESS: booleanStringSchema.default(true),
    REAL_PILOT_REQUIRE_RECONCILIATION_NO_CRITICALS: booleanStringSchema.default(true),
    REAL_PILOT_REQUIRE_OBSERVABILITY_OK: booleanStringSchema.default(true),
    REAL_PILOT_REQUIRE_ACCOUNT_ALLOWLIST: booleanStringSchema.default(true),
    REAL_PILOT_ALLOWED_ACCOUNT_SLUGS: z.string().optional().default(''),
    REAL_PILOT_ALLOWED_SKUS: z.string().optional().default(''),
    REAL_PILOT_ALLOWED_MAGAZORD_ORDER_IDS: z.string().optional().default(''),
    REAL_PILOT_ALLOWED_BLING_INVOICE_IDS: z.string().optional().default(''),
    REAL_PILOT_ALLOWED_ACCESS_KEYS: z.string().optional().default(''),
    REAL_PILOT_MAX_PRODUCTS: z.coerce.number().int().positive().default(3),
    REAL_PILOT_MAX_ORDERS: z.coerce.number().int().positive().default(1),
    REAL_PILOT_MAX_INVOICES: z.coerce.number().int().positive().default(1),
    REAL_PILOT_MAX_FISCAL_EVENTS: z.coerce.number().int().positive().default(1),
    REAL_PILOT_REQUIRE_STEP_CONFIRMATION: booleanStringSchema.default(true),
    REAL_PILOT_CONFIRMATION_PHRASE: z
      .string()
      .trim()
      .min(1)
      .default('I_UNDERSTAND_THIS_IS_A_REAL_PILOT'),
    REAL_PILOT_ALLOW_REAL_MAGAZORD_WRITE: booleanStringSchema.default(false),
    REAL_PILOT_ALLOW_REAL_BLING_WRITE: booleanStringSchema.default(false),
    REAL_PILOT_ALLOW_REAL_BLING_READ: booleanStringSchema.default(false),
    REAL_PILOT_ALLOW_REAL_MAGAZORD_READ: booleanStringSchema.default(false),
    REAL_PILOT_REQUIRE_DRY_RUN_BEFORE_WRITE: booleanStringSchema.default(true),
    REAL_PILOT_ASSISTANT_ENABLED: booleanStringSchema.default(true),
    REAL_PILOT_ASSISTANT_ADMIN_ENDPOINTS_ENABLED: booleanStringSchema.default(true),
    REAL_PILOT_ASSISTANT_DEFAULT_ACCOUNT_SLUG: z.string().trim().default('loja-real-oauth'),
    REAL_PILOT_ASSISTANT_REQUIRE_BACKUP: booleanStringSchema.default(true),
    REAL_PILOT_ASSISTANT_REQUIRE_MAGAZORD_CONNECTION: booleanStringSchema.default(true),
    REAL_PILOT_ASSISTANT_REQUIRE_BLING_OAUTH: booleanStringSchema.default(true),
    REAL_PILOT_ASSISTANT_ALLOW_CREATE_DRY_RUN_RUNS: booleanStringSchema.default(true),
    REAL_PILOT_ASSISTANT_ALLOW_EXECUTE_DRY_RUN_STEPS: booleanStringSchema.default(true),
    REAL_PILOT_ASSISTANT_BLOCK_REAL_EXECUTION: booleanStringSchema.default(true),
    REAL_PILOT_ASSISTANT_MAX_SKUS: z.coerce.number().int().positive().default(3),
    REAL_PILOT_ASSISTANT_MAX_ORDERS: z.coerce.number().int().positive().default(1),
    REAL_PILOT_ASSISTANT_MAX_INVOICES: z.coerce.number().int().positive().default(1),
    REAL_CONTROLLED_ENABLEMENT_ENABLED: booleanStringSchema.default(false),
    REAL_CONTROLLED_ENABLEMENT_ADMIN_ENDPOINTS_ENABLED: booleanStringSchema.default(true),
    REAL_CONTROLLED_REQUIRE_EXISTING_DRY_RUN: booleanStringSchema.default(true),
    REAL_CONTROLLED_REQUIRE_PROMOTION_PREVIEW: booleanStringSchema.default(true),
    REAL_CONTROLLED_REQUIRE_BACKUP: booleanStringSchema.default(true),
    REAL_CONTROLLED_REQUIRE_PRODUCTION_READINESS: booleanStringSchema.default(true),
    REAL_CONTROLLED_REQUIRE_OBSERVABILITY: booleanStringSchema.default(true),
    REAL_CONTROLLED_REQUIRE_RECONCILIATION: booleanStringSchema.default(true),
    REAL_CONTROLLED_REQUIRE_ACCOUNT_ALLOWLIST: booleanStringSchema.default(true),
    REAL_CONTROLLED_REQUIRE_ENTITY_ALLOWLIST: booleanStringSchema.default(true),
    REAL_CONTROLLED_REQUIRE_CONFIRMATION: booleanStringSchema.default(true),
    REAL_CONTROLLED_CONFIRMATION_PHRASE: z
      .string()
      .trim()
      .default('I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC'),
    REAL_CONTROLLED_MAX_SKUS: z.coerce.number().int().positive().default(1),
    REAL_CONTROLLED_MAX_ORDERS: z.coerce.number().int().positive().default(1),
    REAL_CONTROLLED_MAX_INVOICES: z.coerce.number().int().positive().default(1),
    REAL_CONTROLLED_MAX_FISCAL_EVENTS: z.coerce.number().int().positive().default(1),
    REAL_CONTROLLED_BLOCK_CATALOG_REAL_SYNC_BY_DEFAULT: booleanStringSchema.default(true),
    REAL_CONTROLLED_BLOCK_ORDER_REAL_SYNC_BY_DEFAULT: booleanStringSchema.default(true),
    REAL_CONTROLLED_BLOCK_INVOICE_REAL_SYNC_BY_DEFAULT: booleanStringSchema.default(true),
    REAL_CONTROLLED_BLOCK_FISCAL_EVENT_REAL_SYNC_BY_DEFAULT: booleanStringSchema.default(true),
    REAL_ORDER_PILOT_ENABLED: booleanStringSchema.default(false),
    REAL_ORDER_PILOT_ADMIN_ENDPOINTS_ENABLED: booleanStringSchema.default(true),
    REAL_ORDER_PILOT_REQUIRE_BACKUP: booleanStringSchema.default(true),
    REAL_ORDER_PILOT_REQUIRE_BLING_OAUTH: booleanStringSchema.default(true),
    REAL_ORDER_PILOT_REQUIRE_MAGAZORD_CONNECTION: booleanStringSchema.default(true),
    REAL_ORDER_PILOT_REQUIRE_PRODUCT_MAPPINGS: booleanStringSchema.default(true),
    REAL_ORDER_PILOT_REQUIRE_DRY_RUN: booleanStringSchema.default(true),
    REAL_ORDER_PILOT_REQUIRE_REAL_CONTROLLED_RUN: booleanStringSchema.default(true),
    REAL_ORDER_PILOT_REQUIRE_CONFIRMATION: booleanStringSchema.default(true),
    REAL_ORDER_PILOT_CONFIRMATION_PHRASE: z
      .string()
      .default('I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER'),
    REAL_ORDER_PILOT_MAX_ORDERS: z.coerce.number().int().positive().default(1),
    REAL_ORDER_PILOT_MAX_ITEMS: z.coerce.number().int().positive().default(20),
    REAL_ORDER_PILOT_ALLOWED_ACCOUNT_SLUGS: z.string().default(''),
    REAL_ORDER_PILOT_ALLOWED_MAGAZORD_ORDER_IDS: z.string().default(''),
    REAL_ORDER_PILOT_ALLOWED_SKUS: z.string().default(''),
    REAL_ORDER_PILOT_ALLOWED_CUSTOMER_DOCUMENTS: z.string().default(''),
    REAL_ORDER_PILOT_BLOCK_EXECUTION_BY_DEFAULT: booleanStringSchema.default(true),
    REAL_ORDER_PILOT_ALLOW_MAGAZORD_READ: booleanStringSchema.default(false),
    REAL_ORDER_PILOT_ALLOW_BLING_WRITE: booleanStringSchema.default(false),
    ORDER_ROUTING_REQUIRED: booleanStringSchema.default(false),
    ORDER_ROUTING_RULES_JSON: z.string().optional().default('[]'),
    FIRST_REAL_ORDER_WIZARD_ENABLED: booleanStringSchema.default(false),
    FIRST_REAL_ORDER_WIZARD_ADMIN_ENDPOINTS_ENABLED: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_WIZARD_REQUIRE_BACKUP: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_WIZARD_REQUIRE_BLING_OAUTH: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_WIZARD_REQUIRE_MAGAZORD_CONNECTION: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_WIZARD_REQUIRE_SKU_MAPPING: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_WIZARD_REQUIRE_DRY_RUN: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_WIZARD_REQUIRE_REAL_CONTROLLED: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_WIZARD_REQUIRE_MANUAL_VERIFY: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_WIZARD_MAX_ORDERS: z.coerce.number().int().positive().default(1),
    FIRST_REAL_ORDER_WIZARD_MAX_ITEMS: z.coerce.number().int().positive().default(20),
    FIRST_REAL_ORDER_WIZARD_ALLOWED_ACCOUNT_SLUGS: z.string().default(''),
    FIRST_REAL_ORDER_WIZARD_ALLOWED_MAGAZORD_ORDER_IDS: z.string().default(''),
    FIRST_REAL_ORDER_WIZARD_ALLOWED_SKUS: z.string().default(''),
    FIRST_REAL_ORDER_WIZARD_BLOCK_REAL_EXECUTION_BY_DEFAULT: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_PREP_ENABLED: booleanStringSchema.default(false),
    FIRST_REAL_ORDER_PREP_ADMIN_ENDPOINTS_ENABLED: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_PREP_ALLOW_MAGAZORD_READ: booleanStringSchema.default(false),
    FIRST_REAL_ORDER_PREP_REQUIRE_ACCOUNT_ALLOWLIST: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_PREP_REQUIRE_ORDER_ALLOWLIST: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_PREP_REQUIRE_SKU_ALLOWLIST: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_PREP_ALLOWED_ACCOUNT_SLUGS: z.string().default(''),
    FIRST_REAL_ORDER_PREP_ALLOWED_MAGAZORD_ORDER_IDS: z.string().default(''),
    FIRST_REAL_ORDER_PREP_ALLOWED_SKUS: z.string().default(''),
    FIRST_REAL_ORDER_PREP_MAX_ORDERS: z.coerce.number().int().positive().default(1),
    FIRST_REAL_ORDER_PREP_MAX_ITEMS: z.coerce.number().int().positive().default(20),
    FIRST_REAL_ORDER_PREP_BLOCK_BLING_WRITE: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_PREP_REQUIRE_BACKUP: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_PREP_REQUIRE_BLING_OAUTH: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_PREP_REQUIRE_MAGAZORD_CONNECTION: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_PREP_REQUIRE_SKU_MAPPING: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_OPERATION_ENABLED: booleanStringSchema.default(false),
    FIRST_REAL_ORDER_OPERATION_ADMIN_ENDPOINTS_ENABLED: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_OPERATION_REQUIRE_PREP: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_OPERATION_REQUIRE_READ_PREVIEW: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_OPERATION_REQUIRE_SKU_ANALYSIS: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_OPERATION_REQUIRE_MAPPING_READY: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_OPERATION_REQUIRE_DRY_RUN: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_OPERATION_BLOCK_BLING_WRITE: booleanStringSchema.default(true),
    FIRST_REAL_ORDER_OPERATION_MAX_ORDERS: z.coerce.number().int().positive().default(1),
    FIRST_REAL_ORDER_OPERATION_MAX_ITEMS: z.coerce.number().int().positive().default(20),
  })
  .superRefine((env, context) => {
    const requiresEncryptionKey = env.NODE_ENV === 'staging' || env.NODE_ENV === 'production';

    if (requiresEncryptionKey && env.ENCRYPTION_KEY.length === 0) {
      context.addIssue({
        code: 'custom',
        path: ['ENCRYPTION_KEY'],
        message: 'ENCRYPTION_KEY is required in staging and production',
      });
      return;
    }

    if (env.ENCRYPTION_KEY.length > 0) {
      const parsed = encryptionKeySchema.safeParse(env.ENCRYPTION_KEY);

      if (!parsed.success) {
        context.addIssue({
          code: 'custom',
          path: ['ENCRYPTION_KEY'],
          message: parsed.error.issues[0]?.message ?? 'Invalid ENCRYPTION_KEY',
        });
      }
    }

    if (env.NODE_ENV === 'production') {
      for (const key of [
        'BLING_AUTH_BASE_URL',
        'BLING_API_BASE_URL',
        'BLING_TOKEN_URL',
        'BLING_AUTHORIZE_URL',
      ] as const) {
        if (!env[key].startsWith('https://')) {
          context.addIssue({
            code: 'custom',
            path: [key],
            message: `${key} must use HTTPS in production`,
          });
        }
      }
    }

    if (
      env.NODE_ENV === 'production' &&
      env.ADMIN_AUTH_REQUIRED_IN_PRODUCTION &&
      !env.ADMIN_AUTH_ENABLED
    ) {
      context.addIssue({
        code: 'custom',
        path: ['ADMIN_AUTH_ENABLED'],
        message: 'ADMIN_AUTH_ENABLED must be true in production',
      });
    }

    if (
      env.NODE_ENV === 'production' &&
      env.ADMIN_AUTH_ENABLED &&
      env.ADMIN_AUTH_API_KEY_HASH.length === 0
    ) {
      context.addIssue({
        code: 'custom',
        path: ['ADMIN_AUTH_API_KEY_HASH'],
        message: 'ADMIN_AUTH_API_KEY_HASH is required when admin auth is enabled in production',
      });
    }

    if (env.NODE_ENV === 'production' && env.ADMIN_AUTH_ALLOW_PLAINTEXT_DEV_KEY) {
      context.addIssue({
        code: 'custom',
        path: ['ADMIN_AUTH_ALLOW_PLAINTEXT_DEV_KEY'],
        message: 'ADMIN_AUTH_ALLOW_PLAINTEXT_DEV_KEY is not allowed in production',
      });
    }
  });

export type EnvSchema = z.infer<typeof envSchema>;
export type NodeEnv = z.infer<typeof nodeEnvSchema>;
export type LogLevel = z.infer<typeof logLevelSchema>;

export function validateEnv(input: Record<string, unknown>): EnvSchema {
  const parsed = envSchema.safeParse(input);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  return parsed.data;
}
