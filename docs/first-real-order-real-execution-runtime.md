# First Real Order Real Execution Runtime

## Objetivo

Este runbook prepara e executa exatamente uma escrita real controlada: criar um unico pedido no Bling a partir do pedido Magazord `0012605146661`.

Nao execute catalogo, nota fiscal, evento fiscal, logistica, polling, scheduler ou sync em massa. Nao altere `.env` automaticamente e nao cole credenciais no chat.

## Estado De Partida

- Conta: `loja-real-oauth`
- `accountId`: `dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66`
- Pedido Magazord operacional: `0012605146661`
- Sessao wizard: `9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3`
- `PilotRun` dry-run: `cddc5388-3d67-4898-815c-4e29122d7cbd`
- `numeroLoja`: `MAGAZORD-0012605146661`
- SKUs allowlisted: `57078117-25-MARI`, `57104002-25-PRET`, `60026155-25-AZUL`

## Parada Obrigatoria

Pare antes de qualquer escrita real se backup recente estiver ausente, `hasBlingOrderId=true`, dry-run nao estiver registrado, mappings dos 3 SKUs nao estiverem prontos, allowlist tiver mais de um pedido, payload real divergir do dry-run, ou qualquer endpoint tentar catalogo, invoice, fiscal, Magazord write ou polling.

## Backup Obrigatorio

```powershell
powershell -ExecutionPolicy Bypass -File scripts/backup-postgres.ps1 -ConfirmBackup
```

Valide:

```bash
curl http://localhost:3000/admin/production-readiness/backups \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Se o backup continuar ausente, pare. Nao execute restore nesta etapa.

## Revalidar Dry-Run

```bash
curl http://localhost:3000/admin/first-real-order-operation/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/operation-report \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Confirme `dryRun.performed=true`, `noRealExecutionHappened=true`, `mappings.allMapped=true` e `hasBlingOrderId=false`.

## Warnings De Documento E Pagamento

Os warnings `CUSTOMER_DOCUMENT_MISSING` e `PAYMENT_NOT_PREPARED_IN_MAPPING` nao sao ignorados em execucao real. Corrija os dados antes da execucao ou aceite explicitamente os warnings para este unico pedido:

```json
{
  "overrideWarnings": true,
  "acceptedWarnings": ["CUSTOMER_DOCUMENT_MISSING", "PAYMENT_NOT_PREPARED_IN_MAPPING"],
  "warningAcceptancePhrase": "I_ACCEPT_CUSTOMER_PAYMENT_WARNINGS_FOR_ONE_ORDER"
}
```

## Flags Temporarias Permitidas

Edite `.env` manualmente e reinicie a aplicacao:

```env
REAL_PILOT_ENABLED=true
FIRST_REAL_ORDER_WIZARD_ENABLED=true
FIRST_REAL_ORDER_WIZARD_BLOCK_REAL_EXECUTION_BY_DEFAULT=false
FIRST_REAL_ORDER_WIZARD_ALLOWED_ACCOUNT_SLUGS=loja-real-oauth
FIRST_REAL_ORDER_WIZARD_ALLOWED_MAGAZORD_ORDER_IDS=0012605146661
FIRST_REAL_ORDER_WIZARD_ALLOWED_SKUS=57078117-25-MARI,57104002-25-PRET,60026155-25-AZUL

REAL_ORDER_PILOT_ENABLED=true
REAL_ORDER_PILOT_ALLOW_MAGAZORD_READ=true
REAL_ORDER_PILOT_ALLOW_BLING_WRITE=true
REAL_ORDER_PILOT_ALLOWED_ACCOUNT_SLUGS=loja-real-oauth
REAL_ORDER_PILOT_ALLOWED_MAGAZORD_ORDER_IDS=0012605146661
REAL_ORDER_PILOT_ALLOWED_SKUS=57078117-25-MARI,57104002-25-PRET,60026155-25-AZUL
REAL_ORDER_PILOT_ALLOWED_CUSTOMER_DOCUMENTS=CPF_OU_CNPJ_DO_PEDIDO

REAL_CONTROLLED_ENABLEMENT_ENABLED=true
REAL_CONTROLLED_BLOCK_ORDER_REAL_SYNC_BY_DEFAULT=false
BLING_REAL_SYNC_ENABLED=true
```

Mantenha desligado:

```env
MAGAZORD_REAL_SYNC_ENABLED=false
MAGAZORD_ORDER_POLLING_ENABLED=false
BLING_INVOICE_POLLING_ENABLED=false
REAL_CONTROLLED_BLOCK_CATALOG_REAL_SYNC_BY_DEFAULT=true
REAL_CONTROLLED_BLOCK_INVOICE_REAL_SYNC_BY_DEFAULT=true
REAL_CONTROLLED_BLOCK_FISCAL_EVENT_REAL_SYNC_BY_DEFAULT=true
```

