# CAME 251 Catalog Preparation

Esta pagina descreve a preparacao read-only do catalogo CAME KIDS antes de tentar gerar um pedido real Magazord com deposito `251`.

## Objetivo

Para que um pedido CAME `251` exista na Magazord/MModa, primeiro e preciso ter produto CAME publicado/cadastrado corretamente na Magazord com o lojista/deposito certo. A Etapa 54 nao publica produto: ela apenas le produto da Bling CAME, monta previews e bloqueia qualquer escrita real.

## Conta E Rota

- Bling CAME conectada atual: `loja-real-oauth`
- accountId atual: `dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66`
- deposito alvo esperado: `251`
- DETERMINE `250` e MIMAR E AMAR `249` continuam pendentes.

## Endpoints Read-Only

Status do catalogo CAME:

```powershell
curl.exe "http://localhost:3000/admin/came-catalog/status" `
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Produtos candidatos na Bling CAME, com limite pequeno:

```powershell
curl.exe "http://localhost:3000/admin/came-catalog/bling-products/candidates?limit=5" `
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Preparar payload Magazord para um produto piloto, sem escrever:

```powershell
curl.exe -X POST "http://localhost:3000/admin/came-catalog/bling-products/BLING_PRODUCT_ID/prepare-magazord-payload" `
  -H "Content-Type: application/json" `
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" `
  --data-raw "{}"
```

## O Que O Preview Valida

O preview retorna:

- `sourceBlingAccountSlug=loja-real-oauth`
- `targetDepositId=251`
- produto, SKU, nome, preco, estoque e imagens
- status de categoria e marca
- `magazordPayloadPreview`
- previews de variacao, preco e estoque
- `readyForRealMagazordWrite=false`
- `writesPerformed=false`

Enquanto o campo correto de deposito/lojista no contrato Magazord de produto/estoque nao estiver confirmado, o preview deve bloquear com:

- `MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED`
- `MAGAZORD_PRODUCT_DEPOSIT_FIELD_UNKNOWN`

Esses blockers sao intencionais. Nao inventar campo de deposito no payload Magazord.

## Descoberta Read-Only Com Pavani 186

A Pavani (`deposito=186`, `Lojista Pavani Calcados`) ja tem produtos e pedidos na Magazord. Ela pode ser usada como referencia read-only para entender o contrato Magazord, mas nunca deve virar rota de producao do projeto multi-Bling.

Endpoint de diagnostico:

```powershell
curl.exe "http://localhost:3000/admin/magazord/catalog/{accountId}/products/{magazordProductId}/deposit-debug" `
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Exemplo usando um produto Pavani do pedido piloto:

```powershell
curl.exe "http://localhost:3000/admin/magazord/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/products/58381/deposit-debug" `
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

O diagnostico cruza:

- raw local do pedido `0012605146661`;
- itens em `arrayPedidoRastreio[*].pedidoItem[*]`;
- campos `deposito` e `depositoNome`;
- mappings locais dos SKUs Pavani;
- GET read-only de produto Magazord por id, se disponivel;
- GET read-only de estoque Magazord por produto, se disponivel.

Evidencia ja conhecida no pedido:

- `arrayPedidoRastreio[*].pedidoItem[*].deposito=186`
- `arrayPedidoRastreio[*].pedidoItem[*].depositoNome=Lojista Pavani Calcados`
- SKUs de referencia:
  - `57078117-25-MARI`
  - `57104002-25-PRET`
  - `60026155-25-AZUL`

Se o GET de produto/estoque retornar campos como `deposito`, `depositoId`, `estoqueDeposito`, `lojista`, `seller` ou `centroDistribuicao`, o endpoint lista esses candidatos em `depositFieldCandidates`. Mesmo assim, a escrita real CAME deve continuar bloqueada ate confirmacao humana do contrato correto.

O `prepare-magazord-payload` CAME tambem retorna:

- `discoveredDepositFieldCandidates`
- `pavaniReferenceEvidence`
- `pavaniProductReferenceEvidence`
- `productDepositMappingHypothesis`
- `depositWritePathCandidate`
- `confidence`
- `targetDepositId=251`
- `readyForRealMagazordWrite=false`

Hipotese segura atual:

- o pedido confirma que a Magazord usa `deposito/depositoNome` por item;
- o produto/estoque CAME provavelmente precisa de associacao equivalente ao deposito `251`;
- o campo exato no payload de produto/estoque ainda precisa ser confirmado no painel/API Magazord;
- ate la, manter `MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED` e `MAGAZORD_PRODUCT_DEPOSIT_FIELD_UNKNOWN`.

## Como Usar Pavani 186 Como Espelho

1. Ler o raw local do pedido `0012605146661` e extrair, por item, `produtoId`, `produtoDerivacaoId`, `produtoDerivacaoCodigo`, `deposito` e `depositoNome`.
2. Escolher um `produtoId` Pavani extraido do pedido, por exemplo o produto local associado ao SKU `57078117-25-MARI`.
3. Rodar o endpoint read-only `deposit-debug` para esse produto.
4. Interpretar `confidence`:
   - `FOUND_IN_STOCK`: o deposito apareceu em estrutura de estoque/saldo.
   - `FOUND_IN_VARIATION`: o deposito apareceu em variacao/derivacao.
   - `FOUND_IN_PRODUCT`: o deposito apareceu no produto.
   - `FOUND_IN_ORDER_ONLY`: o deposito foi confirmado no pedido, mas nao no produto/estoque lido.
   - `NOT_FOUND`: nem pedido nem produto/estoque trouxeram evidencia suficiente.
5. Interpretar `productDepositMappingHypothesis.likelyWritePath`:
   - `STOCK_FIELD`, `VARIATION_FIELD` ou `PRODUCT_FIELD` indicam apenas um candidato tecnico.
   - `UNKNOWN` significa que o contrato de escrita continua indefinido.
6. Aplicar a hipotese ao CAME `251` somente depois de confirmar no painel/API Magazord que o campo candidato e gravavel e representa o lojista/deposito correto.
7. Manter qualquer escrita CAME bloqueada enquanto a hipotese nao estiver confirmada por operador.

O endpoint nunca deve vazar dados do cliente final. Cliente final, CPF, e-mail, telefone e endereco nao sao evidencias de roteamento de lojista.

## Path Probe De Produto/Estoque Magazord

Na Etapa 57, o pedido Pavani confirmou `deposito=186` no item, mas os paths configurados atualmente retornaram 404 para o produto/variacao/estoque:

- `GET /produtos/58381`
- `GET /produtos/58381/variacoes/297336`
- `GET /produtos/58381/estoque`
- `GET /produtos/58381/variacoes/297336/estoque`
- `GET /produtos?codigo=57078117-25-MARI`

Isso pode indicar path incorreto, escopo de marketplace/lojista diferente, ID de produto que nao e o ID do endpoint `/produtos`, permissao insuficiente ou contrato Magazord ainda nao coberto pelos clients atuais.

Endpoint de probe read-only:

```powershell
curl.exe "http://localhost:3000/admin/magazord/catalog/dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66/deposit-path-probe?productId=58381&variationId=297336&sku=57078117-25-MARI&codigoPai=CA57078117-MARI" `
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Outras amostras Pavani para comparar, sempre read-only:

- `productId=73161`, `variationId=350592`, `sku=57104002-25-PRET`, `codigoPai=CA57104002-PRET`
- `productId=79729`, `variationId=397168`, `sku=60026155-25-AZUL`, `codigoPai=190-944`

### Paths Configurados Hoje

| Path                                                            | Client                                             | Uso                       | Read-only?           | Observacao                                          |
| --------------------------------------------------------------- | -------------------------------------------------- | ------------------------- | -------------------- | --------------------------------------------------- |
| `/produtos`                                                     | `MagazordProductsClient`                           | lista/criacao de produtos | GET se suportado     | nao confirma marketplace/lojista                    |
| `/produtos/{id}`                                                | `MagazordProductsClient.getProductById`            | produto por ID            | sim                  | retornou 404 para Pavani 58381 no runtime informado |
| `/produtos?codigo={sku}`                                        | `MagazordProductsClient.findProductBySku`          | lookup por codigo/SKU     | sim                  | retornou `found=false` para Pavani informado        |
| `/produtos/{productId}/variacoes`                               | `MagazordProductVariationsClient`                  | variacoes do produto      | sim se GET suportado | probe usa para descobrir contrato                   |
| `/produtos/{productId}/variacoes/{variationId}`                 | `MagazordProductVariationsClient.getVariationById` | variacao por ID           | sim                  | retornou 404 para Pavani informado                  |
| `/produtos/{productId}/estoque`                                 | `MagazordProductStocksClient.getProductStock`      | estoque por produto       | sim                  | retornou 404 para Pavani informado                  |
| `/produtos/{productId}/variacoes/{variationId}/estoque`         | `MagazordProductStocksClient.getVariationStock`    | estoque por variacao      | sim                  | retornou 404 para Pavani informado                  |
| `/depositos`, `/estoques`, `/lojistas`, `/marketplace/lojistas` | somente path-probe                                 | descoberta controlada     | sim                  | nao ha client dedicado ainda                        |

### Como Interpretar A Probe

- 404: o path nao encontrou recurso para aquele identificador; pode ser endpoint errado ou ID de outro contexto.
- 401/403: credencial sem permissao de leitura para aquele recurso.
- parserError: o endpoint respondeu, mas o schema atual nao sabe interpretar o formato.
- `PRODUCT_ENDPOINT_CONFIRMED`, `VARIATION_ENDPOINT_CONFIRMED`, `STOCK_ENDPOINT_CONFIRMED` ou `SELLER_OR_DEPOSIT_ENDPOINT_CONFIRMED`: existe evidência read-only de campo candidato.
- `ONLY_ORDER_ITEM_EVIDENCE_FOUND` ou `NO_READ_PATH_FOUND`: ainda nao ha evidencia fora do pedido.

Mesmo se a probe encontrar `deposito/lojista`, a escrita CAME continua bloqueada ate confirmacao humana do contrato de escrita correto para o deposito `251`.

## Endpoint Magazord POST /v1/estoque

A documentacao Magazord indica o endpoint `POST /v1/estoque` para movimentar estoque de um produto em um deposito. A evidência relevante para CAME `251` e:

- `produto`: codigo do produto derivacao no MagaZord;
- `deposito`: id do deposito;
- `quantidade`: quantidade movimentada;
- `tipo`: tipo de estoque, por exemplo `1` fisico;
- `tipoOperacao`: ajuste, entrada ou saida;
- `origemMovimento`: origem da movimentacao.

Hipotese segura para CAME:

1. Criar/preparar produto e derivacao CAME na Magazord.
2. Confirmar o codigo da derivacao Magazord.
3. Preparar dry-run de estoque com `deposito=251`.
4. Numa etapa futura, executar uma unica movimentacao real controlada.
5. Criar/aguardar pedido teste e confirmar se o pedido passa a trazer `deposito=251`.

Endpoint admin de dry-run local, sem chamada provider:

```powershell
curl.exe -X POST "http://localhost:3000/admin/came-catalog/stock-movement/prepare" `
  -H "Content-Type: application/json" `
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" `
  --data-raw '{"magazordDerivativeCode":"CAME-SKU-001","quantity":1,"targetDepositId":251,"tipo":1,"tipoOperacao":0,"origemMovimento":null,"observacao":"Piloto CAME KIDS deposito 251"}'
```

O retorno mostra `payloadPreview`, `requestPreview.method=POST`, `providerPath=/v1/estoque`, `wouldSendBody=true`, `bodyByteLength`, `readyForRealMagazordStockWrite=false`, `writesPerformed=false` e `providerWritesPerformed=false`.

`dataHoraMovimento` nunca deve ficar como `1970-01-01T00:00:00.000Z` em preview operacional. Se o operador informar uma data ISO valida, o dry-run usa essa data normalizada; se nao informar, o middleware usa a data/hora atual em ISO. Data invalida retorna blocker `MAGAZORD_STOCK_MOVEMENT_DATE_INVALID`.

Campos que ainda exigem confirmacao antes de escrita real:

- `tipo`
- `tipoOperacao`
- `origemMovimento`
- `dataHoraMovimento`
- `valorMovimento`
- se a movimentacao no deposito `251` e realmente suficiente para produtos CAME gerarem pedidos com `deposito=251`.

Flags futuras documentadas, sempre bloqueadas por default:

```env
CAME_STOCK_MOVEMENT_REAL_ENABLED=false
CAME_STOCK_MOVEMENT_ALLOWED_DERIVATIVE_CODES=
CAME_STOCK_MOVEMENT_ALLOWED_DEPOSIT_IDS=251
CAME_STOCK_MOVEMENT_CONFIRMATION_PHRASE=I_UNDERSTAND_THIS_MOVES_REAL_MAGAZORD_STOCK_FOR_CAME_251
```

## Pacote Piloto Completo CAME

Para coordenar um unico produto real CAME da Bling ate o dry-run Magazord, usar o pacote piloto:

```powershell
curl.exe -X POST "http://localhost:3000/admin/came-catalog/bling-products/BLING_PRODUCT_ID/prepare-full-pilot-package" `
  -H "Content-Type: application/json" `
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" `
  --data-raw '{"targetDepositId":251,"quantityForStockDryRun":1,"tipo":1,"tipoOperacao":0,"origemMovimento":null,"dataHoraMovimento":null,"includeImages":false,"includePrice":true,"includeStockMovement":true}'
