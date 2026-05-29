# ADR 0025: Admin Auth antes de operações reais

## Decisão

Proteger `/admin/**` com API key administrativa antes de avançar em operações reais com Bling e Magazord.

## Contexto

O middleware já possui endpoints capazes de homologar operações reais, controlar polling, enfileirar jobs e gerenciar contas com credenciais criptografadas. Esses endpoints são internos, mas ainda precisam de uma primeira barreira robusta antes de qualquer uso real.

## Consequências

- Produção exige `ADMIN_AUTH_ENABLED=true` e `ADMIN_AUTH_API_KEY_HASH`.
- A chave real nunca é persistida em plaintext.
- A comparação usa hash SHA-256 e `timingSafeEqual`.
- `/health` permanece público para health checks.
- O callback OAuth do Bling pode ficar sem API key, pois o provedor precisa chamá-lo; a segurança dele continua baseada no `state`.
- RBAC por escopos em ENV é suficiente nesta etapa, sem criar painel ou usuários persistidos.
- Auditoria e rate limit reduzem risco operacional sem exigir uma solução externa ainda.

## Fora do escopo

Painel frontend, login multiusuário, SSO e RBAC persistido em banco ficam para etapas futuras.
