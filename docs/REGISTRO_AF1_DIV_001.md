# REGISTRO TÉCNICO DE CORREÇÃO — AF1-DIV-001

**Referência:** `AF1-DIV-001` — Unificação da validação de Curso (`#course-field`)  
**Emissor da Ordem:** Analisador de Código do Letra Alfa  
**Escopo:** Fase 1 — Criação do Sumário  
**Situação no Gerenciamento de Erros:** `aguardando_validacao` (`aprovado_mocks` nos testes automatizados; **aceite do usuário `pendente`**)

---

## 1. DIAGNÓSTICO PRESERVADO E REGRA DE PRODUTO APROVADA

### 1.1 Inconsistência Anterior (`AF1-DIV-001`)
Antes desta correção, diferentes pontos da Fase 1 avaliavam o campo `#course-field` com condições independentes e mutuamente incompatíveis:
1. `#btn-ideas-deep` (`index.tsx`): exigia `course.trim().length >= 2`.
2. Atalho `Enter` em `editing_identity` / `startEditheJourney` (`index.tsx`): exigia apenas `Boolean(course.trim())` (admitindo `"A"`).
3. `App.update` / habilitação de `#btn-gen-sumario` (`index.tsx`): exigia `course.length > 2` **sem** `trim()` (rejeitando siglas válidas como `"TI"` e `"IA"`, e aceitando `"A  "` com espaços à direita).
4. `EditheAgent.generateTenThemesFromBase` (`src/services/EditheAgent.ts`): possuía fallback silencioso `'Graduação'` quando invocado internamente com `course` vazio/insuficiente.
5. `executeSummaryStructurePipeline` (`src/logic/EditheMatrixBridge.ts`): não revalidava o comprimento mínimo de Curso na rota `CAMINHO_DIRETO` caso acionado diretamente fora do botão da interface.

### 1.2 Regra Única Implementada
- **Critério canônico único (`isCourseLengthValid`):** texto com **pelo menos dois caracteres após retirar espaços das extremidades usando `trim()`** (`String(course ?? '').trim().length >= 2`).
- **Orientação ao aluno (`COURSE_MIN_LENGTH_MESSAGE`):** `"Informe o curso ou a disciplina com pelo menos dois caracteres."` exibida junto ao campo (`#identity-inline-alert`), preservando integralmente o que foi digitado, a Camada 1 (`textoOriginal`) dos registros da Edithe e todos os dados já confirmados.

---

## 2. MATRIZ DE RASTREABILIDADE DA IMPLEMENTAÇÃO

