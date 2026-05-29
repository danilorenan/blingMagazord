# Real Order Pilot

## Objetivo

A etapa 32 prepara o primeiro fluxo real unitario `Magazord pedido -> Middleware -> Bling pedido`. Ela nao liga flags, nao altera `.env`, nao faz polling, nao faz sync em massa e nao executa escrita real por padrao.

## Fluxo Operacional

1. Criar ou escolher um `PilotRun`.
2. Rodar preflight e dry-runs do piloto.
3. Selecionar explicitamente `MAGAZORD_ORDER_ID_PILOTO`.
4. Fazer preview protegido do pedido.
5. Preparar o pedido localmente com `MANUAL_PAYLOAD` ou leitura Magazord protegida.
6. Validar readiness de cliente, endereco, itens, totais e mapeamentos de SKU.
7. Rodar dry-run Bling e registrar `DRY_RUN_ORDER_TO_BLING`.
8. Rodar promotion preview/checklist do Real Controlled.
9. Habilitar flags locais manualmente, somente depois de revisar blockers.
10. Executar `execute-real-bling` uma unica vez com confirmation phrase.
11. Conferir o pedido no painel do Bling.
12. Marcar verificacao manual e gerar relatorio.

## Modos

- `READ_REAL_MAGAZORD`: le um pedido real por ID explicito. Exige `REAL_ORDER_PILOT_ALLOW_MAGAZORD_READ=true`, conta/pedido allowlisted e credenciais locais.
- `MANUAL_PAYLOAD`: prepara um payload fornecido localmente no endpoint admin. E o modo usado em testes, sem chamada externa.

## Flags

Defaults seguros:

```env
REAL_ORDER_PILOT_ENABLED=false
REAL_ORDER_PILOT_ALLOW_MAGAZORD_READ=false
REAL_ORDER_PILOT_ALLOW_BLING_WRITE=false
REAL_ORDER_PILOT_BLOCK_EXECUTION_BY_DEFAULT=true
REAL_ORDER_PILOT_MAX_ORDERS=1
REAL_ORDER_PILOT_MAX_ITEMS=20
REAL_ORDER_PILOT_CONFIRMATION_PHRASE=I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER
```

Para execucao real controlada, o operador tambem precisa configurar manualmente allowlists:

```env
REAL_ORDER_PILOT_ALLOWED_ACCOUNT_SLUGS=loja-real-oauth
REAL_ORDER_PILOT_ALLOWED_MAGAZORD_ORDER_IDS=MAGAZORD_ORDER_ID_PILOTO
REAL_ORDER_PILOT_ALLOWED_SKUS=SKU_PILOTO
```

## Endpoints

```bash
curl http://localhost:3000/admin/real-order-pilot/status \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"

curl -X POST http://localhost:3000/admin/real-order-pilot/{accountId}/magazord-orders/preview \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"magazordOrderId\":\"MAGAZORD_ORDER_ID_PILOTO\"}"

curl -X POST http://localhost:3000/admin/real-order-pilot/{accountId}/magazord-orders/prepare-local \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"magazordOrderId\":\"MAGAZORD_ORDER_ID_PILOTO\",\"source\":\"MANUAL_PAYLOAD\",\"order\":{}}"

curl http://localhost:3000/admin/real-order-pilot/{accountId}/magazord-orders/{magazordOrderId}/readiness \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"

curl -X POST http://localhost:3000/admin/real-order-pilot/{accountId}/magazord-orders/{magazordOrderId}/dry-run-bling \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"pilotRunId\":\"PILOT_RUN_ID\",\"force\":false}"

curl -X POST http://localhost:3000/admin/real-order-pilot/{accountId}/magazord-orders/{magazordOrderId}/real-execution-preview \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"pilotRunId\":\"PILOT_RUN_ID\"}"

curl -X POST http://localhost:3000/admin/real-order-pilot/{accountId}/magazord-orders/{magazordOrderId}/execute-real-bling \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"pilotRunId\":\"PILOT_RUN_ID\",\"confirmRealOrderPilot\":true,\"confirmationPhrase\":\"I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER\",\"force\":false}"
```

Se a readiness retornar `CUSTOMER_DOCUMENT_MISSING` ou `PAYMENT_NOT_PREPARED_IN_MAPPING`, a execucao real exige aceite explicito no body:

```json
{
  "overrideWarnings": true,
  "acceptedWarnings": ["CUSTOMER_DOCUMENT_MISSING", "PAYMENT_NOT_PREPARED_IN_MAPPING"],
  "warningAcceptancePhrase": "I_ACCEPT_CUSTOMER_PAYMENT_WARNINGS_FOR_ONE_ORDER"
}
```

## Seguranca

Nunca coloque no chat tokens, senhas, client secrets, API keys, refresh tokens ou encryption keys. As respostas mascaram tokens, secrets, XML e PII basica. A etapa nao implementa catalogo real, nota fiscal real, evento fiscal real, webhooks, logistica, rastreio ou entrega.

## Wizard operacional

O First Real Order Wizard usa os endpoints tecnicos do Real Order Pilot para preview, preparo local, readiness, dry-run, execution-preview, execute-real e manual-verify. O wizard adiciona estado persistido, checklist e relatorio final para reduzir erro humano no primeiro pedido real.

## Preparação Antes do Real Order Pilot

Antes de habilitar escrita real no Bling, use `docs/first-real-order-prep.md`. A preparação lê um único pedido Magazord por ID, confere SKUs/mappings e roda o dry-run Bling. O `RealOrderPilot` continua responsável pelos bloqueios de execução real futura.

## First Real Order Operation

A Etapa 35 adiciona um fluxo operacional sobre a prep para ler/analisar um pedido, validar mappings e rodar dry-run com relatório consolidado. O `execute-real-bling` permanece fora do escopo.
