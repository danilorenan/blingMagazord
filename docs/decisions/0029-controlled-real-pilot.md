# ADR 0029: Piloto Real Controlado

## Status

Accepted

## Contexto

O middleware ja possui catalogo, pedidos, notas, eventos, jobs, polling controlado, homologacao real protegida, AdminAuth, observability, reconciliation e production readiness. Antes de qualquer uso real mais amplo, e necessario executar um piloto pequeno, auditavel e manual.

## Decisao

Criamos `PilotRun` e `PilotRunStep` para conduzir uma homologacao limitada. Cada passo e explicito, com preflight, dry-run, confirmacao, allowlist e relatorio final. Escritas reais continuam bloqueadas por padrao e dependem tambem dos guards de Bling/Magazord.

## Racional

- `PilotRun` existe antes de sync amplo para criar trilha auditavel.
- Steps manuais reduzem risco operacional e evitam loops automaticos perigosos.
- Dry-run obrigatorio evita escrita real sem preview.
- `confirmationPhrase` reduz acionamento acidental.
- Allowlists limitam blast radius a uma conta, poucos SKUs, um pedido e uma nota.
- Findings de reconciliation e status de observability devem ser avaliados antes e depois.
- Credenciais reais nunca devem ir para chat, docs, logs ou respostas.

## Fora de Escopo

- Sync em massa real.
- Webhooks reais.
- Polling agressivo.
- Emissao ou faturamento automatico.
- Cancelamento real no Bling.
- Logistica, rastreio e entrega.
- Painel frontend.
