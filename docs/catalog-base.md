# Catalog Base

This stage prepares category, brand and attribute mappings before any product synchronization.

Products depend on catalog references that must be stable and idempotent. A future product sync should not create or update products until required category and brand mappings are known.

## Entities

- `CategoryMapping`: links Bling and Magazord categories, stores normalized name/path, hashes and raw masked payload placeholders.
- `BrandMapping`: links Bling and Magazord brands by normalized name.
- `AttributeMapping`: links Bling attributes, when available, to Magazord attributes/characteristics.
- `CategoryAttributeMapping`: links category mappings to required/optional attributes for future validation before product submit.

## Normalization

Catalog names are trimmed, lowercased, accent-normalized and whitespace-collapsed.

Category paths are normalized to `/`:

- `Moda > Feminino > Vestidos`
- `Moda/Feminino/Vestidos`
- `["Moda", "Feminino", "Vestidos"]`

all become `moda/feminino/vestidos`.

## Idempotency

Manual mapping endpoints use upsert behavior:

- category by `accountId + blingCategoryId`, `accountId + magazordCategoryId` or normalized path fallback
- brand by `accountId + normalizedName`
- attribute by `accountId + normalizedName`

Repeating the same request updates the same mapping instead of creating duplicates.

## Readiness

`GET /admin/catalog/:accountId/readiness` returns counts and whether catalog state is sufficient to start product sync preparation. It does not call external APIs.

`ProductPreparationService` now uses `CatalogResolverService` during Bling product preparation. Category and brand must be resolved for `readyForMagazordSync=true`; missing mappings return warnings and no product is sent to Magazord.

## Admin Endpoints

- `GET /admin/catalog/:accountId/categories`
- `POST /admin/catalog/:accountId/categories/manual-mapping`
- `GET /admin/catalog/:accountId/brands`
- `POST /admin/catalog/:accountId/brands/manual-mapping`
- `GET /admin/catalog/:accountId/attributes`
- `POST /admin/catalog/:accountId/attributes/manual-mapping`
- `GET /admin/catalog/:accountId/readiness`

## Base Clients

`BlingCatalogClient` and `MagazordCatalogClient` exist as base clients with configurable paths and fake-transport testability. They do not implement product sync or assume final resource behavior.

## Not Implemented Yet

- product create/update
- variations
- images
- price
- stock
- orders
- invoices
- polling
- logistics, tracking or delivery status
