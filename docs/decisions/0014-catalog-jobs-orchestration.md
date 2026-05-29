# 0014 - Catalog Jobs Orchestration

## Status

Accepted

## Context

Produto simples, variacoes, imagens, preco e estoque ja tinham fluxos manuais idempotentes. O proximo passo seguro e orquestrar esses fluxos em filas controladas antes de introduzir polling ou sync em massa.

## Decision

Usaremos BullMQ/Redis com filas separadas por area de catalogo: produto, variacao, imagem, preco, estoque e manutencao. Os jobs carregam somente identificadores ou payloads admin controlados, sem secrets.

Cada processor registra `JobAttempt`, `SyncLog`, respeita `RetryPolicyService` e chama os services de dominio existentes. `jobId` deterministico reduz duplicidade de enfileiramento em jobs por SKU, variationSku ou imageMappingId.

## Consequences

Falhas de dados nao entram em retry infinito e podem ser reprocessadas manualmente depois de correcao. Falhas transientes seguem attempts/backoff. A camada de jobs nao altera as regras de idempotencia dos services de dominio.

## Non Goals

Nao faremos sync em massa real, polling automatico, webhooks reais, pedidos, notas, logistica, rastreio ou entrega nesta etapa.
