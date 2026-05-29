# Bling Magazord Middleware

Middleware enterprise para integracao entre Bling e Magazord, construido com foco em idempotencia, auditoria, reprocessamento, seguranca operacional e evolucao modular.

Nesta etapa, o projeto entrega a fundacao, OAuth Bling, cliente HTTP base, cliente base Magazord, catalogo base e leitura/preparacao local de produtos Bling. Nao ha sync real para Magazord, nem criacao de produtos, pedidos ou notas.
OAuth Bling ja possui infraestrutura real de autorizacao e token management. O client de produtos Bling e somente leitura e e testado com transport mockado.

## Stack

- Node.js LTS
- TypeScript strict
- NestJS
- PostgreSQL
- Prisma ORM
- Redis
- BullMQ
- Zod
- Pino
- External HTTP client interno com timeout, retry, rate limit, redaction e metricas
- Jest e Supertest
- ESLint e Prettier
- Docker e Docker Compose

## Como rodar localmente

```bash
npm install
cp .env.example .env
npm run prisma:generate
node -e "console.log('base64:' + require('crypto').randomBytes(32).toString('base64'))"
```

Set the generated value in `ENCRYPTION_KEY` before running the app. The placeholder in `.env.example` is not a real key.

```bash
npm run prisma:generate
npm run start:dev
```

Para desenvolvimento local completo, suba PostgreSQL e Redis antes da aplicacao:

```bash
npm run docker:up
npm run prisma:migrate:dev
npm run start:dev
```

## Docker

```bash
npm run docker:up
npm run docker:logs
npm run docker:down
```

O compose sobe `app`, `postgres` e `redis`.

## Prisma

```bash
npm run prisma:generate
npm run prisma:migrate:dev
npm run prisma:migrate:deploy
npm run prisma:studio
```

O schema contem as entidades centrais do middleware: contas integradas, mapeamentos, pedidos, notas, logs, tentativas de jobs e chaves de idempotencia.

## Testes

```bash
npm run test
npm run test:e2e
npm run test:cov
```

## Endpoints

```bash
curl http://localhost:3000/health
curl http://localhost:3000/admin/system-info
curl http://localhost:3000/admin/database-info
curl http://localhost:3000/admin/integration-accounts
curl http://localhost:3000/admin/bling/auth/{accountId}/status
curl http://localhost:3000/admin/bling/auth/{accountId}/authorize-url
curl http://localhost:3000/admin/magazord/auth/{accountId}/status
curl -X POST http://localhost:3000/admin/magazord/auth/{accountId}/test-connection
curl http://localhost:3000/admin/catalog/{accountId}/categories
curl http://localhost:3000/admin/catalog/{accountId}/brands
curl http://localhost:3000/admin/catalog/{accountId}/attributes
curl http://localhost:3000/admin/catalog/{accountId}/readiness
curl http://localhost:3000/admin/bling/catalog/{accountId}/products/{blingProductId}?format=canonical
curl http://localhost:3000/admin/products/{accountId}/mappings
curl http://localhost:3000/admin/products/{accountId}/mappings/{sku}/readiness
```

### Piloto Real Controlado

O piloto real fica bloqueado por padrao. Ele cria `PilotRun`, registra steps, exige preflight, dry-run antes de escrita, allowlists e confirmation phrase. Nao cole credenciais reais no chat e nao commite `.env`.

```bash
curl http://localhost:3000/admin/real-pilot/status \
  -H "x-admin-api-key: SUA_CHAVE"

curl -X POST http://localhost:3000/admin/real-pilot/runs \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE" \
  -d "{\"accountId\":\"{accountId}\",\"name\":\"Piloto pedido teste\",\"mode\":\"DRY_RUN_ONLY\",\"allowedSkus\":[\"SKU-TESTE-1\"],\"allowedMagazordOrderIds\":[\"mag-order-1\"]}"

curl -X POST http://localhost:3000/admin/real-pilot/runs/{pilotRunId}/preflight \
  -H "x-admin-api-key: SUA_CHAVE"

curl http://localhost:3000/admin/real-pilot/runs/{pilotRunId}/report \
  -H "x-admin-api-key: SUA_CHAVE"
```

Documentacao completa: `docs/real-pilot.md`.

Relatorio operacional da primeira venda real unitaria e fechamento seguro da Etapa 38:
`docs/first-real-order-stage-38-final-report.md`.

Roteamento seguro 1 Magazord -> N Blings:
`docs/multi-bling-routing.md`.

### Assistente do Piloto Seco

Use o assistant para preparar o primeiro piloto sem escrita real:

```bash
curl http://localhost:3000/admin/real-pilot-assistant/status \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"

curl -X POST http://localhost:3000/admin/real-pilot-assistant/setup-preview \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"accountId\":\"dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66\",\"mode\":\"DRY_RUN_ONLY\",\"allowedSkus\":[\"SKU_PILOTO\"],\"allowedMagazordOrderIds\":[\"MAGAZORD_ORDER_ID_PILOTO\"]}"
```

Documentacao completa: `docs/real-pilot-assistant.md`.

Todas as respostas internas usam envelope padronizado com `success`, `data` ou `error`, e `meta.requestId`.

