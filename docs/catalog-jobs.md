# Catalog Jobs

## Objetivo

A Etapa 14 adiciona orquestracao por BullMQ/Redis para os fluxos de catalogo ja existentes. Os jobs apenas enfileiram e processam entradas controladas: SKUs, IDs de mappings ou payloads enviados manualmente pelos endpoints admin.

Esta etapa nao busca todos os produtos reais no Bling, nao cria scheduler automatico e nao implementa pedidos, notas, logistica, rastreio ou entrega.

## Filas

- `catalog-product-queue`: preparo de produto Bling e sync de produto simples.
- `catalog-variation-queue`: preparo e sync de variacoes.
- `catalog-image-queue`: preparo e sync de imagens.
- `catalog-price-queue`: sync separado de preco.
- `catalog-stock-queue`: sync separado de estoque.
- `catalog-maintenance-queue`: reprocessamento manual e tarefas futuras de manutencao.

## Jobs

- `prepare-bling-product`
- `sync-simple-product`
- `prepare-product-variations`
- `sync-product-variations`
- `sync-single-variation`
- `prepare-product-images`
- `sync-product-images`
- `sync-single-image`
- `sync-product-price`
- `sync-variation-price`
- `sync-product-stock`
- `sync-variation-stock`
- `retry-failed-job`

## Producers E Processors

Os producers validam payload com Zod, rejeitam campos sensiveis e usam `jobId` deterministico quando aplicavel. Os processors validam novamente, registram `JobAttempt`, geram `SyncLog` e chamam os services de dominio idempotentes.

Os processors ficam desabilitados em `NODE_ENV=test` e quando `CATALOG_JOBS_ENABLED=false`.

## JobAttempt

`JobAttempt` guarda fila, job, entidade, status, tentativa, maximo de tentativas, proximo retry, erro seguro e payload mascarado. O payload nunca deve conter tokens, secrets ou headers de autorizacao.

## Retry

Erros de rede, timeout, rate limit e 5xx sao retryable. Erros de dados, validacao, mapeamento ausente e not ready viram `DEAD` sem retry infinito. O retry usa `RetryPolicyService` e BullMQ attempts/backoff.

## Reprocessamento Manual

`POST /admin/jobs/catalog/attempts/:id/retry` re-enfileira tentativas `ERROR` ou `DEAD` usando o payload seguro salvo no `JobAttempt`.

## Endpoints Admin

- `GET /admin/jobs/catalog/queues`
- `GET /admin/jobs/catalog/attempts`
- `GET /admin/jobs/catalog/attempts/:id`
- `POST /admin/jobs/catalog/attempts/:id/retry`
- `POST /admin/jobs/catalog/products/prepare`
- `POST /admin/jobs/catalog/products/:sku/sync-simple`
- `POST /admin/jobs/catalog/products/:parentSku/variations/prepare`
- `POST /admin/jobs/catalog/products/:parentSku/variations/sync`
- `POST /admin/jobs/catalog/variations/:variationSku/sync`
- `POST /admin/jobs/catalog/products/:parentSku/images/prepare`
- `POST /admin/jobs/catalog/products/:parentSku/images/sync`
- `POST /admin/jobs/catalog/images/:imageMappingId/sync`
- `POST /admin/jobs/catalog/products/:sku/price/sync`
- `POST /admin/jobs/catalog/variations/:variationSku/price/sync`
- `POST /admin/jobs/catalog/products/:sku/stock/sync`
- `POST /admin/jobs/catalog/variations/:variationSku/stock/sync`

## Exemplos

```bash
curl http://localhost:3000/admin/jobs/catalog/queues

curl -X POST http://localhost:3000/admin/jobs/catalog/products/SKU-001/sync-simple \
  -H "Content-Type: application/json" \
  -d "{\"accountId\":\"account-1\",\"force\":false}"

curl -X POST http://localhost:3000/admin/jobs/catalog/products/SKU-001/price/sync \
  -H "Content-Type: application/json" \
  -d "{\"accountId\":\"account-1\",\"force\":false}"

curl -X POST http://localhost:3000/admin/jobs/catalog/products/SKU-001/stock/sync \
  -H "Content-Type: application/json" \
  -d "{\"accountId\":\"account-1\",\"force\":false}"
```

## Seguranca

Payloads com `access_token`, `refresh_token`, `client_secret`, `authorization`, `Bearer`, `magazordApiToken`, `magazordApiSecret`, `X-API-Key`, `X-API-Secret` ou campos equivalentes sao rejeitados antes do enqueue.

## Limitacoes

Nao ha polling real, sync automatico em massa, pedidos, notas fiscais, logistica, rastreio ou entrega nesta etapa.