| Requisito | Alteração realizada | Arquivo / Função | Teste executado | Resultado | Pendência |
|---|---|---|---|---|---|
| Função única compartilhada (`trim().length >= 2`) e tabela-verdade exata | Criação e exportação de `MIN_COURSE_TRIMMED_LENGTH = 2`, `COURSE_MIN_LENGTH_MESSAGE` e `isCourseLengthValid(course)` | `src/logic/EditheMatrixBridge.ts` → `isCourseLengthValid` | `test_af1_div001.ts` (`ITEM-1`) | Aprovado (mocks / determinístico) | Homologação pelo usuário |
| Botão inicial da Edithe | Substituição da condição local por `isCourseLengthValid(this.state.course)` + `showCourseValidationAlert(true)` preservando valor digitado | `index.tsx` → `App.setup` (`btnIdeasDeep.onclick`), `App.showCourseValidationAlert` | `test_af1_div001.ts` (`ITEM-2`, `ITEM-3`) | Aprovado (0 chamadas IA com entrada inválida) | Homologação na UI real |
| Atalho `Enter` durante edição da identidade e entrada inicial do turno | Aplicação de `isCourseLengthValid` no `keydown` (`Enter` em `editing_identity`), em `startEditheJourney` e guarda defensiva em `processStudentTurn` (`isInitialCourseEntry`) | `index.tsx` → `course.keydown`, `App.startEditheJourney`; `src/services/EditheAgent.ts` → `EditheAgent.processStudentTurn` | `test_af1_div001.ts` (`ITEM-2`, `ITEM-3`) | Aprovado (0 chamadas IA; valor digitado preservado) | Homologação na UI real |
| `createInitialState` e preservação da Camada 1 (`textoOriginal`) | Uso de `isCourseLengthValid(rawCourse)` mantendo `textoOriginal: rawCourse` na Camada 1 e `proposta: cleanCourse` / `startedForCourse: cleanCourse` | `src/services/EditheAgent.ts` → `EditheAgent.createInitialState`, `EditheAgent.processStudentTurn` (`TRAVA DETERMINÍSTICA 2`) | `test_af1_div001.ts` (`ITEM-2`, `ITEM-5`) | Aprovado (`" TI "` preserva espaços originais na Camada 1) | Homologação com IA real |
| Reinício da sessão Edithe | Unificação da guarda de registro de fonte e disparo inicial via `hasValidCourse = isCourseLengthValid(rawCourse)` | `index.tsx` → `App.resetEditheSession` | `test_af1_div001.ts` (`ITEM-2`, `ITEM-3`) | Aprovado (0 chamadas IA com Curso inválido) | Homologação na UI real |
| Geração das opções temáticas (UI e chamadas internas) | Bloqueio por `isCourseLengthValid` em `canGenerate10`, `handleGenerate10ThemesFromEdithe` e remoção do fallback `'Graduação'` em `generateTenThemesFromBase` | `src/ui/EditheJourneyUI.ts` → `renderRightHub`; `index.tsx` → `App.handleGenerate10ThemesFromEdithe`; `src/services/EditheAgent.ts` → `EditheAgent.generateTenThemesFromBase` | `test_af1_div001.ts` (`ITEM-2`, `ITEM-3`) + `test_div002.ts --only=det` + `test_modulo1_identidade_e2e.ts` | Aprovado (0 buscas RAG / 0 chamadas IA com Curso inválido) | Homologação com IA real |
| `App.update` / botão Processar Estrutura (`#btn-gen-sumario`) | Substituição de `this.state.course.length > 2` por `isCourseLengthValid(this.state.course)` mantendo semáforo verde e política restrita de `TESTE` | `index.tsx` → `App.update`, `btnMain.onclick` | `test_af1_div001.ts` (`ITEM-2`, `ITEM-5`, `ITEM-6`) | Aprovado (`"TI"`/`"IA"`/`" TI "` habilitam; `"A  "` bloqueia) | Homologação na UI real |
| Ponte metodológica e pipeline de geração (incluindo `CAMINHO_DIRETO`) | Aplicação de `isCourseLengthValid` em `evaluateEditheLink`, `reconcileRestoredEditheState`, `restoreConfirmedCourseInline`, `canAdvanceWithValidatedSummary` e revalidação explícita (`INVALID_COURSE`) em `executeSummaryStructurePipeline` e `checkExecutionGuard` | `src/logic/EditheMatrixBridge.ts` → `evaluateEditheLink`, `canAdvanceWithValidatedSummary`, `executeSummaryStructurePipeline` | `test_af1_div001.ts` (`ITEM-4`, `ITEM-5`, `ITEM-6`, `ITEM-7`) + `test_div001.ts` (`12/12`) | Aprovado (bloqueia `CAMINHO_DIRETO` inválido antes de Search/Genesis/Fiscal) | Homologação pelo usuário |
| Preservação de histórico, base, opções, confirmações e proteções existentes | Manutenção integral de `messages`, `records`, `consolidatedBase`, `generatedThemes10`, `confirmedOptionFrom10`, `confirmedCourse`, `CURSO_DIVERGENTE`, regras de tema (`34..84` + `:`) e auditoria fiscal | `src/logic/EditheMatrixBridge.ts`, `index.tsx`, `src/services/EditheAgent.ts` | `test_af1_div001.ts` (`ITEM-6`, `ITEM-7`) + `test_div001.ts` + `test_div002.ts --only=det` | Aprovado (restauração inline de curso confirmado intacta) | Aceite formal do usuário |

---

## 3. DISTINÇÃO ENTRE IMPLEMENTAÇÃO, TESTES COM MOCKS E PENDÊNCIAS

