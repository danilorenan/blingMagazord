# Segurança administrativa

## Objetivo

A camada de Admin Auth protege endpoints internos `/admin/**` antes das operações reais de homologação, polling, jobs e gestão de credenciais. Ela usa API key administrativa validada por hash SHA-256 e comparada em tempo constante.

`/health` continua público. O callback OAuth do Bling em `/admin/bling/oauth/callback` é exceção para permitir o retorno do provedor, mas segue validando `state`.

## Configuração

Principais variáveis:

- `ADMIN_AUTH_ENABLED=true`
- `ADMIN_AUTH_HEADER_NAME=x-admin-api-key`
- `ADMIN_AUTH_API_KEY_HASH=sha256:<hex>`
- `ADMIN_AUTH_REQUIRED_IN_PRODUCTION=true`
- `ADMIN_AUTH_AUDIT_ENABLED=true`
- `ADMIN_AUTH_RATE_LIMIT_ENABLED=true`
- `ADMIN_AUTH_ENFORCE_SCOPES=true`

Em produção, `ADMIN_AUTH_ENABLED=false` ou hash ausente bloqueia o bootstrap quando `ADMIN_AUTH_REQUIRED_IN_PRODUCTION=true`.

## Gerar chave e hash

Gerar chave aleatória no PowerShell:

```powershell
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
```

Gerar hash SHA-256:

```powershell
node -e "const crypto=require('crypto'); const key=process.argv[1]; console.log('sha256:'+crypto.createHash('sha256').update(key).digest('hex'))" "SUA_CHAVE_AQUI"
```

Configure somente o hash em `ADMIN_AUTH_API_KEY_HASH`. Nunca commite a chave real e nunca cole a chave no chat.

## Uso

```bash
curl http://localhost:3000/admin/system-info \
  -H "x-admin-api-key: SUA_CHAVE_AQUI"
```

Status seguro:

```bash
curl http://localhost:3000/admin/security/auth-status \
  -H "x-admin-api-key: SUA_CHAVE_AQUI"
```

O status informa se hash, auditoria, rate limit e escopos estão habilitados, sem retornar a chave nem o hash.

## Escopos

A API key recebe escopos via `ADMIN_AUTH_DEFAULT_SCOPES`.

Escopos suportados nesta base:

- `admin:read`, `admin:write`
- `accounts:read`, `accounts:write`
- `catalog:read`, `catalog:write`
- `orders:read`, `orders:write`
- `invoices:read`, `invoices:write`
- `fiscal-events:read`, `fiscal-events:write`
- `jobs:read`, `jobs:write`
- `polling:read`, `polling:write`
- `homologation:read`, `homologation:write`
- `security:read`, `security:write`

`admin:read` e `admin:write` funcionam como escopos amplos para leitura e escrita. Endpoints sensíveis como homologação real, jobs, polling e contas usam grupos específicos.

## Auditoria

Eventos administrativos são gravados em `SystemEvent` quando `ADMIN_AUTH_AUDIT_ENABLED=true`:

- `admin_auth_success`
- `admin_auth_failed`
- `admin_scope_denied`
- `admin_rate_limited`
- `admin_sensitive_operation_accessed`

A auditoria salva hashes de IP e user-agent, método, path, requestId, status e motivo seguro. Não salva API key, Authorization, cookies, body, secrets nem XML.

## Rate limit

O rate limit é in-memory nesta etapa:

- `ADMIN_AUTH_RATE_LIMIT_WINDOW_SECONDS=60`
- `ADMIN_AUTH_RATE_LIMIT_MAX_REQUESTS=120`

Ao exceder, a API retorna `ADMIN_RATE_LIMIT_EXCEEDED` com HTTP 429.

## IP allowlist

`ADMIN_AUTH_IP_ALLOWLIST` aceita IPs exatos separados por vírgula. CIDR não foi habilitado nesta etapa para evitar interpretação ambígua de proxies. O guard usa `request.ip` e normaliza `::ffff:127.0.0.1`.

## Rotação

1. Gere uma nova chave.
2. Gere o hash.
3. Atualize `ADMIN_AUTH_API_KEY_HASH`.
4. Reinicie a aplicação.
5. Valide `/admin/security/auth-status`.
6. Remova a chave antiga dos operadores.

## Checklist antes de homologação real

- `ADMIN_AUTH_ENABLED=true`
- `ADMIN_AUTH_API_KEY_HASH` configurado
- `ADMIN_AUTH_REQUIRED_IN_PRODUCTION=true`
- `ADMIN_AUTH_RATE_LIMIT_ENABLED=true`
- `ADMIN_AUTH_AUDIT_ENABLED=true`
- Escopos mínimos configurados
- Chave real fora do repositório e fora do chat

## Observability

Os endpoints `/admin/observability/**` tambem sao protegidos pelo `AdminAuthGuard` quando `ADMIN_AUTH_ENABLED=true`. Eles sao read-only, mas podem revelar estado operacional sensivel, como falhas de jobs e readiness de homologacao; por isso devem usar o mesmo header `x-admin-api-key` e os mesmos escopos administrativos.
