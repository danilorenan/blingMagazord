# Product Stock Sync

Esta etapa implementa sincronizacao separada de estoque do Bling para a Magazord.

Estoque nao faz parte do cadastro estrutural do produto nem do fluxo de preco. Ele pode ser preparado, auditado e enviado sem reenviar descricao, imagens, categoria, marca, variacoes ou preco.

## CanonicalProductStock

`CanonicalProductStock` representa o estoque lido do Bling:

- `sku` identifica produto simples ou variacao.
- `quantity` e obrigatorio e nao pode ser negativo.
- `reservedQuantity` e `availableQuantity` sao opcionais e nao podem ser negativos.
- `warehouseId` e `warehouseName` representam deposito quando o payload trouxer essa informacao.
- `rawPayload` e mantido apenas para auditoria/reprocessamento interno.

O middleware aceita estoque decimal (`10`, `10.5`, `10,5`) para preservar informacao de origem. Se a Magazord exigir inteiro em uma loja real, a adaptacao deve ficar centralizada no mapper/payload da Magazord.

## StockSyncHistory

`StockSyncHistory` registra syncs manuais:

- SKU sincronizado.
- estoque anterior conhecido e novo estoque.
- estoque reservado/disponivel quando informado.
- deposito.
- `sourceHash` e `targetHash`.
- acao (`UPDATED` ou `SKIPPED`).
- status e erro seguro.

Dry-run nao cria historico. Sync manual cria historico em sucesso e em `SKIPPED`.

## Preparation

`POST /admin/products/:accountId/mappings/:sku/stock/prepare`

Recebe payload Bling ou usa dados ja preparados. A preparacao:

- valida SKU;
- extrai `estoque`, `saldo`, `quantidade` ou `estoqueAtual`;
- extrai `quantidadeDisponivel`, se existir;
- extrai deposito quando existir;
- calcula `sourceHash`;
- retorna readiness inicial.

Estoque ausente ou negativo vira erro de dados seguro.

## Dry Run

`POST /admin/products/:accountId/mappings/:sku/stock/dry-run-magazord`

O dry-run:

- le `ProductMapping` ou `ProductVariationMapping`;
- reconstroi estoque a partir de `rawBlingPayload`;
- valida `magazordProductId` ou `magazordVariationId`;
- monta `MagazordStockPayload`;
- compara com o ultimo historico;
- retorna `payloadPreview`;
- nao chama Magazord;
- nao cria `StockSyncHistory`.

## Sync Manual

`POST /admin/products/:accountId/mappings/:sku/stock/sync-magazord`

O sync:

- usa idempotencia `PRODUCT_STOCK_SYNC`;
- valida readiness;
- monta payload de estoque;
- retorna `SKIPPED` quando o estoque nao mudou e `force=false`;
- chama `MagazordProductStocksClient` quando precisa atualizar;
- cria `StockSyncHistory`;
- registra `SyncLog`.

`force=true` força update manual mesmo quando o estoque parece inalterado.

## Produto Simples

Estoque de produto simples exige:

- `ProductMapping` existente;
- `ProductMapping.magazordProductId`;
- estoque valido.

Sem `magazordProductId`, o sync retorna erro seguro e nao chama Magazord.

## Variacao

Estoque de variacao exige:

- `ProductVariationMapping` existente;
- `ProductVariationMapping.magazordVariationId`;
- `ProductMapping.magazordProductId`;
- estoque valido proprio da variacao.

Por padrao, variacao nao herda estoque do produto pai.

## MagazordProductStocksClient

O client usa `MagazordHttpClientFactory` e paths configuraveis:

- `MAGAZORD_PRODUCT_STOCK_PATH`
- `MAGAZORD_PRODUCT_VARIATION_STOCK_PATH`

Ele nao retorna token/secret. Erros 429/5xx sao retryable; erros de payload ou estoque invalido sao tratados como dados/validacao.

## Endpoints

Produto simples:

- `POST /admin/products/:accountId/mappings/:sku/stock/prepare`
- `POST /admin/products/:accountId/mappings/:sku/stock/dry-run-magazord`
- `POST /admin/products/:accountId/mappings/:sku/stock/sync-magazord`
- `GET /admin/products/:accountId/mappings/:sku/stock/readiness`
- `GET /admin/products/:accountId/mappings/:sku/stock/history`

Variacao:

- `POST /admin/products/:accountId/variations/:variationSku/stock/dry-run-magazord`
- `POST /admin/products/:accountId/variations/:variationSku/stock/sync-magazord`
- `GET /admin/products/:accountId/variations/:variationSku/stock/readiness`
- `GET /admin/products/:accountId/variations/:variationSku/stock/history`

## Examples

```bash
curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-ESTOQUE-1/stock/prepare \
  -H "Content-Type: application/json" \
  -d "{\"product\":{\"id\":\"bling-prod-stock-1\",\"codigo\":\"SKU-ESTOQUE-1\",\"estoque\":25}}"
```

```bash
curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-ESTOQUE-1/stock/dry-run-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"
```

```bash
curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-ESTOQUE-1/stock/sync-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"
```

## Limitations

Esta etapa nao implementa jobs automaticos, sync em massa, pedidos, notas, polling, logistica, rastreio ou entrega.