```

Esse endpoint nao grava nada e nao chama `POST /v1/estoque`. O retorno consolida:

- produto selecionado da Bling CAME;
- `productPayloadPreview` para Magazord;
- `variationPayloadPreview`;
- `pricePayloadPreview`;
- `stockMovementPreview` com `providerPath=/v1/estoque`;
- `mappingPreview` com `derivativeCodeCandidate` e `derivativeCodeSource`;
- readiness com `readyForRealMagazordProductWrite=false`, `readyForRealMagazordStockWrite=false`, `executionAllowed=false`, `writesPerformed=false` e `providerWritesPerformed=false`.

Interpretacao de derivacao:

- `EXISTING_MAGAZORD_MAPPING`: melhor caso, usa mapping local ja confirmado;
- `BLING_VARIATION_SKU`: usa SKU da variacao como candidato, ainda exige confirmacao;
- `BLING_SKU`: usa SKU do produto como candidato, ainda exige confirmacao;
- `PENDING_AFTER_PRODUCT_CREATION`: codigo so sera conhecido depois da criacao/confirmacao da derivacao Magazord.

Enquanto o codigo de derivacao nao estiver confirmado, manter blocker `MAGAZORD_DERIVATIVE_CODE_NOT_CONFIRMED`. Mesmo com payloads validos, a etapa atual continua bloqueando escrita real com `CAME_PRODUCT_REAL_WRITE_DISABLED`, `CAME_STOCK_MOVEMENT_REAL_DISABLED`, `MAGAZORD_DEPOSIT_MAPPING_NOT_CONFIRMED` e os blockers de contrato de estoque que ainda se aplicarem.

## Saneamento De SKU E Codigo De Derivacao

O endpoint Magazord `/v1/estoque` usa `produto` como codigo do produto derivacao no Magazord. Esse codigo nao deve ser assumido cegamente como o SKU bruto da Bling.

Para o produto piloto CAME `16654503584`:

- SKU original Bling: `vestido-gatinho fluflu cinza-04`;
- candidato normalizado: `vestido-gatinho-fluflu-cinza-04`;
- regra aplicada: `trim`, remocao de acentos, espacos para hifen, remocao de caracteres inseguros, colapso de separadores e limite de tamanho;
- blocker mantido: `MAGAZORD_DERIVATIVE_CODE_REQUIRES_OPERATOR_CONFIRMATION`.

Se o operador informar `magazordDerivativeCodeOverride` no pacote piloto, o retorno marca `derivativeCodeSource=OPERATOR_PROVIDED` e adiciona warning `MAGAZORD_DERIVATIVE_CODE_OPERATOR_OVERRIDE`. Isso continua sendo dry-run; nao libera escrita real.

Estoque Bling negativo tambem nao deve ser enviado para a Magazord. Para `stock=-1`, o pacote retorna:

- `NEGATIVE_STOCK_FROM_BLING`;
- `POSSIBLE_UNLIMITED_OR_NOT_CONTROLLED`;
- `REQUIRES_OPERATOR_QUANTITY_FOR_MAGAZORD`;
- `willNeverUseNegativeStockForMagazord=true`;
- blocker `CAME_STOCK_QUANTITY_REQUIRES_OPERATOR_CONFIRMATION`.

Antes de qualquer escrita real futura, o operador deve confirmar:

- produto piloto correto;
- codigo final da derivacao Magazord;
- quantidade inicial a movimentar;
- `origemMovimento`;
- `tipoOperacao`;
- se o produto deve realmente nascer no deposito CAME `251`.

## Diagnostico De Payload, Categoria E Marca

O pacote piloto completo agora retorna diagnosticos estruturados para evitar mensagens opacas como `Error`.

Campos principais:

- `productPayloadValidation`: explica por campo por que o payload Magazord ainda nao e valido para escrita real;
- `categoryMappingDiagnostics`: mostra categoria recebida da Bling, mapping local encontrado ou ausente e proxima acao;
- `brandMappingDiagnostics`: mostra marca recebida da Bling, mapping local encontrado ou ausente e proxima acao;
- `operatorActionChecklist`: lista as confirmacoes operacionais pendentes antes de qualquer etapa real.

Para o produto CAME `16654503584`, os pontos esperados ainda pendentes sao:

- SKU original: `vestido-gatinho fluflu cinza-04`;
- codigo de derivacao candidato: `vestido-gatinho-fluflu-cinza-04`;
- categoria Magazord pendente quando `CATEGORY_MAPPING_MISSING` aparecer em `productPayloadValidation.errors`;
- marca Magazord pendente quando `BRAND_MAPPING_MISSING` aparecer em `productPayloadValidation.errors`;
- estoque Bling `-1`, exigindo quantidade inicial confirmada manualmente;
- `origemMovimento` pendente para o movimento de estoque;
- confirmacao de que `/v1/estoque` com `deposito=251` e o caminho correto para associar o produto ao deposito CAME.

`PRODUCT_PAYLOAD_INVALID` nao deve ser tratado como erro inesperado nessa etapa. Ele significa que o dry-run montou uma resposta segura, mas encontrou campo obrigatorio ou mapeamento pendente. O operador deve ler `productPayloadValidation.errors` e preparar os mappings locais antes de qualquer escrita real.

## Diagnostico Do Mapper Canonico Bling

O pacote piloto tambem retorna `canonicalMappingDiagnostics`. Esse bloco explica se o produto Bling foi convertido pelo mapper canonico normal ou se precisou de fallback seguro para dry-run.

O fallback era usado de forma conservadora quando qualquer detalhe do raw Bling fazia o mapper falhar. A partir da Etapa 65, fallback nao e automaticamente blocker. Ele vira blocker apenas quando faltam campos minimos para o payload do produto:

- `codigo`;
- `nome`;
- `preco` valido;
- `categoriaId` resolvido por mapping local;
- `marcaId` resolvido por mapping local;
- `ativo` booleano.

Quando o fallback monta esses campos minimos, `productPayloadValidation.valid=true` e o retorno usa warning `BLING_PRODUCT_CANONICAL_MAPPING_USED_SAFE_FALLBACK`. O operador ainda deve revisar o preview, mas `PRODUCT_PAYLOAD_INVALID` nao deve permanecer apenas por fallback generico.

Para o produto piloto CAME `16654503584`, o estado esperado depois dos mappings locais e:

- `categoriaId=18`;
- `marcaId=154`;
- codigo de derivacao candidato `vestido-gatinho-fluflu-cinza-04`;
- descricao vazia, quando ocorrer, como warning `PRODUCT_DESCRIPTION_EMPTY`;
- estoque Bling `-1` tratado fora do payload principal, em `stockPolicy`, com warning `BLING_PRODUCT_STOCK_NEGATIVE_REQUIRES_POLICY`.

O fallback continua blocker quando houver problema real de campo, por exemplo:

- `BLING_PRODUCT_SKU_MISSING`;
- `BLING_PRODUCT_NAME_MISSING`;
- `BLING_PRODUCT_PRICE_INVALID`;
- `BLING_PRODUCT_RAW_SHAPE_UNSUPPORTED`;
- `PRODUCT_CANONICAL_MAPPER_SCHEMA_MISMATCH`.

Mesmo se `PRODUCT_PAYLOAD_INVALID` sair, escrita real continua bloqueada por flags e confirmacoes operacionais: `CAME_PRODUCT_REAL_WRITE_DISABLED`, `CAME_STOCK_MOVEMENT_REAL_DISABLED`, confirmacao do codigo de derivacao, quantidade inicial, `origemMovimento` e confirmacao do caminho de deposito `251`.

## Final Preflight Do Produto Piloto CAME

Antes de qualquer etapa futura de escrita real, rode o preflight final. Ele nao chama POST/PUT/PATCH Magazord, nao escreve na Bling e nao grava provider. O objetivo e consolidar o pacote dry-run e transformar pendencias em confirmacoes explicitas do operador.

Sem confirmacoes:

```http
POST /admin/came-catalog/bling-products/16654503584/final-preflight
Content-Type: application/json
```

```json
{
  "targetDepositId": 251,
  "confirmedDerivativeCode": "vestido-gatinho-fluflu-cinza-04",
  "confirmedInitialStockQuantity": 1,
  "tipo": 1,
  "tipoOperacao": 1,
  "origemMovimento": null,
  "confirmDerivativeCode": false,
  "confirmInitialStockQuantity": false,
  "confirmDepositStockMovementHypothesis": false,
  "includeImages": false,
  "includePrice": true,
  "includeStockMovement": true
}
```

Resultado esperado: `finalPreflight.stage=DRY_RUN_READY`, com blockers de codigo de derivacao, quantidade inicial e `origemMovimento` ainda pendentes.

Com confirmacao de codigo e quantidade:

```json
{
  "targetDepositId": 251,
  "confirmedDerivativeCode": "vestido-gatinho-fluflu-cinza-04",
  "confirmedInitialStockQuantity": 1,
  "tipo": 1,
  "tipoOperacao": 1,
  "origemMovimento": 1,
  "confirmStockMovementOrigin": true,
  "confirmDerivativeCode": true,
  "confirmInitialStockQuantity": true,
  "confirmDepositStockMovementHypothesis": true,
  "includeImages": false,
  "includePrice": true,
  "includeStockMovement": true
}
```

`origemMovimento=1` foi confirmado no painel Magazord como `Entrada por Acerto s/ Valorizacao`. Quando informado, o endpoint marca `source=OPERATOR_PROVIDED`; se tambem estiver na allowlist local e `confirmStockMovementOrigin=true`, o checklist marca `CONFIRM_STOCK_MOVEMENT_ORIGIN=DONE`, mas a escrita real segue desligada.

`confirmDepositStockMovementHypothesis=true` nao prova o contrato. Ele apenas aceita a hipotese operacional de que `POST /v1/estoque` com `deposito=251` vincula a derivacao ao deposito CAME para uma proxima etapa controlada. A validacao real ainda exige:

1. criar produto/derivacao real em etapa futura;
2. movimentar estoque real no deposito `251` em etapa futura;
3. gerar pedido de teste;
4. confirmar pedido vindo com `deposito=251`.

Mesmo quando o stage for `READY_FOR_FUTURE_REAL_CONTROLLED_PROMPT`, o retorno continua com:

- `readyForRealProductWrite=false`;
- `readyForRealStockWrite=false`;
- `executionAllowed=false`;
- `writesPerformed=false`;
- `providerWritesPerformed=false`.

O Prompt 67 futuro deve habilitar e executar no maximo uma escrita real controlada, com flags e frases de confirmacao novas.

## origemMovimento E Contrato Do POST /v1/estoque

Auditoria local da Etapa 67:

- A documentacao ja usada no projeto confirma `POST /v1/estoque` como "Movimentar estoque".
- Campos confirmados pela evidencia local/documental:
  - `produto`: codigo do produto derivacao no MagaZord;
  - `deposito`: id do deposito;
  - `tipo=1`: estoque fisico;
  - `tipoOperacao=1`: entrada, para carga inicial do piloto;
  - `quantidade`: quantidade a movimentar.
- Confirmado no painel Magazord para o piloto:
  - `origemMovimento=1`: Entrada por Acerto s/ Valorizacao;
  - `origemMovimento=8`: Saida por Acerto s/ Valorizacao.

Conclusao segura:

- manter blocker `MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED` quando `origemMovimento=null`;
- se o operador informar numero sem allowlist local, manter blocker `MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_ALLOWED_BY_CONFIG`;
- se o numero estiver em allowlist local, isso apenas remove o blocker de allowlist e adiciona warning `MAGAZORD_STOCK_MOVEMENT_ORIGIN_ALLOWED_BY_LOCAL_CONFIG_BUT_REQUIRES_PROVIDER_CONFIRMATION`;
- usar `origemMovimento=1` como candidata do piloto CAME para carga/entrada inicial no deposito `251`;
- nao executar movimento real ate uma etapa futura explicitamente controlada.

Configuracao futura, bloqueada por default:

```env
CAME_STOCK_MOVEMENT_ALLOWED_ORIGIN_MOVEMENTS=
```

Para a hipotese controlada do piloto CAME `251`, os valores esperados pelo preview sao:

- derivacao: `vestido-gatinho-fluflu-cinza-04`;
- deposito: `251`;
- origemMovimento candidata: `1` (`Entrada por Acerto s/ Valorizacao`).

Verificar status das allowlists:

```http
GET /admin/came-catalog/stock-movement/allowlist-status
```

Esse endpoint mostra `derivativeCodeAllowed`, `depositAllowed`, `originMovementAllowed`, `readyForRealStockWrite=false`, `executionAllowed=false`, `writesPerformed=false` e `providerWritesPerformed=false`.

Se o operador decidir validar localmente a hipotese, configurar somente no `.env` local:

```env
CAME_STOCK_MOVEMENT_ALLOWED_DERIVATIVE_CODES=vestido-gatinho-fluflu-cinza-04
CAME_STOCK_MOVEMENT_ALLOWED_DEPOSIT_IDS=251
CAME_STOCK_MOVEMENT_ALLOWED_ORIGIN_MOVEMENTS=1
```

Nao colar segredos no chat e nao ligar `CAME_STOCK_MOVEMENT_REAL_ENABLED` nesta etapa. Allowlist nao executa real; ela apenas diferencia "nao esta allowlisted" de "esta allowlisted localmente, mas real continua desligado e exige confirmacao externa".

Comando de preflight com `origemMovimento`:

```http
POST /admin/came-catalog/bling-products/16654503584/final-preflight
Content-Type: application/json
```

```json
{
  "targetDepositId": 251,
  "confirmedDerivativeCode": "vestido-gatinho-fluflu-cinza-04",
  "confirmedInitialStockQuantity": 1,
  "tipo": 1,
  "tipoOperacao": 1,
  "origemMovimento": 1,
  "confirmDerivativeCode": true,
  "confirmInitialStockQuantity": true,
  "confirmStockMovementOrigin": true,
  "confirmDepositStockMovementHypothesis": true,
  "includeImages": false,
  "includePrice": true,
  "includeStockMovement": true
}
```

Se `1` nao estiver na allowlist, o stage nao deve virar `READY_FOR_FUTURE_REAL_CONTROLLED_PROMPT`. Se estiver allowlisted e `confirmStockMovementOrigin=true`, o checklist pode marcar `CONFIRM_STOCK_MOVEMENT_ORIGIN=DONE`, mas o real continua bloqueado por `CAME_PRODUCT_REAL_WRITE_DISABLED` e `CAME_STOCK_MOVEMENT_REAL_DISABLED`.

Contrato/preview para futura movimentacao real:

```http
POST /admin/came-catalog/bling-products/16654503584/stock-movement-real-contract-preview
Content-Type: application/json
```

Esse endpoint retorna:

- `providerPath=/v1/estoque`;
- `method=POST`;
- `payloadPreview`;
- `requiredFutureFlags`;
- `requiredConfirmationPhrase=I_UNDERSTAND_THIS_MOVES_REAL_MAGAZORD_STOCK_FOR_CAME_251`;
- `writesPerformed=false`;
- `providerWritesPerformed=false`;
- `realExecutionImplemented=false`.

Antes de qualquer escrita real controlada futura, sera necessario:

1. confirmar `origemMovimento` em fonte Magazord confiavel;
2. configurar allowlist local de derivacao, deposito e origem;
3. manter limite de uma unica derivacao/produto;
4. exigir frase de confirmacao real;
5. executar somente `POST /v1/estoque` controlado, sem sync em massa.

Checklist minimo antes de liberar uma etapa futura:

1. `CONFIRM_DERIVATIVE_CODE`: confirmar o codigo final da derivacao.
2. `CONFIRM_INITIAL_STOCK_QUANTITY`: confirmar quantidade inicial que nunca pode vir de `stock=-1`.
3. `CONFIRM_STOCK_MOVEMENT_ORIGIN`: confirmar `origemMovimento`.
4. `PREPARE_CATEGORY_MAPPING`: preparar mapping local de categoria Bling -> Magazord.
5. `PREPARE_BRAND_MAPPING`: preparar mapping local de marca Bling -> Magazord.
6. `CONFIRM_MAGAZORD_DEPOSIT_STOCK_MOVEMENT`: confirmar deposito `251` por estoque.

## Execucao Real Controlada De Estoque CAME — Preparada, Mas Bloqueada

Antes de qualquer chamada real, criar backup local do banco e parar se o backup falhar:

```powershell
New-Item -ItemType Directory -Force backups
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
docker exec bling-magazord-postgres pg_dump -U postgres -d bling_magazord > "backups/before-came-stock-movement-$stamp.sql"
```

Pre-condicoes operacionais:

1. `CAME_STOCK_MOVEMENT_REAL_ENABLED=true` somente para a janela da execucao.
2. `CAME_STOCK_MOVEMENT_ALLOWED_DERIVATIVE_CODES` inclui `vestido-gatinho-fluflu-cinza-04`.
3. `CAME_STOCK_MOVEMENT_ALLOWED_DEPOSIT_IDS` inclui `251`.
4. `CAME_STOCK_MOVEMENT_ALLOWED_ORIGIN_MOVEMENTS` inclui `1`.
5. `/health` responde OK apos recriar o app.
6. `allowlist-status`, `final-preflight` e `execute-real-controlled` retornam o payload exato antes da tentativa real.

Endpoint preparado para execucao controlada:

```http
POST /admin/came-catalog/bling-products/16654503584/stock-movement/execute-real-controlled
Content-Type: application/json
```

Body esperado para o piloto:

```json
{
  "confirmedDerivativeCode": "vestido-gatinho-fluflu-cinza-04",
  "confirmedInitialStockQuantity": 1,
  "targetDepositId": 251,
  "tipo": 1,
  "tipoOperacao": 1,
  "origemMovimento": 1,
  "confirmDerivativeCode": true,
  "confirmInitialStockQuantity": true,
  "confirmStockMovementOrigin": true,
  "confirmDepositStockMovementHypothesis": true,
  "confirmationPhrase": "I_UNDERSTAND_THIS_MOVES_REAL_MAGAZORD_STOCK_FOR_CAME_251"
}
```

Enquanto `CAME_STOCK_MOVEMENT_REAL_ENABLED=false`, a resposta esperada deve ficar bloqueada antes de qualquer provider call:

- `executionBlocked=true`;
- blocker `CAME_STOCK_MOVEMENT_REAL_DISABLED`;
- `payloadPreview` com `produto=vestido-gatinho-fluflu-cinza-04`, `deposito=251`, `quantidade=1`, `tipo=1`, `tipoOperacao=1`, `origemMovimento=1`;
- `requestPreview.method=POST`;
- `requestPreview.providerPath=/v1/estoque`;
- `antiAccidentalWrite.providerWritesPerformed=false`;
- `antiAccidentalWrite.blockedBeforeProviderCall=true`;
- `writesPerformed=false`;
- `providerWritesPerformed=false`.

Guards antes de qualquer real futuro:

1. admin auth obrigatorio;
2. `CAME_STOCK_MOVEMENT_REAL_ENABLED=true`;
3. derivacao na allowlist;
4. deposito `251` na allowlist;
5. `origemMovimento=1` na allowlist;
6. phrase exata;
7. `blingProductId=16654503584`;
8. codigo de derivacao confirmado;
9. quantidade inicial positiva;
10. `tipo=1`;
11. `tipoOperacao=1`;
12. `origemMovimento=1`;
13. `finalPreflight.stage=READY_FOR_FUTURE_REAL_CONTROLLED_PROMPT`;
14. idempotencia local sem execucao previa.

Idempotencia futura:

```txt
CAME_STOCK_MOVEMENT:{accountId}:{blingProductId}:{derivativeCode}:{depositId}:{tipoOperacao}:{origemMovimento}:{quantity}
```

Para o piloto, a chave esperada usa `16654503584`, `vestido-gatinho-fluflu-cinza-04`, `251`, `1`, `1` e quantidade `1`.

Quando o real estiver temporariamente habilitado e todos os guards passarem, o endpoint deve enviar exatamente um `POST /v1/estoque` e registrar idempotencia local. Se o provider retornar 400/422, nao repetir; revisar o contrato. Se houver timeout/5xx, tratar como resultado incerto e verificar manualmente no painel antes de qualquer retry.

Verificacao pos-execucao: como nao ha read path de estoque confiavel nesta fase, usar:

```http
GET /admin/came-catalog/bling-products/16654503584/stock-movement/verification
```

O retorno esperado indica `verificationMethod=MANUAL_PANEL_REQUIRED` e pede conferencia do produto/derivacao `vestido-gatinho-fluflu-cinza-04`, deposito `251`, movimento de entrada por acerto s/ valorizacao, quantidade `1` e data/hora. Depois de uma tentativa real, desligar `CAME_STOCK_MOVEMENT_REAL_ENABLED=false`.

## Tentativa Incerta De Estoque E Idempotencia

Na tentativa real controlada de estoque CAME, o provider retornou resultado incerto para a chave:

```txt
CAME_STOCK_MOVEMENT:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vestido-gatinho-fluflu-cinza-04:251:1:1:1
```

Como `providerWritesPerformed=true`, o middleware deve tratar isso como bloqueante ate verificacao manual. Mesmo que o painel nao mostre a derivacao ou o movimento, nao repetir automaticamente `POST /v1/estoque`.

Protecoes implementadas:

- resultado incerto persiste `IdempotencyKey` local com `status=FAILED` e `metadata.uncertainResult=true`;
- `execute-real-controlled` consulta `IdempotencyKey` e `SyncLog` antes de qualquer provider call;
- se encontrar `SyncLog` incerto ou idempotencia incerta, bloqueia com `CAME_STOCK_MOVEMENT_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION`;
- `verification` mostra `previousUncertainAttemptFound=true`, `syncLogId`, `manualVerificationRequired=true` e recomendacao de nao repetir.

Reparo local da tentativa ja registrada em `SyncLog`:

```http
POST /admin/came-catalog/stock-movement/repair-uncertain-idempotency
Content-Type: application/json
```

```json
{
  "idempotencyKey": "CAME_STOCK_MOVEMENT:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vestido-gatinho-fluflu-cinza-04:251:1:1:1",
  "confirmationPhrase": "I_UNDERSTAND_THIS_ONLY_REPAIRS_LOCAL_IDEMPOTENCY_FOR_UNCERTAIN_CAME_STOCK_MOVEMENT"
}
```

Esse endpoint escreve somente no banco local. Ele nao chama Magazord, nao chama Bling e nao executa retry. Se nao houver `SyncLog` incerto, ele nao cria idempotencia. Se ja houver idempotencia `COMPLETED`, nao sobrescreve.

Proximo passo recomendado antes de qualquer nova movimentacao: criar/confirmar produto e derivacao CAME na Magazord. Qualquer retry de estoque exige prompt futuro separado, com resolucao manual explicita da tentativa incerta.

Endpoint auxiliar read-only:

```http
GET /admin/came-catalog/bling-products/{blingProductId}/mapping-readiness
```

Esse endpoint retorna readiness de mapping de categoria/marca e mappings locais existentes sem criar nada e sem escrita em provider.

## Como Preparar Categoria E Marca Do Produto Piloto

Endpoints existentes de catalogo:

- `GET /admin/catalog/{accountId}/categories`: lista mappings locais de categoria, sem escrita provider.
- `POST /admin/catalog/{accountId}/categories/manual-mapping`: cria/atualiza mapping local de categoria. Nao chama Bling/Magazord, mas escreve no banco local.
- `GET /admin/catalog/{accountId}/brands`: lista mappings locais de marca, sem escrita provider.
- `POST /admin/catalog/{accountId}/brands/manual-mapping`: cria/atualiza mapping local de marca. Nao chama Bling/Magazord, mas escreve no banco local.
- endpoints de jobs/sync de catalogo existem no projeto e nao devem ser usados nesta fase CAME.

Camada CAME especifica, com confirmacao forte:

```http
GET /admin/came-catalog/bling-products/{blingProductId}/mapping-plan
POST /admin/came-catalog/category-mappings/preview
POST /admin/came-catalog/category-mappings/create-local
POST /admin/came-catalog/brand-mappings/preview
POST /admin/came-catalog/brand-mappings/create-local
```

`mapping-plan` mostra a categoria e marca que vieram da Bling e nao escreve nada. Para o produto `16654503584`, o runtime mostrou:

- `sourceCategoryIdFromBling=9649575`;
- marca vazia, retornando `BRAND_SOURCE_MISSING`.

Para categoria, o operador precisa escolher no painel/API Magazord a categoria correta e so entao criar mapping local:

```json
{
  "sourceBlingCategoryId": "9649575",
  "sourceBlingCategoryName": "NOME_SE_EXISTIR",
  "targetMagazordCategoryId": "CONFIRMAR_ID_MAGAZORD",
  "targetMagazordCategoryName": "CONFIRMAR_NOME_MAGAZORD",
  "confirmationPhrase": "I_UNDERSTAND_THIS_ONLY_CREATES_LOCAL_CAME_CATEGORY_MAPPING"
}
```

Para marca vazia, o sistema nao inventa marca. Opcoes de politica:

- `USE_OPERATOR_SELECTED_MAGAZORD_BRAND`;
- `USE_DEFAULT_CAME_BRAND_IF_CONFIGURED`;
- `BLOCK_UNTIL_BRAND_PRESENT`.

Na fase atual, a politica segura e `USE_OPERATOR_SELECTED_MAGAZORD_BRAND`, com ID/nome informados pelo operador:

```json
{
  "sourceBlingBrandId": "",
  "sourceBlingBrandName": "",
  "brandPolicy": "USE_OPERATOR_SELECTED_MAGAZORD_BRAND",
  "targetMagazordBrandId": "CONFIRMAR_ID_MAGAZORD",
  "targetMagazordBrandName": "CONFIRMAR_NOME_MAGAZORD",
  "confirmationPhrase": "I_UNDERSTAND_THIS_ONLY_CREATES_LOCAL_CAME_BRAND_MAPPING"
}
```

Depois de criar mappings locais aprovados:

1. rodar `prepare-full-pilot-package` novamente;
2. confirmar `categoryMappingDiagnostics.existingCategoryMappingFound=true`;
3. confirmar `brandMappingDiagnostics.existingBrandMappingFound=true`;
4. confirmar que `productPayloadValidation.errors` nao tem mais `CATEGORY_MAPPING_MISSING` nem `BRAND_MAPPING_MISSING`;
5. manter escrita real bloqueada ate a etapa futura especifica.

## Como Buscar Categorias E Marcas Reais Da Magazord

Os endpoints genericos abaixo listam somente mappings locais do banco. Se retornarem `[]`, isso nao significa que a Magazord nao tenha categorias/marcas; significa apenas que ainda nao ha mappings locais:

```http
GET /admin/catalog/{accountId}/categories
GET /admin/catalog/{accountId}/brands
```

Para consultar a Magazord real em modo read-only, usar:

```http
GET /admin/came-catalog/magazord/categories/search?query=vestido&limit=20
GET /admin/came-catalog/magazord/categories/search?query=infantil&limit=20
GET /admin/came-catalog/magazord/brands/search?query=came&limit=20
```

Esses endpoints fazem apenas GET, nao gravam banco e retornam `writesPerformed=false` e `providerWritesPerformed=false`.

Se a busca retornar vazia ou erro, diagnosticar paths/permissao:

```http
GET /admin/came-catalog/magazord/category-brand-path-probe?categoryQuery=vestido&brandQuery=came
```

Resultados esperados:

- `MAGAZORD_CATEGORIES_READ_PATH_NOT_CONFIGURED`: path de categoria nao configurado.
- `MAGAZORD_BRANDS_READ_PATH_NOT_CONFIGURED`: path de marca nao configurado.
- `PROVIDER_READ_NOT_FOUND`: provider retornou 404.
- `AUTH_OR_PERMISSION_BLOCKED`: provider retornou 401/403.
- `emptyResult=true`: path respondeu, mas nao trouxe candidatos para a query.

Fluxo operacional para o produto `16654503584`:

1. Rodar `GET /admin/came-catalog/bling-products/16654503584/mapping-plan`.
2. Confirmar `sourceCategory.id=9649575` e `sourceBrand.emptyBrand=true`.
3. Buscar categorias por `vestido`, `infantil` e, se necessario, `menina`.
4. Buscar marcas por `came`, `came kids` e, se existir politica comercial, `sem marca`.
5. Escolher os IDs corretos no painel/API Magazord.
6. Rodar previews de mapping CAME.
7. Criar mappings locais apenas com as phrases de confirmacao.
8. Rodar `prepare-full-pilot-package` novamente e confirmar que os blockers de categoria/marca sumiram.

## Auditoria Do Fluxo Atual

O projeto ja possui:

- leitura de produto real da Bling por `accountId` via `BlingProductsReadClient`;
- mapper Bling -> produto canonico;
- resolver de categoria/marca;
- mapper produto canonico -> produto simples Magazord;
- dry-run de produto simples por mapping local;
- fluxos separados para variacao, imagem, preco e estoque;
- clients Magazord para produto, variacao, imagem, preco e estoque.

Pontos ainda pendentes para CAME:

- confirmar o campo Magazord correto para associar produto/estoque ao deposito `251`;
- confirmar se variacoes CAME devem ser produto pai/filho ou produto simples;
- confirmar categoria/marca Magazord para o produto piloto;
- decidir se estoque por deposito fica no payload de produto ou em endpoint separado de estoque;
- manter allowlist de um unico produto/SKU quando uma etapa futura permitir escrita real.

## Flags Futuras Sugeridas

Nao ligar automaticamente:

```env
CAME_CATALOG_PILOT_ENABLED=false
CAME_CATALOG_ALLOW_BLING_READ=false
CAME_CATALOG_ALLOW_MAGAZORD_WRITE=false
CAME_CATALOG_ALLOWED_BLING_PRODUCT_IDS=
CAME_CATALOG_ALLOWED_SKUS=
CAME_CATALOG_TARGET_DEPOSIT_ID=251
```

## Como Escolher Produto Piloto

1. Rodar `/admin/came-catalog/status`.
2. Confirmar OAuth Bling CAME e auth Magazord.
3. Rodar `/admin/came-catalog/bling-products/candidates?limit=5`.
4. Escolher apenas um produto com SKU e nome claros.
5. Rodar `prepare-magazord-payload`.
6. Verificar categoria, marca, preco, estoque e imagens.
7. Confirmar o blocker de deposito.
8. Confirmar no painel/API Magazord qual campo vincula produto/estoque ao deposito `251`.
9. Somente depois planejar etapa futura de escrita real controlada de um produto.

## Como Evitar Sync Em Massa

- Usar sempre limite pequeno de candidatos.
- Preparar payload por `blingProductId` especifico.
- Nao acionar jobs de catalogo.
- Nao habilitar polling.
- Nao usar endpoint de sync real.
- Exigir allowlist de produto/SKU antes de qualquer etapa futura de escrita.

## Depois Do Produto CAME Na Magazord

Quando o produto CAME estiver publicado corretamente no deposito `251`:

1. gerar/aguardar pedido real CAME na Magazord;
2. validar `routing-debug` e `split-preview`;
3. criar `OrderSubMapping` local;
4. validar readiness/payload debug por subpedido;
5. confirmar que o payload da venda contem somente itens `251`;
6. planejar uma etapa futura de `execute-one-suborder-real`, ainda com allowlist e anti-duplicidade por `numeroLoja` exato.

## Proibido Nesta Etapa

- POST/PUT/PATCH real na Magazord
- criacao real de produto, preco, estoque ou imagem
- sync em massa
- polling real
- pedido, contato, nota, evento fiscal ou logistica
- alterar `.env` automaticamente

## Criacao Real Controlada Do Produto/Derivacao CAME

A tentativa real de estoque CAME ficou incerta e a verificacao manual nao encontrou a derivacao
`vestido-gatinho-fluflu-cinza-04` nem movimento no deposito `251`. A ordem segura agora e preparar
produto/derivacao primeiro, confirmar no painel, e somente depois resolver a tentativa de estoque em
prompt separado.

Produto piloto:

- Bling product id: `16654503584`
- codigo de derivacao candidato: `vestido-gatinho-fluflu-cinza-04`
- categoria Magazord local: `18` / Vestidos
- marca Magazord local: `154` / Alemara
- payload minimo de produto: valido em dry-run

Flags novas, bloqueadas por default:

```env
CAME_PRODUCT_REAL_ENABLED=false
CAME_PRODUCT_ALLOWED_BLING_PRODUCT_IDS=
CAME_PRODUCT_ALLOWED_DERIVATIVE_CODES=
CAME_PRODUCT_ALLOWED_CATEGORY_IDS=
CAME_PRODUCT_ALLOWED_BRAND_IDS=
CAME_PRODUCT_CONFIRMATION_PHRASE=I_UNDERSTAND_THIS_CREATES_REAL_MAGAZORD_PRODUCT_FOR_CAME_251
```

Exemplo somente para etapa futura aprovada:

```env
CAME_PRODUCT_ALLOWED_BLING_PRODUCT_IDS=16654503584
CAME_PRODUCT_ALLOWED_DERIVATIVE_CODES=vestido-gatinho-fluflu-cinza-04
CAME_PRODUCT_ALLOWED_CATEGORY_IDS=18
CAME_PRODUCT_ALLOWED_BRAND_IDS=154
```

Nao habilitar `CAME_PRODUCT_REAL_ENABLED=true` nesta etapa.

Comandos read-only/dry-run:

```http
GET /admin/came-catalog/product-real/allowlist-status
POST /admin/came-catalog/bling-products/16654503584/product-real-contract-preview
POST /admin/came-catalog/bling-products/16654503584/product/execute-real-controlled
GET /admin/came-catalog/bling-products/16654503584/product/verification
```

O `product-real-contract-preview` retorna o payload Magazord, contrato de provider, flags futuras,
phrase exigida e `providerWritesPerformed=false`. O endpoint `product/execute-real-controlled`
existe apenas como guarda: com `CAME_PRODUCT_REAL_ENABLED=false`, bloqueia antes de qualquer provider
call e retorna `CAME_PRODUCT_REAL_DISABLED`.

Idempotencia futura:

```txt
CAME_PRODUCT_CREATE:{accountId}:{blingProductId}:{derivativeCode}:{categoryId}:{brandId}
```

Se houver execucao anterior `COMPLETED`, bloquear com `CAME_PRODUCT_ALREADY_CREATED_OR_LINKED`. Se
houver resultado incerto, bloquear com
`CAME_PRODUCT_PREVIOUS_UNCERTAIN_RESULT_REQUIRES_MANUAL_VERIFICATION`.

Verificacao manual esperada depois de uma etapa real futura:

- procurar produto/derivacao `vestido-gatinho-fluflu-cinza-04`;
- conferir categoria `18` / Vestidos;
- conferir marca `154` / Alemara;
- conferir preco `26.05`, se preco for criado junto;
- confirmar produto ativo antes de qualquer nova tentativa de estoque.

O estoque incerto anterior continua bloqueado. Nao repetir `POST /v1/estoque` enquanto a derivacao
nao existir e a tentativa incerta nao for resolvida em etapa separada.

## Correcao Do Codigo Da Derivacao No Payload Real

O SKU original da Bling para o produto piloto contem espacos:

```txt
vestido-gatinho fluflu cinza-04
```

Esse valor continua aparecendo em `selectedBlingProduct.sku`, `originalSku` e diagnosticos para
rastreabilidade. Ele nao deve ser usado como `codigo` real no payload Magazord.

O codigo confirmado para produto/derivacao CAME e o normalizado com hifens:

```txt
vestido-gatinho-fluflu-cinza-04
```

Os previews de produto real controlado devem mostrar:

- `productPayloadPreview.codigo=vestido-gatinho-fluflu-cinza-04`
- `providerContractPreview.payloadPreview.codigo=vestido-gatinho-fluflu-cinza-04`
- `productPayloadCodeSource=CONFIRMED_DERIVATIVE_CODE`
- `codeNormalizationApplied=true`
- `safeForRealPayload=true`

Se `payloadPreview.codigo` divergir de `confirmedDerivativeCode`, o fluxo bloqueia com
`CAME_PRODUCT_PAYLOAD_CODE_MISMATCH` antes de qualquer provider call.

A chave de idempotencia tambem usa o codigo normalizado:

```txt
CAME_PRODUCT_CREATE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vestido-gatinho-fluflu-cinza-04:18:154
```

Proximo passo futuro: executar uma unica criacao real do produto/derivacao, nao estoque. O estoque
so deve voltar depois que o painel confirmar que a derivacao normalizada existe.

## Execucao Real Controlada De Produto CAME

Esta etapa prepara o endpoint para uma unica chamada real de criacao de produto CAME via:

```http
POST /admin/came-catalog/bling-products/16654503584/product/execute-real-controlled
```

O provider write permitido nesse fluxo futuro e apenas:

```http
POST /produtos
```

Payload esperado:

```json
{
  "codigo": "vestido-gatinho-fluflu-cinza-04",
  "nome": "Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito",
  "descricaoCurta": "",
  "categoriaId": "18",
  "marcaId": "154",
  "ativo": true,
  "preco": 26.05
}
```

Checklist operacional antes de rodar uma tentativa real:

1. Criar backup local do banco.
2. Confirmar `CAME_PRODUCT_REAL_ENABLED=true` somente durante a janela da chamada.
3. Confirmar allowlists restritas:
   - `CAME_PRODUCT_ALLOWED_BLING_PRODUCT_IDS=16654503584`
   - `CAME_PRODUCT_ALLOWED_DERIVATIVE_CODES=vestido-gatinho-fluflu-cinza-04`
   - `CAME_PRODUCT_ALLOWED_CATEGORY_IDS=18`
   - `CAME_PRODUCT_ALLOWED_BRAND_IDS=154`
4. Garantir `CAME_STOCK_MOVEMENT_REAL_ENABLED=false`.
5. Recriar app e verificar `/health`.
6. Rodar `GET /admin/came-catalog/product-real/allowlist-status`.
7. Rodar `POST /admin/came-catalog/bling-products/16654503584/product-real-contract-preview`.
8. Rodar `POST /admin/came-catalog/bling-products/16654503584/product/execute-real-controlled` uma unica vez.
9. Nao repetir se houver sucesso, erro provider ou resultado incerto.
10. Desligar `CAME_PRODUCT_REAL_ENABLED=false` depois da tentativa.
11. Verificar manualmente no painel Magazord.
12. So depois discutir a resolucao da tentativa incerta de estoque.

Guards obrigatorios antes do provider:

- admin auth;
- flag real de produto ligada;
- produto, codigo, categoria e marca allowlisted;
- phrase `I_UNDERSTAND_THIS_CREATES_REAL_MAGAZORD_PRODUCT_FOR_CAME_251`;
- `includeImages=false`;
- payload valido e nao vazio;
- `payload.codigo == confirmedDerivativeCode`;
- categoria e marca prontas;
- idempotencia sem `COMPLETED` ou `FAILED` incerto;
- ausencia de `SyncLog` incerto para a mesma chave;
- estoque real desligado.

Idempotencia:

```txt
CAME_PRODUCT_CREATE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vestido-gatinho-fluflu-cinza-04:18:154
```

Se a Magazord retornar sucesso claro, a chave fica `COMPLETED` e o `SyncLog` registra `SUCCESS`.
Se houver timeout/5xx/resultado ambiguo, a chave fica `FAILED` com `uncertainResult=true` e qualquer
retry futuro deve bloquear ate verificacao manual. Se houver 400/422, registrar erro sanitizado e
nao repetir sem revisar contrato.

## Diagnostico De Tentativa Incerta De Criacao De Produto

A tentativa real controlada de `POST /produtos` para o codigo
`vestido-gatinho-fluflu-cinza-04` retornou resultado incerto:

- `providerWritesPerformed=true`
- `errorCode=MAGAZORD_PRODUCT_CREATE_PROVIDER_UNCERTAIN_RESULT`
- `IdempotencyKey.status=FAILED`
- `metadata.uncertainResult=true`
- `SyncLog.status=ERROR`

Como o painel nao encontrou produto nem derivacao pelo codigo normalizado ou pelo nome, o proximo
passo e diagnostico, nao retry. A chave abaixo bloqueia nova tentativa ate resolucao manual:

```txt
CAME_PRODUCT_CREATE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vestido-gatinho-fluflu-cinza-04:18:154
```

Comandos read-only:

```http
GET /admin/came-catalog/bling-products/16654503584/product/uncertain-attempt-report
GET /admin/came-catalog/bling-products/16654503584/product/verification
GET /admin/came-catalog/bling-products/16654503584/product/provider-lookup
```

O `uncertain-attempt-report` mostra `IdempotencyKey`, `SyncLog`, payload resumido, path, metodo,
`retryBlocked=true` e `safeToRetry=false`. O `provider-lookup` tenta apenas GET por codigo
normalizado, quando o path de leitura estiver configurado; 404 deve voltar como `found=false`, nao
como erro interno.

Interpretacao de erros futuros de `POST /produtos`:

- `400/422`: payload/contrato invalido (`MAGAZORD_PRODUCT_CREATE_PROVIDER_VALIDATION_ERROR`).
- `401/403`: permissao/autenticacao (`MAGAZORD_PRODUCT_CREATE_AUTH_OR_PERMISSION_ERROR`).
- `404`: path de contrato nao encontrado (`MAGAZORD_PRODUCT_CREATE_PATH_NOT_FOUND`).
- `409`: conflito ou possivel produto existente (`MAGAZORD_PRODUCT_CREATE_CONFLICT_OR_ALREADY_EXISTS`).
- `5xx`, timeout ou rede: resultado incerto; nao repetir sem painel/suporte.

Hipoteses a confirmar antes de qualquer nova etapa:

1. O payload de produto pode estar incompleto para o contrato real da Magazord.
2. O path `/produtos` pode nao ser o endpoint correto para criacao no escopo de lojista.
3. O endpoint pode criar apenas produto base, exigindo derivacao separada.
4. Pode haver regra de permissao/contrato nao visivel no preview.

Nao tocar estoque ate o produto/derivacao existir no painel.

## Correcao Do Contrato Real Magazord: Produto Pai E Produto Derivacao

A tentativa anterior usou um contrato antigo/incorreto para `POST /produtos`. Esse fluxo fica
deprecated e bloqueado no middleware. Nao repetir `POST /produtos` com `marcaId`, `categoriaId` ou
o codigo longo `vestido-gatinho-fluflu-cinza-04` como codigo do produto pai.

Pela documentacao operacional revisada, o fluxo correto deve ser separado:

1. Confirmar loja Magazord CAME (`CAME_MAGAZORD_STORE_ID`).
2. Confirmar derivacoes/itens Magazord para tamanho e cor.
3. Criar Produto Pai com codigo curto, limite de 25 caracteres.
4. Criar Produto Derivacao em `POST /api/v2/site/produto/{codigoProduto}/derivacao`.
5. Verificar Produto Pai e Produto Derivacao no painel.
6. So depois voltar ao estoque 251.

Campos do Produto Pai (`POST /api/v2/site/produto`) conforme contrato revisado para a conta local, cujo
`magazordBaseUrl` nao inclui `/api`:

```json
{
  "codigo": "vgatinho-fluflu",
  "nome": "Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito",
  "marca": 154,
  "tipo": 1,
  "origemFiscal": 0,
  "ativo": true,
  "categorias": [18],
  "derivacoes": ["<id tamanho>", "<id cor>"],
  "produtoLoja": [{ "loja": "<id loja CAME>" }]
}
```

Campos do Produto Derivacao:

```http
POST /api/v2/site/produto/vgatinho-fluflu/derivacao
```

```json
{
  "codigo": "vgatinho-fluflu-04",
  "nome": "Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito - Cinza - 04",
  "ativo": true,
  "derivacoes": [
    { "derivacao": "<id tamanho>", "derivacaoItemId": "<item tamanho ou null>", "valor": "04" },
    { "derivacao": "<id cor>", "derivacaoItemId": "<item cor ou null>", "valor": "Cinza" }
  ],
  "lojas": ["<id loja CAME>"]
}
```

Politica de codigos:

- SKU original Bling: `vestido-gatinho fluflu cinza-04`.
- Codigo longo anterior: `vestido-gatinho-fluflu-cinza-04`.
- Codigo pai sugerido: `vgatinho-fluflu`.
- Codigo derivacao sugerido: `vgatinho-fluflu-04`.
- Produto Pai e Produto Derivacao devem respeitar maximo de 25 caracteres.
- Qualquer encurtamento/normalizacao exige confirmacao do operador.

Novas configs seguras, todas bloqueadas por default:

```env
CAME_PARENT_PRODUCT_REAL_ENABLED=false
CAME_PRODUCT_DERIVATIVE_REAL_ENABLED=false
CAME_PARENT_PRODUCT_ALLOWED_CODES=
CAME_PRODUCT_DERIVATIVE_ALLOWED_CODES=
CAME_MAGAZORD_STORE_ID=
CAME_MAGAZORD_SIZE_DERIVATION_ID=
CAME_MAGAZORD_COLOR_DERIVATION_ID=
CAME_MAGAZORD_SIZE_DERIVATION_ITEM_ID=
CAME_MAGAZORD_COLOR_DERIVATION_ITEM_ID=
```

Endpoint principal de plano dry-run:

```http
POST /admin/came-catalog/bling-products/16654503584/came-catalog-plan
```

Body exemplo:

```json
{
  "confirmedParentProductCode": "vgatinho-fluflu",
  "confirmedDerivativeProductCode": "vgatinho-fluflu-04",
  "confirmCodes": true,
  "confirmedStoreId": null,
  "confirmedOriginFiscal": 0,
  "confirmedType": 1,
  "confirmedCategoryId": 18,
  "confirmedBrandId": 154,
  "confirmedSizeValue": "04",
  "confirmedColorValue": "Cinza",
  "includePrice": true,
  "includeImages": false,
  "includeStock": false
}
```

Enquanto `CAME_MAGAZORD_STORE_ID` e os IDs de derivacao/itens estiverem ausentes, o plano retorna
payload parcial e blockers claros:

- `CAME_MAGAZORD_STORE_ID_NOT_CONFIRMED`
- `MAGAZORD_SIZE_DERIVATION_ID_NOT_CONFIRMED`
- `MAGAZORD_COLOR_DERIVATION_ID_NOT_CONFIRMED`
- `MAGAZORD_SIZE_DERIVATION_ITEM_NOT_CONFIRMED`
- `MAGAZORD_COLOR_DERIVATION_ITEM_NOT_CONFIRMED`

O endpoint antigo abaixo nao deve mais ser usado como contrato pronto:

```http
POST /admin/came-catalog/bling-products/16654503584/product-real-contract-preview
```

Ele agora retorna `CAME_PRODUCT_OLD_PAYLOAD_CONTRACT_INVALID` e aponta para `came-catalog-plan`.

O endpoint antigo de execucao tambem fica travado:

```http
POST /admin/came-catalog/bling-products/16654503584/product/execute-real-controlled
```

Ele retorna `CAME_PRODUCT_CREATE_FLOW_REQUIRES_PARENT_AND_DERIVATIVE_PLAN` e tambem preserva o
bloqueio da tentativa incerta anterior, se existir.

Endpoints futuros, ainda bloqueados e sem provider write nesta etapa:

```http
POST /admin/came-catalog/bling-products/16654503584/parent-product/execute-real-controlled
GET /admin/came-catalog/bling-products/16654503584/parent-product/verification
POST /admin/came-catalog/bling-products/16654503584/product-derivative/execute-real-controlled
```

Idempotencias novas, separadas do fluxo antigo:

```txt
CAME_PARENT_PRODUCT_CREATE:{accountId}:{blingProductId}:{parentProductCode}:{brandId}:{categoryId}:{storeId}
CAME_PRODUCT_DERIVATIVE_CREATE:{accountId}:{blingProductId}:{parentProductCode}:{derivativeProductCode}:{storeId}
```

A chave antiga `CAME_PRODUCT_CREATE:...` permanece apenas como auditoria/bloqueio do fluxo antigo
incerto. Nao reutilizar essa chave para o novo fluxo.

## Descoberta de loja e derivações

A Etapa 77 adiciona endpoints somente GET/read-only para descobrir ou confirmar os IDs que faltam
antes de qualquer tentativa real do novo fluxo Produto Pai + Produto Derivacao.

Mapeamento documental oficial:

```http
GET /admin/came-catalog/magazord/documented-endpoints
```

Fonte: documentacao oficial Magazord `https://docs.api.magazord.com.br/`.

