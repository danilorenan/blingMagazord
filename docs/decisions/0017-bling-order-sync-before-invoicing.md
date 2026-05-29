# ADR 0017: Bling Order Sync Before Invoicing

## Status

Accepted

## Context

Depois que um pedido Magazord e preparado localmente, o proximo passo natural e criar o pedido no Bling. Faturamento e nota fiscal dependem desse pedido existir no ERP, mas possuem regras, estados e riscos proprios.

## Decision

Criar um fluxo controlado e idempotente para enviar um pedido Magazord preparado ao Bling. O middleware usa `numeroLoja = MAGAZORD-{magazordOrderId}` como referencia externa e grava `OrderMapping.blingOrderId` no sucesso.

## Consequences

`OrderMapping.blingOrderId` e o principal freio local contra duplicidade. O lookup por `numeroLoja` e o freio externo quando a API permite consultar a referencia.

Pedidos ja sincronizados retornam `SKIPPED` com `force=false`. Atualizacao destrutiva no Bling nao foi implementada porque exige regra de negocio explicita e validacao operacional.

Polling automatico fica para etapa futura. Nota fiscal, faturamento, cancelamento e logistica permanecem fora porque precisam de contratos e idempotencia proprios.
