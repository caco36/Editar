# REGISTRO FORMAL DE AUDITORIA E VERIFICAÇÃO TÉCNICA — DIV-002

**Divergência Vinculada:** `DIV-002` — Criação, seleção e entrega das 10 opções de pesquisa derivadas do Tema-E na EDITHE  
**Origem Classificada:** Mudança de requisito (`mudanca_requisito` — não classificada como defeito confirmado de código)  
**Situação Atual:** **Aberta (`Aguardando validação`)** — não encerrada  
**Aceite do Usuário Atual:** **Pendente (`pendente`)** — retificado em `HIST-DIV002-10` com preservação integral do histórico anterior  
**Histórico Auditável:** `HIST-DIV002-01` a `HIST-DIV002-12` (imutável / *append-only*)  
**Última Atualização:** `2026-10-30T20:20:00.000Z`

---

## 1. REGISTRO HISTÓRICO PRESERVADO (`HIST-DIV002-09` — `2026-10-30T15:36:00.000Z`)

Em `HIST-DIV002-09`, havia sido registrado aceite restrito referente ao percurso visual da opção `OPT-01` na interface de conferência do lote preservado (`0` chamadas à IA):

1. **Exame da opção no lote preservado:** visualização integral da `OPT-01` (*"MEDIAÇÃO DOCENTE: superação de dificuldades de leitura na escola pública"*), incluindo descrição da variação, problema de pesquisa, objetivo geral e três objetivos específicos, sem regeneração do lote.
2. **Confirmação explícita na interface:** distinção entre seleção provisória para exame (`OPCAO_NAO_CONFIRMADA`) e confirmação explícita da opção escolhida (`OPT-01`).
3. **Apresentação da matriz escolhida:** exibição literal (`1:1`) da `MatrizMetodologica` resultante da `OPT-01`:
   - **Tema/Título:** `MEDIAÇÃO DOCENTE: superação de dificuldades de leitura na escola pública`
   - **Problema:** `Como a mediação docente pode auxiliar na superação de dificuldades de leitura em escolas públicas?`
   - **Objetivo geral:** `Analisar o papel da mediação docente na superação de dificuldades de leitura nos anos iniciais.`
   - **Objetivos específicos (em ordem):**
     1. `Definir os conceitos de mediação e alfabetização na perspectiva pedagógica`
     2. `Identificar dificuldades de leitura recorrentes no contexto da escola pública`
     3. `Discutir práticas mediadoras eficazes para o desenvolvimento da autonomia leitora`
4. **Preservação separada do `Tema-E` original:** manutenção separada, visível e intacta da base consolidada original (`consolidatedBase`: *"Práticas de mediação docente frente às dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais"*, `fp1:67941cdb:...`).

---

## 2. RETIFICAÇÃO DE ACEITE E VERIFICAÇÃO TÉCNICA DO FLUXO (`HIST-DIV002-10` — `2026-10-30T16:10:00.000Z`)

1. **Retificação formal do status de aceite (`validacao.aceiteUsuario = 'pendente'`):**
   - O usuário esclareceu que **somente poderá avaliar o resultado utilizando o fluxo completo** e que seus *"OK"* anteriores **não constituem aceite técnico**.
   - Em cumprimento estrito, o campo `validacao.aceiteUsuario.status` permanece **`pendente`**, mantendo-se `HIST-DIV002-09` e todos os registros anteriores (`HIST-DIV002-01` a `HIST-DIV002-08`) integralmente preservados no histórico.

2. **Verificação local da integração com o pipeline normal (`DET-13` + `DIV-001` `12/12`, `0` chamadas à IA):**
   - Comprovou-se localmente que opções não selecionadas ou em seleção provisória ficam retidas (`OPCAO_NAO_CONFIRMADA`), enquanto a opção confirmada entrega literalmente (`1:1`) `titulo`, `problema`, `objetivoGeral` e `objetivosEspecificos` ao `GenesisAI.nameStructure`, com `0` chamadas a `GenesisAI.generateMatriz` e `Tema-E` intacto.

---

## 3. EXECUÇÃO REAL ÚNICA DO SUMÁRIO DA `OPT-01` (`HIST-DIV002-11` / `EV-DIV002-10` — `2026-10-30T17:16:37.000Z`)

1. **Liberação controlada do sumário sem regenerar as 10 opções:**
   - Foi executado em etapa específica o fluxo de sumário com cliente estrito (`GeminiBrowserClient` com `strictSingleAttempt: true` -> cabeçalho `x-div002-strict-test-mode: 1` e `maxRequests: 1`), mantendo bloqueada a regeneração das 10 opções (`handleGenerate10ThemesFromEdithe` + `#eh-btn-gen10-central` desabilitado). Validado deterministicamente em `DET-14`.