Endpoints documentados que substituem as probes genericas.

Observacao importante: na documentacao OpenAPI a operacao aparece como `get/v2/...`, mas a URL
documentada completa usa o prefixo `/api`, por exemplo
`https://urlmagazord.com.br/api/v2/site/loja`. Como a conta local armazena
`magazordBaseUrl=https://mmoda.painel.magazord.com.br` sem `/api`, o providerPath usado pelo app
deve incluir `/api/v2/...`.

| Necessidade                               | Metodo | Path documentado                                                   |
| ----------------------------------------- | ------ | ------------------------------------------------------------------ |
| Listar lojas                              | GET    | `/api/v2/site/loja`                                                |
| Relacao loja x deposito                   | GET    | `/api/v2/estoqueLocalizacao/lojaDeposito`                          |
| Listar derivacoes                         | GET    | `/api/v2/site/derivacao`                                           |
| Listar itens de uma derivacao             | GET    | `/api/v2/site/derivacao/{id}/item`                                 |
| Ler Produto Pai                           | GET    | `/api/v2/site/produto/{codigoProduto}`                             |
| Ler derivacoes por Produto Pai            | GET    | `/api/v2/site/produto/{codigoProduto}/derivacao`                   |
| Ler derivacao especifica                  | GET    | `/api/v2/site/produto/{codigoProduto}/derivacao/{codigoDerivacao}` |
| Criar Produto Pai, futuro bloqueado       | POST   | `/api/v2/site/produto`                                             |
| Criar Produto Derivacao, futuro bloqueado | POST   | `/api/v2/site/produto/{codigoProduto}/derivacao`                   |

