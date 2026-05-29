# ADR 0005: Bling OAuth

## Status

Accepted

## Decision

Implement Bling OAuth 2.0 Authorization Code as an internal/admin module with hashed state persistence, encrypted token storage and safe status endpoints.

## Context

Bling uses Authorization Code flow. The callback returns a short-lived, one-time `authorization_code`; the backend must exchange that code for tokens using Basic Auth with `client_id` and `client_secret`. The `state` parameter is required for CSRF protection.

## Consequences

- OAuth `state` is persisted only as a SHA-256 hash, so leaked database rows do not reveal usable states.
- Access and refresh tokens are encrypted before persistence.
- Authorization code exchange disables automatic retry because reusing a code can revoke or invalidate access.
- Endpoints live under `/admin` because there is no public/user auth layer yet.
- Bling product, order and invoice clients remain out of scope.

## Alternatives Considered

- Store state in Redis only: simpler TTL, but less auditable for this phase.
- Store plaintext state: rejected because it weakens CSRF protection if the database leaks.
- Retry authorization code exchange like normal HTTP calls: rejected because the code is one-time use.
- Expose token values in admin responses: rejected because operational status can be represented with boolean flags and expiry timestamps.
