# Piloto Real Controlado

## Objetivo

O piloto real controlado guia uma homologacao ponta a ponta com uma conta, poucos SKUs allowlisted, um pedido teste e uma nota teste. Ele cria auditoria por `PilotRun` e `PilotRunStep`, exige preflight, dry-run antes de escrita real, allowlists e `confirmationPhrase`.

Nada executa sync em massa, polling agressivo, webhook, emissao, faturamento, cancelamento real, logistica, rastreio ou entrega.

## PilotRun

`PilotRun` representa uma sessao de piloto. Ele guarda a conta, modo (`DRY_RUN_ONLY` ou `REAL_CONTROLLED`), allowlists, snapshot de preflight, status final e relatorio seguro.

`PilotRunStep` registra cada passo, status, resultado seguro, dry-run seguro e erros redigidos. Resultados nunca devem conter token, secret, API key, Authorization ou XML inteiro.

## Steps Padrao

1. `PRECHECK_ADMIN_AUTH`
2. `PRECHECK_BACKUP`
3. `PRECHECK_PRODUCTION_READINESS`
4. `PRECHECK_OBSERVABILITY`
5. `PRECHECK_RECONCILIATION`
6. `PRECHECK_ACCOUNT`
7. `DRY_RUN_CATALOG`
8. `REAL_SYNC_CATALOG`
9. `DRY_RUN_ORDER_TO_BLING`
10. `REAL_SYNC_ORDER_TO_BLING`
11. `MANUAL_VERIFY_ORDER_IN_BLING`
12. `READ_REAL_BLING_INVOICE`
13. `PREPARE_INVOICE`
14. `DRY_RUN_INVOICE_TO_MAGAZORD`
15. `REAL_SYNC_INVOICE_TO_MAGAZORD`
16. `MANUAL_VERIFY_INVOICE_IN_MAGAZORD`
17. `OPTIONAL_FISCAL_EVENT_DRY_RUN`
18. `OPTIONAL_FISCAL_EVENT_REAL_SYNC`
19. `FINAL_RECONCILIATION`
20. `FINAL_REPORT`

Passos reais ficam bloqueados por padrao. Eles tambem dependem dos guards especificos de Bling/Magazord ja existentes.

## Preflight

O preflight compoe production readiness, observability, reconciliation, AdminAuth, backup readiness, conta ativa e homologacao Bling/Magazord. Se houver blockers criticos, o piloto nao deve avancar para escrita real.

## Dry-Run Obrigatorio

Quando `REAL_PILOT_REQUIRE_DRY_RUN_BEFORE_WRITE=true`, um passo real exige que o dry-run correspondente esteja `PASSED`. Isso evita escrita real sem preview validado.

## Confirmacao

Passos reais exigem a frase:

```text
I_UNDERSTAND_THIS_IS_A_REAL_PILOT
```

Body esperado:

```json
{
  "confirmRealPilot": true,
  "confirmationPhrase": "I_UNDERSTAND_THIS_IS_A_REAL_PILOT",
  "force": false
}
```

## Allowlists

Configure allowlists via ENV e no `PilotRun`:

- `REAL_PILOT_ALLOWED_ACCOUNT_SLUGS`
- `REAL_PILOT_ALLOWED_SKUS`
- `REAL_PILOT_ALLOWED_MAGAZORD_ORDER_IDS`
- `REAL_PILOT_ALLOWED_BLING_INVOICE_IDS`
- `REAL_PILOT_ALLOWED_ACCESS_KEYS`

O piloto limita por padrao 3 SKUs, 1 pedido, 1 nota e 1 evento fiscal.

## Assistant DRY_RUN_ONLY

A etapa seguinte adiciona `/admin/real-pilot-assistant/**` para montar o primeiro piloto seco com menor risco. Use o assistant para `setup-preview`, criacao de `PilotRun` `DRY_RUN_ONLY`, sequencia de dry-run e relatorio `ready-for-real-controlled`. O assistant nao habilita flags e nao executa escrita real.

## Fluxo Recomendado