## Bling Product Read And Preparation

O projeto agora possui leitura/preparacao local de produto Bling. Ainda nao ha envio de produto para Magazord.

```bash
curl -X POST http://localhost:3000/admin/bling/catalog/{accountId}/products/prepare \
  -H "Content-Type: application/json" \
  -d "{\"product\":{\"id\":\"bling-prod-1\",\"codigo\":\"SKU-001\",\"nome\":\"Produto Teste\",\"preco\":99.9,\"descricao\":\"Descricao teste\",\"marca\":\"Minha Marca\",\"categoria\":{\"id\":\"bling-cat-1\",\"descricao\":\"Vestidos\"},\"gtin\":\"7891234567895\",\"ncm\":\"61044200\",\"pesoLiquido\":0.5,\"dimensoes\":{\"largura\":10,\"altura\":20,\"profundidade\":5}}}"
```

SKU e a chave critica de idempotencia. Se categoria ou marca ainda nao estiverem mapeadas, a preparacao retorna `readyForMagazordSync=false` com warnings.

## Estrutura de Pastas

```text
src/
  admin/              endpoints administrativos internos
  audit/              base para logs auditaveis futuros
  common/             filtros, interceptors, tipos e utilitarios compartilhados
  config/             validacao e acesso tipado a variaveis de ambiente
  database/           PrismaService e modulo de banco
  health/             health check de app, banco e Redis
  integrations/       fronteiras futuras para Bling e Magazord
  jobs/               Redis, BullMQ, producers e processors
  observability/      base para metricas/tracing futuros
  retry/              base para reprocessamento futuro
  sync/               orquestracao futura de sincronizacoes
test/
  unit/
  integration/
  e2e/
docs/
  decisions/
prisma/
```

## Convencoes Principais

- Controllers nao contem regra de negocio.
- Integracoes externas ficam isoladas em `src/integrations`.
- Falhas usam envelope padronizado via filtro global.
- Toda request recebe `x-request-id`.
- Dados sensiveis sao mascarados antes de logs/respostas de erro.
- Novos fluxos criticos devem nascer idempotentes.
- Endpoints admin ainda nao possuem autenticacao de usuario nesta etapa; use apenas localmente ou em rede controlada.
- Nao use secrets reais em ambiente local compartilhado.
- A camada HTTP externa ainda nao chama Bling ou Magazord; ela e infraestrutura base para os proximos passos.
- OAuth Bling usa endpoints admin internos e ainda precisa de uma camada de autenticacao administrativa antes de exposicao fora de ambiente controlado.
- Quando validar mudancas via Docker, use `docker compose up -d --build`; `npm run docker:up` nao força rebuild da imagem do app.

## Running without Docker temporarily

Os testes unitarios, build, lint e e2e mockados podem rodar sem Docker. Migrations reais, health check real e `database-info` real dependem de PostgreSQL e Redis disponiveis.

Para validar Docker no Windows:

```bash
docker --version
docker compose version
```

Se os comandos nao forem reconhecidos, instale o Docker Desktop para Windows e reinicie o terminal para atualizar o PATH. Alternativamente, suba PostgreSQL e Redis manualmente nas portas do `.env.example`.

Depois que Docker estiver disponivel:

```bash
node -e "console.log('base64:' + require('crypto').randomBytes(32).toString('base64'))"
# PowerShell example:
# $env:ENCRYPTION_KEY="base64:<generated-value>"
npm run docker:up
npm run prisma:migrate:dev
npm run start:dev
curl http://localhost:3000/health
curl http://localhost:3000/admin/system-info
curl http://localhost:3000/admin/database-info
```

Nao use SQLite temporario neste projeto: PostgreSQL e Redis fazem parte da arquitetura final.

## Integration Account Admin Endpoints

```bash
curl -X POST http://localhost:3000/admin/integration-accounts \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Loja Teste\",\"blingClientId\":\"fake-client-id\",\"blingClientSecret\":\"fake-client-secret\",\"magazordBaseUrl\":\"https://example.magazord.com.br\",\"magazordApiToken\":\"fake-token\"}"

curl http://localhost:3000/admin/integration-accounts
curl http://localhost:3000/admin/integration-accounts/{id}/readiness
```

PowerShell:

```powershell
Invoke-RestMethod -Method Post -Uri "http://localhost:3000/admin/integration-accounts" -ContentType "application/json" -Body '{"name":"Loja Teste","blingClientId":"fake-client-id","blingClientSecret":"fake-client-secret","magazordBaseUrl":"https://example.magazord.com.br","magazordApiToken":"fake-token"}'
```

Exemplo com estrategia Magazord token+secret:

```powershell
Invoke-RestMethod -Method Post -Uri "http://localhost:3000/admin/integration-accounts" -ContentType "application/json" -Body '{"name":"Loja Magazord Teste","magazordBaseUrl":"https://example.magazord.com.br","magazordApiToken":"fake-token","magazordApiSecret":"fake-secret","magazordAuthStrategy":"TOKEN_SECRET"}'
```

## Bling OAuth

Variaveis:

