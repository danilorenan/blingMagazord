# ADR 0007: Catalog Base Before Products

## Decision

Build category, brand and attribute mapping foundations before implementing product synchronization.

## Context

Product synchronization depends on external catalog references. If categories, brands or required attributes are missing or duplicated, future product sync can create invalid products or require unsafe reprocessing.

## Consequences

- Catalog mappings become idempotent and inspectable.
- Future product sync can fail early with clear missing-mapping errors.
- Manual admin endpoints allow controlled mapping preparation before automation.
- Base Bling and Magazord catalog clients can be tested with fake transports without external calls.

## Alternatives Considered

- Implement product sync first and discover missing categories during product submit. Rejected because it couples product logic to catalog recovery.
- Use raw external names without normalization. Rejected because accent/case/path differences are common in ERP/e-commerce integrations.
- Implement logistics/tracking together. Rejected because logistics remains outside this product scope.
