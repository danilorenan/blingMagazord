# ADR 0035: First Real Order Operation Read And Dry Run

## Status

Accepted

## Context

O sistema ja possui wizard, prep e bloqueios para piloto real. Antes de qualquer escrita no Bling, o operador precisa ler um pedido real por ID, entender os SKUs, conferir mappings e executar dry-run.

## Decision

Criamos a camada `first-real-order-operation` para orquestrar leitura real controlada por ID, analise de SKUs, preview de mappings, validacao, criacao de sessao e dry-run.

## Consequences

- Leitura real e permitida apenas por ID explicito e com allowlist local.
- Nao ha listagem ampla de pedidos.
- Mappings continuam manuais/controlados.
- Dry-run segue obrigatorio.
- REAL_CONTROLLED fica fora desta etapa.
- Flags e `.env` nunca sao alterados automaticamente.
- Escrita real no Bling permanece bloqueada.
