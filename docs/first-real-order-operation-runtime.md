# First Real Order Operation Runtime

## Objetivo

Este runbook conduz a primeira operacao real de leitura de um unico pedido Magazord por ID explicito, seguida de analise de SKUs, validacao de mappings, criacao de sessao wizard, preparo local e dry-run Bling.

Esta etapa nao cria pedido real no Bling, nao promove `REAL_CONTROLLED`, nao altera `.env` automaticamente e nao executa sync em massa.

## Envs Necessarias

Edite o `.env` manualmente e reinicie a aplicacao:

```env
FIRST_REAL_ORDER_OPERATION_ENABLED=true
FIRST_REAL_ORDER_PREP_ENABLED=true
FIRST_REAL_ORDER_PREP_ALLOW_MAGAZORD_READ=true
FIRST_REAL_ORDER_PREP_ALLOWED_ACCOUNT_SLUGS=loja-real-oauth
FIRST_REAL_ORDER_PREP_ALLOWED_MAGAZORD_ORDER_IDS=MAGAZORD_ORDER_ID_PILOTO
FIRST_REAL_ORDER_PREP_ALLOWED_SKUS=SKU_PILOTO
```

## Envs Que Devem Permanecer Desligadas

```env
FIRST_REAL_ORDER_PREP_BLOCK_BLING_WRITE=true
FIRST_REAL_ORDER_OPERATION_BLOCK_BLING_WRITE=true
BLING_REAL_SYNC_ENABLED=false
REAL_ORDER_PILOT_ALLOW_BLING_WRITE=false
REAL_ORDER_PILOT_ENABLED=false
REAL_CONTROLLED_ENABLEMENT_ENABLED=false
MAGAZORD_REAL_SYNC_ENABLED=false
MAGAZORD_ORDER_POLLING_ENABLED=false
BLING_INVOICE_POLLING_ENABLED=false
```

## Escolher MAGAZORD_ORDER_ID_PILOTO

Use o painel Magazord para copiar o ID do pedido piloto. Nao use listagem ampla, polling ou descoberta automatica nesta etapa. Se o pedido nao for encontrado, pare e confirme o ID no painel.

## Ordem Exata

### 1. Status

```bash
curl http://localhost:3000/admin/first-real-order-operation/status \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Antes das flags, os blockers esperados sao `FIRST_REAL_ORDER_OPERATION_DISABLED` e `FIRST_REAL_ORDER_PREP_DISABLED`.

Depois das flags:

- `enabled=true`
- `blockBlingWrite=true`
- `prepStatus.allowMagazordRead=true`
- sem blockers de operation/prep disabled
- escrita Bling segue bloqueada por design

### 2. Plano

```bash
curl http://localhost:3000/admin/first-real-order-operation/plan/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66 \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

O plano mostra envs para leitura controlada e envs que devem ficar desligadas.

### 3. Read And Analyze

```bash
curl -X POST http://localhost:3000/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/read-and-analyze \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"magazordOrderId\":\"MAGAZORD_ORDER_ID_PILOTO\"}"
```

Interprete:

- `orderPreview`: preview sanitizado do pedido.
- `skuAnalysis.detectedSkus`: SKUs detectados.
- `mappingStatus.allMapped`: deve ser `true` antes de criar a sessao.
- `readyForWizardSession`: somente avance quando `true`.
- `readyForPrepareLocal`: somente avance quando `true`.

Se retornar read blocked, ajuste apenas as envs de leitura/prep. Se retornar not found, confirme o ID no painel Magazord.

### 4. Mapping Preview

Se faltarem mappings:

```bash
curl -X POST http://localhost:3000/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/create-required-mapping-preview \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"magazordOrderId\":\"MAGAZORD_ORDER_ID_PILOTO\",\"detectedSkus\":[\"SKU_PILOTO\"]}"
```

O endpoint nao cria mappings automaticamente. Ele retorna campos e comandos com placeholders.

### 5. Criar Mappings