Nao usar mais como diagnostico CAME os paths genericos antigos:

- `/lojas`
- `/lojas?nome={query}`
- `/lojas?descricao={query}`
- `/sites`
- `/derivacoes`
- `/derivacoes?nome={query}`
- `/derivacoes?descricao={query}`
- `/produtos/derivacoes`
- `/derivacoes/{derivationId}/itens`
- `/produtos/derivacoes/{derivationId}/itens`

Status consolidado dos requisitos:

```http
GET /admin/came-catalog/requirements-status
```

Com os envs vazios, o retorno deve manter:

- `CAME_MAGAZORD_STORE_ID_NOT_CONFIRMED`
- `MAGAZORD_PRODUCT_ORIGEM_FISCAL_NOT_CONFIRMED`
- `MAGAZORD_SIZE_DERIVATION_ID_NOT_CONFIRMED`
- `MAGAZORD_COLOR_DERIVATION_ID_NOT_CONFIRMED`
- `MAGAZORD_SIZE_DERIVATION_ITEM_NOT_CONFIRMED`
- `MAGAZORD_COLOR_DERIVATION_ITEM_NOT_CONFIRMED`

Busca read-only de loja:

```http
GET /admin/came-catalog/magazord/stores/search?query=came&limit=20
```

Internamente, essa busca usa apenas paths documentados: primeiro `/api/v2/site/loja?ativo=1`, depois
`/api/v2/site/loja`, e pode usar `/api/v2/estoqueLocalizacao/lojaDeposito` como evidencia auxiliar de
relacao loja/deposito.

