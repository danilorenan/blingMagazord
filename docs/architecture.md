# Arquitetura Inicial

## Diagrama Textual

```text
HTTP Clients
  -> NestJS Controllers
    -> Application Services
      -> Sync / Audit / Retry modules
      -> Jobs Producers -> Redis/BullMQ -> Processors
      -> DatabaseService -> PostgreSQL/Prisma
      -> Integration Clients (futuros Bling/Magazord)
```

## Modulos

- `config`: valida ENV com Zod e expoe configuracao tipada.
- `database`: encapsula Prisma e ciclo de conexao/desconexao.
- `domain`: contratos canonicos, idempotencia, repositories, sync logs e retry policy.
- `domain/catalog`: contratos canonicos de categoria, marca e atributo, normalizacao, resolvers e mapping preparation.
- `domain/products`: normalizacao de produto, `ProductMapping`, preparacao local e readiness para sync futuro.
- `security`: criptografia AES-256-GCM, redaction de secrets e tipos de payload criptografado.
- `http`: client externo generico, transport injetavel, timeout, retry, rate limit, redaction e metricas.
- `integrations/bling/auth`: OAuth Authorization Code, state hash, token exchange, token refresh e status seguro.
- `integrations/magazord`: cliente base Magazord, auth strategy, HTTP factory e diagnostics.
- `health`: valida aplicacao, PostgreSQL e Redis.
- `jobs`: prepara Redis, BullMQ, producer e processor dummy.
- `common`: centraliza envelope HTTP, filtro global, request id, tipos e mascaramento.
- `integrations`: reserva fronteiras para Bling e Magazord.
- `sync`: futura orquestracao dos fluxos entre ERP, canal e middleware.
- `audit`: futura persistencia de eventos e sync logs.
- `retry`: futura politica de retentativas e reprocessamento.
- `admin`: endpoints operacionais internos.
- `real-pilot`: orquestra `PilotRun` e `PilotRunStep` para piloto real controlado, com preflight, dry-run, confirmacao, allowlists, abort e relatorio seguro.

## Separacao de Responsabilidades

Controllers recebem requisicoes, validam contratos e delegam. Services executam casos de uso. Integrations cuidam apenas de comunicacao externa e mapeamento tecnico. Jobs isolam trabalho assíncrono. Database persiste estado e eventos via Prisma.

## Real Pilot

O modulo `real-pilot` fica acima de production readiness, observability, reconciliation e homologacao real. Ele nao duplica regras de sync: chama services existentes para dry-run e, quando flags e guards permitem, aciona wrappers reais ja protegidos. Por padrao, steps reais sao bloqueados e endpoints apenas registram estado seguro do piloto.

## Real Pilot Assistant

O modulo `real-pilot-assistant` fica ao lado do `real-pilot` e opera somente `DRY_RUN_ONLY`. Ele valida setup, sugere env com placeholders, cria runs secos e executa apenas steps seguros. Ele nao altera configuracao e nao executa escrita real.

## Middleware Como Controlador de Estado

Bling e Magazord possuem responsabilidades distintas. O middleware precisa controlar estado, idempotencia, auditoria e reprocessamento para impedir duplicidade e permitir recuperacao de falhas sem depender de comportamento implicito das APIs externas.

## Entidades Centrais

O banco contem contas integradas, mapeamentos de catalogo, historicos de preco/estoque, pedidos, itens, notas, cancelamentos, logs de sincronizacao, tentativas de jobs e chaves de idempotencia. Essas entidades permitem que o middleware saiba o que ja foi processado, o que falhou, o que pode ser reprocessado e o que precisa de correcao manual.

## Secrets e Multi-Conta

Credenciais por conta sao recebidas por endpoints administrativos internos, criptografadas antes de persistir e expostas somente como flags booleanas em DTOs publicos. Services internos podem descriptografar credenciais para uso futuro, mas controllers nunca retornam plaintext ou payloads criptografados.

## Camada HTTP Externa

Clients futuros de Bling e Magazord devem compor `ExternalHttpClient`. A separacao e: transport executa I/O, client aplica resiliencia e seguranca, provider-specific client conhece endpoints externos, dominio orquestra regras de negocio.

## Bling Auth Module

