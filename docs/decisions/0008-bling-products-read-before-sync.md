# ADR 0008: Bling Products Read Before Sync

## Decisao

Implementar leitura e preparacao local de produtos do Bling antes de qualquer sincronizacao real com a Magazord.

## Contexto

Bling e a fonte da verdade para catalogo, preco, estoque e fiscal. Antes de enviar produtos para a Magazord, o middleware precisa entender o payload do Bling, normalizar dados criticos, validar SKU, resolver categoria/marca e criar mappings locais idempotentes.

## Consequencias

- Produto sem SKU falha como erro fatal de dados.
- `ProductMapping` usa `accountId + sku` como chave principal.
- Conflito entre SKU e `blingProductId` diferente e tratado explicitamente.
- Categoria/marca ausentes nao disparam sync; deixam readiness falso e visivel.
- Testes usam fake transport e nao chamam o Bling real.
- Sync real fica bloqueado ate mappings/readiness estarem corretos.

## Alternativas Consideradas

- Sincronizar direto para Magazord: rejeitado por risco de duplicidade e erro de catalogo.
- Usar `blingProductId` como chave principal: rejeitado porque SKU e a chave operacional mais estavel para ERP/e-commerce.
- Criar produto na Magazord nesta etapa: rejeitado para manter escopo focado em leitura, normalizacao e idempotencia.

## Fora do Escopo

Produtos Magazord, variacoes completas, imagens, preco/estoque em jobs separados, pedidos, notas fiscais, logistica, rastreio e entrega.