1. **Implementação e blindagem determinística concluídas:**
   - A regra única `isCourseLengthValid` foi centralizada em `src/logic/EditheMatrixBridge.ts` e conectada aos 7 pontos determinados pela Ordem `AF1-DIV-001`.
   - Na **Verificação Dirigida (`AF1-DIV-001`)**, a inspeção de `src/services/EditheAgent.ts` identificou e corrigiu preventivamente dentro do escopo três brechas na transição Turno 1 → Turno 2 para siglas como `"TI"`:
     - **Turno 1 (`isInitialCourseEntry`):** impede que uma proposta de expansão da IA (ex.: `"Tecnologia da Informação"` para `"TI"`) nasça como `"Confirmado pelo aluno"` ou sobrescreva `#course-field` antes da decisão do estudante, retendo no Passo A com opções claras.
     - **Botões rápidos contextuais (`isButtonOrShortConfirmation` + `classifyPendingVerificationChoice`):** reconhece escolhas dinâmicas como `"Manter ‘TI’"` e `"Usar ‘Tecnologia da Informação’"` sem sobrescrever a Camada 1 (`textoOriginal: "TI"`).
     - ** Escolha `"Manter ‘TI’"` (Percurso A) vs `"Tecnologia da Informação"` (Percurso B):** trava deterministicamente `confirmadoAluno = "TI"` (2 caracteres) no Percurso A — mesmo se a IA omitir `confirmadoAluno` ou tentar repetir `"Tecnologia da Informação"` em turnos subsequentes ou no fast-path do Passo I — e atualiza campo/sessão/base para `"Tecnologia da Informação"` somente após confirmação no Percurso B, preservando `"TI"` na Camada 1.
2. **Testes automatizados executados (ambiente Node / mocks determinísticos — `0` chamadas reais à API Gemini):**
   - `npx --no-install tsx test_af1_div001.ts` → **Aprovado** (`8/8` baterias determinísticas: `ITEM-1` a `ITEM-9`, incluindo bloqueio de `"T"` e `" T "`, **Percurso A completo** `"TI"` → `"Manter ‘TI’"` → `Processar Estrutura` e **Percurso B completo** `"TI"` → `"Tecnologia da Informação"` → `Processar Estrutura`).
   - `npx --no-install tsx test_div001.ts` → **Aprovado** (`12/12` cenários).
   - `DIV002_EVIDENCE_PATH=/tmp/div002_det_af1.json npx --no-install tsx test_div002.ts --only=det` → **Aprovado** (`DET-01..DET-14`, sem sujar artefatos preservados em `artifacts/`).
   - `npx --no-install tsx test_modulo1_identidade_e2e.ts` → **Aprovado** (`5/5`).
   - `npx --no-install tsx test_error_management.ts` → **Aprovado** (`9/9`, verificando `AF1-DIV-001` em `aguardando_validacao` com `aceiteUsuario.status = 'pendente'`).
   - `npx --no-install tsx test_rag_fases1e2.ts` → **Aprovado**.
   - `tsc --noEmit` (`lint_applet`) e `vite build` (`compile_applet`) → **Aprovados sem erros**.
3. **Pendências explícitas (NÃO encerrado):**
   - O container de execução **não dispõe de binário de navegador** (`chromium` / `google-chrome` / `playwright` ausentes) e esta verificação realizou **`0` chamadas reais à API Gemini**. As simulações determinísticas sobre `App` e DOM simulado não são apresentadas como teste visual em navegador real.
   - O registro `AF1-DIV-001` permanece com situação **`aguardando_validacao`** e **`aceiteUsuario.status = 'pendente'`** até manifestação expressa do emissor/usuário.

---

## 4. CONTROLE DE VERSÃO POR DATA E HASH SHA-256 (AMBIENTE SEM `.git`)

O diretório `/app/applet` não possui repositório Git inicializado (`fatal: not a git repository`). Registram-se os carimbos UTC e hashes `SHA-256` anteriores (`2026-11-02T14:08:03Z`), da unificação inicial (`2026-11-02T14:18:50Z`), da verificação dirigida (`2026-11-02T17:51:47Z`) e da adequação `M1.01-D02` (`2026-11-03T04:00:34Z`):

