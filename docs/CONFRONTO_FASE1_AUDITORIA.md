# RELATÓRIO TÉCNICO DE CONFRONTO E RASTREABILIDADE · FASE 1
**Data de Emissão:** 2026-11-08  
**Origem:** Gemini Builder (Implementação)  
**Destino:** ChatGPT/Codex (Auditoria Técnica) & Antonio (Governança/Produto)  
**Status:** IMPLEMENTADO LOCALMENTE · TESTADO COM MOCKS DETERMINÍSTICOS · AGUARDANDO VALIDAÇÃO HUMANA

---

## 1. Reconciliação da Base de Código e Relação com a PR2

### Contexto de Branches e Commits
* **MAIN Remoto (GitHub):** `757723b2069cc5cc2a99506107b403e9207c82c3`
* **PR2 Remota (GitHub):** `58b7f71079583190b2f5ace32db213b109104c5d` (2 commits à frente de MAIN, aberta e sem merge)
* **Base da Árvore de Trabalho Local:** O ambiente do Builder foi inicializado diretamente a partir do snapshot correspondente à **PR2 (`58b7f71079583190b2f5ace32db213b109104c5d`)**.
* **Esclarecimento de Governança:**
  * Arquivos como `src/logic/EditheMatrixBridge.ts` e `index.tsx` já continham os elementos introduzidos pela PR2 (como `isCourseLengthValid` na L193 e `confirmedCourseInput` em `EditheLinkState`).
  * A declaração anterior de "inalterados" refere-se estritamente à identidade com relação à árvore da **PR2**.
  * As implementações do Builder residem atualmente no sistema de arquivos local do container e estão catalogadas pelos hashes SHA-256 abaixo.

---

## 2. Tratamento das Quatro Classes Principais da Fase 1

### Classe 1: Verbos de Pesquisa (Bibliográfica vs. Empírica)
* **Arquivo:** `src/services/EditheAgent.ts` (`requestResearchOptionsBatch`)
* **Problema Original:** Geração de opções contendo verbos empíricos de campo ("Avaliar percepções", "Propor intervenção", "Demonstrar na prática") em um trabalho essencialmente bibliográfico.
* **Solução:** O prompt do lote de opções foi blindado com diretrizes imperativas:
  - Veda verbos que impliquem coleta de dados empíricos ou aplicação em campo.
  - Exige verbos estritamente analíticos e bibliográficos: *analisar a literatura sobre*, *mapear a produção acadêmica*, *sistematizar*, *discutir conceitualmente*.

### Classe 2: Desalinhamento Título–Problema–Objetivo
* **Arquivo:** `src/services/EditheAgent.ts`
* **Problema Original:** Títulos com um recorte (ex.: apenas "desafios") acompanhados de problemas ou objetivos ampliados (ex.: "desafios e possibilidades").
* **Solução:** Proibida a cópia redundante e não refinada do Tema-E na OPT-01 e estabelecida paridade semântica estrita: os objetivos geral e específicos devem manter o mesmo nível de escopo do título selecionado.

### Classe 3: Calibração da Pontuação Bibliográfica
* **Arquivo:** `src/server/rag/ThemeScoringEngine.ts`
* **Problema Original:** Escore pouco discriminante (valores fixos como 97/100 independentemente do acervo).
* **Solução:**
  1. **Densidade útil escalonada em 7 faixas progressivas (0 a 15 pts):**
     - 0 obras: 0 pts
     - 1 a 2 obras: 3 pts
     - 3 a 5 obras: 6 pts
     - 6 a 8 obras: 9 pts
     - 9 a 11 obras: 11 pts
     - 12 a 14 obras: 13 pts
     - 15 a 17 obras: 14 pts
     - $\ge 18$ obras: 15 pts (teto da dimensão)
  2. **Overlap de Objetivos:** Exigência de pelo menos 2 termos coincidentes (`minObjOverlap = 2`) para objetivos substanciais ($\ge 4$ palavras-chave), evitando que palavras genéricas atribuam pontuação máxima indevidamente.

### Classe 4: Auditoria Semântica Imparcial
* **Arquivo:** `src/services/EditheAgent.ts` (`auditThemesSemantics`)
* **Problema Original:** Pareceres uniformemente elogiosos e condescendentes.
* **Solução:** O prompt foi reestruturado com critérios de reprovação obrigatória (penalização em nota e justificativa explícita de inconformidade caso haja incompatibilidade metodológica com TCC de revisão bibliográfica).

---

