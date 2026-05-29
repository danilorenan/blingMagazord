# Fiscal Events Sync

## Objetivo

A etapa de eventos fiscais trata cancelamento, rejeicao e denegacao que ja vieram do Bling. Ela nao cancela NF-e no Bling, nao emite nota, nao fatura pedido e nao cria fluxo logistico.

O objetivo e preparar um `CancellationEvent`, validar readiness e permitir dry-run/sync manual controlado para a Magazord usando payload seguro e idempotente.

## Preparar Evento vs Cancelar Nota no Bling

Preparar evento fiscal significa receber um status fiscal existente, normalizar os campos e registrar estado local. Cancelar nota no Bling seria uma operacao fiscal ativa contra a API do Bling e fica fora do escopo.

Eventos aceitos:

- `INVOICE_CANCELED`
- `INVOICE_REJECTED`
- `INVOICE_DENIED`
- `UNKNOWN`, somente para auditoria, sempre not ready

## CancellationEvent

`CancellationEvent` guarda `accountId`, `invoiceMappingId`, `orderMappingId`, `eventType`, `externalEventId`, `blingInvoiceId`, `magazordInvoiceId`, `accessKey`, `reason`, `fiscalStatus`, `eventDate`, `syncStatus`, hashes e payloads seguros.

O evento e idempotente por:

- `accountId + eventType + accessKey`, quando a chave existe
- `accountId + externalEventId`, quando existe id externo
- `accountId + blingInvoiceId + eventType`, como fallback

## Readiness

Um evento fica pronto para envio a Magazord quando:

- `eventType` e cancelamento, rejeicao ou denegacao
- `accessKey` existe
- existe `InvoiceMapping` relacionado
- `reason` existe para cancelamento, quando configurado
- `magazordInvoiceId` existe se `MAGAZORD_FISCAL_EVENT_REQUIRE_MAGAZORD_INVOICE_ID=true`

Evento `UNKNOWN`, sem chave de acesso ou sem mapping fica not ready.

## Dry-Run e Sync

O dry-run monta `MagazordFiscalEventPayload` e nao chama a Magazord. O sync manual chama `MagazordFiscalEventsClient` com fake transport nos testes e registra `SyncLog`.

Se o evento ja foi sincronizado e `force=false`, o resultado e `SKIPPED`. A chave de idempotencia de sync e `INVOICE_CANCELLATION_SYNC + accountId + cancellationEventId`.

## Segurança

Payload, erro e resposta nao retornam token, segredo, header de autorizacao nem XML inteiro. Motivo fiscal e truncado e qualquer XML acidental e substituido por marcador seguro.

## Endpoints

```bash
curl -X POST http://localhost:3000/admin/fiscal-events/{accountId}/prepare \
  -H "Content-Type: application/json" \
  -d "{\"event\":{\"id\":\"cancel-1\",\"blingInvoiceId\":\"bling-inv-1\",\"chaveAcesso\":\"35191111111111111111550010000001234567890123\",\"status\":\"cancelada\",\"motivo\":\"Cancelamento homologado\",\"dataEvento\":\"2026-05-18T10:00:00Z\"}}"

curl http://localhost:3000/admin/fiscal-events/{accountId}

curl http://localhost:3000/admin/fiscal-events/{accountId}/{cancellationEventId}/readiness

curl -X POST http://localhost:3000/admin/fiscal-events/{accountId}/{cancellationEventId}/dry-run-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"

curl -X POST http://localhost:3000/admin/fiscal-events/{accountId}/{cancellationEventId}/sync-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"
```

## Limites

Sem cancelamento real no Bling, sem emissao de NF-e, sem faturamento automatico, sem polling, sem webhooks reais, sem logistica, sem rastreio e sem entrega.
