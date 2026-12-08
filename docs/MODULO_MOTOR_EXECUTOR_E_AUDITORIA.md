# ESPECIFICAÇÃO TÉCNICA E FUNCIONAL: MOTOR EXECUTOR E AUDITORIA FISCAL
**Versão:** 1.0  
**Subsistema:** Genesis Pro / Editor Alfa (MPL Engine v1.2)  
**Arquivo de Referência no Frontend:** `index.html` (linhas 495-503) e `index.tsx` (linhas 183-214 e 244-339)  
**Finalidade:** Especificação da orquestração dos agentes, controle de estados do botão principal, auditoria de conformidade e travas de segurança GIC-010.

---

## 1. VISÃO GERAL DO MÓDULO

O módulo do **Motor Executor e Auditoria Fiscal** é o coração operacional da Fase 1. Ele conecta as intenções do aluno aos agentes de Inteligência Artificial e ao motor matemático através de um pipeline rígido de 7 etapas sequenciais.

Componentes da interface:
1. **Botão de Ação Principal (`#btn-gen-sumario`):** Um botão multifuncional com máquina de estados finitos que reflete em tempo real o agente ativo através de cores, ícones e mensagens textuais.
2. **Caixa de Feedback da Auditoria (`#audit-feedback-box`):** Painel expansível que exibe a nota (Score de 0 a 100), o status (*AUDITORIA APROVADA* ou *AUDITORIA REPROVADA*) e o parecer técnico do `FiscalAgent`.

```
┌────────────────────────────────────────────────────────┐
│ [BOTÃO EXECUTOR] 🚀 PROCESSAR ESTRUTURA               │
├────────────────────────────────────────────────────────┤
│ [FEEDBACK AUDITORIA]                                   │
│ ✔ AUDITORIA APROVADA (SCORE: 100)                      │
│ Matriz Metodológica validada com sucesso (4 objetivos) │
└────────────────────────────────────────────────────────┘
```

---

## 2. A MÁQUINA DE ESTADOS DO BOTÃO PRINCIPAL

O método `setButtonState(state, msg)` gerencia os estados visuais para garantir que o aluno nunca fique desorientado ou diante de um loading infinito:

| Estado Lógico | Cor de Fundo | Cor da Sombra/Borda | Ícone | Mensagem Típica |
| :--- | :--- | :--- | :--- | :--- |
| **`search`** | Azul Marinho (`var(--g-header)`) | `#020617` | `fas fa-book-open` | `SEARCH AGENT: COLETANDO CITAÇÕES...` |
| **`loading`** | Verde Esmeralda (`var(--g-success)`) | `#059669` | `fas fa-sync fa-spin` | `GENESIS AI: FUNDAÇÃO METODOLÓGICA...` |
| **`audit`** | Amarelo Dourado (`var(--g-gold)`) | `#b45309` | `fas fa-search` | `AUDITORIA FISCAL (ANÁLISE)...` |
| **`error`** | Vermelho (`var(--g-error)`) | `#b91c1c` | `fas fa-times-circle` | `REPROVADO PELO FISCAL` ou `ERRO DE SISTEMA` |
| **`ready`** | Azul Royal (`var(--g-accent)`) | `#1d4ed8` | `fas fa-check-double` | `CONFIRMAR E CONTINUAR` |

---

## 3. O PIPELINE SEQUENCIAL DE 7 ETAPAS (A LINHA DE MONTAGEM)

Ao clicar no botão habilitado, o sistema executa o seguinte fluxo síncrono e contratual:

```
[Clique em PROCESSAR ESTRUTURA]
             │
             ▼
[1º Passo: SearchAgent] ────> Coleta a matéria-prima (Citações científicas iniciais)
             │
             ▼
[2º Passo: GenesisAI] ──────> Gera Matriz Metodológica (1 Problema, 1 Objetivo Geral, 3-5 Específicos)
             │
             ▼
[3º Passo: FiscalAgent] ────> AUDITORIA: Valida regra de 3 a 5 objetivos e Blacklist
             │                   ├── Se INDEFERIDO ─> [Exibe Alerta Vermelho e Aborta o Processo]
             │                   └── Se DEFERIDO ───> [Exibe Alerta Verde com Score e Avança]
             ▼
[4º Passo: AcademicEngine] ─> Calcula orçamento de páginas (P = I + D + C)
             │
             ▼
[5º Passo: AcademicEngine] ─> Fatiamento TSAC: calcula número de subcapítulos teóricos
             │
             ▼
[6º Passo: GenesisAI] ──────> Nomeia a estrutura com regras anti-gêmeos e formato ABNT
             │
             ▼
[7º Passo: Orchestrator] ───> Aloca as citações na estrutura do sumário (TSAC)
             │
             ▼
[SUCESSO TOTAL] ────────────> sumarioReady = true, structureValidated = true
                              Botão vira "CONFIRMAR E CONTINUAR"
```

### 3.1 Detalhamento de Cada Passo do Pipeline:

#### **Passo 1: SearchAgent (Coleta de Citações Base)**
* **Ação:** Coleta de 5 a 8 citações teóricas associadas ao tema e curso para servir de esteio científico.

#### **Passo 2: GenesisAI (Fundação Metodológica)**
* **Prompt:** `generateMatriz(course, theme, citations)`.
* **Regra Rígida:** Deve retornar 1 Problema de Pesquisa, 1 Objetivo Geral e estritamente entre 3 e 5 Objetivos Específicos em formato JSON estruturado.

#### **Passo 3: FiscalAgent (Auditoria da Fundação)**
* **Critério de Bloqueio:** Se a quantidade de objetivos específicos for menor que 3 ou maior que 5, o status é forçado para `INDEFERIDO` com nota zero.
* **Critério de Linguagem:** O tema e títulos são checados contra a lista de palavras informais/coloquiais (`FORBIDDEN_TERMS_CONTEXT`).
* **Se Aprovado:** Emite nota 100 e parecer positivo, liberando a continuação do pipeline.

#### **Passos 4 e 5: AcademicEngine (Cálculos de Engenharia)**
* Define as páginas reservadas da Introdução (~8,5%) e Conclusão (~7%), e divide o miolo em subcapítulos teóricos com blocos médios de 1,5 laudas.

#### **Passo 6: GenesisAI (Nomeação da Estrutura)**
* **Prompt:** `nameStructure(matriz, numSubcapitulos)`.
* **Regras Mandatórias de Prompt:**
  1. Cada item em uma ÚNICA linha, contendo número e título (ex: `2 TÍTULO PRINCIPAL: subtítulo`);
  2. Introdução sempre como Capítulo 1; Conclusão como último capítulo numerado; Referências sem numeração no final;
  3. Formato Caixa Alta antes dos dois pontos e minúsculo depois dos dois pontos.

#### **Passo 7: Orchestrator (Alocação de Citações)**
* Aloca as citações nos capítulos teóricos correspondentes, consolidando o objeto de estado `sumario`.

---

## 4. DIRETRIZES DE BACKEND

Ao transicionar esta orquestração para rotas de servidor (Node.js/Express):
1. Cada etapa deve ser envelopada em blocos `try/catch` com logs de telemetria estruturados.
2. Se o `FiscalAgent` indeferir a matriz, o backend deve retornar imediatamente o feedback descritivo com HTTP 422, impedindo o gasto indevido de tokens de nomeação dos capítulos.
3. O payload final retornado à interface deve conter o texto do sumário higienizado, a matriz aprovada e o relatório de auditoria fiscal.

---
**Fim do Documento.**
