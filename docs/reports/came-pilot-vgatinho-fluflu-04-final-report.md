# Relatorio final do piloto CAME - vgatinho-fluflu-04

Data/hora local do snapshot: 2026-05-28, America/Sao_Paulo.

Este arquivo consolida o fechamento operacional do piloto CAME. Ele nao contem tokens, Authorization, BasicAuth, admin key ou segredos.

## Produto Pai

- Codigo: `vgatinho-fluflu`
- Status: criado e verificado
- Endpoint de criacao usado: `POST /api/v2/site/produto`
- Endpoint de verificacao: `GET /api/v2/site/produto/vgatinho-fluflu`
- Idempotency key: `CAME_PARENT_PRODUCT_CREATE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vgatinho-fluflu:154:18:1`
- Idempotency status: `COMPLETED`
- SyncLog SUCCESS: `e0019811-8568-47d8-9e4e-ac9fb37e362c`

## Produto Derivacao

- Codigo: `vgatinho-fluflu-04`
- Produto Pai: `vgatinho-fluflu`
- Status: criada e verificada
- Endpoint de criacao usado: `POST /api/v2/site/produto/vgatinho-fluflu/derivacao`
- Endpoint de verificacao: `GET /api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04`
- Idempotency key: `CAME_PRODUCT_DERIVATIVE_CREATE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vgatinho-fluflu:vgatinho-fluflu-04:1`
- Idempotency status: `COMPLETED`
- SyncLog SUCCESS: `b992178d-d567-454e-a523-eee64d23a402`

## Preco

- Produto: `vgatinho-fluflu-04`
- Tabela: `1`
- Tabela nome: `Mmoda`
- Preco venda: `26.05`
- Endpoint de escrita usado: `POST /api/v1/preco`
- Admin requestId da etapa real: `8aaef7c1-68b0-4541-a0d9-7de88d339a26`
- Idempotency key: `CAME_PRICE_UPDATE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vgatinho-fluflu-04:1:26.05`
- Idempotency status: `COMPLETED`
- SyncLog SUCCESS: `65cf350e-e7dd-4f30-a9fb-a6a2ecf0c437`
- Leitura final: `GET /api/v1/listPreco?tabelaPreco=1&produto=vgatinho-fluflu-04&limit=20`
- Resultado final informado: `total=1`, `produto=vgatinho-fluflu-04`, `tabelaPreco=1`, `tabelaNome=Mmoda`, `precoVenda=26.05`

## Estoque

- Produto: `vgatinho-fluflu-04`
- Deposito: `251`
- Quantidade movimentada: `1`
- Tipo: `1`
- Tipo operacao: `1`
- Origem movimento: `1`
- Endpoint de escrita usado: `POST /api/v1/estoque`
- Admin requestId da etapa real: `426d1465-988b-4d0c-9459-f09f6ec351cc`
- Idempotency key: `CAME_STOCK_MOVEMENT:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vgatinho-fluflu-04:251:1:1:1`
- Idempotency status: `COMPLETED`
- SyncLog SUCCESS: `2f5a7d59-5004-4032-85f9-6d64817401d5`
- Leitura final de estoque: `GET /api/v1/listEstoque?produto=vgatinho-fluflu-04&deposito=251&limit=20`
- Resultado final informado: `total=1`, `quantidadeFisica=1`, `quantidadeDisponivelVenda=1`, `produto=vgatinho-fluflu-04`, `deposito=251`
- Leitura final de movimentacoes: `GET /api/v1/listMovimentacaoEstoque?produto=vgatinho-fluflu-04&deposito=251&limit=20`
- Resultado final informado: `total=1`, `movimentacao=42445270`, `produto=vgatinho-fluflu-04`, `deposito=251`, `quantidade=1`, `tipo=1`, `tipoOperacao=1`, `observacao=Piloto controlado CAME KIDS deposito 251`

## Tentativa antiga de estoque

