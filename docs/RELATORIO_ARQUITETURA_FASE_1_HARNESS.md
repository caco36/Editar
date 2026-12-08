# RELATÓRIO TÉCNICO E ARQUITETURAL — FASE I: CRIAÇÃO E RENDERIZAÇÃO DO SUMÁRIO (AGENT HARNESS)

**Projeto:** Editor Alfa V10 / Genesis Pro — Protocolo MPL v1.2 (Sincronia ABNT / Fiocruz)  
**Escopo do Documento:** Fase I Completa — Da entrada inicial de Curso e Tema (com ou sem Jornada Guiada da Edithe) até o cálculo matemático, auditoria normativa `GIC-010`, algoritmo Anti-Gêmeos e renderização final do Sumário na Folha A4.  
**Público-Alvo:** Equipe de Engenharia de Software, Arquitetura de Sistemas e Produto.

---

## SUMÁRIO EXECUTIVO DA ARQUITETURA

1. **Visão Executiva e Arquitetura de *Agent Harness* (Arreio Determinístico)**
2. **Stack Tecnológica, Bibliotecas e Matriz de Responsabilidade de Arquivos**
3. **Diagrama de Fluxo Ponta a Ponta (Jornada do Aluno e Dados)**
4. **Módulo 1 — Identidade Acadêmica e Jornada Guiada da Edithe**
5. **Módulo 2 — Delimitação de Tema e Semáforo Constitucional**
6. **Módulo 3 — Configuração de Volume e Motor Matemático MPL v1.2**
7. **Módulo 4 — Motor Executor Multiagente e Auditoria Normativa GIC-010 (7 Etapas)**
8. **Módulo 5 — Parser Estrutural, Algoritmo Anti-Gêmeos e Renderização ABNT A4**
9. **Módulo 6 — Infraestrutura Backend, Resiliência Free-Tier e Persistência Local**
10. **Leis Imutáveis de Governança Técnica (Regras de Ouro para Desenvolvedores)**

---

## 1. VISÃO EXECUTIVA E ARQUITETURA DE *AGENT HARNESS*

No **Editor Alfa (Genesis Pro)**, o modelo de linguagem (`gemini-3-flash-preview`) **jamais opera solto como um chatbot genérico**. Toda a inteligência generativa está encapsulada dentro de um **Agent Harness** (*Arreio de Engenharia Determinística*): uma malha de validações prévias, contratos JSON estritos (`responseSchema`), fórmulas matemáticas proprietárias (`MPL v1.2` / `TSAC`), parsers baseados em expressões regulares, auditoria independente (`FiscalAgent`) e renderização gráfica 100% controlada por código TypeScript/CSS.

### Os 4 Trilhos (*Rails*) do Harness na Fase I

1. **Input Rail (Trilho de Entrada e Sentido):**
   - Nenhuma entrada livre do aluno na jornada guiada vira decisão consolidada sem passar pela **Revisão Rigorosa em 3 Camadas da Edithe** (ortografia, gramática, sentido conceitual, ambiguidade e contradição).
   - Nenhum título entra no motor de sumário sem ser aprovado pelo **Semáforo Constitucional** (`34` a `84` caracteres + regra obrigatória do pivô `:`).
2. **Volume Rail (Trilho Matemático MPL v1.2):**
   - O LLM nunca decide arbitrariamente o tamanho do trabalho. O `AcademicEngine` calcula em TypeScript puro as frações de Introdução ($I$), Desenvolvimento ($D$), Conclusão ($C$) e a quantidade alvo de subcapítulos ($\lfloor D / 1.5 \rfloor$) sobre a constante $R = 2300$ caracteres/página.
3. **Audit Rail (Trilho de Auditoria GIC-010):**
   - Separação estrita entre **Agente Criador** (`GenesisAI`) e **Agente Auditor** (`FiscalAgent`). Duas comportas bloqueantes auditam primeiro a Matriz Metodológica (`3 a 5` objetivos específicos) e depois o Sumário completo contra o Manual Fiocruz e a Blacklist de termos proibidos.
4. **Render Rail (Trilho Paginador e Tipográfico ABNT):**
   - O LLM é proibido de inventar números de página. A paginação, a quebra de simetria entre capítulos via hash polinomial determinístico (`seed(ch.title) % 2`), a hierarquia tipográfica de 5 níveis (Quadro 17 Fiocruz) e o alinhamento com linha pontilhada (`CSS Grid V5`) são executados exclusivamente pelo motor determinístico no cliente.

---

## 2. STACK TECNOLÓGICA, BIBLIOTECAS E MATRIZ DE ARQUIVOS

### 2.1. Bibliotecas e Dependências (`package.json` & `index.html`)

| Camada | Tecnologia / Biblioteca | Versão / Origem | Papel Arquitetural na Fase I |
| :--- | :--- | :--- | :--- |
| **Linguagem** | `TypeScript` | `~5.8.2` | Tipagem estrita de estados, interfaces de agentes, contratos JSON e cálculos do motor acadêmico. |
| **Bundler / Dev** | `Vite` | `^6.2.0` | Empacotamento ES Modules e servidor front-end integrado via middleware Express em desenvolvimento. |
| **Backend Proxy** | `Express` | `^5.3.0` | Servidor HTTP (`server.ts`) na porta `3000` expondo a rota `/api/gemini/generate` e ocultando a `GEMINI_API_KEY`. |
| **SDK de IA** | `@google/genai` | `^1.34.0` | SDK oficial executado apenas no backend para invocar `gemini-3-flash-preview` com `responseSchema` e `systemInstruction`. |
| **UI & Layout** | `HTML5 + CSS3 Grid/Flex` | Nativo | Arquitetura de 3 colunas redimensionáveis (`col-resize`), *Focus/Blur Zones* e folha física `.ws-a4` (`210mm x 297mm`). |
| **Tipografia & Ícones** | `Inter`, `JetBrains Mono`, `Font Awesome` | `6.4.0` / Google Fonts | Tipografia técnica de painel e ícones semânticos (enquanto a folha A4 respeita `Arial` ou `Times New Roman`). |
| **Persistência** | `Web Storage API` (`localStorage`) | Nativo Browser | Salvamento automático de sessão e biblioteca de *Workfiles* via `StorageService.ts`. |

