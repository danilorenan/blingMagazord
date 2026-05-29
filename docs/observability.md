# Observabilidade operacional

## Objetivo

A etapa 26 adiciona uma camada read-only para entender o estado operacional do middleware antes de qualquer piloto real. Os endpoints consolidam banco, Redis, filas BullMQ, polling, jobs, sincronizacoes, erros recentes, alertas derivados e readiness de homologacao por conta.

Nenhum endpoint de observabilidade chama Bling ou Magazord reais. O modulo usa apenas estado local: Prisma, Redis/BullMQ, `PollingCursor`, `PollingRun`, `JobAttempt`, `SyncLog` e mappings.

## Uso Durante Piloto Real

Antes, durante e depois do piloto real controlado, use observability para verificar dependencias, filas, polling, erros recentes, alertas e readiness de homologacao. Os endpoints de observability nao chamam Bling/Magazord reais e ajudam a decidir se um step deve avancar, pausar ou abortar.

O assistant usa esse mesmo principio: observar primeiro, fazer dry-run depois, e nunca escrever real nesta etapa.

## Endpoints

Todos ficam sob `/admin/observability` e sao protegidos pelo Admin Auth quando `ADMIN_AUTH_ENABLED=true`.

- `GET /admin/observability/status`
- `GET /admin/observability/accounts/:accountId/status`
- `GET /admin/observability/accounts/:accountId/summary`
- `GET /admin/observability/dependencies`
- `GET /admin/observability/queues`
- `GET /admin/observability/polling`
- `GET /admin/observability/accounts/:accountId/polling`
- `GET /admin/observability/sync`
- `GET /admin/observability/accounts/:accountId/sync`
- `GET /admin/observability/errors`
- `GET /admin/observability/accounts/:accountId/errors`
- `GET /admin/observability/alerts`
- `GET /admin/observability/accounts/:accountId/alerts`
- `GET /admin/observability/accounts/:accountId/homologation-readiness`
- `GET /admin/observability/metrics.prom`, somente com `OBSERVABILITY_EXPORT_PROMETHEUS_TEXT=true`

## O que o status mostra

`/admin/observability/status` retorna app, dependencias, filas, contas, polling, sync, erros recentes, alertas derivados e flags reais habilitadas. O status por conta inclui OAuth Bling sem tokens, readiness Magazord sem credenciais, contagens de catalogo/pedidos/notas/eventos fiscais, polling da conta, erros e checklist de homologacao.

## Dependencias

`/admin/observability/dependencies` faz apenas checks locais:

- `DatabaseService.ping()`
- `RedisHealthService.ping()`
- alcance das filas via Redis
- existencia de configuracao local de Bling/Magazord

Nao faz test connection externo.

## Filas

`/admin/observability/queues` le filas de catalogo e operacionais, incluindo contagens, pausa, idade aproximada do job mais antigo e ultimos failed jobs sem payload.

## Polling

O polling usa `PollingCursor` e `PollingRun`.

- `stale` e calculado por `OBSERVABILITY_STALE_POLLING_MINUTES`
- runs recentes sao limitados por `OBSERVABILITY_MAX_RECENT_RUNS`
- erros e parciais aparecem sem payload bruto

## Erros recentes

`/admin/observability/errors` agrega `SyncLog`, `JobAttempt`, `PollingRun` e mappings com `lastError`. Stack trace e payload bruto nao aparecem por padrao. Secrets e XML inteiro continuam proibidos mesmo quando detalhes de debug forem habilitados no futuro.

## Alertas derivados

Alertas sao gerados dinamicamente, sem persistencia nesta etapa:

- `DATABASE_UNAVAILABLE`
- `REDIS_UNAVAILABLE`
- `QUEUE_BACKLOG_HIGH`
- `QUEUE_FAILED_JOBS`
- `POLLING_STALE`
- `HIGH_ERROR_RATE`
- `REAL_SYNC_ENABLED_WARNING`
- `ADMIN_AUTH_DISABLED_WARNING`

## Homologacao real

`/admin/observability/accounts/:accountId/homologation-readiness` retorna checklist seguro para piloto real:

- conta ativa
- Admin Auth habilitado
- OAuth Bling localmente pronto
- credenciais Magazord localmente presentes
- filas sem falhas visiveis

O checklist nao substitui os guards de homologacao real; ele apenas indica se faz sentido iniciar um teste controlado.

## Prometheus opcional

Se `OBSERVABILITY_EXPORT_PROMETHEUS_TEXT=true`, `metrics.prom` exporta texto simples com filas, polling stale, dead jobs e erros recentes. Labels nunca incluem conta secreta, token, XML, header ou chave.

## O que nunca aparece

As respostas nao devem conter `access_token`, `refresh_token`, `client_secret`, `Authorization`, `x-admin-api-key`, hash da chave admin, `magazordApiToken`, `magazordApiSecret`, campos criptografados brutos ou XML inteiro.

## Exemplos curl

```bash
curl http://localhost:3000/admin/observability/status \
  -H "x-admin-api-key: SUA_CHAVE"

curl http://localhost:3000/admin/observability/accounts/{accountId}/status \
  -H "x-admin-api-key: SUA_CHAVE"

curl http://localhost:3000/admin/observability/queues \
  -H "x-admin-api-key: SUA_CHAVE"

curl http://localhost:3000/admin/observability/errors \
  -H "x-admin-api-key: SUA_CHAVE"

curl http://localhost:3000/admin/observability/accounts/{accountId}/homologation-readiness \
  -H "x-admin-api-key: SUA_CHAVE"
```

## Relacao com reconciliation

Observability mostra sintomas globais: filas com falha, polling stale, erros recentes e readiness de homologacao. Reconciliation usa o estado interno para gerar findings por entidade e suggested actions seguras. O fluxo recomendado e olhar observability primeiro e depois reconciliation para decidir se um job especifico deve ser enfileirado.

## Limitacoes

Sem dashboard frontend, sem Prometheus obrigatorio, sem alertas externos por email/Slack/webhook, sem chamada real para Bling/Magazord, sem emissao, faturamento, cancelamento real ou logistica.

## Production Readiness

Observability mostra sintomas operacionais. Production readiness complementa isso validando se o
ambiente esta seguro para homologacao/producao: backup, restore documentado, migrations, AdminAuth,
encryption key, banco, Redis, filas e runbooks.

## Real Controlled

Na etapa `REAL_CONTROLLED`, qualquer alerta critico deve bloquear a promocao operacional ate investigacao.

## Real Order Pilot

Antes de executar o primeiro pedido real, confira alertas globais e da conta. Depois da execucao, use o relatorio do piloto e os erros recentes para confirmar que nao houve falha operacional.

## First Real Order Wizard

Antes de executar o primeiro pedido real, use observability para confirmar banco, Redis, filas, erros recentes e alertas derivados. O wizard mostra blockers, mas a investigacao operacional continua em `/admin/observability/**`.