```text
BLING_AUTH_BASE_URL=https://www.bling.com.br/Api/v3/oauth
BLING_API_BASE_URL=https://api.bling.com.br/Api/v3
BLING_TOKEN_URL=https://www.bling.com.br/Api/v3/oauth/token
BLING_AUTHORIZE_URL=https://www.bling.com.br/Api/v3/oauth/authorize
BLING_REDIRECT_URI=http://localhost:3000/admin/bling/oauth/callback
```

Fluxo local:

```bash
curl http://localhost:3000/admin/bling/auth/{accountId}/authorize-url
# Abra a URL retornada somente quando estiver usando credenciais reais configuradas no Bling.
curl http://localhost:3000/admin/bling/auth/{accountId}/status
```

O callback e:

```text
GET /admin/bling/oauth/callback?code=...&state=...
```

O `authorization_code`, `access_token`, `refresh_token`, `client_secret` e headers Basic Auth nunca devem ser logados ou retornados. Nao commite credenciais reais.

## Magazord Base Client

O modulo Magazord possui cliente base, readiness e diagnostico. Ainda nao existem endpoints de produtos, pedidos ou notas.

```bash
curl http://localhost:3000/admin/magazord/auth/{accountId}/status
curl -X POST http://localhost:3000/admin/magazord/auth/{accountId}/test-connection
```

`MAGAZORD_TEST_CONNECTION_PATH` define o path de diagnostico, com default `/status`. Com credenciais fake ou path inexistente, o test connection deve retornar erro seguro e padronizado sem token ou secret.

## Catalog Base

A base de catalogo prepara mappings manuais e idempotentes antes de qualquer sincronizacao de produto:

```bash
curl -X POST http://localhost:3000/admin/catalog/{accountId}/categories/manual-mapping -H "Content-Type: application/json" -d "{\"blingCategoryId\":\"bling-cat-1\",\"magazordCategoryId\":\"mag-cat-1\",\"name\":\"Vestidos\",\"path\":\"Moda/Feminino/Vestidos\"}"
curl -X POST http://localhost:3000/admin/catalog/{accountId}/brands/manual-mapping -H "Content-Type: application/json" -d "{\"blingBrandId\":\"bling-brand-1\",\"magazordBrandId\":\"mag-brand-1\",\"name\":\"Minha Marca\"}"
curl -X POST http://localhost:3000/admin/catalog/{accountId}/attributes/manual-mapping -H "Content-Type: application/json" -d "{\"blingAttributeId\":\"cor\",\"magazordAttributeId\":\"color\",\"name\":\"Cor\",\"type\":\"SELECT\",\"values\":[\"Azul\",\"Preto\"]}"
```

Esses endpoints nao chamam APIs externas e nao implementam produtos, variacoes, imagens, preco, estoque, pedidos ou notas.

## Bling Product Preparation

Produto Bling pode ser preparado localmente antes de qualquer envio para Magazord:

```bash
curl -X POST http://localhost:3000/admin/bling/catalog/{accountId}/products/prepare \
  -H "Content-Type: application/json" \
  -d "{\"product\":{\"id\":\"bling-prod-1\",\"codigo\":\"SKU-001\",\"nome\":\"Produto Teste\",\"preco\":99.9,\"descricao\":\"Descricao teste\",\"marca\":\"Minha Marca\",\"categoria\":{\"id\":\"bling-cat-1\",\"descricao\":\"Vestidos\"}}}"

curl http://localhost:3000/admin/products/{accountId}/mappings
curl http://localhost:3000/admin/products/{accountId}/mappings/SKU-001/readiness
```

## Magazord Simple Product Sync

Produto simples pode ser enviado manualmente para Magazord apos preparo local e categoria mapeada. Use dry-run antes do sync:

```bash
curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-001/dry-run-magazord-simple \
  -H "Content-Type: application/json" \
  -d "{\"allowMissingBrand\":true}"

curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-001/sync-magazord-simple \
  -H "Content-Type: application/json" \
  -d "{\"force\":false,\"allowMissingBrand\":true}"
```

Esta etapa ainda nao implementa variacoes, imagens, jobs separados de preco/estoque, pedidos, notas, polling, logistica, rastreio ou entrega. Quando validar mudancas via Docker, prefira `docker compose up -d --build` para reconstruir a imagem da aplicacao.

## Product Variations

Depois que o produto simples pai possui `magazordProductId`, variacoes podem ser preparadas, inspecionadas, testadas em dry-run e sincronizadas manualmente:

```bash
curl -X POST http://localhost:3000/admin/bling/catalog/{accountId}/products/SKU-PAI/variations/prepare \
  -H "Content-Type: application/json" \
  -d "{\"product\":{\"id\":\"bling-prod-parent-1\",\"codigo\":\"SKU-PAI\",\"nome\":\"Camiseta Teste\",\"variacoes\":[{\"id\":\"var-1\",\"codigo\":\"SKU-PAI-AZUL-M\",\"nome\":\"Camiseta Azul M\",\"atributos\":{\"Cor\":\"Azul\",\"Tamanho\":\"M\"},\"preco\":99.9}]}}"

curl http://localhost:3000/admin/products/{accountId}/mappings/SKU-PAI/variations
curl http://localhost:3000/admin/products/{accountId}/variations/SKU-PAI-AZUL-M/readiness

curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-PAI/variations/dry-run-magazord \
  -H "Content-Type: application/json" \
  -d "{\"allowMissingAttributes\":true}"

curl -X POST http://localhost:3000/admin/products/{accountId}/variations/SKU-PAI-AZUL-M/sync-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false,\"allowMissingAttributes\":true}"
```

