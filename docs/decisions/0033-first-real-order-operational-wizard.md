# 0033 - First Real Order Operational Wizard

## Status

Accepted

## Contexto

As etapas 29 a 32 criaram a infraestrutura tecnica para piloto, assistente dry-run, habilitacao real controlada e primeiro pedido unitario. Ainda faltava uma experiencia operacional persistida que guiasse o operador na ordem correta e reduzisse erro humano.

## Decisao

Criamos uma sessao persistida `FirstRealOrderWizardSession` para orquestrar um unico pedido Magazord -> Bling. A sessao registra preview, SKUs detectados, preparo local, dry-run, promocao, execucao real, verificacao manual, freeze/abort e final report.

## Consequencias

- O wizard nao substitui os guards anteriores; ele adiciona uma camada de coordenacao e estado.
- `MANUAL_PAYLOAD` e `READ_REAL_MAGAZORD` coexistem para permitir testes sem chamada real e leitura por ID explicito quando liberada.
- Nao existe listagem ampla, polling, webhook ou sync em massa.
- Execucao real segue bloqueada por padrao e depende de flags, allowlists, dry-run e confirmation phrase.
- A verificacao manual no painel Bling continua obrigatoria para fechar o ciclo operacional.

## Fora de escopo

Frontend, sync em massa, polling automatico, catalogo real, nota fiscal real, evento fiscal real, logistica, rastreio e entrega ficam fora desta etapa.
