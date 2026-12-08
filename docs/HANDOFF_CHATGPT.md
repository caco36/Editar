# BRIEFING DE ENTRADA E HANDOFF TÉCNICO — PROJETO EDITOR ALFA (FASE 1)
**Origem:** Gemini Builder (Ambiente AI Studio)  
**Destinatário:** ChatGPT (Arquiteto e Auditor Técnico de Código)  
**Repositório GitHub:** `caco36/EDITOR-ALFA` (Privado — Branch `main`)  
**Referência Metodológica:** Harness de Auditoria Fase 1 / AGENTS.md  
**Data/Hora do Registro:** 06/11/2026

---

### 1. OBJETIVO DA SESSÃO E PAPEL ESPELHADO
Você está assumindo o papel de Arquiteto e Auditor Técnico do **Editor Alfa**, trabalhando de forma espelhada e coordenada com o Gemini Builder. Ambos estão submetidos rigorosamente às **mesmas diretrizes**, ao **mesmo Harness** e ao **mesmo repositório**. Não reinvente estruturas nem desfaça regras já estabelecidas: o trabalho deve continuar a partir da base validada.

---

### 2. LEIS SOBERANAS DO PROJETO (`AGENTS.md` — LEITURA OBRIGATÓRIA)
Você deve ler e obedecer rigorosamente ao arquivo `AGENTS.md` na raiz do repositório. As leis pétreas são:
1. **Comunicação estritamente em Português** e foco absoluto em **economia de tokens** (não exiba códigos inteiros no chat; utilize trechos cirúrgicos).
2. **Confirmação prévia:** Antes de qualquer ação técnica, descreva a solicitação como se pedisse confirmação, apresentando seu entendimento.
3. **Não alterar código ou layout que já esteja definido e funcionando.**
4. **Questionamento antes de decisões drásticas:** Máximo de 3 perguntas por vez.
5. **Modelo Gemini do sistema:** O projeto utiliza em seus agentes de produção o modelo `gemini-3-flash-preview` (`GenesisAI.ts`, `FiscalAgent.ts`, `SearchAgent.ts`, `WritingAgent.ts`). **NUNCA** altere esse nome.
6. **Formato do Sumário em `GenesisAI.ts`:** A IA DEVE retornar número do capítulo e título na MESMA LINHA (ex: "2 TÍTULO PRINCIPAL: subtítulo"). Nunca quebre essa trava.
7. **Motor Acadêmico (`AcademicEngine.ts`):** A repaginação e variação anti-gêmeos já está resolvida via hash (`seed(ch.title) % 2`). Não introduza novas funções matemáticas complexas.

---

### 3. ARQUITETURA DA FASE 1 (CRIAÇÃO DO SUMÁRIO) E STATUS ATUAL
A Fase 1 organiza a transição entre o acolhimento do aluno e a geração da estrutura acadêmica. É composta por 6 módulos:
- **M1 — Identidade Acadêmica:** Entrada de Curso/Área (`#course-field`), validação unificada de preenchimento e acolhimento pela orientadora Edithe.
- **M2 — Jornada da Edithe (Passos A até I):**
  - Passo A: Verificação de grafia ou significado acadêmico de siglas.
  - Passo B até H: Delimitação temática, problema, objetivos gerais/específicos e restrições.
  - Passo I: Tabela de revisão das 3 camadas (1. Escrito pelo aluno / 2. Proposto pela Edithe / 3. Confirmado pelo aluno) e validação da base consolidada.
- **M3 — Proposta Temática e 10 Opções:** Geração das 10 opções temáticas a partir da base confirmada, com busca e pontuação via acervo RAG e auditoria semântica.
- **M4 — Ponte Metodológica (EditheMatrixBridge):** Conecta a escolha da opção na Edithe à Matriz Metodológica (10 códigos de retenção e rastreabilidade estrita entre o tema escolhido e a estrutura de capítulos).
- **M5 — Motor Acadêmico (AcademicEngine):** Cálculo de páginas por tipo de trabalho e distribuição proporcional.
- **M6 — Pipeline de Execução:** Orquestração final que entrega o sumário pronto para o editor de texto.

---

### 4. O QUE JÁ FOI CORRIGIDO E AUDITADO (CICLO AF1-DIV-001 / ACHADO M1.01-D02)
Consulte o histórico detalhado em `docs/REGISTRO_AF1_DIV_001.md`. Este ciclo resolveu:
1. **Validação canônica de Curso (`isCourseLengthValid`):** Unificada em `trim().length >= 2`. Rejeita vazios, espaços e entradas de 1 caractere em todos os pontos de entrada.
2. **Preservação de Siglas na Camada 1 e em `#course-field`:** Se o aluno informa uma sigla (ex.: "TI", "IA", "ADS"), a sigla PODE permanecer no campo de entrada visual `#course-field` sem expansão forçada e sem disparar divergência (`CURSO_DIVERGENTE`).
3. **Confirmação do Significado Acadêmico:** No Passo A da Edithe, eliminou-se a falsa escolha ("Manter TI" vs "Usar Tecnologia da Informação"). A Edithe pergunta diretamente a confirmação do sentido acadêmico: *"Você está se referindo à área de Tecnologia da Informação?"* com opções `["Sim, Tecnologia da Informação", "Não, é outra área ou disciplina"]`.
4. **Classificador de Respostas (`classifyPendingVerificationChoice`):**
   - Respostas afirmativas confirmam o significado (`ACCEPT_PROPOSAL`).
   - Rejeições explícitas ("Usar TI, não Tecnologia da Informação") têm precedência e classificam como `REJECT_PROPOSAL`.
   - Respostas focadas na sigla ("Usar TI", "Confirmar TI") classificam como `AMBIGUOUS_ACRONYM` e impedem auto-confirmação silenciosa.
5. **Propagação aos Consumidores:** O significado acadêmico confirmado ("Tecnologia da Informação") é entregue aos motores de busca/pontuação RAG, geração das 10 opções e auditoria metodológica, sem exigir que todo título final contenha literalmente as palavras "Tecnologia da Informação".

---

### 5. SEPARAÇÃO RIGOROSA DAS 4 DIMENSÕES DE STATUS
No projeto Letra Alfa, é proibido misturar simulação com realidade:
1. **Implementação em Código:** Concluída e commitada nos arquivos principais (`src/logic/EditheMatrixBridge.ts`, `src/services/EditheAgent.ts`, `index.tsx`, `src/services/ErrorManagementService.ts`).
2. **Testes Determinísticos (Node / Mocks):** 100% aprovados (`test_af1_div001.ts` 8/8 baterias, `test_div001.ts` 12/12, `test_modulo1_identidade_e2e.ts` 5/5, `tsc` e `vite build` 0 erros).
3. **Testes Reais (Navegador e Chamadas Reais de API):** Não foram executados no container do Builder e dependem de verificação funcional direta.
4. **Aceite do Usuário:** O item AF1-DIV-001 permanece como `aguardando_validacao` com `aceiteUsuario.status: 'pendente'`. Nunca declare homologado sem o aceite do usuário.

---

### 6. SUAS PRIMEIRAS AÇÕES NESTE NOVO CHAT:
1. Confirme a leitura deste briefing e dos arquivos `AGENTS.md` e `docs/REGISTRO_AF1_DIV_001.md` na branch `main`.
2. Responda em Português descrevendo seu entendimento e informando que está pronto para atuar em sincronia com o Gemini Builder no mesmo projeto e nas mesmas regras do Harness Fase 1.
3. Aguarde as instruções operacionais do usuário sem antecipar alterações no código.
