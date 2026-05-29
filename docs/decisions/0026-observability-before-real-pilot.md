# 0026 - Observabilidade antes do piloto real

## Status

Aceita.

## Contexto

O middleware ja possui catalogo, pedidos, notas, eventos fiscais, jobs, polling, homologacao controlada e seguranca administrativa. Antes de usar credenciais reais em piloto, operadores precisam enxergar rapidamente dependencias, filas, polling, erros, alertas e readiness por conta.

## Decisao

Criamos endpoints administrativos read-only em `/admin/observability/**` com status global, status por conta, dependencias, filas, polling, sync, erros recentes, alertas derivados e readiness de homologacao.

Os endpoints usam apenas estado local. Eles nao chamam Bling ou Magazord reais. Alertas sao derivados em tempo de consulta. Exportacao Prometheus fica opcional por flag.

## Consequencias

- Operacao real fica mais segura, pois blockers aparecem antes do teste.
- Admin Auth protege os endpoints quando habilitado.
- O modulo nao adiciona dashboard frontend nem dependencias pesadas.
- Secrets, API key, hash admin e XML inteiro continuam fora das respostas.

## Alternativas rejeitadas

- Dashboard frontend agora: adiaria o piloto e aumentaria superficie de seguranca.
- Prometheus/Grafana obrigatorio: adicionaria infraestrutura desnecessaria neste momento.
- Test connection externo dentro da observabilidade: poderia disparar chamadas reais acidentais.
- Persistir alertas agora: ainda nao ha fluxo de notificacao externo.
