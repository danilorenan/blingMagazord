# Retry and Errors

## Error Types

- `NETWORK_ERROR`
- `TIMEOUT`
- `RATE_LIMIT`
- `AUTH_ERROR`
- `VALIDATION_ERROR`
- `NOT_FOUND`
- `CONFLICT`
- `INTERNAL_ERROR`
- `UNKNOWN_ERROR`

## Retryable

- `NETWORK_ERROR`: sim
- `TIMEOUT`: sim
- `RATE_LIMIT`: sim
- `INTERNAL_ERROR`: sim, com limite
- `AUTH_ERROR`: inicialmente nao
- `VALIDATION_ERROR`: nao
- `NOT_FOUND`: nao
- `CONFLICT`: nao
- `UNKNOWN_ERROR`: nao por seguranca

## Data Errors

Erros de validacao, entidade ausente e conflito de dados devem parar o fluxo e ficar visiveis para correcao. Eles nao devem entrar em retry automatico sem alteracao de dados.

## Backoff Policy

- tentativa 1: 1 minuto
- tentativa 2: 5 minutos
- tentativa 3: 15 minutos
- tentativa 4: 1 hora
- tentativa 5: 3 horas

Apos isso, o job deve ir para estado `DEAD` ou correcao manual.

## Future Queue Usage

BullMQ usara essa politica para decidir `nextRetryAt`, status de `JobAttempt` e classificacao de `SyncLog`. A decisao de retry fica fora dos clients externos para manter as integracoes desacopladas da regra operacional.

## Simple Product Sync

Falhas de dados no produto simples nao sao retryable: SKU ausente, nome ausente, categoria nao mapeada e valores numericos negativos precisam de correcao manual.

Falhas externas da Magazord seguem a classificacao do `ExternalHttpClient`. Rate limit e 5xx sao retryable. Validacao externa, not found, auth e conflitos sao erros controlados e nao podem expor headers, tokens ou secrets.

## Product Variation Sync

Falhas de dados de variacao nao sao retryable: SKU filho ausente, produto pai inexistente, produto pai sem `magazordProductId`, ou valores numericos invalidos. Falhas externas 429/5xx continuam retryable e devem ser registradas sem headers sensiveis.

## Product Image Sync

Falhas de dados de imagem nao sao retryable: URL ausente, URL invalida, produto pai inexistente, produto pai sem `magazordProductId`, variacao sem `magazordVariationId` quando exigida, ou conflito de mapping. Falhas externas 429/5xx continuam retryable.

URLs em logs e erros devem ser sanitizadas para mascarar query params como `token`, `api_key`, `signature` e `secret`.

## Product Price Sync

Falhas de dados de preco nao sao retryable: preco ausente, preco negativo, SKU ausente, produto sem `magazordProductId` ou variacao sem `magazordVariationId` precisam de correcao/preparacao antes de nova tentativa.

Falhas externas 429/5xx da Magazord sao retryable. Validacao externa 400, not found e conflito sao erros controlados. Nenhum erro deve incluir payload completo, `Authorization`, token ou secret.

## Magazord Homologation

Guard errors are non-retryable and safe: `MAGAZORD_REAL_SYNC_DISABLED`, `MAGAZORD_REAL_SYNC_SKU_NOT_ALLOWED`, `MAGAZORD_REAL_SYNC_ACCOUNT_NOT_ALLOWED`, `MAGAZORD_REAL_WRITE_CONFIRMATION_REQUIRED` and `MAGAZORD_HOMOLOGATION_NOT_READY`.

External diagnostics and real sync wrappers reuse existing clients/services, so 429/5xx remain retryable and data/readiness errors remain non-retryable. Responses must not include tokens, secrets or auth headers.

## Catalog Jobs

Processors de catalogo usam `RetryPolicyService` para classificar erros. Rede, timeout, rate limit e 5xx podem ser retryable. Erros de dados, validacao, mapping ausente e readiness incompleto viram `DEAD` para evitar retry infinito.

`POST /admin/jobs/catalog/attempts/:id/retry` reprocessa manualmente tentativas `ERROR` ou `DEAD` quando o payload salvo e seguro.

