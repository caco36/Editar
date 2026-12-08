# ESPECIFICAÇÃO TÉCNICA E ARQUITETURAL EXAUSTIVA — `F1M1E1e1`

- **Código Taxonômico Oficial:** `F1M1E1e1`
- **Decomposição Hierárquica:**
  - **`F1` (Fase 1):** Onboarding & Engenharia de Estrutura (`#view-home` — *Landing Page Flow*)
  - **`M1` (Módulo 1):** Módulo de Identidade (`.ws-card-ui.card-gold` — 1º Card da Coluna Lateral Esquerda)
  - **`E1` (Etapa 1):** Domínio Epistemológico (Curso / Graduação — A Semente Primitiva)
  - **`e1` (elemento 1):** Campo de Entrada Reativo `#course-field` (`<input type="text" id="course-field">`) + Rótulo `<label class="field-label">`
- **Sistema:** Editor Alfa V10 / Genesis Pro (`MPL v1.2 | RAG ENABLED`)
- **Modelo IA Vinculado (Transversal):** `gemini-3-flash-preview` via rota server-side `POST /api/gemini/generate`

---

## 1. VISÃO GERAL E MICRO-ETAPAS INTERNAS DE `F1M1E1e1`

O elemento **`F1M1E1e1`** (`#course-field`) é o **ponto zero ontológico** de todo o ecossistema Editor Alfa. Embora visualmente se apresente como uma caixa de texto simples no topo esquerdo da tela inicial (`#view-home`), arquiteturalmente ele opera como a **semente epistemológica global (`state.course`)** que calibra o vocabulário científico, o recorte metodológico, a auditoria fiscal, a mineração de citações RAG e o texto protocolar da Folha de Rosto ABNT.

Sem um valor válido em `F1M1E1e1` (salvo no modo explícito de bypass `theme === "TESTE"`), o motor principal da Fase 1, o motor de Análise Profunda de Temas e o gerador de auto-escrita da Fase 2 permanecem travados.

### 1.1 Decomposição das 6 Micro-Etapas Internas do Elemento

1. **Micro-Etapa 1 — Renderização Estática e Cacheamento DOM (`Boot`):**
   - O HTML monta o `<label class="field-label">CURSO / GRADUAÇÃO</label>` e o `<input type="text" id="course-field" class="ws-input" placeholder="Ex: Engenharia de Software">` (`/index.html`, linhas `427–428`).
   - No construtor de `App` (`/index.tsx`, linhas `44–52`), `this.cacheEls()` captura a referência física em `this.els.course` (`/index.tsx`, linha `57`).
2. **Micro-Etapa 2 — Hidratação Inicial e Restauração de Estado (`Load / Backup`):**
   - `StorageService.load(this)` (`/src/services/StorageService.ts`, linhas `7–33`) lê a chave `genesis_master_final_v11` do `localStorage` e hidrata `app.state.course`.
   - Caso o usuário restaure um projeto salvo na Central de Backup, `loadFromLibrary(project)` (`/index.tsx`, linha `1121`) injeta `(this.els.course as HTMLInputElement).value = this.state.course`.
   - *(Nota Crítica de Engenharia identificada no código real)*: No carregamento padrão (`StorageService.load`), `app.state.course` é restaurado na memória, porém `this.els.course.value` **não** recebe atribuição explícita em `StorageService.load()` — diferentemente de `loadFromLibrary()` na linha `1121`.
3. **Micro-Etapa 3 — Captura Reativa por Tecla (`Evento oninput`):**
   - A cada caractere digitado, apagado ou colado pelo usuário, o listener `this.els.course.oninput` (`/index.tsx`, linhas `216–221`) transfere instantaneamente `this.els.course.value` para `this.state.course`.
