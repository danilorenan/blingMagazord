# 0019 - Magazord Invoice Sync After Invoice Preparation

## Status

Accepted.

## Context

Depois que uma NF-e do Bling e preparada localmente, a Magazord precisa receber dados fiscais como chave de acesso, XML, numero, serie e status. O middleware ja possui `InvoiceMapping`, `xmlHash` e readiness fiscal, entao o envio deve reutilizar esse estado em vez de reler ou emitir documentos.

## Decision

Implementamos sync fiscal manual e controlado de `InvoiceMapping` para a Magazord. O fluxo usa dry-run por padrao, `MagazordInvoicesClient`, idempotencia `INVOICE_MAGAZORD_SYNC` e bloqueia notas sem chave valida, XML obrigatorio ou status fiscal autorizado/emitido.

O XML pode compor o payload interno de envio, mas nao aparece inteiro em logs, erros ou respostas padrao.

## Consequences

- `InvoiceMapping.magazordInvoiceId` passa a impedir envio duplicado.
- A chave de acesso e o `xmlHash` viram referencias fortes de idempotencia fiscal.
- `force=true` nao faz update destrutivo na Magazord enquanto nao houver regra segura.
- Emissao de NF-e, faturamento, cancelamento fiscal, polling e logistica permanecem fora do escopo.
