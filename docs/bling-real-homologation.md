# Bling Real Homologation

## Objetivo

Esta etapa adiciona uma camada de homologacao real controlada do Bling. Ela existe para validar OAuth, leitura segura, payload de pedido e uma escrita manual de um unico pedido allowlisted, sem abrir sync real por acidente.

Por padrao, leitura real e escrita real ficam bloqueadas. Os testes continuam usando mocks/fake transport e nao dependem de internet, token real ou OAuth real.

## Dry-run, Fake Sync e Real Sync

- Dry-run: agrega readiness do pedido, payload Bling, external reference, guard status, blockers e warnings. Nao chama Bling.
- Fake sync: fluxo usado pelos testes e homologacoes mockadas, sem credencial real.
- Real sync: wrapper manual que passa por guard, OAuth readiness, allowlist e `confirmationPhrase` antes de chamar `OrderBlingSyncService`.

## Feature Flags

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

Em producao ou staging, mantenha escrita real com allowlist e confirmacao. Nao habilite sync real em massa nesta etapa.

## Allowlist e Confirmacao

Escrita real exige:

- `BLING_REAL_SYNC_ENABLED=true`
- slug da conta em `BLING_REAL_ALLOWED_ACCOUNT_SLUGS`
- pedido em `BLING_REAL_ALLOWED_ORDER_IDS` ou referencia em `BLING_REAL_ALLOWED_ORDER_REFERENCES`
- SKU em `BLING_REAL_ALLOWED_SKUS`, quando o guard receber SKU
- OAuth Bling autorizado
- body com `confirmRealBlingWrite=true`
- frase exata `I_UNDERSTAND_THIS_WRITES_TO_BLING`

Sem esses requisitos, o endpoint retorna erro seguro e nao chama o Bling.

Leitura real exige `BLING_REAL_READ_ENABLED=true`, conta allowlisted e OAuth pronto. XML inteiro nunca aparece nas respostas padrao.

## Ordem Recomendada

1. Verificar status OAuth e guard.
2. Rodar `dry-run-full` do pedido.
3. Corrigir blockers de readiness, mapping ou allowlist.
4. Executar `sync-real` de um unico pedido allowlisted.
5. Fazer leitura real controlada de uma nota, se a flag de leitura estiver habilitada.
6. Conferir o relatorio.

## Endpoints

```bash
curl http://localhost:3000/admin/bling/homologation/{accountId}/status

curl "http://localhost:3000/admin/bling/homologation/{accountId}/guard-check?operation=WRITE&magazordOrderId=mag-order-1"

curl -X POST http://localhost:3000/admin/bling/homologation/{accountId}/orders/mag-order-1/dry-run-full \
  -H "Content-Type: application/json" \
  -d "{}"
```

Escrita real controlada:

```bash
curl -X POST http://localhost:3000/admin/bling/homologation/{accountId}/orders/mag-order-1/sync-real \
  -H "Content-Type: application/json" \
  -d "{\"confirmRealBlingWrite\":true,\"confirmationPhrase\":\"I_UNDERSTAND_THIS_WRITES_TO_BLING\",\"force\":false}"
```

Leitura real controlada:

```bash
curl -X POST http://localhost:3000/admin/bling/homologation/{accountId}/invoices/bling-inv-1/read-real \
  -H "Content-Type: application/json" \
  -d "{}"

curl -X POST http://localhost:3000/admin/bling/homologation/{accountId}/invoices/list-real-preview \
  -H "Content-Type: application/json" \
  -d "{\"limit\":1,\"updatedAfter\":\"2026-05-18T00:00:00Z\"}"

curl http://localhost:3000/admin/bling/homologation/{accountId}/report?magazordOrderId=mag-order-1
```

## Relatorio

O relatorio inclui status OAuth, readiness de conta, guard status, readiness/payload de pedido quando informado, ultimo `SyncLog`, tentativas de job de pedido, ultimas runs de polling de notas, warnings, blockers e proxima acao recomendada.

O relatorio nao retorna `access_token`, `refresh_token`, `client_secret`, `Authorization`, campos criptografados, XML inteiro ou payload gigante.

## Erros

- `BLING_REAL_READ_DISABLED`: leitura real bloqueada por flag.
- `BLING_REAL_SYNC_DISABLED`: escrita real bloqueada por flag.
- `BLING_REAL_OPERATION_ACCOUNT_NOT_ALLOWED`: conta fora da allowlist ou inativa.
- `BLING_REAL_SYNC_ORDER_NOT_ALLOWED`: pedido/referencia fora da allowlist.
- `BLING_REAL_WRITE_CONFIRMATION_REQUIRED`: confirmacao ausente ou incorreta.
- `BLING_OAUTH_NOT_READY`: OAuth Bling ainda nao esta autorizado.
- `BLING_HOMOLOGATION_NOT_READY`: pedido nao passou no preflight.

Erros externos do Bling continuam sendo classificados pelos clients/services existentes e devem ser investigados com `SyncLog`, readiness e relatorio.

## Riscos e Limites

Esta etapa nao emite NF-e, nao fatura pedido, nao cancela nota no Bling, nao cria webhooks, nao faz sync em massa, nao implementa logistica, rastreio ou entrega.

Nunca commite token real. Nunca cole token ou segredo no chat. Configure credenciais reais localmente por `.env` ou endpoints admin seguros.
