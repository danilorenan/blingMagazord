# ADR 0020: Fiscal Events After Invoice Sync

## Status

Accepted

## Context

A NF-e ja pode ser preparada localmente e enviada de forma controlada para a Magazord. O proximo estado fiscal relevante e comunicar cancelamento, rejeicao ou denegacao ja existentes no Bling.

## Decision

Eventos fiscais serao tratados em fluxo separado por `CancellationEvent`, com idempotencia por `accessKey + eventType`, dry-run, sync manual e `SyncLog`.

O middleware nao cancela NF-e no Bling nesta etapa. Ele apenas recebe o evento fiscal, prepara payload seguro e envia a informacao para a Magazord quando o operador aciona o endpoint controlado.

## Consequences

- `CancellationEvent` preserva auditoria e evita duplicidade.
- Eventos fiscais bloqueiam o fluxo normal de envio de NF-e autorizada quando aplicavel.
- XML inteiro nao aparece em logs, erros ou respostas padrao.
- Polling, webhooks, cancelamento real no Bling, emissao, faturamento e logistica continuam fora do escopo.