1. Verificar `/admin/production-readiness/status`.
2. Verificar `/admin/observability/status`.
3. Verificar `/admin/reconciliation/report`.
4. Criar `PilotRun` em `DRY_RUN_ONLY`.
5. Rodar preflight.
6. Rodar `DRY_RUN_ORDER_TO_BLING`.
7. Revisar payload/readiness.
8. Se for permitido localmente, trocar para fluxo controlado com flags reais e allowlists.
9. Executar um passo real por vez com confirmacao.
10. Marcar verificacoes manuais.
11. Rodar `FINAL_RECONCILIATION`.
12. Gerar relatorio.

## Abortar e Completar

Use `POST /admin/real-pilot/runs/:pilotRunId/abort` para interromper. Depois de abortado, novos steps sao bloqueados.

Use `POST /admin/real-pilot/runs/:pilotRunId/complete` somente quando os steps obrigatorios estiverem aprovados ou explicitamente pulados conforme regra do piloto.

## Exemplos Curl

```bash
curl http://localhost:3000/admin/real-pilot/status \
  -H "x-admin-api-key: SUA_CHAVE"

curl -X POST http://localhost:3000/admin/real-pilot/runs \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE" \
  -d "{\"accountId\":\"{accountId}\",\"name\":\"Piloto pedido teste\",\"mode\":\"DRY_RUN_ONLY\",\"allowedSkus\":[\"SKU-TESTE-1\"],\"allowedMagazordOrderIds\":[\"mag-order-1\"]}"

curl -X POST http://localhost:3000/admin/real-pilot/runs/{pilotRunId}/preflight \
  -H "x-admin-api-key: SUA_CHAVE"

curl -X POST http://localhost:3000/admin/real-pilot/runs/{pilotRunId}/steps/DRY_RUN_ORDER_TO_BLING/dry-run \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE" \
  -d "{}"

curl -X POST http://localhost:3000/admin/real-pilot/runs/{pilotRunId}/steps/REAL_SYNC_ORDER_TO_BLING/execute \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE" \
  -d "{\"confirmRealPilot\":true,\"confirmationPhrase\":\"I_UNDERSTAND_THIS_IS_A_REAL_PILOT\",\"force\":false}"

curl http://localhost:3000/admin/real-pilot/runs/{pilotRunId}/report \
  -H "x-admin-api-key: SUA_CHAVE"
```

## Riscos

- Uma flag real ligada fora de allowlist deve bloquear.
- Backup antigo deve bloquear quando exigido.
- Reconciliation com criticos deve bloquear quando exigido.
- Nunca cole credenciais, tokens, API keys ou XML inteiro no chat.
- Nunca commite `.env` com credenciais reais.

## REAL_CONTROLLED

`REAL_CONTROLLED` possui uma camada propria em `docs/real-controlled-enablement.md`. O dry-run continua obrigatorio e a promocao nao executa escrita real.

## Primeiro Pedido Real

A etapa 32 usa o `PilotRun` para registrar o dry-run de `DRY_RUN_ORDER_TO_BLING`, delegar `REAL_SYNC_ORDER_TO_BLING` somente por `RealControlledExecutionService` e marcar `MANUAL_VERIFY_ORDER_IN_BLING` depois da conferencia manual no Bling.

## Wizard operacional

A etapa 33 adiciona `FirstRealOrderWizardSession` para conduzir o primeiro pedido real unitario. O wizard usa `PilotRun` apenas depois do preview e do checklist de mapeamento, criando um `DRY_RUN_ONLY` e exigindo promocao controlada antes de qualquer escrita real.

## Preparação do Primeiro Pedido Real

O primeiro pedido real deve passar por `FirstRealOrderPrep` antes de qualquer promoção ou execução. O módulo cria ou reutiliza a trilha `DRY_RUN_ONLY`, valida o pedido por ID explícito e gera relatório de pré-execução sem chamar escrita real.

## Operação do Primeiro Pedido Real

A Etapa 35 conclui a preparação operacional do primeiro pedido real até dry-run. Ela gera plano, valida mappings e produz relatório, sem promover `REAL_CONTROLLED`.