O modulo Bling agora possui autenticacao OAuth real. Ele gera URL de autorizacao, persiste `state` somente por hash, valida callback, troca authorization code por tokens, criptografa tokens e renova access tokens quando necessario. Clients de produtos, pedidos e notas ainda nao existem; quando forem criados, devem usar `BlingTokenService` para obter access token valido e `ExternalHttpClient` para chamadas externas.

## Magazord Base Client

O modulo Magazord agora separa autenticacao, criacao de HTTP client e diagnostico. `MagazordAuthService` valida base URL, token, secret e readiness. `MagazordHttpClientFactory` compoe `ExternalHttpClient` com headers seguros por estrategia. `MagazordDiagnosticsService` executa status local e test connection configuravel.

Recursos especificos como categorias, marcas, produtos, pedidos, notas e polling sao adicionados em camadas separadas, sempre com paths configuraveis e testes sem chamada real.

## Catalog Base

A camada de catalogo prepara categorias, marcas e atributos antes da sincronizacao de produtos. `CategoryMappingService`, `BrandMappingService` e `AttributeMappingService` fazem upsert idempotente. `CatalogResolverService` resolve referencias futuras de produto por ids externos ou nomes/path normalizados. `CatalogMappingPreparationService` recebe contratos canonicos, calcula hash e registra logs internos.

`BlingCatalogClient` e `MagazordCatalogClient` sao clients base testaveis com fake transport. Eles nao criam produto, nao sincronizam variacao, imagem, preco ou estoque, e mantem paths centralizados/configuraveis.

## Bling Products Read

`BlingProductsReadClient` le produtos do Bling usando `ExternalHttpClient` e `BlingTokenService`, sempre com token interno e redaction de `Authorization`. `BlingProductToCanonicalMapper` converte payloads defensivos do Bling para `CanonicalProduct`.

`ProductPreparationService` valida SKU, normaliza o produto, resolve categoria/marca pelos mappings de catalogo, calcula `sourceHash`, atualiza `ProductMapping` e registra `SyncLog`. `ProductReadinessService` informa se o produto esta pronto para sync futuro com a Magazord. Esta camada ainda nao cria produto, variacao, imagem, preco, estoque, pedido ou nota.

## Por Que Nao Acoplar Controller e Integracao Externa

Acoplamento direto torna retentativas, auditoria, idempotencia e testes mais frageis. A separacao permite testar regras sem chamadas externas, trocar detalhes de API com baixo impacto e manter controllers pequenos.

## Simple Product Sync

`MagazordProductsClient` cria a fronteira tecnica para produto simples na Magazord usando `MagazordHttpClientFactory` e `ExternalHttpClient`. `CanonicalProductToMagazordSimpleProductMapper` monta o payload externo sem acessar banco ou APIs.

`ProductSimpleSyncService` orquestra dry-run e sync manual. O dry-run monta `payloadPreview` sem enviar. O sync usa idempotencia `PRODUCT_SIMPLE_SYNC`, exige categoria mapeada com `magazordCategoryId`, trata marca ausente como warning, atualiza `ProductMapping.magazordProductId`, salva `targetHash` e registra `SyncLog`.

Variacoes, imagens, preco/estoque separados, pedidos, notas, polling e logistica continuam fora desta camada.

## Product Variations

`ProductVariationPreparationService` extrai variacoes do payload Bling, normaliza SKUs filhos e atributos, e grava `ProductVariationMapping` de forma idempotente. `ProductVariationSyncService` monta dry-run e sync manual usando `MagazordProductVariationsClient`.

O sync de variacao exige que o produto pai ja tenha `ProductMapping.magazordProductId`. A chave de idempotencia da variacao e `PRODUCT_VARIATION_SYNC + accountId + variationSku`.

## Product Images

`ProductImagePreparationService` extrai URLs e metadados de imagem do payload Bling, normaliza URL, deduplica por `normalizedSourceUrl`, garante imagem principal unica e grava `ProductImageMapping` idempotente. `ProductImageSyncService` monta dry-run e sync manual usando `MagazordProductImagesClient`.

O sync de imagem exige que o produto pai ja tenha `ProductMapping.magazordProductId`. Imagens de variacao podem referenciar `ProductVariationMapping.magazordVariationId`. A chave de idempotencia e `PRODUCT_IMAGE_SYNC + accountId + imageMappingId`, com deduplicacao persistente por `accountId + productMappingId + normalizedSourceUrl`.

