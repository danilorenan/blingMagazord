# ADR 0011: Product Images After Variations

## Status

Accepted

## Context

O produto simples e as variacoes ja possuem mappings locais e IDs Magazord. Imagens precisam depender desses IDs para serem associadas corretamente ao produto pai e, quando aplicavel, a uma variacao.

## Decision

Implementamos imagens depois de produto simples e variacoes. A imagem usa URL como origem, e a chave idempotente e `accountId + productMappingId + normalizedSourceUrl`.

Nesta etapa o middleware nao baixa imagem real nem faz upload binario. Ele envia payload com URL para um client Magazord mockavel. Dry-run e obrigatorio como ferramenta operacional antes do sync manual.

## Rationale

- `magazordProductId` precisa existir antes de criar imagem.
- Imagens de variacao podem depender de `magazordVariationId`.
- URL normalizada permite deduplicacao segura sem armazenar binario.
- Evitar download/upload reduz risco operacional e mantem testes sem rede real.
- `sourceHash` e `targetHash` permitem SKIPPED/force de forma previsivel.

## Alternatives Considered

- Baixar e reenviar binario: adiado por aumentar risco, armazenamento e tempo de execucao.
- Sincronizar imagens junto com produto simples: rejeitado porque o parent precisa estar criado e rastreavel.
- Remover imagens antigas automaticamente: adiado para evitar perda acidental de midia.

## Consequences

Preco e estoque separados continuam para etapa futura. Logistica, rastreio, entrega, pedidos e notas continuam fora do escopo.
