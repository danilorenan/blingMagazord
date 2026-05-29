# Magazord Integration Module

Este modulo e a fronteira tecnica para a futura integracao com a Magazord.

## Status Atual

Implementado:

- Cliente base via `ExternalHttpClient`.
- Estrategias de autenticacao: `BEARER_TOKEN`, `X_API_KEY`, `BASIC_AUTH`, `TOKEN_SECRET`, `CUSTOM_HEADERS`, `QUERY_TOKEN`.
- Token e secret criptografados em `IntegrationAccount`.
- Readiness admin.
- Test connection configuravel por `MAGAZORD_TEST_CONNECTION_PATH`.
- Client base de catalogo para categorias, marcas, atributos e atributos por categoria, testavel com fake transport.
- `MagazordProductsClient` para produto simples com lookup por SKU, create/update e paths configuraveis.
- Sync manual de produto simples via `ProductSimpleSyncService`, com dry-run antes do envio.
- `MagazordProductVariationsClient` para variacoes, com lookup por SKU filho, create/update e paths configuraveis.
- `MagazordProductImagesClient` para imagens, com lookup por URL, create/update e paths configuraveis.
- `MagazordProductPricesClient` para atualizacao separada de preco de produto simples e variacao, com paths configuraveis e testes com fake transport.
- `MagazordProductStocksClient` para atualizacao separada de estoque de produto simples e variacao, com paths configuraveis e testes com fake transport.
- `MagazordOrdersClient` para leitura defensiva de pedidos Magazord, com listagem, detalhe, filtro por atualizacao e paths configuraveis.
- `MagazordInvoicesClient` para envio controlado de NF-e ja preparada, com lookup por chave de acesso, dry-run via service de dominio e paths configuraveis.
- `MagazordFiscalEventsClient` para envio controlado de cancelamento/rejeicao/denegacao fiscal ja existente, com lookup por chave de acesso e paths configuraveis.

Ainda pendente:

- sync real de categorias/marcas/atributos
- jobs automaticos de estoque/catalogo
- criacao de pedido no Bling
- polling real de pedidos
- emissao/faturamento/cancelamento real no Bling
- webhooks

Fora do escopo: logistica, rastreio, transportadora e status de entrega.