## 3. Matriz de Casos de Borda e Verificações Técnicas

| Item | Regra / Comportamento | Resultado dos Testes |
|---|---|---|
| **Símbolos Químicos (`Na`, `Cl`)** | Tokens que atendem a `/^[A-Z][a-z]+$/` são preservados intactos em sua capitalização química. A preposição minúscula `na` permanece minúscula. | [PASS] `Na` e `Cl` preservados; `na` mantida em minúsculas. |
| **Siglas Homógrafas (`NO`)** | Em maiúsculas, `NO` colide com o conectivo português `"no"`. O filtro protege contra falsos acrônimos convertendo para minúsculas, a menos que conste explicitamente na base confirmada do aluno. | [PASS] Comportamento defensivo validado. |
| **Delimitadores Institucionais (`trimWordsToMax`)** | Ao podar títulos que excedem o teto de 84 caracteres (`TEMA_MAX`), expressões como `"escolas públicas"` são protegidas para não amputar o adjetivo institucional. | [PASS] Título podado de 91 para 83 caracteres preservando o bloco contextual. |
| **Incerteza vs. Consentimento (M1-CONF-INC-001)** | Entradas contendo dúvida residual (ex.: *"Sim, talvez seja..."* ou *"Sim, sem dúvida sobre a escrita, mas talvez seja..."*) geram `UNCERTAIN_MEANING`. | [PASS] Retém no Passo A, pendência mantida aberta, Camada 3 (`confirmadoAluno`) permanece vazia. |
| **Consentimento Inequívoco** | Entradas explícitas (ex.: *"Sim, não há dúvida de que é Tecnologia da Informação"*) avançam ao Passo B com Camada 3 preenchida. | [PASS] Avança ao Passo B, fecha pendência. |

---

## 4. Diagnóstico e Resolução do Achado R39 (Backups Mutáveis)

* **Ocorrência:** Compartilhamento de objetos aninhados de memória entre o estado ativo e os registros salvos em `app.library`.
* **Causa Raiz:** Em `StorageService.saveToLibrary`, a instrução `data: { ...app.state }` realizava apenas uma cópia rasa (*shallow copy*). Ao editar o editor no estado corrente, a referência compartilhada alterava o conteúdo do backup previamente gravado.
* **Correção Aplicada:**
  1. Criação e exportação da função `safeDeepClone` em `src/services/StorageService.ts`, priorizando `structuredClone` com fallback para serialização JSON profunda.
  2. Aplicação de `safeDeepClone(app.state)` em `StorageService.saveToLibrary`.
  3. Aplicação de `safeDeepClone(project?.data || {})` em `index.tsx.loadFromLibrary`.
* **Evidência de Teste:** Criado `test_r39_backup.ts`, comprovando que alterar `editorContent` e salvar "Backup B" mantém o "Backup A" com seus dados originais intactos.

---

## 5. Rastreabilidade Criptográfica (SHA-256)

Hashes calculados sobre os arquivos locais após a aplicação das correções:

```text
1995376d4df5c94c7b227a2566b330f7af18da21b3a7a05c58007d8e6595d289  src/services/EditheAgent.ts
187746cf49068342029caeac0be57df5977a07c47b3edce80bd961249caf7275  src/server/rag/ThemeScoringEngine.ts
d10b6e310f8ac6fdbaef4ce9d35cf57b867db68f31a0e211b279ae947774997e  src/services/StorageService.ts
7aa12df25753e2c2f03c7dc4db5451d25992ae528fbbd2c160ac2e84df7777ee  index.tsx
458256bbbcf6a116b53bc54387bc82fbe37b1502ee6cfce4371103d191904517  test_af1_div001.ts
76dcb500c17d34a185afeb49c61266057b7d6f92e56eeef4c2dea06e58c66d64  src/logic/EditheMatrixBridge.ts
35aa6647ba362a022eaca1dfeb45d35c89d6a3ed40425f6161be602866bd3214  docs/REGISTRO_AF1_DIV_001.md
```

---

## 6. Comandos e Suítes de Teste Determinístico

* `npx tsx test_af1_div001.ts` $\rightarrow$ 8/8 baterias aprovadas (0 chamadas reais à IA).
* `npx tsx test_r39_backup.ts` $\rightarrow$ Aprovado (Isolamento profundo de backups comprovado).
* `npm run lint` (`tsc --noEmit`) $\rightarrow$ 0 erros.
* `npm run build` (`vite build`) $\rightarrow$ Sucesso na compilação.
