# Multi-Bling Routing

## Visao Geral

O modelo alvo e:

`1 Magazord mmoda/site central -> N lojas/lojistas -> N contas Bling`

Cada pedido Magazord precisa ser roteado para exatamente uma conta Bling antes de qualquer venda real. A Etapa 40 adiciona uma base read-only e bloqueada por default para resolver esse destino, sem executar escrita real.

## Auditoria Da Arquitetura Atual

O projeto ja suporta multiplas Blings conceitualmente porque `IntegrationAccount` armazena credenciais Bling por conta, OAuth por conta e relacoes de mapping por `accountId`.

Pontos confirmados:

- `ProductMapping` tem `@@unique([accountId, sku])`.
- `ProductVariationMapping` tem `@@unique([accountId, variationSku])`.
- `OrderMapping` tem `@@unique([accountId, magazordOrderId])`.
- `InvoiceMapping` e `SyncLog` tambem carregam `accountId`.
- `PilotRun` e allowlists operam por `accountId`/slug e entidades allowlisted.

Limite arquitetural atual:

- Hoje `IntegrationAccount` mistura a conta de origem Magazord e a conta alvo Bling. Isso funcionou para o primeiro piloto, mas para N Blings o fluxo precisa distinguir `sourceMagazordAccountId` de `targetBlingAccountId`.
- Enquanto essa separacao nao existir no banco, a primeira camada de roteamento usa regras em config/settings e bloqueia a execucao real quando o alvo resolvido diverge do `accountId` explicito.

Riscos sem roteamento:

- Um pedido pode ser enviado para a Bling errada se o operador passar o `accountId` errado.
- Dois lojistas podem ter o mesmo SKU; isso e seguro somente porque ProductMapping e VariationMapping sao por `accountId`.
- Dois lojistas podem ter o mesmo `magazordOrderId`; hoje isso e seguro por `accountId`, mas o desenho futuro deve explicitar `sourceMagazordAccountId + targetBlingAccountId + magazordOrderId`.
- Idempotencia por `numeroLoja` deve consultar sempre a Bling alvo resolvida, nunca uma conta global.

## Configuracao Inicial

Por default:

```env
ORDER_ROUTING_REQUIRED=false
ORDER_ROUTING_RULES_JSON=[]
```

Para piloto multi-Bling, habilite manualmente depois de configurar regras e contas:

```env
ORDER_ROUTING_REQUIRED=true
```

Exemplo de regra JSON sem segredo:

```json
[
  {
    "id": "loja-1-por-campo",
    "name": "Loja 1 por campo lojaId",
    "isActive": true,
    "matchType": "RAW_FIELD_EQUALS",
    "rawFieldPath": "data.lojaId",
    "expectedValue": "LOJA_1",
    "targetBlingAccountSlug": "bling-loja-1",
    "priority": 1,
    "stopProcessing": true
  }
]
```

As regras tambem podem ficar em `IntegrationAccount.settings.orderRouting.rules` da conta Magazord central, desde que nao contenham segredo.

## Etapas 43/44: Roteamento Por Deposito Magazord

A regra de negocio validada para as tres primeiras Blings e o codigo de deposito da Magazord no nivel dos itens:

- CAME KIDS: deposito `251`, Bling conectada atualmente como `loja-real-oauth`.
- DETERMINE: deposito `250`, Bling pendente como placeholder `bling-determine`.
- MIMAR E AMAR: deposito `249`, Bling pendente como placeholder `bling-mimar-e-amar`.

O campo principal e:

```text
arrayPedidoRastreio[*].pedidoItem[*].deposito
```

`depositoNome` deve ser usado somente como evidencia humana auxiliar. A chave confiavel e o id/codigo do deposito. Nao use nome textual de lojista, cliente final, CPF/CNPJ, email ou endereco para roteamento.

O deposito `186` / Pavani Calcados observado no pedido piloto `0012605146661` era dado de teste ja existente na Magazord e nao deve virar regra de producao.

Exemplo seguro de `ORDER_ROUTING_RULES_JSON`:

```json
[
  {
    "id": "came-kids-deposito-251",
    "name": "CAME KIDS por deposito 251",
    "isActive": true,
    "matchType": "ALL_ITEMS_FIELD_EQUALS",
    "rawFieldPath": "arrayPedidoRastreio[*].pedidoItem[*].deposito",
    "expectedValue": "251",
    "targetBlingAccountSlug": "loja-real-oauth",
    "priority": 100,
    "stopProcessing": true
  },
  {
    "id": "determine-deposito-250",
    "name": "DETERMINE por deposito 250",
    "isActive": true,
    "matchType": "ALL_ITEMS_FIELD_EQUALS",
    "rawFieldPath": "arrayPedidoRastreio[*].pedidoItem[*].deposito",
    "expectedValue": "250",
    "targetBlingAccountSlug": "bling-determine",
    "priority": 100,
    "stopProcessing": true
  },
  {
    "id": "mimar-e-amar-deposito-249",
    "name": "MIMAR E AMAR por deposito 249",
    "isActive": true,
    "matchType": "ALL_ITEMS_FIELD_EQUALS",
    "rawFieldPath": "arrayPedidoRastreio[*].pedidoItem[*].deposito",
    "expectedValue": "249",
    "targetBlingAccountSlug": "bling-mimar-e-amar",
    "priority": 100,
    "stopProcessing": true
  }
]
```

