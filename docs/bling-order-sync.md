# Bling Order Sync

## Objetivo

Esta etapa cria o fluxo controlado de pedido Magazord para Bling. O pedido ja preparado localmente e validado, convertido para payload do Bling, testado em dry-run e sincronizado manualmente com client fakeavel em testes.

O fluxo nao fatura, nao emite nota fiscal, nao envia XML/chave de acesso, nao faz polling automatico e nao implementa logistica.

## Preparar Pedido vs Criar no Bling

Preparar pedido e a etapa Magazord -> Middleware: normaliza `CanonicalOrder`, grava `OrderMapping` e `OrderItemMapping` e calcula readiness.

Criar no Bling e a etapa Middleware -> Bling: monta `BlingOrderPayload`, usa OAuth interno via `BlingTokenService` e grava `OrderMapping.blingOrderId` quando a criacao ou lookup idempotente tem sucesso.

## BlingOrdersClient

`BlingOrdersClient` usa `BlingHttpClientFactory`, `ExternalHttpClient` e `BlingTokenService.getValidAccessToken(accountId)`.

Paths configuraveis:

- `BLING_ORDERS_PATH`
- `BLING_ORDER_BY_ID_PATH`
- `BLING_ORDER_BY_EXTERNAL_REFERENCE_PATH`

O client faz lookup por `numeroLoja` antes de criar. Se encontrar pedido existente, retorna `SKIPPED` e nao cria duplicado.

## Mapper

`CanonicalOrderToBlingOrderMapper` converte pedido canonico e itens persistidos em `BlingOrderPayload`:

- `numeroLoja`: `MAGAZORD-{magazordOrderId}`
- `contato`: nome, tipo pessoa, documento, email e telefone
- `enderecoEntrega`: endereco normalizado
- `itens`: SKU, descricao, quantidade, valor e desconto
- `parcelas`, `transporte`, totais e observacoes quando disponiveis

O payload nao inclui `rawPayload`, tokens ou secrets.

## Dry-Run

`POST /admin/orders/:accountId/mappings/:magazordOrderId/dry-run-bling`

Monta o payload e retorna `payloadPreview`, warnings e blockers sem chamar o Bling.

## Sync Manual

`POST /admin/orders/:accountId/mappings/:magazordOrderId/sync-bling`

Regras:

- exige readiness sem blockers
- bloqueia pedido cancelado
- bloqueia item sem SKU/mapping
- usa `ORDER_BLING_SYNC + accountId + magazordOrderId`
- se `blingOrderId` ja existe e `force=false`, retorna `SKIPPED`
- `force=true` nao atualiza pedido no Bling nesta etapa; update destrutivo ainda nao e suportado

## OrderMapping

No sucesso, o fluxo atualiza:

- `OrderMapping.blingOrderId`
- `OrderMapping.syncStatus = SYNCED`
- `OrderMapping.status = IMPORTED_TO_BLING`
- `targetHash`
- `lastSyncedAt`
- `rawBlingResponse` seguro

## Erros

Data errors nao sao retryable: pedido not ready, pedido cancelado, payload invalido, item sem SKU, SKU nao resolvido ou update nao suportado.

Erros externos 429/5xx do Bling sao retryable. 400, 401, 403, 404 e 409 viram erros seguros conforme contexto.

## Exemplos Curl

```bash
curl -X POST http://localhost:3000/admin/orders/{accountId}/mappings/mag-order-1/dry-run-bling \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"

curl -X POST http://localhost:3000/admin/orders/{accountId}/mappings/mag-order-1/sync-bling \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"

curl http://localhost:3000/admin/orders/{accountId}/mappings/mag-order-1/bling-payload-preview
```

## Jobs

Jobs de pedidos nao foram adicionados nesta etapa. A criacao controlada via endpoint ja usa services idempotentes e pode ser conectada a uma fila de pedidos posteriormente, sem polling automatico.

## Homologacao Real Bling

A homologacao real do Bling usa um wrapper seguro sobre este fluxo. `POST /admin/bling/homologation/:accountId/orders/:magazordOrderId/dry-run-full` agrega readiness, payload Bling e guard status sem chamar o Bling.

`sync-real` chama `OrderBlingSyncService.syncOrderToBling` somente depois de `BLING_REAL_SYNC_ENABLED=true`, conta allowlisted, pedido/referencia allowlisted, OAuth pronto e confirmation phrase `I_UNDERSTAND_THIS_WRITES_TO_BLING`. O limite operacional continua sendo um pedido manual por vez.

## Limitacoes

- sem faturamento
- sem nota fiscal
- sem NF-e/XML/chave para Magazord
- sem cancelamento
- sem polling automatico
- sem logistica, rastreio ou entrega
