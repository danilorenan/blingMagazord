# Runbook: Docker

Verifique:

```powershell
docker compose ps
docker compose logs --tail=200
docker compose up -d --build
```

Nao remova volumes sem backup validado. Se Postgres ou Redis estiverem unhealthy, investigue logs antes de rebuild destrutivo.
