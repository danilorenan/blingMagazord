# 0015 - Controlled Real Magazord Homologation

## Status

Accepted

## Context

Depois de produto simples, variacoes, imagens, preco, estoque e jobs, o proximo risco e validar um SKU real na Magazord sem abrir sync acidental de catalogo inteiro.

## Decision

Adicionar uma camada de homologacao real controlada com `MagazordRealSyncGuardService` antes de qualquer escrita real. O guard exige feature flag, SKU allowlisted, conta allowlisted e confirmation phrase.

O real sync reutiliza os services de dominio existentes, para nao duplicar regras de idempotencia, payload, histories e SyncLog.

## Consequences

- Escrita real fica bloqueada por padrao.
- Um integrador pode testar um SKU especifico com credenciais locais reais.
- Dry-run-full e report viram o caminho seguro de diagnostico.
- Job automatico, sync em massa, pedidos, notas, logistica e rastreio permanecem fora.

## Rationale

SKU allowlist reduz blast radius. Confirmation phrase evita clique acidental. Payload de job/request nao carrega secrets. Real sync vem antes de pedidos porque catalogo precisa estar homologado antes de fluxo transacional.
