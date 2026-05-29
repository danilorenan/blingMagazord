# 0021 - Operational Jobs Before Polling

## Status

Accepted

## Context

Pedidos, notas fiscais e eventos fiscais já possuem preparação, dry-run, sync manual,
idempotência e readiness. Antes de buscar dados reais em massa, o middleware precisa de
uma camada de filas auditável para executar esses fluxos de forma controlada.

## Decision

Criamos filas separadas para pedidos, notas, eventos fiscais e manutenção operacional.
Cada job tem payload tipado, `jobId` determinístico, `JobAttempt`, `SyncLog` e retry
classificado por `RetryPolicyService`.

Payloads operacionais não podem carregar tokens, secrets, `Authorization` ou XML grande.
Os jobs carregam IDs e referências de entidades, não credenciais.

## Consequences

- Reprocessamento manual passa a ser padronizado e auditável.
- A infraestrutura fica pronta para polling/webhooks futuros, mas sem implementá-los.
- XML fiscal completo não fica preso em filas ou attempts.
- Pedidos, notas e eventos usam filas separadas para reduzir acoplamento operacional.
- Logística, rastreio, entrega, emissão e faturamento continuam fora do escopo.
