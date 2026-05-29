# Runbook: Prisma Advisory Lock

## Sintomas

- `npm run prisma:migrate:dev` trava.
- Prisma fica idle no Postgres.
- Shadow DB/local advisory lock bloqueia fluxo.

## Checks Seguros

```powershell
docker exec bling-magazord-postgres psql -U postgres -d bling_magazord -c "select pid,state,wait_event_type,wait_event,query from pg_stat_activity;"
npx prisma migrate status
```

## Recuperacao

1. Nao altere codigo para mascarar lock.
2. Identifique sessoes idle/orfas ligadas ao Prisma.
3. Encerre apenas sessoes claramente orfas.
4. Rode `npx prisma migrate status`.
5. Rode `npm run prisma:migrate:deploy`.
6. Se necessario e entendido, use `PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=1` no deploy.

Nunca use `migrate dev` em producao.
