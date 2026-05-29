# Testes

## Unitarios

```bash
npm run test
```

Os testes unitarios cobrem validacao de ENV e utilitarios como `maskSensitiveData`.

## E2E

```bash
npm run test:e2e
```

Os testes e2e validam envelope HTTP, request id, health check e system-info. Dependencias externas sao mockadas nesses testes para manter execucao deterministica.

## Cobertura

```bash
npm run test:cov
```

Cobertura deve ser interpretada por risco. Modulos de idempotencia, fiscal, filas, pedidos e estoque deverao receber cobertura mais forte nas proximas etapas.

## O Que Testar em Novas Etapas

- validacao de contratos internos
- mapeamento entre modelos Bling, middleware e Magazord
- idempotencia por chave natural
- reprocessamento de falhas recuperaveis
- mascaramento de dados sensiveis
- comportamento de filas e retries
- persistencia de eventos auditaveis
