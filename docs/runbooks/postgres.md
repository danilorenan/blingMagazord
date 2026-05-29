# Runbook: Postgres

Verifique:

```powershell
docker compose ps
docker compose logs postgres
npx prisma migrate status
```

Nao exponha `DATABASE_URL` ou senha em logs/tickets. Antes de mudancas estruturais, rode backup manual.