> **Nota sobre Revisão Ortográfica e Semântica:** O sistema **não depende de bibliotecas externas de spellcheck** (como Hunspell/Typo.js), pois dicionários léxicos puros não detectam erros conceituais acadêmicos (ex.: trocar *alfabetização* por *analfabetismo*) nem siglas/contextos metodológicos. Toda a verificação ortográfica, gramatical e lógica é realizada pelo protocolo estruturado de 3 camadas do `EditheAgent.ts`.

### 2.2. Matriz de Responsabilidade de Arquivos (Fase I)

| Arquivo | Responsabilidade Principal | Métodos / Elementos-Chave |
| :--- | :--- | :--- |
| `index.html` | Marcação estrutural das 3 colunas da Home, cartões dos Módulos 1–3, viewport A4, abas direitas e FAB flutuante. | `#card-identity`, `#card-theme`, `#card-volume`, `#box-execute`, `#document-preview`, `#home-right-sidebar` |
| `index.tsx` | Controlador central (`class App`), estado reativo, semáforo, zonas de foco/blur, origem de digitação e pipeline de 7 etapas. | `update()`, `render()`, `startOrResumeEdithe()`, `sendEditheTurn()`, `selectThemeFromEdithe10()`, `#btn-gen-sumario.onclick` |
| `src/services/EditheAgent.ts` | Agente conversacional da Edithe (Passos `A` a `I` $\rightarrow$ `CONFIRMED`), validação em 3 camadas, cache anti-cota e geração dos 10 temas. | `createInitialState()`, `processTurn()`, `enforceVerificationGuardrails()`, `generateTenThemesFromBase()`, `normalizeConstitutionalTitle()` |
| `src/ui/EditheJourneyUI.ts` | Renderização sincronizada da Jornada da Edithe no Card Central e no Hub Direito, incluindo feedback contextual `LOADING...`. | `renderCentralJourney()`, `renderRightHub()`, `renderLoadingIndicator()` |
| `src/logic/AcademicEngine.ts` | Motor matemático MPL v1.2, fatiamento TSAC, parser Regex de capítulos, algoritmo Anti-Gêmeos, estilos Fiocruz e Grid ABNT A4. | `calculateVolume()`, `calculateSubchapters()`, `clean()`, `parseChapters()`, `repaginate()`, `getSectionStyle()`, `renderTOC()` |
| `src/services/SearchAgent.ts` | Coleta inicial de obras/autores de referência, escaneamento estrutural e verbos acadêmicos (governado por `SystemConfig`). | `fetchInitialCitations()`, `scanStructure()`, `findTheVerbe()` |
| `src/services/GenesisAI.ts` | Geração da Matriz Metodológica, nomeação estrutural assimétrica do sumário e sugestão rápida Pareto 80/20. | `generateMatriz()`, `nameStructure()`, `suggestDeepThemes()` |
| `src/services/FiscalAgent.ts` | Auditoria normativa independente (`GIC-010`) sobre a Matriz Metodológica e sobre o Sumário gerado. | `auditMatriz()`, `auditSummary()` |
| `src/services/Orchestrator.ts` | Alocação distribuída das citações bibliográficas entre os capítulos aprovados do sumário. | `allocateCitations()` |
| `rag/abnt_norms.ts` | Contexto normativo estático baseado no Guia de Normalização Fiocruz / ABNT NBR 6027 / NBR 14724. | `FIOCRUZ_STRUCTURE_CONTEXT`, `ACADEMIC_PROMPT_TEMPLATE` |
| `rag/forbidden_terms.ts` | Lista negra de clichês, juízos de valor, perguntas e verbos proibidos em títulos de capítulos. | `FORBIDDEN_TERMS_CONTEXT` |
| `src/services/GeminiClient.ts` | Cliente HTTP front-end para `/api/gemini/generate` e tradutor humanizado de erros de cota (`429`/`503`). | `GeminiBrowserClient`, `sanitizeApiError()` |
| `server.ts` | Servidor Express backend que injeta `process.env.GEMINI_API_KEY` com segurança e chama `@google/genai`. | `POST /api/gemini/generate` |
| `src/services/StorageService.ts` | Persistência de estado ativo e snapshots nomeados (Central de Backup / Workfiles) no navegador. | `save()`, `load()`, `getLibrary()`, `saveToLibrary()` |

---

## 3. DIAGRAMA DE FLUXO PONTA A PONTA (FASE I)

