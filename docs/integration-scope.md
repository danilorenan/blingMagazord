# Escopo da Integracao

## Produto Final

O middleware integrara Bling e Magazord com controle de estado, idempotencia, logs auditaveis e reprocessamento seguro.

## Bling -> Middleware -> Magazord

- produtos
- variacoes
- imagens
- categorias
- marcas
- precos
- estoque

## Magazord -> Middleware -> Bling

- pedidos
- clientes
- enderecos
- itens
- frete
- pagamento

## Bling -> Middleware -> Magazord para NF-e

- XML
- chave de acesso
- numero da nota
- serie
- status fiscal
- cancelamento de NF-e
- rejeicao de NF-e

## Fora de Escopo

- modulo logistico
- rastreio
- status de entrega
- transportadora pos-faturamento
- entrega

A logistica sera operada diretamente no painel da Magazord.

## Fonte da Verdade

- Bling manda em produto, preco, estoque e fiscal.
- Magazord manda em pedido.
- Middleware controla estado, idempotencia, logs e reprocessamento.
