# Magazord Invoice Sync

Esta etapa envia de forma manual e controlada os dados fiscais ja preparados do Bling para a Magazord. Ela nao emite NF-e, nao fatura pedido, nao cria pedido, nao cancela nota, nao faz polling automatico e nao implementa logistica.

## Objetivo

O fluxo usa `InvoiceMapping` como estado local da NF-e, monta um `MagazordInvoicePayload`, permite dry-run seguro e executa sync manual mockavel para uma nota por vez.

## Preparar versus Enviar

`docs/bling-invoices-preparation.md` cobre a leitura e preparacao da nota Bling. Este fluxo parte de uma nota ja preparada e ready, entao apenas envia dados fiscais existentes para a Magazord.

## MagazordInvoicesClient

`MagazordInvoicesClient` usa `MagazordHttpClientFactory` e paths configuraveis:

- `MAGAZORD_INVOICES_PATH`
- `MAGAZORD_INVOICE_BY_ID_PATH`
- `MAGAZORD_INVOICE_BY_ACCESS_KEY_PATH`
- `MAGAZORD_ORDER_INVOICE_PATH`

O client tenta localizar a nota por chave de acesso antes de enviar. Se a nota ja existe na Magazord, o fluxo associa o id retornado e evita duplicidade.

## Payload Fiscal

O mapper `CanonicalInvoiceToMagazordInvoiceMapper` monta:

- `accessKey` / `chaveAcesso`
- `invoiceNumber` / `numero`
- `series` / `serie`
- datas fiscais
- `totalAmount`
- `xml` e `xmlHash`
- status fiscal
- referencias `blingInvoiceId`, `blingOrderId`, `magazordOrderId` e `invoiceMappingId`

O XML existe apenas no payload interno de envio. Dry-run e respostas padrao retornam `hasXml`, `xmlHash` e `xmlSize`, nunca o XML inteiro.

## Readiness

Uma nota fica pronta quando:

- possui chave de acesso com 44 digitos
- possui numero e serie
- esta `AUTHORIZED` ou `ISSUED`
- possui XML e `xmlHash`, quando `MAGAZORD_INVOICE_REQUIRE_XML=true`
- possui pedido relacionado, quando `MAGAZORD_INVOICE_REQUIRE_ORDER_MAPPING=true`
- nao esta cancelada, rejeitada ou denegada

## Dry-Run

```bash
curl -X POST http://localhost:3000/admin/invoices/{accountId}/mappings/bling-inv-1/dry-run-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"
```

O dry-run valida readiness e monta `payloadPreview` sem chamar a Magazord.

## Sync Manual

```bash
curl -X POST http://localhost:3000/admin/invoices/{accountId}/mappings/bling-inv-1/sync-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"
```

No sucesso, o service atualiza `InvoiceMapping.magazordInvoiceId`, `targetHash`, `lastSyncedAt` e `rawMagazordResponse` seguro.

## Idempotencia

O escopo e `INVOICE_MAGAZORD_SYNC`.

- chave principal: `accountId + blingInvoiceId`
- fallback conceitual: `accountId + accessKey`

Se `InvoiceMapping.magazordInvoiceId` ja existe e `force=false`, o sync retorna `SKIPPED`. `force=true` nao faz update destrutivo nesta etapa; update fiscal seguro fica para decisao futura.

## Erros

Erros de dados, como XML ausente, chave invalida, nota cancelada ou pedido nao relacionado quando obrigatorio, sao non-retryable. Erros externos 429/5xx da Magazord sao retryable pela classificacao do client HTTP.

## Endpoints

- `POST /admin/invoices/:accountId/mappings/:blingInvoiceId/dry-run-magazord`
- `POST /admin/invoices/:accountId/mappings/:blingInvoiceId/sync-magazord`
- `GET /admin/invoices/:accountId/mappings/:blingInvoiceId/magazord-payload-preview`
- `GET /admin/invoices/:accountId/mappings/:blingInvoiceId/readiness`

## Limitacoes

Sem emissao de NF-e, faturamento automatico, cancelamento fiscal, polling automatico, webhooks reais, logistica, rastreio ou entrega.

## Eventos Fiscais Separados

Cancelamento, rejeicao e denegacao agora sao tratados por `CancellationEvent` em fluxo separado. O envio normal de NF-e continua bloqueando notas canceladas/rejeitadas/denegadas; o status fiscal excepcional deve usar os endpoints de eventos fiscais.
