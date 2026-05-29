# ADR 0006: Magazord Base Client

## Status

Accepted

## Decision

Create a Magazord base client before implementing resource-specific clients. The base client uses `ExternalHttpClient`, encrypted account credentials, flexible auth strategies, readiness checks and a configurable connection test path.

## Context

Magazord integrations can vary by store and integrator. Public documentation exists at https://docs.api.magazord.com.br/, but this stage should not assume one permanent authentication shape. The middleware needs a safe foundation before adding products, orders, invoices or polling.

## Consequences

- Magazord token and secret remain encrypted in `IntegrationAccount`.
- `BEARER_TOKEN` is the default, but accounts can be configured for `X_API_KEY`, `BASIC_AUTH`, `TOKEN_SECRET`, `CUSTOM_HEADERS` or `QUERY_TOKEN`.
- `TOKEN_SECRET` is supported now because token plus secret/password integrations are plausible.
- `QUERY_TOKEN` is represented but discouraged because query parameters leak easily.
- Connection diagnostics use `MAGAZORD_TEST_CONNECTION_PATH`, so path changes do not require code changes.
- Specific clients for catalog, orders and invoices will compose this base client later.

## Alternatives Considered

- Implement products immediately: rejected because credentials and diagnostics should be stable first.
- Hardcode Bearer auth only: rejected because Magazord account setups may differ.
- Store custom secret headers in `settings`: rejected for now because settings are not encrypted per field.
- Hardcode `/status`: rejected as a permanent assumption; it remains only the configurable default.
- Implement logistics/tracking: rejected as out of scope for the product.

## Future Direction

Order import will likely use polling in a later stage. Product, category, brand, price, stock and invoice clients should be added as separate services without putting business rules inside controllers.
