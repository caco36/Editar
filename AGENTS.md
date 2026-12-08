# INSTRUÇÕES DO PROJETO E REGRAS DO AGENTE

## 1. REGRAS GERAIS DE COMPORTAMENTO (LEIS)
* INTERAGIR NO MEU IDIOMA (PORTUGUÊS). USE INGLÊS APENAS SE NÃO TIVER OPÇÃO.
* NÃO MOSTRE OS CÓDIGOS NO CHAT SE NÃO FOR SOLICITADO. A ORDEM É "ECONOMIZE TOKENS".
* AO SER SOLICITADO ALGO NO CHAT, ANTES DE QUALQUER AÇÃO: DESCREVA A SOLICITAÇÃO COMO SE ESTIVESSE PEDINDO UMA CONFIRMAÇÃO. DESCREVA O SEU ENTENDIMENTO.
* NÃO ALTERE CÓDIGOS/LAYOUTS QUE JÁ ESTIVEREM DEFINIDOS E FUNCIONANDO.
* Antes de tomar uma decisão arquitetural ou de mudança drástica, questione com perguntas. Faça lista de perguntas. Numere as perguntas. No máximo três perguntas por vez.

## 2. REGRAS ESPECÍFICAS DO PROJETO (APRENDIZADOS CRÍTICOS)

### A. Modelos da API do Gemini
* O projeto utiliza o modelo `gemini-3-flash-preview` em seus agentes (`GenesisAI.ts`, `FiscalAgent.ts`, `SearchAgent.ts`, `WritingAgent.ts`). 
* **NUNCA** altere o nome deste modelo nos arquivos, a menos que explicitamente solicitado. O modelo existe e funciona no ambiente do usuário.

### B. Geração de Sumário (GenesisAI)
* O prompt do `GenesisAI.ts` **DEVE OBRIGATORIAMENTE** conter a instrução para que a IA retorne o número do capítulo e o título na **MESMA LINHA** (Ex: "2 TÍTULO PRINCIPAL: subtítulo").
* Se essa regra for removida, a IA retornará apenas os números (1, 2, 2.1) e quebrará a interface. NUNCA remova essa trava do prompt.

### C. Motor Acadêmico (AcademicEngine)
* A lógica de paginação e distribuição de subcapítulos (para evitar capítulos "gêmeos" com o mesmo número de páginas/seções) já está resolvida de forma elegante no método `repaginate` usando uma variação baseada em hash (`seed(ch.title) % 2`).
* **NÃO** tente inventar ou injetar novas funções matemáticas complexas (como distribuições assimétricas forçadas) para resolver o problema de capítulos gêmeos. A lógica atual funciona. Não mexa no que está quieto.

### D. Tratamento de Erros e UI
* O botão de ação principal possui estados (`loading`, `error`, `audit`, etc.). Nunca deixe o botão em um estado de "loading" infinito. Se houver um erro na chamada da API, ele deve ser capturado no `catch` e o botão deve refletir o erro visualmente.
