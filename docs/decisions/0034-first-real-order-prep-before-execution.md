# ADR 0034: First Real Order Prep Before Execution

## Status

Accepted

## Context

O wizard operacional já guia o primeiro pedido real, mas antes de qualquer escrita no Bling o operador precisa selecionar um pedido específico da Magazord, validar SKUs, conferir mappings e rodar um dry-run completo.

## Decision

Criamos uma camada `first-real-order-prep` separada para preparação. Ela permite leitura real de um único pedido por ID explícito, somente com flags e allowlists locais, e mantém escrita no Bling bloqueada.

## Rationale

- Separar preparação de execução reduz risco operacional.
- Leitura por ID explícito evita listagem ampla e evita sync em massa.
- SKU mapping vem antes do dry-run para evitar pedido incompleto no Bling.
- O relatório final é `pre-real-execution` porque nenhuma ação real deve ter ocorrido.
- Flags e `.env` não são aplicados automaticamente para preservar controle humano.

## Consequences

O operador ganha um caminho claro até o dry-run, mas ainda precisa revisar manualmente o relatório e habilitar futuras flags reais fora deste módulo. O módulo não faz polling, não promove `REAL_CONTROLLED` e não escreve no Bling.
