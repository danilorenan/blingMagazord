# First Real Order Operation

## Objetivo

A Etapa 35 opera o primeiro pedido piloto real em modo seguro: leitura controlada de um unico pedido Magazord por ID, analise de SKUs, validacao de mappings, criacao de sessao do wizard, preparo local e dry-run Bling.

Ela nao cria pedido real no Bling, nao promove REAL_CONTROLLED, nao altera `.env` automaticamente e nao faz polling, listagem ampla ou sync em massa.

## Relacao Com Etapas 33/34

- Etapa 33 criou a sessao operacional persistida do wizard.
- Etapa 34 preparou endpoints tecnicos para leitura por ID e dry-run.
- Etapa 35 orquestra esses recursos em uma operacao assistida: `read-and-analyze`, mapping preview, validacao de mappings, sessao e dry-run.

## Preparacao Versus Execucao

Preparacao:

- le 1 pedido por ID explicito, quando a flag local permite;
- analisa SKUs;
- valida mappings;
- cria sessao;
- roda dry-run.

Execucao real:

- fica fora desta etapa;
- exige etapas futuras, flags manuais e confirmation phrase;
- permanece bloqueada por padrao.

## Habilitar Leitura Real De Um Unico Pedido

Configure localmente, reinicie a aplicacao e use somente o pedido piloto:

```env
FIRST_REAL_ORDER_PREP_ENABLED=true
FIRST_REAL_ORDER_PREP_ALLOW_MAGAZORD_READ=true
FIRST_REAL_ORDER_PREP_ALLOWED_ACCOUNT_SLUGS=loja-real-oauth
FIRST_REAL_ORDER_PREP_ALLOWED_MAGAZORD_ORDER_IDS=MAGAZORD_ORDER_ID_PILOTO
FIRST_REAL_ORDER_PREP_ALLOWED_SKUS=SKU_PILOTO
FIRST_REAL_ORDER_OPERATION_ENABLED=true
FIRST_REAL_ORDER_OPERATION_BLOCK_BLING_WRITE=true
```

Mantenha desligado nesta etapa:

```env
REAL_ORDER_PILOT_ALLOW_BLING_WRITE=false
BLING_REAL_SYNC_ENABLED=false
REAL_CONTROLLED_ENABLEMENT_ENABLED=false
REAL_PILOT_ENABLED=false
```

## Endpoints

- `GET /admin/first-real-order-operation/status`
- `GET /admin/first-real-order-operation/plan/:accountId`
- `POST /admin/first-real-order-operation/:accountId/read-and-analyze`
- `POST /admin/first-real-order-operation/:accountId/create-required-mapping-preview`
- `POST /admin/first-real-order-operation/:accountId/validate-mappings`
- `POST /admin/first-real-order-operation/:accountId/start-session-from-order`
- `POST /admin/first-real-order-operation/sessions/:sessionId/prepare-and-dry-run`
- `GET /admin/first-real-order-operation/sessions/:sessionId/operation-report`
- `POST /admin/first-real-order-operation/sessions/:sessionId/abort`
- `POST /admin/products/:accountId/mappings/manual`
- `POST /admin/products/:accountId/mappings/:parentSku/variations/manual`

## Fluxo

1. Rode `status`.
2. Rode `plan`.
3. Configure allowlists locais.
4. Rode `read-and-analyze`.
5. Se houver mapping ausente, rode `create-required-mapping-preview`.
6. Crie os mappings manualmente pelos endpoints admin locais, sem sync externo.
7. Rode `validate-mappings`.
8. Rode `start-session-from-order`.
9. Rode `prepare-and-dry-run`.
10. Rode `operation-report`.

## Comandos Curl

```bash
curl http://localhost:3000/admin/first-real-order-operation/status \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"

curl http://localhost:3000/admin/first-real-order-operation/plan/{accountId} \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"

curl -X POST http://localhost:3000/admin/first-real-order-operation/{accountId}/read-and-analyze \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"magazordOrderId\":\"MAGAZORD_ORDER_ID_PILOTO\"}"

curl -X POST http://localhost:3000/admin/first-real-order-operation/{accountId}/create-required-mapping-preview \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"magazordOrderId\":\"MAGAZORD_ORDER_ID_PILOTO\",\"detectedSkus\":[\"SKU_PILOTO\"]}"

curl -X POST http://localhost:3000/admin/first-real-order-operation/{accountId}/validate-mappings \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"magazordOrderId\":\"MAGAZORD_ORDER_ID_PILOTO\",\"skus\":[\"SKU_PILOTO\"]}"

curl -X POST http://localhost:3000/admin/first-real-order-operation/{accountId}/start-session-from-order \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"magazordOrderId\":\"MAGAZORD_ORDER_ID_PILOTO\",\"allowedSkus\":[\"SKU_PILOTO\"],\"notes\":\"Primeiro pedido real - preparação\"}"

curl -X POST http://localhost:3000/admin/first-real-order-operation/sessions/{sessionId}/prepare-and-dry-run \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"pilotRunName\":\"Primeiro pedido real - dry run\",\"force\":false}"

curl http://localhost:3000/admin/first-real-order-operation/sessions/{sessionId}/operation-report \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Mappings manuais locais:

```bash
curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/manual \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"sku\":\"SKU_PILOTO\",\"blingProductId\":\"BLING_PRODUCT_ID\",\"magazordProductId\":\"MAGAZORD_PRODUCT_ID\",\"source\":\"MANUAL_REAL_ORDER_PREP\",\"note\":\"Mapping manual para dry-run do primeiro pedido real\"}"

curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/{parentSku}/variations/manual \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"variationSku\":\"SKU_PILOTO\",\"blingVariationId\":\"BLING_VARIATION_ID\",\"magazordVariationId\":\"MAGAZORD_VARIATION_ID\",\"magazordProductId\":\"MAGAZORD_PRODUCT_ID\",\"source\":\"MANUAL_REAL_ORDER_PREP\",\"note\":\"Mapping manual para dry-run do primeiro pedido real\"}"
```

Esses endpoints fazem apenas upsert local em `ProductMapping` e `ProductVariationMapping`, retornam `writesPerformed=false` e mantem `syncStatus=SKIPPED`.

## Segurança

As respostas nao devem conter tokens, secrets, hashes, Authorization, API keys, XML completo, CPF/CNPJ completo, e-mail completo ou telefone completo.

Nunca cole credenciais no chat. Configure credenciais localmente no `.env` ou pelos endpoints admin seguros existentes.

## O Que Fica Para Depois

- Criar pedido real no Bling.
- Promover REAL_CONTROLLED.
- Ligar escrita real.
- Polling real, webhooks, catalogo em massa, notas fiscais, eventos fiscais e logistica.

## Runbook Runtime

Use [first-real-order-operation-runtime.md](first-real-order-operation-runtime.md) para executar a primeira leitura real por ID e dry-run em ambiente local, com as flags de escrita real desligadas.
