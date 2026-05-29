# First Real Order Wizard

## Objetivo

O First Real Order Wizard guia o operador no primeiro pedido real unitario Magazord -> Middleware -> Bling. Ele coordena os modulos das etapas 29 a 32, mas continua bloqueado por padrao e nao liga flags automaticamente.

## Fluxo operacional

1. Criar uma sessao para exatamente uma conta, um pedido Magazord e poucos SKUs.
2. Fazer preview do pedido usando `MANUAL_PAYLOAD` ou `READ_REAL_MAGAZORD` quando liberado localmente.
3. Conferir o checklist de mapeamento de SKU.
4. Preparar o pedido localmente.
5. Criar um `PilotRun` `DRY_RUN_ONLY`.
6. Rodar o dry-run Bling.
7. Ler `ready-for-real` e aplicar manualmente envs/allowlists somente no ambiente local.
8. Executar promotion preview/checklist e promover para `REAL_CONTROLLED`.
9. Rodar execution preview.
10. Executar um unico pedido real somente quando todas as flags e guards permitirem.
11. Conferir o pedido no painel Bling e marcar manual verification.
12. Gerar o final report, congelar ou abortar a sessao se necessario.

## Modos de preview

`MANUAL_PAYLOAD` aceita um payload informado localmente no endpoint admin e nunca chama a Magazord. Use esse modo para testes, homologacao seca e quando a leitura real ainda estiver bloqueada.

`READ_REAL_MAGAZORD` chama a leitura por ID explicito somente se as flags e allowlists do Real Order Pilot permitirem. Nao existe listagem ampla de pedidos nesta etapa.

## Segurança

O wizard nunca deve retornar token, segredo, hash de API key, XML inteiro, CPF/CNPJ/e-mail/telefone completos ou payload bruto sensivel. Respostas passam por sanitizacao e mascaramento de PII.

Execucao real exige:

- `FIRST_REAL_ORDER_WIZARD_ENABLED=true`
- `FIRST_REAL_ORDER_WIZARD_BLOCK_REAL_EXECUTION_BY_DEFAULT=false`
- `REAL_ORDER_PILOT_ENABLED=true`
- `REAL_ORDER_PILOT_ALLOW_BLING_WRITE=true`
- `REAL_CONTROLLED_ENABLEMENT_ENABLED=true`
- `BLING_REAL_SYNC_ENABLED=true`
- allowlist de conta, pedido e SKU
- dry-run registrado
- `PilotRun` promovido para `REAL_CONTROLLED`
- confirmation phrase correta

Nao altere `.env` via endpoint. Reinicie o app conscientemente apos qualquer mudanca local.

## Comandos curl

Status:

```bash
curl http://localhost:3000/admin/first-real-order-wizard/status \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Criar sessao:

```bash
curl -X POST http://localhost:3000/admin/first-real-order-wizard/sessions \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"accountId\":\"dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66\",\"magazordOrderId\":\"MAGAZORD_ORDER_ID_PILOTO\",\"allowedSkus\":[\"SKU_PILOTO\"],\"notes\":\"Primeiro pedido real controlado\"}"
```

Preview manual:

```bash
curl -X POST http://localhost:3000/admin/first-real-order-wizard/sessions/{sessionId}/preview-order \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"source\":\"MANUAL_PAYLOAD\",\"order\":{}}"
```

Checklist SKU:

```bash
curl http://localhost:3000/admin/first-real-order-wizard/sessions/{sessionId}/sku-mapping-checklist \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Prepare local:

```bash
curl -X POST http://localhost:3000/admin/first-real-order-wizard/sessions/{sessionId}/prepare-local \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"source\":\"MANUAL_PAYLOAD\",\"order\":{}}"
```

Create dry-run pilot:

```bash
curl -X POST http://localhost:3000/admin/first-real-order-wizard/sessions/{sessionId}/create-dry-run-pilot \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"name\":\"Primeiro pedido real controlado - DRY RUN\"}"
```

Run dry-run:

```bash
curl -X POST http://localhost:3000/admin/first-real-order-wizard/sessions/{sessionId}/run-dry-run \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"force\":false}"
```

Ready for real:

```bash
curl http://localhost:3000/admin/first-real-order-wizard/sessions/{sessionId}/ready-for-real \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Execute one real order:

```bash
curl -X POST http://localhost:3000/admin/first-real-order-wizard/sessions/{sessionId}/execute-one-real-order \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"confirmRealOrderPilot\":true,\"confirmationPhrase\":\"I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_ORDER\",\"force\":false}"
```

Final report:

```bash
curl http://localhost:3000/admin/first-real-order-wizard/sessions/{sessionId}/final-report \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

## Nunca fazer

- Nao colar credenciais no chat.
- Nao ligar sync em massa.
- Nao ligar polling automatico.
- Nao executar catalogo, nota fiscal, evento fiscal, logistica ou rastreio nesta etapa.
- Nao deixar flags reais ligadas depois do piloto sem decisao explicita.

## Uso Com First Real Order Prep

A Etapa 34 adiciona `/admin/first-real-order-prep/**` como camada operacional anterior ao wizard. Use ela para habilitar leitura real de um pedido por ID, detectar SKUs, validar mappings, criar a sessão wizard e rodar o dry-run. A promoção `REAL_CONTROLLED` e qualquer escrita real continuam fora da preparação.

## Uso Com First Real Order Operation

A Etapa 35 usa sessões do wizard para consolidar a operação do primeiro pedido até `prepare-and-dry-run`. O wizard continua sendo a trilha auditável; a operação apenas compõe os passos seguros.
