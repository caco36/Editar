# ESPECIFICAÇÃO TÉCNICA E FUNCIONAL: MÓDULO DE IDENTIDADE
**Versão:** 1.0  
**Subsistema:** Genesis Pro / Editor Alfa (MPL Engine v1.2)  
**Finalidade:** Documento de engenharia e modelagem funcional do Módulo de Identidade para ancoragem de regras no Backend e no Motor do Sumário.

---

## 1. VISÃO GERAL DO MÓDULO

O **Módulo de Identidade** constitui o portal de entrada e o ponto de ancoragem ontológica de todo o fluxo de trabalho acadêmico. Ele reside no topo da barra lateral esquerda da tela principal (`view-home`) e atua como a **semente primitiva (seed)** para os agentes de Inteligência Artificial (`GenesisAI`, `SearchAgent`, `FiscalAgent` e `WritingAgent`), para o motor matemático (`AcademicEngine`) e para os templates pré-textuais da ABNT NBR 14724.

O card é composto por **3 Etapas Sequenciais e Complementares**:
1. **Entrada do Curso / Graduação** (`#course-field`);
2. **Seleção da Fonte do Documento** (`#doc-font-select`);
3. **Bifurcação de Ideação Pareto 80/20** (`#btn-ideas-fast` e `#btn-ideas-premium`).

```
┌───────────────────────────────────────────────────────────────────┐
│                      MÓDULO DE IDENTIDADE                         │
├───────────────────────────────────────────────────────────────────┤
│ [ETAPA 1] CURSO / GRADUAÇÃO                                       │
│           Campo de texto livre: define o domínio epistemológico   │
├───────────────────────────────────────────────────────────────────┤
│ [ETAPA 2] FONTE DO DOCUMENTO (ABNT)                               │
│           Seletor exclusivo: Arial ou Times New Roman             │
├───────────────────────────────────────────────────────────────────┤
│ [ETAPA 3] BIFURCAÇÃO DE TEMAS (PARETO 80/20)                      │
│           ├── Botão 1: 10 Temas Rápidos (Grátis via IA)           │
│           └── Botão 2: Análise Profunda (Upsell Premium +R$ 5,00) │
└───────────────────────────────────────────────────────────────────┘
```

---

## 2. ETAPA 1: CURSO / GRADUAÇÃO (A SEMENTE EPISTEMOLÓGICA)

### 2.1 Função e Propósito
O valor inserido no campo `curso` não é apenas um rótulo estético; trata-se do parâmetro contextual obrigatório que calibra a semiótica de todos os prompts do sistema. Um tema isolado sem curso é ambíguo e induz alucinações. O curso define o vocabulário, o método e os periódicos de referência.

### 2.2 Comportamento Reativo no Frontend
* **Elemento DOM:** `<input type="text" id="course-field" class="ws-input" placeholder="Ex: Engenharia de Software">`
* **Evento Monitorado:** `oninput`
* **Lógica Executada a Cada Caractere:**
  1. `this.state.course = this.els.course.value;`
  2. `this.state.sumarioReady = false;` *(Invalidação do sumário gerado anteriormente)*
  3. `this.state.structureValidated = false;` *(Bloqueio de segurança GIC-010)*
  4. `this.update();` *(Reavaliação das condições do botão executor)*
  5. `this.save();` *(Persistência no LocalStorage)*

### 2.3 Regras de Validação no Backend / Motor
* **Comprimento Mínimo:** `course.trim().length > 2`.
* **Sanitização:** O valor deve ser limpo de caracteres especiais de controle antes de ser concatenado aos prompts da IA.
* **Trava Constitucional:** Nenhuma requisição para geração de sumário, matriz metodológica ou ideias pode ser despachada sem a presença de um curso válido.

---

## 3. ETAPA 2: FONTE DO DOCUMENTO (CALIBRAÇÃO TIPOGRÁFICA ABNT)

### 3.1 Norma Regulamentadora
Em estrita conformidade com a **ABNT NBR 14724** e com o **Manual de Normalização da Fiocruz**, um trabalho acadêmico só pode ser redigido em uma das duas famílias tipográficas padronizadas:
* **Arial** (Sem serifa — padrão moderno, maior legibilidade em telas);
* **Times New Roman** (Com serifa — padrão editorial clássico impresso).

### 3.2 Impacto na Engenharia do Motor Acadêmico
A escolha da fonte influencia diretamente a métrica de rendimento de lauda:
* A fonte **Arial 12pt** possui uma largura média de glifo (kerning) aproximadamente **7% a 10% maior** que a **Times New Roman 12pt**.
* Em uma página A4 padrão ABNT (margens 3cm x 2cm, entrelinhas 1.5, recuo de parágrafo 1.25cm):
  * **Arial 12pt:** comporta em média entre 2.100 e 2.300 caracteres com espaço por página cheia (`RENDIMENTO_PAG = 2300`);
  * **Times New Roman 12pt:** comporta em média entre 2.400 e 2.600 caracteres com espaço por página cheia.
