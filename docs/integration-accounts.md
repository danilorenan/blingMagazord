# Integration Accounts

## What It Is

`IntegrationAccount` represents one integrated store/account. It stores account identity, encrypted credentials and non-secret settings for future Bling and Magazord integrations.

## Bling Fields

- `blingClientId`
- `blingClientSecret`
- `blingAccessToken`
- `blingRefreshToken`
- `blingTokenExpiresAt`

Input fields are encrypted before persistence. Public responses only expose `hasBlingClientId`, `hasBlingClientSecret`, `hasBlingAccessToken` and `hasBlingRefreshToken`.

## Magazord Fields

- `magazordBaseUrl`
- `magazordApiToken`

The API token is encrypted before persistence. The base URL is not a secret, but readiness warns when it does not use HTTPS.

## Readiness Check

`readyForBlingAuth` requires:

- `blingClientId`
- `blingClientSecret`

`readyForMagazordApi` requires:

- `magazordBaseUrl`
- `magazordApiToken`

Warnings may include inactive account, missing Bling access/refresh tokens, expired Bling token and non-HTTPS Magazord URL.

## Admin Endpoints

These endpoints are internal and will be protected by admin authentication in a future step.

- `POST /admin/integration-accounts`
- `GET /admin/integration-accounts`
- `GET /admin/integration-accounts/:id`
- `PATCH /admin/integration-accounts/:id`
- `POST /admin/integration-accounts/:id/deactivate`
- `POST /admin/integration-accounts/:id/reactivate`
- `GET /admin/integration-accounts/:id/readiness`

## Example Request

Use fake values locally:

```json
{
  "name": "Loja Teste",
  "blingClientId": "fake-client-id",
  "blingClientSecret": "fake-client-secret",
  "magazordBaseUrl": "https://example.magazord.com.br",
  "magazordApiToken": "fake-token"
}
```

## Safe Public Response

```json
{
  "id": "...",
  "name": "Loja Teste",
  "slug": "loja-teste",
  "active": true,
  "hasBlingClientId": true,
  "hasBlingClientSecret": true,
  "hasBlingAccessToken": false,
  "hasBlingRefreshToken": false,
  "hasMagazordBaseUrl": true,
  "hasMagazordApiToken": true
}
```

No encrypted field or plaintext token should appear in responses.
