# Security

## Encryption Strategy

Secrets are encrypted through `CryptoService` before persistence. The implementation uses AES-256-GCM from `node:crypto`, which provides authenticated encryption.

## Encrypted Payload Format

```json
{
  "version": "v1",
  "algorithm": "aes-256-gcm",
  "iv": "...",
  "authTag": "...",
  "ciphertext": "..."
}
```

The payload can be serialized as JSON string for database fields such as `blingClientSecretEncrypted` and `magazordApiTokenEncrypted`.

## Key Rotation

`ENCRYPTION_KEY_VERSION` defaults to `v1`. Future rotations should add support for decrypting older versions while encrypting new secrets with the current version.

## Sensitive Fields

Never log or return:

- `authorization`
- `access_token`
- `refresh_token`
- `token`
- `password`
- `secret`
- `client_secret`
- `api_key`
- `apikey`
- `x-api-key`
- `cookie`
- `set-cookie`
- `database_url`
- `connection_string`
- `encryption_key`
- `authorization_code`

## Real Pilot Safety

O piloto real controlado adiciona uma camada extra sobre os guards de Bling e Magazord. Escritas reais exigem `REAL_PILOT_ENABLED=true`, AdminAuth, allowlist de conta/entidade, backup recente quando configurado, dry-run previo e a frase `I_UNDERSTAND_THIS_IS_A_REAL_PILOT`.

`PilotRun` e `PilotRunStep` salvam apenas resultados sanitizados. Nunca devem conter token, secret, API key/hash, `Authorization`, cookie, XML inteiro ou payload bruto gigante.

## Real Pilot Assistant Safety

O assistant do piloto opera somente com placeholders e dry-run. Endpoints rejeitam `REAL_CONTROLLED` e steps reais nesta etapa. Respostas usam `SUA_CHAVE_ADMIN`, `SKU_PILOTO`, `MAGAZORD_ORDER_ID_PILOTO`, `BLING_INVOICE_ID_PILOTO` e `ACCESS_KEY_PILOTO`, nunca credenciais reais.

## Public DTOs

Public integration account responses return boolean flags such as `hasBlingClientSecret`, never plaintext secrets and never encrypted payloads.

## Testing Secret Safety

Run:

```bash
npm run test
npm run test:e2e
```

The test suite verifies encryption/decryption, tamper failure, redaction, DTO safety and admin endpoints not returning plaintext or encrypted secret fields.

## External HTTP Safety

External HTTP logs and errors are redacted before storing sensitive request/response data. HTTPS is required by default for provider base URLs. Absolute request paths are rejected to reduce SSRF risk. Tokens, API keys, cookies and client secrets must never appear in logs, errors or public responses.

## Bling OAuth Safety

The Bling authorization code is treated as a secret. It is never persisted and must not be logged in plaintext. Token endpoint calls use Basic Auth, and `authorization`, `client_secret`, `access_token`, `refresh_token` and token endpoint responses must be redacted before logs or errors.

OAuth `state` is stored only as a SHA-256 hash with a 10 minute TTL and one-time-use status. Access and refresh tokens are stored only in encrypted `IntegrationAccount` fields. Public/admin responses expose only boolean flags and expiry timestamps.

## Magazord Credential Safety

Magazord API tokens and secrets are encrypted before persistence. Public responses expose `hasMagazordApiToken`, `hasMagazordApiSecret` and `magazordAuthStrategy`, never plaintext values or encrypted payloads.

The following headers must always be redacted:

- `Authorization`
- `X-API-Key`
- `X-API-Token`
- `X-API-Secret`

`QUERY_TOKEN` is not the default because tokens in URLs can leak through logs, browser history, proxies and analytics. Do not store sensitive custom headers in `settings` unless they are encrypted or moved to dedicated encrypted fields.

## Product Image URL Safety

Image URLs may contain signed query strings from CDNs. Logs and errors must sanitize query params such as `token`, `api_key`, `signature`, `secret`, `access_token` and `password`. The app rejects `javascript:`, `data:`, `file:`, `ftp:` and URLs with embedded username/password.

## Real Magazord Write Safety

Real Magazord writes are disabled by default. Homologation endpoints require `MAGAZORD_REAL_SYNC_ENABLED=true`, a SKU in `MAGAZORD_REAL_SYNC_ALLOWED_SKUS`, an account slug in `MAGAZORD_REAL_SYNC_ALLOWED_ACCOUNT_SLUGS` and confirmation phrase `I_UNDERSTAND_THIS_WRITES_TO_MAGAZORD`.

Requests with `authorization`, `Bearer`, OAuth tokens, API tokens, client secrets or encrypted secret fields are rejected or masked. Homologation reports and guard checks expose only safe readiness, blockers and next actions.

## Real Bling Operation Safety

Real Bling reads and writes are disabled by default. Read diagnostics require `BLING_REAL_READ_ENABLED=true`, an allowlisted account slug and OAuth readiness. Real order writes require `BLING_REAL_SYNC_ENABLED=true`, allowlisted account, allowlisted order or reference, and confirmation phrase `I_UNDERSTAND_THIS_WRITES_TO_BLING`.