4. **Micro-Etapa 4 — Invalidação de Segurança GIC-010 (`State Reset`):**
   - Qualquer mutação em `F1M1E1e1` executa imediatamente duas travas de revogação (`/index.tsx`, linhas `218–219`):
     - `this.state.sumarioReady = false;`
     - `this.state.structureValidated = false;`
   - Isso impede que o aluno gere e aprove um sumário para *"Direito"*, troque o curso para *"Medicina"* e avance para o Editor reaproveitando uma estrutura juridicamente auditada para outro curso.
5. **Micro-Etapa 5 — Reavaliação do Gatekeeper e Persistência Síncrona (`update` + `save`):**
   - Invoca `this.update()` (`/index.tsx`, linha `220` → linhas `873–940`), que recalcula a expressão booleana `can` (`/index.tsx`, linha `910`) para habilitar/desabilitar o botão executor `#btn-gen-sumario` e persiste o snapshot completo no `localStorage` via `this.save()` (`/index.tsx`, linha `939` → `/src/services/StorageService.ts`, linha `5`).
6. **Micro-Etapa 6 — Propagação Transversal Downstream (Fase 1 e Fase 2):**
   - O valor consolidado em `this.state.course` alimenta 6 consumidores diretos ao longo do ciclo de vida do TCC:
     1. **Análise Profunda de Temas:** `GenesisAI.suggestDeepThemes(this.state.course.trim())` (`/index.tsx`, linha `355`; `/src/services/GenesisAI.ts`, linhas `93–137`).
     2. **Coleta Inicial de Citações:** `SearchAgent.mockCollectCitations(this.state.theme, this.state.course)` (`/index.tsx`, linha `267`; `/src/services/SearchAgent.ts`, linhas `48–63`).
     3. **Fundação da Matriz Metodológica:** `GenesisAI.generateMatriz(this.state.course, this.state.theme, mockCitations)` (`/index.tsx`, linha `271`; `/src/services/GenesisAI.ts`, linhas `10–39`).
     4. **Auditoria da Matriz e Sumário:** `FiscalAgent.auditMatriz(...)` e `FiscalAgent.auditSummary(...)` (`/index.tsx`, linha `275`; `/src/services/FiscalAgent.ts`, linhas `65–129`).
     5. **Orquestração e Auto-Escrita na Fase 2 (Editor):** `Orchestrator.generateSection(currentSection, this.state.course)` → `SearchAgent.findTheVerbe(topicId, course)` (`/index.tsx`, linha `720`; `/src/services/Orchestrator.ts`, linhas `23–43`).
     6. **Renderização ABNT da Folha de Rosto (Preview A4):** Interpolação direta na nota de natureza acadêmica (`/index.tsx`, linha `770`).

---

## 2. DUAL VIEW: PERSPECTIVA DO USUÁRIO VS. PERSPECTIVA DA MÁQUINA

