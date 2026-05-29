# Desenvolvimento

## Branches

Use `feature/<descricao>`, `fix/<descricao>`, `chore/<descricao>` e `docs/<descricao>`.

## Commits

Prefira Conventional Commits:

```text
feat: add health endpoint
fix: mask nested tokens in logs
test: cover request id middleware
docs: document integration scope
```

## Modulos NestJS

Cada modulo deve ter responsabilidade clara. Controllers devem ser finos. Services devem ser coesos. Dependencias externas devem ficar atras de abstracoes internas.

## Services

Services devem receber configuracao, repositorios ou clients por injecao de dependencia. Nao devem ler `process.env` diretamente.

## Testes

Cada nova regra deve ter teste unitario. Cada endpoint interno deve ter teste e2e ou de integracao. Fluxos com fila devem testar producer, processor e idempotencia.

## Erros

Erros internos devem carregar codigo claro. Respostas HTTP de erro seguem o envelope global:

```json
{
  "success": false,
  "error": {
    "code": "INTERNAL_ERROR",
    "message": "Mensagem clara",
    "details": {}
  },
  "meta": {
    "requestId": "...",
    "timestamp": "..."
  }
}
```

## Logs

Use Pino. Nao use `console.log`. Nunca registre tokens, senhas, secrets, authorization headers ou URLs completas com credenciais.
