# Product Price Sync

Esta etapa implementa a sincronizacao separada de preco do Bling para a Magazord.

Preco nao faz parte do cadastro estrutural do produto nesta fase. Produto simples, variacoes e imagens continuam tendo seus fluxos proprios; preco pode ser preparado, auditado e reenviado sem alterar descricao, categoria, marca, atributos ou imagens.

## CanonicalProductPrice

`CanonicalProductPrice` representa preco lido do Bling:

- `sku` identifica o produto simples ou a variacao.
- `price` e obrigatorio e nao pode ser negativo.
- `promotionalPrice` e `costPrice` sao opcionais e nao podem ser negativos quando informados.
- `currency` usa `BRL` por padrao.
- `rawPayload` fica restrito ao uso interno e nao e enviado para a Magazord.

Strings como `99.90`, `99,90` e `R$ 99,90` sao normalizadas para numero com duas casas. `promotionalPrice > price` gera warning controlado para diagnostico.

## PriceSyncHistory

`PriceSyncHistory` registra syncs manuais de preco:

- SKU sincronizado.
- preco anterior conhecido e preco novo.
- preco promocional e custo quando disponiveis.
- `sourceHash` e `targetHash`.
- acao (`UPDATED` ou `SKIPPED`).
- status e erro seguro, quando houver.

Dry-run nao cria historico. Sync real/manual cria historico em sucesso e tambem em `SKIPPED`, com payload mascarado e sem tokens.

## Preparation

`POST /admin/products/:accountId/mappings/:sku/price/prepare`

Recebe payload Bling ou usa dados ja preparados. A preparacao:

- valida SKU;
- extrai `preco`, `valorVenda` ou `valor`;
- extrai `precoPromocional` ou `valorPromocional`;
- extrai `precoCusto`;
- calcula `sourceHash`;
- retorna readiness inicial.

Preco ausente ou negativo vira erro de dados seguro.

## Dry Run

`POST /admin/products/:accountId/mappings/:sku/price/dry-run-magazord`

O dry-run:

- le o `ProductMapping` ou `ProductVariationMapping`;
- reconstroi o preco a partir do `rawBlingPayload`;
- valida `magazordProductId` ou `magazordVariationId`;
- monta `MagazordPricePayload`;
- compara com o ultimo historico;
- retorna `payloadPreview`;
- nao chama Magazord;
- nao cria `PriceSyncHistory`.

## Sync Manual

`POST /admin/products/:accountId/mappings/:sku/price/sync-magazord`

O sync:

- usa idempotencia `PRODUCT_PRICE_SYNC`;
- valida readiness;
- monta payload de preco;
- retorna `SKIPPED` quando o hash/preco nao mudou e `force=false`;
- chama `MagazordProductPricesClient` quando precisa atualizar;
- cria `PriceSyncHistory`;
- registra `SyncLog`.

`force=true` força update mesmo quando o preco parece inalterado.

## Produto Simples

Preco de produto simples exige:

- `ProductMapping` existente;
- `ProductMapping.magazordProductId`;
- preco valido.

Sem `magazordProductId`, o sync retorna erro seguro e nao chama Magazord.

## Variacao

Preco de variacao exige:

- `ProductVariationMapping` existente;
- `ProductVariationMapping.magazordVariationId`;
- `ProductMapping.magazordProductId`;
- preco valido.

Sem `magazordVariationId`, o sync e bloqueado.

## MagazordProductPricesClient

O client usa `MagazordHttpClientFactory` e paths configuraveis:

- `MAGAZORD_PRODUCT_PRICE_PATH`
- `MAGAZORD_PRODUCT_VARIATION_PRICE_PATH`

Ele nao retorna token/secret. Erros 429/5xx sao retryable; erros de payload ou preco invalido sao tratados como dados/validacao.

## Endpoints

Produto simples:

- `POST /admin/products/:accountId/mappings/:sku/price/prepare`
- `POST /admin/products/:accountId/mappings/:sku/price/dry-run-magazord`
- `POST /admin/products/:accountId/mappings/:sku/price/sync-magazord`
- `GET /admin/products/:accountId/mappings/:sku/price/readiness`
- `GET /admin/products/:accountId/mappings/:sku/price/history`

Variacao:

- `POST /admin/products/:accountId/variations/:variationSku/price/dry-run-magazord`
- `POST /admin/products/:accountId/variations/:variationSku/price/sync-magazord`
- `GET /admin/products/:accountId/variations/:variationSku/price/readiness`
- `GET /admin/products/:accountId/variations/:variationSku/price/history`

## Examples

```bash
curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-PRECO-1/price/prepare \
  -H "Content-Type: application/json" \
  -d "{\"product\":{\"id\":\"bling-prod-price-1\",\"codigo\":\"SKU-PRECO-1\",\"preco\":99.9,\"precoPromocional\":89.9,\"precoCusto\":50}}"
```

```bash
curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-PRECO-1/price/dry-run-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"
```

```bash
curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-PRECO-1/price/sync-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"
```

## Limitations

Estoque agora possui fluxo separado proprio. Esta etapa de preco continua nao implementando jobs automaticos, sync em massa, pedidos, notas, polling, logistica, rastreio ou entrega.