| Arquivo | Estado Anterior (`2026-11-02T14:08:03Z`) | Unificação Inicial (`2026-11-02T14:18:50Z`) | Verificação Dirigida (`2026-11-02T17:51:47Z`) | Adequação `M1.01-D02` (`2026-11-03T04:00:34Z`) |
|---|---|---|---|---|
| `src/logic/EditheMatrixBridge.ts` | `d1137c7d9d45597b62d7ef784d332f24249ffc4e71b5d019d5c581ebd8722427` | `6f5bc5b31530674c2a65360adbcfa0d4376e1702e46a3de255561d3d345a24eb` | `6f5bc5b31530674c2a65360adbcfa0d4376e1702e46a3de255561d3d345a24eb` | `76dcb500c17d34a185afeb49c61266057b7d6f92e56eeef4c2dea06e58c66d64` |
| `src/services/EditheAgent.ts` | `989a0a3b11ede7c906a96e7ecbb694ffd70c4823b7f6e24a1aa4b15100ed4416` | `dec996d08e7d646883ef441b8c9ab3fa0770a1c8e809204abf12cb47856bd155` | `14716641635ac3dab81cbeb5f14895e31c66969c868f1b951f8ec62af20eda5d` | `f8e08c6dd7a6f2162bceb6711dc9875ce2bd800dea7756d985e9b7e880996949` |
| `src/ui/EditheJourneyUI.ts` | `96a09a6a365c8d524ac4223f047f04573f7a2034cd9887fd72a3b35bd41da2a3` | `575168f456bd230156feb11d1286ee4854eecebe9e81371eb819419add0dacde` | `575168f456bd230156feb11d1286ee4854eecebe9e81371eb819419add0dacde` | `575168f456bd230156feb11d1286ee4854eecebe9e81371eb819419add0dacde` |
| `index.tsx` | `859c45ea96a70a7c784b2507b5089d0cc8054d083b72b5be6bd12ffc99e2c44d` | `9587f0d9f9d74a22abe3b1d87cf15aae0e4cd00e242b6fa31e76ecb1154e1c5f` | `9587f0d9f9d74a22abe3b1d87cf15aae0e4cd00e242b6fa31e76ecb1154e1c5f` | `b34944fdd538593d0272a4d5de97a97c07b0f8b8611531a2c142d6aeb146d2ca` |
| `src/services/ErrorManagementService.ts` | `9f9f9da478d1631a6035ab8f19cc626cf9526ecbddd75590549b43d976e2fb64` | `49347114a482b9f563fe718a1d401691113dda2b52a17919bca5f93f26ba6614` | `65419125bf9c8d94e0760eb2ff5f48d1a6c04cd9590efb3940d1a1b688098bb5` | `aca68c440b42ec4bb99b0924a9b4884484fcd6bb0f013f642cf2c45ba6b8f17e` |
| `test_error_management.ts` | `e57d9eb032001f67f60b120f446f94d4ba911c6d7a59bfb98c40af3fb1664f1e` | `9bcd9c38cd21166f66ec4eacb8839e1c6c79e33f655423d2560fba35c205de9f` | `9bcd9c38cd21166f66ec4eacb8839e1c6c79e33f655423d2560fba35c205de9f` | `9bcd9c38cd21166f66ec4eacb8839e1c6c79e33f655423d2560fba35c205de9f` |
| `test_af1_div001.ts` | *(inexistente — criado nesta entrega)* | `d678dafb32c61efa13757faabdfcd9257c154554472ea4df5cd97b14fd4e1b74` | `b7b02312186a43b07281c458d7608b7201b42bb46fb6741c1f61e2da6c90c882` | `71f483c870738870c79e134aacbebbf260778ae9b6375169b63f95f12ac35027` |

---

## 5. ADEQUAÇÃO FUNCIONAL COMPLEMENTAR — ACHADO `M1.01-D02` (INTERPRETAÇÃO DA DISCIPLINA E CONFIRMAÇÃO DE SIGLAS)

### 5.1 Histórico Anterior Preservado e Motivo da Adequação
Conforme orientação funcional de Antonio (`AF1-DIV-001 / achado M1.01-D02`), os Percursos A e B descritos na Seção 3.1 (que apresentavam a escolha mutuamente exclusiva `"Manter ‘TI’"` vs `"Usar ‘Tecnologia da Informação’"` e sobrescreviam `#course-field` ao confirmar a expansão) continham duas distorções funcionais:
1. **Falsa dicotomia entre sigla no campo e compreensão do significado:** a sigla (`"TI"`) pode permanecer exibida no campo Disciplina (`#course-field`) sem exigir expansão visual para avançar, enquanto a Edithe e todos os consumidores do contexto acadêmico operam sobre o **significado acadêmico confirmado** (`"Tecnologia da Informação"`), vinculado de modo verificável à entrada original.
2. **Classificador de confirmação pendente (`classifyPendingVerificationChoice`) permissivo a prefixos verbais:** expressões iniciadas por verbos (`"Usar TI"`, `"Confirmar TI"`, `"Usar TI, não Tecnologia da Informação"`) não podem ser presumidas como aceitação da proposta apenas pelo verbo inicial.

### 5.2 Rastreabilidade das Alterações (`M1.01-D02`)