```text
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│                          ENTRADA DO ALUNO (VIEW HOME - 3 COLUNAS)                        │
│  [Coluna Central: Boas-Vindas] ──► Foco Guiado ──► [Módulo 1: #course-field + Fonte]     │
└───────────────────────────────┬─────────────────────────────────────────┬────────────────┘
                                │                                         │
         (CAMINHO A: JORNADA GUIADA EDITHE)                (CAMINHO B: ENTRADA DIRETA)
      Clica em #btn-ideas-deep ("Analisar e Sugerir")       Aluno já possui tema pronto
                                │                                         │
                                ▼                                         │
┌───────────────────────────────────────────────────────┐                 │
│ MÓDULO 1B: SUBSISTEMA EDITHE (EditheAgent + UI)       │                 │
│ • Detecta ambiente ativo ('central' vs 'chat')        │                 │
│ • Exibe "LOADING..." SOMENTE onde o aluno interagiu   │                 │
│ • Revisão em 3 Camadas:                               │                 │
│    1. textoOriginal (imutável)                        │                 │
│    2. propostaEdithe (sugestão/correção)              │                 │
│    3. confirmadoAluno (vazio até aceite explícito!)   │                 │
│ • Roteiro A -> B(1..5) -> C -> D -> E -> F -> G -> H  │                 │
│ • Passo I: Tabela de Revisão Final -> CONFIRMED       │                 │
│ • Gera 10 Temas normalizados (MAIÚSCULO: minúsculo)   │                 │
└───────────────────────────────┬───────────────────────┘                 │
                                │ Aluno escolhe 1 dos 10 temas            │
                                └────────────────────┬────────────────────┘
                                                     ▼
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ MÓDULO 2: DELIMITAÇÃO & SEMÁFORO CONSTITUCIONAL (#theme-field -> App.update)             │
│ • Valida: 34 <= chars <= 84  +  Presença de ":"  (ou atalho de engenharia "TESTE")       │
│ • Estados: Standby (Cinza) | Erro <34 ou >84 (Vermelho) | Sem ":" (Amarelo) | OK (Verde) │
└────────────────────────────────────────────────────┬─────────────────────────────────────┘
                                                     ▼
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ MÓDULO 3: CONFIGURAÇÃO DE VOLUME & MOTOR MPL v1.2 (#page-slider: 1..120, padrão P=22)    │
│ • Constante R = 2300 chars/pág  |  Volume C = P * 2300                                   │
│ • I = ceil(0.085 * P)  |  C = ceil(0.07 * (P - I))  |  D = P - (I + C)                   │
│ • Meta TSAC de Subcapítulos: N_sub = max(3, floor(D / 1.5))                              │
└────────────────────────────────────────────────────┬─────────────────────────────────────┘
                                                     │ Semáforo Verde destrava #btn-gen-sumario
                                                     ▼
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ MÓDULO 4: MOTOR EXECUTOR MULTIAGENTE & AUDITORIA GIC-010 (7 ETAPAS SEQUENCIAIS)          │
│  [1] AcademicEngine.calculateSubchapters(pages)                                          │
│  [2] SearchAgent.fetchInitialCitations(theme) ──► 5 autores/obras base em JSON           │
│  [3] GenesisAI.generateMatriz(course, theme, citations) ──► Problema + OG + 3..5 OEs     │
│  [4] FiscalAgent.auditMatriz(matriz) ──► [GATE 1 GIC-010: Valida 3 <= OEs <= 5]          │
│  [5] GenesisAI.nameStructure(matriz, N_sub) ──► Linha única + Assimetria + Pivô ":"      │
│  [6] FiscalAgent.auditSummary(sumario) ──► [GATE 2 GIC-010: Fiocruz + Blacklist]         │
│  [7] Orchestrator.allocateCitations(sumario, citations) + StorageService.save()          │
└────────────────────────────────────────────────────┬─────────────────────────────────────┘
                                                     ▼
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ MÓDULO 5: PARSER, ANTI-GÊMEOS & RENDERIZAÇÃO ABNT A4 (AcademicEngine.renderTOC)          │
│ • clean() + parseChapters() via Regex /^((?:\d+\.)*\d+)\s+(.+)$/                         │
│ • repaginate(): Hash polinomial 31-bit `seed(ch.title) % 2` evita capítulos gêmeos       │
│ • getSectionStyle(): Aplica Quadro 17 Fiocruz (Níveis 1 a 5)                             │
│ • CSS Grid V5 (`48px | 1fr | 35px`): Máscara branca sobre pontilhado na folha `.ws-a4`   │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 4. MÓDULO 1 — IDENTIDADE ACADÊMICA E JORNADA GUIADA DA EDITHE

### 4.1. Matriz 5W2H
* **O Quê (What):** Porta de entrada da Fase I que coleta Curso/Graduação e Fonte tipográfica do documento, oferecendo suporte metodológico conversacional passo a passo através da assistente **Edithe** até a entrega de 10 temas constitucionais prontos para execução.
* **Quem (Who):** `App` (`index.tsx`), `EditheAgent` (`src/services/EditheAgent.ts`), `EditheJourneyUI` (`src/ui/EditheJourneyUI.ts`) e opcionalmente `GenesisAI.suggestDeepThemes`.
* **Quando (When):** No início do trabalho acadêmico ou sempre que o aluno desejar construir/revisar sua base metodológica antes de gerar o sumário.
* **Onde (Where):**
  * **Coluna Esquerda (`#card-identity`):** Campo `#course-field`, seletor `#doc-font-select` (`Arial` | `Times New Roman`), alerta `#identity-inline-alert` e botão `#btn-ideas-deep` (*"ANALISAR E SUGERIR TEMAS"*).
  * **Coluna Central (`#document-preview`):** Exibe inicialmente o Painel de Boas-Vindas (`renderWelcomeCenter`) e, ao acionar a Edithe, assume o modo `centerMode = 'edithe'` (`is-edithe-mode`), renderizando o Card Principal de Diálogo Guiado.
  * **Coluna Direita (`#home-right-sidebar`):** Abas `#tab-right-suporte` (Chat sincronizado em tempo real) e `#tab-right-acoes` (Tabela de Registros Auditados em 3 Camadas, envio de anexos e ações de sessão), desbloqueadas automaticamente (`editheUnlocked = true`) ao iniciar a Edithe.
* **Como (How):** Máquina de estados determinística (`EditheSessionState`) combinada com chamadas estruturadas JSON ao `gemini-3-flash-preview`, guardrails pós-processados em TypeScript (`enforceVerificationGuardrails`), zonas de foco visual (`focusPhase`) e cache de turnos em memória.
* **Por Quê (Why):** Elimina a "síndrome da folha em branco": permite que qualquer estudante — mesmo sem saber metodologia científica, sem ter tema ou digitando com erros ortográficos/conceituais — chegue a um recorte acadêmico rigoroso e confirmado por ele mesmo.

### 4.2. Elementos e Mecânicas Detalhadas do Módulo 1

#### Etapa 1.1 — Painel de Boas-Vindas e Foco Guiado (`renderWelcomeCenter`)
* Quando não há sumário renderizado nem sessão Edithe ativa na tela central, `#document-preview` apresenta 3 cartões de passo (`Passo 1: Módulo 1`, `Passo 2: Módulo 2`, `Passo 3: Módulo 3`).
* Ao passar o mouse sobre qualquer cartão (`highlightStepModule`), o módulo correspondente na coluna esquerda ganha realce luminoso. Ao clicar em **"Iniciar Primeiro Passo"** (`#btn-welcome-start`), o sistema abre a coluna esquerda se estiver recolhida, rola até `#card-identity` e aplica foco pulsante (`.input-guided-focus`) dentro de `#course-field`.
* Caso exista um rascunho anterior preservado em memória (`savedDraft`), exibe também o botão `#btn-welcome-restore` (*"Retomar último rascunho"*).

#### Etapa 1.2 — Validação de Partida e Zonas de Foco (`#btn-ideas-deep`)
* Se o aluno clicar em **Analisar e Sugerir Temas** sem preencher ao menos 2 caracteres em `#course-field`, nenhuma requisição de rede é disparada: `#identity-inline-alert` orienta o preenchimento imediato.
* Com o curso preenchido, `startOrResumeEdithe()` destrava as abas direitas (`Suporte` e `Ações`), ativa `focusPhase = 'edithe_active'` (aplicando filtro de desfoque `.is-blurred-zone` nos cartões não utilizados da esquerda para guiar o olhar do aluno ao Card Central) e dispara a verificação inicial do curso informado.

