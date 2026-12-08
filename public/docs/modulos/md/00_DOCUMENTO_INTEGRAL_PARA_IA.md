# DOSSIÊ INTEGRAL DE ARQUITETURA E ENGENHARIA PARA IA — EDITOR ALFA V10 (MPL v1.2)

> **FINALIDADE DESTE ARQUIVO:** Documento consolidado e autocontido projetado especificamente para ingestão em Modelos de Linguagem (LLMs / Agentes de Engenharia). Contém a Constituição de Regras Pétreas do Projeto, a Convenção Oficial de Codificação Taxonômica (`FASE + MÓDULO + ETAPA + elemento`) e os Módulos Homologados mapeados diretamente a partir do código-fonte real.

---

## PARTE I — CONSTITUIÇÃO E REGRAS PÉTREAS DO PROJETO (`AGENTS.md`)

1. **Idioma Oficial:** Português em todas as interações e documentações técnicas.
2. **Imutabilidade do Modelo Gemini:** Todos os agentes de IA (`GenesisAI.ts`, `FiscalAgent.ts`, `SearchAgent.ts`, `WritingAgent.ts`) e o servidor Express (`server.ts`) operam estritamente com o modelo **`gemini-3-flash-preview`** através da rota interna `POST /api/gemini/generate`. Nunca alterar o nome deste modelo sem ordem explícita.
3. **Trava de Ouro do Sumário (`GenesisAI.nameStructure`):** O prompt de geração de sumário deve manter obrigatoriamente a instrução de retornar número do capítulo e título na **MESMA LINHA** (Ex.: `"2 TÍTULO PRINCIPAL: subtítulo"`), evitando quebra do parser `AcademicEngine.parseChapters`.
4. **Imutabilidade do Algoritmo Anti-Gêmeos (`AcademicEngine.repaginate`):** A distribuição de paginação e quebra de simetria baseada em hash determinístico (`seed(ch.title) % 2`) não deve ser substituída por fórmulas probabilísticas externas.
5. **Resiliência Visual de Estados de Botão:** Nenhum botão assíncrono (`#btn-gen-sumario`, `#btn-ideas-deep`, `#btn-ai-write`) pode permanecer em estado de carregamento infinito; blocos `try / catch / finally` devem refletir falhas visualmente na interface.
6. **Arquitetura Full-Stack Atual:**
   - **Servidor:** `/server.ts` (Express 5 + Vite Middleware em desenvolvimento e arquivos estáticos `dist/` em produção na porta `3000`).
   - **Rota de IA:** `POST /api/gemini/generate` usando `@google/genai` no Node.js com `process.env.GEMINI_API_KEY`.
   - **Cliente HTTP Frontend:** `/src/services/GeminiClient.ts` (`GeminiBrowserClient`), consumido por todos os 4 agentes.

---

## PARTE II — CONVENÇÃO OFICIAL DE CODIFICAÇÃO TAXONÔMICA

Para precisão cirúrgica durante discussões de arquitetura, manutenção e auditoria, cada unidade funcional do sistema é endereçada pelo código composto **`F[n]M[n]E[n]e[n]`**:

| Sigla | Nível Hierárquico | Significado Arquitetural | Exemplo Real (`F1M1E1e1`) |
| :--- | :--- | :--- | :--- |
| **`F`** | **FASE** | Macro-estágio da jornada do usuário (View principal). | `F1` = Fase 1 (`#view-home` — Onboarding & Estrutura) |
| **`M`** | **MÓDULO** | Card funcional ou subsistema autônomo dentro da Fase. | `M1` = Módulo 1 (*Módulo de Identidade*) |
| **`E`** | **ETAPA** | Passo lógico/metodológico interno do Módulo. | `E1` = Etapa 1 (*Domínio do Curso / Graduação*) |
| **`e`** | **elemento** | Componente atômico de interface/DOM e seu estado vinculado. | `e1` = elemento 1 (`input#course-field` + `state.course`) |

---

## PARTE III — UNIDADES DOCUMENTADAS E HOMOLOGADAS

---

### UNIDADE 01: `F1M1E1e1` — CURSO / GRADUAÇÃO (`#course-field`)

- **Código Taxonômico:** `F1M1E1e1`
- **Localização Visual:** Topo da barra lateral esquerda (`aside.ws-sidebar`) na view `#view-home`.
- **Arquivos Principais Envolvidos:**
  - `/index.html` (linhas `422–428`)
  - `/styles.css` (linhas `99–112`)
  - `/index.tsx` (linhas `23`, `57`, `216–221`, `267`, `271`, `275`, `344–370`, `711`, `720`, `770`, `910`, `1121`)
  - `/src/services/StorageService.ts` (linhas `1–33`, `41–49`)
  - `/src/services/GenesisAI.ts` (linhas `10–39`, `81–91`, `93–137`)
  - `/src/services/SearchAgent.ts` (linhas `12–42`, `48–108`, `114–232`)
  - `/src/services/FiscalAgent.ts` (linhas `11–42`, `65–129`)
  - `/src/services/Orchestrator.ts` (linhas `23–43`)
  - `/rag/abnt_norms.ts` (linhas `36–46`) e `/rag/citation_strategy.ts` (linhas `20–24`)