`loja-real-oauth` e o slug operacional atual da Bling conectada para CAME KIDS. Antes de producao ampla, confirme se esse sera o slug final da loja.

Se o raw payload salvo estiver envelopado em `data`, teste o preview com:

```text
data.arrayPedidoRastreio[*].pedidoItem[*].deposito
```

O `routing-debug` agora inclui `itemRoutingConsistency`:

- `CONSISTENT`: todos os itens possuem o mesmo deposito.
- `MIXED`: itens possuem depositos diferentes; execucao real deve bloquear com `MIXED_DEPOSIT_ROUTING`.
- `UNKNOWN`: nenhum deposito foi encontrado nos itens; com `ORDER_ROUTING_REQUIRED=true`, o pedido deve bloquear.

Para preview de regra por deposito:

```bash
curl -X POST http://localhost:3000/admin/order-routing/rules/preview \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"sourceAccountId\":\"SOURCE_MAGAZORD_ACCOUNT_ID\",\"magazordOrderId\":\"MAGAZORD_ORDER_ID_PILOTO\",\"rule\":{\"name\":\"CAME KIDS por deposito 251\",\"matchType\":\"ALL_ITEMS_FIELD_EQUALS\",\"rawFieldPath\":\"data.arrayPedidoRastreio[*].pedidoItem[*].deposito\",\"expectedValue\":\"251\",\"targetBlingAccountSlug\":\"bling-came-kids\",\"priority\":100}}"
```

O retorno deve mostrar `extractedValuesPreview`, `distinctValues`, `allMatched`, `anyMatched`, `detectedDepositoIds`, `detectedDepositoNomes`, `itemCount` e `writesPerformed=false`.

Enquanto DETERMINE e MIMAR E AMAR nao estiverem cadastradas/autorizadas, `config-status` deve mostrar `DETERMINE_NOT_CONNECTED`, `MIMAR_E_AMAR_NOT_CONNECTED` e `TARGET_BLING_ACCOUNT_NOT_CONFIGURED`. Com `ORDER_ROUTING_REQUIRED=false`, isso fica como warning operacional; com `ORDER_ROUTING_REQUIRED=true`, alvo inexistente/inativo vira blocker.

## Etapa 46: Split Read-Only Por Deposito

Um pedido Magazord pode conter itens de mais de uma loja/deposito. Nesse caso, o middleware nao deve enviar o pedido inteiro para uma unica Bling. Antes de qualquer sync real multi-Bling, use o preview read-only:

```bash
curl http://localhost:3000/admin/order-routing/SOURCE_MAGAZORD_ACCOUNT_ID/magazord-orders/MAGAZORD_ORDER_ID_PILOTO/split-preview \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Endpoint equivalente dentro do piloto:

```bash
curl http://localhost:3000/admin/real-order-pilot/SOURCE_MAGAZORD_ACCOUNT_ID/magazord-orders/MAGAZORD_ORDER_ID_PILOTO/split-preview \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

O preview agrupa os itens por `arrayPedidoRastreio[*].pedidoItem[*].deposito` e retorna:

- `splitRequired`: `true` quando ha mais de um deposito.
- `groups`: um grupo por deposito, com SKUs, totais estimados e Bling alvo resolvida.
- `numeroLojaSuggested`: `MAGAZORD-{magazordOrderId}-DEP{depositId}`.
- `globalBlockers`: inclui `MULTI_DEPOSIT_ORDER_SPLIT_REQUIRED` enquanto a execucao real de subpedidos nao estiver validada.
- `writesPerformed=false`.

Para o fluxo novo multi-Bling, use sufixo `DEP{depositId}` sempre que `ORDER_ROUTING_REQUIRED=true` ou quando split estiver habilitado. O piloto antigo ja criado com `MAGAZORD-0012605146661` nao deve ser renomeado nem alterado.

Regras de seguranca do split:

- Grupo CAME KIDS (`251`) nunca pode conter item de `250` ou `249`.
- Grupo DETERMINE (`250`) nunca pode conter item de `251` ou `249`.
- Grupo MIMAR E AMAR (`249`) nunca pode conter item de `251` ou `250`.
- Item sem deposito bloqueia com `ITEM_DEPOSIT_MISSING`.
- Deposito desconhecido, como `186`, bloqueia com `ORDER_ROUTING_NOT_CONFIGURED_FOR_DEPOSIT`.
- Pedido multi-deposito ainda deve bloquear execucao real com `MULTI_DEPOSIT_ORDER_SPLIT_REQUIRED` ate a modelagem de subpedido estar pronta.

Idempotencia futura recomendada para subpedidos:

```text
sourceMagazordAccountId + targetBlingAccountId + magazordOrderId + depositId
```

