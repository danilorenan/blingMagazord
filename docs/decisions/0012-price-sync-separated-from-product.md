# ADR 0012: Price Sync Separated From Product

## Status

Accepted

## Context

Preco muda com mais frequencia do que cadastro de produto, categoria, marca, variacoes e imagens. Reenviar o cadastro inteiro para cada alteracao de preco aumenta risco operacional e dificulta auditoria.

## Decision

Implementamos preco como fluxo separado:

- `CanonicalProductPrice` para normalizar preco Bling.
- `MagazordProductPricesClient` para atualizar apenas preco.
- `PriceSyncHistory` para auditoria.
- `PRODUCT_PRICE_SYNC` usando `accountId + sku` ou `accountId + variationSku`.
- `SKIPPED` quando o preco nao mudou e `force=false`.

`force=true` existe para reenvio operacional controlado quando a Magazord precisar receber novamente o mesmo valor.

## Consequences

O middleware pode atualizar preco sem reenviar dados estruturais do produto. Tambem passa a ter historico claro do que foi tentado, enviado ou ignorado.

Estoque fica para etapa separada porque tem regras de disponibilidade, reserva e concorrencia diferentes de preco.

Logistica, rastreio e entrega continuam fora do escopo porque serao operados diretamente na Magazord.
