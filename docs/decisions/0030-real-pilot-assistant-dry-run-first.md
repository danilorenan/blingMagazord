# ADR 0030: Real Pilot Assistant Dry-Run First

## Status

Accepted

## Contexto

Depois do `PilotRun`, ainda havia risco operacional: operadores poderiam esquecer allowlist, pular dry-run, habilitar flags cedo demais ou misturar placeholders com secrets reais.

## Decisao

Criamos um assistant operacional que guia apenas `DRY_RUN_ONLY`. Ele gera preview, recomenda env com placeholders, cria PilotRun seco, executa sequencia segura de dry-run e gera relatorio de prontidao para uma etapa futura `REAL_CONTROLLED`.

## Racional

- Dry-run vem antes de real controlled para reduzir risco de escrita acidental.
- O assistant nao altera `.env` automaticamente porque mudancas de flag real devem ser revisadas localmente.
- Steps reais sao rejeitados nesta etapa para manter a fronteira de seguranca.
- Placeholders evitam vazamento de credenciais no chat, docs ou respostas.
- Sync em massa continua fora do escopo porque o piloto deve ficar limitado a uma conta, poucos SKUs, um pedido e uma nota.

## Fora de Escopo

- Ligar `REAL_PILOT_ENABLED`.
- Ligar `BLING_REAL_SYNC_ENABLED` ou `MAGAZORD_REAL_SYNC_ENABLED`.
- Escrever no Bling ou na Magazord.
- Polling agressivo, webhooks, logistica, rastreio ou entrega.
