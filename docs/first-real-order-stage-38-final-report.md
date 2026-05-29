# Stage 38 Final Report

## Resultado

A primeira venda real unitaria Magazord -> Bling foi criada, verificada e reconciliada localmente.

- Pedido Magazord: `0012605146661`
- `numeroLoja`: `MAGAZORD-0012605146661`
- Bling order id: `25902929271`
- Numero visual Bling: `46580`
- Total: `226.07`
- `OrderMapping.status`: `IMPORTED_TO_BLING`
- `OrderMapping.blingOrderId`: `25902929271`
- `PilotRunStep REAL_SYNC_ORDER_TO_BLING`: `PASSED`
- Action registrada: `LINKED_AFTER_PROVIDER_SUCCESS`

Nenhuma nota fiscal, evento fiscal, catalogo, estoque, preco, logistica, polling, Magazord write ou sync em massa fez parte desta etapa.

## Contato Bling

A venda foi bloqueada corretamente enquanto o contato nao existia no Bling. A etapa controlada de contato exigiu allowlist, confirmacao forte e idempotencia por documento.

O contato foi tratado antes da venda. Se o contato ja existir em uma proxima tentativa, o fluxo deve retornar `SKIPPED`/`FOUND` e nao criar duplicado.

Comandos read-only uteis:

```bash
curl http://localhost:3000/admin/real-order-pilot/{accountId}/magazord-orders/{magazordOrderId}/bling-contact-preview \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"

curl http://localhost:3000/admin/real-order-pilot/{accountId}/magazord-orders/{magazordOrderId}/bling-contact-verification \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

## Venda E Reconciliacao

A venda real foi criada no provider, mas uma falha pos-POST impediu o retorno normal do endpoint na primeira passagem. A reconciliacao local confirmou:

- `foundByNumeroLoja=true`
- `foundById=true`
- `idMatchesLocal=true`
- `numeroLojaMatchesExpected=true`

Depois disso, o parser/handler de resposta do POST `/Api/v3/pedidos/vendas` foi corrigido para aceitar formatos envelopados e para fazer lookup read-only por `numeroLoja` quando o provider retorna sucesso sem `id` direto.

## Anti-Duplicidade

O lookup idempotente por `numeroLoja` aceita somente match exato. Lista ampla do provider, primeiro item da lista, `contains` ou `startsWith` nao podem vincular pedido.

Para o pedido ja vinculado, qualquer nova execucao real deve bloquear com `ORDER_ALREADY_SYNCED_TO_BLING` ou equivalente seguro. Nao resetar `OrderMapping` ou `PilotRunStep` sem procedimento auditado, backup recente e decisao humana.

## Endpoint Consolidado

Use o novo relatorio final read-only:

```bash
curl http://localhost:3000/admin/real-order-pilot/{accountId}/magazord-orders/{magazordOrderId}/final-report \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Ele consolida:

- `OrderMapping`
- `PilotRunStep`
- verificacao Bling por `numeroLoja` e por id
- verificacao de contato
- payload final sanitizado
- blockers/warnings atuais
- estado das flags reais e polling
- evidencias de anti-duplicidade

O endpoint nao grava banco, nao chama POST/PUT/PATCH/DELETE, nao chama Magazord e nao altera `.env`.

## Flags Temporarias Usadas

Durante a execucao real unitaria, foram habilitadas manualmente apenas flags ligadas ao wizard, ao Real Order Pilot, ao Real Controlled de pedido e ao Bling real sync.

Depois do fechamento, volte para o modo bloqueado:

```env
BLING_REAL_SYNC_ENABLED=false
REAL_ORDER_PILOT_ALLOW_BLING_WRITE=false
REAL_ORDER_PILOT_ENABLED=false
REAL_CONTROLLED_ENABLEMENT_ENABLED=false
FIRST_REAL_ORDER_WIZARD_BLOCK_REAL_EXECUTION_BY_DEFAULT=true
MAGAZORD_REAL_SYNC_ENABLED=false
MAGAZORD_ORDER_POLLING_ENABLED=false
BLING_INVOICE_POLLING_ENABLED=false
REAL_CONTROLLED_BLOCK_CATALOG_REAL_SYNC_BY_DEFAULT=true
REAL_CONTROLLED_BLOCK_INVOICE_REAL_SYNC_BY_DEFAULT=true
REAL_CONTROLLED_BLOCK_FISCAL_EVENT_REAL_SYNC_BY_DEFAULT=true
```

Reinicie a aplicacao e confira status read-only:

```bash
curl http://localhost:3000/admin/real-order-pilot/status \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"

curl http://localhost:3000/admin/real-controlled/status \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

## Proximo Pedido Unitario

Para o proximo pedido, volte ao fluxo controlado:

1. Escolher exatamente um `MAGAZORD_ORDER_ID_PILOTO`.
2. Allowlistar conta, pedido, SKUs e documento do cliente.
3. Rodar leitura real por ID explicito.
4. Validar SKUs e mappings.
5. Rodar `bling-contact-preview`, `dry-run-bling-contact` e criar/upsertar contato somente se necessario.
6. Rodar `bling-payload-debug`.
7. Rodar dry-run de venda.
8. Promover somente o run unitario.
9. Executar exatamente uma venda real.
10. Reconciliar por `numeroLoja` exato e id.

Se o provider criar a entidade mas o pos-processamento falhar, nao reexecute. Use verificacoes read-only, confirme match exato, reconcilie localmente por procedimento auditado e so depois corrija o parser.

## Nunca Fazer

- Nao executar `execute-one-real-order` para pedido ja vinculado.
- Nao resetar mapping para tentar de novo sem backup e auditoria.
- Nao criar nota fiscal, evento fiscal, catalogo, preco, estoque ou logistica nesta trilha.
- Nao ativar polling ou sync em massa.
- Nao colar tokens, client secrets, refresh tokens, senha, chave admin real ou documentos completos em chat, docs ou logs.
