# Magazord OpenAPI Contract

Este diretório guarda uma cópia versionada do OpenAPI oficial da Magazord usado para validar os
endpoints críticos do fluxo CAME.

- Arquivo versionado: `docs/api/magazord-openapi.yaml`
- Checker local: `npm run contract:magazord`

O checker valida se os paths e métodos críticos existem no OpenAPI e se os provider paths sensíveis
usados no código continuam alinhados com o contrato. Ele deve ser rodado antes de alterar qualquer
fluxo CAME de Produto Pai, Produto Derivação, loja, derivação/item ou estoque.

Regra importante: o OpenAPI declara o servidor como `https://urlmagazord.com.br/api/`, então os
paths do YAML aparecem sem o prefixo `/api`, mas os provider paths do app devem incluir esse prefixo
quando a conta local usa `magazordBaseUrl` sem `/api`.