| Problema | Alteração | Arquivo / Função | Teste | Resultado | Pendência |
|---|---|---|---|---|---|
| Falsa escolha entre manter a sigla (`"Manter 'TI'"`) e confirmar o significado (`"Tecnologia da Informação"`) | Remoção da falsa dicotomia nos prompts e na guarda determinística de Turno 1; pergunta direta pelo significado (`"Você está se referindo à área de Tecnologia da Informação?"`) com opções `["Sim, Tecnologia da Informação", "Não, é outra área ou disciplina"]` e retenção obrigatória se a IA tentar auto-confirmar sigla curta sem significado confirmado | `src/services/EditheAgent.ts` → `EDITHE_SYSTEM_INSTRUCTION`, `processStudentTurn` (Turno 1 e Passo I fast-path) | `test_af1_div001.ts` (`ITEM-8`, `ITEM-9`) | Aprovado (mocks / determinístico) | Validação em navegador e API Gemini real + homologação do usuário |
| Classificador confirmava proposta pelo verbo inicial em respostas ambíguas ou com negação/contraste | Refatoração de `classifyPendingVerificationChoice` com: (1) precedência absoluta de negação/contraste (`"Usar TI, não Tecnologia da Informação"` → `REJECT_PROPOSAL`); (2) inspeção obrigatória do alvo pós-verbo (`"Usar TI"` / `"Confirmar TI"` → `AMBIGUOUS_ACRONYM`); (3) guarda determinística `forcedPendingCourseClarification` mantendo `currentStep='A'`, `confirmadoAluno=''` e solicitando esclarecimento (zero confirmação silenciosa) | `src/services/EditheAgent.ts` → `classifyPendingVerificationChoice`, `processStudentTurn` | `test_af1_div001.ts` (`ITEM-8`) | Aprovado (mocks / determinístico) | Homologação pelo usuário |
| Sobrescrita visual forçada de `#course-field` e disparo de `CURSO_DIVERGENTE` quando a sigla permanece no campo | Inclusão de `confirmedCourseInput` em `EditheLinkState` e helpers `isCourseAcronymLink`, `isCourseSynchronizedWithConfirmation` e `resolveEffectiveAcademicCourse`; `handleEditheMessage` preserva `"TI"` / `" TI "` em `#course-field` sem disparar `CURSO_DIVERGENTE` nem reenvio espúrio em `startEditheJourney`, mantendo `textoOriginal` literal (com espaços) na Camada 1 | `src/logic/EditheMatrixBridge.ts` → `isCourseAcronymLink`, `isCourseSynchronizedWithConfirmation`, `resolveEffectiveAcademicCourse`, `evaluateEditheLink`, `restoreConfirmedCourseInline`; `index.tsx` → `startEditheJourney`, `handleEditheMessage` | `test_af1_div001.ts` (`ITEM-9`) + `test_div001.ts` (`12/12`) | Aprovado (mocks / determinístico) | Homologação na UI real |
| Consumidores do contexto acadêmico recebiam o valor bruto do campo (`"TI"`) ou descartavam lotes válidos ao recarregar com sigla no campo | Encaminhamento de `resolveEffectiveAcademicCourse(state)` (`"Tecnologia da Informação"`) para busca/pontuação RAG (`searchTemaE`, `scoreAndVaultOptions`), geração e auditoria das 10 opções (`generateTenThemesFromBase`, `purgeLegacyUnverifiedThemes10`), handoff do Módulo 1 (`saveModule1Handoff`) e pipeline (`SearchAgent.mockCollectCitations`, `FiscalAgent.auditMatriz`), sem exigir que todo título contenha literalmente `"Tecnologia da Informação"` | `index.tsx` → `handleGenerate10ThemesFromEdithe`, `confirmOptionFromEdithe10`; `src/logic/EditheMatrixBridge.ts` → `executeSummaryStructurePipeline`; `src/services/EditheAgent.ts` → `purgeLegacyUnverifiedThemes10`, `requestResearchOptionsBatch`, `auditThemesSemantics` | `test_af1_div001.ts` (`ITEM-9`) + `test_div002.ts --only=det` + `test_modulo1_identidade_e2e.ts` + `test_rag_fases1e2.ts` | Aprovado (mocks / determinístico) | Validação com API Gemini real e homologação do usuário |

---

## 6. ADEQUAÇÃO DE GOVERNANÇA COMPLEMENTAR — ACHADO `M1-CONF-INC-001` (FALSO POSITIVO DE CONFIRMAÇÃO SOB INCERTEZA EXPLÍCITA)

