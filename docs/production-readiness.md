# Production Readiness

## Objetivo

Esta camada valida se o ambiente local/staging esta pronto para homologacao real e, depois, para producao. Ela nao faz deploy, nao chama Bling/Magazord real, nao executa restore por endpoint e nao envia backup para cloud.

## Status

`GET /admin/production-readiness/status` retorna:

- `READY`: sem falhas ou warnings relevantes.
- `READY_WITH_WARNINGS`: operavel, mas com acoes recomendadas.
- `NOT_READY`: ha blockers ou checks criticos.

As respostas nunca retornam `DATABASE_URL`, `ENCRYPTION_KEY`, hash/API key admin, tokens OAuth, credenciais Magazord, cookies, Authorization ou XML inteiro.

## Relacao Com Real Pilot

O piloto real usa production readiness como preflight. Antes de qualquer escrita real, valide AdminAuth, encryption key, backup recente, banco, Redis, filas, migrations e flags reais. O piloto nao executa backup nem restore por endpoint; ele apenas consome o status seguro e bloqueia quando os requisitos configurados nao sao atendidos.

O `real-pilot-assistant` tambem consome production readiness para `setup-preview` e `ready-for-real-controlled`, sempre sem alterar ambiente.

## Ambiente

O endpoint `/admin/production-readiness/environment` valida:

- `NODE_ENV`.
- `DATABASE_URL` configurada sem expor valor.
- Redis configurado sem expor senha.
- AdminAuth obrigatorio em production.
- chave dev plaintext bloqueada em production.

## Seguranca

O endpoint `/admin/production-readiness/security` valida:

- AdminAuth em production.
- hash da API key configurado quando auth esta ativo.
- `ENCRYPTION_KEY` forte.
- flags reais perigosas desligadas por padrao.
- polling/scheduler desligados por padrao.
- rate limit admin ligado.
- redaction configurada.

## Banco, Redis e Filas

Os endpoints `/database`, `/redis` e `/queues` fazem apenas diagnosticos locais:

- Prisma `SELECT 1`.
- tabelas centrais.
- `_prisma_migrations`.
- ping Redis.
- contagem BullMQ sem payload de job.

## Backup

O endpoint `/backups` apenas le status local:

- diretorio configurado.
- diretorio existe.
- diretorio gravavel.
- ultimo backup local por prefixo.
- idade do ultimo backup.
- retention configurado.

Ele nao executa backup. Use script manual:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/backup-postgres.ps1 -ConfirmBackup
```

## Restore

Restore nunca e endpoint nesta etapa. Execute manualmente, com frase explicita:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/restore-postgres.ps1 -BackupFile ".\backups\arquivo.dump" -ConfirmRestore -ConfirmationPhrase "I_UNDERSTAND_THIS_RESTORES_DATABASE"
```

Verifique antes:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/verify-backup.ps1 -BackupFile ".\backups\arquivo.dump"
```

## Migrations

`/admin/production-readiness/migrations` nao roda shell. Ele retorna checklist e lembra:

- use `npm run prisma:migrate:deploy` em staging/producao.
- nao use `migrate dev` em producao.
- se houver advisory lock local, siga `docs/runbooks/prisma-advisory-lock.md`.

## Checklists

Use:

- `/admin/production-readiness/checklist/pre-homologation`
- `/admin/production-readiness/checklist/pre-production`

O checklist pre-homologacao exige AdminAuth, encryption key, backup recente, banco/Redis/filas OK, observability, reconciliation, guards e allowlists.

O checklist pre-producao reforca `NODE_ENV=production`, hash admin, restore testado, migrate deploy, Docker health, redaction, alertas planejados e flags reais ligadas somente apos homologacao.

## Runbooks

Endpoints:

- `/admin/production-readiness/runbook/prisma-advisory-lock`
- `/admin/production-readiness/runbook/docker`
- `/admin/production-readiness/runbook/postgres`
- `/admin/production-readiness/runbook/redis`
- `/admin/production-readiness/runbook/jobs-dead`
- `/admin/production-readiness/runbook/bling-oauth`
- `/admin/production-readiness/runbook/magazord-auth`
- `/admin/production-readiness/runbook/invoice-xml`
- `/admin/production-readiness/runbook/admin-auth`

## Exemplos

```bash
curl http://localhost:3000/admin/production-readiness/status \
  -H "x-admin-api-key: SUA_CHAVE"

curl http://localhost:3000/admin/production-readiness/backups \
  -H "x-admin-api-key: SUA_CHAVE"

curl http://localhost:3000/admin/production-readiness/checklist/pre-homologation \
  -H "x-admin-api-key: SUA_CHAVE"
```

## Limitacoes

- Sem deploy cloud.
- Sem CI/CD remoto.
- Sem restore por endpoint.
- Sem chamadas externas reais.
- Sem upload de backup.
- Sem painel frontend.

## Real Controlled Checklist

Antes de habilitar `REAL_CONTROLLED`, rode tambem `/admin/real-controlled/runs/{pilotRunId}/promotion-checklist`.
