# Checklist de commit - piloto CAME vgatinho-fluflu-04

Data local: 2026-05-29.

## Estado congelado

- [x] Produto Pai `vgatinho-fluflu` criado, verificado e com idempotencia `COMPLETED`.
- [x] Produto Derivacao `vgatinho-fluflu-04` criada, verificada e com idempotencia `COMPLETED`.
- [x] Preco `26.05` na tabela `1 / Mmoda` aplicado, verificado e com idempotencia `COMPLETED`.
- [x] Estoque no deposito `251` movimentado uma unica vez, verificado e com idempotencia `COMPLETED`.
- [x] Tentativa antiga de estoque no codigo legado permanece `FAILED` e auditada como legado.
- [x] Relatorio final read-only criado em `GET /admin/came-catalog/bling-products/16654503584/final-pilot-report`.
- [x] Dashboard lifecycle read-only criado em `GET /admin/came-catalog/bling-products/16654503584/lifecycle-status`.
- [x] Snapshot final criado em `docs/reports/came-pilot-vgatinho-fluflu-04-final-report.md`.

## Flags e allowlists

- [x] `CAME_PARENT_PRODUCT_REAL_ENABLED=false`
- [x] `CAME_PRODUCT_DERIVATIVE_REAL_ENABLED=false`
- [x] `CAME_PRICE_REAL_ENABLED=false`
- [x] `CAME_STOCK_MOVEMENT_REAL_ENABLED=false`
- [x] `CAME_PRODUCT_REAL_ENABLED=false`
- [x] Allowlists especificas, sem wildcard:
  - `CAME_PARENT_PRODUCT_ALLOWED_CODES=vgatinho-fluflu`
  - `CAME_PRODUCT_DERIVATIVE_ALLOWED_CODES=vgatinho-fluflu-04`
  - `CAME_PRICE_ALLOWED_DERIVATIVE_CODES=vgatinho-fluflu-04`
  - `CAME_STOCK_MOVEMENT_ALLOWED_DERIVATIVE_CODES=vgatinho-fluflu-04`
  - `CAME_STOCK_MOVEMENT_ALLOWED_DEPOSIT_IDS=251`
  - `CAME_STOCK_MOVEMENT_ALLOWED_ORIGIN_MOVEMENTS=1`

## Validacoes

- [x] `npm run contract:magazord` passou com `42/42 checks passed`.
- [x] `npm run build` passou.
- [x] `npm run lint` passou.
- [x] `npx prisma validate` passou.
- [x] Unit CAME focado passou.
- [x] E2E CAME focado passou.
- [x] Config unit focado passou.
- [x] `/health` retornou database e redis OK.
- [x] Provider writes da etapa de fechamento: `0`.

## Auditoria antes do commit

- [x] Segredos varridos nos arquivos de codigo/docs tocados.
- [x] Admin key real nao aparece nos arquivos tocados.
- [x] Relatorio markdown nao contem token, Authorization, BasicAuth, senha, cookie ou header real.
- [x] Endpoints `execute-real-controlled` bloqueiam com flags false e/ou idempotencias concluidas.
- [x] Docs atualizados com fechamento, runbook e plano de generalizacao futura.
- [x] Imagem CAME enviada e vinculada uma unica vez.
- [x] `CAME_IMAGE_REAL_ENABLED=false` confirmado depois da janela real.
- [x] Idempotencia da imagem `COMPLETED` e SyncLog `SUCCESS`.

## Comandos para revisao do operador

```powershell
npm run contract:magazord
npm run build
npm run lint
npx prisma validate
npm run test -- --runTestsByPath test/unit/came-catalog-prep.spec.ts
npm run test:e2e -- --runTestsByPath test/e2e/came-catalog-admin.e2e-spec.ts
npm run test -- --runTestsByPath test/unit/config-validation.spec.ts
curl.exe -s "http://localhost:3000/health"
curl.exe -s "http://localhost:3000/admin/came-catalog/bling-products/16654503584/final-pilot-report" -H "x-admin-api-key: SUA_CHAVE_ADMIN"
curl.exe -s "http://localhost:3000/admin/came-catalog/bling-products/16654503584/lifecycle-status" -H "x-admin-api-key: SUA_CHAVE_ADMIN"
```

## Sugestao de commit

```text
feat(came): complete controlled catalog pilot for vgatinho-fluflu-04
```

## Observacoes

- Nao incluir `.env` real no commit.
- Nao limpar idempotencias nem SyncLogs.
- Nao converter a tentativa legada de estoque para `COMPLETED`.
- Nao ativar sync em massa neste commit.