## Product Stock Sync

Falhas de dados de estoque nao sao retryable: estoque ausente, estoque negativo, SKU ausente, produto sem `magazordProductId` ou variacao sem `magazordVariationId` precisam de correcao/preparacao antes de nova tentativa.

Falhas externas 429/5xx da Magazord sao retryable. Validacao externa 400, not found e conflito sao erros controlados. Nenhum erro deve incluir payload completo, `Authorization`, token ou secret.

## Magazord Orders Preparation

Falhas de dados de pedido nao sao retryable: pedido sem id, pedido sem itens, item sem SKU, quantidade invalida, total negativo ou payload claramente invalido precisam de correcao no dado de origem.

SKU sem mapping de produto/variacao nao e erro externo: o pedido fica not ready com blocker `ITEM_PRODUCT_MAPPING_MISSING`.

Falhas do `MagazordOrdersClient` seguem a classificacao do `ExternalHttpClient`: 429/5xx podem ser retryable, enquanto 400/404/409 sao controlados. Erros nunca devem incluir payload completo, `Authorization`, token ou secret.

## Bling Order Sync

Falhas de dados no envio ao Bling nao sao retryable: pedido not ready, pedido cancelado, item sem mapping, payload invalido ou update nao suportado precisam de correcao manual.

Falhas externas 429/5xx do Bling sao retryable. 400 e conflito sao controlados; 401/403 indicam problema de OAuth/credencial e nao podem expor access token, refresh token, client secret ou header `Authorization`.

## Bling Invoice Preparation

Falhas de dados de nota nao sao retryable: nota sem id, valor negativo ou payload fiscal claramente invalido exigem correcao manual.

Nota sem chave de acesso ou sem XML pode ser preparada, mas fica not ready com blockers como `ACCESS_KEY_INVALID` e `INVOICE_XML_MISSING`. Nota cancelada/rejeitada tambem fica not ready para envio fiscal normal.

Falhas externas do `BlingInvoicesClient` seguem a classificacao do `ExternalHttpClient`: 429/5xx podem ser retryable. Erros e logs nunca devem incluir `Authorization`, token, secret ou XML inteiro.

## Magazord Invoice Sync

Falhas de dados no envio fiscal a Magazord nao sao retryable: nota not ready, chave invalida, XML ausente quando obrigatorio, nota cancelada/rejeitada/denegada, pedido nao relacionado quando obrigatorio ou update nao suportado exigem correcao manual.

Falhas externas 429/5xx da Magazord sao retryable. Validacao externa 400, not found e conflito sao erros controlados. Erros, logs e respostas padrao nunca devem incluir token, secret, headers de autenticacao ou XML inteiro.

## Fiscal Events Sync

Falhas de dados de evento fiscal nao sao retryable: evento `UNKNOWN`, accessKey ausente, `InvoiceMapping` ausente quando exigido, motivo ausente para cancelamento ou payload com XML inteiro exigem correcao manual.

Falhas externas 429/5xx da Magazord sao retryable. Validacao externa 400, auth, not found e conflito sao erros controlados. Erros, logs e respostas padrao nunca devem incluir token, secret, header de autenticacao ou XML inteiro.

## Operational Jobs

Processors operacionais usam `RetryPolicyService` para classificar erros. Rede, timeout, rate limit e 5xx podem ser retryable. Erros de dados, validacao, mapping ausente, readiness incompleto e payload com XML grande viram `DEAD` para evitar retry infinito.

`POST /admin/jobs/operations/attempts/:id/retry` reprocessa manualmente tentativas `ERROR` ou `DEAD` quando o payload salvo e seguro.

## Magazord Order Polling

Falhas externas ao consultar a Magazord deixam `PollingRun` como `ERROR` e nao avancam o cursor. Dados invalidos de um pedido podem virar `skippedCount`/`failedCount`, permitindo `PARTIAL` quando outros pedidos foram enfileirados com seguranca.

## Erros em Polling de Notas Bling

