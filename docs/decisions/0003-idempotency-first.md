# ADR 0003: Idempotencia Primeiro

## Decisao

Toda integracao futura deve ser idempotente desde o desenho inicial.

## Contexto

Integracoes ERP/e-commerce sofrem com timeouts, reenvios, retries, webhooks duplicados e falhas parciais. Reprocessar nao pode duplicar produtos, pedidos, notas ou eventos fiscais.

## Consequencias

- Cada fluxo deve ter chave natural ou chave de idempotencia.
- Jobs devem poder ser executados novamente com o mesmo resultado final.
- Logs precisam permitir auditoria de tentativa, sucesso e falha.

## Exemplos Futuros

- SKU para produtos e variacoes.
- `magazord_order_id` para pedidos.
- chave de acesso da NF-e para documentos fiscais.
