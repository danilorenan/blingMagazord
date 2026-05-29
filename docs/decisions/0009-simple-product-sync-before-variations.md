# 0009 - Simple Product Sync Before Variations

## Decision

Implement controlled simple product sync from Bling to Magazord before variations, images, and separated price/stock flows.

## Context

Simple products exercise the critical foundations of the integration: canonical mapping, category readiness, Magazord authentication, idempotency, external HTTP calls, audit logs, and safe retries. Variations and media add extra dimensions that are easier to implement after this path is stable.

## Consequences

- Dry-run is mandatory before a safe manual sync path.
- SKU is the idempotency key for `PRODUCT_SIMPLE_SYNC`.
- Category mapping must exist before sending a product to Magazord.
- Brand mapping is optional in this stage and produces a warning when missing.
- `ProductMapping.magazordProductId` becomes the local anchor for future updates.
- Price and stock are included only as base fields when present; separated price/stock jobs remain future work.

## Alternatives Considered

- Implement variations together with simple products: rejected because it increases blast radius before the first write path is proven.
- Implement only dry-run without write support: rejected because the next architecture risk is the create/update/idempotency boundary.
- Use query-token authentication for Magazord product calls: rejected as a default because query tokens are easier to leak in logs and URLs.

## Out of Scope

Logistics, tracking, transport, delivery status, orders, invoices, polling, image sync, and full variation sync remain out of scope.