Busca read-only de derivacoes:

```http
GET /admin/came-catalog/magazord/derivations/search?query=tamanho&limit=20
GET /admin/came-catalog/magazord/derivations/search?query=cor&limit=20
```

Internamente, essa busca usa `/api/v2/site/derivacao`.

Busca read-only de itens de derivacao:

```http
GET /admin/came-catalog/magazord/derivations/{derivationId}/items/search?query=04&limit=20
GET /admin/came-catalog/magazord/derivations/{derivationId}/items/search?query=cinza&limit=20
```

Internamente, essa busca usa `/api/v2/site/derivacao/{id}/item`.

Esses endpoints tentam apenas GETs controlados, retornam `writesPerformed=false` e
`providerWritesPerformed=false`, e convertem `404`, falha de permissao ou erro de parser em
diagnostico estruturado. Se o path real nao estiver disponivel, o operador deve consultar o painel
Magazord e preencher manualmente, sem improvisar criacao de loja/derivacao/item nesta etapa.

Env/configs que podem ser preenchidos manualmente depois de confirmados:

```env
CAME_MAGAZORD_STORE_ID=
CAME_MAGAZORD_SIZE_DERIVATION_ID=
CAME_MAGAZORD_COLOR_DERIVATION_ID=
CAME_MAGAZORD_SIZE_DERIVATION_ITEM_ID=
CAME_MAGAZORD_COLOR_DERIVATION_ITEM_ID=
```

`origemFiscal=0` foi tratado como candidato para produto nacional normal:

```txt
Nacional, exceto as indicadas nos códigos 3 a 5
```

No plano, ele so fica confirmado quando o operador enviar:

```json
{
  "confirmedOriginFiscal": 0,
  "confirmOriginFiscal": true
}
```

Com loja, derivacoes e itens confirmados por body ou env, o plano deve montar payload sem `null`:

```json
{
  "confirmedParentProductCode": "vgatinho-fluflu",
  "confirmedDerivativeProductCode": "vgatinho-fluflu-04",
  "confirmCodes": true,
  "confirmedStoreId": 7,
  "confirmStore": true,
  "confirmedOriginFiscal": 0,
  "confirmOriginFiscal": true,
  "confirmedSizeDerivationId": 11,
  "confirmedColorDerivationId": 12,
  "confirmedSizeDerivationItemId": 104,
  "confirmedColorDerivationItemId": 205,
  "confirmDerivations": true
}
```

Se algum item de derivacao nao existir, nao criar automaticamente. O proximo passo deve ser um
prompt separado para decidir se a criacao controlada de derivacao/item e necessaria. As flags reais
seguem desligadas: `CAME_PARENT_PRODUCT_REAL_ENABLED=false` e
`CAME_PRODUCT_DERIVATIVE_REAL_ENABLED=false`.

## Execução real controlada do Produto Pai CAME

A Etapa 78 prepara a rota real-controlada do Produto Pai, mas a execucao continua dependente de
janela operacional explicita. A rota usa o contrato corrigido e o path com prefixo `/api`:

Antes de alterar qualquer path de catalogo CAME, rodar o contract checker local:

```bash
npm run contract:magazord
```

Ele valida `docs/api/magazord-openapi.yaml` contra os endpoints criticos do fluxo e teria bloqueado
o uso antigo de `/api/produtos` para Produto Pai.

```http
POST /admin/came-catalog/bling-products/16654503584/parent-product/execute-real-controlled
```

Provider write futuro, se todos os guards passarem:

```http
POST /api/v2/site/produto
```

Payload esperado:

```json
{
  "codigo": "vgatinho-fluflu",
  "nome": "Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito",
  "marca": 154,
  "tipo": 1,
  "origemFiscal": 0,
  "ativo": true,
  "categorias": [18],
  "derivacoes": [2, 1],
  "produtoLoja": [{ "loja": 1 }]
}
```

Antes de qualquer `POST`, a rota faz preflight read-only:

```http
GET /api/v2/site/produto/vgatinho-fluflu
```

Se o Produto Pai ja existir, bloqueia com `CAME_PARENT_PRODUCT_ALREADY_EXISTS`. Se o GET retornar
404, o Produto Pai e tratado como ausente e os demais guards decidem se poderia seguir. Se o GET
falhar de forma incerta, bloqueia com `CAME_PARENT_PRODUCT_PRECHECK_UNCERTAIN`.

Se ja houver uma tentativa anterior registrada como `FAILED` para a mesma idempotency key no path
atual `/api/v2/site/produto`, mesmo que nao seja incerta, o endpoint bloqueia novo POST com
`CAME_PARENT_PRODUCT_PREVIOUS_FAILED_RESULT_REQUIRES_DIAGNOSTIC`.

A tentativa antiga com `404` em `/api/produtos` fica registrada como historico de path legado e nao
deve bloquear automaticamente o fluxo corrigido. Ela aparece como
`CAME_PARENT_PRODUCT_PREVIOUS_FAILED_OLD_PATH_NOT_BLOCKING_CORRECTED_PATH`, para deixar claro que o
diagnostico levou ao path documentado novo.

Guards operacionais principais:

- `CAME_PARENT_PRODUCT_REAL_ENABLED=true` somente durante a janela.
- `CAME_PRODUCT_REAL_ENABLED=false`.
- `CAME_PRODUCT_DERIVATIVE_REAL_ENABLED=false`.
- `CAME_STOCK_MOVEMENT_REAL_ENABLED=false`.
- `CAME_PARENT_PRODUCT_ALLOWED_CODES=vgatinho-fluflu`.
- `CAME_MAGAZORD_STORE_ID=1`.
- confirmar codigos, loja, origemFiscal e derivacoes no body.
- usar a phrase `I_UNDERSTAND_THIS_CREATES_REAL_CAME_PARENT_PRODUCT`.

Body operacional:

```json
{
  "confirmedParentProductCode": "vgatinho-fluflu",
  "confirmedDerivativeProductCode": "vgatinho-fluflu-04",
  "confirmCodes": true,
  "confirmedStoreId": 1,
  "confirmStore": true,
  "confirmedOriginFiscal": 0,
  "confirmOriginFiscal": true,
  "confirmedType": 1,
  "confirmedCategoryId": 18,
  "confirmedBrandId": 154,
  "confirmedSizeDerivationId": 2,
  "confirmedColorDerivationId": 1,
  "confirmedSizeDerivationItemId": 21,
  "confirmedColorDerivationItemId": 158,
  "confirmedSizeValue": "4",
  "confirmedColorValue": "Cinza",
  "confirmDerivations": true,
  "includeImages": false,
  "includePrice": true,
  "includeStock": false,
  "confirmationPhrase": "I_UNDERSTAND_THIS_CREATES_REAL_CAME_PARENT_PRODUCT"
}
```

