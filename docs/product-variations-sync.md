# Product Variations Sync

Preco de variacao agora pode ser sincronizado em fluxo separado depois que `ProductVariationMapping.magazordVariationId` existir. Este documento continua cobrindo somente preparacao e sync estrutural de variacoes.

This stage adds variation support after simple product sync.

It does not implement images, image upload, separated price sync, separated stock sync, automatic jobs, mass sync, orders, invoices, polling, logistics, tracking, or delivery.

## Simple Product vs Variations

A simple product creates the parent product in Magazord and stores `ProductMapping.magazordProductId`.

Variations depend on that parent id. A variation cannot be synced while the parent `ProductMapping` has no `magazordProductId`.

## ProductVariationMapping

`ProductVariationMapping` is the local state for child SKUs:

- `accountId + variationSku` is unique.
- `blingVariationId` stores the Bling variation id when present.
- `magazordVariationId` is filled after successful Magazord sync.
- `attributes` stores normalized variation attributes.
- `sourceHash` tracks Bling variation source data.
- `targetHash` tracks the payload sent to Magazord.

## Preparation Flow

`POST /admin/bling/catalog/:accountId/products/:parentSku/variations/prepare`

The preparation flow:

- loads the parent `ProductMapping`;
- extracts variations from flexible Bling payload fields such as `variacoes`, `estrutura`, `grade`, or `variacao`;
- validates child SKU;
- normalizes attributes such as color, size, or voltage;
- upserts `ProductVariationMapping`;
- resolves `AttributeMapping` when available;
- records `SyncLog`;
- does not call Magazord.

## Dry Run

Dry-run endpoints build payload previews without writing to Magazord:

- `POST /admin/products/:accountId/mappings/:parentSku/variations/dry-run-magazord`
- `POST /admin/products/:accountId/variations/:variationSku/dry-run-magazord`

The payload includes parent product id, variation SKU, name, attributes/options, and optional commercial fields when present.

## Manual Sync

Manual sync endpoints:

- `POST /admin/products/:accountId/mappings/:parentSku/variations/sync-magazord`
- `POST /admin/products/:accountId/variations/:variationSku/sync-magazord`

The sync:

- acquires idempotency scope `PRODUCT_VARIATION_SYNC`;
- requires parent `magazordProductId`;
- creates or updates the variation using `MagazordProductVariationsClient`;
- stores `magazordVariationId`;
- marks the mapping as `SYNCED`;
- records audit logs.

## Attributes

Attributes are normalized with stable names and values. If an `AttributeMapping` exists, the Magazord attribute id is used. Missing attribute mappings produce warnings by default when `allowMissingAttributes=true`.

## Errors

Non-retryable data errors:

- variation SKU missing;
- parent product mapping missing;
- parent product not synced to Magazord;
- invalid negative commercial values.

Retryable errors:

- Magazord rate limit;
- network/timeout;
- Magazord 5xx.

## Example

```bash
curl -X POST http://localhost:3000/admin/bling/catalog/{accountId}/products/SKU-PAI/variations/prepare \
  -H "Content-Type: application/json" \
  -d "{\"product\":{\"id\":\"bling-prod-parent-1\",\"codigo\":\"SKU-PAI\",\"nome\":\"Camiseta Teste\",\"variacoes\":[{\"id\":\"var-1\",\"codigo\":\"SKU-PAI-AZUL-M\",\"nome\":\"Camiseta Azul M\",\"atributos\":{\"Cor\":\"Azul\",\"Tamanho\":\"M\"},\"preco\":99.9}]}}"

curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-PAI/variations/dry-run-magazord \
  -H "Content-Type: application/json" \
  -d "{\"allowMissingAttributes\":true}"

curl -X POST http://localhost:3000/admin/products/{accountId}/variations/SKU-PAI-AZUL-M/sync-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false,\"allowMissingAttributes\":true}"
```

## Limits

Separated price/stock jobs, automatic mass sync, orders, invoices, logistics, tracking, and delivery are intentionally out of scope. Image sync is handled by a separate product image layer.

## Relation to Images

Images now have their own step. They can be associated with the parent product or, when `variationMappingId` is present, with a variation that already has `ProductVariationMapping.magazordVariationId`.