| Momento / Ação | Perspectiva do Usuário (O que vê e faz) | Perspectiva da Máquina (O que o código executa em tempo real) |
| :--- | :--- | :--- |
| **1. Abertura da Tela Inicial (`#view-home`)** | Vê no topo esquerdo o card **"MÓDULO DE IDENTIDADE"** com borda lateral dourada (`card-gold`), ícone universitário (`fa-university`), título **CURSO / GRADUAÇÃO** e uma caixa branca com borda cinza exibindo o texto guia `"Ex: Engenharia de Software"`. | `index.html:422-428` aplica `.ws-input` (`height: 52px`, `border: 2px solid #cbd5e1`, `background: #ffffff !important`, `color: #000000 !important`). `App.cacheEls()` (`index.tsx:57`) vincula `#course-field` a `this.els.course`. `this.state.course` inicia como `""` (`index.tsx:23`). |
| **2. Digitação de 1 ou 2 letras (ex.: `"Di"`)** | Digita as primeiras letras. Percebe que, mesmo se o tema abaixo já estiver verde, o botão principal **"PROCESSAR ESTRUTURA"** continua cinza e bloqueado (`cursor: not-allowed`). | `this.els.course.oninput` (`index.tsx:216`) grava `"Di"` em `this.state.course`, reseta `sumarioReady = false` e `structureValidated = false`, e chama `update()`. Na linha `910`, `this.state.course.length > 2` avalia `2 > 2` (`false`), mantendo `btnMain.disabled = true`. Grava no `localStorage`. |
| **3. Clique em "ANALISAR E SUGERIR TEMAS" com curso vazio ou `< 3` letras** | Clica no botão âmbar de ideação sem preencher o curso (ou apenas com espaços/`2` letras) e recebe um alerta imediato: `"Erro: Identifique o curso antes!"`. | `btnIdeasDeep.onclick` (`index.tsx:344-348`) avalia `!this.state.course \|\| this.state.course.trim().length < 3`. Como retorna `true`, dispara `alert(...)` e executa `return` antes de qualquer requisição HTTP para `/api/gemini/generate`. |
| **4. Digitação de Curso Válido (ex.: `"Direito"` — `>= 3` caracteres)** | Termina de digitar `"Direito"`. Agora pode clicar em **"ANALISAR E SUGERIR TEMAS"** (que abre os 3 cards metodológicos da área jurídica) e, assim que o tema estiver validado no semáforo verde, o botão principal salta para verde ativo (**"PROCESSAR ESTRUTURA"**). | `this.state.course` passa a `"Direito"` (`length = 7 > 2`). Se `status === 'green'` no semáforo de tema, `can` torna-se `true` (`index.tsx:910`), removendo `disabled` de `btnMain`, adicionando classe `.active` e limpando estilos inline de erro (`index.tsx:914-924`). |
| **5. Alteração do Curso APÓS já ter gerado um Sumário** | Tinha um sumário pronto na folha A4 e o botão azul **"CONFIRMAR E CONTINUAR"**. Ao apagar uma letra ou trocar `"Direito"` por `"Psicologia"`, o botão azul regride imediatamente para **"PROCESSAR ESTRUTURA"**, exigindo novo processamento. | `oninput` (`index.tsx:218-219`) força `sumarioReady = false` e `structureValidated = false`. Em `update()` (`index.tsx:928-936`), o bloco `if (this.state.sumarioReady && this.state.structureValidated)` falha e reverte o rótulo do botão para `<i class="fas fa-rocket"></i> PROCESSAR ESTRUTURA`. |
| **6. Visualização da Folha de Rosto no Editor (Fase 2)** | Ao avançar para o Editor e clicar em **Folha de Rosto**, lê no recuo de 8cm da folha A4: *"Trabalho de Conclusão de Curso apresentado ao Direito como requisito parcial para obtenção do título de Bacharel."* | `syncEditorPreview()` (`index.tsx:770`) interpola `${this.state.course \|\| 'Curso'}` diretamente no template HTML da miniatura A4 `#ed-preview-a4`. |

---

## 3. MATRIZ COMPLETA DE PERSONAGENS (ARQUITETURA 5W1H)

