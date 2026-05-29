# ADR 0013: Stock Sync Separated From Product and Price

## Status

Accepted

## Context

Estoque muda de forma independente do cadastro do produto e do preco. Reenviar produto inteiro ou acoplar estoque ao preco aumentaria risco de duplicidade, concorrencia e chamadas desnecessarias.

## Decision

Implementamos estoque como fluxo separado:

- `CanonicalProductStock` para normalizar estoque Bling.
- `MagazordProductStocksClient` para atualizar apenas estoque.
- `StockSyncHistory` para auditoria.
- `PRODUCT_STOCK_SYNC` usando `accountId + sku` ou `accountId + variationSku`.
- `SKIPPED` quando estoque nao mudou e `force=false`.

`force=true` existe para reenvio operacional controlado.

## Consequences

O middleware pode atualizar estoque disponivel sem reenviar dados estruturais nem preco. A auditoria fica especifica para quantidade, deposito e hash de origem/destino.

Jobs automaticos ficam para etapa separada porque exigem politica de agenda, concorrencia e reprocessamento. Logistica, rastreio e entrega continuam fora do escopo.