Enquanto o modelo local ainda estiver centrado em `accountId + magazordOrderId`, a execucao real de pedido multi-deposito deve permanecer bloqueada. O preview existe para explicar a divisao e impedir que uma Bling receba item de outra loja.

## Etapa 47: Subpedido E Idempotencia Multi-Bling

Auditoria do modelo atual:

- `OrderMapping` possui `@@unique([accountId, magazordOrderId])`.
- `OrderMapping` tambem possui `@@unique([accountId, idempotencyKey])`.
- `OrderItemMapping` pertence a um unico `orderMappingId`.
- Hoje `accountId` representa a conta operacional usada pelo fluxo atual; no piloto inicial ela funcionou como a conta explicita do pedido, mas para multi-Bling ela nao separa claramente `sourceMagazordAccountId` e `targetBlingAccountId`.
- Portanto, o modelo atual nao consegue representar com seguranca varios vinculos para o mesmo `magazordOrderId` quando o pedido precisa virar subpedidos por deposito/alvo Bling.

Riscos se tentar usar o modelo atual sem mudanca:

- `MAGAZORD-001-DEP251`, `MAGAZORD-001-DEP250` e `MAGAZORD-001-DEP249` podem precisar coexistir para o mesmo pedido fonte, mas `OrderMapping(accountId, magazordOrderId)` impede isso quando `accountId` e a conta fonte.
- O `final-report` atual ainda pensa em um pedido como unidade inteira; para multi-Bling ele deve consolidar varios subpedidos.
- `OrderItemMapping` consegue armazenar itens de um subpedido, mas somente se existir um mapping pai separado para esse subpedido.

Modelo recomendado para uma migration futura:

```text
OrderSubMapping
- id
- sourceMagazordAccountId
- sourceMagazordOrderId
- sourceMagazordOrderNumber
- depositId
- depositName
- targetBlingAccountId
- targetBlingAccountSlug
- numeroLoja
- blingOrderId
- status
- totalProdutos
- totalFrete
- totalVenda
- itemSkus
- rawSplitPreview
- createdAt
- updatedAt
- lastSyncedAt
```

Unique constraints recomendadas:

```text
unique(sourceMagazordAccountId, sourceMagazordOrderId, depositId, targetBlingAccountId)
unique(targetBlingAccountId, numeroLoja)
unique(targetBlingAccountId, blingOrderId)
```

Status sugeridos:

```text
PENDING
READY
BLOCKED
IMPORTED_TO_BLING
LINKED_AFTER_PROVIDER_SUCCESS
ERROR
CANCELED_MANUALLY
```

O `split-preview` agora retorna `suborderIdempotencyPreview` e `modelReadiness`:

- `idempotencyKey`: `ORDER_SUB:{sourceMagazordAccountId}:{magazordOrderId}:{depositId}:{target}`.
- `numeroLojaSuggested`: `MAGAZORD-{magazordOrderId}-DEP{depositId}`.
- `idempotencyStatus`: `BLOCKED` enquanto `OrderSubMapping` nao existir.
- `modelReadiness.executionAllowed=false`.
- `modelReadiness.migrationRequired=true`.

Para o pedido legado ja criado, mantenha `MAGAZORD-0012605146661`. Nao renomeie, migre ou reexecute esse pedido automaticamente. Para o fluxo novo multi-Bling, mesmo pedido de deposito unico deve usar o sufixo `DEP{depositId}` quando `ORDER_ROUTING_REQUIRED=true` ou split estiver habilitado.

### Draft Local De Subpedidos

`OrderSubMapping` e um draft local/auditoria de subpedido. Ele nao e pedido Bling real, nao cria contato, nao cria venda e nao chama provider.

Fluxo seguro:

1. Rodar `split-preview`.
2. Rodar `draft-preview`.
3. Criar drafts locais com confirmacao forte.
4. Listar `OrderSubMapping`.
5. Em etapa futura, preparar readiness/payload por subpedido.

Preview read-only:

```bash
curl http://localhost:3000/admin/order-sub-mappings/SOURCE_MAGAZORD_ACCOUNT_ID/magazord-orders/MAGAZORD_ORDER_ID_PILOTO/draft-preview \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Criacao local controlada:

```bash
curl -X POST http://localhost:3000/admin/order-sub-mappings/SOURCE_MAGAZORD_ACCOUNT_ID/magazord-orders/MAGAZORD_ORDER_ID_PILOTO/create-drafts-from-split \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"confirmLocalDraftCreation\":true,\"confirmationPhrase\":\"I_UNDERSTAND_THIS_ONLY_CREATES_LOCAL_ORDER_SUBMAPPING_DRAFTS\",\"force\":false}"
```

Essa chamada escreve somente no banco local, na tabela `OrderSubMapping`. A resposta deve mostrar `providerWritesPerformed=false`.

Status inicial:

- `READY`: rota resolvida, target conectado/ativo e subpedido local materializado. Nao significa permissao de criar venda no Bling.
- `BLOCKED`: deposito nao configurado, target faltante/inativo, item sem deposito ou outra condicao que impede avancar.
- `PENDING`: reservado para fluxo manual/futuro.

Para deposito desconhecido, como `186`, o draft local usa slug sintetico `UNRESOLVED-DEPOSIT-186` quando materializado como `BLOCKED`. Esse slug nunca deve ser usado para execucao real; ele existe apenas para auditoria local.

Execucao real permanece bloqueada com `SUBORDER_REAL_EXECUTION_NOT_IMPLEMENTED`/`MULTI_DEPOSIT_SUBORDER_EXECUTION_NOT_IMPLEMENTED` ate existir fluxo controlado por subpedido.

## Quando Conectar DETERMINE E MIMAR E AMAR

Para cada nova Bling:

1. Criar uma `IntegrationAccount` local com slug unico, como `bling-determine` ou `bling-mimar-e-amar`.
2. Configurar OAuth Bling por conta usando placeholders locais, nunca no chat.
3. Confirmar status autorizado por endpoint admin seguro.
4. Confirmar `hasAccessToken` e `hasRefreshToken` sem imprimir tokens.
5. Confirmar que a regra de deposito aponta para o slug correto.
6. Rodar `GET /admin/order-routing/config-status`.
7. Rodar `POST /admin/order-routing/rules/preview` com payload local/mockado do deposito da loja.
8. Só depois considerar `ORDER_ROUTING_REQUIRED=true` em ambiente controlado.

Placeholders de credenciais:

- `BLING_CLIENT_ID_LOJA_2`
- `BLING_CLIENT_SECRET_LOJA_2`
- `BLING_CLIENT_ID_LOJA_3`
- `BLING_CLIENT_SECRET_LOJA_3`

## Etapa 41: Configuracao Das 3 Blings Iniciais

A Etapa 41 manteve a configuracao por JSON/settings, sem migration. Essa escolha evita alterar dados reais enquanto ainda estamos descobrindo o campo Magazord que identifica o lojista dono do pedido. A persistencia em tabela dedicada (`OrderRoutingRule`, `MerchantStore`, `OrderRoutingDecision`) continua recomendada para a fase seguinte, quando as tres lojas ja estiverem validadas.

Modelo operacional inicial:

| Loja         | Slug sugerido  | Credenciais locais                                      | Status esperado          | Observacao              |
| ------------ | -------------- | ------------------------------------------------------- | ------------------------ | ----------------------- |
| Loja Bling 1 | `loja-bling-1` | `BLING_CLIENT_ID_LOJA_1` / `BLING_CLIENT_SECRET_LOJA_1` | OAuth OK antes de piloto | Primeira loja candidata |
| Loja Bling 2 | `loja-bling-2` | `BLING_CLIENT_ID_LOJA_2` / `BLING_CLIENT_SECRET_LOJA_2` | OAuth OK antes de piloto | Segunda loja candidata  |
| Loja Bling 3 | `loja-bling-3` | `BLING_CLIENT_ID_LOJA_3` / `BLING_CLIENT_SECRET_LOJA_3` | OAuth OK antes de piloto | Terceira loja candidata |

Cada Bling deve ser uma `IntegrationAccount` separada, com `active=true`, slug unico, OAuth Bling proprio e mappings locais proprios. Nao reutilize ProductMapping, VariationMapping, contato ou allowlist entre lojas.

Cadastro local seguro:

```bash
curl -X POST http://localhost:3000/admin/integration-accounts \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"name\":\"Loja Bling 1\",\"slug\":\"loja-bling-1\",\"blingClientId\":\"BLING_CLIENT_ID_LOJA_1\",\"blingClientSecret\":\"BLING_CLIENT_SECRET_LOJA_1\",\"active\":true,\"settings\":{\"role\":\"TARGET_BLING\",\"routingIdentifier\":\"LOJA_1\"}}"
```

Repita com `loja-bling-2` e `loja-bling-3`. Configure os segredos somente no ambiente local/admin seguro; nunca cole valores reais no chat, docs ou testes.

## Endpoints De Configuracao

Status das regras carregadas:

```bash
curl http://localhost:3000/admin/order-routing/config-status \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Lista segura das regras:

```bash
curl http://localhost:3000/admin/order-routing/rules \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Preview de regras sem persistir e sem chamar providers:

```bash
curl -X POST http://localhost:3000/admin/order-routing/rules/preview \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"rules\":[{\"id\":\"loja-1-preview\",\"name\":\"Loja 1 preview\",\"isActive\":true,\"matchType\":\"RAW_FIELD_EQUALS\",\"rawFieldPath\":\"data.lojaId\",\"expectedValue\":\"LOJA_1\",\"targetBlingAccountSlug\":\"loja-bling-1\",\"priority\":1,\"stopProcessing\":true}]}"
```

Preview de uma regra contra um pedido local ja salvo:

```bash
curl -X POST http://localhost:3000/admin/order-routing/rules/preview \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"sourceAccountId\":\"SOURCE_MAGAZORD_ACCOUNT_ID\",\"magazordOrderId\":\"MAGAZORD_ORDER_ID_PILOTO\",\"rule\":{\"name\":\"Teste loja 1\",\"matchType\":\"RAW_FIELD_EQUALS\",\"rawFieldPath\":\"data.lojaId\",\"expectedValue\":\"LOJA_1\",\"targetBlingAccountSlug\":\"loja-bling-1\",\"priority\":100}}"
```

Esse preview retorna `wouldMatch`, `extractedValuePreview`, `targetAccountExists`, `targetAccountActive`, `blockers`, `warnings`, `evidence` e `writesPerformed=false`. Ele nao salva a regra.

Esses endpoints retornam:

- `routingRequired`
- `rulesCount`
- `activeRulesCount`
- `targetAccountsReferenced`
- `missingTargetAccounts`
- `inactiveTargetAccounts`
- `duplicateRuleKeys`
- `ambiguousRuleGroups`
- `configWarnings`
- `configBlockers`
- `writesPerformed=false`

Se uma regra aponta para conta inexistente, aparece `TARGET_BLING_ACCOUNT_NOT_CONFIGURED`. Se aponta para conta inativa, aparece `TARGET_BLING_ACCOUNT_INACTIVE`. Esses blockers devem ser corrigidos antes de habilitar `ORDER_ROUTING_REQUIRED=true`.

## Tipos De Regra

- `RAW_FIELD_EQUALS`: campo bruto Magazord igual ao valor esperado.
- `RAW_FIELD_CONTAINS`: campo bruto contem valor esperado.
- `ALL_ITEMS_FIELD_EQUALS`: todos os itens possuem o mesmo valor em um campo; recomendado para deposito Magazord.
- `ANY_ITEM_FIELD_EQUALS`: algum item possui o valor esperado; use apenas para diagnostico, nao para execucao real por deposito.
- `SKU_PREFIX`: algum SKU/item com prefixo esperado.
- `BRAND`: marca encontrada no raw payload.
- `CATEGORY`: categoria encontrada no raw payload.
- `MANUAL_ORDER_ALLOWLIST`: pedido especifico roteado manualmente.

Se uma regra bate e aponta para um alvo inexistente, o resolver retorna `TARGET_BLING_ACCOUNT_NOT_CONFIGURED`.

Se varias regras apontam para Blings diferentes, retorna `AMBIGUOUS` e a execucao real deve parar.

## Endpoints Read-Only

Resolver de destino:

```bash
curl http://localhost:3000/admin/order-routing/{sourceAccountId}/magazord-orders/{magazordOrderId}/resolve \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Debug do raw Magazord:

```bash
curl http://localhost:3000/admin/real-order-pilot/{accountId}/magazord-orders/{magazordOrderId}/routing-debug \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

O `routing-debug` retorna candidatos sanitizados:

- campos de loja/vendedor/canal/origem
- campos de marketplace
- campos de cliente mascarados
- campos de item/SKU
- prefixes de SKU
- status `RESOLVED`, `AMBIGUOUS` ou `NOT_FOUND`
- evidencias e confidence
- `missingRoutingEvidence`
- `suggestedNextInspection`
- `rawFieldCandidates`

## Como Descobrir O Campo De Roteamento Da Magazord

Use sempre o pedido ja preparado/local e somente endpoint read-only:

```bash
curl http://localhost:3000/admin/real-order-pilot/{accountId}/magazord-orders/{magazordOrderId}/routing-debug \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

A secao `routingEvidenceDiscovery` mostra:

- `rawTopLevelKeys`: chaves de topo do payload salvo.
- `rawNestedKeyHints`: caminhos aninhados com nomes potencialmente uteis.
- `candidateRoutingFields`: sinais gerais de loja/lojista.
- `candidateStoreFields`: `loja`, `lojaId`, `empresa`, `filial`, `unidade`, `site`.
- `candidateSellerFields`: `vendedor`, `seller`, `parceiro`.
- `candidateChannelFields`: `canal`, `canalVenda`.
- `candidateMarketplaceFields`: marketplace/origem de marketplace.
- `candidateOriginFields`: `origem`, `origemPedido`, `pedidoLoja`.
- `candidateBusinessFields`: centro de distribuicao, deposito e transportadora como sinais fracos.
- `candidateItemLevelFields`: campos por item, como produto/SKU.
- `candidateSkuSignals`: SKUs/codigos de item.
- `candidateBrandSignals` e `candidateCategorySignals`: sinais fracos.
- `candidateCustomerFields`: aparece mascarado e marcado como nao recomendado.
- `confidence`: `HIGH`, `MEDIUM` ou `LOW`.
- `missingRoutingEvidence` e `suggestedNextInspection`.

Cada candidato traz `path`, `valuePreview`, `valueType`, `reason`, `confidence`, `piiRedactionApplied`, `canBeUsedAsRoutingRule` e `suggestedMatchType`.

Cliente final nao deve ser regra de roteamento. Documento, email, telefone e endereco existem para faturamento/entrega, nao para decidir qual lojista e dono do pedido.

Exemplo de regra forte por campo bruto:

```json
{
  "id": "loja-1-por-loja-id",
  "name": "Loja 1 por lojaId",
  "isActive": true,
  "matchType": "RAW_FIELD_EQUALS",
  "rawFieldPath": "data.lojaId",
  "expectedValue": "LOJA_1",
  "targetBlingAccountSlug": "loja-bling-1",
  "priority": 1,
  "stopProcessing": true
}
```

Exemplo de fallback por prefixo de SKU, apenas se os prefixos forem exclusivos por lojista:

```json
{
  "id": "loja-1-por-sku-prefix",
  "name": "Loja 1 por prefixo SKU",
  "isActive": true,
  "matchType": "SKU_PREFIX",
  "expectedValue": "5707",
  "targetBlingAccountSlug": "loja-bling-1",
  "priority": 50,
  "stopProcessing": true
}
```

Antes de habilitar `ORDER_ROUTING_REQUIRED=true`, colete dois ou tres pedidos read-only de lojas diferentes e compare os mesmos campos. Um campo bom deve ser estavel dentro da loja e diferente entre lojas.

## Integracao Com Readiness

`real-order-pilot readiness`, `bling-payload-debug` e `final-report` agora exibem:

- `routingRequired`
- `routingStatus`
- `sourceMagazordAccountId`
- `targetBlingAccountId`
- `targetBlingAccountSlug`
- `matchedRules`
- `routingBlockers`
- `routingWarnings`

Quando `ORDER_ROUTING_REQUIRED=true`, a execucao real bloqueia se:

- `ORDER_ROUTING_NOT_RESOLVED`
- `ORDER_ROUTING_AMBIGUOUS`
- `TARGET_BLING_ACCOUNT_NOT_CONFIGURED`
- `TARGET_BLING_ACCOUNT_INACTIVE`
- `TARGET_BLING_ACCOUNT_MISMATCH`

Com `ORDER_ROUTING_REQUIRED=false`, o fluxo antigo por conta explicita continua funcionando. Esse modo serve somente para compatibilidade/piloto; a expansao multi-Bling deve exigir roteamento resolvido.

## Cadastro Das 3 Blings

Use os endpoints existentes de IntegrationAccount para cadastrar uma conta por Bling. Nao cole secrets no chat.

Campos operacionais:

- nome da loja
- slug da loja, exemplo `bling-loja-1`
- OAuth Bling configurado localmente
- `active=true`
- regras de roteamento sem segredo
- ProductMapping e VariationMapping por loja
- allowlists por loja antes de qualquer piloto real

Placeholders de credenciais:

- `BLING_CLIENT_ID_LOJA_1`
- `BLING_CLIENT_SECRET_LOJA_1`
- `BLING_CLIENT_ID_LOJA_2`
- `BLING_CLIENT_SECRET_LOJA_2`
- `BLING_CLIENT_ID_LOJA_3`
- `BLING_CLIENT_SECRET_LOJA_3`

## Modelo De Dados Futuro

Quando o piloto multi-Bling sair da fase read-only, a separacao recomendada e:

- `MerchantStore` ou `RoutingProfile`
- `OrderRoutingRule`
- `OrderRoutingDecision`

Campos importantes:

- `sourceMagazordAccountId`
- `targetBlingAccountId`
- `magazordOrderId`
- `matchedRuleId`
- `status`
- `evidenceJson`

Antes de migration, audite dados existentes e preserve compatibilidade com `OrderMapping(accountId, magazordOrderId)`.

## Checklist Antes De Pedido Real Multi-Bling

1. `ORDER_ROUTING_REQUIRED=true`.
2. `routing-debug` encontrou campo confiavel ou regra manual.
3. `/admin/order-routing/.../resolve` retornou `RESOLVED`.
4. `targetBlingAccountId` bate com a conta Bling escolhida.
5. ProductMappings dos SKUs existem nessa conta alvo.
6. Contato Bling existe nessa conta alvo.
7. `bling-payload-debug` sem blockers.
8. Dry-run registrado.
9. Final preview sem blockers.
10. Allowlist contem exatamente um pedido e os SKUs desse pedido.

## Readiness E Payload Por Subpedido

A Etapa 50 adiciona diagnostico read-only por `OrderSubMapping`. Isso valida o subpedido local antes de qualquer fluxo real por deposito, mas ainda nao implementa execucao real de subpedido.

Endpoints:

```bash
curl http://localhost:3000/admin/order-sub-mappings/{sourceAccountId}/magazord-orders/{magazordOrderId}/readiness \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"

curl http://localhost:3000/admin/order-sub-mappings/{sourceAccountId}/magazord-orders/{magazordOrderId}/suborders/{orderSubMappingId}/readiness \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"

curl http://localhost:3000/admin/order-sub-mappings/{sourceAccountId}/magazord-orders/{magazordOrderId}/suborders/{orderSubMappingId}/bling-payload-debug \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

`OrderSubMapping.status=READY` significa apenas que o draft local foi materializado com rota/target. Nao significa que a venda pode ser criada no Bling. Nesta etapa:

- `readyForRealExecution=false`
- `executionAllowed=false`
- `SUBORDER_EXECUTION_IMPLEMENTED=false`
- `SUBORDER_REAL_EXECUTION_NOT_IMPLEMENTED` permanece como blocker

O readiness por subpedido verifica:

- existencia e status do `OrderSubMapping`
- conta Bling alvo configurada, ativa e com tokens OAuth presentes
- se todos os itens pertencem ao `depositId` do subpedido
- se ha itens filtrados
- se os SKUs tem `ProductMapping` ou `ProductVariationMapping` na Bling alvo
- se ha dados basicos de cliente no pedido local
- se totais/frete do subpedido sao coerentes
- se politica de pagamento parcial ainda precisa revisao

O payload debug por subpedido monta uma previa parcial com:

- `numeroLoja=MAGAZORD-{magazordOrderId}-DEP{depositId}`
- somente itens daquele deposito
- frete e total estimados pelo split-preview
- preview de contrato Bling, incluindo ids de produto resolvidos por conta alvo
- debug outbound com `wouldSendBody`, `bodyByteLength` e chaves de topo

Pagamento e contato continuam pontos de revisao. O payload usa cliente/endereco do pedido original, mas a existencia do contato na Bling alvo deve ser resolvida em etapa futura controlada por target Bling. Se a politica de pagamento parcial ainda nao estiver validada, o readiness mantem `PAYMENT_SPLIT_POLICY_REQUIRES_REVIEW`.

Para validar que a Bling da CAME receberia apenas itens 251, use o payload debug do subpedido com deposito `251` e confira:

- `itemFiltering.depositId=251`
- `itemFiltering.allItemsMatchDeposit=true`
- `payloadPreview.itens` contem somente SKUs do grupo 251
- `targetBlingAccountSlug=loja-real-oauth`

Depois que DETERMINE e MIMAR E AMAR forem conectadas, repita a mesma verificacao para depositos `250` e `249`, garantindo que os ProductMappings existem em cada Bling alvo.

Antes de um futuro `execute-one-suborder-real`, ainda faltam:

1. confirmar politica de frete/pagamento parcial por subpedido;
2. resolver contato por target Bling de forma controlada;
3. implementar dry-run real de payload parcial por subpedido;
4. implementar guard e endpoint especifico de execucao de exatamente um subpedido;
5. validar idempotencia por `targetBlingAccountSlug + numeroLoja`.

O fluxo antigo de venda inteira passa a bloquear em validacao real quando existe plano de subpedido ou split multi-deposito, retornando `ORDER_HAS_SUBORDER_SPLIT_PLAN` e `USE_SUBORDER_FLOW_INSTEAD`.

## Validacao CAME KIDS 251 Sem Pedido Real

Enquanto ainda nao existe um pedido real CAME KIDS cadastrado na MModa com deposito `251`, a validacao da Etapa 51 usa fixtures locais em testes automatizados. Nenhuma fixture e persistida em banco real e nenhuma chamada e feita para Bling ou Magazord.

Fixture principal:

- `magazordOrderId=TEST-CAME-251`
- dois itens com `deposito=251` e `depositoNome=CAME KIDS`
- SKUs `CAME-SKU-001` e `CAME-SKU-002`
- frete e totais coerentes
- cliente/endereco fake e sanitizados
- pagamento Pix/avista fake

O teste prova:

- o split encontra `distinctDeposits=["251"]`
- `splitRequired=false`
- o grupo resolve para `targetBlingAccountSlug=loja-real-oauth`
- o `numeroLojaSuggested` fica `MAGAZORD-TEST-CAME-251-DEP251`
- o draft local planejado fica `READY`
- a readiness reconhece target configurado/conectado no mock
- o payload parcial contem somente itens do deposito `251`
- `readyForRealExecution=false` e `executionAllowed=false`

Fixture mista:

- `magazordOrderId=TEST-CAME-DETERMINE-MIXED`
- um item `251` CAME
- um item `250` DETERMINE

O teste prova que o payload/debug CAME filtra somente `251`, exclui `250`, mostra `excludedDeposits=["250"]` e recalcula totais do subpedido CAME sem misturar itens de outra loja.

O que ainda falta para um pedido real CAME:

1. produto CAME cadastrado na MModa gerando pedido com `deposito=251`;
2. `ProductMapping` ou `ProductVariationMapping` para a Bling CAME (`loja-real-oauth`);
3. `OrderSubMapping` local `READY` para o deposito `251`;
4. contato, pagamento parcial e frete revisados por target Bling;
5. dry-run especifico de subpedido;
6. endpoint futuro de execucao controlada de exatamente um subpedido.

Enquanto isso, execucao real de subpedido permanece bloqueada por `SUBORDER_REAL_EXECUTION_NOT_IMPLEMENTED`.

Para validacao runtime read-only dos endpoints de subpedido e checklist operacional do futuro pedido CAME 251, use tambem [came-251-suborder-runbook.md](./came-251-suborder-runbook.md).

Para preparacao read-only do produto piloto CAME antes de gerar um pedido real com deposito `251`, use [came-251-catalog-prep.md](./came-251-catalog-prep.md).

## Preview De Execucao Real Futura Por Subpedido

A Etapa 52 prepara o contrato e os guards para um futuro `execute-one-suborder-real`, mas nao libera escrita real. O endpoint de preview e read-only:

```bash
curl http://localhost:3000/admin/order-sub-mappings/{sourceAccountId}/magazord-orders/{magazordOrderId}/suborders/{orderSubMappingId}/execution-preview \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

