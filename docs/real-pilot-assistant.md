# Real Pilot Assistant

## Objetivo

A Etapa 29 criou a maquina do piloto real (`PilotRun`, steps, guards, abort e report). A Etapa 30 adiciona um copiloto operacional para usar essa maquina em modo `DRY_RUN_ONLY` com menos risco humano.

O assistant nao liga flags reais, nao altera `.env`, nao faz escrita real, nao executa sync em massa e nao chama APIs reais nos testes.

## Modo DRY_RUN_ONLY

Todos os endpoints operacionais desta etapa sao read-only ou dry-run. `REAL_CONTROLLED` aparece apenas como analise futura no relatorio `ready-for-real-controlled`; execucao real fica bloqueada.

## Endpoints

- `GET /admin/real-pilot-assistant/status`
- `POST /admin/real-pilot-assistant/setup-preview`
- `GET /admin/real-pilot-assistant/env-advice/:accountId`
- `POST /admin/real-pilot-assistant/create-dry-run`
- `POST /admin/real-pilot-assistant/runs/:pilotRunId/run-dry-sequence`
- `GET /admin/real-pilot-assistant/runs/:pilotRunId/ready-for-real-controlled`
- `GET /admin/real-pilot-assistant/operator-guide/:accountId`

Todos ficam sob `/admin` e sao protegidos por AdminAuth quando habilitado.

## Setup Preview

Valida conta, Bling OAuth local, readiness Magazord local, backup recente, production readiness, reconciliation e limites:

- ate 3 SKUs
- ate 1 pedido
- ate 1 nota
- ate 1 access key

`mode` deve ser `DRY_RUN_ONLY`.

## Env Advice

Retorna sugestoes com placeholders. Nao aplica nada automaticamente. Nesta etapa, recomenda manter:

```text
REAL_PILOT_ENABLED=false
BLING_REAL_SYNC_ENABLED=false
MAGAZORD_REAL_SYNC_ENABLED=false
```

## Create Dry Run

Cria `PilotRun` com `mode=DRY_RUN_ONLY`, allowlists informadas e steps padrao. Nao executa steps automaticamente.

## Run Dry Sequence

Executa apenas steps seguros. Steps reais sao rejeitados:

- `REAL_SYNC_CATALOG`
- `REAL_SYNC_ORDER_TO_BLING`
- `REAL_SYNC_INVOICE_TO_MAGAZORD`
- `OPTIONAL_FISCAL_EVENT_REAL_SYNC`

## Ready For Real Controlled

Analisa se o piloto seco esta limpo para preparar uma etapa futura. O endpoint retorna blockers, warnings, env sugerido com placeholders e alteracoes manuais necessarias. Ele nao habilita flags.

## Operator Guide

Retorna passos, comandos curl, criterios de parada, abort e report. Usa placeholders como `SUA_CHAVE_ADMIN`, `SKU_PILOTO`, `MAGAZORD_ORDER_ID_PILOTO`, `BLING_INVOICE_ID_PILOTO` e `ACCESS_KEY_PILOTO`.

## Exemplos

```bash
curl http://localhost:3000/admin/real-pilot-assistant/status \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"

curl -X POST http://localhost:3000/admin/real-pilot-assistant/setup-preview \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"accountId\":\"dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66\",\"mode\":\"DRY_RUN_ONLY\",\"allowedSkus\":[\"SKU_PILOTO\"],\"allowedMagazordOrderIds\":[\"MAGAZORD_ORDER_ID_PILOTO\"]}"

curl -X POST http://localhost:3000/admin/real-pilot-assistant/create-dry-run \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"accountId\":\"dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66\",\"name\":\"Piloto seco loja-real-oauth\",\"allowedSkus\":[\"SKU_PILOTO\"],\"allowedMagazordOrderIds\":[\"MAGAZORD_ORDER_ID_PILOTO\"]}"

curl -X POST http://localhost:3000/admin/real-pilot-assistant/runs/{pilotRunId}/run-dry-sequence \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"stopOnFirstFailure\":true}"

curl http://localhost:3000/admin/real-pilot-assistant/runs/{pilotRunId}/ready-for-real-controlled \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

## Checklist Operacional

1. Confirmar backup recente.
2. Confirmar Bling OAuth autorizado.
3. Confirmar Magazord readiness local.
4. Rodar setup-preview.
5. Criar PilotRun `DRY_RUN_ONLY`.
6. Rodar dry sequence.
7. Ler blockers/warnings.
8. Gerar ready report.
9. So preparar REAL_CONTROLLED em etapa futura, com revisao manual.

## Nunca Expor

Tokens, client secrets, senha, `Authorization`, API key/hash, `ENCRYPTION_KEY`, credenciais Magazord ou XML inteiro.

## Proxima Camada REAL_CONTROLLED

Para promocao auditada e execucao unitaria, use a camada `Real Controlled Enablement` descrita em `docs/real-controlled-enablement.md`.

## Real Order Pilot

Depois do assistente seco, o operador usa `/admin/real-order-pilot/**` para escolher um pedido por ID, preparar localmente, registrar dry-run Bling e revisar se o primeiro pedido real unitario pode ser executado.

## Relacao com First Real Order Wizard

O Real Pilot Assistant continua sendo o copiloto DRY_RUN_ONLY generico. O First Real Order Wizard aplica esse conceito ao primeiro pedido Magazord -> Bling, com sessao persistida e passos operacionais especificos para pedido.

## Complemento First Real Order Prep

O assistente continua útil para o piloto seco geral. Para o primeiro pedido real específico, use `FirstRealOrderPrep`, que adiciona leitura real por ID, análise de SKUs e criação de sessão wizard voltada ao pedido piloto.

## First Real Order Operation

A operação assistida da Etapa 35 transforma a prep em um roteiro operacional único para o pedido piloto: leitura por ID, análise, mappings, sessão e dry-run.
