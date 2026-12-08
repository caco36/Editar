# MÓDULO DE FASES 1 E 2 INTEGRADAS: SUMÁRIO, BUSCA REAL, CHECKLIST TOLERÂNCIA ZERO E RAG ESCALÁVEL

**Sistema:** Editor Alfa / Genesis Pro (MPL Engine v1.2)  
**Escopo Estrito:** Fase 1 (Criação do Sumário) + Fase 2 (Busca, Validação Antifraude, Escore e RAG no Servidor)  
**Status:** Arquitetura Aprovada — Implementação Inicial Isolada no Servidor (Protótipo Escalável)

---

## 1. VISÃO GERAL E RACIONAL DE ECONOMIA

Anteriormente, a criação do Sumário (Fase 1) e a busca/validação de referências e citações (Fase 2) ocorriam de forma separada, exigindo retrabalho de busca ou uso de dados simulados (`mocks`). Com a unificação das **Fases 1 e 2**, realiza-se **uma única varredura real** ancorada no **Tema-E**:

1. **Zero desperdício de tokens de IA:** Toda a busca externa, auditoria antifraude, verificação de vigência de leis e cálculo de escore de 0 a 100 rodam em **código puro no servidor** (0 chamadas de IA).
2. **IA restrita ao papel linguístico e metodológico (EDITHE e GenesisAI):** A EDITHE permanece responsável pela gramática do português (`TÍTULO EM MAIÚSCULO: subtítulo em minúsculo`, trava de 34 a 84 caracteres, siglas, Problema, Objetivo Geral e Objetivos Específicos), derivando os **10 temas-filho** já com base nas obras reais validadas.
3. **Preparação direta para o "S" do TSAC (futura Fase 3):** Cada obra aprovada já gera fichas de citação prontas (ABNT NBR 6023 + NBR 10520) para sustentar os parágrafos TSAC na etapa futura de escrita.

---

## 2. FLUXO INTEGRADO DE 7 ETAPAS (DO TEMA-E AO SUMÁRIO)

1. **Etapa 1 — Geração do Tema-E (EDITHE):** O aluno informa curso/ideia inicial e a EDITHE estrutura o **Tema-E** com Problema de Pesquisa, Objetivo Geral e Objetivos Específicos.
2. **Etapa 2 — Busca Única Integrada (Código Puro — 0 IA):** O servidor consulta **primeiro o RAG interno** (reaproveitamento imediato) e, em paralelo, varre bases científicas e legislativas abertas (**OpenAlex**, **Crossref**, **SciELO** e **LexML Brasil / Câmara / Senado / Planalto**).
3. **Etapa 3 — Checklist "Tolerância Zero" e Carimbo Normativo (Código Puro — 0 IA):** Auditoria binária eliminatória (`1 dado falso em N = descarte total do registro`) e controle estrito de vigência legal. Obras e citações aprovadas alimentam as Gavetas 1 e 2 do RAG.
4. **Etapa 4 — Derivação dos 10 Temas-Filho com Lastro Real (EDITHE):** A EDITHE recebe o Tema-E e o mapa de obras aprovadas para gerar os **10 temas-filho** dentro do mesmo universo bibliográfico real.
5. **Etapa 5 — Cálculo do Escore Real de 0 a 100 (Código Puro — 0 IA):** O motor pontua objetivamente as **11 opções (`Tema-E` + `10 temas-filho`)**. Caso o acervo validado seja insuficiente para sustentar os capítulos, o sistema **avisa o aluno na tela e sugere ajustar o Tema-E** (sem expandir nem inventar fontes silenciosamente).
6. **Etapa 6 — Seleção pelo Aluno e Guarda no Cofre RAG:** O aluno visualiza o **Tema-E no topo + os 10 temas-filho** com seus respectivos escores e escolhe **1**. Os **10 temas não selecionados** são preservados na Gaveta 3 do RAG já vinculados às referências validadas para reutilização em futuros trabalhos.
7. **Etapa 7 — Sumário + Alocação para o "S" do TSAC:** O tema escolhido segue para o motor estrutural (`AcademicEngine` + `GenesisAI`, preservando integralmente a fórmula `P = I + D + C` e paginação anti-gêmeos) com as citações reais alocadas por capítulo/subcapítulo.

---

## 3. CHECKLIST DE VERIFICAÇÃO "TOLERÂNCIA ZERO" (5 TRAVAS)

Regra absoluta de integridade: **se em um corpo de *N* informações de uma referência apenas 1 informação for falsa, divergente ou não verificável, todo o corpo é considerado falso e descartado imediatamente.**

