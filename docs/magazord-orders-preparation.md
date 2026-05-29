# Magazord Orders Preparation

## Objetivo

Esta etapa cria a base de leitura e preparacao local de pedidos vindos da Magazord. O middleware normaliza o pedido, grava `OrderMapping` e `OrderItemMapping`, resolve SKUs contra o catalogo ja preparado e calcula readiness para um envio futuro ao Bling.

A etapa seguinte cria pedido no Bling de forma controlada usando o readiness calculado aqui. Esta preparacao continua sem polling automatico, sem nota fiscal e sem logistica.

## Preparar Pedido vs Enviar ao Bling

Preparar pedido significa transformar um payload Magazord em `CanonicalOrder`, persistir o estado local e apontar bloqueios. Enviar ao Bling sera outra etapa, porque precisa de contrato proprio, idempotencia de destino e tratamento de erros da API de pedidos do Bling.

## CanonicalOrder

`CanonicalOrder` representa o pedido de forma independente da Magazord:

- cliente com nome, documento, tipo de documento, email e telefone normalizados
- endereco de cobranca e entrega
- itens com SKU, quantidade, preco unitario e total
- pagamentos
- frete
- totais
- payload bruto seguro para auditoria

Documento, telefone, CEP e UF sao normalizados. Email invalido vira warning. Divergencia entre soma de itens/frete/desconto e total do pedido vira warning.

## OrderMapping

`OrderMapping` e idempotente por `accountId + magazordOrderId`. Ele guarda o id do pedido Magazord, numero, status, dados resumidos do cliente, total, `sourceHash`, payload Magazord seguro e futuramente o `blingOrderId`.

Reprocessar o mesmo pedido reaproveita o mesmo mapping. Se o `sourceHash` mudar, o mapping local e atualizado sem criar duplicidade.

## OrderItemMapping

`OrderItemMapping` guarda os itens normalizados do pedido. A chave preferencial e `orderMappingId + externalItemId`; quando nao ha id externo, o fallback e `orderMappingId + sku + position`.

Cada item tenta resolver SKU nesta ordem:

1. `ProductVariationMapping.variationSku`
2. `ProductMapping.sku`

Se o SKU nao existir no catalogo local, o pedido fica `readyForBlingOrderSync=false`.

## Readiness

Um pedido fica pronto para envio futuro ao Bling quando:

- existe `OrderMapping`
- existe cliente com nome
- existem itens
- todos os itens possuem SKU
- todos os itens resolvem para produto ou variacao local
- quantidades e valores sao validos
- total e valido
- status nao e cancelado

Documento ausente, pagamento ausente e endereco incompleto entram como warnings nesta etapa.

## Endpoints Admin

- `POST /admin/magazord/orders/:accountId/prepare`
- `GET /admin/orders/:accountId/mappings`
- `GET /admin/orders/:accountId/mappings/:magazordOrderId`
- `GET /admin/orders/:accountId/mappings/:magazordOrderId/items`
- `GET /admin/orders/:accountId/mappings/:magazordOrderId/readiness`
- `GET /admin/magazord/orders/:accountId/:magazordOrderId`

O ultimo endpoint usa `MagazordOrdersClient` e fake transport nos testes. Nenhum endpoint cria pedido no Bling.

## Exemplo Curl

```bash
curl -X POST http://localhost:3000/admin/magazord/orders/{accountId}/prepare \
  -H "Content-Type: application/json" \
  -d "{\"order\":{\"id\":\"mag-order-1\",\"numero\":\"1001\",\"status\":\"novo\",\"cliente\":{\"nome\":\"Cliente Teste\",\"documento\":\"12345678901\",\"email\":\"cliente@example.com\",\"telefone\":\"(11) 99999-9999\"},\"enderecoEntrega\":{\"logradouro\":\"Rua Teste\",\"numero\":\"123\",\"bairro\":\"Centro\",\"cidade\":\"Sao Paulo\",\"uf\":\"SP\",\"cep\":\"01001000\"},\"itens\":[{\"id\":\"item-1\",\"sku\":\"SKU-001\",\"nome\":\"Produto Teste\",\"quantidade\":1,\"valorUnitario\":99.9,\"valorTotal\":99.9}],\"valorTotal\":99.9}}"
```

```bash
curl http://localhost:3000/admin/orders/{accountId}/mappings
curl http://localhost:3000/admin/orders/{accountId}/mappings/mag-order-1/items
curl http://localhost:3000/admin/orders/{accountId}/mappings/mag-order-1/readiness
```

## Limitacoes

- nao cria pedido no Bling
- nao chama Bling Orders API
- nao faz polling automatico
- nao implementa webhooks reais
- nao processa nota fiscal
- nao implementa faturamento, logistica, rastreio ou entrega