Esta camada nao baixa imagem real, nao faz upload binario, nao remove imagens antigas e nao implementa preco/estoque separados.

## Product Price Sync

`ProductPriceSyncService` separa preco do cadastro de produto. Ele reconstroi `CanonicalProductPrice` a partir do payload Bling salvo, monta dry-run, valida readiness e executa sync manual usando `MagazordProductPricesClient`.

`MagazordProductPricesClient` atualiza apenas endpoints de preco configuraveis, sem reenviar descricao, categoria, variacoes ou imagens. `PriceSyncHistory` registra `UPDATED`, `SKIPPED` e erros seguros para auditoria.

O sync de preco exige `ProductMapping.magazordProductId` para produto simples e `ProductVariationMapping.magazordVariationId` para variacao. Preco inalterado retorna `SKIPPED` quando `force=false`. Esta camada nao implementa estoque separado, jobs automaticos, pedidos, notas, polling ou logistica.

## Product Stock Sync

`ProductStockSyncService` separa estoque do cadastro de produto e do preco. Ele le estoque do payload Bling salvo, monta dry-run, valida readiness e executa sync manual usando `MagazordProductStocksClient`.

`StockSyncHistory` registra quantidade anterior/nova, deposito, hashes e acao. O sync exige `ProductMapping.magazordProductId` para produto simples e `ProductVariationMapping.magazordVariationId` para variacao. Estoque inalterado retorna `SKIPPED` quando `force=false`.

Esta camada nao implementa jobs automaticos, pedidos, notas, polling ou logistica.

## Catalog Jobs

`JobsModule` agora adiciona producers e processors BullMQ/Redis para orquestrar os fluxos de catalogo ja existentes: produto simples, variacoes, imagens, preco e estoque.

Os producers validam payloads com Zod, rejeitam secrets e usam `jobId` deterministico. Os processors registram `JobAttempt`, `SyncLog`, aplicam retry controlado e chamam os services de dominio idempotentes. A camada de jobs nao implementa polling real, sync em massa, pedidos, notas ou logistica.

## Controlled Magazord Homologation

`MagazordHomologationService` agrega diagnostico, dry-run-full, wrappers de escrita real e relatorio para um unico SKU. `MagazordRealSyncGuardService` bloqueia escrita real por padrao e exige feature flag, SKU allowlisted, conta allowlisted e confirmation phrase.

Os wrappers de homologacao reutilizam os services de dominio idempotentes. A camada nao implementa sync em massa real, pedidos, notas, polling ou logistica.

## Magazord Orders Preparation

`MagazordOrdersClient` le pedidos por paths configuraveis usando `MagazordHttpClientFactory` e `ExternalHttpClient`. Nos testes, o client usa fake transport e nao chama a Magazord real.

`MagazordOrderToCanonicalMapper` converte payloads flexiveis da Magazord para `CanonicalOrder`, normalizando cliente, documento, telefone, email, endereco, itens, pagamento, frete e totais.

`OrderPreparationService` grava `OrderMapping` e `OrderItemMapping` de forma idempotente por `accountId + magazordOrderId`. `OrderReadinessService` verifica se todos os itens possuem SKU e resolvem para `ProductVariationMapping` ou `ProductMapping`.

## Bling Order Sync

`BlingOrdersClient` cria a fronteira tecnica para pedidos de venda no Bling usando `BlingTokenService`, `BlingHttpClientFactory` e paths configuraveis.

`OrderBlingSyncService` executa dry-run e sync manual de um pedido Magazord preparado. Ele valida readiness, monta `BlingOrderPayload`, usa idempotencia `ORDER_BLING_SYNC + accountId + magazordOrderId` e atualiza `OrderMapping.blingOrderId` no sucesso.

O fluxo Magazord -> Middleware -> Bling ainda nao implementa faturamento, nota fiscal, XML, cancelamento, polling automatico ou logistica.

## Bling Invoices Preparation

`BlingInvoicesClient` le notas fiscais e XML por paths configuraveis usando `BlingTokenService`, `BlingHttpClientFactory` e `ExternalHttpClient`.

