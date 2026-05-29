# Bling Integration Module

Este modulo e a fronteira tecnica para a integracao com o Bling.

## Status Atual

Implementado nesta etapa:

- OAuth 2.0 Authorization Code.
- Geracao segura de authorization URL.
- `state` aleatorio persistido somente por hash SHA-256.
- Callback OAuth admin.
- Troca de authorization code por tokens.
- Refresh token.
- Armazenamento criptografado de access/refresh tokens na `IntegrationAccount`.
- Status e disconnect seguros.
- Client base de catalogo para categorias, marcas e atributos, testavel com fake transport.
- `BlingProductsReadClient` para leitura defensiva de produtos.
- `BlingOrdersClient` para criacao controlada de pedidos de venda, lookup por `numeroLoja` e paths configuraveis.
- `BlingInvoicesClient` para leitura defensiva de notas fiscais e XML, com paths configuraveis e respostas sem token.
- Homologacao real controlada do Bling com guard de leitura/escrita, allowlists, confirmation phrase e relatorio seguro.
- Mappers Bling -> contratos canonicos de produto, categoria e marca.
- Preparacao local de `ProductMapping` sem envio para Magazord.
- Extracao e preparacao local de variacoes do payload Bling sem chamadas externas reais nos testes.
- Extracao e preparacao local de imagens por URL, sem download de binarios.
- Extracao e normalizacao de preco de produto/variacao para sync separado.
- Extracao e normalizacao de estoque de produto/variacao para sync separado.

Ainda pendente:

- Sync em massa de produtos para Magazord.
- Sync real de categorias/marcas/atributos.
- Emissao de NF-e, faturamento e envio fiscal para Magazord.
- Webhooks.
- Sync automatico em massa.

## Regras

Tokens, authorization code, Basic Auth e client secret nunca devem ser retornados, logados ou persistidos em plaintext. Controllers devem continuar pequenos; regras de autenticacao ficam em services e chamadas HTTP passam pelo `ExternalHttpClient`.

## Notas Fiscais

`BlingInvoicesClient` usa `BlingTokenService.getValidAccessToken` internamente e nunca retorna `Authorization`. A preparacao de notas normaliza chave de acesso, numero, serie, status fiscal, datas, valor, XML e `xmlHash`, mas nao emite NF-e e nao envia XML/chave para a Magazord nesta etapa.

## Polling de notas fiscais

`BlingInvoicesClient` agora suporta consulta incremental por parâmetro configurável de `updatedAfter`, além de `page` e `limit` configuráveis. O polling controlado usa esse client por trás de feature flags e não chama Bling em testes.

O client continua sem retornar token ou header `Authorization`.

## Homologacao real controlada

`BlingHomologationService` e `BlingRealOperationGuardService` protegem diagnostico real, leitura real de notas e escrita real de um pedido allowlisted. Por padrao `BLING_REAL_READ_ENABLED=false` e `BLING_REAL_SYNC_ENABLED=false`.

Escrita real exige conta allowlisted, pedido/referencia allowlisted, OAuth pronto e frase `I_UNDERSTAND_THIS_WRITES_TO_BLING`. A camada nao emite NF-e, nao fatura, nao cancela nota e nao faz sync em massa.