#### Etapa 1.3 — Protocolo Inegociável de Revisão em 3 Camadas ("Não Pode Passar Nada")
Toda resposta livre digitada pelo aluno (inclusive o próprio nome do curso no Passo A, ex.: `"pedagojia"`, `"educacao fisica"`, `"escolas publicas do brasil"`) é inspecionada quanto a:
1. **`escrita_gramatica`:** Erros ortográficos, falta de acentuação, concordância ou caixa baixa em nomes próprios/países/siglas (`brasil` $\rightarrow$ `Brasil`, `bncc` $\rightarrow$ `BNCC`).
2. **`sentido_conceitual`:** Palavra existente no idioma, mas empregada com conceito equivocado (ex.: dizer *analfabetismo* ao descrever *dificuldades de leitura durante a alfabetização*).
3. **`ambiguidade`:** Dupla interpretação sobre o objeto ou público-alvo.
4. **`contradicao`:** Conflito lógico com definições confirmadas em passos anteriores (ex.: dizer que não fará pesquisa de campo e depois propor aplicar questionários a alunos).

**Estrutura das 3 Camadas em `EditheRecordItem` (`src/services/EditheAgent.ts`):**
* **Camada 1 (`textoOriginal`):** Guarda literalmente o que o aluno escreveu (com o erro original intacto). Jamais é apagada.
* **Camada 2 (`propostaEdithe`):** Registra a correção ortográfica ou reformulação conceitual proposta pela Edithe.
* **Camada 3 (`confirmadoAluno`):** É **bloqueada via guardrail TypeScript (`enforceVerificationGuardrails`) para permanecer vazia (`""`)** enquanto houver um `pendingVerification` ativo, mantendo `situacao = 'Proposto pela EDITHE'`. Somente após o aluno confirmar explicitamente no turno seguinte o valor migra para `confirmadoAluno` com status `'Confirmado pelo aluno'`.

#### Etapa 1.4 — Reconhecimento Automático do Ambiente de Digitação (`LOADING...` Contextual)
O aluno dispõe de **dois ambientes sincronizados** onde pode clicar ou digitar durante a jornada da Edithe:
1. **Card Principal Central** (`#document-preview` $\rightarrow$ `#eh-central-input` e botões de resposta rápida centrais);
2. **Painel Lateral de Suporte/Chat** (`#right-pane-edithe` $\rightarrow$ `#eh-chat-input`).

* **Como funciona o reconhecimento:** A propriedade `app.editheInteractionSource` (`'central' | 'chat'`) registra em tempo real qual dos dois ambientes recebeu a interação/submissão do aluno (`focus`, `input` ou clique de envio).
* **Renderização Exclusiva:** Enquanto `app.editheBusy === true` ou `app.generating10Themes === true`, o método `EditheJourneyUI.renderLoadingIndicator()` injeta a pilha visual `.eh-loading-stack` — composta pelo emblema pulsante **`LOADING...`** + caixa informativa de processamento — **somente dentro do ambiente exato onde o aluno estava digitando/interagindo**, mantendo o outro painel limpo e sem duplicação visual.

#### Etapa 1.5 — Roteiro Conversacional Completo (Passos `A` até `I` $\rightarrow$ `CONFIRMED`)
* **Passo A — Contexto Acadêmico:** Confere escrita e sentido do Curso/Disciplina informada.
* **Passo B — Ponto de Partida:** Classifica a situação inicial em 5 ramificações adaptativas:
  * `B1`: Já possui tema (mesmo rascunhado);
  * `B2`: Tem apenas uma ideia ou assunto geral;
  * `B3`: Não tem tema nem ideia (a Edithe sugere 3 caminhos concretos da área + botão *"Ainda não sei"*);
  * `B4`: Teve o tema rejeitado pelo orientador (investiga o motivo do parecer);
  * `B5`: Outra situação específica.
* **Passo C — Condições e Exequibilidade:** Coleta (uma pergunta por mensagem) o tipo de trabalho (TCC, artigo, monografia), regras institucionais, prazo e acesso real a dados/documentos/pessoas. O que o aluno não souber é classificado honestamente como `'Informação desconhecida'` ou `'Dependente de verificação externa'` (jamais inventado).
* **Passo D — Delimitação da Ideia:** Constrói uma proposta de recorte temático equilibrado (sem adjetivos tendenciosos ou promessas de resultados prévios).
* **Passo E — Problema de Pesquisa:** Formula 1 pergunta norteadora clara e solicita validação do aluno.
* **Passo F — Objetivo Geral:** Propõe 1 objetivo geral diretamente derivado do problema confirmado.
* **Passo G — Objetivos Específicos:** Propõe 3 ou 4 objetivos específicos viáveis dentro das condições do Passo C.
* **Passo H — Material Complementar (Transversal):** Permite anexar documentos legíveis (`EditheAttachment`: `.txt`, `.md`, `.csv`, `.json`, `.pdf`, imagens) ou orientações do professor em qualquer momento da conversa.
* **Passo I — Tabela de Revisão Final (`uiMode = 'review_table'`):** Exibe no Card Central o quadro consolidado com todos os itens, status e as 3 camadas preservadas para auditoria visual do próprio aluno.
* **Estado `CONFIRMED`:** Mediante confirmação explícita da tabela do Passo I, `baseConfirmedByStudent` passa para `true`, consolidando o objeto `consolidatedBase`.

#### Etapa 1.6 — Geração e Normalização Constitucional dos 10 Temas (`generateTenThemesFromBase`)
* Com a base confirmada, a Edithe gera **10 opções de temas acadêmicos** variando o ângulo analítico (`enfoqueVariacao` + `problema` + `titulo`).
* Antes de entregar ao front-end, cada um dos 10 títulos atravessa o normalizador determinístico `normalizeConstitutionalTitle(rawTitle, course)` em `EditheAgent.ts`, que **força matematicamente**:
  1. Formato estrito `TÍTULO PRINCIPAL: subtítulo detalhado`;
  2. Prefixo antes de `:` **integralmente em MAIÚSCULAS** e sufixo após `:` **integralmente em minúsculas** (preservando siglas em caixa alta como `BNCC`, `SUS`, `LGPD`, `IA`, `ABNT`);
  3. Contagem total cravada entre **`34` e `84` caracteres** (expandindo subtítulos curtos ou aparando excessos em fronteira de palavra sem cortar termos ao meio).
