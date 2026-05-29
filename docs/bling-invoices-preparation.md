# Bling Invoices Preparation

This stage reads and prepares Bling NF-e data inside the middleware. It does not issue invoices, bill orders, send XML/access keys to Magazord, run automatic polling, or handle logistics.

## Goal

The goal is to normalize Bling invoice data into a local `CanonicalInvoice`, persist an idempotent `InvoiceMapping`, relate it to `OrderMapping` when possible, and expose readiness for a future Bling -> Middleware -> Magazord fiscal sync.

## CanonicalInvoice

`CanonicalInvoice` captures:

- `externalSource = BLING`
- `externalId`
- optional `blingOrderId`, `magazordOrderId` or `orderExternalId`
- `accessKey`
- `invoiceNumber` and `series`
- `status` and `fiscalStatus`
- `issueDate`, `authorizedAt`, `canceledAt`
- `xml`, `xmlHash`
- `totalAmount`
- raw payload, saved with sensitive fields redacted

Status values are normalized to `ISSUED`, `AUTHORIZED`, `CANCELED`, `REJECTED`, `DENIED`, `PROCESSING` or `UNKNOWN`.

## InvoiceMapping

`InvoiceMapping` is the local audit and idempotency record for fiscal data. It stores the Bling invoice id, access key, invoice number/series, fiscal status, XML hash, optional XML, source/target hashes and the optional `OrderMapping` relation.

Idempotency uses:

- `accountId + blingInvoiceId`
- fallback `accountId + accessKey`

Reprocessing the same invoice updates the existing mapping instead of creating duplicates.

## XML Safety

XML may be persisted locally for future sync, but standard endpoints return only a summary:

- `hasXml`
- `xmlHash`
- `size`
- first tag / redacted preview

Logs and errors must not include the full XML.

## Readiness

`readyForMagazordInvoiceSync` is true only when the invoice:

- is `AUTHORIZED` or `ISSUED`
- has a 44-digit access key
- has invoice number and series
- has XML and `xmlHash`
- is not canceled, rejected or denied

Missing order relation is a warning because some Bling payloads may not include enough order reference data.

## Endpoints

- `POST /admin/bling/invoices/:accountId/prepare`
- `GET /admin/invoices/:accountId/mappings`
- `GET /admin/invoices/:accountId/mappings/:blingInvoiceId`
- `GET /admin/invoices/:accountId/mappings/:blingInvoiceId/readiness`
- `GET /admin/invoices/:accountId/mappings/:blingInvoiceId/xml-summary`
- `GET /admin/bling/invoices/:accountId/:blingInvoiceId`
- `GET /admin/bling/invoices/:accountId/:blingInvoiceId/xml`

## Examples

```bash
curl -X POST http://localhost:3000/admin/bling/invoices/{accountId}/prepare \
  -H "Content-Type: application/json" \
  -d "{\"invoice\":{\"id\":\"bling-inv-1\",\"numero\":\"123\",\"serie\":\"1\",\"chaveAcesso\":\"35191111111111111111550010000001234567890123\",\"status\":\"autorizada\",\"pedidoId\":\"bling-order-1\",\"xml\":\"<nfeProc><NFe><infNFe Id=\\\"NFe35191111111111111111550010000001234567890123\\\"></infNFe></NFe></nfeProc>\",\"valorNota\":99.9}}"

curl http://localhost:3000/admin/invoices/{accountId}/mappings

curl http://localhost:3000/admin/invoices/{accountId}/mappings/bling-inv-1/readiness

curl http://localhost:3000/admin/invoices/{accountId}/mappings/bling-inv-1/xml-summary
```

## Limitations

The following stage adds controlled/manual sending of prepared invoice data to Magazord through dry-run and sync endpoints. This preparation stage still does not emit NF-e, bill orders, process fiscal cancellations, poll Bling automatically, or implement logistics/tracking/delivery.

## Alimentação por Polling

A preparação de notas agora pode ser alimentada por polling controlado do Bling. O polling apenas enfileira preparação; a idempotência continua em `InvoiceMapping` por `blingInvoiceId` ou chave de acesso. XML grande é protegido antes de entrar em payload de job.
