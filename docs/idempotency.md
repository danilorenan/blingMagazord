# Idempotency

## What It Means

Idempotencia garante que repetir a mesma operacao produza o mesmo resultado final, sem duplicar produto, pedido, nota ou evento.

## Why It Is Critical

Integracoes ERP/e-commerce sofrem com timeouts, webhooks duplicados, retries e respostas ambiguas. Sem idempotencia, um reprocessamento pode criar duplicatas fiscais, pedidos duplicados ou estoque incoerente.

## Keys by Entity

- Produto: `accountId + sku`
- Variacao: `accountId + variationSku`
- Imagem: `accountId + productMappingId + normalizedSourceUrl`
- Pedido: `accountId + magazordOrderId`
- Nota fiscal Bling: `accountId + blingInvoiceId`, com fallback `accountId + accessKey`

## Bling Invoices

`InvoiceMapping` impede duplicidade de NF-e usando `accountId + blingInvoiceId` e, quando a chave de acesso existe, `accountId + accessKey`. O `xmlHash` permite identificar alteracao do XML sem comparar ou logar o documento inteiro.

## Magazord Invoice Sync

O envio fiscal a Magazord usa escopo `INVOICE_MAGAZORD_SYNC` com chave `accountId + blingInvoiceId`; a chave de acesso funciona como referencia externa fiscal e fallback conceitual.

Se `InvoiceMapping.magazordInvoiceId` ja existe, o sync retorna `SKIPPED` com `force=false`. Se a Magazord ja possuir a mesma chave de acesso, o client associa o id encontrado ao mapping e evita novo envio.

## Fiscal Events

Eventos fiscais usam `CancellationEvent` com chave natural `accountId + eventType + accessKey`. Quando a chave nao existe, o fallback e `accountId + externalEventId` ou `accountId + blingInvoiceId + eventType`.

O sync para Magazord usa escopo `INVOICE_CANCELLATION_SYNC` com `accountId + cancellationEventId`. Se o evento ja esta sincronizado e `force=false`, retorna `SKIPPED` sem novo envio.

- Categoria: `accountId + blingCategoryId`, `accountId + magazordCategoryId` ou `accountId + normalizedPath`
- Marca: `accountId + normalizedName`
- Atributo: `accountId + normalizedName`

## How Keys Are Built

`IdempotencyService.buildKey` usa SHA-256 com `accountId`, `scope`, `entity` e identificador externo. A chave inclui prefixo com `scope` e `accountId` para leitura operacional, mas nao inclui payload inteiro nem dados sensiveis.

## Avoiding Duplicates

Antes de executar uma operacao critica, o sistema deve registrar ou recuperar a chave em `IdempotencyKey`. Operacoes concluidas devem ser marcadas como `COMPLETED`. Falhas devem ser marcadas como `FAILED` e classificadas para retry ou correcao manual.

Na leitura/preparacao Bling, `ProductMapping` usa `accountId + sku`. O `blingProductId` e armazenado como id externo de origem. SKU igual com `blingProductId` diferente e conflito controlado. `sourceHash` permite reprocessar o mesmo payload sem escrita desnecessaria.

## Safe Reprocessing

Reprocessar deve usar a mesma chave natural. Se a operacao ja estiver completa, o fluxo futuro deve retornar o estado existente. Se estiver falha e for recuperavel, deve criar nova tentativa controlada.

## Product Simple Sync

No sync de produto simples, o escopo e `PRODUCT_SIMPLE_SYNC` e a chave natural continua sendo `accountId + sku`. Se `targetHash` for igual e ja houver `magazordProductId`, o fluxo retorna `SKIPPED` quando `force=false`. Com `force=true`, uma atualizacao manual controlada pode ser executada.

## Product Variation Sync