Idempotencia do Produto Pai:

```txt
CAME_PARENT_PRODUCT_CREATE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vgatinho-fluflu:154:18:1
```

Depois de uma tentativa, verificar somente por GET/read-only:

```http
GET /admin/came-catalog/bling-products/16654503584/parent-product/verification
```

Se `found=true`, o proximo passo e preparar a criacao real controlada do Produto Derivacao. Se
`found=false`, nao criar derivacao nem estoque; diagnosticar a tentativa do Produto Pai antes de
qualquer retry.

## Produto Derivacao apos Produto Pai criado

Estado confirmado:

- Produto Pai `vgatinho-fluflu` foi criado por `POST /api/v2/site/produto`.
- Verificacao read-only do Produto Pai retornou `found=true` em
  `/api/v2/site/produto/vgatinho-fluflu`.
- Produto Derivacao `vgatinho-fluflu-04` ainda nao deve ser criado nesta etapa.
- Estoque, preco, imagem e sync em massa permanecem fora do fluxo.

Endpoint correto da futura Produto Derivacao:

```http
POST /api/v2/site/produto/vgatinho-fluflu/derivacao
```

Payload esperado:

```json
{
  "codigo": "vgatinho-fluflu-04",
  "nome": "Vestido Infantil Blogueira Gatinhos Verão Confortável Bonito - Cinza - 4",
  "ativo": true,
  "derivacoes": [
    {
      "derivacao": 2,
      "derivacaoItemId": 21,
      "valor": "4"
    },
    {
      "derivacao": 1,
      "derivacaoItemId": 158,
      "valor": "Cinza"
    }
  ],
  "lojas": [1]
}
```

Use estes endpoints para preflight e leitura segura:

```http
GET /admin/came-catalog/bling-products/16654503584/product-derivative/readiness
POST /admin/came-catalog/bling-products/16654503584/product-derivative/preflight
GET /admin/came-catalog/bling-products/16654503584/product-derivative/verification
```

`readiness` e `preflight` nunca executam escrita provider, mesmo se alguma flag real estiver ligada.
Eles existem para evitar usar `execute-real-controlled` como preview durante uma janela real.

Flags para esta etapa:

- `CAME_PARENT_PRODUCT_REAL_ENABLED=false`
- `CAME_PRODUCT_DERIVATIVE_REAL_ENABLED=false`
- `CAME_STOCK_MOVEMENT_REAL_ENABLED=false`
- `CAME_PRODUCT_REAL_ENABLED=false`

Na futura janela real da derivacao, somente
`CAME_PRODUCT_DERIVATIVE_REAL_ENABLED=true` deve ser ligada temporariamente. A flag do Produto Pai
nao deve ser ligada para criar derivacao; ela serve apenas para criar o Produto Pai.

Guards esperados da derivacao:

- Produto Pai encontrado por GET read-only ou idempotencia do parent `COMPLETED`.
- Produto Derivacao ainda nao encontrada por GET read-only.
- `CAME_PRODUCT_DERIVATIVE_ALLOWED_CODES` permite somente `vgatinho-fluflu-04`.
- `CAME_MAGAZORD_STORE_ID=1`.
- Payload sem `null`, sem `undefined` e sem campos de estoque, preco ou imagem.
- `requestPreview.providerPath=/api/v2/site/produto/vgatinho-fluflu/derivacao`.

Se o Produto Pai nao for encontrado, o blocker correto e
`CAME_PARENT_PRODUCT_NOT_FOUND_FOR_DERIVATIVE_CREATE`. Nao deve aparecer
`CAME_PARENT_PRODUCT_REAL_DISABLED` como blocker da derivacao, porque a criacao do Produto Pai ja foi
concluida e sua flag real deve permanecer desligada.

Checklist para a futura janela real da derivacao:

1. Rodar `npm run contract:magazord`.
2. Confirmar `/health`.
3. Rodar `parent-product/verification` e exigir `found=true`.
4. Rodar `product-derivative/verification` e exigir `found=false`.
5. Rodar `product-derivative/readiness` ou `product-derivative/preflight`.
6. Conferir payload e `requestPreview.providerPath`.
7. Ligar somente `CAME_PRODUCT_DERIVATIVE_REAL_ENABLED=true`.
8. Executar `product-derivative/execute-real-controlled` uma unica vez.
9. Desligar a flag imediatamente.
10. Verificar por GET/read-only.

## Pos-derivacao: preco e estoque

Depois que o Produto Pai `vgatinho-fluflu` e a Produto Derivacao
`vgatinho-fluflu-04` estiverem verificados com `found=true`, as proximas etapas devem continuar
separadas:

1. preparar e, se aprovado em prompt futuro, executar somente preco;
2. preparar e, se aprovado em prompt futuro, executar somente estoque.

Endpoints read-only/preflight:

```http
GET /admin/came-catalog/bling-products/16654503584/post-derivative-readiness
GET /admin/came-catalog/bling-products/16654503584/price/readiness
GET /admin/came-catalog/bling-products/16654503584/stock/readiness
```

Esses endpoints nunca executam `POST`, nunca ligam flags reais e devem retornar
`writesPerformed=false` e `providerWritesPerformed=false`.

Consultas Magazord documentadas usadas como leitura:

```http
GET /api/v1/listPreco
GET /api/v1/listEstoque
GET /api/v1/listMovimentacaoEstoque
```

Payload futuro de preco, somente preview:

```json
[
  {
    "produto": "vgatinho-fluflu-04",
    "tabelaPreco": "<id-confirmado>",
    "precoVenda": 26.05
  }
]
```

Enquanto a tabela de preco nao estiver confirmada por operador/painel, manter o blocker
`CAME_PRICE_TABLE_NOT_CONFIRMED`. Nao inventar `tabelaPreco`.

Flags seguras para preco:

```text
CAME_PRICE_REAL_ENABLED=false
CAME_PRICE_ALLOWED_DERIVATIVE_CODES=vgatinho-fluflu-04
CAME_PRICE_TABLE_ID=<id-da-tabela-confirmada>
```

Payload futuro de estoque, somente preview:

```json
{
  "produto": "vgatinho-fluflu-04",
  "deposito": 251,
  "quantidade": 1,
  "tipo": 1,
  "tipoOperacao": 1,
  "origemMovimento": 1,
  "observacao": "Piloto controlado CAME KIDS deposito 251"
}
```

Mesmo com Produto Pai e Produto Derivacao criados, estoque real continua bloqueado. Se a tentativa
incerta antiga ainda existir em `IdempotencyKey` ou `SyncLog`, preservar o blocker
`CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_REQUIRES_DIAGNOSTIC`. Se a origem de movimento nao estiver
allowlisted/confirmada, preservar `MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED`.

Nao misturar preco e estoque na mesma janela real. Nao habilitar `CAME_PRICE_REAL_ENABLED` e
`CAME_STOCK_MOVEMENT_REAL_ENABLED` ao mesmo tempo.

## Preco CAME: confirmacao da tabela de preco

Produto Pai `vgatinho-fluflu` e Produto Derivacao `vgatinho-fluflu-04` ja existem na
Magazord. A proxima preparacao de preco continua read-only/preflight: nao executar
`POST /api/v1/preco` nesta etapa.

Endpoints documentados no OpenAPI local para diagnostico:

```text
GET /api/v2/site/tabelaPreco
GET /api/v2/site/tabelaPrecoItem
GET /api/v1/listPreco
POST /api/v1/preco
```

Endpoints admin seguros:

```text
GET /admin/came-catalog/bling-products/16654503584/price/tables-diagnostic
GET /admin/came-catalog/bling-products/16654503584/price/readiness
POST /admin/came-catalog/bling-products/16654503584/price/preflight
```

`tables-diagnostic` tenta listar tabelas e itens de tabela usando apenas GET. Se a API nao
permitir descobrir a tabela correta, manter o blocker
`CAME_PRICE_TABLE_REQUIRES_OPERATOR_CONFIRMATION` e confirmar o ID no painel Magazord.

Preco candidato vindo do Bling para o piloto: `26.05`.

Exemplo de preflight com tabela confirmada:

```json
{
  "confirmedDerivativeProductCode": "vgatinho-fluflu-04",
  "confirmedPriceTableId": 1,
  "confirmPriceTable": true,
  "confirmedPrice": 26.05,
  "confirmPrice": true
}
```

Payload futuro esperado, ainda somente preview:

```json
[
  {
    "produto": "vgatinho-fluflu-04",
    "tabelaPreco": 1,
    "precoVenda": 26.05
  }
]
```

Config segura para remover apenas o blocker de allowlist:

```text
CAME_PRICE_REAL_ENABLED=false
CAME_PRICE_ALLOWED_DERIVATIVE_CODES=vgatinho-fluflu-04
CAME_PRICE_TABLE_ID=<id-da-tabela-confirmada>
```

Para o piloto atual, a tabela recomendada por GET read-only foi `1 / Mmoda`; portanto a
configuracao de preflight esperada e:

```text
CAME_PRICE_REAL_ENABLED=false
CAME_PRICE_ALLOWED_DERIVATIVE_CODES=vgatinho-fluflu-04
CAME_PRICE_TABLE_ID=1
```

Depois de recriar o app, confirmar no container:

```powershell
docker exec bling-magazord-app printenv CAME_PRICE_ALLOWED_DERIVATIVE_CODES
docker exec bling-magazord-app printenv CAME_PRICE_TABLE_ID
docker exec bling-magazord-app printenv CAME_PRICE_REAL_ENABLED
```

Nao usar wildcard. Nao ligar `CAME_PRICE_REAL_ENABLED` nesta etapa. Estoque permanece separado
e continua bloqueado pelos diagnostics existentes, incluindo a tentativa incerta anterior.

### Execucao real-controlada de preco CAME

Quando Produto Pai e Produto Derivacao estiverem `found=true`, o preco pode ser executado em uma
janela propria, separada de estoque, imagem e sync em massa.

Pre-condicoes:

- `CAME_PRICE_ALLOWED_DERIVATIVE_CODES=vgatinho-fluflu-04`
- `CAME_PRICE_TABLE_ID=1`
- ligar temporariamente apenas `CAME_PRICE_REAL_ENABLED=true`
- manter `CAME_PARENT_PRODUCT_REAL_ENABLED=false`
- manter `CAME_PRODUCT_DERIVATIVE_REAL_ENABLED=false`
- manter `CAME_STOCK_MOVEMENT_REAL_ENABLED=false`
- manter `CAME_PRODUCT_REAL_ENABLED=false`

Preview seguro:

```http
POST /admin/came-catalog/bling-products/16654503584/price/preflight
```

Execucao real-controlada, somente uma vez:

```http
POST /admin/came-catalog/bling-products/16654503584/price/execute-real-controlled
```

Body:

```json
{
  "confirmedDerivativeProductCode": "vgatinho-fluflu-04",
  "confirmedPriceTableId": 1,
  "confirmPriceTable": true,
  "confirmedPrice": 26.05,
  "confirmPrice": true,
  "confirmationPhrase": "I_UNDERSTAND_THIS_UPDATES_REAL_CAME_PRICE"
}
```

O provider write esperado e exatamente `POST /api/v1/preco` com payload:

```json
[
  {
    "produto": "vgatinho-fluflu-04",
    "tabelaPreco": 1,
    "precoVenda": 26.05
  }
]
```

Depois da tentativa, desligar imediatamente `CAME_PRICE_REAL_ENABLED=false`, reiniciar/recriar o app
se necessario, e verificar somente por leitura (`price/preflight` ou readiness com `GET
/api/v1/listPreco`). Nao repetir em caso de timeout, 5xx, erro de rede ou resposta ambigua.

### Estoque CAME: diagnostico apos preco aplicado

Estado atual do piloto:

- Produto Pai `vgatinho-fluflu` criado e verificado.
- Produto Derivacao `vgatinho-fluflu-04` criada e verificada.
- Preco `26.05` aplicado na tabela `1 / Mmoda`.
- Estoque ainda nao foi movimentado nesta fase.

Endpoints seguros desta etapa:

```http
GET /admin/came-catalog/bling-products/16654503584/stock/uncertain-attempt-report
GET /admin/came-catalog/bling-products/16654503584/stock/readiness
POST /admin/came-catalog/bling-products/16654503584/stock/preflight
```

Leituras Magazord usadas pelo readiness/preflight:

```http
GET /api/v1/listEstoque?produto=vgatinho-fluflu-04&deposito=251&limit=20
GET /api/v1/listMovimentacaoEstoque?produto=vgatinho-fluflu-04&deposito=251&limit=20
```

Payload futuro de estoque, ainda somente preview:

```json
{
  "produto": "vgatinho-fluflu-04",
  "deposito": 251,
  "quantidade": 1,
  "tipo": 1,
  "tipoOperacao": 1,
  "origemMovimento": 1,
  "observacao": "Piloto controlado CAME KIDS deposito 251"
}
```

Body seguro para `stock/preflight`:

```json
{
  "confirmedDerivativeProductCode": "vgatinho-fluflu-04",
  "confirmedDepositId": 251,
  "confirmDeposit": true,
  "confirmedQuantity": 1,
  "confirmQuantity": true,
  "confirmedStockType": 1,
  "confirmedOperationType": 1,
  "confirmedOriginMovement": 1,
  "confirmOriginMovement": true
}
```

Flags futuras, ainda desligadas:

```text
CAME_STOCK_MOVEMENT_REAL_ENABLED=false
CAME_STOCK_MOVEMENT_ALLOWED_DERIVATIVE_CODES=vgatinho-fluflu-04
CAME_STOCK_MOVEMENT_ALLOWED_DEPOSIT_IDS=251
CAME_STOCK_MOVEMENT_ALLOWED_ORIGIN_MOVEMENTS=1
```

A tentativa incerta anterior de estoque continua bloqueando qualquer janela real ate haver resolucao
manual/documentada. Nao limpar idempotencia, nao reparar automaticamente e nao repetir `POST
/api/v1/estoque` nesta etapa.

## Resolução auditada da tentativa incerta de estoque legado

A tentativa incerta antiga de estoque CAME usou o codigo legado `vestido-gatinho-fluflu-cinza-04`. O codigo correto da Produto Derivacao atual e `vgatinho-fluflu-04`.

