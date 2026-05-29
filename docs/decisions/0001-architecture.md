# ADR 0001: Arquitetura Modular

## Decisao

Usar NestJS modular com PostgreSQL, Redis e BullMQ.

## Contexto

A integracao Bling/Magazord tera fluxos criticos, processamento assíncrono, auditoria, retentativas e necessidade de testes por modulo.

## Consequencias

- Modulos ficam isolados e evoluem de forma incremental.
- Filas permitem desacoplar chamadas externas de processamento critico.
- PostgreSQL guarda estado, idempotencia e auditoria.
- Redis/BullMQ sustentam jobs e reprocessamento.

## Alternativas Consideradas

- Aplicacao Express simples: menor overhead inicial, mas pior organizacao para produto enterprise.
- Processamento apenas sincrono: mais simples, mas inadequado para retentativas e falhas recuperaveis.
