# Configuration

## Environment Variables

- `NODE_ENV`: `development`, `test`, `staging` or `production`.
- `APP_NAME`: application name.
- `APP_VERSION`: application version.
- `APP_PORT`: HTTP port.
- `DATABASE_URL`: PostgreSQL connection string. Never print it in full.
- `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `REDIS_DB`: Redis/BullMQ configuration.
- `LOG_LEVEL`: Pino log level.
- `CORS_ORIGIN`: allowed local origin.
- `ENCRYPTION_KEY`: base64 encoded 32-byte encryption key.
- `ENCRYPTION_KEY_VERSION`: key version, default `v1`.
- `BLING_AUTH_BASE_URL`: base OAuth URL for Bling.
- `BLING_API_BASE_URL`: base API URL for future Bling resource clients.
- `BLING_TOKEN_URL`: OAuth token endpoint.
- `BLING_AUTHORIZE_URL`: OAuth authorization endpoint.
- `BLING_REDIRECT_URI`: callback URI registered in the Bling app.
- `BLING_PRODUCTS_PATH`: relative path for Bling product listing.
- `BLING_PRODUCT_BY_ID_PATH`: relative path template for Bling product detail.
- `BLING_CATEGORIES_PATH`: relative path for Bling product categories.
- `BLING_CATEGORY_BY_ID_PATH`: relative path template for Bling category detail.
- `MAGAZORD_TEST_CONNECTION_PATH`: relative path used by the Magazord diagnostics endpoint.

### Real Pilot

- `REAL_PILOT_ENABLED`: habilita execucao real controlada. Padrao `false`.
- `REAL_PILOT_ADMIN_ENDPOINTS_ENABLED`: habilita endpoints admin do piloto.
- `REAL_PILOT_REQUIRE_ADMIN_AUTH`: exige AdminAuth antes do piloto real.
- `REAL_PILOT_REQUIRE_RECENT_BACKUP`: exige backup recente.
- `REAL_PILOT_MAX_BACKUP_AGE_HOURS`: idade maxima do backup.
- `REAL_PILOT_REQUIRE_PRODUCTION_READINESS`: exige production readiness.
- `REAL_PILOT_REQUIRE_RECONCILIATION_NO_CRITICALS`: bloqueia com criticos de reconciliation.
- `REAL_PILOT_REQUIRE_OBSERVABILITY_OK`: exige observability sem criticos.
- `REAL_PILOT_REQUIRE_ACCOUNT_ALLOWLIST`: exige conta allowlisted.
- `REAL_PILOT_ALLOWED_ACCOUNT_SLUGS`: slugs liberados.
- `REAL_PILOT_ALLOWED_SKUS`: SKUs liberados.
- `REAL_PILOT_ALLOWED_MAGAZORD_ORDER_IDS`: pedidos Magazord liberados.
- `REAL_PILOT_ALLOWED_BLING_INVOICE_IDS`: notas Bling liberadas.
- `REAL_PILOT_ALLOWED_ACCESS_KEYS`: chaves de acesso liberadas.
- `REAL_PILOT_MAX_PRODUCTS`, `REAL_PILOT_MAX_ORDERS`, `REAL_PILOT_MAX_INVOICES`, `REAL_PILOT_MAX_FISCAL_EVENTS`: limites do piloto.
- `REAL_PILOT_REQUIRE_STEP_CONFIRMATION`: exige confirmacao em step real.
- `REAL_PILOT_CONFIRMATION_PHRASE`: frase esperada.
- `REAL_PILOT_ALLOW_REAL_MAGAZORD_WRITE`, `REAL_PILOT_ALLOW_REAL_BLING_WRITE`, `REAL_PILOT_ALLOW_REAL_BLING_READ`, `REAL_PILOT_ALLOW_REAL_MAGAZORD_READ`: flags adicionais de permissao real, bloqueadas por padrao.
- `REAL_PILOT_REQUIRE_DRY_RUN_BEFORE_WRITE`: exige dry-run aprovado antes de escrita.

### Real Pilot Assistant

- `REAL_PILOT_ASSISTANT_ENABLED`: habilita assistant operacional.
- `REAL_PILOT_ASSISTANT_ADMIN_ENDPOINTS_ENABLED`: habilita endpoints admin.
- `REAL_PILOT_ASSISTANT_DEFAULT_ACCOUNT_SLUG`: slug candidato para status.
- `REAL_PILOT_ASSISTANT_REQUIRE_BACKUP`: exige backup recente no preview.
- `REAL_PILOT_ASSISTANT_REQUIRE_MAGAZORD_CONNECTION`: exige readiness Magazord local.
- `REAL_PILOT_ASSISTANT_REQUIRE_BLING_OAUTH`: exige OAuth Bling local.
- `REAL_PILOT_ASSISTANT_ALLOW_CREATE_DRY_RUN_RUNS`: permite criar `PilotRun` seco.
- `REAL_PILOT_ASSISTANT_ALLOW_EXECUTE_DRY_RUN_STEPS`: permite executar sequencia seca.
- `REAL_PILOT_ASSISTANT_BLOCK_REAL_EXECUTION`: mantem real execution bloqueado.
- `REAL_PILOT_ASSISTANT_MAX_SKUS`, `REAL_PILOT_ASSISTANT_MAX_ORDERS`, `REAL_PILOT_ASSISTANT_MAX_INVOICES`: limites do setup assistido.

## Encryption Key

Generate a local development key with:

```bash
node -e "console.log('base64:' + require('crypto').randomBytes(32).toString('base64'))"
```

`ENCRYPTION_KEY` is mandatory in `staging` and `production`. In `development` and `test`, the app can use an explicit fallback when the variable is empty; this is only for local execution and emits a safe warning without exposing the key.

Do not use the placeholder from `.env.example` as a real key.

## Runtime Dependencies

PostgreSQL and Redis are required for real runtime validation. Unit tests and mocked e2e tests do not require Docker. Real migrations and health checks require Docker Desktop or manually running PostgreSQL and Redis.

## Bling OAuth URLs

Defaults are centralized in `.env.example` and validated with Zod:

```text
BLING_AUTH_BASE_URL=https://www.bling.com.br/Api/v3/oauth
BLING_API_BASE_URL=https://api.bling.com.br/Api/v3
BLING_TOKEN_URL=https://www.bling.com.br/Api/v3/oauth/token
BLING_AUTHORIZE_URL=https://www.bling.com.br/Api/v3/oauth/authorize
BLING_REDIRECT_URI=http://localhost:3000/admin/bling/oauth/callback
```

In `production`, Bling service URLs must use HTTPS. The local redirect URI can use HTTP for development.

## Magazord Diagnostics

`MAGAZORD_TEST_CONNECTION_PATH` defaults to `/status`. It must be a relative path and is used by:

```text
POST /admin/magazord/auth/:accountId/test-connection
```

If a real store uses a different lightweight endpoint, change the environment variable instead of changing code.

## Catalog Paths

Catalog base clients use configurable relative paths so provider endpoints can be adjusted without code changes:

```text
BLING_CATALOG_CATEGORIES_PATH=/categorias
BLING_CATALOG_BRANDS_PATH=/marcas
BLING_CATALOG_ATTRIBUTES_PATH=/caracteristicas
MAGAZORD_CATALOG_CATEGORIES_PATH=/categorias
MAGAZORD_CATALOG_BRANDS_PATH=/marcas
MAGAZORD_CATALOG_ATTRIBUTES_PATH=/caracteristicas
```

These paths are only used by base clients and mocked tests in this stage. Product synchronization is still pending.

## Bling Product Read Paths

Product read clients use configurable relative paths:

```text
BLING_PRODUCTS_PATH=/produtos
BLING_PRODUCT_BY_ID_PATH=/produtos/{id}
BLING_CATEGORIES_PATH=/categorias/produtos
BLING_CATEGORY_BY_ID_PATH=/categorias/produtos/{id}
BLING_ORDERS_PATH=/pedidos/vendas
BLING_ORDER_BY_ID_PATH=/pedidos/vendas/{id}
BLING_ORDER_BY_EXTERNAL_REFERENCE_PATH=/pedidos/vendas?numeroLoja={externalReference}
BLING_ORDER_EXTERNAL_REFERENCE_PREFIX=MAGAZORD
BLING_INVOICES_PATH=/notas/fiscais
BLING_INVOICE_BY_ID_PATH=/notas/fiscais/{id}
BLING_INVOICE_BY_ORDER_ID_PATH=/notas/fiscais?pedidoId={blingOrderId}
BLING_INVOICE_XML_PATH=/notas/fiscais/{id}/xml
```

These paths are used by read/preparation flows only. They do not create products and can be adjusted if the Bling API path changes.

## Magazord Product Paths

Simple product sync uses configurable Magazord paths:

```text
MAGAZORD_PRODUCTS_PATH=/produtos
MAGAZORD_PRODUCT_BY_ID_PATH=/produtos/{id}
MAGAZORD_PRODUCT_BY_SKU_PATH=/produtos?codigo={sku}
MAGAZORD_PRODUCT_VARIATIONS_PATH=/produtos/{productId}/variacoes
MAGAZORD_PRODUCT_VARIATION_BY_ID_PATH=/produtos/{productId}/variacoes/{variationId}
MAGAZORD_PRODUCT_VARIATION_BY_SKU_PATH=/produtos/{productId}/variacoes?codigo={sku}
MAGAZORD_PRODUCT_IMAGES_PATH=/produtos/{productId}/imagens
MAGAZORD_PRODUCT_IMAGE_BY_ID_PATH=/produtos/{productId}/imagens/{imageId}
MAGAZORD_PRODUCT_IMAGE_BY_URL_PATH=/produtos/{productId}/imagens?url={url}
MAGAZORD_PRODUCT_PRICE_PATH=/produtos/{productId}/preco
MAGAZORD_PRODUCT_VARIATION_PRICE_PATH=/produtos/{productId}/variacoes/{variationId}/preco
MAGAZORD_PRODUCT_STOCK_PATH=/produtos/{productId}/estoque
MAGAZORD_PRODUCT_VARIATION_STOCK_PATH=/produtos/{productId}/variacoes/{variationId}/estoque
MAGAZORD_ORDERS_PATH=/pedidos
MAGAZORD_ORDER_BY_ID_PATH=/pedidos/{id}
MAGAZORD_ORDERS_UPDATED_AFTER_QUERY_PARAM=updatedAfter
MAGAZORD_INVOICES_PATH=/notas-fiscais
MAGAZORD_INVOICE_BY_ID_PATH=/notas-fiscais/{id}
MAGAZORD_INVOICE_BY_ACCESS_KEY_PATH=/notas-fiscais?chaveAcesso={accessKey}
MAGAZORD_ORDER_INVOICE_PATH=/pedidos/{orderId}/nota-fiscal
MAGAZORD_INVOICE_REQUIRE_ORDER_MAPPING=true
MAGAZORD_INVOICE_REQUIRE_XML=true
MAGAZORD_INVOICE_CANCEL_PATH=/notas-fiscais/{invoiceId}/cancelamento
MAGAZORD_INVOICE_FISCAL_EVENT_PATH=/notas-fiscais/{invoiceId}/eventos
MAGAZORD_INVOICE_FISCAL_EVENT_BY_ACCESS_KEY_PATH=/notas-fiscais/eventos?chaveAcesso={accessKey}
MAGAZORD_FISCAL_EVENT_REQUIRE_REASON=true
MAGAZORD_FISCAL_EVENT_REQUIRE_MAGAZORD_INVOICE_ID=false
```

The paths are centralized because real Magazord stores/integrator credentials may require endpoint confirmation. Tests use fake transport or service mocks and never call Magazord real endpoints.

## Magazord Homologation

Controlled real homologation uses safe defaults:

```text
MAGAZORD_REAL_SYNC_ENABLED=false
MAGAZORD_REAL_SYNC_REQUIRE_CONFIRMATION=true
MAGAZORD_REAL_SYNC_ALLOWED_SKUS=
MAGAZORD_REAL_SYNC_ALLOWED_ACCOUNT_SLUGS=
MAGAZORD_HOMOLOGATION_MODE=true
MAGAZORD_HOMOLOGATION_REPORTS_ENABLED=true
MAGAZORD_REAL_SYNC_MAX_PRODUCTS_PER_RUN=1
MAGAZORD_REAL_SYNC_MAX_IMAGES_PER_RUN=5
MAGAZORD_REAL_SYNC_TIMEOUT_MS=30000
```

Only enable real writes locally when testing one allowlisted SKU with one allowlisted account slug.

## Operational Jobs

Operational order/invoice/fiscal-event jobs use safe defaults:

```text
OPERATIONAL_JOBS_ENABLED=true
OPERATIONAL_JOBS_DEFAULT_ATTEMPTS=5
OPERATIONAL_JOBS_REMOVE_ON_COMPLETE=1000
OPERATIONAL_JOBS_REMOVE_ON_FAIL=false
OPERATIONAL_JOBS_BACKOFF_STRATEGY=exponential
OPERATIONAL_JOBS_CONCURRENCY=2
OPERATIONAL_JOBS_REJECT_LARGE_XML_PAYLOADS=true
OPERATIONAL_JOBS_MAX_PAYLOAD_BYTES=65536
```

Keep XML payloads small or use the preparation endpoints before queueing sync jobs. Job payloads must not contain credentials or authorization headers.

## Magazord Order Polling

```text
MAGAZORD_ORDER_POLLING_ENABLED=false
MAGAZORD_ORDER_POLLING_SCHEDULE_ENABLED=false
MAGAZORD_ORDER_POLLING_CRON=*/10 * * * *
MAGAZORD_ORDER_POLLING_LOOKBACK_MINUTES=30
MAGAZORD_ORDER_POLLING_MAX_PAGES=3
MAGAZORD_ORDER_POLLING_PAGE_SIZE=50
MAGAZORD_ORDER_POLLING_MAX_ORDERS_PER_RUN=100
MAGAZORD_ORDER_POLLING_ENQUEUE_SYNC_TO_BLING=false
MAGAZORD_ORDER_POLLING_ALLOWED_ACCOUNT_SLUGS=
MAGAZORD_ORDER_POLLING_REQUIRE_ACCOUNT_ALLOWLIST=true
```

Polling real deve ser habilitado por conta allowlisted e com limites pequenos primeiro. O scheduler tambem fica desligado por padrao.

## Polling de Notas Bling

```env
BLING_INVOICE_POLLING_ENABLED=false
BLING_INVOICE_POLLING_SCHEDULE_ENABLED=false
BLING_INVOICE_POLLING_CRON=*/15 * * * *
BLING_INVOICE_POLLING_LOOKBACK_MINUTES=60
BLING_INVOICE_POLLING_MAX_PAGES=3
BLING_INVOICE_POLLING_PAGE_SIZE=50
BLING_INVOICE_POLLING_MAX_INVOICES_PER_RUN=100
BLING_INVOICE_POLLING_ENQUEUE_SYNC_TO_MAGAZORD=false
BLING_INVOICE_POLLING_ENQUEUE_FISCAL_EVENTS=false
BLING_INVOICE_POLLING_ALLOWED_ACCOUNT_SLUGS=
BLING_INVOICE_POLLING_REQUIRE_ACCOUNT_ALLOWLIST=true
BLING_INVOICE_POLLING_REJECT_LARGE_XML=true
BLING_INVOICE_POLLING_MAX_XML_BYTES=65536
BLING_INVOICES_UPDATED_AFTER_QUERY_PARAM=updatedAfter
BLING_INVOICES_PAGE_QUERY_PARAM=page
BLING_INVOICES_LIMIT_QUERY_PARAM=limit
```

Todos os defaults são seguros: polling e scheduler desligados, allowlist obrigatória e XML grande protegido.

## Bling Homologation

```env
BLING_REAL_READ_ENABLED=false
BLING_REAL_SYNC_ENABLED=false
BLING_REAL_SYNC_REQUIRE_CONFIRMATION=true
BLING_REAL_ALLOWED_ACCOUNT_SLUGS=
BLING_REAL_ALLOWED_ORDER_IDS=
BLING_REAL_ALLOWED_ORDER_REFERENCES=
BLING_REAL_ALLOWED_SKUS=
BLING_HOMOLOGATION_MODE=true
BLING_HOMOLOGATION_REPORTS_ENABLED=true
BLING_REAL_SYNC_MAX_ORDERS_PER_RUN=1
BLING_REAL_READ_MAX_INVOICES_PER_RUN=5
BLING_REAL_REQUEST_TIMEOUT_MS=30000
BLING_HOMOLOGATION_TEST_CONNECTION_PATH=/produtos
BLING_HOMOLOGATION_SAFE_INVOICE_LOOKUP_ENABLED=false
```

Esses defaults bloqueiam leitura e escrita real. Para homologar um pedido real, habilite localmente apenas a conta e o pedido/referencia de teste, confira `dry-run-full` e use a frase `I_UNDERSTAND_THIS_WRITES_TO_BLING`. Nao coloque tokens reais em commits, logs ou chats.

## Admin Auth

```env
ADMIN_AUTH_ENABLED=false
ADMIN_AUTH_HEADER_NAME=x-admin-api-key
ADMIN_AUTH_API_KEY_HASH=
ADMIN_AUTH_ALLOW_PLAINTEXT_DEV_KEY=false
ADMIN_AUTH_DEV_API_KEY=
ADMIN_AUTH_REQUIRED_IN_PRODUCTION=true
ADMIN_AUTH_AUDIT_ENABLED=true
ADMIN_AUTH_RATE_LIMIT_ENABLED=true
ADMIN_AUTH_RATE_LIMIT_WINDOW_SECONDS=60
ADMIN_AUTH_RATE_LIMIT_MAX_REQUESTS=120
ADMIN_AUTH_IP_ALLOWLIST=
ADMIN_AUTH_REQUIRE_HTTPS_IN_PRODUCTION=true
ADMIN_AUTH_SCOPE_HEADER_NAME=x-admin-scope
ADMIN_AUTH_DEFAULT_SCOPES=admin:read,admin:write
ADMIN_AUTH_ENFORCE_SCOPES=true
```

Em desenvolvimento e teste, `ADMIN_AUTH_ENABLED=false` mantém compatibilidade local. Em produção, deixe `ADMIN_AUTH_ENABLED=true` e configure `ADMIN_AUTH_API_KEY_HASH=sha256:<hex>`. `ADMIN_AUTH_DEV_API_KEY` só pode ser usado fora de produção com `ADMIN_AUTH_ALLOW_PLAINTEXT_DEV_KEY=true`.

## Observabilidade operacional

```env
OBSERVABILITY_ENABLED=true
OBSERVABILITY_ADMIN_ENDPOINTS_ENABLED=true
OBSERVABILITY_INCLUDE_DEBUG_DETAILS=false
OBSERVABILITY_MAX_RECENT_ERRORS=50
OBSERVABILITY_MAX_RECENT_RUNS=20
OBSERVABILITY_MAX_RECENT_JOBS=50
OBSERVABILITY_STALE_POLLING_MINUTES=60
OBSERVABILITY_STALE_JOB_MINUTES=30
OBSERVABILITY_ERROR_RATE_WINDOW_MINUTES=60
OBSERVABILITY_ERROR_RATE_ALERT_THRESHOLD=10
OBSERVABILITY_SLOW_JOB_THRESHOLD_SECONDS=120
OBSERVABILITY_EXPORT_PROMETHEUS_TEXT=false
```

`OBSERVABILITY_INCLUDE_DEBUG_DETAILS=false` evita stack traces por padrao. `OBSERVABILITY_EXPORT_PROMETHEUS_TEXT=false` deixa `/admin/observability/metrics.prom` bloqueado ate habilitacao explicita. Os endpoints nao fazem chamadas externas reais.

## Reconciliation

```env
RECONCILIATION_ENABLED=true
RECONCILIATION_ADMIN_ENDPOINTS_ENABLED=true
RECONCILIATION_MAX_FINDINGS=500
RECONCILIATION_MAX_FINDINGS_PER_ENTITY=100
RECONCILIATION_ALLOW_REPAIR_ACTIONS=true
RECONCILIATION_REQUIRE_CONFIRMATION_FOR_REPAIR=true
RECONCILIATION_REPAIR_CONFIRMATION_PHRASE=I_UNDERSTAND_THIS_ENQUEUES_REPAIR_JOBS
RECONCILIATION_STALE_ORDER_MINUTES=120
RECONCILIATION_STALE_INVOICE_MINUTES=120
RECONCILIATION_STALE_CATALOG_MINUTES=240
RECONCILIATION_INCLUDE_LOW_SEVERITY=true
```

`RECONCILIATION_ALLOW_REPAIR_ACTIONS=false` transforma a camada em diagnostico puro. Mesmo habilitado, execute exige a confirmation phrase por padrao.

## Production Readiness

- `PRODUCTION_READINESS_ENABLED`
- `PRODUCTION_READINESS_ADMIN_ENDPOINTS_ENABLED`
- `PRODUCTION_READINESS_REQUIRE_ADMIN_AUTH_IN_PROD`
- `PRODUCTION_READINESS_REQUIRE_STRONG_ENCRYPTION_KEY`
- `PRODUCTION_READINESS_MIN_ENCRYPTION_KEY_BYTES`
- `PRODUCTION_READINESS_REQUIRE_BACKUP_DIR`
- `PRODUCTION_READINESS_BACKUP_DIR`
- `PRODUCTION_READINESS_ALLOW_BACKUP_COMMANDS`
- `PRODUCTION_READINESS_ALLOW_RESTORE_COMMANDS`
- `PRODUCTION_READINESS_MAX_BACKUP_AGE_HOURS`
- `PRODUCTION_READINESS_REQUIRE_REAL_FLAGS_DISABLED`
- `PRODUCTION_READINESS_REQUIRE_POLLING_DISABLED_BY_DEFAULT`
- `PRODUCTION_READINESS_REQUIRE_DOCKER_HEALTHY`
- `PRODUCTION_READINESS_INCLUDE_DEBUG_DETAILS`
- `BACKUP_POSTGRES_CONTAINER_NAME`
- `BACKUP_POSTGRES_DATABASE`
- `BACKUP_POSTGRES_USER`
- `BACKUP_RETENTION_DAYS`
- `BACKUP_FILENAME_PREFIX`

## Real Controlled Enablement

- `REAL_CONTROLLED_ENABLEMENT_ENABLED=false`
- `REAL_CONTROLLED_REQUIRE_PROMOTION_PREVIEW=true`
- `REAL_CONTROLLED_CONFIRMATION_PHRASE=I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC`
- `REAL_CONTROLLED_MAX_SKUS=1`
- `REAL_CONTROLLED_MAX_ORDERS=1`
- `REAL_CONTROLLED_MAX_INVOICES=1`
- `REAL_CONTROLLED_MAX_FISCAL_EVENTS=1`
- `REAL_CONTROLLED_BLOCK_ORDER_REAL_SYNC_BY_DEFAULT=true`
- `REAL_CONTROLLED_BLOCK_INVOICE_REAL_SYNC_BY_DEFAULT=true`

## Real Order Pilot

- `REAL_ORDER_PILOT_ENABLED=false`
- `REAL_ORDER_PILOT_ADMIN_ENDPOINTS_ENABLED=true`
- `REAL_ORDER_PILOT_ALLOW_MAGAZORD_READ=false`
- `REAL_ORDER_PILOT_ALLOW_BLING_WRITE=false`
- `REAL_ORDER_PILOT_BLOCK_EXECUTION_BY_DEFAULT=true`
- `REAL_ORDER_PILOT_CONFIRMATION_PHRASE=I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER`
- `REAL_ORDER_PILOT_ALLOWED_ACCOUNT_SLUGS=`
- `REAL_ORDER_PILOT_ALLOWED_MAGAZORD_ORDER_IDS=`
- `REAL_ORDER_PILOT_ALLOWED_SKUS=`
- `REAL_ORDER_PILOT_ALLOWED_CUSTOMER_DOCUMENTS=`

`REAL_ORDER_PILOT_ALLOWED_CUSTOMER_DOCUMENTS` e usado somente para a etapa controlada de criacao/upsert de um contato Bling antes da venda. Configure exatamente um CPF/CNPJ do pedido piloto, sem colar esse valor em chat, logs ou testes.

## Order Routing Multi-Bling

- `ORDER_ROUTING_REQUIRED=false`
- `ORDER_ROUTING_RULES_JSON=[]`

Quando `ORDER_ROUTING_REQUIRED=true`, readiness, payload debug e execucao real exigem `routingStatus=RESOLVED` para exatamente uma Bling alvo. Regras podem ser configuradas em `ORDER_ROUTING_RULES_JSON` ou em `IntegrationAccount.settings.orderRouting.rules`, sem credenciais ou PII completa. Veja `docs/multi-bling-routing.md`.

Mapa operacional inicial por deposito Magazord:

- Deposito `251` -> CAME KIDS -> slug conectado atual `loja-real-oauth`.
- Deposito `250` -> DETERMINE -> slug planejado `bling-determine`, pendente de OAuth/cadastro.
- Deposito `249` -> MIMAR E AMAR -> slug planejado `bling-mimar-e-amar`, pendente de OAuth/cadastro.

Exemplo seguro para `.env` local, sem aplicar automaticamente:

```env
ORDER_ROUTING_REQUIRED=false
ORDER_ROUTING_RULES_JSON=[{"name":"CAME KIDS por deposito 251","isActive":true,"matchType":"ALL_ITEMS_FIELD_EQUALS","rawFieldPath":"arrayPedidoRastreio[*].pedidoItem[*].deposito","expectedValue":"251","targetBlingAccountSlug":"loja-real-oauth","priority":100,"stopProcessing":true},{"name":"DETERMINE por deposito 250","isActive":true,"matchType":"ALL_ITEMS_FIELD_EQUALS","rawFieldPath":"arrayPedidoRastreio[*].pedidoItem[*].deposito","expectedValue":"250","targetBlingAccountSlug":"bling-determine","priority":100,"stopProcessing":true},{"name":"MIMAR E AMAR por deposito 249","isActive":true,"matchType":"ALL_ITEMS_FIELD_EQUALS","rawFieldPath":"arrayPedidoRastreio[*].pedidoItem[*].deposito","expectedValue":"249","targetBlingAccountSlug":"bling-mimar-e-amar","priority":100,"stopProcessing":true}]
```

O deposito `186` visto no pedido piloto `0012605146661` pertence ao cenario de teste/Pavani Calcados e nao deve ser configurado para as tres lojas iniciais. Ele deve retornar `ORDER_ROUTING_NOT_CONFIGURED_FOR_DEPOSIT` enquanto nao houver uma regra explicita de teste.

Endpoints seguros de auditoria/configuracao local:

- `GET /admin/order-routing/config-status`
- `GET /admin/order-routing/rules`
- `POST /admin/order-routing/rules/preview`
- `GET /admin/order-routing/:sourceAccountId/magazord-orders/:magazordOrderId/resolve`

`rules/preview` nao persiste configuracao e nao chama Bling/Magazord. Contas alvo inexistentes ou inativas entram em `configBlockers`.

## First Real Order Wizard

- `FIRST_REAL_ORDER_WIZARD_ENABLED=false`
- `FIRST_REAL_ORDER_WIZARD_ADMIN_ENDPOINTS_ENABLED=true`
- `FIRST_REAL_ORDER_WIZARD_REQUIRE_BACKUP=true`
- `FIRST_REAL_ORDER_WIZARD_REQUIRE_BLING_OAUTH=true`
- `FIRST_REAL_ORDER_WIZARD_REQUIRE_MAGAZORD_CONNECTION=true`
- `FIRST_REAL_ORDER_WIZARD_REQUIRE_SKU_MAPPING=true`
- `FIRST_REAL_ORDER_WIZARD_REQUIRE_DRY_RUN=true`
- `FIRST_REAL_ORDER_WIZARD_REQUIRE_REAL_CONTROLLED=true`
- `FIRST_REAL_ORDER_WIZARD_REQUIRE_MANUAL_VERIFY=true`
- `FIRST_REAL_ORDER_WIZARD_MAX_ORDERS=1`
- `FIRST_REAL_ORDER_WIZARD_MAX_ITEMS=20`
- `FIRST_REAL_ORDER_WIZARD_ALLOWED_ACCOUNT_SLUGS=`
- `FIRST_REAL_ORDER_WIZARD_ALLOWED_MAGAZORD_ORDER_IDS=`
- `FIRST_REAL_ORDER_WIZARD_ALLOWED_SKUS=`
- `FIRST_REAL_ORDER_WIZARD_BLOCK_REAL_EXECUTION_BY_DEFAULT=true`

## First Real Order Prep

Etapa 34 adiciona flags para preparar o primeiro pedido real sem escrita no Bling:

- `FIRST_REAL_ORDER_PREP_ENABLED=false`
- `FIRST_REAL_ORDER_PREP_ADMIN_ENDPOINTS_ENABLED=true`
- `FIRST_REAL_ORDER_PREP_ALLOW_MAGAZORD_READ=false`
- `FIRST_REAL_ORDER_PREP_REQUIRE_ACCOUNT_ALLOWLIST=true`
- `FIRST_REAL_ORDER_PREP_REQUIRE_ORDER_ALLOWLIST=true`
- `FIRST_REAL_ORDER_PREP_REQUIRE_SKU_ALLOWLIST=true`
- `FIRST_REAL_ORDER_PREP_ALLOWED_ACCOUNT_SLUGS=`
- `FIRST_REAL_ORDER_PREP_ALLOWED_MAGAZORD_ORDER_IDS=`
- `FIRST_REAL_ORDER_PREP_ALLOWED_SKUS=`
- `FIRST_REAL_ORDER_PREP_MAX_ORDERS=1`
- `FIRST_REAL_ORDER_PREP_MAX_ITEMS=20`
- `FIRST_REAL_ORDER_PREP_BLOCK_BLING_WRITE=true`
- `FIRST_REAL_ORDER_PREP_REQUIRE_BACKUP=true`
- `FIRST_REAL_ORDER_PREP_REQUIRE_BLING_OAUTH=true`
- `FIRST_REAL_ORDER_PREP_REQUIRE_MAGAZORD_CONNECTION=true`
- `FIRST_REAL_ORDER_PREP_REQUIRE_SKU_MAPPING=true`

Mesmo quando `FIRST_REAL_ORDER_PREP_ALLOW_MAGAZORD_READ=true`, mantenha `BLING_REAL_SYNC_ENABLED=false` e `REAL_ORDER_PILOT_ALLOW_BLING_WRITE=false` durante a preparação.

## First Real Order Operation

Etapa 35 adiciona flags para a operação assistida até dry-run:

- `FIRST_REAL_ORDER_OPERATION_ENABLED=false`
- `FIRST_REAL_ORDER_OPERATION_ADMIN_ENDPOINTS_ENABLED=true`
- `FIRST_REAL_ORDER_OPERATION_REQUIRE_PREP=true`
- `FIRST_REAL_ORDER_OPERATION_REQUIRE_READ_PREVIEW=true`
- `FIRST_REAL_ORDER_OPERATION_REQUIRE_SKU_ANALYSIS=true`
- `FIRST_REAL_ORDER_OPERATION_REQUIRE_MAPPING_READY=true`
- `FIRST_REAL_ORDER_OPERATION_REQUIRE_DRY_RUN=true`
- `FIRST_REAL_ORDER_OPERATION_BLOCK_BLING_WRITE=true`
- `FIRST_REAL_ORDER_OPERATION_MAX_ORDERS=1`
- `FIRST_REAL_ORDER_OPERATION_MAX_ITEMS=20`

Para a primeira leitura controlada, habilite apenas leitura/prep localmente e mantenha escrita Bling e `REAL_CONTROLLED` desligados.

O runbook operacional completo fica em `docs/first-real-order-operation-runtime.md`.
