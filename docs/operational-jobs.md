# Operational Jobs

Esta etapa adiciona filas operacionais para orquestrar fluxos já existentes de pedidos,
notas fiscais e eventos fiscais. Ela não cria polling, webhooks, busca em massa ou
qualquer execução automática real.

## Filas

- `orders-queue`: preparação de pedido Magazord e sync controlado para Bling.
- `invoices-queue`: preparação de nota Bling e sync controlado para Magazord.
- `fiscal-events-queue`: preparação e sync de cancelamento/rejeição/denegação fiscal.
- `operations-maintenance-queue`: retry e reprocessamento manual controlado.

## Jobs

- `prepare-magazord-order`
- `sync-order-to-bling`
- `prepare-bling-invoice`
- `sync-invoice-to-magazord`
- `prepare-fiscal-event`
- `sync-fiscal-event-to-magazord`
- `retry-failed-operational-job`
- `reprocess-order`
- `reprocess-invoice`
- `reprocess-fiscal-event`

## Producers e Processors

Os producers validam payload com Zod, geram `jobId` determinístico com SHA-256,
configuram attempts/backoff e enfileiram apenas referências seguras. Os processors
validam novamente o payload, criam `JobAttempt`, registram `SyncLog`, chamam o serviço
de domínio correspondente e marcam sucesso, retry ou dead.

## JobAttempt

Pedidos usam `entity=ORDER`, notas usam `entity=INVOICE` e eventos fiscais usam
`entity=FISCAL_EVENT`. O payload salvo é mascarado e não deve conter secrets nem XML
grande.

## Retry

Erros externos transitórios, timeout, rate limit e 5xx podem ser retryable conforme
`RetryPolicyService`. Erros de dados, validação, not ready e mapping ausente são
non-retryable e viram `DEAD` para evitar loops.

## Segurança

Payloads com `authorization`, tokens, secrets, API keys ou valores `Bearer` são
rejeitados. XML grande em payload operacional também é rejeitado. Quando XML aparece em
payload aceito, o dado completo é omitido antes de persistir/enfileirar.

## Endpoints Admin

- `GET /admin/jobs/operations/queues`
- `GET /admin/jobs/operations/attempts`
- `GET /admin/jobs/operations/attempts/:id`
- `POST /admin/jobs/operations/attempts/:id/retry`
- `POST /admin/jobs/orders/prepare`
- `POST /admin/jobs/orders/:magazordOrderId/sync-bling`
- `POST /admin/jobs/orders/:magazordOrderId/reprocess`
- `POST /admin/jobs/invoices/prepare`
- `POST /admin/jobs/invoices/:blingInvoiceId/sync-magazord`
- `POST /admin/jobs/invoices/:blingInvoiceId/reprocess`
- `POST /admin/jobs/fiscal-events/prepare`
- `POST /admin/jobs/fiscal-events/:cancellationEventId/sync-magazord`
- `POST /admin/jobs/fiscal-events/:cancellationEventId/reprocess`

## Reconciliation repair actions

Reconciliation pode sugerir repair actions que enfileiram os mesmos jobs operacionais e de catalogo ja existentes. `preview` nunca enfileira. `execute` exige confirmacao por padrao e retorna apenas `queueName`, `jobName` e `jobId`.

## Limitações

Os jobs são manuais e controlados. Polling real, webhooks, sync em massa, emissão de
NF-e, faturamento, cancelamento real no Bling e logística continuam fora do escopo.

## Polling de pedidos

O polling controlado de pedidos Magazord enfileira `prepare-magazord-order` nesta camada, em vez de preparar inline. Sync para Bling so e enfileirado quando `MAGAZORD_ORDER_POLLING_ENQUEUE_SYNC_TO_BLING=true` ou input equivalente permitir.

## Polling de Notas

O polling controlado de notas do Bling não prepara notas inline. Ele enfileira `prepare-bling-invoice` em `invoices-queue` e, se explicitamente configurado, enfileira `sync-invoice-to-magazord` e `prepare-fiscal-event`.

XML grande é removido/sumarizado antes de virar payload de job.