Variacoes usam `accountId + variationSku` como chave idempotente. Ainda nao ha upload de imagem, preco/estoque separados, jobs automaticos, pedidos, notas ou logistica.

## Product Images

Depois que o produto simples pai possui `magazordProductId`, imagens podem ser preparadas, listadas, testadas em dry-run e sincronizadas manualmente:

```bash
curl -X POST http://localhost:3000/admin/bling/catalog/{accountId}/products/SKU-PAI/images/prepare \
  -H "Content-Type: application/json" \
  -d "{\"product\":{\"id\":\"bling-prod-parent-1\",\"codigo\":\"SKU-PAI\",\"nome\":\"Camiseta Teste\",\"imagens\":[{\"id\":\"img-1\",\"url\":\"https://cdn.example.com/produto-1.jpg\",\"principal\":true,\"ordem\":0}]}}"

curl http://localhost:3000/admin/products/{accountId}/mappings/SKU-PAI/images
curl http://localhost:3000/admin/products/{accountId}/images/{imageMappingId}/readiness

curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-PAI/images/dry-run-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"
```

Imagens usam `accountId + productMappingId + normalizedSourceUrl` para deduplicacao. Esta etapa nao baixa imagem real, nao faz upload binario, nao remove imagens antigas e ainda nao implementa preco/estoque separados.

## Product Price Sync

Preco pode ser preparado, testado em dry-run e sincronizado manualmente sem reenviar cadastro de produto:

```bash
curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-PRECO-1/price/prepare \
  -H "Content-Type: application/json" \
  -d "{\"product\":{\"id\":\"bling-prod-price-1\",\"codigo\":\"SKU-PRECO-1\",\"preco\":99.9,\"precoPromocional\":89.9,\"precoCusto\":50}}"

curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-PRECO-1/price/dry-run-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"

curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-PRECO-1/price/sync-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"
```

Use `GET /admin/products/{accountId}/mappings/{sku}/price/readiness` e `GET /admin/products/{accountId}/mappings/{sku}/price/history` para diagnostico. Estoque separado, jobs automaticos, pedidos, notas, polling e logistica ainda estao fora do escopo.

## Product Stock Sync

Estoque pode ser preparado, testado em dry-run e sincronizado manualmente sem reenviar cadastro de produto ou preco:

```bash
curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-ESTOQUE-1/stock/prepare \
  -H "Content-Type: application/json" \
  -d "{\"product\":{\"id\":\"bling-prod-stock-1\",\"codigo\":\"SKU-ESTOQUE-1\",\"estoque\":25}}"

curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-ESTOQUE-1/stock/dry-run-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"

curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/SKU-ESTOQUE-1/stock/sync-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"
```

Use `GET /admin/products/{accountId}/mappings/{sku}/stock/readiness` e `GET /admin/products/{accountId}/mappings/{sku}/stock/history` para diagnostico. Jobs automaticos, pedidos, notas, polling e logistica ainda estao fora do escopo.

## Catalog Jobs

Filas BullMQ/Redis de catalogo orquestram os fluxos ja existentes sem sync automatico em massa:

- `GET /admin/jobs/catalog/queues`
- `GET /admin/jobs/catalog/attempts`
- `POST /admin/jobs/catalog/attempts/:id/retry`
- `POST /admin/jobs/catalog/products/:sku/sync-simple`
- `POST /admin/jobs/catalog/products/:sku/price/sync`
- `POST /admin/jobs/catalog/products/:sku/stock/sync`

```bash
curl -X POST http://localhost:3000/admin/jobs/catalog/products/SKU-001/sync-simple \
  -H "Content-Type: application/json" \
  -d "{\"accountId\":\"account-1\",\"force\":false}"
```

Os jobs rejeitam payloads com secrets e registram `JobAttempt`. Polling real, pedidos, notas e logistica seguem fora do escopo.

## Magazord Homologation

Homologacao real controlada valida um unico SKU na Magazord real, com escrita bloqueada por padrao:

```bash
curl http://localhost:3000/admin/magazord/homologation/{accountId}/status
curl http://localhost:3000/admin/magazord/homologation/{accountId}/guard-check/SKU-TESTE-1

curl -X POST http://localhost:3000/admin/magazord/homologation/{accountId}/products/SKU-TESTE-1/dry-run-full \
  -H "Content-Type: application/json" \
  -d "{}"
```

Escrita real exige feature flag, SKU/conta em allowlist e `I_UNDERSTAND_THIS_WRITES_TO_MAGAZORD`. Sync em massa real, pedidos, notas, polling e logistica seguem fora do escopo.

## Magazord Orders Preparation

