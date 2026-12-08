
/**
 * RAG CONTEXT - LISTA NEGRA DE TERMOS E ESTILO (ANTI-ACADÊMICO)
 * Usado para filtrar temas e títulos informais ou subjetivos.
 */

export const FORBIDDEN_TERMS_CONTEXT = `
CONTEXTO DE PROIBIÇÕES LINGUÍSTICAS (BLACKLIST ACADÊMICA):

1. TERMOS VAGOS E GENÉRICOS (PROIBIDOS):
   - "Coisa", "Coisas", "Algo", "Negócio", "Jeito", "Modo de fazer".
   - "Tudo", "Nada", "Qualquer".
   - Substituir por: "Elemento", "Fenômeno", "Processo", "Fator", "Método", "Estratégia".

2. ADJETIVOS SUBJETIVOS/COLOQUIAIS (PROIBIDOS):
   - "Legal", "Bacana", "Show", "Top", "Incrível", "Maravilhoso", "Chato".
   - "Bom", "Ruim" (Evitar uso simplista, preferir "Adequado", "Ineficaz").
   - "Fácil", "Difícil" (Preferir "Acessível", "Complexo").

3. GÍRIAS, EXPRESSÕES ORAIS E DIMINUTIVOS (PROIBIDOS):
   - "Pra" (usar Para), "Tá" (usar Está), "Né", "Aí", "Daí".
   - "Dar um jeito", "Correr atrás", "Botar", "A gente".
   - Diminutivos não técnicos: "Pouquinho", "Rapidinho".

4. REGRA DE TOM (ESTILO OBRIGATÓRIO):
   - IMPESSOALIDADE: Proibido uso de 1ª pessoa ("Eu acho", "Nós vimos"). Use "Nota-se", "Observa-se".
   - ASSERTIVIDADE: Títulos não devem ser perguntas retóricas (Ex: "O que é IA?" -> ERRADO). Devem ser afirmativos (Ex: "Definição de Inteligência Artificial" -> CORRETO).
`;
