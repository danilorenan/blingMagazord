# Bling OAuth

## Overview

The Bling integration now supports the OAuth 2.0 Authorization Code foundation. This stage implements authorization URL generation, CSRF `state`, callback handling, token exchange, encrypted token storage, refresh token handling and safe auth status endpoints.

No product, order, invoice, webhook or sync calls are implemented in this stage.

## Authorization Code Flow

1. An internal admin creates an `IntegrationAccount` with Bling `client_id` and `client_secret`.
2. The admin calls `GET /admin/bling/auth/:accountId/authorize-url`.
3. The middleware creates a cryptographically random `state`, stores only its SHA-256 hash, and returns the Bling authorization URL.
4. The user authorizes the app in Bling.
5. Bling redirects to `BLING_REDIRECT_URI` with `code` and `state`.
6. The middleware validates the state, exchanges the one-time authorization code for tokens, stores tokens encrypted, then marks the state as used.

Authorization codes are short-lived and one-time use. The token exchange for `authorization_code` is configured with no automatic retry to avoid accidentally reusing a code.

## Configuration

Required variables:

- `BLING_AUTH_BASE_URL`
- `BLING_API_BASE_URL`
- `BLING_TOKEN_URL`
- `BLING_AUTHORIZE_URL`
- `BLING_REDIRECT_URI`

The default local redirect URI is:

```text
http://localhost:3000/admin/bling/oauth/callback
```

In production, Bling URLs must be HTTPS.

## State And CSRF

`state` is generated with `randomBytes(32).toString('base64url')`.

Only the SHA-256 hash is persisted in `BlingOAuthState`. The plaintext state is returned only inside the authorization URL and never stored. Pending states expire after 10 minutes and can be used only once.

## Token Exchange

The token endpoint is called with:

- `Authorization: Basic base64(client_id:client_secret)`
- `Content-Type: application/x-www-form-urlencoded`
- `grant_type=authorization_code`
- `code`
- `redirect_uri`

The token response is validated with Zod. `access_token` and `refresh_token` are encrypted with AES-256-GCM before persistence.

## Refresh Token

`POST /admin/bling/auth/:accountId/refresh-token` uses the encrypted refresh token internally, exchanges it for new tokens, stores the new encrypted values and returns only safe status metadata.

`BlingTokenService.getValidAccessToken(accountId)` is an internal method. It returns plaintext access tokens only to internal callers and refreshes when the token is within the configured safety margin.

## Admin Endpoints

```text
GET  /admin/bling/auth/:accountId/authorize-url
GET  /admin/bling/oauth/callback
POST /admin/bling/auth/:accountId/refresh-token
GET  /admin/bling/auth/:accountId/status
POST /admin/bling/auth/:accountId/disconnect
```

These endpoints are internal/admin only and are not user-authenticated yet. They must stay behind trusted local/network access until admin authentication is implemented.

## Local Testing With Mocks

The automated tests use mocks and do not call Bling:

```bash
npm run test
npm run test:e2e
```

## Manual Testing With Real Credentials

1. Configure a Bling app with the redirect URI in `BLING_REDIRECT_URI`.
2. Store the app `client_id` and `client_secret` in an `IntegrationAccount`.
3. Open the authorization URL returned by the middleware.
4. Let Bling redirect back to the callback endpoint.
5. Check `GET /admin/bling/auth/:accountId/status`.

Never commit real Bling credentials or tokens.

## Troubleshooting

- Missing client credentials: create or update the integration account with Bling client fields.
- Invalid state: generate a new authorization URL and retry within 10 minutes.
- Expired state: generate a new authorization URL.
- Token exchange failed: check redirect URI, client credentials and whether the code was already used.
- Refresh failed: verify the stored refresh token has not been revoked.
