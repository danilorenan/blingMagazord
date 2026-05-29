# CAME 251 Suborder Runtime Runbook

Este runbook fecha a Etapa 53 em modo seguro. Ele valida os endpoints de subpedido em runtime quando o Docker/app estiver disponivel e prepara o caminho para um pedido real futuro da CAME KIDS com deposito `251`.

Nenhum comando abaixo cria pedido, contato, nota, produto, evento fiscal ou logistica no Bling/Magazord. O unico POST permitido nesta etapa e opcional e cria apenas draft local `OrderSubMapping` no banco do middleware.

## Estado Atual

- CAME KIDS: deposito `251`, target atual `loja-real-oauth`, Bling conectada.
- DETERMINE: deposito `250`, target planejado `bling-determine`, pendente de conexao.
- MIMAR E AMAR: deposito `249`, target planejado `bling-mimar-e-amar`, pendente de conexao.
- Pedido piloto `0012605146661`: deposito `186`, Pavani/teste, nao e rota oficial de producao.
- Execucao real de subpedido segue bloqueada por `SUBORDER_REAL_EXECUTION_NOT_ENABLED`.

## Validacao De Ambiente

```powershell
docker compose up -d --build
curl.exe "http://localhost:3000/health"
npx prisma migrate status
```

Se Docker/Postgres nao estiverem ativos, pare a validacao runtime e registre bloqueio ambiental. Nao invente resultado.

## Variavel Local Para Admin Key

Use a chave apenas localmente. Nao cole secrets em logs, docs ou chat.

```powershell
$adminKey = "SUA_CHAVE_ADMIN"
$headers = @{ "x-admin-api-key" = $adminKey }
```

## Validar Pedido Piloto 186 Como Bloqueado

### Split Preview

```powershell
Invoke-RestMethod `
  -Uri "http://localhost:3000/admin/order-routing/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/split-preview" `
  -Headers $headers
```

Esperado:

- `depositId=186`
- `routingStatus=NOT_FOUND`
- `ORDER_ROUTING_NOT_CONFIGURED_FOR_DEPOSIT`
- `DEPOSIT_NOT_IN_OFFICIAL_INITIAL_ROUTES`
- `writesPerformed=false`

### Draft Preview

```powershell
Invoke-RestMethod `
  -Uri "http://localhost:3000/admin/order-sub-mappings/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/draft-preview" `
  -Headers $headers
```

Esperado:

- plano `BLOCKED` ou grupo bloqueado para deposito `186`
- target unresolved/sintetico se o modelo materializar bloqueados
- `writesPerformed=false`

### Listar OrderSubMappings

```powershell
Invoke-RestMethod `
  -Uri "http://localhost:3000/admin/order-sub-mappings/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661" `
  -Headers $headers
```

Esperado:

- lista vazia se nenhum draft local foi materializado
- ou `OrderSubMapping.status=BLOCKED` se o draft diagnostico ja existir
- `writesPerformed=false`

### Readiness Geral

```powershell
Invoke-RestMethod `
  -Uri "http://localhost:3000/admin/order-sub-mappings/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/readiness" `
  -Headers $headers
```

Esperado:

- `executionAllowed=false`
- `readyForRealExecution=false`
- blockers coerentes com deposito `186` nao oficial/nao configurado
- `writesPerformed=false`

## Opcional: Criar Draft Local BLOCKED Para O 186

Execute somente se for util materializar o diagnostico no banco local. Isso nao chama Bling nem Magazord.

```powershell
Invoke-RestMethod `
  -Method Post `
  -Uri "http://localhost:3000/admin/order-sub-mappings/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/create-drafts-from-split" `
  -Headers $headers `
  -ContentType "application/json" `
  -Body '{
    "confirmLocalDraftCreation": true,
    "confirmationPhrase": "I_UNDERSTAND_THIS_ONLY_CREATES_LOCAL_ORDER_SUBMAPPING_DRAFTS",
    "force": false
  }'
```

Esperado:

- `providerWritesPerformed=false`
- `writesPerformed=true` apenas para banco local
- draft `BLOCKED` para deposito `186`, ou `SKIPPED/EXISTS` se ja existir

Depois rode novamente:

- listagem de `OrderSubMappings`
- readiness geral
- readiness do subpedido, se houver `orderSubMappingId`
- `bling-payload-debug` do subpedido, se houver `orderSubMappingId`
- `execution-preview` do subpedido, se houver `orderSubMappingId`

## Validar Rota Bloqueada Execute-One-Suborder-Real

Use apenas se houver `orderSubMappingId` local. A rota deve permanecer bloqueada e nao deve chamar provider.

```powershell
Invoke-RestMethod `
  -Method Post `
  -Uri "http://localhost:3000/admin/order-sub-mappings/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/magazord-orders/0012605146661/suborders/ORDER_SUBMAPPING_ID/execute-one-suborder-real" `
  -Headers $headers `
  -ContentType "application/json" `
  -Body '{
    "confirmRealExecution": true,
    "confirmationPhrase": "I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_SUBORDER",
    "confirmSuborderOnly": true,
    "suborderConfirmationPhrase": "I_UNDERSTAND_ONLY_ITEMS_FROM_THIS_DEPOSIT_WILL_BE_SENT",
    "overrideWarnings": false,
    "acceptedWarnings": [],
    "warningAcceptancePhrase": "I_ACCEPT_SUBORDER_WARNINGS_FOR_ONE_ORDER",
    "force": false
  }'
```

Esperado:

- `success=false`
- `code=SUBORDER_REAL_EXECUTION_NOT_ENABLED`
- `writesPerformed=false`
- `providerWritesPerformed=false`

## Checklist Para Pedido Real Futuro CAME 251

Quando existir produto/pedido real CAME na MModa:

1. Confirmar no raw/canonical order que todos os itens CAME tem `deposito=251`.
2. Rodar `split-preview`.
3. Confirmar `depositId=251`.
4. Confirmar `targetBlingAccountSlug=loja-real-oauth`.
5. Confirmar `routingStatus=RESOLVED`.
6. Confirmar `blockers=[]`.
7. Confirmar `numeroLojaSuggested=MAGAZORD-{pedido}-DEP251`.
8. Rodar `draft-preview`.
9. Criar draft local `OrderSubMapping` somente se o preview estiver correto.
10. Rodar readiness geral e readiness por subpedido.
11. Rodar payload debug por subpedido.
12. Confirmar que `payloadPreview.itens` contem somente itens com deposito `251`.
13. Confirmar `ProductMapping` ou `ProductVariationMapping` para todos os SKUs na Bling CAME.
14. Confirmar contato do cliente na Bling CAME ou preparar etapa controlada de contato.
15. Confirmar frete, totais e politica de pagamento parcial.
16. Confirmar anti-duplicidade por `numeroLoja` exato na Bling alvo.
17. Somente depois planejar uma etapa futura para habilitar `execute-one-suborder-real`.

## Proibido Nesta Etapa

- `execute-one-real-order`
- `execute-real`
- `execute-one-suborder-real` real
- `upsert-one-real-contact`
- POST real no Bling
- POST/PUT/PATCH real na Magazord
- polling, sync em massa, catalogo, nota, evento fiscal ou logistica
- alterar `.env` automaticamente
