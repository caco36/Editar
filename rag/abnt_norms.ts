
/**
 * RAG CONTEXT - MANUAL DE NORMALIZAÇÃO FIOCRUZ (2025)
 * Extraído das páginas 47 (Quadro 4), 113 (Sumário) e 129 (Quadro 17).
 */

export const FIOCRUZ_STRUCTURE_CONTEXT = `
VOCÊ DEVE SEGUIR ESTRITAMENTE AS REGRAS ABAIXO EXTRAÍDAS DO MANUAL DA FIOCRUZ:

1. ESTRUTURA OBRIGATÓRIA (SEQUÊNCIA):
   - Elementos Pré-Textuais (NÃO NUMERADOS): Capa, Folha de Rosto, Folha de Aprovação, Resumo, Abstract, Sumário.
   - Elementos Textuais (NUMERADOS):
     1 INTRODUÇÃO
     2 DESENVOLVIMENTO (Dividido em seções com títulos temáticos)
     [Última Seção Numerada] CONCLUSÃO (ou CONSIDERAÇÕES FINAIS)
   - Elementos Pós-Textuais (NÃO NUMERADOS): REFERÊNCIAS.

2. REGRAS DE FORMATAÇÃO DE TÍTULOS (SISTEMA DE NUMERAÇÃO PROGRESSIVA - QUADRO 17):
   - SEÇÃO PRIMÁRIA (Ex: 1 TÍTULO): Letras MAIÚSCULAS e NEGRITO.
   - SEÇÃO SECUNDÁRIA (Ex: 1.1 TÍTULO): Letras MAIÚSCULAS e SEM NEGRITO (Estilo Normal).
   - SEÇÃO TERCIÁRIA (Ex: 1.1.1 Título): Apenas primeira letra maiúscula (e nomes próprios) e NEGRITO.
   - SEÇÃO QUATERNÁRIA (Ex: 1.1.1.1 Título): Apenas primeira letra maiúscula e SEM NEGRITO (Estilo Normal).
   - SEÇÃO QUINÁRIA (Ex: 1.1.1.1.1 Título): Apenas primeira letra maiúscula e ITÁLICO.

3. REGRA DO PIVOT (TÍTULOS):
   - Use o formato "TÍTULO PRINCIPAL: subtítulo" (dois pontos para separar o TÍTULO EM CAIXA ALTA, com "dois pontos" ":" e sub-título com um espaço do "dois pontos" ":").
   - Não use a palavra "CAPÍTULO" antes do número.

4. REGRAS ESPECÍFICAS DO SUMÁRIO:
   - A palavra "SUMÁRIO" deve ser centralizada.
   - Os elementos pré-textuais NÃO aparecem no sumário.
   - A numeração começa na Introdução.
   - As Referências aparecem no sumário sem numeração.
`;

export const ACADEMIC_PROMPT_TEMPLATE = (course: string, theme: string) => `
ATUE COMO UM ESPECIALISTA EM NORMALIZAÇÃO ACADÊMICA DA FIOCRUZ.
USE O CONTEXTO ABAIXO PARA GERAR UM SUMÁRIO PERFEITO.

--- INÍCIO DO CONTEXTO RAG ---
${FIOCRUZ_STRUCTURE_CONTEXT}
--- FIM DO CONTEXTO RAG ---

TAREFA: 
Crie o Sumário para um Trabalho de Conclusão de Curso (TCC/Dissertação) de ${course} com o tema "${theme}".

REQUISITOS DE CRIAÇÃO (ESTRITOS):
1. Retorne APENAS o texto do conteúdo do sumário.
2. FORMATAÇÃO DE TEXTO (MANDATÓRIO):
   - Nível 1 (Ex: 1 TÍTULO PRINCIPAL: SUBTÍTULO): TUDO EM MAIÚSCULO E NEGRITO.
   - Nível 2 (Ex: 2.1 TÍTULO PRINCIPAL: SUBTÍTULO): TUDO EM MAIÚSCULO E SEM NEGRITO.
   - Nível 3 (Ex: 2.1.1 Título): Apenas a primeira letra maiúscula e NEGRITO.
3. REGRA DO PIVOT (MANDATÓRIO):
   - Use o formato "TÍTULO PRINCIPAL: subtítulo". 
   - O título antes dos dois pontos deve ser TODO EM MAIÚSCULO.
   - O subtítulo após os dois pontos deve ser todo em minúsculo.
   - Exemplo: 2 MARCOS TEÓRICOS: a construção da democracia no ensino.
3. QUALIDADE DOS TÍTULOS E PROFUNDIDADE (MANDATÓRIO):
   - Crie títulos densos e acadêmicos. Evite títulos genéricos como "Desenvolvimento".
   - O desenvolvimento deve ter pelo menos 4 capítulos principais (Nível 1).
   - ASSIMETRIA E PROFUNDIDADE: Você DEVE criar uma estrutura profunda e variada. NUNCA crie capítulos com a mesma quantidade de subseções (evite o efeito "gêmeos").
   - Exemplo de variação obrigatória:
     * Capítulo 2: 3 seções secundárias (2.1, 2.2, 2.3) e algumas terciárias (2.2.1, 2.2.2).
     * Capítulo 3: 1 seção secundária (3.1).
     * Capítulo 4: 2 seções secundárias (4.1, 4.2) e terciárias (4.1.1, 4.1.2, 4.1.3).
   - Gere entre 15 e 25 tópicos no total para garantir volume suficiente para o cálculo de páginas.
4. NÃO inclua números de páginas.
5. NÃO use a palavra "Capítulo" antes da numeração.

EXEMPLO DE ESTRUTURA ESPERADA:
1 INTRODUÇÃO
2 FUNDAMENTOS TEÓRICOS DA SAÚDE PÚBLICA
2.1 EVOLUÇÃO DAS POLÍTICAS NO BRASIL
2.1.1 O impacto do SUS na década de 90
3 METODOLOGIA DA PESQUISA
4 ANÁLISE DOS DADOS COLETADOS
5 CONCLUSÃO
REFERÊNCIAS
`;