Use endpoints admin locais, com placeholders. Eles nao chamam Bling real, nao chamam Magazord real e gravam apenas mappings locais com `syncStatus=SKIPPED`.

Produto:

```bash
curl -X POST http://localhost:3000/admin/products/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/mappings/manual \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"sku\":\"SKU_PILOTO\",\"blingProductId\":\"BLING_PRODUCT_ID\",\"magazordProductId\":\"MAGAZORD_PRODUCT_ID\",\"source\":\"MANUAL_REAL_ORDER_PREP\",\"note\":\"Mapping manual para dry-run do primeiro pedido real\"}"
```

Variacao, quando o SKU do pedido for derivacao:

```bash
curl -X POST http://localhost:3000/admin/products/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/mappings/SKU_PAI/variations/manual \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"variationSku\":\"SKU_PILOTO\",\"blingVariationId\":\"BLING_VARIATION_ID\",\"magazordVariationId\":\"MAGAZORD_VARIATION_ID\",\"magazordProductId\":\"MAGAZORD_PRODUCT_ID\",\"source\":\"MANUAL_REAL_ORDER_PREP\",\"note\":\"Mapping manual para dry-run do primeiro pedido real\"}"
```

Outros endpoints ainda podem ser usados quando for necessario preparar dados locais antes do mapping:

- `POST /admin/bling/catalog/{accountId}/products/prepare`
- `POST /admin/catalog/{accountId}/categories/manual-mapping`
- `POST /admin/catalog/{accountId}/brands/manual-mapping`
- endpoints de variacao, se o SKU for variacao

Nao invente IDs reais. Confira os IDs no Bling/Magazord pelos fluxos seguros ja existentes. Nao use endpoints `sync-magazord` nesta etapa.

### 6. Validate Mappings

```bash
curl -X POST http://localhost:3000/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/validate-mappings \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"magazordOrderId\":\"MAGAZORD_ORDER_ID_PILOTO\",\"skus\":[\"SKU_PILOTO\"]}"
```

Pare se `allMapped=false`.

### 7. Start Session

```bash
curl -X POST http://localhost:3000/admin/first-real-order-operation/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/start-session-from-order \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"magazordOrderId\":\"MAGAZORD_ORDER_ID_PILOTO\",\"allowedSkus\":[\"SKU_PILOTO\"],\"notes\":\"Primeiro pedido real - preparação\"}"
```

Guarde o `sessionId` retornado.

### 8. Prepare And Dry Run

```bash
curl -X POST http://localhost:3000/admin/first-real-order-operation/sessions/WIZARD_SESSION_ID/prepare-and-dry-run \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"pilotRunName\":\"Primeiro pedido real - dry run\",\"force\":false}"
```

Guarde o `pilotRunId` retornado. Se o dry-run falhar, pare e corrija o blocker.

### 9. Operation Report

```bash
curl http://localhost:3000/admin/first-real-order-operation/sessions/WIZARD_SESSION_ID/operation-report \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

O relatorio deve conter a declaracao:

> Nenhuma escrita real no Bling foi executada nesta etapa.

## Criterios Para Parar

Pare se:

- pedido nao for encontrado;
- SKU nao estiver allowlisted;
- mapping estiver ausente;
- dry-run falhar;
- qualquer resposta indicar escrita Bling habilitada;
- qualquer resposta expuser PII completa, XML ou segredo.

## O Que Fica Para A Proxima Etapa

A proxima etapa pode avaliar promocao `REAL_CONTROLLED` e uma execucao real unitaria, ainda com confirmation phrase e flags manuais. Esta etapa termina no dry-run e no relatorio.

## O Que Nunca Fazer

- Nao criar pedido real no Bling.
- Nao ligar `BLING_REAL_SYNC_ENABLED`.
- Nao ligar `REAL_ORDER_PILOT_ALLOW_BLING_WRITE`.
- Nao promover `REAL_CONTROLLED`.
- Nao alterar `.env` automaticamente.
- Nao fazer polling, webhooks ou sync em massa.
- Nao colar credenciais no chat.
