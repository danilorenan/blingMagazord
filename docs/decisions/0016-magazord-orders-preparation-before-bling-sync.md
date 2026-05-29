# ADR 0016: Magazord Orders Preparation Before Bling Sync

## Status

Accepted

## Context

Pedidos fluem da Magazord para o Bling, mas a criacao no Bling tem riscos proprios: duplicidade de pedido, dados de cliente incompletos, itens sem SKU mapeado e divergencia de totais. Antes de escrever no Bling, o middleware precisa entender e persistir o pedido localmente.

## Decision

Preparar pedidos Magazord em uma etapa separada. O sistema le ou recebe payload Magazord, normaliza para `CanonicalOrder`, grava `OrderMapping`/`OrderItemMapping`, resolve SKUs contra `ProductMapping` e `ProductVariationMapping` e calcula readiness.

## Consequences

`OrderMapping` e idempotente por `accountId + magazordOrderId`, evitando duplicidade local. Itens usam `externalItemId` quando disponivel e fallback por SKU/posicao.

Pedidos com SKU nao resolvido ficam visiveis como not ready, sem criar produto automaticamente e sem tentar enviar pedido incompleto ao Bling.

Polling automatico fica para etapa futura porque exige janela incremental, retry operacional e protecao contra leitura em massa acidental. Nota fiscal, cancelamento e logistica tambem ficam fora porque pertencem a fluxos posteriores.