Antes de qualquer estoque real, usar apenas leituras documentadas:

- `GET /admin/came-catalog/bling-products/16654503584/stock/legacy-uncertain-attempt-audit`
- `GET /api/v1/listEstoque?produto=vestido-gatinho-fluflu-cinza-04&deposito=251&limit=20`
- `GET /api/v1/listMovimentacaoEstoque?produto=vestido-gatinho-fluflu-cinza-04&deposito=251&limit=20`
- `GET /api/v1/listEstoque?produto=vgatinho-fluflu-04&deposito=251&limit=20`
- `GET /api/v1/listMovimentacaoEstoque?produto=vgatinho-fluflu-04&deposito=251&limit=20`

Se todas as leituras retornarem `total=0` e `data=[]`, a tentativa antiga pode ser marcada localmente como `LEGACY_CODE_NOT_BLOCKING_CURRENT_DERIVATIVE`. Isso nao confirma sucesso provider, nao altera estoque e nao converte a idempotency key antiga de `FAILED` para `COMPLETED`.

Resolucao local auditada, sem provider write:

```http
POST /admin/came-catalog/bling-products/16654503584/stock/legacy-uncertain-attempt/resolve-local
```

Body:

```json
{
  "confirmedLegacyDerivativeCode": "vestido-gatinho-fluflu-cinza-04",
  "confirmedCurrentDerivativeCode": "vgatinho-fluflu-04",
  "confirmedDepositId": 251,
  "confirmNoStockForLegacyCode": true,
  "confirmNoMovementsForLegacyCode": true,
  "confirmNoStockForCurrentCode": true,
  "confirmNoMovementsForCurrentCode": true,
  "confirmationPhrase": "I_UNDERSTAND_THIS_ONLY_RESOLVES_LOCAL_LEGACY_STOCK_ATTEMPT"
}
```

A resolucao grava somente metadata/auditoria local na idempotency key antiga e um SyncLog local. Ela preserva o erro original, `providerWritesPerformed` original e o status `FAILED`.

Depois da resolucao local, `stock/readiness` troca o blocker da tentativa incerta por warning `CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_RESOLVED_AS_LEGACY_CODE`. O estoque real continua bloqueado ate configurar e confirmar, em uma etapa futura separada:

- `CAME_STOCK_MOVEMENT_ALLOWED_DERIVATIVE_CODES=vgatinho-fluflu-04`
- `CAME_STOCK_MOVEMENT_ALLOWED_DEPOSIT_IDS=251`
- `CAME_STOCK_MOVEMENT_ALLOWED_ORIGIN_MOVEMENTS=1`
- `CAME_STOCK_MOVEMENT_REAL_ENABLED=false` ate a janela real-controlada

Nao repetir `POST /api/v1/estoque`, nao limpar idempotency key e nao criar movimentacao corretiva nesta etapa.

## Estoque CAME: desbloqueio de contrato/preflight

Depois da resolucao local auditada, a tentativa incerta antiga vira apenas o warning
`CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_RESOLVED_AS_LEGACY_CODE`. Ela nao libera estoque
real automaticamente.

Configuracoes futuras para remover blockers de contrato/preflight:

```env
CAME_STOCK_MOVEMENT_ALLOWED_DERIVATIVE_CODES=vgatinho-fluflu-04
CAME_STOCK_MOVEMENT_ALLOWED_DEPOSIT_IDS=251
CAME_STOCK_MOVEMENT_ALLOWED_ORIGIN_MOVEMENTS=1
CAME_STOCK_MOVEMENT_REAL_ENABLED=false
```

`origemMovimento=1` foi confirmado pelo operador como "Entrada por Acerto s/ Valorizacao" e
e o valor correto para a entrada/carga inicial deste piloto. `origemMovimento=8` fica apenas
como referencia de saida, "Saida por Acerto s/ Valorizacao", e nao deve ser usado neste
preflight de entrada.

Preflight seguro, sem provider write:

```http
POST /admin/came-catalog/bling-products/16654503584/stock/preflight
```

Body:

```json
{
  "confirmedDerivativeProductCode": "vgatinho-fluflu-04",
  "confirmDerivativeProductCode": true,
  "confirmedDepositId": 251,
  "confirmDeposit": true,
  "confirmedQuantity": 1,
  "confirmQuantity": true,
  "confirmedOriginMovement": 1,
  "confirmOriginMovement": true
}
```

Execute bloqueado para conferir os guards, ainda sem provider write:

```http
POST /admin/came-catalog/bling-products/16654503584/stock/execute-real-controlled
```

Com as allowlists e confirmacoes corretas, o execute deve bloquear por
`CAME_STOCK_MOVEMENT_REAL_DISABLED` enquanto `CAME_STOCK_MOVEMENT_REAL_ENABLED=false`, sem
`CAME_STOCK_MOVEMENT_DERIVATIVE_CODE_NOT_ALLOWED` e sem
`MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED`.

Payload futuro esperado:

```json
{
  "produto": "vgatinho-fluflu-04",
  "deposito": 251,
  "quantidade": 1,
  "tipo": 1,
  "tipoOperacao": 1,
  "origemMovimento": 1,
  "observacao": "Piloto controlado CAME KIDS deposito 251"
}
```

Proxima etapa real so deve acontecer em janela separada, com `CAME_STOCK_MOVEMENT_REAL_ENABLED`
ligado temporariamente pelo operador e exatamente uma chamada real para `POST /api/v1/estoque`.

## Fechamento do piloto CAME

O piloto `vgatinho-fluflu-04` foi concluido com as etapas reais controladas separadas:

- Produto Pai `vgatinho-fluflu`: criado via `POST /api/v2/site/produto` e verificado por `GET /api/v2/site/produto/vgatinho-fluflu`.
- Produto Derivacao `vgatinho-fluflu-04`: criada via `POST /api/v2/site/produto/vgatinho-fluflu/derivacao` e verificada por `GET /api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04`.
- Preco: aplicado via `POST /api/v1/preco` para `tabelaPreco=1`, `precoVenda=26.05`, e confirmado por `GET /api/v1/listPreco`.
- Estoque: movimentado uma unica vez via `POST /api/v1/estoque` para deposito `251`, quantidade `1`, e confirmado por `GET /api/v1/listEstoque` e `GET /api/v1/listMovimentacaoEstoque`.

Relatorio final read-only:

```http
GET /admin/came-catalog/bling-products/16654503584/final-pilot-report
```

Esse endpoint agrega apenas leituras `GET` do provider e consultas locais de `IdempotencyKey`/`SyncLog`. Ele deve retornar `writesPerformed=false` e `providerWritesPerformed=false`.

Idempotencias concluídas:

- `CAME_PARENT_PRODUCT_CREATE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vgatinho-fluflu:154:18:1`
- `CAME_PRODUCT_DERIVATIVE_CREATE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vgatinho-fluflu:vgatinho-fluflu-04:1`
- `CAME_PRICE_UPDATE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vgatinho-fluflu-04:1:26.05`
- `CAME_STOCK_MOVEMENT:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vgatinho-fluflu-04:251:1:1:1`

SyncLogs de sucesso:

- Produto Pai: `e0019811-8568-47d8-9e4e-ac9fb37e362c`
- Produto Derivacao: `b992178d-d567-454e-a523-eee64d23a402`
- Preco: `65cf350e-e7dd-4f30-a9fb-a6a2ecf0c437`
- Estoque: `2f5a7d59-5004-4032-85f9-6d64817401d5`

Tentativa antiga de estoque:

- Codigo legado: `vestido-gatinho-fluflu-cinza-04`
- Status preservado: `FAILED`
- SyncLog antigo: `644fa58e-b845-4ca5-bd97-6cb2a5f12d32`
- Resolucao local: `LEGACY_CODE_NOT_BLOCKING_CURRENT_DERIVATIVE`
- Warning esperado: `CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_RESOLVED_AS_LEGACY_CODE`

Flags finais obrigatorias:

```env
CAME_PARENT_PRODUCT_REAL_ENABLED=false
CAME_PRODUCT_DERIVATIVE_REAL_ENABLED=false
CAME_PRICE_REAL_ENABLED=false
CAME_STOCK_MOVEMENT_REAL_ENABLED=false
CAME_PRODUCT_REAL_ENABLED=false
```

Prova de nao repeticao:

- `parent-product/execute-real-controlled` deve bloquear por flag false e/ou Produto Pai existente/idempotencia concluida.
- `product-derivative/execute-real-controlled` deve bloquear por flag false e/ou derivacao existente/idempotencia concluida.
- `price/execute-real-controlled` deve bloquear por `CAME_PRICE_REAL_DISABLED` e `CAME_PRICE_ALREADY_UPDATED`.
- `stock/execute-real-controlled` deve bloquear por `CAME_STOCK_MOVEMENT_REAL_DISABLED` e `CAME_STOCK_MOVEMENT_ALREADY_EXECUTED`.

Ainda nao foi feito:

- Envio de imagem.
- Sync em massa.
- Generalizacao multi-produto.
- Fila automatica.
- Polling automatico.

Proximos passos recomendados: congelar o piloto como evidencia, manter as flags reais desligadas, revisar o relatorio final e planejar qualquer generalizacao em prompts separados com novos guards e novas allowlists.

## Runbook para proximo produto CAME

Este runbook repete o padrao do piloto `vgatinho-fluflu-04` para um novo produto, sem transformar o processo em sync em massa. Cada produto deve ter codigos, allowlists e idempotencias proprias.

Pre-requisitos:

- `npm run contract:magazord` passa antes de qualquer janela real.
- Todas as flags reais estao `false` no `.env` e no container.
- Allowlist especifica, sem wildcard e sem multiplos produtos acidentais.
- Bling product ID confirmado pelo operador.
- Codigo de Produto Pai e codigo de Produto Derivacao confirmados e validos para Magazord.
- Marca, categoria, loja, derivacoes e itens de derivacao confirmados.
- `tabelaPreco` confirmada.
- Deposito e `origemMovimento` confirmados.
- `final-pilot-report` do piloto anterior conferido para provar que nao ha pendencias abertas.

Ordem obrigatoria:

1. Readiness geral e contrato OpenAPI.
2. Produto Pai preflight.
3. Produto Pai janela real, com uma unica flag real ligada e uma unica chamada.
4. Produto Pai verification read-only.
5. Produto Derivacao preflight.
6. Produto Derivacao janela real, com uma unica flag real ligada e uma unica chamada.
7. Produto Derivacao verification read-only.
8. Preco preflight.
9. Preco janela real, com uma unica flag real ligada e uma unica chamada.
10. Preco verification/readiness read-only.
11. Estoque preflight.
12. Estoque janela real, com uma unica flag real ligada e uma unica chamada.
13. Estoque/movimentacoes verification read-only.
14. Relatorio final read-only e snapshot markdown.

Regras de seguranca:

- Uma flag real por vez.
- Uma escrita real por etapa.
- Desligar a flag imediatamente depois da tentativa real.
- Nunca repetir automaticamente apos timeout, 5xx, erro de rede ou resposta ambigua.
- Usar somente GET/readiness/preflight para verificar.
- Nunca executar sync em massa junto com o piloto unitario.
- Nao misturar imagem na mesma janela de produto/preco/estoque.
- Nao usar wildcard em allowlists.
- Nao usar `execute-real-controlled` como preview quando a flag real estiver ligada.

Rate limit ou 500 em leitura:

- Nao compensar uma falha de leitura com provider write.
- Repetir somente o GET uma vez.
- Se persistir, parar e registrar diagnostico.
- Idempotencias locais `COMPLETED` podem ser usadas como evidencia operacional, mas nao substituem uma nova escrita.

Interpretacao de idempotencia:

- `COMPLETED` bloqueia repeticao.
- `FAILED` com resultado incerto exige diagnostico manual/read-only.
- Tentativa legada resolvida continua `FAILED`; ela nao vira `COMPLETED`.
- Cada novo produto deve gerar novas keys com os codigos atuais, deposito, quantidade, tipo, tipoOperacao e origem.

Fechamento do piloto:

- Rodar `GET /admin/came-catalog/bling-products/{blingProductId}/final-pilot-report`.
- Gerar snapshot markdown em `docs/reports/`.
- Confirmar flags reais `false`.
- Provar que todos os `execute-real-controlled` bloqueiam sem write.
- Varrer segredos antes de preparar commit.

## Plano de generalizacao futura

A generalizacao deve ser implementada em etapas separadas, depois do piloto congelado:

- Transformar os fluxos unitarios em servicos parametrizados por produto, conta, loja, marca, categoria, derivacoes, preco e deposito.
- Suportar multiplos produtos por fila/job controlado, com limite baixo e allowlist explicita.
- Criar dashboard de readiness por produto, com status de Produto Pai, Derivacao, Preco, Estoque, idempotencias e SyncLogs.
- Manter selecao segura por allowlist; sem wildcard e sem descoberta automatica que escreva.
- Implementar imagem como etapa separada, com preflight proprio e flag propria.
- Documentar rollback manual/operacional sem automatizar DELETE/PUT corretivo.
- Melhorar observabilidade de rate limit, 429, 5xx e leituras diagnosticas.
- Nao ativar sync em massa ate existir aprovacao operacional, limites, pausas e relatorio por item.
- Manter o padrao de uma escrita real por etapa para qualquer primeiro item de uma nova categoria de fluxo.

## Hardening pos-piloto: bloqueio deterministico antes de leituras frageis

Depois do fechamento do piloto, o `stock/execute-real-controlled` com a flag real desligada podia exibir blockers confusos de leitura, como Produto Pai ou Produto Derivacao nao encontrados, quando uma leitura provider transitava por rate limit, 5xx ou instabilidade momentanea. O estado do piloto ja estava comprovado por idempotencias locais `COMPLETED`, SyncLogs `SUCCESS` e pelo `final-pilot-report`.

Regra aplicada aos endpoints `execute-real-controlled`:

- Se a flag real da etapa esta `false`, o endpoint bloqueia cedo por flag desligada.
- Se a idempotencia local da etapa ja esta `COMPLETED`, o endpoint bloqueia cedo por execucao ja realizada.
- Nesses estados bloqueados, falhas de GET provider nao devem virar blocker critico principal.
- Leituras provider opcionais ou indisponiveis devem aparecer como `warnings`, `diagnostics` ou `providerReadWarnings`.
- `writesPerformed=false` e `providerWritesPerformed=false` continuam obrigatorios em qualquer bloqueio.