* **Diretriz de Backend:** O motor de cálculo de caracteres (`AcademicEngine.calculateVolume`) deve utilizar a variável `docFont` para ajustar dinamicamente o coeficiente de rendimento de caracteres por página (`totalChars = P * rendimentoPorFonte`).

---

## 4. ETAPA 3: BIFURCAÇÃO DE TEMAS (PARETO 80/20)

Esta etapa divide os usuários entre duas jornadas funcionais distintas:

```
                  [Clique em Ideação]
                           │
             ┌─────────────┴─────────────┐
             ▼                           ▼
    [10 Temas Rápidos]           [Análise Profunda]
    (Caminho Grátis: 80%)        (Caminho Premium: 20%)
    - Foco: Velocidade           - Foco: Rigor Metodológico
    - 10 Títulos ABNT            - Título + Problema + Justificativa
    - Formato JSON Array         - Cards estruturados
    - 1 Clique = Injeção         - 1 Clique = Injeção
```

---

### 4.1 Rota A: "10 Temas Rápidos" (Grátis no Combo)

#### **Objetivo:**
Eliminar o bloqueio criativo do aluno entregando 10 opções imediatas que já respeitam a norma do sistema.

#### **Fluxo de Execução:**
1. **Verificação Prévia:** O sistema valida se `this.state.course` existe. Se não existir, interrompe e emite alerta.
2. **Estado de Carregamento:** O botão exibe spinner com a mensagem `"CONSULTANDO..."` e fica desabilitado.
3. **Chamada de IA (`GenesisAI.suggest`):**
   * **Modelo:** `gemini-3-flash-preview`
   * **Temperatura:** `0.3` (rigor semântico com baixa taxa de aleatoriedade)
   * **Contrato de Prompt:**
     ```
     Sugira 10 TEMAS para ${course}. 
     Use formato TÍTULO PRINCIPAL (MAIÚSCULO): subtítulo (minúsculo). 
     Tamanho entre 34-84 chars. 
     Retorne apenas JSON Array.
     ```
   * **Contrato de Saída (JSON Schema):** Array estrito de 10 strings.
4. **Interface do Usuário (Modal `#modal-ideas`):**
   * Abre o modal com os 10 botões;
   * O clique em qualquer tema grava o texto diretamente em `state.theme` e no input `#theme-field`, dispara `this.update()` (acendendo o semáforo verde) e fecha o modal automaticamente.

---

### 4.2 Rota B: "Análise Profunda" (+ R$ 5,00)

#### **Objetivo:**
Atender o aluno que precisa submeter o tema à banca ou orientador antes de redigir. Fornece respaldo metodológico preliminar.

#### **Entregáveis da Estrutura (A Tríade Metodológica):**
Para cada tema gerado, o sistema entrega um objeto composto por:
1. `titulo`: Título completo no formato `TÍTULO PRINCIPAL: subtítulo` (34 a 84 caracteres);
2. `problema`: Pergunta de pesquisa científica clara e delimitada;
3. `justificativa`: Argumento de relevância social, acadêmica ou de mercado;
4. `viabilidade`: Avaliação da existência de acervo bibliográfico (SciELO, Google Scholar, PubMed, livros).

#### **Esquema de Dados (Backend Schema):**
```json
[
  {
    "titulo": "DIREITO AMBIENTAL: Os desafios jurídicos na regulação do crédito de carbono",
    "problema": "Quais são as principais lacunas regulatórias na precificação e fiscalização dos créditos de carbono no Brasil?",
    "justificativa": "Tema de relevância global diante das metas ESG e dos compromissos climáticos internacionais.",
    "viabilidade": "Alta. Ampla literatura recente e legislação emergente disponível para consulta."
  }
]
```

#### **Interface do Usuário:**
* Renderização em cards com cabeçalho destacado, ícones para cada elemento da tríade e botão final: `"ESCOLHER ESTE TEMA"`.
* Ao selecionar, o título é transferido para o formulário principal, acionando a validação em tempo real.

---

## 5. IMPACTO NO MOTOR DO SUMÁRIO (BACKEND INTEGRATION)

Ao migrar a inteligência para um backend dedicado (ex.: microsserviço Node.js / rotas de orquestração), os seguintes contratos devem ser rigorosamente preservados:

1. **Imutabilidade da Trava de Tamanho (34 a 84 caracteres):** O backend deve rejeitar qualquer tema gerado fora desse intervalo antes de enviar a resposta ao frontend.
2. **Obrigação do Pivot (`:`):** Qualquer sugestão sem dois pontos deve ser tratada ou regenerada pela IA antes de chegar ao usuário.
3. **Herança do Curso:** A geração da Matriz Metodológica (`generateMatriz`) e a busca do verbo (`findTheVerbe`) devem receber explicitamente o parâmetro `course` herdado da Etapa 1.

---
**Fim do Documento de Especificação Técnica.**
