# Ideia futura — Controle de tokens e custos por etapa

Registro: 16/11/2026.
Status: ideia solicitada por Antonio; implementação futura, não executada neste registro.

## Objetivo aprovado

Medir o consumo de tokens em cada etapa/card da criação do sumário para calcular quanto custa cada etapa e o trabalho completo.

## Detalhamento proposto para implementação futura

- Identificar trabalho, etapa/card e chamada de IA.
- Registrar tokens de entrada e saída e outras categorias faturáveis informadas pelo provedor, evitando dupla contagem.
- Identificar modelo, provedor e tabela de preços/data utilizada para calcular o custo; não fixar preços presumidos.
- Somar chamadas iniciais, correções e novas tentativas na etapa correspondente, permitindo visualizar separadamente o custo de retrabalho.
- Apresentar totais por etapa e por trabalho; diferenciar custo calculado de cobrança efetivamente conciliada.
- Etapas sem chamadas de IA têm zero tokens de IA; isso não significa ausência de outros custos operacionais.
- Consumo não disponibilizado pelo provedor deve ficar identificado como desconhecido ou estimado, nunca como zero comprovado.

Esses itens são proposta de detalhamento; interface e mecanismo de medição ainda serão definidos. Nenhuma medição real ou economia foi comprovada por este documento.

## Regra de retorno esclarecida nesta conversa

Cada card oferece uma única oportunidade de voltar somente ao card imediatamente anterior para corrigir. Não permite encadear retornos para voltar toda a jornada; os cards anteriores já validados permanecem fechados. Não interpretar essa oportunidade como autorização para reiniciar ou recriar todo o fluxo. O aceite definitivo encerra os retornos.

## Escopo deste registro

Somente documentação da ideia e do esclarecimento. Não altera código, layout, cálculos, modelo de IA nem publica o aplicativo.
