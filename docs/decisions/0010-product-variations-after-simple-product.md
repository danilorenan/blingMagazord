# 0010 - Product Variations After Simple Product

## Decision

Implement product variation preparation and controlled manual sync only after simple product sync exists.

## Context

Magazord variations must belong to a parent product. The middleware therefore needs a successful parent `ProductMapping.magazordProductId` before it can safely create or update variation SKUs.

## Consequences

- `variationSku` is the idempotency key for child products.
- Parent `magazordProductId` is required before variation sync.
- `ProductVariationMapping` stores Bling and Magazord ids, attributes, source hash, target hash, and audit payloads.
- Attribute mappings are used when present. Missing mappings produce warnings by default.
- Dry-run remains available before any external write.

## Alternatives Considered

- Sync parent and variations in one operation: rejected because failures would be harder to audit and retry safely.
- Require all attribute mappings before sync: deferred because some stores may accept textual options during early integration.
- Implement images and price/stock jobs together: rejected to keep this stage focused on variation identity and idempotency.

## Out of Scope

Images, image upload, separated price/stock sync, automatic jobs, orders, invoices, polling, logistics, tracking, and delivery remain out of scope.
