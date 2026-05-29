# ADR 0023: Polling controlado de notas fiscais Bling

## Decisão

Adicionar polling controlado de notas fiscais do Bling depois da infraestrutura de jobs operacionais.

## Contexto

As notas fiscais já podem ser preparadas localmente e enviadas de forma mockável para a Magazord. Antes de qualquer automação mais ampla, o sistema precisa buscar notas em janelas pequenas, auditáveis e reversíveis.

## Razões

- Polling vem depois dos jobs para que a busca apenas enfileire trabalho idempotente.
- O polling fica desabilitado por padrão para evitar chamadas reais acidentais.
- Cursor persistente permite retomar janelas com previsibilidade.
- Lookback reduz risco de perder notas alteradas perto do limite da janela.
- Limites de páginas e notas impedem sync irrestrito.
- XML gigante não deve ir em payload de job para evitar vazamento e pressão no Redis/BullMQ.
- Webhooks, polling separado de eventos fiscais e logística ficam para etapas futuras.

## Consequências

O polling pode buscar a mesma nota mais de uma vez. Isso é aceitável porque `InvoicePreparationService` e `InvoiceMapping` são idempotentes.