| Personagem / Artefato | QUEM É (Natureza Técnica) | O QUÊ FAZ (Responsabilidade) | QUANDO ATUA (Gatilho Temporal) | COMO EXECUTA (Arquivo, Linhas e Mecanismo) | POR QUÊ EXISTE (Razão Arquitetural) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`#course-field` (`F1M1E1e1`)** | Elemento nativo HTML `HTMLInputElement` (`type="text"`). | Captura a entrada textual livre do curso/graduação do aluno. | Na montagem do DOM e a cada interação de teclado/área de transferência do usuário. | `/index.html` (`L427-428`) estilizado por `/styles.css` (`L104-112`, classe `.ws-input`). | Fornecer interface tangível de baixa fricção para coleta da semente epistemológica. |
| **`App.state.course` & `App.setup()`** | Propriedade reativa no controlador central `App` (Singleton de Frontend). | Sincroniza valor do input, revoga flags de validação de sumário e aciona recálculo geral da UI. | No evento `oninput` de `this.els.course`, em `load()` e em `loadFromLibrary()`. | `/index.tsx` (`L23`, `L57`, `L216-221`, `L910`, `L1121`). | Manter fonte única de verdade (*Single Source of Truth*) em memória para todos os módulos. |
| **`StorageService`** | Serviço utilitário de persistência local (`localStorage`). | Serializa e restaura `state.course` tanto no auto-save contínuo quanto nos snapshots nomeados (Workfiles). | Ao final de cada execução de `App.update()` e nos cliques da Central de Backup. | `/src/services/StorageService.ts` (`L1-2`, `L5`, `L7-33`, `L41-49`). Chaves `genesis_master_final_v11` e `genesis_library_v1`. | Garantir tolerância a falhas (F5 / queda de navegador) e versionamento de projetos do aluno. |
| **`GenesisAI`** | Agente Gerador Estrutural e Metodológico de IA. | Injeta `course` nos prompts de Análise Profunda (`suggestDeepThemes`), Matriz (`generateMatriz`) e Sumário RAG (`generate`). | Ao clicar em `#btn-ideas-deep` ou durante o passo 2 do pipeline de `#btn-gen-sumario`. | `/src/services/GenesisAI.ts` (`L10-39`, `L81-91`, `L93-137`) consumindo `GeminiBrowserClient`. | Ancorar a geração generativa às fronteiras epistemológicas da graduação informada, evitando temas genéricos ou alucinados. |
| **`SearchAgent`** | Agente Bibliotecário e Minerador RAG ("O Verbo"). | Usa `course` para contextualizar busca de citações, extração de keywords e scan bibliográfico em massa. | Passo 1 do pipeline (`mockCollectCitations`), Etapa II (`generateCitationMap`) e escrita de seções (`findTheVerbe`). | `/src/services/SearchAgent.ts` (`L12-42`, `L48-108`, `L114-232`) + `/rag/citation_strategy.ts` (`L20-24`). | Evitar colisões semânticas (ex.: *"Processo"* em Direito Civil vs. *"Processo"* em Engenharia Química). |
| **`FiscalAgent`** | Agente Auditor Normativo e Metodológico (GIC-010). | Recebe `course` para auditar aderência temática do sumário e validar a Matriz Metodológica. | Passo 3 do pipeline (`auditMatriz`) e auditoria completa (`auditSummary`). | `/src/services/FiscalAgent.ts` (`L11-42`, `L65-129`). | Impedir aprovação de capítulos desconectados da área acadêmica declarada. |
| **`GeminiBrowserClient` + `server.ts`** | Ponte HTTP Full-Stack Cliente-Servidor para o SDK `@google/genai`. | Transporta os prompts enriquecidos com `course` via `POST /api/gemini/generate` até o modelo `gemini-3-flash-preview`. | Em todas as chamadas reais de IA disparadas por `GenesisAI`, `SearchAgent`, `FiscalAgent` e `WritingAgent`. | `/src/services/GeminiClient.ts` (`L22-45`) → `/server.ts` (`L31-56`). | Executar chamadas autenticadas no Node.js com `process.env.GEMINI_API_KEY` sem expor credenciais no navegador. |

---

## 4. TABELAS DE ESTADOS VISUAIS, REGRAS LÓGICAS E FLUXOGRAMA

### 4.1 Tabela de Estados Visuais e Funcionais de `F1M1E1e1`