Reinicie:

```bash
docker compose up -d --build --force-recreate app
```

## Promotion

Use o wizard como caminho preferido:

```bash
curl -X POST http://localhost:3000/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/promotion-preview \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  --data-raw "{}"

curl http://localhost:3000/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/promotion-checklist \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"

curl -X POST http://localhost:3000/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/promote-real-controlled \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  --data-raw "{\"confirmPromotion\":true,\"confirmationPhrase\":\"I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC\"}"
```

Guarde o `promotedPilotRunId` se retornado. A sessao passa a apontar para ele.

## Preview Final De Execucao

```bash
curl -X POST http://localhost:3000/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execution-preview \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  --data-raw "{}"
```

So avance se nao houver blockers e os warnings de documento/pagamento estiverem corrigidos ou aceitos explicitamente.

## Contato Bling Controlado

Se `bling-payload-debug` retornar `BLING_CONTACT_ID_MISSING`, a venda real deve continuar bloqueada. Prepare o contato em uma etapa separada e limitada a um unico documento allowlisted.

Preview sanitizado do contato que sera usado:

```bash
curl http://localhost:3000/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-contact-preview \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Dry-run sem chamada real ao Bling:

```bash
curl -X POST http://localhost:3000/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/dry-run-bling-contact \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  --data-raw "{}"
```

Criacao/upsert real controlado de exatamente um contato:

```bash
curl -X POST http://localhost:3000/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/upsert-one-real-contact \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  --data-raw "{\"confirmRealContact\":true,\"confirmationPhrase\":\"I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_CONTACT\",\"force\":false}"
```

O endpoint primeiro consulta por documento. Se o contato ja existir, retorna `SKIPPED`/`foundBeforeCreate=true` e nao cria duplicado. Se nao existir, cria somente o contato; nao cria venda, catalogo, nota fiscal, evento fiscal, logistica ou qualquer escrita na Magazord.

Verificacao read-only apos a etapa:

```bash
curl http://localhost:3000/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-contact-verification \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"

curl http://localhost:3000/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/bling-payload-debug \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

So continue para a venda quando `bling-payload-debug` resolver `contato.id` e `BLING_CONTACT_ID_MISSING` desaparecer.

## Execucao Real Unitaria

Endpoint preferido:

```bash
curl -X POST http://localhost:3000/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/execute-one-real-order \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  --data-raw "{\"confirmRealOrderPilot\":true,\"confirmationPhrase\":\"I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER\",\"overrideWarnings\":true,\"acceptedWarnings\":[\"CUSTOMER_DOCUMENT_MISSING\",\"PAYMENT_NOT_PREPARED_IN_MAPPING\"],\"warningAcceptancePhrase\":\"I_ACCEPT_CUSTOMER_PAYMENT_WARNINGS_FOR_ONE_ORDER\",\"force\":false}"
```

Esse endpoint deve criar no maximo um pedido real no Bling e bloquear duplicidade se `OrderMapping.blingOrderId` ja existir.

## Pos-Execucao

```bash
curl http://localhost:3000/admin/first-real-order-wizard/sessions/9d2832b6-2e3b-4be6-b734-9ceb3b6d37e3/final-report \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"

curl http://localhost:3000/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/post-execution-report \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"

curl http://localhost:3000/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/final-report \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

O `final-report` do Real Order Pilot e read-only e consolida mapping, step real, verificacao Bling por `numeroLoja`/id, contato, payload final, estado das flags reais e evidencias de anti-duplicidade.

Verifique manualmente no painel Bling: pedido criado uma unica vez, `numeroLoja=MAGAZORD-0012605146661`, 3 itens corretos, valores corretos e cliente/endereco aceitaveis.

Registre verificacao:

```bash
curl -X POST http://localhost:3000/admin/real-order-pilot/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/manual-verify-bling \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  --data-raw "{\"pilotRunId\":\"PILOT_RUN_ID\",\"verified\":true,\"note\":\"Verificado manualmente no painel Bling\"}"
```

## Desligamento

Ao terminar, volte as flags reais para off:

```env
BLING_REAL_SYNC_ENABLED=false
REAL_ORDER_PILOT_ALLOW_BLING_WRITE=false
REAL_ORDER_PILOT_ENABLED=false
REAL_CONTROLLED_ENABLEMENT_ENABLED=false
FIRST_REAL_ORDER_WIZARD_BLOCK_REAL_EXECUTION_BY_DEFAULT=true
REAL_PILOT_ENABLED=false
```

Reinicie o app e valide que os endpoints voltaram ao estado bloqueado.

Relatorio historico da primeira venda: `docs/first-real-order-stage-38-final-report.md`.
