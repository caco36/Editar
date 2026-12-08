
/**
 * RAG CONTEXT - ESTRATÉGIA DE CITAÇÃO E MAPEAMENTO (ETAPA II)
 * 
 * CONCEITOS FUNDAMENTAIS (PARA INSERÇÃO NO TEXTO/UI):
 */

export const CONCEPT_CITATION_SEARCH = `
A **Busca de Citações** (conhecida no sistema como "O Verbo") é o processo de mineração bibliográfica onde o Agente de Busca localiza trechos literais (ipsis litteris) em obras acadêmicas validadas. Diferente de uma simples pesquisa no Google, este processo foca na recuperação de *authorities* (autores renomados) que sustentam o argumento de um tópico específico.
`;

export const CONCEPT_CITATION_MAP = `
O **Mapa de Citações** é a estrutura esquelética do trabalho acadêmico. Antes de redigir qualquer parágrafo ("A Carne"), o sistema organiza as citações encontradas ("Os Ossos") em uma ordem lógica. Este mapa garante que nenhum capítulo seja escrito sem embasamento teórico prévio, eliminando o risco de alucinação (inventar fatos) e garantindo a coesão argumentativa da tese.
`;

/**
 * PROMPT TEMPLATES PARA O SEARCH AGENT
 */

export const KEYWORD_EXTRACTION_PROMPT = (topic: string, course: string) => `
ATUE COMO UM ESPECIALISTA EM CIÊNCIA DA INFORMAÇÃO.
Analise o tópico "${topic}" do curso "${course}" e extraia 3 PALAVRAS-CHAVE acadêmicas de alta precisão para busca em bases de dados (SciELO, Google Scholar).
Retorne apenas as palavras separadas por vírgula.
`;

export const CITATION_MAPPING_PROMPT = (topic: string, keywords: string, depth: string) => `
ATUE COMO UM BIBLIOTECÁRIO SÊNIOR (MODO: ${depth}).
Tarefa: Localizar uma CITAÇÃO DIRETA CURTA (até 3 linhas) que defina ou explique o conceito central do tópico: "${topic}".
Contexto de Busca: Palavras-chave [${keywords}].

REGRAS:
1. A fonte deve ser um LIVRO ou ARTIGO CIENTÍFICO real.
2. Priorize autores clássicos ou seminais da área.
3. A citação deve ser conceitual (definição, característica ou histórico).

SAÍDA JSON OBRIGATÓRIA:
{
  "citation_text": "Texto exato da citação entre aspas...",
  "author_last_name": "SOBRENOME",
  "year": "ANO",
  "page": "p. XX",
  "work_title": "Título da Obra",
  "relevance_score": 0-100
}
`;
