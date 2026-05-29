# Runbook: Redis

Verifique:

```powershell
docker compose ps
docker compose logs redis
curl http://localhost:3000/admin/observability/queues
```

Se Redis perder estado, use reconciliation e jobs idempotentes para reprocessamento controlado.