* Ao selecionar um dos 10 cartões (`selectThemeFromEdithe10`), o título escolhido preenche automaticamente `#theme-field` no Módulo 2, acende o Semáforo Verde imediatamente e move a zona de foco visual para `post_theme_execute` (destacando Delimitação, Volume e o botão **Processar Estrutura**).

---

## 5. MÓDULO 2 — DELIMITAÇÃO DE TEMA E SEMÁFORO CONSTITUCIONAL

### 5.1. Matriz 5W2H
* **O Quê (What):** Barreira sintática síncrona que inspeciona o título do trabalho em tempo real antes de autorizar o acionamento do motor de IA.
* **Quem (Who):** Método `App.update()` (`index.tsx`) utilizando os limites `TEMA_MIN = 34` e `TEMA_MAX = 84` definidos em `src/logic/AcademicEngine.ts`.
* **Quando (When):** Em cada evento `input` de `#theme-field` ou `#course-field`, bem como após a escolha de um tema da Edithe.
* **Onde (Where):** Cartão `#card-theme` na Coluna Esquerda (`#theme-field` + indicador `#theme-semaphore` / `#semaphore-msg`).
* **Como (How):** Avaliação booleana instantânea de comprimento e pontuação estrutural (`:`), refletida em 4 classes visuais (`sem-none`, `sem-red`, `sem-yellow`, `sem-green`) e no travamento/destravamento de `#btn-gen-sumario`.
* **Por Quê (Why):** Garante zero desperdício de tokens da API Gemini com entradas inválidas e assegura que todo tema possua objeto principal e recorte (subtítulo) claramente demarcados.

### 5.2. Matriz dos 6 Estados do Semáforo Constitucional

| Estado | Condição Lógica (`theme.trim()`) | Classe CSS | Comportamento Visual e Trava do Botão Principal |
| :--- | :--- | :--- | :--- |
| **1. Standby** | `length === 0` | `.sem-none` (Cinza) | Exibe `"ENGINE EM STANDBY"`. Botão `#btn-gen-sumario` desabilitado. |
| **2. Bypass Dev** | `toUpperCase() === "TESTE"` | `.sem-green` (Verde) | Modo de homologação rápida para desenvolvedores; libera `#btn-gen-sumario` sem exigir 34 caracteres. |
| **3. Curto Demais** | `0 < length < 34` | `.sem-red` (Vermelho) | Indica insuficiência de recorte e quantos caracteres faltam para atingir `TEMA_MIN` (`34`). Botão travado. |
| **4. Longo Demais** | `length > 84` | `.sem-red` (Vermelho) | Alerta de extrapolação do limite constitucional `TEMA_MAX` (`84`). Botão travado. |
| **5. Sem Pivô (`:`)** | `34 <= length <= 84` e `!includes(":")` | `.sem-yellow` (Amarelo) | Comprimento aceito, mas exige dois-pontos (`:`) para separar `TÍTULO PRINCIPAL : subtema`. |
| **6. Constitucional** | `34 <= length <= 84` e `includes(":")` (+ Curso preenchido) | `.sem-green` (Verde) | Tema validado com sucesso. Adiciona classe `.active` ao botão `#btn-gen-sumario`. |

---

## 6. MÓDULO 3 — CONFIGURAÇÃO DE VOLUME E MOTOR MATEMÁTICO MPL v1.2

### 6.1. Matriz 5W2H
* **O Quê (What):** Motor aritmético que converte a meta de páginas ($P$) em volume exato de caracteres, distribuição canônica de capítulos ($I, D, C$) e quantidade alvo de subcapítulos ($N_{\text{sub}}$).
* **Quem (Who):** `AcademicEngine.calculateVolume(pages)` e `AcademicEngine.calculateSubchapters(totalPages)` (`src/logic/AcademicEngine.ts`), espelhados na UI por `App.update()` (`index.tsx`).
* **Quando (When):** Na carga inicial (`P = 22` páginas) e continuamente durante o arraste de `#page-slider` (`1` a `120` páginas).
* **Onde (Where):** Cartão `#card-volume` na Coluna Esquerda (`#pg-count`, `#page-slider`, `#stat-words`, `R = 2300`) e painel `#right-pane-audit` na Coluna Direita (`#audit-intro`, `#audit-dev`, `#audit-conc`).
* **Como (How):** Funções puras determinísticas baseadas na constante empírica ABNT `RENDIMENTO_PAG = 2300` e no algoritmo de fatiamento **TSAC** (*Tamanho de Seção Acadêmica Controlada*).
* **Por Quê (Why):** Impede sumários rasos demais para monografias longas ou sumários inchados demais para artigos curtos, calibrando matematicamente o pedido estrutural que será enviado ao `GenesisAI`.

### 6.2. Equações Oficiais do Motor MPL v1.2

Seja $P \in [1, 120]$ o total de páginas textuais definido pelo aluno:

1. **Constante de Densidade ABNT ($R$):**
   $$R = 2300 \text{ caracteres por página A4}$$
2. **Meta Global de Caracteres ($V_{\text{total}}$):**
   $$V_{\text{total}} = P \times 2300$$
3. **Páginas reservadas à Introdução ($I$):**
   $$I = \max\left(1,\; \lceil P \times 0.085 \rceil\right)$$
4. **Páginas reservadas à Conclusão ($C$):**
   $$C = \max\left(1,\; \lceil (P - I) \times 0.07 \rceil\right)$$
5. **Páginas líquidas de Desenvolvimento ($D$):**
   $$D = \max\left(1,\; P - (I + C)\right)$$
6. **Meta TSAC de Subcapítulos de Desenvolvimento ($N_{\text{sub}}$):**
   $$N_{\text{sub}} = \max\left(3,\; \lfloor D / 1.5 \rfloor\right)$$

> **Simulação de Referência (`P = 22` páginas):**  
> $V_{\text{total}} = 50.600\text{ caracteres}$ $\mid$ $I = \lceil 1.87 \rceil = 2\text{ págs.}$ $\mid$ $C = \lceil 20 \times 0.07 \rceil = 2\text{ págs.}$ $\mid$ $D = 22 - 4 = 18\text{ págs.}$ $\mid$ $N_{\text{sub}} = \lfloor 18 / 1.5 \rfloor = \mathbf{12\text{ subcapítulos}}$.