2. **Execução única controlada (`GenesisAI.nameStructure`) e artefato sanitizado (`artifacts/div002_opt01_sumario_evidence.json`):**
   - **Opção confirmada:** `OPT-01` (correspondência literal `1:1` de `tema`, `problema`, `objetivo_geral` e `objetivos_especificos` verificada).
   - **`Tema-E` original e lote preservado:** 100% intactos (`SHA-256` de `artifacts/div002_v6_sem02_evidence.json` inalterado: `1248fbaa399b12b83deada8290bda554fdb3daeda724640228f4c6d8f92f2a51`).
   - **`GenesisAI.generateMatriz`:** `0` execuções.
   - **Provedor e consumo:** modelo solicitado e efetivo `gemini-3-flash-preview`, `1/1` requisição HTTP, `1/1` tentativa interna ao provedor (`58.951 ms`, `finishReason: STOP`), `fromServerCache: false`, sem fallback e sem repetição automática.
   - **Aviso expresso sobre citações:** as citações coletadas por `SearchAgent.mockCollectCitations` e alocadas por `Orchestrator.allocateCitations` **continuam simuladas (`MOCK` local)**; este teste **não valida busca bibliográfica real**.

3. **Síntese da análise de cobertura e justificativa do sumário gerado (19 itens / 22 páginas):**
   - **Cobertura dos objetivos específicos:** os 3 objetivos específicos da `OPT-01` possuem capítulos primários correspondentes na ordem exata (`Cap. 2` -> `OE1`; `Cap. 3` -> `OE2`; `Cap. 4` -> `OE3`), não havendo objetivo totalmente descoberto, mas o `OE2` apresentou subdetalhamento interno nas subseções do `Cap. 3` (restritas a `3.1` barreiras gerais no aprendizado e `3.1.1` fatores socioeconômicos, sem discriminar tipos pedagógicos/linguísticos recorrentes de dificuldades de leitura).
   - **Seções sem justificativa na base escolhida (`OPT-01`):** `4.1.2 TECNOLOGIA NA ESCOLA: recursos para o engajamento` e `4.2.2 FORMAÇÃO CONTINUADA: o preparo do docente mediador` introduzem recortes temáticos ausentes da `OPT-01`; além disso, `4.1.3 AVALIAÇÃO FORMATIVA: o acompanhamento do progresso`, `2.2 ALFABETIZAÇÃO E LETRAMENTO: processos complementares` e o recorte exclusivo em causas externas em `3.1.1` configuram extrapolações/ampliações parciais não exigidas literalmente pela matriz da `OPT-01`.

---

## 4. PRESERVAÇÃO DAS EVIDÊNCIAS E CONFERÊNCIA INTERATIVA ZERO-IA DAS 10 OPÇÕES (`HIST-DIV002-12` — `2026-10-30T20:20:00.000Z`)

1. **Preservação integral das execuções e evidências (`0` novas chamadas à IA):**
   - `artifacts/div002_v6_sem02_evidence.json` (`SHA-256: 1248fbaa399b12b83deada8290bda554fdb3daeda724640228f4c6d8f92f2a51`);
   - `artifacts/div002_opt01_sumario_evidence.json` (`SHA-256: aebdf880b83632ae713466ffe38ac7c15d1f9741881640f732088f08aaa4c531`).
2. **Disponibilização das 10 opções na interface de teste sem regenerar o lote (`0` chamadas à IA):**
   - Carregamento direto de `OPT-01` a `OPT-10` com bloqueio de regeneração e bloqueio de novas chamadas à IA durante toda a conferência;
   - Observações de precisão sinalizadas explicitamente nos cartões de revisão da **`OPT-03`**, **`OPT-08`** e **`OPT-10`** (`DIV002_V6_PRECISION_OBSERVATIONS`), sem modificação silenciosa de nenhum elemento original;
   - Demonstração lado a lado (`#eh-div002-handoff-demo`) do **`Tema-E` original intacto** (`consolidatedBase`) e da **`MatrizMetodologica` literal (`1:1`)** entregue ao motor após confirmação explícita, com registro automático em `DIV-002` (`EV-DIV002-CONF` / `HIST-DIV002-CONF-*`) mantendo o aceite **pendente**.

---

## 5. PENDÊNCIAS MANTIDAS ABERTAS NA DIV-002

A `DIV-002` permanece aberta (`situacao: aguardando_validacao`, `aceiteUsuario: pendente`) até manifestação do usuário:

1. Conferência pelo usuário das 10 propostas preservadas (`OPT-01` a `OPT-10`, com observações de precisão sinalizadas em `OPT-03`, `OPT-08` e `OPT-10` sem edição silenciosa) e da base que segue ao motor;
2. Avaliação pelo usuário dos critérios e do sumário gerado para a `OPT-01` (`artifacts/div002_opt01_sumario_evidence.json`).