O retorno consolida:

- readiness do `OrderSubMapping`
- resumo do payload parcial
- plano de idempotencia
- plano anti-duplicidade
- confirmacoes exigidas
- blockers/warnings
- `executionAllowed=false`
- `providerWritesPlanned=false`
- `writesPerformed=false`

O endpoint futuro documentado e:

```bash
POST /admin/order-sub-mappings/{sourceAccountId}/magazord-orders/{magazordOrderId}/suborders/{orderSubMappingId}/execute-one-suborder-real
```

Body planejado:

```json
{
  "confirmRealExecution": true,
  "confirmationPhrase": "I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_SUBORDER",
  "confirmSuborderOnly": true,
  "suborderConfirmationPhrase": "I_UNDERSTAND_ONLY_ITEMS_FROM_THIS_DEPOSIT_WILL_BE_SENT",
  "overrideWarnings": false,
  "acceptedWarnings": [],
  "warningAcceptancePhrase": "I_ACCEPT_SUBORDER_WARNINGS_FOR_ONE_ORDER",
  "force": false
}
```

Nesta etapa, se a rota POST existir no ambiente, ela deve retornar bloqueada com `SUBORDER_REAL_EXECUTION_NOT_ENABLED`, sem chamar Bling, sem chamar Magazord e sem alterar `OrderSubMapping`.

Flags futuras, sempre desligadas por padrao:

```env
SUBORDER_REAL_EXECUTION_ENABLED=false
SUBORDER_REAL_ALLOWED_ACCOUNT_SLUGS=
SUBORDER_REAL_ALLOWED_ORDER_IDS=
SUBORDER_REAL_ALLOWED_DEPOSIT_IDS=
SUBORDER_REAL_ALLOWED_NUMERO_LOJA=
SUBORDER_REAL_CONFIRMATION_PHRASE=I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_SUBORDER
```

Essas flags nao devem ser ligadas automaticamente. Qualquer segredo de OAuth das Blings continua configurado somente localmente, fora do chat.

Antes de executar um subpedido real no futuro, todos estes checks devem passar:

1. `OrderSubMapping.status=READY`.
2. Bling alvo configurada, ativa e com OAuth pronto.
3. roteamento resolvido para deposito oficial.
4. payload parcial valido e contendo somente itens daquele deposito.
5. ProductMapping/VariationMapping de todos os SKUs na Bling alvo.
6. contato existente ou preparado em fluxo controlado para a Bling alvo.
7. frete, totais e politica de pagamento parcial aprovados.
8. anti-duplicidade por `targetBlingAccountSlug + numeroLoja` verificada.
9. nenhuma divergencia entre target resolvido e target do subpedido.
10. confirmacoes fortes enviadas pelo operador.

O plano anti-duplicidade futuro deve:

- verificar `OrderSubMapping.blingOrderId` local;
- bloquear `IMPORTED_TO_BLING` ou `LINKED_AFTER_PROVIDER_SUCCESS`;
- consultar a Bling alvo por `numeroLoja` exato antes do POST;
- aceitar somente match exato de `MAGAZORD-{magazordOrderId}-DEP{depositId}`;
- nunca aceitar `contains`, `startsWith` ou primeiro item retornado;
- se o provider ja tiver o pedido com `numeroLoja` exato, reconciliar em fluxo controlado.

Transicoes planejadas:

- `READY -> EXECUTING -> IMPORTED_TO_BLING`
- `READY -> ERROR`
- `ERROR -> READY` apenas via reset controlado/auditado
- `IMPORTED_TO_BLING -> CANCELED_MANUALLY`
- `LINKED_AFTER_PROVIDER_SUCCESS` quando o provider criou, mas o pos-processamento falhou e foi reconciliado depois

Enquanto a execucao real de subpedido nao existir, os blockers esperados sao `SUBORDER_REAL_EXECUTION_NOT_ENABLED` e `SUBORDER_EXECUTION_IMPLEMENTATION_PENDING`. O fluxo antigo de venda inteira tambem deve bloquear quando houver plano de subpedido, retornando `USE_SUBORDER_FLOW_INSTEAD`.

## Nunca Fazer

- Nao enviar pedido real quando `routingStatus != RESOLVED`.
- Nao escolher target silenciosamente em caso ambiguo.
- Nao usar primeira conta ativa como fallback.
- Nao consultar idempotencia em uma Bling diferente da resolvida.
- Nao compartilhar ProductMapping entre contas.
- Nao ativar polling ou sync em massa para resolver roteamento.
