# Ambiente

As variaveis sao validadas por Zod durante o bootstrap. A aplicacao falha cedo quando uma variavel obrigatoria esta ausente ou invalida.

Veja `.env.example` para o contrato atual.

Variaveis sensiveis nao devem ser commitadas. Use `.env` apenas localmente e secrets gerenciados no ambiente de producao.