`BlingInvoiceToCanonicalMapper` converte payloads flexiveis do Bling para `CanonicalInvoice`, normalizando chave de acesso, numero, serie, status fiscal, datas, valores e `xmlHash`.

`InvoicePreparationService` grava `InvoiceMapping` de forma idempotente por `accountId + blingInvoiceId` ou `accountId + accessKey`, relacionando com `OrderMapping` quando o `blingOrderId` existe. `InvoiceReadinessService` verifica se a nota autorizada/emitida tem chave de acesso, numero, serie e XML para envio futuro a Magazord.

Esta camada nao emite NF-e, nao fatura pedido, nao envia nota para Magazord, nao implementa cancelamento fiscal, polling ou logistica.

## Magazord Invoice Sync

`MagazordInvoicesClient` cria a fronteira tecnica para envio fiscal controlado a Magazord, usando `MagazordHttpClientFactory`, `ExternalHttpClient` e paths configuraveis de notas fiscais.

`CanonicalInvoiceToMagazordInvoiceMapper` monta `MagazordInvoicePayload` a partir de `CanonicalInvoice`, `InvoiceMapping` e `OrderMapping`. O XML entra apenas no payload interno de envio; dry-run e respostas retornam somente `hasXml`, `xmlHash` e tamanho.

`InvoiceMagazordSyncService` executa dry-run e sync manual, usa idempotencia `INVOICE_MAGAZORD_SYNC + accountId + blingInvoiceId`, atualiza `InvoiceMapping.magazordInvoiceId` e registra `SyncLog`.

Esta camada nao emite NF-e, nao fatura pedido, nao implementa cancelamento fiscal, polling ou logistica.

## Fiscal Events Sync

`FiscalEventPreparationService` normaliza cancelamento, rejeicao e denegacao vindos do Bling e grava `CancellationEvent` de forma idempotente, relacionando com `InvoiceMapping` e `OrderMapping` quando possivel.

`FiscalEventMagazordSyncService` monta dry-run e sync manual para a Magazord via `MagazordFiscalEventsClient`. O fluxo usa `INVOICE_CANCELLATION_SYNC`, registra `SyncLog`, bloqueia evento `UNKNOWN`/sem chave e nunca retorna XML inteiro.

Esta camada nao cancela NF-e no Bling, nao emite nota, nao fatura pedido, nao cria polling e nao implementa logistica.

## Operational Jobs

`JobsModule` tambem adiciona producers e processors BullMQ/Redis para os fluxos operacionais ja existentes: preparacao de pedido, envio de pedido ao Bling, preparacao de nota, envio de nota para Magazord, preparacao de evento fiscal e envio de evento fiscal.

Os producers validam payloads com Zod, rejeitam secrets/XML grande e usam `jobId` deterministico. Os processors registram `JobAttempt`, `SyncLog`, aplicam retry controlado e chamam os services de dominio idempotentes. A camada de jobs operacionais nao implementa polling, webhooks, sync em massa, emissao, faturamento ou logistica.

## Polling controlado de pedidos Magazord

A camada de polling de pedidos Magazord usa PollingCursor para manter o ponto de retomada por conta e PollingRun para auditoria de cada execucao. O MagazordOrderPollingService consulta MagazordOrdersClient com janela e limites, deduplica IDs dentro da run e enfileira prepare-magazord-order via OrderJobProducer. O scheduler existe apenas sob flags e fica desabilitado por padrao; nao ha polling de notas, webhooks ou logistica nesta etapa.

## Polling Controlado de Notas Bling

A camada de polling de notas usa `PollingCursor` e `PollingRun` com `source=BLING` e `resource=INVOICES`. `BlingInvoicePollingService` calcula uma janela segura por cursor/lookback, consulta `BlingInvoicesClient`, deduplica por id/chave de acesso e enfileira jobs em `InvoiceJobProducer`.

O scheduler `BlingInvoicePollingSchedulerService` existe, mas fica desabilitado por padrão. A execução real exige feature flag e allowlist de conta. O polling não emite NF-e, não fatura, não cancela nota no Bling e não chama Magazord diretamente.

## Controlled Bling Homologation