### 6.1 Diagnóstico e Identificação do Achado
- **Identificador Canônico:** `M1-CONF-INC-001` (confirmado sem colisões prévias).
- **Problema Identificado pelo ChatGPT / Auditoria:** Em `src/services/EditheAgent.ts`, a condição de confirmação por correspondência textual (`/^sim\b/` combinada à presença da expressão proposta) tratava como `ACCEPT_PROPOSAL` respostas em que o aluno expressava hesitação, incerteza ou dúvida (ex.: *"Sim, talvez seja Tecnologia da Informação"*, *"Sim, tenho dúvida se é Tecnologia da Informação"*, *"Confirmar Tecnologia da Informação, talvez"*, *"Sim, Tecnologia da Informação, mas ainda preciso confirmar"*).
- **Consequência do Defeito:** A pendência de confirmação de curso era encerrada prematuramente, gravando indevidamente o significado na Camada 3 (`confirmadoAluno`) e avançando ao Passo B sem certeza real do estudante.

### 6.2 Critérios de Aceitação Cumpridos
1. **Avaliação Antecipada de Incerteza:** A detecção de marcadores de dúvida/hesitação (`UNCERTAIN_MEANING`) é realizada **antes de qualquer ramo de aceitação** (inclusive verbos como *"usar"*, *"confirmar"*, *"aceitar"* ou prefixo *"sim"*).
2. **Retenção no Passo A:** Respostas com incerteza mantêm `currentStep='A'`, pendência ativa (`awaitingConfirmation=true`), `confirmadoAluno=''` (vazio) e situação `'Proposto pela EDITHE'`, bloqueando avanço mesmo que a IA simule uma confirmação em turnos subsequentes.
3. **Preservação de Afirmações Inequívocas:** Expressões que negam a dúvida (ex.: *"Não tenho dúvida: é Tecnologia da Informação"*, *"Sem dúvida, Tecnologia da Informação"*) são reconhecidas e confirmam o significado (`ACCEPT_PROPOSAL`).
4. **Preservação da Camada 1 e Sigla no Campo:** `textoOriginal` permanece inalterado (inclusive espaços como `" TI "`) e `#course-field` mantém a sigla exibida.

### 6.3 Matriz de Rastreabilidade (`M1-CONF-INC-001`)

| Entrada | Classificação Anterior | Nova Classificação | Estado Pós-Turno | Diagnóstico |
|---|---|---|---|---|
| `"Sim, talvez seja Tecnologia da Informação"` | `ACCEPT_PROPOSAL` (falha) | `UNCERTAIN_MEANING` | Passo A, `confirmadoAluno=""`, pendência aberta | Retido para esclarecimento |
| `"Sim, tenho dúvida se é Tecnologia da Informação"` | `ACCEPT_PROPOSAL` (falha) | `UNCERTAIN_MEANING` | Passo A, `confirmadoAluno=""`, pendência aberta | Retido para esclarecimento |
| `"Confirmar Tecnologia da Informação, talvez"` | `ACCEPT_PROPOSAL` (falha) | `UNCERTAIN_MEANING` | Passo A, `confirmadoAluno=""`, pendência aberta | Retido para esclarecimento |
| `"Sim, Tecnologia da Informação, mas ainda preciso confirmar"` | `ACCEPT_PROPOSAL` (falha) | `UNCERTAIN_MEANING` | Passo A, `confirmadoAluno=""`, pendência aberta | Retido para esclarecimento |
| `"Sim, Tecnologia da Informação"` | `ACCEPT_PROPOSAL` | `ACCEPT_PROPOSAL` | Passo B, `confirmadoAluno="Tecnologia da Informação"` | Confirmação inequívoca preservada |
| `"Não tenho dúvida: é Tecnologia da Informação"` | `REJECT_PROPOSAL` / falha | `ACCEPT_PROPOSAL` | Passo B, `confirmadoAluno="Tecnologia da Informação"` | Confirmação assertiva reconhecida |
| `"Usar TI"` | `AMBIGUOUS_ACRONYM` | `AMBIGUOUS_ACRONYM` | Passo A, `confirmadoAluno=""`, pendência aberta | Ambiguidade mantida |
| `"Usar TI, não Tecnologia da Informação"` | `REJECT_PROPOSAL` | `REJECT_PROPOSAL` | Passo A, `confirmadoAluno=""`, recusa registrada | Rejeição mantida |

### 6.4 Estado no Gerenciamento de Erros
O caso permanece em conformidade estrita com o protocolo de governança:
- **`situacao: 'aguardando_validacao'`**
- **`validacao.testesTecnicos.status: 'aprovado_mocks'`**
- **`validacao.aceiteUsuario.status: 'pendente'`**