---

## 7. MÓDULO 4 — MOTOR EXECUTOR MULTIAGENTE E AUDITORIA GIC-010

### 7.1. Matriz 5W2H
* **O Quê (What):** Pipeline orquestrado de 7 etapas que executa pesquisa bibliográfica inicial, constrói a Matriz Metodológica, audita os objetivos, gera a árvore hierárquica assimétrica do sumário, submete à auditoria normativa Fiocruz/ABNT e aloca as referências por capítulo.
* **Quem (Who):** Handler assíncrono de `#btn-gen-sumario` (`index.tsx`) coordenando `AcademicEngine`, `SearchAgent`, `GenesisAI`, `FiscalAgent`, `Orchestrator` e `StorageService`.
* **Quando (When):** Ao clicar no botão **`PROCESSAR ESTRUTURA`** (`#btn-gen-sumario.active`).
* **Onde (Where):** Botão `#btn-gen-sumario` e caixa `#audit-feedback-box` na Coluna Esquerda; indicadores de auditoria na Coluna Direita; renderização final na Folha A4 da Coluna Central.
* **Como (How):** Execução sequencial `async/await` com máquina de estados visuais no botão principal e tratamento obrigatório de exceções (`try / catch`) para impedir travamento em *loading* infinito.
* **Por Quê (Why):** A arquitetura multiagente com dupla barreira `GIC-010` garante rigor metodológico e conformidade normativa antes que qualquer linha do sumário seja exibida como validada ao estudante.

### 7.2. As 7 Etapas Sequenciais do Pipeline de Execução

#### Etapa 4.1 — Dimensionamento TSAC (`AcademicEngine.calculateSubchapters`)
Calcula `numSubcapitulos` a partir de `this.state.pages` para parametrizar a profundidade exata da árvore de seções secundárias (`2.1`) e terciárias (`2.1.1`).

#### Etapa 4.2 — Ancoragem Bibliográfica Inicial (`SearchAgent.fetchInitialCitations`)
* **Arquivo:** `src/services/SearchAgent.ts` (`gemini-3-flash-preview`, `responseSchema` JSON).
* **Execução:** Busca 5 obras/autores clássicos ou contemporâneos reais diretamente ligados ao `theme`, retornando `[{ autor, ano, conceito_chave }]`. O serviço também abriga `scanStructure` e `findTheVerbe`, controlados dinamicamente por `SystemConfig.statusRAG` e `SystemConfig.ragDepth`.

#### Etapa 4.3 — Construção da Matriz Metodológica (`GenesisAI.generateMatriz`)
* **Arquivo:** `src/services/GenesisAI.ts` (`temperature: 0.4`, JSON).
* **Execução:** Usa `course`, `theme` e as `citations` da Etapa 4.2 para sintetizar:
  - `problema`: 1 Pergunta de pesquisa recortada;
  - `objetivo_geral`: 1 Objetivo Geral;
  - `objetivos_especificos`: Array contendo **estritamente de 3 a 5 Objetivos Específicos** (que originarão os capítulos primários do Desenvolvimento).

#### Etapa 4.4 — 1ª Comporta GIC-010: Auditoria da Matriz (`FiscalAgent.auditMatriz`)
* **Arquivo:** `src/services/FiscalAgent.ts`.
* **Regra de Bloqueio:** Valida deterministicamente se `3 <= matriz.objetivos_especificos.length <= 5`. Caso viole a janela metodológica, retorna `status: "INDEFERIDO"` (`score: 0`), aborta o pipeline imediatamente e exibe o parecer em `#audit-feedback-box`.

#### Etapa 4.5 — Nomeação da Estrutura com Travas Constitucionais (`GenesisAI.nameStructure`)
* **Arquivo:** `src/services/GenesisAI.ts` (`temperature: 0.3`) com injeção integral de `FIOCRUZ_STRUCTURE_CONTEXT` (`rag/abnt_norms.ts`).
* **As 4 Travas Críticas do Prompt de Engenharia:**
  1. **Trava Inegociável da Linha Única:** Cada item do sumário **DEVE** ser retornado em uma **ÚNICA linha** contendo número e título juntos (Ex.: `"2 TÍTULO PRINCIPAL: subtítulo"`). Jamais quebrar linha entre numeração e texto (protege o parser Regex do Módulo 5).
  2. **Trava de Ancoragem nos Objetivos:** Capítulo `1` fixado como `INTRODUÇÃO`, capítulos centrais derivados diretamente dos Objetivos Específicos da Matriz, último capítulo numerado como `CONCLUSÃO` e item pós-textual `REFERÊNCIAS` sem numeração.
  3. **Trava de Assimetria Estrutural (Anti-Gêmeos Semântico):** Proíbe que capítulos diferentes tenham a mesma quantidade de subseções (ex.: Cap. 2 com `2.1, 2.2, 2.2.1, 2.2.2, 2.3`; Cap. 3 apenas com `3.1`; Cap. 4 com `4.1, 4.1.1, 4.1.2, 4.2`), distribuindo aproximadamente `numSubcapitulos` itens no total.
  4. **Trava do Pivô e Estilo Nominal:** Exige formato `"TÍTULO PRINCIPAL: subtítulo"` (antes de `:` tudo MAIÚSCULO; após `:` tudo minúsculo), sem números de página inventados e sem a palavra `"Capítulo"` antes do algarismo.

#### Etapa 4.6 — 2ª Comporta GIC-010: Auditoria Normativa do Sumário (`FiscalAgent.auditSummary`)
* **Arquivo:** `src/services/FiscalAgent.ts` + `FORBIDDEN_TERMS_CONTEXT` (`rag/forbidden_terms.ts`).
* **Parametrização Dinâmica:** Lê `SystemConfig.fiscalSensitivity` e `SystemConfig.rigorFiscal` (ativando modo de *Rigor Extremo* quando sensibilidade `> 90%`).
* **Critérios Auditados:** Integridade estrutural (Introdução + mín. 3 capítulos de desenvolvimento + Conclusão), ausência de ponto após o último algarismo (`2.1` correto vs. `2.1.` errado), aderência ao tema, progressão lógica do geral para o específico e ausência total de termos da Blacklist (perguntas, verbos no infinitivo de objetivo colados como título ou jargões vagos).
* **Saída Estruturada:** `{ status: "DEFERIDO" | "INDEFERIDO", score: 0..100, feedback: string, approved_topics: string[] }`. Se `INDEFERIDO`, o sistema bloqueia a validação estrutural (`structureValidated = false`) e apresenta o diagnóstico técnico em `#audit-feedback-box`.