The Bling homologation endpoints reject sensitive payloads and never return access tokens, refresh tokens, client secrets, Authorization headers, encrypted token fields or full XML. Reports expose guard status, readiness, blockers and recommended next actions only.

## Admin Auth

All `/admin/**` endpoints are protected by `AdminAuthGuard` when `ADMIN_AUTH_ENABLED=true`. The guard validates `x-admin-api-key` against `ADMIN_AUTH_API_KEY_HASH` with SHA-256 and constant-time comparison. Production requires admin auth and a configured hash when `ADMIN_AUTH_REQUIRED_IN_PRODUCTION=true`.

`/health` remains public. `/admin/bling/oauth/callback` is an explicit OAuth exception and still relies on state validation.

Admin auth never logs or returns the API key, configured hash, Authorization, cookies or secret fields. Audit events are stored in `SystemEvent` with hashed IP/user-agent and safe metadata only. Basic rate limiting and optional exact-IP allowlist are available through `ADMIN_AUTH_*` flags.

## Observabilidade

A observabilidade operacional nunca deve retornar tokens, secrets, headers `Authorization`, `x-admin-api-key`, hash da chave admin, campos criptografados brutos ou XML inteiro. Os endpoints ficam sob `/admin/observability/**` e dependem do Admin Auth quando habilitado.

## Reconciliation

Endpoints `/admin/reconciliation/**` tambem ficam protegidos por Admin Auth. Findings e repair actions retornam apenas metadata segura e previews de payload sem secrets/XML. Execute exige confirmacao por padrao e apenas enfileira jobs existentes; nao ha chamada externa direta.

## Production Readiness E Backup

Endpoints de production readiness sao protegidos por AdminAuth e retornam apenas metadados seguros.
Eles nao expõem `DATABASE_URL`, `ENCRYPTION_KEY`, hash/API key admin, tokens OAuth, credenciais
Magazord, cookies, Authorization ou XML inteiro. Backup/restore ficam em scripts manuais com
confirmacao explicita; restore nao e endpoint.

## Real Controlled Enablement

`REAL_CONTROLLED_ENABLEMENT_ENABLED=false` por default. Promocao e execucao real exigem AdminAuth, confirmation phrase, allowlists, dry-run anterior e guards especificos. Nenhuma resposta deve conter credenciais, API key, hash, Authorization ou XML inteiro.

## Real Order Pilot

O piloto de pedido real exige AdminAuth, allowlist de conta/pedido/SKU, dry-run registrado, `PilotRun` `REAL_CONTROLLED`, confirmation phrase e flags locais. As respostas mascaram secrets, XML e PII basica como documento, email e telefone. `MANUAL_PAYLOAD` e usado para testes sem chamadas externas.

## First Real Order Wizard

O wizard do primeiro pedido real mascara PII em preview e relatorios, incluindo CPF/CNPJ, e-mail e telefone. Ele tambem reutiliza redaction para token, secret, Authorization, API key/hash, XML inteiro e campos criptografados.

Execucao real permanece bloqueada por padrao e exige AdminAuth, allowlist, dry-run, `PilotRun` promovido, flags locais e confirmation phrase. O endpoint nao altera `.env` e nao executa sync em massa.

## First Real Order Prep

Os endpoints `/admin/first-real-order-prep/**` são protegidos por AdminAuth quando habilitado. A etapa permite no máximo uma leitura Magazord por ID allowlisted e mantém escrita no Bling bloqueada por `FIRST_REAL_ORDER_PREP_BLOCK_BLING_WRITE=true`. Respostas são sanitizadas para remover tokens, secrets, Authorization, hashes de API key, XML inteiro e PII completa como CPF, e-mail e telefone.

## First Real Order Operation

Os endpoints `/admin/first-real-order-operation/**` reutilizam os bloqueios da prep e adicionam o bloqueio explícito `FIRST_REAL_ORDER_OPERATION_BLOCK_BLING_WRITE=true`. A camada não altera `.env`, não promove `REAL_CONTROLLED`, não executa escrita real no Bling e não retorna tokens, secrets, hashes, XML completo ou PII completa.

Durante a execução runtime da primeira leitura, `BLING_REAL_SYNC_ENABLED`, `REAL_ORDER_PILOT_ALLOW_BLING_WRITE`, `REAL_CONTROLLED_ENABLEMENT_ENABLED` e `MAGAZORD_REAL_SYNC_ENABLED` devem permanecer desligados.

## First Real Order Real Execution

Na primeira execucao real unitaria do pedido, o caminho preferido e `/admin/first-real-order-wizard/**`. A escrita no Bling exige flags locais, allowlists exatas, confirmacao forte e, quando existirem warnings `CUSTOMER_DOCUMENT_MISSING` ou `PAYMENT_NOT_PREPARED_IN_MAPPING`, aceite explicito com `I_ACCEPT_CUSTOMER_PAYMENT_WARNINGS_FOR_ONE_ORDER`. Essa aceitacao nao contem segredo e serve apenas como registro operacional de risco.
