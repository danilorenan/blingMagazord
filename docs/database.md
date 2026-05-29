# Database Model

## Overview

O banco guarda estado local, mapeamentos entre entidades externas, logs auditaveis, tentativas de jobs e chaves de idempotencia. Ele nao substitui Bling ou Magazord como fonte da verdade; ele controla a integracao.

## Text Diagram

```text
IntegrationAccount
  -> ProductMapping -> ProductVariationMapping
  -> CategoryMapping
  -> BrandMapping
  -> PriceSyncHistory
  -> StockSyncHistory
  -> OrderMapping -> OrderItemMapping
                 -> InvoiceMapping -> CancellationEvent
  -> SyncLog
  -> JobAttempt
  -> IdempotencyKey

SystemEvent
```

## Tables

- `IntegrationAccount`: conta/loja integrada e configuracoes seguras. Campos de token deixam claro que serao criptografados.
- `ProductMapping`: vinculo por SKU entre produto Bling e produto Magazord, incluindo `sourceHash`, `targetHash` e payloads brutos seguros para auditoria/reprocessamento.
- `ProductVariationMapping`: vinculo por SKU de variacao.
- `ProductImageMapping`: vinculo por URL de imagem normalizada, associado ao produto e opcionalmente a uma variacao.
- `CategoryMapping`: vinculo de categorias, com `normalizedName`, `normalizedPath`, parent ids, hashes e payloads brutos opcionais.
- `BrandMapping`: vinculo de marcas, com `normalizedName`, hashes e payloads brutos opcionais.
- `AttributeMapping`: vinculo de atributos/caracteristicas, com tipo, valores, hashes e payloads brutos opcionais.
- `CategoryAttributeMapping`: relacao entre categoria e atributo, incluindo obrigatoriedade e posicao para validacao futura de produto.
- `PriceSyncHistory`: historico de alteracoes de preco.
- `StockSyncHistory`: historico de alteracoes de estoque.
- `OrderMapping`: vinculo entre pedido Magazord e pedido Bling futuro, com status, resumo do cliente, total, hashes e payload Magazord seguro.
- `OrderItemMapping`: itens normalizados importados, com resolucao opcional para produto ou variacao local.
- `InvoiceMapping`: vinculo fiscal vindo do Bling, com `blingInvoiceId`, `accessKey`, numero/serie, status fiscal, `xmlHash`, XML opcional, hashes de origem/destino e relacao opcional com `OrderMapping`.
- `CancellationEvent`: cancelamentos vindos de Bling, Magazord ou middleware.
- `SyncLog`: log auditavel por entidade, acao, direcao e status.
- `JobAttempt`: tentativas de fila/reprocessamento.
- `IdempotencyKey`: lock e conclusao de operacoes idempotentes.
- `SystemEvent`: eventos internos simples da aplicacao.

## Unique Keys

- `IntegrationAccount.slug`
- `ProductMapping.accountId + sku`
- `ProductVariationMapping.accountId + variationSku`
- `ProductImageMapping.accountId + productMappingId + normalizedSourceUrl`
- `CategoryMapping.accountId + blingCategoryId`
- `CategoryMapping.accountId + magazordCategoryId`
- `CategoryMapping.accountId + normalizedPath`
- `BrandMapping.accountId + normalizedName`
- `AttributeMapping.accountId + normalizedName`
- `CategoryAttributeMapping.categoryMappingId + attributeMappingId`
- `OrderMapping.accountId + magazordOrderId`
- `OrderMapping.accountId + idempotencyKey`
- `OrderItemMapping.orderMappingId + externalItemId`, quando a Magazord fornece id de item
- `InvoiceMapping.accountId + accessKey`
- `InvoiceMapping.accountId + blingInvoiceId`
- `IdempotencyKey.accountId + scope + key`

No PostgreSQL, uniques compostos com campo nullable permitem multiplos `NULL`, o que atende os vinculos ainda nao criados no destino.

## Important Indexes

Os indices priorizam buscas por conta, status, entidade, datas e ids externos. Isso prepara telas administrativas, reprocessamento e auditoria sem expor endpoints completos nesta etapa.

## Idempotency Rules

Toda operacao critica futura deve adquirir uma chave antes de executar. Reprocessar a mesma entrada deve encontrar a mesma chave e evitar duplicidade.

Para produto Bling, a preparacao local usa `accountId + sku`. O mesmo payload reaproveita o mapping existente. O mesmo SKU com `blingProductId` diferente gera conflito controlado, evitando duplicidade futura na Magazord.

## Log Rules

Payloads em `SyncLog` devem ser mascarados antes da persistencia. Logs registram `requestId`, direcao, entidade, acao, status e classificacao de retry.

## Retry Rules

`JobAttempt` guarda tentativa, limite, status e proxima execucao. Falhas recuperaveis seguem backoff. Falhas de dados devem parar e ficar visiveis.

## No Logistics Tables

Nao existem tabelas de logistica, rastreio, transportadora ou entrega porque esses fluxos estao fora do escopo. A logistica sera operada diretamente no painel da Magazord.

## Simple Product Sync State

Para produto simples Magazord, `ProductMapping.magazordProductId` e preenchido somente apos create/update bem-sucedido. `targetHash` representa o payload enviado para Magazord; se ele nao mudou e `force=false`, o sync pode retornar `SKIPPED`.

## Product Variation State

`ProductVariationMapping` guarda o estado de cada SKU filho. `accountId + variationSku` impede duplicidade. `magazordVariationId` e preenchido somente apos sync bem-sucedido da variacao. `sourceHash` acompanha o payload Bling da variacao e `targetHash` acompanha o payload enviado para Magazord.