| ID Estado | Condição da Variável `state.course` | Visual de `#course-field` | Impacto em `#btn-ideas-deep` (`F1M1E3e1`) | Impacto em `#btn-gen-sumario` (Executor) |
| :--- | :--- | :--- | :--- | :--- |
| **`EST-01` (Vazio / Standby)** | `course === ""` | Fundo `#ffffff`, texto `#000000`, exibe placeholder `"Ex: Engenharia de Software"`, borda `2px solid #cbd5e1`. | Clicável visualmente, mas interceptado por Gatekeeper com `alert("Erro: Identifique o curso antes!")`. | **Bloqueado** (`disabled = true`), exceto se `theme.toUpperCase() === "TESTE"`. |
| **`EST-02` (Sub-mínimo)** | `1 <= course.length <= 2` (ex.: `"TI"`) | Texto digitado em `1rem`, peso `700` (negrito), cor `#000000`. | Interceptado se `course.trim().length < 3` com `alert(...)`. | **Bloqueado** (`course.length > 2` resulta `false`). |
| **`EST-03` (Espaços em Branco)** | `"   "` (`length === 3`, `trim().length === 0`) | Aparenta vazio com cursor deslocado. | **Bloqueado** na Análise Profunda (`course.trim().length < 3` detecta espaços). | *(Assimetria Real do Código)*: Passa na checagem `course.length > 2` da linha `910` caso o tema seja válido! *(Ver Seção 5)*. |
| **`EST-04` (Válido Operacional)** | `course.trim().length >= 3` (ex.: `"Engenharia Civil"`) | Texto ativo em negrito preto sobre fundo branco. | **Liberado**: Dispara `GenesisAI.suggestDeepThemes(course.trim())`. | **Liberado** assim que o semáforo do tema atingir `status === "green"`. |
| **`EST-05` (Mutação Pós-Validação)** | Edição de `course` quando `sumarioReady === true` | Novo texto exibido imediatamente. | Liberado com o novo curso atualizado. | **Rebaixa** imediatamente de `"CONFIRMAR E CONTINUAR"` (azul) para `"PROCESSAR ESTRUTURA"` (verde) ou bloqueado. |

### 4.2 Fórmulas e Expressões Booleanas Exatas no Código-Fonte

1. **Gatekeeper de Ideação Profunda (`/index.tsx`, linha `345`):**
   $$\text{BloqueiaIdeacao}(C) \iff (\neg C) \lor (\text{len}(\text{trim}(C)) < 3)$$

2. **Gatekeeper do Motor Executor Principal (`/index.tsx`, linha `910`):**
   $$\text{can}(C, T, S) \iff (S = \text{"green"}) \land \big((\text{len}(C) > 2) \lor (\text{upper}(T) = \text{"TESTE"})\big)$$
   *Onde $C =$ `state.course`, $T =$ `state.theme` e $S =$ `status` do semáforo de tema.*

3. **Gatekeeper da Auto-Escrita na Fase 2 (`/index.tsx`, linha `711`):**
   $$\text{BloqueiaEscrita}(C) \iff \neg Boolean(C)$$

4. **Equação de Revogação Reativa GIC-010 (`/index.tsx`, linhas `217–220`):**
   $$\forall \Delta C \implies \begin{cases} \text{state.course} \leftarrow C_{\text{novo}} \\ \text{state.sumarioReady} \leftarrow \text{false} \\ \text{state.structureValidated} \leftarrow \text{false} \end{cases}$$

### 4.3 Fluxograma Lógico em Texto (Ciclo Completo de `F1M1E1e1`)