Para estoque ja executado, o retorno esperado com flags finais desligadas e:

- `CAME_STOCK_MOVEMENT_REAL_DISABLED`
- `CAME_STOCK_MOVEMENT_ALREADY_EXECUTED`
- `diagnostics.providerReadsSkipped=true`, quando o bloqueio local ja torna desnecessario consultar o provider.

Isso nao enfraquece janelas reais futuras. Quando a flag real estiver `true` e o endpoint estiver prestes a fazer uma escrita, o fluxo continua exigindo readiness/preflight atualizado, leituras provider obrigatorias e todos os guards antes de qualquer `POST`.

Como interpretar diagnosticos de leitura:

- `blockers` sao motivos deterministico-operacionais que impedem execucao.
- `warnings` sao avisos que nao mudam o bloqueio principal.
- `diagnostics` explicam leituras puladas ou falhas transitorias.
- Uma falha transitoria de leitura em estado ja bloqueado nao autoriza nova escrita nem invalida o piloto.

Esse hardening serve apenas para reduzir ruido operacional depois de execucoes ja fechadas. Ele nao libera repeticao, nao altera idempotencia e nao executa nenhum provider write.

## Imagem CAME: readiness/preflight

Estado atual: Produto Pai `vgatinho-fluflu`, Produto Derivacao `vgatinho-fluflu-04`,
preco e estoque ja foram criados/verificados. Imagem permanece como etapa separada.

Contrato OpenAPI local encontrado:

- `GET /api/v2/site/midia`: consulta de midias.
- `POST /api/v2/site/midia/upload`: cadastro/upload de midia. Para imagem, o contrato usa arquivo/base64 ou multipart, nao URL remota simples.
- `GET|POST|PUT|DELETE /api/v2/site/produto/{codigoProduto}/derivacao/{codigo}/midia`: consulta e relacao de midia com Produto Derivacao.
- `GET /api/v2/site/produto/{codigoProduto}/midias`: consulta de midias do Produto Pai.
- `POST /api/v2/site/produto/{codigoProduto}/midiaMultiplo`: relacao multipla de midias com derivacoes.

Endpoints admin seguros:

- `GET /admin/came-catalog/bling-products/16654503584/image/readiness`
- `POST /admin/came-catalog/bling-products/16654503584/image/preflight`

O readiness/preflight:

- le somente Produto Pai, Produto Derivacao e produto Bling;
- extrai imagens do Bling;
- rejeita `file://`, `data:`, URLs invalidas e rede local/privada;
- sanitiza query strings sensiveis em previews/logs;
- deduplica por URL canonica sem tokens;
- seleciona no maximo `CAME_IMAGE_MAX_IMAGES` imagens, default `1`;
- recomenda target `DERIVATIVE`, pois o contrato documenta relacao especifica para derivacao;
- monta preview de upload em `/api/v2/site/midia/upload` e relacao em `/api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04/midia`;
- nao baixa binario, nao gera base64 e nao chama POST provider.

Flags/configs seguras:

```env
CAME_IMAGE_REAL_ENABLED=false
CAME_IMAGE_ALLOWED_DERIVATIVE_CODES=
CAME_IMAGE_ALLOWED_PARENT_CODES=
CAME_IMAGE_MAX_IMAGES=1
CAME_IMAGE_VALIDATE_HEAD_ENABLED=false
```

Exemplo futuro, ainda com flag real desligada:

```env
CAME_IMAGE_ALLOWED_DERIVATIVE_CODES=vgatinho-fluflu-04
CAME_IMAGE_ALLOWED_PARENT_CODES=vgatinho-fluflu
CAME_IMAGE_REAL_ENABLED=false
```

Blockers esperados:

- `CAME_IMAGE_NO_SOURCE_IMAGES_FOUND`: Bling nao trouxe imagens.
- `CAME_IMAGE_NO_VALID_CANDIDATES`: nenhuma URL passou na validacao.
- `CAME_IMAGE_URL_INVALID`: URL de origem invalida.
- `CAME_IMAGE_URL_PRIVATE_NETWORK_BLOCKED`: URL local/privada.
- `CAME_IMAGE_DERIVATIVE_CODE_NOT_ALLOWED`: derivacao nao esta na allowlist futura.
- `CAME_IMAGE_TARGET_SCOPE_CONFIRMATION_REQUIRED`: target nao confirmado no preflight.

## Imagem CAME: execucao real-controlada

Fluxo unitario do piloto `vgatinho-fluflu-04`:

1. Manter todas as flags reais false e abrir temporariamente somente `CAME_IMAGE_REAL_ENABLED=true`.
2. Confirmar `CAME_IMAGE_ALLOWED_DERIVATIVE_CODES=vgatinho-fluflu-04`.
3. Rodar `image/source-diagnostic` e `image/preflight` com `confirmedDerivativeProductCode=vgatinho-fluflu-04` e `confirmDerivativeProductCode=true`.
4. Executar uma unica vez `POST /admin/came-catalog/bling-products/16654503584/image/execute-real-controlled` com a frase `I_UNDERSTAND_THIS_UPLOADS_AND_LINKS_REAL_CAME_IMAGE`.
5. O fluxo faz no maximo dois writes provider: `POST /api/v2/site/midia/upload` e `POST /api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04/midia`.
6. Desligar imediatamente `CAME_IMAGE_REAL_ENABLED=false`.
7. Verificar somente por leitura em `image/verification`.

A idempotencia da imagem separa as fases de upload e vinculo. Se o upload for aceito e o vinculo falhar ou ficar ambiguo, nao repetir upload automaticamente; usar o `midiaId` gravado na metadata para diagnostico/resume futuro. URLs assinadas do Bling devem aparecer apenas sanitizadas, e o binario da imagem nao deve ser persistido em disco ou commitado.

Nenhuma imagem foi enviada nesta etapa. A janela real futura deve ser propria para imagem,
com uma flag real por vez, sem preco/estoque/sync em massa juntos.

## Dashboard lifecycle status CAME

Endpoint read-only criado para revisar o piloto sem depender de muitos curls separados:

- `GET /admin/came-catalog/bling-products/:blingProductId/lifecycle-status`

O endpoint consolida, em uma unica resposta:

- Produto Pai, Produto Derivacao, Preco, Estoque e Imagem.
- Idempotencias e SyncLogs de cada etapa.
- Flags reais atuais e allowlists configuradas.
- Blockers, warnings e `providerReadWarnings`.
- Evidencias da tentativa antiga de estoque resolvida como codigo legado.
- `guardStatus` dos fluxos reais, sem chamar os executes.
- `overallStatus` e proxima acao recomendada.

Status agregados:

- `COMPLETED`: todas as etapas tem evidencia provider/local concluida e sem warnings.
- `COMPLETED_WITH_WARNINGS`: etapas concluidas, mas ha warning operacional, como tentativa antiga de estoque legado.
- `PARTIAL`: alguma etapa concluiu e alguma ainda requer revisao.
- `NOT_STARTED`: nenhuma etapa tem evidencia suficiente.
- `UNKNOWN`: leituras ficaram indisponiveis e nao ha evidencia suficiente para classificar.

Interpretacao operacional:

- `blockers` sao problemas criticos que impedem avancar.
- `warnings` sao avisos que nao invalidam o piloto concluido.
- `providerReadWarnings` indicam falha/transitoriedade em GET provider; o endpoint pode usar idempotencia `COMPLETED` e SyncLog `SUCCESS` como evidencia local.

Esse dashboard e somente leitura. Ele nao substitui `readiness`/`preflight` antes de janelas reais futuras e nao autoriza repetir escrita para o mesmo produto. Para o piloto `vgatinho-fluflu-04`, a proxima acao recomendada e nao executar novamente e selecionar novo produto ou preparar generalizacao controlada.

## Preparacao de segundo produto CAME

Endpoint read-only para diagnosticar um novo candidato antes de qualquer escrita real:

- `GET /admin/came-catalog/bling-products/:blingProductId/candidate-readiness`

Use esse endpoint somente depois de escolher manualmente um novo `blingProductId` no Bling. Nao reutilize `16654503584` como segundo produto e nao reutilize as allowlists ou idempotencias do piloto concluido.

O readiness de candidato:

- le o produto no Bling pelo ID informado;
- retorna nome, SKU/codigo, preco, estoque, variacoes, imagens e `rawKeys` sanitizadas;
- monta um `camePlanPreview` preliminar com slug normalizado, codigo pai proposto e codigo derivacao proposto;
- monta previews futuros para Produto Pai, Produto Derivacao, Preco, Estoque e Imagem;
- retorna `writesPerformed=false` e `providerWritesPerformed=false`;
- bloqueia qualquer execucao enquanto os mapeamentos nao forem confirmados.

Blockers esperados enquanto a generalizacao nao estiver completa:

- `CAME_CANDIDATE_MAPPING_NOT_GENERALIZED`
- `CAME_CANDIDATE_PARENT_CODE_REQUIRES_OPERATOR_CONFIRMATION`
- `CAME_CANDIDATE_DERIVATIVE_CODE_REQUIRES_OPERATOR_CONFIRMATION`
- `CAME_CANDIDATE_CATEGORY_MAPPING_REQUIRES_OPERATOR_CONFIRMATION`
- `CAME_CANDIDATE_BRAND_MAPPING_REQUIRES_OPERATOR_CONFIRMATION`
- `CAME_CANDIDATE_STORE_REQUIRES_OPERATOR_CONFIRMATION`
- `CAME_CANDIDATE_DERIVATION_IDS_REQUIRE_OPERATOR_CONFIRMATION`
- `CAME_CANDIDATE_DERIVATION_ITEM_IDS_REQUIRE_OPERATOR_CONFIRMATION`
- `CAME_CANDIDATE_PRICE_TABLE_REQUIRES_OPERATOR_CONFIRMATION`
- `CAME_CANDIDATE_STOCK_DEPOSIT_AND_ORIGIN_REQUIRE_OPERATOR_CONFIRMATION`

Campos que precisam de confirmacao antes de qualquer janela real:

- codigo do Produto Pai e codigo da Produto Derivacao;
- marca, categoria, loja;
- derivacoes e itens de derivacao;
- tabelaPreco e preco alvo;
- deposito, quantidade, tipo, tipoOperacao e origemMovimento;
- target de imagem e imagem principal;
- allowlists especificas para o novo produto, sem wildcard.

`GET /admin/came-catalog/bling-products/:blingProductId/lifecycle-status` tambem aceita IDs que ainda nao foram executados. Para produtos diferentes do piloto concluido, ele retorna um estado de candidato (`BLOCKED` ou `READY_FOR_NEXT_STEP`) baseado em `candidate-readiness`, sem tentar consultar os codigos Magazord do piloto.

Esta etapa nao e sync em massa. Ela prepara um unico produto candidato por vez, com diagnostico e blockers claros. O proximo passo apos `candidate-readiness` e confirmar mapeamentos do novo produto e criar allowlists/idempotencias novas, em uma etapa separada.

## Mapping local confirmado para segundo produto

Antes de qualquer escrita real para um novo produto CAME, o operador deve confirmar localmente o mapping completo. Essa confirmacao nao cria Produto Pai, Derivacao, Preco, Estoque nem Imagem na Magazord; ela apenas salva uma trilha local auditavel para que os preflights usem dados especificos do novo `blingProductId`.

Endpoints:

- `POST /admin/came-catalog/bling-products/:blingProductId/candidate-mapping/validate`
- `POST /admin/came-catalog/bling-products/:blingProductId/candidate-mapping/confirm-local`

`validate` exige a frase:

```json
{
  "confirmationPhrase": "I_UNDERSTAND_THIS_ONLY_VALIDATES_CAME_MAPPING"
}
```

`confirm-local` revalida o mesmo body e exige:

```json
{
  "confirmationPhrase": "I_UNDERSTAND_THIS_ONLY_SAVES_LOCAL_MAPPING_AND_DOES_NOT_CREATE_MAGAZORD_PRODUCTS"
}
```

Campos obrigatorios do mapping:

- `confirmedParentProductCode` e `confirmedDerivativeProductCode`, com `confirmCodes=true`;
- `confirmedName`;
- `confirmedBrandId`, `confirmedCategoryId`, `confirmedStoreId`, `confirmedType`, `confirmedOriginFiscal`;
- `confirmedSizeDerivationId`, `confirmedColorDerivationId`, `confirmedSizeDerivationItemId`, `confirmedColorDerivationItemId`;
- `confirmedSizeValue`, `confirmedColorValue`;
- `confirmedPriceTableId`, `confirmedPrice`;
- `confirmedStockDepositId`, `confirmedStockQuantity`, `confirmedStockType`, `confirmedStockOperationType`, `confirmedStockOriginMovement`;
- `confirmedImageTarget` como `PARENT`, `DERIVATIVE` ou `NONE`.

Regras de seguranca:

- codigos pai e derivacao nao podem ser iguais;
- um produto diferente do piloto nao pode reutilizar `vgatinho-fluflu` ou `vgatinho-fluflu-04`;
- allowlists com `*` bloqueiam a validacao;
- mapping existente nao e sobrescrito sem `allowReplaceExistingMapping=true`;
- `confirm-local` retorna `writesPerformed=true` apenas para escrita local, com `providerWritesPerformed=false`.

Armazenamento local:

- escopo: `CAME_CANDIDATE_MAPPING`;
- banco: `IdempotencyKey`;
- status de banco: `COMPLETED`, porque a confirmacao local foi concluida;
- status operacional em metadata/resposta: `CONFIRMED_LOCAL`.

Quando existe mapping `CONFIRMED_LOCAL`, `candidate-readiness` remove `CAME_CANDIDATE_MAPPING_NOT_GENERALIZED`, retorna `mappingStatus=CONFIRMED_LOCAL`, monta previews completos para Produto Pai, Derivacao, Preco, Estoque e Imagem, e conserva todas as escritas bloqueadas por flags reais false. O `lifecycle-status` de um candidato com mapping local deve retornar `READY_FOR_NEXT_STEP`/`MAPPING_CONFIRMED_READY_FOR_PREFLIGHT`, nunca `COMPLETED`.

Proximo passo depois do mapping confirmado: rodar preflights especificos do novo produto, revisar allowlists especificas e abrir janelas reais unitarias somente quando o operador aprovar cada etapa. Isso ainda nao e sync em massa.
