
/**
 * RAG CONTEXT - REGRAS DE CITAÇÃO (NBR 10520 / MANUAL FIOCRUZ)
 */

export const CITATION_CONTEXT = `
VOCÊ DEVE SEGUIR ESTRITAMENTE AS REGRAS DE CITAÇÃO DA ABNT (NBR 10520) ADOTADAS PELA FIOCRUZ:

1. SISTEMA DE CHAMADA:
   - Utilize o sistema AUTOR-DATA. Não use notas de rodapé para referências bibliográficas.

2. CITAÇÃO DIRETA CURTA (ATÉ 3 LINHAS):
   - Deve ser inserida dentro do parágrafo.
   - Deve estar entre "aspas duplas".
   - OBRIGATÓRIO indicar a página.
   - Formato no texto: Segundo Souza (2020, p. 45), "o texto citado".
   - Formato no final: "O texto citado" (SOUZA, 2020, p. 45).

3. CITAÇÃO DIRETA LONGA (MAIS DE 3 LINHAS):
   - Deve constituir um parágrafo independente.
   - RECUO de 4 cm da margem esquerda.
   - FONTE menor (tamanho 10 ou 11).
   - ESPAÇAMENTO simples entre linhas.
   - SEM aspas.
   - OBRIGATÓRIO indicar a página.
   - Deixe um espaço de 1,5 entre o texto anterior/posterior e a citação.

4. CITAÇÃO INDIRETA (PARÁFRASE):
   - Texto escrito com suas palavras baseadas na ideia do autor.
   - SEM aspas.
   - NÃO é necessário indicar página (opcional, mas preferível não usar).
   - Formato: Conforme Silva (2019), o processo ocorre... ou ...o processo ocorre (SILVA, 2019).

5. REGRAS DE AUTORIA NA CHAMADA:
   - 1 Autor: (SILVA, 2019) ou Silva (2019).
   - 2 Autores: (SILVA; SOUZA, 2019) ou Silva e Souza (2019).
   - 3 Autores: (SILVA; SOUZA; SANTOS, 2019) ou Silva, Souza e Santos (2019).
   - Mais de 3 Autores: (SILVA et al., 2019) ou Silva et al. (2019). (Uso do et al. é obrigatório para +3 autores na citação).
   - Entidade Coletiva: (BRASIL, 2010) ou (ORGANIZAÇÃO MUNDIAL DA SAÚDE, 2020).

6. CITAÇÃO DE CITAÇÃO (APUD):
   - Evite se possível. Se necessário: (SILVA, 1990 apud SOUZA, 2020).
   - Significa: Citou Silva (obra original que não tive acesso) conforme lido em Souza (obra que tenho em mãos).
`;
