# Reconciliation

Reconciliação é diagnóstico operacional, não sincronização. Ela mostra o que está faltando, qual a provável causa, qual ação segura pode ajudar e se essa ação exige confirmação.

## Uso Antes e Depois do Piloto

O piloto real deve consultar reconciliation antes de qualquer escrita real e novamente no final. Findings criticos indicam que o piloto deve pausar ou abortar. Repair actions continuam separadas: elas apenas enfileiram jobs existentes quando confirmadas, e nao chamam Bling/Magazord reais diretamente.

O assistant usa reconciliation como criterio de setup e prontidao, mas nao executa repair action automaticamente.

## Findings

Findings são calculados dinamicamente a partir de mappings, históricos, `JobAttempt`, `PollingCursor` e `PollingRun`. Cada finding tem id determinístico, severidade, entidade, blockers, warnings, metadata segura e suggested actions.

Severidades:

- `CRITICAL`: operação local insegura ou indisponível.
- `ERROR`: entidade bloqueada ou falhada.
- `WARNING`: pendência operacional ou estado atrasado.
- `INFO`: sinal de baixa severidade.

## Escopos

- Catálogo: produtos, variações, imagens, preço e estoque incompletos ou com erro.
- Pedidos: pedido pronto sem `blingOrderId`, item sem mapping, erro de sync e job morto.
- Notas: nota autorizada sem `magazordInvoiceId`, XML ausente, chave inválida, fiscal status sem evento e job morto.
- Eventos fiscais: evento preparado não enviado, tipo `UNKNOWN`, accessKey ausente e job morto.
- Jobs: `DEAD`, `ERROR` preso e `RUNNING` antigo.
- Polling: cursor stale, cursor em erro e runs `ERROR`/`PARTIAL`.

## Repair actions

Por padrão, nenhuma ação é executada. `preview` nunca enfileira. `execute` exige:

```json
{
  "confirmRepairAction": true,
  "confirmationPhrase": "I_UNDERSTAND_THIS_ENQUEUES_REPAIR_JOBS"
}
```

Ações executáveis apenas enfileiram jobs existentes ou fazem retry de `JobAttempt`:

- `ENQUEUE_CATALOG_PRODUCT_SYNC`
- `ENQUEUE_VARIATION_SYNC`
- `ENQUEUE_IMAGE_SYNC`
- `ENQUEUE_PRICE_SYNC`
- `ENQUEUE_STOCK_SYNC`
- `ENQUEUE_ORDER_SYNC_TO_BLING`
- `ENQUEUE_INVOICE_SYNC_TO_MAGAZORD`
- `ENQUEUE_FISCAL_EVENT_SYNC_TO_MAGAZORD`
- `RETRY_JOB_ATTEMPT`

`RESET_POLLING_CURSOR`, `MANUAL_MAPPING_REQUIRED`, `CHECK_CONFIGURATION` e `NO_SAFE_AUTOMATIC_ACTION` são diagnóstico/preview/manual nesta etapa.

## Endpoints

```bash
curl http://localhost:3000/admin/reconciliation/report \
  -H "x-admin-api-key: SUA_CHAVE"

curl http://localhost:3000/admin/reconciliation/accounts/{accountId}/report \
  -H "x-admin-api-key: SUA_CHAVE"

curl http://localhost:3000/admin/reconciliation/accounts/{accountId}/orders \
  -H "x-admin-api-key: SUA_CHAVE"

curl -X POST http://localhost:3000/admin/reconciliation/findings/{findingId}/actions/ENQUEUE_ORDER_SYNC_TO_BLING/preview \
  -H "x-admin-api-key: SUA_CHAVE" \
  -H "Content-Type: application/json" \
  -d "{}"

curl -X POST http://localhost:3000/admin/reconciliation/findings/{findingId}/actions/ENQUEUE_ORDER_SYNC_TO_BLING/execute \
  -H "x-admin-api-key: SUA_CHAVE" \
  -H "Content-Type: application/json" \
  -d "{\"confirmRepairAction\":true,\"confirmationPhrase\":\"I_UNDERSTAND_THIS_ENQUEUES_REPAIR_JOBS\"}"
```

## Segurança

Reconciliation não chama Bling ou Magazord reais, não faz sync em massa e não retorna tokens, secrets, `Authorization`, API key/hash, encrypted fields, XML inteiro ou payload bruto gigante.

## Uso com observability

Use observability para ver sintomas globais. Use reconciliation para transformar esses sintomas em findings por entidade e decidir se um job específico deve ser enfileirado.

## Relacao Com Production Readiness

Reconciliation deve ser revisado antes de homologacao real para reduzir inconsistencias. Production
readiness roda depois para confirmar backup, AdminAuth, encryption key, banco, Redis, filas e
checklists antes de qualquer credencial real.

## Real Controlled

Na etapa `REAL_CONTROLLED`, findings criticos por conta devem ser resolvidos antes de executar um step real.

## Real Order Pilot

O primeiro pedido real deve iniciar com reconciliation sem criticos impeditivos para a conta. Findings de SKU sem mapping ou pedido pronto mas nao sincronizado devem ser tratados antes do `execute-real-bling`.

## First Real Order Wizard

Antes e depois do primeiro pedido real unitario, rode reconciliation por conta para confirmar que nao ha criticos impeditivos. O wizard nao corrige divergencias automaticamente; ele apenas orienta a proxima acao segura.
