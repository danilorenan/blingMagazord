# First Real Order Prep

## Objetivo

A Etapa 34 prepara o primeiro pedido real Magazord -> Middleware -> Bling sem executar escrita real no Bling. Ela existe para escolher um `MAGAZORD_ORDER_ID_PILOTO`, ler esse único pedido por ID quando a leitura real estiver liberada localmente, detectar SKUs, validar mappings, criar uma sessão do First Real Order Wizard, criar um `PilotRun` `DRY_RUN_ONLY` e rodar o dry-run do pedido.

Nenhum endpoint desta etapa promove `REAL_CONTROLLED`, altera `.env`, liga flags reais, faz polling, lista pedidos em massa ou cria pedido real no Bling.

## Relação Com a Etapa 33

A Etapa 33 criou o wizard operacional persistido. A Etapa 34 é uma camada de preparação sobre esse wizard:

- `read-one-preview` lê um pedido específico da Magazord, se a flag local permitir.
- `analyze-skus` identifica SKUs e mappings.
- `create-wizard-session` cria a sessão operacional.
- `preview-from-real-read` e `prepare-from-real-read` alimentam o wizard a partir da leitura real por ID.
- `create-dry-run-and-run` cria o `PilotRun` seco e roda o dry-run Bling.
- `pre-real-execution-report` informa o que falta para uma futura etapa real.

## Habilitar Leitura Real de Um Pedido

Use o endpoint de guia:

```bash
curl http://localhost:3000/admin/first-real-order-prep/env-guide/{accountId} \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Ele sugere, sem aplicar automaticamente:

```env
FIRST_REAL_ORDER_PREP_ENABLED=true
FIRST_REAL_ORDER_PREP_ALLOW_MAGAZORD_READ=true
FIRST_REAL_ORDER_PREP_ALLOWED_ACCOUNT_SLUGS=loja-real-oauth
FIRST_REAL_ORDER_PREP_ALLOWED_MAGAZORD_ORDER_IDS=MAGAZORD_ORDER_ID_PILOTO
FIRST_REAL_ORDER_PREP_ALLOWED_SKUS=SKU_PILOTO
```

Durante esta etapa, mantenha:

```env
REAL_ORDER_PILOT_ALLOW_BLING_WRITE=false
BLING_REAL_SYNC_ENABLED=false
REAL_CONTROLLED_ENABLEMENT_ENABLED=false
```

## Fluxo Operacional

1. Consulte `GET /admin/first-real-order-prep/status`.
2. Configure localmente allowlist de conta, pedido e SKU.
3. Leia um pedido por ID com `read-one-preview`.
4. Rode `analyze-skus`.
5. Crie mappings manuais mínimos se faltarem.
6. Crie uma sessão wizard com `create-wizard-session`.
7. Rode `preview-from-real-read`.
8. Rode `prepare-from-real-read`.
9. Rode `create-dry-run-and-run`.
10. Leia `pre-real-execution-report`.

## Exemplos Curl

```bash
curl http://localhost:3000/admin/first-real-order-prep/status \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

```bash
curl -X POST http://localhost:3000/admin/first-real-order-prep/{accountId}/magazord-orders/read-one-preview \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"magazordOrderId\":\"MAGAZORD_ORDER_ID_PILOTO\"}"
```

```bash
curl -X POST http://localhost:3000/admin/first-real-order-prep/{accountId}/magazord-orders/analyze-skus \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"magazordOrderId\":\"MAGAZORD_ORDER_ID_PILOTO\",\"orderPreview\":{}}"
```

```bash
curl -X POST http://localhost:3000/admin/first-real-order-prep/{accountId}/magazord-orders/create-wizard-session \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"magazordOrderId\":\"MAGAZORD_ORDER_ID_PILOTO\",\"allowedSkus\":[\"SKU_PILOTO\"],\"notes\":\"Preparação primeiro pedido real\"}"
```

```bash
curl -X POST http://localhost:3000/admin/first-real-order-prep/sessions/{sessionId}/create-dry-run-and-run \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"pilotRunName\":\"Primeiro pedido real - dry run\",\"force\":false}"
```

```bash
curl http://localhost:3000/admin/first-real-order-prep/sessions/{sessionId}/pre-real-execution-report \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

## O Que Nunca Fazer

- Não colar tokens, senhas, client secrets, refresh tokens, API keys ou encryption keys no chat.
- Não habilitar `BLING_REAL_SYNC_ENABLED` durante esta preparação.
- Não habilitar `REAL_ORDER_PILOT_ALLOW_BLING_WRITE` nesta etapa.
- Não usar listagem ampla de pedidos.
- Não iniciar polling ou scheduler real.
- Não tentar promoção `REAL_CONTROLLED` por este módulo.

## O Que Fica Para a Próxima Etapa

A próxima etapa pode decidir se o `PilotRun` seco está apto para promoção e execução real unitária. A Etapa 34 termina com um relatório seguro, blockers/warnings e instruções de env/allowlist para revisão manual.

## Integração Com First Real Order Operation

A Etapa 35 usa a prep como motor seguro para ler um pedido por ID, analisar SKUs, validar mappings, criar sessão do wizard e rodar dry-run. Ela não muda as garantias da prep: nenhuma escrita real no Bling e nenhuma promoção automática.