## Product Image State

`ProductImageMapping` guarda URLs e metadados de imagem. `normalizedSourceUrl` e a base de deduplicacao por produto. `magazordImageId` e preenchido somente apos sync bem-sucedido. `sourceHash` acompanha URL/posicao/primary/metadados vindos do Bling e `targetHash` acompanha o payload enviado para Magazord. O banco nao armazena binarios de imagem nesta etapa.

## Product Price State

`PriceSyncHistory` registra tentativas manuais de sync de preco. Alem de `sku`, `oldPrice`, `newPrice`, `currency`, `status` e `error`, ele pode referenciar `productMappingId` ou `variationMappingId`, guardar precos promocionais/custo, `sourceHash`, `targetHash`, `action`, `requestId` e payload bruto seguro.

`sourceHash` representa o preco normalizado vindo do Bling. `targetHash` representa o payload de preco enviado para a Magazord. Quando o preco nao mudou e `force=false`, o fluxo registra `SKIPPED` e evita chamada externa desnecessaria.

## Product Stock State

`StockSyncHistory` registra tentativas manuais de sync de estoque. Alem de `sku`, `oldStock`, `newStock`, `status` e `error`, ele pode referenciar `productMappingId` ou `variationMappingId`, guardar estoque reservado/disponivel, deposito, `sourceHash`, `targetHash`, `action`, `requestId` e payload bruto seguro.

`sourceHash` representa o estoque normalizado vindo do Bling. `targetHash` representa o payload de estoque enviado para a Magazord. Quando o estoque nao mudou e `force=false`, o fluxo registra `SKIPPED` e evita chamada externa desnecessaria.

## Catalog Job Attempts

`JobAttempt` passa a ser usado ativamente pelos processors de catalogo. Ele registra `queueName`, `jobName`, entidade, `entityId`, status, tentativa, maximo de tentativas, `nextRetryAt`, erro seguro e payload mascarado.

Payloads de jobs nao devem conter tokens, secrets ou headers de autorizacao. Attempts em `ERROR` ou `DEAD` podem ser reprocessados manualmente.

## Magazord Order State

`OrderMapping` guarda a preparacao local do pedido Magazord. `sourceHash` representa o pedido normalizado recebido da Magazord. `syncStatus` fica `PENDING`, `VALIDATING`, `SYNCED` ou `FAILED` conforme a etapa local/futura.

`OrderItemMapping` resolve cada SKU primeiro contra `ProductVariationMapping.variationSku` e depois contra `ProductMapping.sku`. Item sem SKU ou SKU sem mapping nao cria produto automaticamente; ele deixa o pedido not ready para envio futuro ao Bling.

Quando o pedido e enviado ao Bling, `OrderMapping.blingOrderId` e preenchido, `syncStatus` vira `SYNCED`, `status` vira `IMPORTED_TO_BLING`, `targetHash` registra o payload enviado e `rawBlingResponse` guarda resposta segura. Esse estado impede criacao duplicada no Bling.

## Invoice State

`InvoiceMapping` guarda a preparacao local da nota fiscal Bling. `sourceHash` representa a nota normalizada recebida do Bling e `xmlHash` representa o XML sem precisar comparar ou logar o documento inteiro.

`orderMappingId`, `blingOrderId` e `magazordOrderId` permitem relacionar a nota ao pedido quando essa referencia existe. Notas canceladas, rejeitadas ou sem XML permanecem persistidas para auditoria, mas nao ficam prontas para envio fiscal normal.

Quando a nota e enviada para a Magazord, `magazordInvoiceId` e preenchido, `targetHash` registra o payload/response seguro, `lastSyncedAt` e `syncedToMagazordAt` sao atualizados, e `rawMagazordResponse` guarda a resposta redigida. Esse estado impede envio duplicado da mesma NF-e.

## Cancellation Event State

`CancellationEvent` guarda eventos fiscais vindos do Bling, como cancelamento, rejeicao e denegacao. Ele referencia `InvoiceMapping` e `OrderMapping` quando possivel, guarda `accessKey`, `eventType`, `reason`, `fiscalStatus`, `eventDate`, `sourceHash`, `targetHash`, `syncStatus` e erros seguros.

A idempotencia principal e `accountId + eventType + accessKey`. Fallbacks usam `externalEventId` ou `blingInvoiceId + eventType`. XML inteiro nao e persistido em payload publico nem em erro.

## Operational Job Attempts

`JobAttempt` tambem registra tentativas operacionais de `ORDER`, `INVOICE` e `FISCAL_EVENT`. O payload de attempt e mascarado, sem tokens/secrets e sem XML inteiro grande. Isso permite retry manual e auditoria sem duplicar pedidos, notas ou eventos fiscais.

## Polling Cursor and Run State

`PollingCursor` guarda o ponto de retomada por `accountId`, origem e recurso. Para pedidos Magazord, ele registra `lastFetchedUpdatedAt`, `lastFetchedExternalId`, status e erro seguro.

`PollingRun` audita cada execucao manual ou agendada com janela, cursor antes/depois, contadores, paginas, limite aplicado e erro seguro. Nenhum token, secret ou payload gigante deve ser salvo em metadata.

## Polling BLING + INVOICES

`PollingCursor` também é usado para notas fiscais do Bling com a chave `accountId + BLING + INVOICES`. `PollingRun` registra cada execução real de polling de notas, incluindo janela, cursor antes/depois, contadores e erro seguro.

O cursor só avança em execução bem-sucedida ou parcial considerada segura. Em erro externo, permanece no ponto anterior.