* **Trava 1 — Existência e Resolução Oficial do Identificador:** O DOI, ID SciELO, ISBN ou URN Legislativa deve existir e ser íntegro na base oficial (elimina DOIs e links fantasmas).
* **Trava 2 — Cruzamento Exato dos *N* Campos (Anti-Quimera):** `Título + Autor(es) + Ano + Periódico/Órgão + Identificador` precisam pertencer exatamente ao mesmo registro oficial. Qualquer divergência em 1 único campo descarta toda a obra.
* **Trava 3 — Filtro Anti-Retratação Científica:** Verificação automática de retratação (`is_retracted` no OpenAlex e avisos `update-to` no Crossref). Artigos retratados são eliminados.
* **Trava 4 — Vigência Legal e Normativa (Ex.: Lei 14.133/2021 vs. Lei 8.666/1993):**
  * Leis revogadas ou obras jurídicas baseadas em legislação superada **não são proibidas**, porém **jamais podem ser usadas como base jurídica vigente para responder ao problema de pesquisa**.
  * Recebem obrigatoriamente o selo `[USO EXCLUSIVO COMPARATIVO / INFORMATIVO / ATUALIZAÇÃO — PROIBIDO COMO BASE VIGENTE]`, permitindo uso apenas para comparação histórica, evolução legislativa ou alerta sobre erros de aplicação/atualização.
* **Trava 5 — Fidelidade Textual para o "S" do TSAC:** A ficha de citação só é gerada a partir de resumo oficial ou texto aberto comprovado daquela obra (`DIRETA` apenas quando há trecho literal e página/localizador verificável; `INDIRETA` quando respaldada em resumo oficial sem página literal).

---

## 4. MATRIZ DO ESCORE ACADÊMICO (0 A 100 PONTOS)

1. **Conformidade e Vigência Normativa (20 pontos):** Garante lastro em normas vigentes quando o tema envolve legislação/normatização; fontes meramente comparativas/revogadas nunca pontuam como base vigente.
2. **Prontidão para o "S" do TSAC por Objetivo Específico (30 pontos):** Mede quantos Objetivos Específicos (futuros capítulos do Desenvolvimento) contam com fichas reais de citação primária.
3. **Temporalidade Inteligente — Atualidade vs. Clássicos (20 pontos):** Prioriza obras recentes (**últimos 5 anos**, ou **2 a 3 anos** em áreas de rápida mutação), mas preserva pontuação alta para **Obras Clássicas/Seminais** comprovadas por elevado índice real de citações nas bases científicas, penalizando obras antigas de baixo impacto.
4. **Autoridade do Veículo (15 pontos):** Pontua periódicos revisados por pares (DOI oficial, SciELO, DOAJ) e legislação primária vigente acima de fontes secundárias frágeis.
5. **Densidade de Cobertura Útil (15 pontos):** Volume total de obras validadas aderentes ao recorte específico da opção.

---

## 5. ARQUITETURA MODULAR E ESCALÁVEL DO RAG (3 GAVETAS INICIAIS -> N GAVETAS)

O armazenamento no servidor utiliza um **Registro Escalável de Gavetas (`DrawerRegistry`)**. O protótipo inicia com **3 gavetas fundamentais**, permitindo cadastrar novas gavetas futuras (Gaveta 4, 5, 6... como *Jurisprudência*, *Quarentena de Auditoria*, *Ontologias por Curso*) sem alterar a estrutura existente:

* **Gaveta 1 (`works_validated`) — Acervo de Obras e Normas Validadas:** Referências completas em padrão ABNT NBR 6023, metadados oficiais, contagem de citações, status de vigência normativa e laudo das 5 travas.
* **Gaveta 2 (`tsac_citations`) — Fichas de Citação para o "S" do TSAC:** Citações categorizadas (direta, indireta ou comparativa histórica/normativa), chamada NBR 10520, trava de uso primário vs. comparativo e palavras-chave para alocação nos capítulos.
* **Gaveta 3 (`themes_vault`) — Cofre de Temas-E e Temas-Filho:** Guarda o Tema-E, o tema escolhido pelo aluno e os **10 temas remanescentes** com seus escores e vínculos diretos (`IDs`) com as Gavetas 1 e 2 para reaproveitamento imediato em novos trabalhos.

---

## 6. FRONTEIRA ENTRE MÓDULOS E CÓDIGOS INTOCÁVEIS

* **Preservados integralmente:** Limite de 34–84 caracteres do Título Geral, cálculo `P = I + D + C`, fatiamento TSAC (1,5 página), paginação anti-gêmeos (`AcademicEngine.repaginate`) e trava de linha única no `GenesisAI`.
* **Escopo deste módulo (Fases 1 e 2):** Estrutura do Sumário (amplitude/profundidade de capítulos e subcapítulos) e base referencial validada.
* **Escopo exclusivo do próximo módulo (Fase 3 — Escrita):** Densidade e complexidade textual dos capítulos e redação dos parágrafos TSAC.
