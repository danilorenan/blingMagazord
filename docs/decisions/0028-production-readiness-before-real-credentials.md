# 0028 - Production Readiness Before Real Credentials

## Decisao

Adicionar uma camada local de production/deploy readiness antes de usar credenciais reais em piloto.

## Motivos

- Validar AdminAuth, encryption key, banco, Redis, filas, backup e migrations antes de escrita real.
- Ter backup/restore documentado antes do piloto.
- Garantir que flags reais continuam bloqueadas por padrao.
- Fornecer runbooks para incidentes comuns.

## Consequencias

- Endpoints sao read-only.
- Restore nao e endpoint; fica como script manual com frase explicita.
- `migrate deploy` e recomendado para staging/producao.
- Alertas externos, cloud deploy e CI/CD remoto ficam fora desta etapa.
- Nenhuma chamada externa real e feita por readiness.
