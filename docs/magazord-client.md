# Magazord Base Client

## Objective

The Magazord base client prepares safe, testable communication with Magazord APIs without implementing products, orders, invoices, stock, pricing or sync flows yet.

Public documentation reference: https://docs.api.magazord.com.br/

## Base URL

Each `IntegrationAccount` stores `magazordBaseUrl`. The client validates and normalizes this URL before creating an `ExternalHttpClient`.

Rules:

- URL must be valid.
- No embedded username/password.
- No query string or hash.
- No path segment in the base URL.
- HTTPS is required in production.
- Localhost is blocked in production.

## Credentials

Magazord token and secret are stored encrypted:

- `magazordApiTokenEncrypted`
- `magazordApiSecretEncrypted`

Public DTOs expose only flags:

- `hasMagazordApiToken`
- `hasMagazordApiSecret`
- `magazordAuthStrategy`

Plaintext token/secret are available only internally through services.

## Auth Strategies

Supported strategy enum:

- `BEARER_TOKEN`
- `X_API_KEY`
- `BASIC_AUTH`
- `TOKEN_SECRET`
- `CUSTOM_HEADERS`
- `QUERY_TOKEN`

`BEARER_TOKEN` is the default initial strategy because it is common, simple and keeps credentials in headers.

`TOKEN_SECRET` is explicitly supported because Magazord integrations may require a token plus integration secret/password depending on the account configuration.

`QUERY_TOKEN` is supported only as a represented fallback strategy. It should not be used by default because query parameters are more likely to leak through logs, caches, reverse proxies and browser history.

`CUSTOM_HEADERS` is reserved for future account-specific configurations. It currently reports not ready unless custom header storage is implemented safely.

## Headers

Strategies map to headers as follows:

- `BEARER_TOKEN`: `Authorization: Bearer <token>`
- `X_API_KEY`: `X-API-Key: <token>`
- `BASIC_AUTH`: `Authorization: Basic base64(token:secret)`
- `TOKEN_SECRET`: `X-API-Token: <token>` and `X-API-Secret: <secret>`

Headers are applied centrally by `MagazordHttpClientFactory`.

## Readiness

`GET /admin/magazord/auth/:accountId/status` checks whether an account is operationally ready for Magazord without calling external APIs.

Readiness validates:

- base URL presence and shape
- token presence
- secret presence when strategy requires it
- account active status
- warnings for insecure HTTP in development
- warnings for `QUERY_TOKEN`

## Test Connection

`POST /admin/magazord/auth/:accountId/test-connection` uses `MAGAZORD_TEST_CONNECTION_PATH`.

Default:

```text
MAGAZORD_TEST_CONNECTION_PATH=/status
```

This path is intentionally configurable because the real Magazord endpoint used for diagnostics may differ by store/integrator. A 404 response means the diagnostic path likely needs adjustment, not that the architecture is wrong.

Automated tests use mocks and do not call Magazord.

## Manual Validation With Fake Account

Create an account using fake values and check status:

```bash
curl http://localhost:3000/admin/magazord/auth/{accountId}/status
```

`test-connection` requires a reachable configured base URL and diagnostic path:

```bash
curl -X POST http://localhost:3000/admin/magazord/auth/{accountId}/test-connection
```

With fake credentials or an unknown path, expect a safe standardized error without token or secret leakage.

## Not Implemented Yet

- full category/brand sync
- variations
- images
- price/stock updates
- order polling
- invoice/fiscal updates
- webhooks
- logistics, tracking, carrier or delivery status

## Simple Product Client

`MagazordProductsClient` supports simple product lookup by SKU, create, update and safe upsert through configurable paths:

```text
MAGAZORD_PRODUCTS_PATH=/produtos
MAGAZORD_PRODUCT_BY_ID_PATH=/produtos/{id}
MAGAZORD_PRODUCT_BY_SKU_PATH=/produtos?codigo={sku}
```

It is used by `ProductSimpleSyncService` after dry-run/readiness validation. Tests use fake transport or mocks and never call the real Magazord API.