#### 1. Visão Geral e Micro-Etapas Internas
O elemento **`F1M1E1e1`** é a semente primitiva (`state.course`) que contextualiza toda a produção científica do aplicativo. Suas 6 micro-etapas internas são:
1. **Montagem e Cacheamento DOM:** Renderização de `label.field-label` + `input#course-field.ws-input` (`/index.html:427-428`) e cache em `this.els.course` (`/index.tsx:57`).
2. **Hidratação de Persistência:** Leitura de `genesis_master_final_v11` em `StorageService.load()` (`/src/services/StorageService.ts:8-11`) e restauração explícita de DOM via `loadFromLibrary()` (`/index.tsx:1121`).
3. **Captura Reativa (`oninput`):** A cada tecla pressionada, `this.state.course = this.els.course.value` (`/index.tsx:217`).
4. **Revogação de Segurança GIC-010:** Invalida imediatamente `sumarioReady = false` e `structureValidated = false` (`/index.tsx:218-219`), impedindo reaproveitamento cruzado de sumários entre cursos distintos.
5. **Gatekeeping & Persistência:** Aciona `this.update()` (`/index.tsx:220`), avalia `can` (`/index.tsx:910`) e salva em `localStorage` (`/index.tsx:939`).
6. **Propagação Transversal:** Injeta `this.state.course` nos prompts de `GenesisAI`, `SearchAgent`, `FiscalAgent`, `Orchestrator` e na nota protocolar da Folha de Rosto ABNT (`/index.tsx:770`).

#### 2. Dual View: Usuário vs. Máquina
- **Abertura da Home:** Usuário vê caixa branca com placeholder `"Ex: Engenharia de Software"`; Máquina inicializa `state.course = ""` e mantém `#btn-gen-sumario` desabilitado.
- **Digitação `< 3` caracteres:** Usuário digita `"Di"`; Máquina grava `"Di"`, avalia `course.length > 2` como `false` (`L910`) e bloqueia tanto o botão principal quanto o botão `"ANALISAR E SUGERIR TEMAS"` (`course.trim().length < 3` na `L345`, emitindo `alert("Erro: Identifique o curso antes!")`).
- **Digitação `>= 3` caracteres:** Usuário digita `"Direito"`; Máquina libera a Análise Profunda via IA e, caso o tema esteja validado no semáforo verde, ativa `#btn-gen-sumario` (`classe .active`).
- **Edição Pós-Sumário:** Usuário altera o curso após aprovar sumário; Máquina derruba `sumarioReady` e `structureValidated` para `false`, revertendo o botão de `"CONFIRMAR E CONTINUAR"` para `"PROCESSAR ESTRUTURA"`.
- **Preview da Folha de Rosto (Fase 2):** Usuário visualiza o texto institucional de apresentação do TCC; Máquina interpola `${this.state.course || 'Curso'}` na miniatura A4 (`/index.tsx:770`).

#### 3. Matriz 5W1H de Personagens
- **`#course-field` (DOM Input):** Captura string do curso em tempo real (`/index.html:428`) para ancorar o domínio científico.
- **`App` (`index.tsx`):** Controla estado reativo `state.course`, aplica travas GIC-010 (`L216-221`) e governa os gatekeepers (`L345`, `L711`, `L910`).
- **`StorageService` (`StorageService.ts`):** Persiste e recupera `state.course` em `localStorage` (`L5`, `L8-11`, `L45`).
- **`GenesisAI` (`GenesisAI.ts`):** Usa `course` para gerar 3 temas profundos (`suggestDeepThemes`, `L93-137`) e a Matriz Metodológica (`generateMatriz`, `L10-39`).
- **`SearchAgent` (`SearchAgent.ts`):** Filtra o domínio semântico das citações e palavras-chave acadêmicas (`L48`, `L65`, `L114`, `L170`).
- **`FiscalAgent` (`FiscalAgent.ts`):** Audita pertinência temática dos capítulos perante o curso (`L65`, `L85`).
- **`GeminiBrowserClient` + `server.ts`:** Roteia as chamadas com `course` via `POST /api/gemini/generate` usando `gemini-3-flash-preview` no servidor.

#### 4. Regras Lógicas, Fórmulas e Pontos de Atenção para Backend
- **Expressão do Gatekeeper Principal (`L910`):** `can = (status === 'green') && (this.state.course.length > 2 || this.state.theme.toUpperCase() === 'TESTE')`
- **Expressão da Análise Profunda (`L345`):** `bloqueado = !this.state.course || this.state.course.trim().length < 3`
- **Expressão da Auto-Escrita Fase 2 (`L711`):** `bloqueado = !this.state.course`
- **Gaps Reais Mapeados para Evolução Backend/Frontend:**
  1. Padronizar `.trim()` em `/index.tsx:910` (atualmente `course.length > 2` aceita 3 espaços em branco e rejeita siglas de 2 letras como `"TI"`).
  2. Sincronizar `app.els.course.value = app.state.course` dentro de `StorageService.load()` (`/src/services/StorageService.ts:11`) para hidratar visualmente o input após `F5`.
  3. Escapar HTML antes de interpolar `this.state.course` em `#ed-preview-a4` (`/index.tsx:770`) para prevenir quebra de DOM/XSS.
  4. Sanitizar `course` no servidor (`server.ts`) com limite de `2..120` caracteres e regex alfanumérica antes de concatenar nos prompts enviados ao `gemini-3-flash-preview`.
