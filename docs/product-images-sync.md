# Product Images Sync

## Objetivo

Esta etapa adiciona suporte controlado a imagens de produto do Bling para a Magazord. O middleware extrai URLs do payload Bling, normaliza metadados, cria `ProductImageMapping` local idempotente, monta payload de imagem para a Magazord, executa dry-run e permite sync manual/admin com transporte mockavel nos testes.

Nao ha download de binario, upload real de arquivo, job automatico, preco separado ou estoque separado nesta etapa.

## ProductImageMapping

`ProductImageMapping` liga uma imagem do Bling a um produto local preparado:

- `accountId`
- `productMappingId`
- `variationMappingId`, opcional para imagens de variacao
- `blingImageId`
- `magazordImageId`
- `sourceUrl`
- `normalizedSourceUrl`
- `sourceHash`
- `targetHash`
- `position`
- `isPrimary`
- `altText`
- `mimeType`
- `fileExtension`
- `syncStatus`
- `rawBlingPayload`
- `rawMagazordPayload`

A chave idempotente principal e `accountId + productMappingId + normalizedSourceUrl`. Assim, reenviar o mesmo payload do Bling nao duplica a imagem no mesmo produto.

## Preparacao

`ProductImagePreparationService` recebe um payload Bling e:

1. Busca o `ProductMapping` pelo SKU pai.
2. Extrai imagens de campos como `imagens`, `imagem`, `midias`, `fotos` e `anexos`.
3. Normaliza URLs absolutas HTTP/HTTPS.
4. Infere extensao e mime type quando possivel.
5. Deduplica por URL normalizada.
6. Garante no maximo uma imagem principal.
7. Grava `ProductImageMapping`.
8. Registra `SyncLog`.

Imagem sem URL ou URL invalida vira erro de dados seguro. URLs com usuario/senha, `javascript:`, `data:`, `file:` e `ftp:` sao rejeitadas.

## Dry-Run

O dry-run monta `MagazordProductImagePayload` sem chamar a Magazord. Ele valida:

- `ProductMapping.magazordProductId`
- URL valida
- `ProductVariationMapping.magazordVariationId`, quando a imagem pertence a uma variacao

O `payloadPreview` nao contem tokens ou secrets.

## Sync Manual

`ProductImageSyncService` sincroniza manualmente uma imagem ou todas as imagens de um produto:

1. Usa idempotencia `PRODUCT_IMAGE_SYNC`.
2. Valida parent `magazordProductId`.
3. Monta payload Magazord.
4. Pula quando `targetHash` nao mudou e `magazordImageId` ja existe, exceto com `force=true`.
5. Chama `MagazordProductImagesClient.upsertImage`.
6. Atualiza `ProductImageMapping.magazordImageId`, `targetHash`, `syncStatus` e `lastSyncedAt`.

Erros 429/5xx externos sao retryable. Erros de URL, parent nao sincronizado e validacao de payload sao non-retryable.

## Endpoints Admin

- `POST /admin/bling/catalog/:accountId/products/:parentSku/images/prepare`
- `GET /admin/products/:accountId/mappings/:parentSku/images`
- `GET /admin/products/:accountId/images/:imageMappingId/readiness`
- `POST /admin/products/:accountId/mappings/:parentSku/images/dry-run-magazord`
- `POST /admin/products/:accountId/images/:imageMappingId/dry-run-magazord`
- `POST /admin/products/:accountId/mappings/:parentSku/images/sync-magazord`
- `POST /admin/products/:accountId/images/:imageMappingId/sync-magazord`

## Exemplos

```bash
curl -X POST http://localhost:3000/admin/bling/catalog/{accountId}/products/SKU-PAI/images/prepare \
  -H "Content-Type: application/json" \
  -d "{\"product\":{\"id\":\"bling-prod-parent-1\",\"codigo\":\"SKU-PAI\",\"nome\":\"Camiseta Teste\",\"imagens\":[{\"id\":\"img-1\",\"url\":\"https://cdn.example.com/produto-1.jpg\",\"principal\":true,\"ordem\":0}]}}"

curl http://localhost:3000/admin/products/{accountId}/mappings/SKU-PAI/images

curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-PAI/images/dry-run-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"
```

## Limitacoes

- Nao baixa imagem real.
- Nao faz upload binario.
- Nao remove imagens antigas automaticamente.
- Nao implementa preco/estoque separados.
- Nao implementa pedido, nota, polling ou modulo logistico.