`BlingHomologationService` agrega status OAuth, guard, dry-run-full de pedido, leitura real controlada de notas e relatorio de homologacao. `BlingRealOperationGuardService` bloqueia leitura e escrita real por padrao e exige feature flags, conta allowlisted, pedido/referencia allowlisted e confirmation phrase.

Os wrappers reutilizam `OrderBlingSyncService`, `BlingInvoicesClient`, readiness services, `SyncLog` e `JobAttempt`. A camada nao implementa emissao, faturamento, cancelamento real no Bling, webhooks, sync em massa ou logistica.

## Admin Auth Layer

`AdminAuthGuard` protege rotas `/admin/**` quando habilitado. Ele usa `AdminAuthService` para extrair e validar a API key, aplicar HTTPS/IP allowlist, resolver escopos e expor contexto seguro em `request.adminAuth`.

`AdminAuthAuditService` registra eventos seguros em `SystemEvent`, e `AdminRateLimitService` aplica rate limit in-memory para reduzir abuso de endpoints internos. O endpoint `/admin/security/auth-status` permite validar a postura de segurança sem revelar chave ou hash.

## Observabilidade Operacional

`ObservabilityModule` consolida estado local de banco, Redis, BullMQ, polling, jobs, mappings, `SyncLog` e readiness de homologacao. Os endpoints `/admin/observability/**` sao read-only e nao chamam Bling ou Magazord reais. A camada e composta por services de status global, dependencias, filas, polling, sync, erros, alertas e readiness de homologacao.

## Operational Reconciliation

`ReconciliationModule` transforma o estado interno em findings dinamicos de consistencia para catalogo, pedidos, notas, eventos fiscais, jobs e polling. Ele complementa observability: observability mostra sintomas; reconciliation aponta entidades especificas e suggested actions.

Findings nao sao persistidos nesta etapa. Repair actions nao chamam Bling/Magazord diretamente; elas apenas enfileiram jobs existentes ou retry de `JobAttempt`, com confirmacao explicita por padrao.

## Production Readiness

O modulo de production readiness valida seguranca local antes de credenciais reais: ambiente,
AdminAuth, encryption key, banco, Redis, filas BullMQ, backup, migrations, checklists e runbooks. Os
endpoints sao read-only e nao chamam Bling/Magazord.

## Real Controlled Enablement

O `RealControlledEnablementModule` fica depois do assistente de piloto seco. Ele gera `promotion-preview`, checklist, promocao auditada para `REAL_CONTROLLED` e endpoints de `execute-real` unitarios. A camada permanece bloqueada por default e nao executa sync em massa.

## Real Order Pilot

O `RealOrderPilotModule` orquestra o primeiro pedido real controlado `Magazord -> Bling`. Ele reaproveita `MagazordOrdersClient`, `OrderPreparationService`, `OrderReadinessService`, `OrderBlingSyncService` e `RealControlledExecutionService`, sem polling, listagem ampla, catalogo real, nota real ou sync em massa.

## First Real Order Wizard

O modulo `first-real-order-wizard` fica acima de Real Pilot, Real Pilot Assistant, Real Controlled Enablement e Real Order Pilot. Ele nao implementa sync novo; apenas persiste uma sessao operacional e coordena os passos seguros de um unico pedido Magazord -> Bling.

Os endpoints ficam em `/admin/first-real-order-wizard/**`, usam AdminAuth, nao fazem listagem ampla, nao alteram `.env` e delegam dry-run/execute para os servicos ja protegidos.

## First Real Order Prep

O módulo `FirstRealOrderPrepModule` fica entre o `FirstRealOrderWizardModule` e os clientes Magazord/Bling. Ele pode ler um pedido Magazord por ID explícito quando a flag local permite, analisa SKUs contra `ProductMapping` e `ProductVariationMapping`, cria sessão do wizard e dispara somente dry-run Bling. Ele não promove `REAL_CONTROLLED`, não altera `.env` e não executa escrita real.

## First Real Order Operation

O módulo `FirstRealOrderOperationModule` fica acima da prep e do wizard. Ele orquestra `plan`, `read-and-analyze`, preview de mappings, validação, criação de sessão, sequência segura de prepare/dry-run e relatório operacional. A leitura real continua limitada a um pedido por ID explícito e a camada não chama escrita real no Bling nem promove `REAL_CONTROLLED`.
