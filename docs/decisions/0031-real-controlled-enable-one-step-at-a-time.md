# ADR 0031: REAL_CONTROLLED Um Passo Por Vez

## Decisao

Separar a habilitacao `REAL_CONTROLLED` do assistente `DRY_RUN_ONLY` e exigir preview, checklist, confirmation phrase, allowlists e guards antes de qualquer step real.

## Contexto

A etapa anterior criou o copiloto operacional para rodar o piloto seco. A proxima fronteira e permitir uma primeira acao real, mas ainda sem transformar o sistema em producao ou sync em massa.

## Consequencias

- `promotion-preview` nao altera estado.
- `promote` nao executa step real.
- `execute-real` aceita somente steps reais allowlisted e unitarios.
- `.env` nunca e alterado automaticamente.
- Flags categoriais continuam bloqueadas por default.
- Sync em massa, webhooks e logistica ficam fora.

## Motivos

- Reduzir erro humano antes da primeira escrita real.
- Preservar auditoria entre dry-run e real controlled.
- Manter a capacidade de pausar/abortar sem rollback automatico perigoso.
- Garantir que credenciais e payloads sensiveis nunca entrem em respostas, logs ou docs.
