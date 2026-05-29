# 0024 - Controlled Real Bling Homologation

## Status

Accepted

## Context

O middleware ja prepara pedidos Magazord, cria pedidos no Bling em fluxo mockavel, prepara notas, envia NF-e para Magazord, processa eventos fiscais e possui polling controlado. O proximo risco operacional e validar Bling real sem liberar escrita acidental.

## Decision

Adicionar uma camada de homologacao real controlada do Bling antes de qualquer sync real amplo. Escrita real no Bling exige feature flag, conta allowlisted, pedido/referencia allowlisted, OAuth pronto e `confirmationPhrase` exata.

Leitura real tambem fica protegida por flag e allowlist porque endpoints de diagnostico podem revelar disponibilidade, dados fiscais ou XML. Relatorios e respostas retornam apenas previews seguros.

## Consequences

- Operadores podem testar um pedido real de cada vez.
- Dry-run continua disponivel sem chamar Bling real.
- Testes automatizados permanecem mockados e sem internet.
- Sync em massa, polling agressivo, webhooks, emissao, faturamento, cancelamento real e logistica continuam fora do escopo.

## Rationale

O guard antes do real sync reduz chance de enviar pedido incorreto. A allowlist de pedido/referencia evita que uma conta habilitada envie pedidos em lote por engano. A frase `I_UNDERSTAND_THIS_WRITES_TO_BLING` torna a intencao operacional explicita.

A leitura real tambem usa guard porque uma consulta real pode consumir rate limit, depender de token OAuth e retornar dados fiscais. XML inteiro nao deve ser logado nem retornar em respostas padrao.