Pedidos Magazord podem ser preparados localmente para readiness futuro de envio ao Bling. A etapa grava `OrderMapping` e `OrderItemMapping`, resolve SKUs contra catalogo local e nao chama a API de pedidos do Bling:

```bash
curl -X POST http://localhost:3000/admin/magazord/orders/{accountId}/prepare \
  -H "Content-Type: application/json" \
  -d "{\"order\":{\"id\":\"mag-order-1\",\"numero\":\"1001\",\"status\":\"novo\",\"cliente\":{\"nome\":\"Cliente Teste\",\"documento\":\"12345678901\",\"email\":\"cliente@example.com\",\"telefone\":\"(11) 99999-9999\"},\"enderecoEntrega\":{\"logradouro\":\"Rua Teste\",\"numero\":\"123\",\"bairro\":\"Centro\",\"cidade\":\"Sao Paulo\",\"uf\":\"SP\",\"cep\":\"01001000\"},\"itens\":[{\"id\":\"item-1\",\"sku\":\"SKU-001\",\"nome\":\"Produto Teste\",\"quantidade\":1,\"valorUnitario\":99.9,\"valorTotal\":99.9}],\"valorTotal\":99.9}}"

curl http://localhost:3000/admin/orders/{accountId}/mappings
curl http://localhost:3000/admin/orders/{accountId}/mappings/mag-order-1/readiness
curl http://localhost:3000/admin/orders/{accountId}/mappings/mag-order-1/items
```

Pedido usa `accountId + magazordOrderId` como idempotencia. Esta etapa ainda nao cria pedido no Bling, nao faz polling automatico, nao processa nota e nao implementa logistica.

## Bling Order Sync

Depois que o pedido Magazord esta preparado e ready, ele pode ser enviado manualmente ao Bling. O dry-run monta o payload sem chamar o Bling:

```bash
curl -X POST http://localhost:3000/admin/orders/{accountId}/mappings/mag-order-1/dry-run-bling \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"

curl -X POST http://localhost:3000/admin/orders/{accountId}/mappings/mag-order-1/sync-bling \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"

curl http://localhost:3000/admin/orders/{accountId}/mappings/mag-order-1/readiness
```

O sync usa `numeroLoja = MAGAZORD-{magazordOrderId}` e atualiza `OrderMapping.blingOrderId`. Sync repetido retorna `SKIPPED` quando ja existe `blingOrderId`. Nota fiscal, faturamento, polling automatico e logistica ainda seguem fora do escopo.

## Bling Invoices Preparation

Notas fiscais do Bling podem ser lidas/preparadas localmente para envio fiscal futuro a Magazord. A etapa grava `InvoiceMapping`, calcula `xmlHash`, relaciona com `OrderMapping` quando possivel e nao retorna XML inteiro nos endpoints padrao:

```bash
curl -X POST http://localhost:3000/admin/bling/invoices/{accountId}/prepare \
  -H "Content-Type: application/json" \
  -d "{\"invoice\":{\"id\":\"bling-inv-1\",\"numero\":\"123\",\"serie\":\"1\",\"chaveAcesso\":\"35191111111111111111550010000001234567890123\",\"status\":\"autorizada\",\"pedidoId\":\"bling-order-1\",\"xml\":\"<nfeProc><NFe><infNFe Id=\\\"NFe35191111111111111111550010000001234567890123\\\"></infNFe></NFe></nfeProc>\",\"valorNota\":99.9}}"

curl http://localhost:3000/admin/invoices/{accountId}/mappings
curl http://localhost:3000/admin/invoices/{accountId}/mappings/bling-inv-1/readiness
curl http://localhost:3000/admin/invoices/{accountId}/mappings/bling-inv-1/xml-summary
```

Esta etapa nao emite NF-e, nao fatura pedido, nao envia nota para Magazord, nao faz polling automatico e nao implementa logistica.

## Magazord Invoice Sync

Notas fiscais ja preparadas podem ser testadas em dry-run e enviadas manualmente para a Magazord. O XML nao aparece inteiro nas respostas padrao:

```bash
curl -X POST http://localhost:3000/admin/invoices/{accountId}/mappings/bling-inv-1/dry-run-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"

curl -X POST http://localhost:3000/admin/invoices/{accountId}/mappings/bling-inv-1/sync-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"

curl http://localhost:3000/admin/invoices/{accountId}/mappings/bling-inv-1/magazord-payload-preview
```

O sync usa `InvoiceMapping.magazordInvoiceId` e chave de acesso para evitar duplicidade. Esta etapa ainda nao emite NF-e, nao fatura pedido, nao cancela nota, nao faz polling automatico e nao implementa logistica.

## Fiscal Events Sync

Cancelamentos, rejeicoes e denegacoes ja existentes no Bling podem ser preparados e enviados manualmente para a Magazord. O fluxo usa `CancellationEvent` e nao cancela a nota no Bling:

```bash
curl -X POST http://localhost:3000/admin/fiscal-events/{accountId}/prepare \
  -H "Content-Type: application/json" \
  -d "{\"event\":{\"id\":\"cancel-1\",\"blingInvoiceId\":\"bling-inv-1\",\"chaveAcesso\":\"35191111111111111111550010000001234567890123\",\"status\":\"cancelada\",\"motivo\":\"Cancelamento homologado\",\"dataEvento\":\"2026-05-18T10:00:00Z\"}}"

curl http://localhost:3000/admin/fiscal-events/{accountId}
curl http://localhost:3000/admin/fiscal-events/{accountId}/{cancellationEventId}/readiness

curl -X POST http://localhost:3000/admin/fiscal-events/{accountId}/{cancellationEventId}/dry-run-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"

curl -X POST http://localhost:3000/admin/fiscal-events/{accountId}/{cancellationEventId}/sync-magazord \
  -H "Content-Type: application/json" \
  -d "{\"force\":false}"
```

Sync repetido retorna `SKIPPED` quando o evento ja foi sincronizado. XML inteiro, tokens e secrets nao aparecem nas respostas padrao. Cancelamento real no Bling, emissao, faturamento, polling e logistica seguem fora do escopo.

## Operational Jobs

As filas operacionais permitem enfileirar manualmente pedidos, notas e eventos fiscais:

```bash
curl http://localhost:3000/admin/jobs/operations/queues

curl -X POST http://localhost:3000/admin/jobs/orders/mag-order-1/sync-bling \
  -H "Content-Type: application/json" \
  -d "{\"accountId\":\"{accountId}\",\"force\":false}"

curl -X POST http://localhost:3000/admin/jobs/invoices/bling-inv-1/sync-magazord \
  -H "Content-Type: application/json" \
  -d "{\"accountId\":\"{accountId}\",\"force\":false}"

curl -X POST http://localhost:3000/admin/jobs/fiscal-events/{cancellationEventId}/sync-magazord \
  -H "Content-Type: application/json" \
  -d "{\"accountId\":\"{accountId}\",\"force\":false}"
```

Os jobs sao manuais e auditaveis por `JobAttempt`. Payloads com tokens, secrets, `Authorization` ou XML grande sao rejeitados/protegidos. Polling, webhooks, sync em massa, emissao, faturamento, cancelamento real no Bling e logistica seguem fora do escopo.

## Polling de pedidos Magazord

O polling de pedidos e controlado por flags e allowlist. Dry-run nao enfileira jobs:

```bash
curl http://localhost:3000/admin/polling/magazord/orders/{accountId}/status

curl -X POST http://localhost:3000/admin/polling/magazord/orders/{accountId}/dry-run \
  -H "Content-Type: application/json" \
  -d "{\"updatedAfter\":\"2026-05-18T00:00:00Z\",\"maxPages\":1,\"maxOrders\":10,\"fetchPreview\":false}"
```

Run-once real exige `MAGAZORD_ORDER_POLLING_ENABLED=true` e conta allowlisted:

```bash
curl -X POST http://localhost:3000/admin/polling/magazord/orders/{accountId}/run-once \
  -H "Content-Type: application/json" \
  -d "{\"updatedAfter\":\"2026-05-18T00:00:00Z\",\"maxPages\":1,\"maxOrders\":10,\"enqueueSyncToBling\":false}"
```

Ainda nao ha polling de notas, webhooks, emissao fiscal, faturamento ou logistica.

## Polling de Notas Bling

O polling de notas fiscais do Bling é controlado por flags e fica desligado por padrão.

```bash
curl http://localhost:3000/admin/polling/bling/invoices/{accountId}/status

curl -X POST http://localhost:3000/admin/polling/bling/invoices/{accountId}/dry-run \
  -H "Content-Type: application/json" \
  -d "{\"updatedAfter\":\"2026-05-18T00:00:00Z\",\"maxPages\":1,\"maxInvoices\":10,\"fetchPreview\":false}"

curl -X POST http://localhost:3000/admin/polling/bling/invoices/{accountId}/run-once \
  -H "Content-Type: application/json" \
  -d "{\"updatedAfter\":\"2026-05-18T00:00:00Z\",\"maxPages\":1,\"maxInvoices\":10,\"enqueueSyncToMagazord\":false,\"enqueueFiscalEvents\":false}"
```

Flags principais: `BLING_INVOICE_POLLING_ENABLED`, `BLING_INVOICE_POLLING_ALLOWED_ACCOUNT_SLUGS`, `BLING_INVOICE_POLLING_MAX_PAGES`, `BLING_INVOICE_POLLING_MAX_INVOICES_PER_RUN`. O fluxo não emite NF-e, não fatura, não cancela nota no Bling e não executa logística.

## Homologacao Bling

A homologacao real do Bling fica bloqueada por padrao e serve para validar OAuth, leitura segura e um unico pedido real allowlisted:

```bash
curl http://localhost:3000/admin/bling/homologation/{accountId}/status

curl "http://localhost:3000/admin/bling/homologation/{accountId}/guard-check?operation=WRITE&magazordOrderId=mag-order-1"

curl -X POST http://localhost:3000/admin/bling/homologation/{accountId}/orders/mag-order-1/dry-run-full \
  -H "Content-Type: application/json" \
  -d "{}"
```

Escrita real exige `BLING_REAL_SYNC_ENABLED=true`, conta/pedido allowlisted, OAuth pronto e confirmacao:

```bash
curl -X POST http://localhost:3000/admin/bling/homologation/{accountId}/orders/mag-order-1/sync-real \
  -H "Content-Type: application/json" \
  -d "{\"confirmRealBlingWrite\":true,\"confirmationPhrase\":\"I_UNDERSTAND_THIS_WRITES_TO_BLING\",\"force\":false}"
```

Leitura real exige `BLING_REAL_READ_ENABLED=true` e conta allowlisted:

```bash
curl -X POST http://localhost:3000/admin/bling/homologation/{accountId}/invoices/bling-inv-1/read-real \
  -H "Content-Type: application/json" \
  -d "{}"
```

Nunca commite token real, nunca cole token no chat e nunca habilite sync real em massa. Esta camada nao emite NF-e, nao fatura, nao cancela nota no Bling, nao cria webhooks e nao implementa logistica.

## Protecao dos Endpoints Admin

Os endpoints `/admin/**` podem ser protegidos por API key administrativa:

```env
ADMIN_AUTH_ENABLED=true
ADMIN_AUTH_HEADER_NAME=x-admin-api-key
ADMIN_AUTH_API_KEY_HASH=sha256:<hex>
ADMIN_AUTH_REQUIRED_IN_PRODUCTION=true
```

Gerar uma chave no PowerShell:

```powershell
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
```

Gerar o hash:

```bash
node -e "const crypto=require('crypto'); const key=process.argv[1]; console.log('sha256:'+crypto.createHash('sha256').update(key).digest('hex'))" "SUA_CHAVE_AQUI"
```

Usar a API:

```bash
curl http://localhost:3000/admin/system-info \
  -H "x-admin-api-key: SUA_CHAVE_AQUI"

curl http://localhost:3000/admin/security/auth-status \
  -H "x-admin-api-key: SUA_CHAVE_AQUI"
```

`/health` continua publico. Em production, admin auth sem hash configurado bloqueia o bootstrap quando `ADMIN_AUTH_REQUIRED_IN_PRODUCTION=true`. Nunca commite a chave real nem cole a chave no chat.

## Observabilidade

Endpoints read-only para diagnostico operacional:

```bash
curl http://localhost:3000/admin/observability/status \
  -H "x-admin-api-key: SUA_CHAVE"

curl http://localhost:3000/admin/observability/queues \
  -H "x-admin-api-key: SUA_CHAVE"

curl http://localhost:3000/admin/observability/errors \
  -H "x-admin-api-key: SUA_CHAVE"

curl http://localhost:3000/admin/observability/accounts/{accountId}/homologation-readiness \
  -H "x-admin-api-key: SUA_CHAVE"
```

## Reconciliação

A reconciliação operacional lista inconsistências internas e suggested actions sem chamar Bling/Magazord reais:

```bash
curl http://localhost:3000/admin/reconciliation/report \
  -H "x-admin-api-key: SUA_CHAVE"

curl http://localhost:3000/admin/reconciliation/accounts/{accountId}/orders \
  -H "x-admin-api-key: SUA_CHAVE"

curl -X POST http://localhost:3000/admin/reconciliation/findings/{findingId}/actions/ENQUEUE_ORDER_SYNC_TO_BLING/preview \
  -H "x-admin-api-key: SUA_CHAVE" \
  -H "Content-Type: application/json" \
  -d "{}"
```

`execute` exige `confirmRepairAction=true` e `confirmationPhrase=I_UNDERSTAND_THIS_ENQUEUES_REPAIR_JOBS`. A ação apenas enfileira jobs existentes ou retry de `JobAttempt`; não há sync em massa real.

A observabilidade mostra banco, Redis, filas, polling, jobs, erros, alertas derivados e readiness de homologacao por conta. Ela nao chama Bling/Magazord reais e nao retorna tokens, secrets, chave admin ou XML inteiro.

## Production Readiness

Use `/admin/production-readiness/**` antes de credenciais reais para validar ambiente, AdminAuth,
encryption key, banco, Redis, filas, backups, migrations, checklists e runbooks. Os endpoints sao
read-only, nao executam restore e nao chamam Bling/Magazord real.

```bash
curl http://localhost:3000/admin/production-readiness/status \
  -H "x-admin-api-key: SUA_CHAVE"

curl http://localhost:3000/admin/production-readiness/backups \
  -H "x-admin-api-key: SUA_CHAVE"
```

Backup local:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/backup-postgres.ps1 -ConfirmBackup
```

Restore manual exige confirmacao forte:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/restore-postgres.ps1 -BackupFile ".\backups\arquivo.dump" -ConfirmRestore -ConfirmationPhrase "I_UNDERSTAND_THIS_RESTORES_DATABASE"
```

## Real Controlled Enablement

`/admin/real-controlled/**` adiciona a ponte segura entre `DRY_RUN_ONLY` e uma primeira execucao real unitaria. Por padrao `REAL_CONTROLLED_ENABLEMENT_ENABLED=false`, `promote` e `execute-real` ficam bloqueados, e nenhum endpoint altera `.env`.

Exemplo seguro:

```bash
curl http://localhost:3000/admin/real-controlled/status \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Veja `docs/real-controlled-enablement.md`.

## Real Order Pilot

`/admin/real-order-pilot/**` prepara o primeiro pedido real unitario `Magazord -> Middleware -> Bling`. A camada faz preview por ID explicito, preparo local, readiness, dry-run Bling, preview de execucao real, execute real bloqueado por default, verificacao manual e relatorio.

Por padrao `REAL_ORDER_PILOT_ENABLED=false`, `REAL_ORDER_PILOT_ALLOW_MAGAZORD_READ=false`, `REAL_ORDER_PILOT_ALLOW_BLING_WRITE=false` e `REAL_ORDER_PILOT_BLOCK_EXECUTION_BY_DEFAULT=true`.

Veja `docs/real-order-pilot.md`.

## First Real Order Wizard

`/admin/first-real-order-wizard/**` guia o operador pelo primeiro pedido real unitario com sessao persistida, checklist, preview `MANUAL_PAYLOAD`, checklist de SKU mapping, preparo local, `PilotRun` dry-run, promotion, execute bloqueado por padrao, manual verify, freeze/abort e final report.

```bash
curl http://localhost:3000/admin/first-real-order-wizard/status \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Veja `docs/first-real-order-wizard.md`. Nunca cole credenciais reais no chat e mantenha as flags reais desligadas ate o checklist indicar explicitamente o contrario.

## First Real Order Prep

A Etapa 34 adiciona `/admin/first-real-order-prep/**` para preparar um único pedido real Magazord antes de qualquer escrita no Bling. O fluxo lê um pedido por ID allowlisted, detecta SKUs, confere mappings, cria sessão do wizard, cria `PilotRun` `DRY_RUN_ONLY`, roda dry-run Bling e gera `pre-real-execution-report`.

Exemplo:

```bash
curl http://localhost:3000/admin/first-real-order-prep/status \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Durante essa etapa mantenha `BLING_REAL_SYNC_ENABLED=false`, `REAL_ORDER_PILOT_ALLOW_BLING_WRITE=false` e `REAL_CONTROLLED_ENABLEMENT_ENABLED=false`.

## First Real Order Operation

A Etapa 35 adiciona `/admin/first-real-order-operation/**` para operar o primeiro pedido piloto até o dry-run: plano seguro, leitura/análise de um pedido Magazord por ID, preview de mappings, validação, criação de sessão do wizard, `prepare-and-dry-run` e relatório consolidado.

Essa camada pode permitir leitura real controlada quando as flags da prep estiverem habilitadas, mas não escreve no Bling, não promove `REAL_CONTROLLED` e não altera `.env` automaticamente.

Quando o pedido real trouxer SKUs ainda sem mapping, use os endpoints locais abaixo. Eles exigem AdminAuth, fazem apenas upsert no banco local e retornam `writesPerformed=false`:

```bash
curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/manual \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"sku\":\"SKU_PILOTO\",\"blingProductId\":\"BLING_PRODUCT_ID\",\"magazordProductId\":\"MAGAZORD_PRODUCT_ID\",\"source\":\"MANUAL_REAL_ORDER_PREP\"}"

curl -X POST http://localhost:3000/admin/products/{accountId}/mappings/{parentSku}/variations/manual \
  -H "Content-Type: application/json" \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN" \
  -d "{\"variationSku\":\"SKU_PILOTO\",\"blingVariationId\":\"BLING_VARIATION_ID\",\"magazordVariationId\":\"MAGAZORD_VARIATION_ID\",\"source\":\"MANUAL_REAL_ORDER_PREP\"}"
```

```bash
curl http://localhost:3000/admin/first-real-order-operation/status \
  -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

Veja `docs/first-real-order-operation.md`.

Runbook runtime da primeira leitura real por ID: `docs/first-real-order-operation-runtime.md`.

## Primeira Execucao Real Unitaria De Pedido

A Etapa 38 usa o caminho especifico do wizard para criar exatamente um pedido real no Bling, somente depois de backup recente, dry-run registrado, promotion `REAL_CONTROLLED`, allowlists exatas e confirmation phrases. O endpoint preferido e `/admin/first-real-order-wizard/sessions/{sessionId}/execute-one-real-order`.

Warnings de documento/pagamento exigem aceite explicito com `I_ACCEPT_CUSTOMER_PAYMENT_WARNINGS_FOR_ONE_ORDER`. Catalogo, nota fiscal, evento fiscal, polling, logistica e sync em massa continuam fora do escopo.

Quando `bling-payload-debug` bloquear por `BLING_CONTACT_ID_MISSING`, use a etapa separada de contato: `bling-contact-preview`, `dry-run-bling-contact`, `upsert-one-real-contact` e `bling-contact-verification`. A escrita de contato exige `I_UNDERSTAND_THIS_CREATES_ONE_REAL_BLING_CONTACT`, `REAL_ORDER_PILOT_ALLOWED_CUSTOMER_DOCUMENTS` com exatamente o documento do pedido, e nao cria venda nem qualquer outro recurso.

Runbook: `docs/first-real-order-real-execution-runtime.md`.