- Codigo legado: `vestido-gatinho-fluflu-cinza-04`
- Status preservado: `FAILED`
- SyncLog antigo: `644fa58e-b845-4ca5-bd97-6cb2a5f12d32`
- Erro preservado: `MAGAZORD_STOCK_MOVEMENT_PROVIDER_UNCERTAIN_RESULT`
- Resolucao local/auditada: `LEGACY_CODE_NOT_BLOCKING_CURRENT_DERIVATIVE`
- Warning esperado: `CAME_STOCK_PREVIOUS_UNCERTAIN_ATTEMPT_RESOLVED_AS_LEGACY_CODE`
- Observacao: nao converter para `COMPLETED`, nao apagar historico e nao repetir a tentativa antiga.

## Imagem

- Produto Derivacao: `vgatinho-fluflu-04`
- Status: enviada e vinculada
- Endpoint de upload usado: `POST /api/v2/site/midia/upload`
- Endpoint de vinculo usado: `POST /api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04/midia`
- Admin requestId da etapa real: `e022008d-140f-492a-b910-a67e2a43ec67`
- Upload requestId provider: `aec9f454-32ca-488b-933c-195d1768af84`
- Vinculo requestId provider: `3adb2ed8-f6bc-46e1-b8b8-14977ed81e22`
- MidiaId: `476351`
- Nome arquivo: `came-vgatinho-fluflu-04.jpg`
- Idempotency key: `CAME_IMAGE_UPLOAD_DERIVATIVE:dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66:16654503584:vgatinho-fluflu:vgatinho-fluflu-04:a81feb220a7ada2277fc966d`
- Idempotency status: `COMPLETED`
- SyncLog SUCCESS: `1e0f6358-23eb-4bcf-b105-de50495b3fa0`
- Leitura final: `GET /api/v2/site/produto/vgatinho-fluflu/derivacao/vgatinho-fluflu-04/midia`
- Resultado final informado: `total=1`, `midia=476351`, `produtoDerivacaoCodigo=vgatinho-fluflu-04`, `principal=true`
- Observacao: o binario nao foi persistido no repositorio e URLs assinadas do Bling foram sanitizadas nos previews.

## Flags finais

Todas devem permanecer desligadas:

```env
CAME_PARENT_PRODUCT_REAL_ENABLED=false
CAME_PRODUCT_DERIVATIVE_REAL_ENABLED=false
CAME_PRICE_REAL_ENABLED=false
CAME_STOCK_MOVEMENT_REAL_ENABLED=false
CAME_IMAGE_REAL_ENABLED=false
CAME_PRODUCT_REAL_ENABLED=false
```

## Confirmacoes negativas

- Imagem foi enviada e vinculada somente na etapa propria de imagem, sem repeticao.
- Sync em massa nao foi executado.
- Nenhum retry foi feito nas janelas reais.
- Produto Pai nao foi criado/alterado novamente depois da etapa dele.
- Produto Derivacao nao foi criada/alterada novamente depois da etapa dela.
- Preco nao foi repetido depois da idempotencia `COMPLETED`.
- Estoque nao foi repetido depois da idempotencia `COMPLETED`.

## Riscos residuais

- O piloto foi controlado para um unico produto; ainda nao existe generalizacao multi-produto.
- Imagem, fila automatica, polling e sync em massa seguem fora do escopo.
- Novos produtos devem receber allowlists e idempotencias novas, nunca reaproveitando as chaves deste piloto.

## Proximos passos

1. Rodar `GET /admin/came-catalog/bling-products/16654503584/final-pilot-report` para obter o relatorio read-only vivo.
2. Rodar `GET /admin/came-catalog/bling-products/16654503584/lifecycle-status` para revisar o dashboard agregado do lifecycle.
3. Confirmar que todos os endpoints `execute-real-controlled` bloqueiam com as flags false e idempotencias concluidas.
4. Manter as flags reais desligadas.
5. Planejar sync em massa e generalizacao em etapas separadas.