#### Etapa 4.7 — Alocação de Citações, Persistência e Máquina de Estados do Botão
* **Alocação (`Orchestrator.allocateCitations`):** Mapeia as citações coletadas pelo `SearchAgent` para os capítulos aprovados, preparando o terreno para a Fase II (Redação).
* **Consolidação de Estado:** Define `this.state.sumario = rawSumario`, `sumarioReady = true`, `structureValidated = true`, `centerMode = 'a4'`, salva via `StorageService.save(this.state)` e invoca `this.render()`.
* **Proteção Anti-Loading Infinito (`try / catch`):** Durante o processamento, `#btn-gen-sumario` exibe spinner e rótulo da etapa em curso. Qualquer falha de rede, cota (`429`) ou indeferimento fiscal é capturada no bloco `catch`, restaurando a interatividade do botão com estado visual de erro/revisão e exibindo a causa exata em `#audit-feedback-box`.

---

## 8. MÓDULO 5 — PARSER ESTRUTURAL, ALGORITMO ANTI-GÊMEOS E RENDERIZAÇÃO ABNT A4

### 8.1. Matriz 5W2H
* **O Quê (What):** Transformação do texto estrutural aprovado em um Sumário paginado, matematicamente assimétrico e diagramado rigorosamente conforme ABNT NBR 6027 e Manual Fiocruz (Quadro 17, p. 129) sobre uma Folha A4 virtual.
* **Quem (Who):** Métodos estáticos de `src/logic/AcademicEngine.ts` (`clean`, `parseChapters`, `repaginate`, `getSectionStyle`, `renderTOC`).
* **Quando (When):** Sempre que `App.render()` desenha o sumário na Home (`#document-preview`) ou na miniatura de preview do Editor (`#ed-preview-a4`).
* **Onde (Where):** Contêiner físico `.ws-a4` (`width: 210mm; min-height: 297mm; padding: 30mm 20mm 20mm 30mm`).
* **Como (How):** Limpeza sanitizadora de strings, extração hierárquica por Regex, paginação proporcional com variação por hash polinomial determinístico (`seed(ch.title) % 2`) e layout `CSS Grid V5` de 3 colunas com máscara branca sobre linha pontilhada.
* **Por Quê (Why):** LLMs erram somas de páginas e quebram alinhamentos gráficos. Ao delegar 100% da paginação e tipografia ao `AcademicEngine`, o sumário mantém precisão editorial absoluta em qualquer resolução ou exportação PDF (`window.print`).

### 8.2. Pipeline Interno de Paginação e Renderização (`AcademicEngine.ts`)

#### Passo 5.1 — Higienização Textual (`clean(text)`)
Remove artefatos de Markdown (`*`, `#`), apara espaços duplicados e descarta eventuais sufixos de pontuação/números de página residuais no fim de cada linha (`. ... 12`), garantindo entrada limpa para o parser.

#### Passo 5.2 — Extração Hierárquica (`parseChapters(rawText)`)
* Percorre linha a linha aplicando a expressão regular `/^((?:\d+\.)*\d+)\s+(.+)$/` para separar o indicativo numérico (`num`, ex.: `"2.1.1"`) e o título (`title`).
* Calcula a profundidade hierárquica contando os segmentos separados por ponto (`level = num.split('.').length`, de `1` até `5`).
* Reconhece automaticamente elementos pós-textuais sem numeração (`REFERÊNCIAS`, `ANEXOS`, `APÊNDICES`) classificando-os como `isPostTextual: true`.

#### Passo 5.3 — Paginação Determinística e Algoritmo Anti-Gêmeos (`repaginate(chapters, totalPages)`)
1. **Início da Contagem:** Define a página inicial da Introdução após os elementos pré-textuais (ex.: pág. `3` ou conforme a contagem ativa).
2. **Distribuição Base:** Reserva o volume $I$ para a Introdução, distribui o volume $D$ entre os itens do Desenvolvimento e posiciona a Conclusão ($C$) e as `REFERÊNCIAS` ao final até fechar `totalPages`.
3. **Variação Anti-Gêmeos por Hash Polinomial (`seed(str)`):**
   - Para impedir que capítulos distintos tenham saltos idênticos e artificiais de páginas (efeito "capítulos gêmeos") **sem usar `Math.random()`** (que faria os números de página piscarem e mudarem a cada re-renderização da tela!), o método aplica um hash polinomial determinístico de 31 bits sobre os caracteres do título:
     $$h_{k} = \text{imul}(31, h_{k-1}) + \text{charCodeAt}(k)$$
   - Nos capítulos principais (`level === 1`), aplica o deslocamento orgânico **`seed(ch.title) % 2`** (adicionando `0` ou `1` página de forma fixa para aquele título específico).
   - Nas subseções terciárias (`level === 3`), aplica ajuste fino de densidade (`-0.2`), consolidando os números finais inteiros em ordem estritamente não-decrescente.

#### Passo 5.4 — Estilização Hierárquica Fiocruz Quadro 17 (`getSectionStyle(level)`)
Aplica rigorosamente os 5 níveis tipográficos da norma Fiocruz / ABNT NBR 6027 (`12pt`, fonte do documento):
* **Nível 1 (`1`):** CAIXA ALTA + **Negrito** (`uppercase`, `font-weight: bold`).
* **Nível 2 (`1.1`):** CAIXA ALTA + Sem negrito (`uppercase`, `font-weight: normal`).
* **Nível 3 (`1.1.1`):** Caixa Baixa (Inicial Maiúscula) + **Negrito** (`font-weight: bold`).
* **Nível 4 (`1.1.1.1`):** Caixa Baixa (Inicial Maiúscula) + *Itálico* + Sem negrito (`font-style: italic`, `font-weight: normal`).
* **Nível 5 (`1.1.1.1.1`):** Caixa Baixa (Inicial Maiúscula) + Sem negrito e sem itálico (`normal`).

