# ADR 0004: External HTTP Client

## Decision

Create a generic `ExternalHttpClient` with injectable transport, centralized timeout, retry, rate limit, redaction, metrics and error classification.

## Context

Bling and Magazord integrations will need robust HTTP behavior, but provider-specific clients should not duplicate resilience and security concerns.

## Consequences

- Tests can run without internet through fake transports.
- Provider clients can stay small and focused on API contracts.
- Logs and errors consistently mask sensitive data.
- Retry and rate limit behavior is controlled and bounded.

## Alternatives Considered

- Direct `fetch` in provider clients: simpler, but duplicates timeout/retry/logging.
- Direct Axios dependency everywhere: mature, but harder to enforce central rules.
- Wrapper over injectable transport: slightly more upfront code, but best isolation and testability.
