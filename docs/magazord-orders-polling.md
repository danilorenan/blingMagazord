# Polling controlado de pedidos Magazord

Esta etapa adiciona polling manual e agendado, seguro por padrao, para consultar pedidos atualizados na Magazord e enfileirar jobs de preparacao local. O polling nao cria pedido no Bling diretamente; ele usa `OrderJobProducer` para publicar `prepare-magazord-order` e, se a flag permitir, tambem `sync-order-to-bling`.

## Componentes

- `PollingCursor`: cursor persistente por `accountId + source + resource`.
- `PollingRun`: auditoria de cada execucao, com janela, modo, contadores e erro seguro.
- `MagazordOrderPollingGuardService`: bloqueia execucoes quando a feature flag ou allowlist nao permite.
- `PollingCursorService`: cria, atualiza, reseta e expõe status do cursor.
- `PollingRunService`: registra `RUNNING`, `SUCCESS`, `PARTIAL` e `ERROR`.
- `MagazordOrderPollingService`: calcula janela, pagina, deduplica pedidos e enfileira jobs.
- `MagazordOrderPollingSchedulerService`: estrutura agendada, desligada por padrao.

## Flags

- `MAGAZORD_ORDER_POLLING_ENABLED=false`
- `MAGAZORD_ORDER_POLLING_SCHEDULE_ENABLED=false`
- `MAGAZORD_ORDER_POLLING_CRON=*/10 * * * *`
- `MAGAZORD_ORDER_POLLING_LOOKBACK_MINUTES=30`
- `MAGAZORD_ORDER_POLLING_MAX_PAGES=3`
- `MAGAZORD_ORDER_POLLING_PAGE_SIZE=50`
- `MAGAZORD_ORDER_POLLING_MAX_ORDERS_PER_RUN=100`
- `MAGAZORD_ORDER_POLLING_ENQUEUE_SYNC_TO_BLING=false`
- `MAGAZORD_ORDER_POLLING_ALLOWED_ACCOUNT_SLUGS=`
- `MAGAZORD_ORDER_POLLING_REQUIRE_ACCOUNT_ALLOWLIST=true`

## Cursor e lookback

Quando `updatedAfter` nao e informado, o polling usa `PollingCursor.lastFetchedUpdatedAt`. Se o cursor ainda nao existe, usa `now - MAGAZORD_ORDER_POLLING_LOOKBACK_MINUTES`. Esse lookback pode buscar pedidos repetidos; isso e seguro porque `OrderPreparationService` e idempotente e o jobId operacional reduz duplicidade.

O cursor so avanca quando a execucao termina de forma segura. Em erro externo, a run fica `ERROR` e o cursor nao avanca.

## Limites

Toda execucao respeita `maxPages`, `pageSize` e `maxOrders`. Mesmo que a API retorne mais itens, o servico para no limite configurado. Dentro da mesma run, pedidos repetidos por id sao deduplicados.

## Endpoints

```bash
curl http://localhost:3000/admin/polling/magazord/orders/{accountId}/status

curl -X POST http://localhost:3000/admin/polling/magazord/orders/{accountId}/dry-run \
  -H "Content-Type: application/json" \
  -d "{\"updatedAfter\":\"2026-05-18T00:00:00Z\",\"maxPages\":1,\"maxOrders\":10,\"fetchPreview\":false}"

curl -X POST http://localhost:3000/admin/polling/magazord/orders/{accountId}/run-once \
  -H "Content-Type: application/json" \
  -d "{\"updatedAfter\":\"2026-05-18T00:00:00Z\",\"maxPages\":1,\"maxOrders\":10,\"enqueueSyncToBling\":false}"

curl http://localhost:3000/admin/polling/magazord/orders/{accountId}/runs

curl -X POST http://localhost:3000/admin/polling/magazord/orders/{accountId}/cursor/reset \
  -H "Content-Type: application/json" \
  -d "{\"lastFetchedUpdatedAt\":\"2026-05-18T00:00:00Z\",\"reason\":\"manual reset for testing\"}"
```

## Operacao

1. Verifique `/status`.
2. Rode `/dry-run` com `fetchPreview=false` para validar janela e limites sem chamada externa.
3. Habilite `MAGAZORD_ORDER_POLLING_ENABLED=true`.
4. Inclua o slug da conta em `MAGAZORD_ORDER_POLLING_ALLOWED_ACCOUNT_SLUGS`.
5. Rode `/run-once` com limites pequenos.
6. Confira `/runs` e `/admin/jobs/operations/queues`.

## Limitacoes

Nao ha polling de notas, eventos fiscais, webhooks reais, emissao fiscal, faturamento, logistica, rastreio ou entrega. O scheduler existe, mas fica desligado por padrao e so executa contas ativas allowlisted.
