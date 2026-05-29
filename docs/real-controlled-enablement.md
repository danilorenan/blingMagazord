# Real Controlled Enablement

Esta etapa cria a ponte segura entre um `PilotRun` `DRY_RUN_ONLY` e um primeiro piloto `REAL_CONTROLLED` unitario. Ela nao liga flags automaticamente, nao altera `.env` e nao executa sync em massa.

## Principios

- `promotion-preview` e `promotion-checklist` sao read-only.
- `promote` cria um `PilotRun` derivado em `REAL_CONTROLLED`, mas nao executa step real.
- `execute-real` executa no maximo um step real por request.
- Os limites sao 1 SKU, 1 pedido, 1 invoice e 1 evento fiscal.
- Cada step real exige dry-run equivalente aprovado.
- Cada escrita real continua passando pelos guards especificos de Bling/Magazord e Real Pilot.
- Nenhuma resposta deve conter token, segredo, API key, hash, Authorization ou XML inteiro.

## Flags

```env
REAL_CONTROLLED_ENABLEMENT_ENABLED=false
REAL_CONTROLLED_ENABLEMENT_ADMIN_ENDPOINTS_ENABLED=true
REAL_CONTROLLED_REQUIRE_PROMOTION_PREVIEW=true
REAL_CONTROLLED_REQUIRE_CONFIRMATION=true
REAL_CONTROLLED_CONFIRMATION_PHRASE=I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC
REAL_CONTROLLED_MAX_SKUS=1
REAL_CONTROLLED_MAX_ORDERS=1
REAL_CONTROLLED_MAX_INVOICES=1
REAL_CONTROLLED_MAX_FISCAL_EVENTS=1
REAL_CONTROLLED_BLOCK_ORDER_REAL_SYNC_BY_DEFAULT=true
REAL_CONTROLLED_BLOCK_INVOICE_REAL_SYNC_BY_DEFAULT=true
```

Nao cole credenciais no chat. Configure segredos somente no `.env` local ou em endpoints admin seguros.

## Endpoints

- `GET /admin/real-controlled/status`
- `POST /admin/real-controlled/runs/{pilotRunId}/promotion-preview`
- `GET /admin/real-controlled/runs/{pilotRunId}/promotion-checklist`
- `POST /admin/real-controlled/runs/{pilotRunId}/promote`
- `POST /admin/real-controlled/runs/{pilotRunId}/steps/{stepKey}/execute-real`
- `GET /admin/real-controlled/runs/{pilotRunId}/post-execution-report`
- `POST /admin/real-controlled/runs/{pilotRunId}/freeze`
- `POST /admin/real-controlled/runs/{pilotRunId}/abort-real-controlled`

## Ordem Recomendada

1. Finalize o `PilotRun` `DRY_RUN_ONLY`.
2. Rode `promotion-preview`.
3. Rode `promotion-checklist`.
4. Revise `.env` localmente usando placeholders.
5. Promova para `REAL_CONTROLLED` apenas com confirmation phrase.
6. Execute somente um step real allowlisted.
7. Gere `post-execution-report`.
8. Rode observability e reconciliation.

## Exemplos

```bash
curl http://localhost:3000/admin/real-controlled/status \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"

curl -X POST http://localhost:3000/admin/real-controlled/runs/{pilotRunId}/promotion-preview \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{}"

curl http://localhost:3000/admin/real-controlled/runs/{pilotRunId}/promotion-checklist \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"

curl -X POST http://localhost:3000/admin/real-controlled/runs/{pilotRunId}/promote \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"confirmPromotion\":true,\"confirmationPhrase\":\"I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC\"}"

curl -X POST http://localhost:3000/admin/real-controlled/runs/{pilotRunId}/steps/REAL_SYNC_ORDER_TO_BLING/execute-real \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"confirmRealExecution\":true,\"confirmationPhrase\":\"I_UNDERSTAND_THIS_EXECUTES_REAL_CONTROLLED_SYNC\",\"force\":false}"
```

## Limites

Esta etapa nao implementa webhooks, polling real agressivo, faturamento, cancelamento real, logistica, rastreio, entrega ou sync em massa. Ela apenas cria a habilitacao manual e auditavel para uma acao real unitaria.

## Primeiro Pedido Real

A etapa 32 usa `REAL_SYNC_ORDER_TO_BLING` como primeira acao real elegivel. O endpoint de pedido valida readiness, allowlists e dry-run antes de delegar a execucao para esta camada.

## Uso pelo First Real Order Wizard

O wizard chama promotion preview/checklist/promote do Real Controlled Enablement, mas nao contorna seus bloqueios. `promote` nao executa passo real, e `execute-one-real-order` so prossegue se o PilotRun estiver `REAL_CONTROLLED` e todos os guards anteriores liberarem.

## Entrada Pela Preparação

`FirstRealOrderPrep` deve gerar o relatório `pre-real-execution-report` antes de qualquer promotion-preview ou promotion-checklist. Esse relatório comprova que o pedido foi lido/preparado, que o dry-run ocorreu e que nenhuma execução real foi feita.

## Entrada Pela First Real Order Operation

A operação assistida da Etapa 35 deve ser revisada antes de qualquer promoção futura. Ela não chama `promote` nem `execute-real`; apenas deixa o pedido e o dry-run prontos para avaliação.
