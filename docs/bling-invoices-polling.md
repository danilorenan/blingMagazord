# Polling controlado de notas fiscais Bling

## Objetivo

Esta etapa adiciona polling controlado de notas fiscais do Bling para o middleware. O polling consulta uma janela de tempo limitada, registra auditoria em `PollingRun`, mantém cursor em `PollingCursor` para `BLING + INVOICES` e enfileira jobs operacionais de preparação de notas.

O fluxo não emite NF-e, não fatura pedido, não cancela nota no Bling, não cria webhooks e não executa logística.

## Polling manual, agendado e jobs

- Polling manual: executado por endpoint admin `run-once`, protegido por feature flag e allowlist.
- Polling agendado: estrutura criada por `BlingInvoicePollingSchedulerService`, mas desabilitada por padrão.
- Jobs: o polling apenas enfileira `prepare-bling-invoice`; opcionalmente enfileira `sync-invoice-to-magazord` e `prepare-fiscal-event`.

## Cursor e lookback

O cursor é único por `accountId + BLING + INVOICES`.

Quando `updatedAfter` não é informado, a janela usa:

1. `PollingCursor.lastFetchedUpdatedAt`
2. fallback `now - BLING_INVOICE_POLLING_LOOKBACK_MINUTES`

O lookback pode buscar notas repetidas. Isso é intencional e seguro porque `InvoicePreparationService` é idempotente e os jobs usam IDs determinísticos.

## PollingRun

Cada execução real cria uma `PollingRun` com:

- janela consultada
- cursor antes/depois
- contagem de notas buscadas
- jobs enfileirados
- notas puladas/falhas
- páginas consultadas
- status `SUCCESS`, `PARTIAL` ou `ERROR`

Em erro externo, o cursor não avança.

## Limites

Configurações de limite:

- `BLING_INVOICE_POLLING_MAX_PAGES`
- `BLING_INVOICE_POLLING_PAGE_SIZE`
- `BLING_INVOICE_POLLING_MAX_INVOICES_PER_RUN`

O serviço sempre aplica o menor valor entre input e configuração.

## Segurança

Flags padrão:

```env
BLING_INVOICE_POLLING_ENABLED=false
BLING_INVOICE_POLLING_SCHEDULE_ENABLED=false
BLING_INVOICE_POLLING_REQUIRE_ACCOUNT_ALLOWLIST=true
BLING_INVOICE_POLLING_REJECT_LARGE_XML=true
BLING_INVOICE_POLLING_MAX_XML_BYTES=65536
```

Payloads de jobs não devem conter tokens, secrets ou XML gigante. Quando uma nota tem XML, o polling redige o XML antes de enfileirar.

## Endpoints

```bash
curl http://localhost:3000/admin/polling/bling/invoices/{accountId}/status

curl -X POST http://localhost:3000/admin/polling/bling/invoices/{accountId}/dry-run \
  -H "Content-Type: application/json" \
  -d "{\"updatedAfter\":\"2026-05-18T00:00:00Z\",\"maxPages\":1,\"maxInvoices\":10,\"fetchPreview\":false}"

curl -X POST http://localhost:3000/admin/polling/bling/invoices/{accountId}/run-once \
  -H "Content-Type: application/json" \
  -d "{\"updatedAfter\":\"2026-05-18T00:00:00Z\",\"maxPages\":1,\"maxInvoices\":10,\"enqueueSyncToMagazord\":false,\"enqueueFiscalEvents\":false}"

curl http://localhost:3000/admin/polling/bling/invoices/{accountId}/runs

curl -X POST http://localhost:3000/admin/polling/bling/invoices/{accountId}/cursor/reset \
  -H "Content-Type: application/json" \
  -d "{\"lastFetchedUpdatedAt\":\"2026-05-18T00:00:00Z\",\"reason\":\"manual reset for testing\"}"
```

## Notas canceladas/rejeitadas/denegadas

Se `BLING_INVOICE_POLLING_ENQUEUE_FISCAL_EVENTS=true` ou `enqueueFiscalEvents=true`, notas com status cancelado, rejeitado ou denegado enfileiram preparação de evento fiscal. Isso não cancela nota no Bling.

## Investigação de falhas

1. Consulte `/status` para ver guard, cursor e configuração.
2. Consulte `/runs` para ver últimas execuções.
3. Consulte jobs operacionais em `/admin/jobs/operations/attempts`.
4. Se houver erro externo, confirme que o cursor não avançou.

## Homologação Real Bling

A leitura real de notas para homologação fica em endpoints separados:

- `POST /admin/bling/homologation/:accountId/invoices/:blingInvoiceId/read-real`
- `POST /admin/bling/homologation/:accountId/invoices/list-real-preview`

Eles exigem `BLING_REAL_READ_ENABLED=true`, conta allowlisted e OAuth pronto. XML inteiro é redigido nas respostas padrão. O polling continua controlado por suas próprias flags e não roda em massa por causa da homologação.

## Limitações

- Sem polling separado de eventos fiscais.
- Sem webhooks reais.
- Sem emissão de NF-e.
- Sem faturamento automático.
- Sem cancelamento real no Bling.
- Sem logística, rastreio ou entrega.
