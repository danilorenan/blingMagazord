# Magazord Real Homologation

## Objetivo

Esta etapa adiciona uma camada de homologacao real controlada para validar catalogo na Magazord usando credenciais da `IntegrationAccount`, sem liberar escrita real por acidente.

Por padrao, toda escrita real fica bloqueada. O caminho normal continua sendo dry-run e sync fake/mockado nos testes.

## Dry-run, Fake Sync e Real Sync

- Dry-run: monta payloads e readiness, nao chama escrita real.
- Fake sync: usado em testes com transporte/mock, sem internet e sem credencial real.
- Real sync: chama os services existentes de produto, variacao, imagem, preco e estoque depois de passar pelo guard de homologacao.

## Feature Flags

As flags novas sao:

- `MAGAZORD_REAL_SYNC_ENABLED=false`
- `MAGAZORD_REAL_SYNC_REQUIRE_CONFIRMATION=true`
- `MAGAZORD_REAL_SYNC_ALLOWED_SKUS=`
- `MAGAZORD_REAL_SYNC_ALLOWED_ACCOUNT_SLUGS=`
- `MAGAZORD_HOMOLOGATION_MODE=true`
- `MAGAZORD_HOMOLOGATION_REPORTS_ENABLED=true`
- `MAGAZORD_REAL_SYNC_MAX_PRODUCTS_PER_RUN=1`
- `MAGAZORD_REAL_SYNC_MAX_IMAGES_PER_RUN=5`
- `MAGAZORD_REAL_SYNC_TIMEOUT_MS=30000`

Em producao, mantenha confirmacao e allowlist sempre ativas.

## Allowlist e Confirmacao

Escrita real exige:

- `MAGAZORD_REAL_SYNC_ENABLED=true`
- SKU em `MAGAZORD_REAL_SYNC_ALLOWED_SKUS`
- slug da conta em `MAGAZORD_REAL_SYNC_ALLOWED_ACCOUNT_SLUGS`
- body com `confirmRealMagazordWrite=true`
- frase exata `I_UNDERSTAND_THIS_WRITES_TO_MAGAZORD`

Sem isso, o endpoint retorna erro seguro e nao chama a Magazord.

## Ordem Recomendada

1. `test-connection-real`
2. `dry-run-full`
3. `sync-simple-real`
4. `price-real`
5. `stock-real`
6. `images-real`
7. `variations-real`

Execute sempre com um unico SKU allowlisted.

## Endpoints

```bash
curl http://localhost:3000/admin/magazord/homologation/{accountId}/status

curl http://localhost:3000/admin/magazord/homologation/{accountId}/guard-check/SKU-TESTE-1

curl -X POST http://localhost:3000/admin/magazord/homologation/{accountId}/products/SKU-TESTE-1/dry-run-full \
  -H "Content-Type: application/json" \
  -d "{}"

curl http://localhost:3000/admin/magazord/homologation/{accountId}/products/SKU-TESTE-1/report
```

Escrita real controlada:

```bash
curl -X POST http://localhost:3000/admin/magazord/homologation/{accountId}/products/SKU-TESTE-1/sync-simple-real \
  -H "Content-Type: application/json" \
  -d "{\"confirmRealMagazordWrite\":true,\"confirmationPhrase\":\"I_UNDERSTAND_THIS_WRITES_TO_MAGAZORD\",\"sku\":\"SKU-TESTE-1\",\"force\":false}"
```

## Relatorio

O relatorio agrega readiness de conta, auth Magazord, produto, variacoes, imagens, preco, estoque, guard status, ultimo historico de preco/estoque, ultimas tentativas de job, warnings, blockers e proxima acao recomendada.

Ele nao retorna tokens, secrets, Authorization ou campos criptografados.

## Erros

- `400`: confirmacao ausente, payload invalido ou readiness insuficiente.
- `401/403`: credencial Magazord recusada em diagnostico real.
- `404`: endpoint configurado nao encontrado.
- `409`: conflito externo reportado por service de dominio.
- `500/502/503`: erro externo ou indisponibilidade retryable.

Se a Magazord retornar erro em um SKU de teste, use o relatorio e os `SyncLog`/histories para ajustar mapping, path ou payload.

## Riscos e Limites

Esta etapa nao baixa imagem, nao remove produto de teste e nao faz rollback automatico. Se precisar limpar dados, faca manualmente no painel/ambiente Magazord usado para homologacao.

Nunca commite token real, segredo, header Authorization ou payload com credencial. Sync em massa, polling, pedidos, notas, logistica, rastreio e entrega continuam fora do escopo.
