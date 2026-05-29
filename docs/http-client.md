# External HTTP Client

## Goal

`ExternalHttpClient` is the generic HTTP foundation for future Bling and Magazord clients. It does not implement provider-specific endpoints or business rules.

## Why a Wrapper

The wrapper centralizes timeout, retry, rate limit, request id, metrics, error classification and secret redaction. Future provider clients should compose this client instead of calling `fetch` directly.

## Transport

The client depends on `ExternalHttpTransport`. Production uses `FetchExternalHttpTransport`. Tests use fake transports to simulate success, HTTP errors, network errors and timeouts without internet.

## Timeout

Every request has a timeout. Default is `30000ms`, minimum is `1000ms`, maximum is `120000ms`.

## Retry

Retry is optional per client and per request. It is capped by `maxRetries` and uses `RetryPolicyService` for delay values. Network errors, timeouts, rate limit and 5xx-style errors are retryable. Validation, auth, not found and conflict errors are not retryable.

## Rate Limit

`RateLimitService` provides in-memory limits by key with `maxRequests` and `windowMs`. It can throw `RateLimitExceededError` or wait using an injectable sleep strategy. A future distributed version can use Redis.

## Error Classification

HTTP and transport failures are classified as:

- `NETWORK_ERROR`
- `TIMEOUT`
- `RATE_LIMIT`
- `AUTH_ERROR`
- `VALIDATION_ERROR`
- `NOT_FOUND`
- `CONFLICT`
- `SERVER_ERROR`
- `BAD_GATEWAY`
- `SERVICE_UNAVAILABLE`
- `GATEWAY_TIMEOUT`
- `UNKNOWN_ERROR`

## Redaction

Headers, request body and response body stored on errors are masked through `SecretRedactionService`. Query params with sensitive names must not be logged in provider-specific clients.

## Request ID

Every external request receives `x-request-id`. If none is provided, a UUID is generated.

## Metrics

`ExternalHttpClientMetrics` tracks request totals, successes, failures, retries, rate-limit events, average duration and last request time by provider.

## SSRF Safety

Base URLs must be valid. HTTPS is required by default. HTTP is allowed only outside production and only with `allowInsecureHttp=true`. Absolute paths such as `https://evil.example` are rejected.

## Future Bling Client

A future Bling client should receive an `ExternalHttpClient` configured with provider `BLING`, Bling base URL, OAuth headers and provider-specific rate limit settings.

## Future Magazord Client

A future Magazord client should receive an `ExternalHttpClient` configured with provider `MAGAZORD`, Magazord base URL, API token header and provider-specific rate limit settings.

## Testing with Fake Transport

Unit tests can implement `ExternalHttpTransport` and enqueue responses/errors. This keeps tests deterministic and prevents real network calls.
