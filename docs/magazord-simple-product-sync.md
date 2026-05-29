# Magazord Simple Product Sync

This stage introduces the first controlled write path from Bling to Magazord: simple product sync.

It does not implement variations, images, separated price sync, separated stock sync, jobs, polling, orders, invoices, logistics, tracking, or delivery.

After the price stage, product base data and price have independent flows. Simple product sync still creates/updates structural catalog data, while `ProductPriceSyncService` updates only price endpoints and writes `PriceSyncHistory`.

## Prepared Product vs Synced Product

A prepared product is a local `ProductMapping` built from a Bling payload. It stores the Bling id, SKU, source hash, and masked raw payload for audit and future reprocessing.

A synced product is a prepared product that has been sent to Magazord and has a `magazordProductId`, `targetHash`, `syncStatus = SYNCED`, and `lastSyncedAt`.

## Dry Run Flow

`POST /admin/products/:accountId/mappings/:sku/dry-run-magazord-simple`

The dry-run:

- loads the local `ProductMapping`;
- rebuilds `CanonicalProduct` from `rawBlingPayload`;
- resolves category and brand mappings;
- builds `MagazordSimpleProductPayload`;
- returns `payloadPreview`;
- does not call Magazord;
- does not save `magazordProductId`.

## Sync Flow

`POST /admin/products/:accountId/mappings/:sku/sync-magazord-simple`

The sync:

- acquires an idempotency key with scope `PRODUCT_SIMPLE_SYNC`;
- validates the product and Magazord account readiness;
- requires category mapping with `magazordCategoryId`;
- treats missing brand as a warning by default;
- builds the Magazord payload;
- skips unchanged payloads when `targetHash` matches and `force=false`;
- creates or updates the product through `MagazordProductsClient`;
- stores `magazordProductId`, `targetHash`, and masked response payload;
- marks the mapping as `SYNCED`;
- records `SyncLog`.

## Mapper

`CanonicalProductToMagazordSimpleProductMapper` is pure and does not call the database or external APIs.

It maps:

- `sku` to `codigo`;
- `name` to `nome`;
- descriptions to `descricao` and `descricaoCurta`;
- category mapping to `categoriaId`;
- brand mapping to `marcaId`;
- EAN, NCM, CEST, weight, dimensions, unit, active status, price, and stock when present.

It never includes `rawPayload`, tokens, secrets, or undefined fields in the external payload.

## Idempotency

The product sync key is `PRODUCT_SIMPLE_SYNC + accountId + sku`.

Repeating the same sync does not create duplicate local mappings. When the payload hash is unchanged and a Magazord product id already exists, the sync returns `SKIPPED` unless `force=true`.

## Errors

Data errors are not retryable:

- missing SKU;
- missing product name;
- missing category mapping;
- invalid negative numeric values.

Retryable external errors include rate limits and 5xx responses from Magazord.

## Example

```bash
curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-001/dry-run-magazord-simple \
  -H "Content-Type: application/json" \
  -d "{\"allowMissingBrand\":true}"

curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-001/sync-magazord-simple \
  -H "Content-Type: application/json" \
  -d "{\"force\":false,\"allowMissingBrand\":true}"
```

## Limits

This stage supports only simple products. Variations and images are handled by later dedicated layers. Separated price and stock updates, automated queue jobs, orders, invoices, logistics, tracking, and delivery remain out of scope.

## Variation Dependency

Variation sync now depends on simple product sync. `ProductVariationSyncService` requires `ProductMapping.magazordProductId` before creating child SKUs in Magazord.

## Image Dependency

Image sync also depends on simple product sync. `ProductImageSyncService` requires `ProductMapping.magazordProductId` and uses `ProductImageMapping` for URL-based dry-run and manual sync.