Erros externos do Bling deixam a `PollingRun` como `ERROR` e não avançam o cursor. Falhas pontuais de dados em uma nota incrementam `failedCount`/`skippedCount` e podem resultar em `PARTIAL`.

Polling real bloqueado por flag retorna erro seguro `BLING_INVOICE_POLLING_DISABLED`. Conta fora da allowlist retorna erro seguro de conta não permitida.

## Bling Homologation

Erros de guard sao non-retryable e seguros: `BLING_REAL_READ_DISABLED`, `BLING_REAL_SYNC_DISABLED`, `BLING_REAL_OPERATION_ACCOUNT_NOT_ALLOWED`, `BLING_REAL_SYNC_ORDER_NOT_ALLOWED`, `BLING_REAL_SYNC_SKU_NOT_ALLOWED`, `BLING_REAL_WRITE_CONFIRMATION_REQUIRED`, `BLING_OAUTH_NOT_READY` e `BLING_HOMOLOGATION_NOT_READY`.

Diagnostico real e sync-real reutilizam os clients/services existentes. Assim, 429/5xx do Bling continuam retryable na classificacao de client, enquanto readiness, allowlist, OAuth e confirmacao sao erros de dados/operacao. Respostas e logs nao devem incluir tokens, secrets, Authorization ou XML inteiro.

## Admin Auth Errors

Falhas de autenticação administrativa retornam erros seguros:

- `ADMIN_AUTH_REQUIRED` e `ADMIN_AUTH_INVALID_API_KEY`: HTTP 401
- `ADMIN_SCOPE_DENIED`, `ADMIN_IP_NOT_ALLOWED`, `ADMIN_HTTPS_REQUIRED`: HTTP 403
- `ADMIN_RATE_LIMIT_EXCEEDED`: HTTP 429
- `ADMIN_AUTH_NOT_CONFIGURED`: HTTP 503 em runtime, ou falha de bootstrap em produção

Nenhum erro retorna a API key recebida, hash esperado, variáveis de ambiente, Authorization ou cookies.

## Observability Errors

A camada de observabilidade adiciona erros seguros:

- `OBSERVABILITY_DISABLED`: endpoints desligados por flag.
- `OBSERVABILITY_DEPENDENCY_UNAVAILABLE`: dependencia local indisponivel.
- `OBSERVABILITY_ACCOUNT_NOT_FOUND`: conta inexistente.
- `OBSERVABILITY_QUERY_ERROR`: falha ao consultar estado local.
- `OBSERVABILITY_METRICS_EXPORT_DISABLED`: export Prometheus bloqueado.

Alertas derivados como `QUEUE_FAILED_JOBS`, `POLLING_STALE`, `HIGH_ERROR_RATE`, `DATABASE_UNAVAILABLE` e `REDIS_UNAVAILABLE` ajudam a decidir retry manual, investigacao de cursor ou parada temporaria de operacoes reais.

## Reconciliation Errors

Reconciliação adiciona erros seguros:

- `RECONCILIATION_DISABLED`
- `RECONCILIATION_FINDING_NOT_FOUND`
- `RECONCILIATION_ACTION_NOT_ALLOWED`
- `RECONCILIATION_CONFIRMATION_REQUIRED`
- `RECONCILIATION_ACTION_NOT_SUPPORTED`
- `RECONCILIATION_STALE_FINDING`
- `RECONCILIATION_QUERY_ERROR`

Repair actions usam producers/retry existentes. Elas nao chamam APIs externas diretamente e nao retornam payload bruto, secrets ou XML inteiro.

## Production Readiness Errors

Production readiness usa erros seguros como `PRODUCTION_READINESS_DISABLED`,
`BACKUP_DIRECTORY_UNAVAILABLE`, `BACKUP_STATUS_UNAVAILABLE`,
`RUNBOOK_TOPIC_NOT_FOUND` e `PRODUCTION_READINESS_CONFIGURATION_ERROR`. Nenhum erro retorna
connection string, senha, API key, tokens ou XML. O endpoint de migrations nao executa `migrate dev`;
ele apenas orienta `migrate status`/`migrate deploy` e o runbook de advisory lock.
