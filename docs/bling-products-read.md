# Bling Products Read

Esta etapa implementa somente leitura e preparacao local de produtos do Bling. Nenhum produto e criado, atualizado ou sincronizado na Magazord.

## Objetivo

- Ler produtos do Bling por meio de `BlingProductsReadClient`.
- Usar OAuth internamente via `BlingTokenService.getValidAccessToken`.
- Normalizar payloads Bling para `CanonicalProduct`.
- Preparar `ProductMapping` local de forma idempotente.
- Calcular `sourceHash` para detectar mudancas futuras.
- Validar readiness de produto antes de qualquer sync real.

## Client Bling

`BlingProductsReadClient` usa `ExternalHttpClient` com provider `BLING` e aplica `Authorization: Bearer <token>` apenas internamente. O token nao e retornado por controller, nao aparece nos DTOs e e protegido pela redaction.

Paths configuraveis:

- `BLING_PRODUCTS_PATH=/produtos`
- `BLING_PRODUCT_BY_ID_PATH=/produtos/{id}`
- `BLING_CATEGORIES_PATH=/categorias/produtos`
- `BLING_CATEGORY_BY_ID_PATH=/categorias/produtos/{id}`

Os testes usam transport fake/mockado. Nenhum teste chama o Bling real.

## Mapeamento Canonico

`BlingProductToCanonicalMapper` transforma campos defensivos do Bling para `CanonicalProduct`:

- `codigo` vira `sku`.
- `nome` vira `name`.
- `descricao` e `descricaoCurta` sao preservados.
- `preco` e `precoCusto` sao normalizados.
- `marca` e `categoria` sao extraidas quando presentes.
- `gtin`, `ncm`, `cest`, peso e dimensoes sao normalizados.
- Payload bruto fica em `rawPayload` para auditoria e reprocessamento.

Produto sem SKU e erro fatal de dados: `Product SKU is required`. Produto sem nome ou com preco/peso/dimensao negativa tambem falha de forma controlada.

## SKU e Idempotencia

`ProductMapping` e idempotente por `accountId + sku`.

- Mesmo SKU e mesmo `blingProductId`: atualiza o mapping existente.
- Mesmo SKU sem `blingProductId`: reaproveita o mapping.
- Mesmo SKU com outro `blingProductId`: conflito controlado.
- Reenvio do mesmo payload nao duplica registro.

## Readiness

`ProductPreparationService` nao chama Magazord. Ele converte Bling para `CanonicalProduct`, resolve categoria/marca via `CatalogResolverService`, faz upsert do `ProductMapping`, registra `SyncLog` e retorna readiness.

Se categoria ou marca nao estiverem mapeadas, o produto fica `readyForMagazordSync=false`, com warnings como `CATEGORY_MAPPING_MISSING` e `BRAND_MAPPING_MISSING`.

## Endpoints Admin

- `GET /admin/bling/catalog/:accountId/products/:blingProductId`
- `GET /admin/bling/catalog/:accountId/products/:blingProductId?format=canonical`
- `POST /admin/bling/catalog/:accountId/products/prepare`
- `GET /admin/products/:accountId/mappings`
- `GET /admin/products/:accountId/mappings/:sku/readiness`

Exemplo:

```bash
curl -X POST http://localhost:3000/admin/bling/catalog/{accountId}/products/prepare \
  -H "Content-Type: application/json" \
  -d "{\"product\":{\"id\":\"bling-prod-1\",\"codigo\":\"SKU-001\",\"nome\":\"Produto Teste\",\"preco\":99.9,\"descricao\":\"Descricao teste\",\"marca\":\"Minha Marca\",\"categoria\":{\"id\":\"bling-cat-1\",\"descricao\":\"Vestidos\"}}}"
```

## Ainda Nao Implementado

- Criacao/atualizacao de produto na Magazord.
- Sync real Bling -> Magazord.
- Variacoes completas.
- Imagens.
- Jobs separados de preco/estoque.
- Pedidos, notas, polling, logistica, rastreio ou entrega.

## Proxima Camada

A camada seguinte usa o `ProductMapping` preparado para montar um dry-run e sincronizar produto simples na Magazord. Essa escrita continua controlada por endpoint admin/manual, idempotencia por SKU, categoria obrigatoria e sem variacoes, imagens ou jobs separados de preco/estoque.