Variações usam `accountId + variationSku` como chave natural e o escopo `PRODUCT_VARIATION_SYNC`. O mesmo SKU filho com outro `blingVariationId` gera conflito controlado. Se `targetHash` for igual e ja houver `magazordVariationId`, o fluxo retorna `SKIPPED` quando `force=false`.

## Product Image Sync

Imagens usam `accountId + productMappingId + normalizedSourceUrl` para deduplicacao local e o escopo `PRODUCT_IMAGE_SYNC` para sync manual. Se `targetHash` for igual e ja houver `magazordImageId`, o fluxo retorna `SKIPPED` quando `force=false`.

URLs com query sensivel devem ser sanitizadas antes de logs/metadados para evitar vazamento de `token`, `api_key`, `signature` ou `secret`.

## Product Price Sync

Preco usa o escopo `PRODUCT_PRICE_SYNC`.

- Produto simples: `accountId + sku`.
- Variacao: `accountId + variationSku`.

O fluxo compara o preco normalizado com o ultimo `PriceSyncHistory`. Quando `sourceHash`/`targetHash` ou valores de preco indicam que nada mudou, retorna `SKIPPED` com `force=false`. `force=true` executa update manual mesmo sem mudanca detectada.

## Product Stock Sync

Estoque usa o escopo `PRODUCT_STOCK_SYNC`.

- Produto simples: `accountId + sku`.
- Variacao: `accountId + variationSku`.

O fluxo compara o estoque normalizado com o ultimo `StockSyncHistory`. Quando `sourceHash`/`targetHash` ou valores de estoque indicam que nada mudou, retorna `SKIPPED` com `force=false`. `force=true` executa update manual mesmo sem mudanca detectada.

## Catalog Jobs

Jobs de catalogo usam `jobId` deterministico para reduzir duplicidade no BullMQ. A chave usa dados estaveis como `accountId + sku`, `accountId + variationSku`, `accountId + imageMappingId` ou hash seguro do produto bruto controlado.

Essa idempotencia de fila complementa, mas nao substitui, a idempotencia dos services de dominio.

## Magazord Orders

Pedidos Magazord usam `accountId + magazordOrderId` como chave natural. Reprocessar o mesmo payload atualiza o mesmo `OrderMapping` e nao cria pedido duplicado no middleware.

Itens usam `orderMappingId + externalItemId` quando a Magazord fornece id do item. Quando nao fornece, o fallback e `orderMappingId + sku + position`.

## Bling Order Sync

O envio ao Bling usa escopo `ORDER_BLING_SYNC` com chave `accountId + magazordOrderId`.

O payload usa `numeroLoja = MAGAZORD-{magazordOrderId}` como referencia externa. Se `OrderMapping.blingOrderId` ja existe, o sync retorna `SKIPPED` com `force=false`. Se o Bling ja possuir a referencia externa, o client associa o id encontrado ao mapping e evita criar duplicado.

## Operational Jobs

Jobs operacionais usam `jobId` deterministico com SHA-256 a partir de `accountId` e do identificador da entidade (`magazordOrderId`, `blingInvoiceId` ou `cancellationEventId`). Essa idempotencia de fila reduz duplicidade no BullMQ, mas a garantia final continua nos services de dominio e nas tabelas `OrderMapping`, `InvoiceMapping` e `CancellationEvent`.

## Magazord Order Polling

Polling de pedidos usa janela com lookback e pode buscar o mesmo pedido mais de uma vez. Isso e intencional: `OrderPreparationService` e idempotente por `accountId + magazordOrderId`, e os jobs operacionais usam `jobId` deterministico para reduzir duplicidade de enfileiramento.

## Polling de Notas Bling

O polling de notas usa lookback e pode reencontrar notas já vistas. Isso é seguro porque:

- `InvoicePreparationService` é idempotente por `accountId + blingInvoiceId` e fallback por chave de acesso.
- Jobs operacionais usam ids determinísticos.
- A execução deduplica notas repetidas dentro da mesma run por id/chave de acesso.