```text
[USUÁRIO DIGITA EM #course-field (F1M1E1e1)]
                     │
                     ▼
      ┌──────────────────────────────┐
      │ Evento DOM: oninput          │ (/index.tsx:216)
      └──────────────┬───────────────┘
                     │
                     ▼
      ┌──────────────────────────────┐
      │ 1. state.course = value      │
      │ 2. sumarioReady = false      │ (Trava Anti-Fraude Epistemológica)
      │ 3. structureValidated = false│ (Trava GIC-010)
      └──────────────┬───────────────┘
                     │
                     ▼
      ┌──────────────────────────────┐
      │ App.update()                 │ (/index.tsx:873)
      └──────────────┬───────────────┘
                     │
         ┌───────────┴───────────┐
         ▼                       ▼
┌─────────────────────┐ ┌──────────────────────────────────────┐
│ StorageService.save │ │ Avalia Gatekeeper Principal (L910):  │
│ Grava JSON completo │ │ status=='green' && (course.len > 2   │
│ em localStorage     │ │ || theme.toUpperCase() == 'TESTE')   │
└─────────────────────┘ └──────────────────┬───────────────────┘
                                           │
                            ┌──────────────┴──────────────┐
                            │ SIM                         │ NÃO
                            ▼                             ▼
             ┌────────────────────────────┐ ┌────────────────────────────┐
             │ Habilita #btn-gen-sumario  │ │ Desabilita #btn-gen-sumario│
             │ Classe .active (Verde)     │ │ Visual Cinza Travado       │
             └──────────────┬─────────────┘ └────────────────────────────┘
                            │
        ┌───────────────────┼───────────────────┐
        ▼                   ▼                   ▼
[Botão Ideação IA]  [Pipeline Sumário]   [Editor Fase 2]
suggestDeepThemes() generateMatriz() +   Orchestrator.generateSection()
(POST /api/gemini)  auditMatriz()        + Preview Folha de Rosto ABNT
```

---

## 5. RADIOGRAFIA DE GAPS REAIS E CONTRATOS PARA O BACKEND

A inspeção estática profunda do código-fonte revelou **4 pontos técnicos críticos** ligados diretamente a `F1M1E1e1` que devem orientar qualquer evolução futura de Backend:

1. **Assimetria de Sanitização (`trim`) entre Gatekeepers:**
   - Em `/index.tsx:345`, a validação usa `this.state.course.trim().length < 3` (correto).
   - Em `/index.tsx:910`, a validação usa `this.state.course.length > 2` (sem `.trim()`), permitindo que `"   "` (3 espaços) habilite o botão principal caso o tema esteja verde, além de bloquear siglas legítimas de 2 letras como `"TI"` ou `"RH"`.
2. **Dessincronia Visual na Hidratação Inicial (`StorageService.load`):**
   - Em `/src/services/StorageService.ts:7-33`, `app.state` recebe os dados salvos no `localStorage`, mas o elemento físico `app.els.course.value` não é preenchido no boot da página (só é preenchido quando acionado via `loadFromLibrary` em `/index.tsx:1121`). Se o usuário der `F5`, `state.course` existe na memória, mas o input `#course-field` aparece visualmente em branco até nova digitação.
3. **Interpolação HTML Direta sem Escape (Risco de XSS Local na Folha de Rosto):**
   - Em `/index.tsx:770`, `${this.state.course || 'Curso'}` é injetado via `innerHTML` no preview da Folha de Rosto. Caracteres como `<` ou `>` digitados no curso quebram o DOM do preview A4.
4. **Superfície de *Prompt Injection* nos Agentes IA:**
   - Como `course` é interpolado diretamente em templates de prompt (`GenesisAI.ts:13`, `GenesisAI.ts:97`, `SearchAgent.ts:14`, `FiscalAgent.ts:13`), um backend produtivo deve validar formato, tamanho máximo e caracteres permitidos antes de despachar ao modelo `gemini-3-flash-preview`.

### 5.1 Contrato Recomendado de Validação e Payload no Backend (`/api/gemini/*`)

```json
{
  "field_code": "F1M1E1e1",
  "property": "course",
  "type": "string",
  "constraints": {
    "required": true,
    "trim_before_validate": true,
    "min_length": 2,
    "max_length": 120,
    "allowed_pattern": "^[A-Za-zÀ-ÖØ-öø-ÿ0-9\\s\\-.,()/&]+$"
  },
  "downstream_consumers": [
    "GenesisAI.suggestDeepThemes",
    "GenesisAI.generateMatriz",
    "SearchAgent.findTheVerbe",
    "SearchAgent.generateCitationMap",
    "FiscalAgent.auditSummary",
    "PreviewA4.FolhaDeRosto"
  ]
}
```
