# 0022 - Polling controlado de pedidos Magazord antes de webhooks

## Decisao

Introduzimos polling controlado de pedidos Magazord depois da infraestrutura de jobs operacionais. O polling apenas busca pedidos por janela limitada e enfileira jobs; a preparacao e o envio ao Bling continuam nos servicos idempotentes ja existentes.

## Motivos

- Jobs ja existem para absorver trabalho de forma auditavel e reprocessavel.
- Polling sem limites poderia causar sync em massa acidental.
- Cursor persistente permite continuar de onde a conta parou.
- Lookback reduz risco de perder atualizacoes, e duplicidades sao toleradas pela idempotencia.
- Allowlist de conta e feature flags reduzem risco de chamada real acidental.

## Consequencias

- `PollingCursor` guarda estado por conta/recurso.
- `PollingRun` registra janela, contadores e erros.
- Scheduler fica desabilitado por padrao.
- Webhooks, polling de notas, fiscal, logistica e rastreio continuam fora do escopo.
