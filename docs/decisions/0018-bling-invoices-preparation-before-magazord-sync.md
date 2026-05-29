# 0018 - Bling Invoices Preparation Before Magazord Sync

## Status

Accepted.

## Context

After Magazord orders can be prepared locally and sent to Bling, fiscal data becomes the next downstream state. Bling remains the source of truth for NF-e, XML, access key, fiscal status and invoice number. Magazord should receive that data later, but the middleware needs a safe local preparation layer first.

## Decision

We prepare Bling invoices locally before implementing any Magazord fiscal sync. `InvoiceMapping` is idempotent by `accountId + blingInvoiceId`, with `accountId + accessKey` as a fallback. XML is hashed with `xmlHash`; standard responses expose only summaries and never return full XML.

## Consequences

- Reprocessing the same invoice does not create duplicates.
- Invoices can be related to `OrderMapping` when `blingOrderId` or another order reference is available.
- Canceled, rejected or denied invoices are preserved locally but are not ready for normal Magazord fiscal sync.
- NF-e emission, billing, cancellation sync, Magazord invoice delivery and polling remain future stages.
