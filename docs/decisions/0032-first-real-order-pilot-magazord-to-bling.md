# ADR 0032: First Real Order Pilot Magazord To Bling

## Status

Accepted.

## Context

Depois do piloto seco e da camada `REAL_CONTROLLED`, o primeiro teste real precisa exercitar um fluxo de alto valor e baixo volume. O pedido `Magazord -> Middleware -> Bling` e o menor fluxo ponta a ponta que valida OAuth Bling, auth Magazord, mapeamentos de SKU, payload Bling e auditoria sem envolver emissao fiscal.

## Decision

Criamos uma camada operacional dedicada ao primeiro pedido real unitario. Ela usa leitura por ID explicito, preparacao local, readiness, dry-run Bling, preview de execucao real, delegacao ao `RealControlledExecutionService`, verificacao manual e relatorio.

## Rationale

- Pedido vem antes de catalogo/preco/estoque porque valida a direcao critica marketplace/ERP sem sincronizacao ampla.
- Leitura por ID explicito reduz risco operacional; nao ha listagem ampla nesta etapa.
- Execucao real e uma por vez para evitar duplicidade e limitar impacto.
- Dry-run e verificacao manual sao obrigatorios para reduzir erro humano.
- Polling, webhook, logistica, rastreio, entrega, NF-e e eventos fiscais ficam fora para manter o piloto pequeno.

## Consequences

O operador precisa preparar allowlists e flags manualmente. O runtime padrao continua bloqueado. A camada entrega diagnostico e trilho seguro, nao producao automatizada.