#### Passo 5.5 — Diagramação Gráfica `CSS Grid V5` (`renderTOC`)
* Renderiza o cabeçalho centralizado **`SUMÁRIO`** em `12pt` negrito caixa alta com margem inferior normativa.
* Cada linha do sumário utiliza uma grade fixa de **3 colunas exatas**:
  $$\text{grid-template-columns: } \mathbf{48\text{px} \;\mid\; 1\text{fr} \;\mid\; 35\text{px}}$$
  - **Coluna 1 (`48px`):** Indicativo numérico alinhado à esquerda (vazio em itens pós-textuais como `REFERÊNCIAS`, cujo título ocupa o alinhamento correspondente conforme ABNT).
  - **Coluna 2 (`1fr`):** Contêiner relativo com pseudo-linha pontilhada inferior (`border-bottom: 1px dotted #000`) atravessando toda a largura; o texto do título fica envolvido em um `<span style="background:#fff; padding-right:6px;">` que funciona como **máscara branca**, cobrindo o pontilhado sob as palavras (inclusive quando o título quebra em múltiplas linhas) e deixando os pontos visíveis apenas após a última palavra até a coluna da página.
  - **Coluna 3 (`35px`):** Número da página alinhado à direita na base da última linha do título (`align-self: end`).

---

## 9. MÓDULO 6 — INFRAESTRUTURA BACKEND, RESILIÊNCIA FREE-TIER E PERSISTÊNCIA

### 9.1. Matriz 5W2H
* **O Quê (What):** Camada de transporte seguro da API de IA, proteção contra estouro de cota gratuita (*Rate Limit* `429`), cache inteligente de turnos e persistência local de projetos.
* **Quem (Who):** `server.ts`, `src/services/GeminiClient.ts`, caches internos em `EditheAgent.ts` e `src/services/StorageService.ts`.
* **Quando (When):** Em todas as chamadas de IA da Fase I e em todas as mutações de estado do trabalho.
* **Onde (Where):** Backend Node/Express (`porta 3000`) e `localStorage` do navegador.
* **Como (How):** Proxy HTTP `POST /api/gemini/generate` sem exposição de chave no cliente, deduplicação por chave de contexto em `Map` de memória e serialização JSON instantânea.
* **Por Quê (Why):** Mantém segurança de credenciais em produção e garante que o estudante possa usar o sistema continuamente em **cota gratuita (Free Tier)** sem mensagens criptografadas de erro técnico na tela.

### 9.2. Mecanismos de Engenharia e Resiliência

1. **Proxy Server-Side Seguro (`server.ts`):**
   - Recebe `{ model, contents, config }`, instancia `GoogleGenAI` usando `process.env.GEMINI_API_KEY` exclusivamente no servidor e devolve `{ text }`. Zero vazamento de segredos no bundle do navegador.
2. **Sanitização Humanizada de Erros de API (`sanitizeApiError` em `GeminiClient.ts`):**
   - Intercepta JSONs brutos de erro HTTP (`429 RESOURCE_EXHAUSTED`, `503 UNAVAILABLE`, quedas de rede) e converte em mensagens curtas e orientadoras em português (ex.: *"Limite gratuito de requisições por minuto atingido. Aguarde cerca de 30 a 60 segundos e clique em Tentar novamente"*), acompanhadas de botão de **Retentativa em 1 Clique** (`retryLastEditheAction`) que preserva integralmente o texto digitado pelo aluno.
3. **Economia de Requisições para Cota Gratuita (`EditheAgent.ts`):**
   - `turnResponseCache`: Evita gastar nova chamada de API caso um mesmo estado/mensagem seja reprocessado.
   - `themes10Cache`: Memoriza os 10 temas gerados para a mesma base consolidada.
   - Confirmações curtas de botões (`isButtonOrShortConfirmation`, como *"Sim, confirmar correção"*) resolvem transições triviais sem desperdício desnecessário de tokens.
4. **Persistência e Central de Backup (`StorageService.ts` + `#card-backup`):**
   - Auto-save contínuo da sessão ativa (`genesis_pro_state`) e biblioteca de múltiplos *Workfiles* nomeados (`#lib-project-name` / `#btn-lib-save` / `#lib-projects-list`), permitindo salvar e restaurar instantaneamente diferentes versões de curso, jornada da Edithe e sumário auditado.

---

## 10. LEIS IMUTÁVEIS DE GOVERNANÇA TÉCNICA (REGRAS PARA OS DESENVOLVEDORES)

Qualquer manutenção ou evolução futura da Fase I ou início da Fase II **DEVE** respeitar estritamente estas 5 travas arquiteturais homologadas:

1. **Trava do Modelo Oficial (`gemini-3-flash-preview`):**
   - Todos os agentes (`EditheAgent.ts`, `GenesisAI.ts`, `FiscalAgent.ts`, `SearchAgent.ts`, `WritingAgent.ts`) utilizam `gemini-3-flash-preview`. **Nunca** substituir o identificador deste modelo sem ordem explícita de arquitetura.
2. **Trava da Linha Única no `GenesisAI.nameStructure`:**
   - **Jamais** remover a instrução do prompt que obriga o retorno do número do capítulo e do título na **mesma linha** (`"2 TÍTULO PRINCIPAL: subtítulo"`). Remover essa trava faz o LLM quebrar linhas após os algarismos e inutiliza o parser do sumário.
3. **Trava do Algoritmo Anti-Gêmeos em `AcademicEngine.repaginate`:**
   - **Jamais** substituir ou complicar o cálculo de variação baseado em hash determinístico (`seed(ch.title) % 2`). Ele já resolve o problema de capítulos gêmeos de forma pura, idempotente e sem flicker visual.
4. **Trava da Validação em 3 Camadas da Edithe (`EditheRecordItem`):**
   - **Jamais** sobrescrever `textoOriginal` nem preencher `confirmadoAluno` automaticamente antes da manifestação explícita do estudante no turno subsequente.
5. **Trava Anti-Loading Infinito e `LOADING...` Contextual:**
   - Todo disparo assíncrono em botões de ação (`#btn-gen-sumario`, `#btn-ideas-deep`, envios da Edithe) deve estar protegido por `try / catch / finally` restaurando a UI em caso de falha, e o aviso `LOADING...` da Edithe deve continuar aparecendo **exclusivamente** no ambiente ativo onde o aluno interagiu (`central` vs `chat`).
