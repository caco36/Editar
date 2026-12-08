# ESPECIFICAÇÃO TÉCNICA E FUNCIONAL: VIEWPORT DO SUMÁRIO E AUTO-CORREÇÃO VISUAL
**Versão:** 1.0  
**Subsistema:** Genesis Pro / Editor Alfa (MPL Engine v1.2)  
**Arquivo de Referência no Frontend:** `index.html` (linhas 520) e `src/logic/AcademicEngine.ts` (linhas 110-188)  
**Finalidade:** Especificação da folha virtual A4, renderização do Sumário ABNT e algoritmo de auto-correção geométrica via CSS Grid.

---

## 1. VISÃO GERAL DO MÓDULO

O **Viewport do Sumário** ocupa o painel central da tela inicial (`.ws-viewport` / `#document-preview`). Sua função é exibir uma representação fiel e em tempo real de uma folha A4 com o Sumário diagramado estritamente pelas normas ABNT NBR 6027 e Fiocruz.

Quando nenhum sumário foi gerado ainda, o viewport exibe o selo de prontidão do motor:
`[Ícone de Escudo] MPL ENGINE READY`.

Assim que a estrutura é processada, a folha virtual A4 (`.ws-a4`) é renderizada com:
1. O cabeçalho centralizado em Caixa Alta e Negrito: `SUMÁRIO`;
2. A listagem de capítulos de Nível 1, Nível 2 e Nível 3;
3. As linhas-guias pontilhadas de preenchimento (`leader dots`);
4. O alinhamento dos números de página à direita.

```
┌────────────────────────────────────────────────────────────────┐
│                          SUMÁRIO                               │
│                                                                │
│ 1 INTRODUÇÃO ............................................... 1 │
│ 2 FORMAÇÃO DOCENTE NO BRASIL: marcos históricos ............ 3 │
│   2.1 A legislação educacional pós-LDB ..................... 5 │
│   2.2 O cotidiano escolar e suas contradições .............. 8 │
│ 3 PRÁTICAS PEDAGÓGICAS E INCLUSÃO ......................... 11 │
│ 4 CONSIDERAÇÕES FINAIS .................................... 19 │
│ REFERÊNCIAS ............................................... 21 │
└────────────────────────────────────────────────────────────────┘
```

---

## 2. A TIPOGRAFIA POR NÍVEL HIERÁRQUICO (QUADRO 17 FIOCRUZ)

A função `AcademicEngine.getSectionStyle(level)` aplica estilos tipográficos diferenciados para cada profundidade do sumário:

* **Nível 1 (Capítulo Primário - Ex: `1 INTRODUÇÃO`):**
  * Letras MAIÚSCULAS e **Negrito** (`12pt`).
* **Nível 2 (Capítulo Secundário - Ex: `2.1 TÍTULO`):**
  * Letras MAIÚSCULAS e fonte normal/sem negrito (`12pt`).
* **Nível 3 (Capítulo Terciário - Ex: `2.1.1 Subtítulo`):**
  * Letras em Caixa Baixa (apenas a primeira maiúscula) e **Negrito** (`12pt`).
* **Nível 4 (Capítulo Quaternário):**
  * Letras em Caixa Baixa e fonte normal (`12pt`).
* **Nível 5 (Capítulo Quinário):**
  * Letras em Caixa Baixa e *Itálico* (`12pt`).
* **Referências (Nível 0):**
  * Alinhadas sem numeração, em Caixa Alta e peso normal.

---

## 3. O SEGREDO DO SUMÁRIO INDESTRUTÍVEL (CSS GRID AUTO-CORRETOR)

### 3.1 O Problema da IA
Modelos de linguagem frequentemente geram títulos acadêmicos extensos (ex.: *"2 ADAPTAÇÃO METODOLÓGICA: o cotidiano da educação inclusiva e os desafios na rede pública de ensino"*). Em diagramação tradicional (HTML puro ou tabela), um título longo quebra a linha e empurra os pontilhados e o número da página para baixo, desintegrando o padrão ABNT.

### 3.2 A Solução de Engenharia no `renderTOC`
O `AcademicEngine.ts` implementa uma estrutura em **CSS Grid de 3 colunas**:

```html
<div style="display:grid; grid-template-columns: 48px 1fr 22px; align-items: end;">
    <!-- Coluna 1: Número da Seção -->
    <div style="align-self:start;">${ch.number}</div>
    
    <!-- Coluna 2: Título e Linha Pontilhada -->
    <div style="position:relative; overflow:hidden; width:100%;">
        <!-- Borda pontilhada no fundo -->
        <div style="position:absolute; bottom:5px; width:100%; border-bottom:1px dotted #000; z-index:1;"></div>
        <!-- Texto com fundo branco por cima da borda -->
        <span style="background:#fff; position:relative; z-index:2; padding-right:2px;">
            ${displayTitle}
        </span>
    </div>

    <!-- Coluna 3: Número da Página -->
    <div style="align-self:end; background:#fff; position:relative; z-index:2;">${ch.page}</div>
</div>
```

### 3.3 A Mecânica da Auto-Correção:
1. **Coluna 1 (`48px`):** Reserva espaço fixo para a numeração progressiva (ex: `1`, `2.1`, `2.1.1`).
2. **Coluna 2 (`1fr`):** Ocupa todo o espaço horizontal disponível. A linha pontilhada é desenhada de ponta a ponta na base (`bottom: 5px; z-index: 1`).
3. **A Máscara Branca:** O texto do título fica dentro de um `span` com fundo branco e `z-index: 2` (camada superior). Se o título quebrar para a 2ª ou 3ª linha, o fundo branco **cobre e oculta os pontilhados nas linhas superiores**.
4. **Alinhamento Perfeito:** Os pontilhados só aparecem no espaço livre que sobra na **última linha** do título. O número da página (`align-self: end`) fica perfeitamente travado na margem direita, alinhado à última linha do texto.

---

## 4. DIRETRIZES DE BACKEND E EXPORTAÇÃO (PDF / DOCX)

Ao converter o sumário para renderização no backend ou exportação:
1. Em motores de PDF (ex: Puppeteer / Weasyprint), essa estrutura de CSS Grid com máscara de fundo preserva 100% da geometria ABNT sem necessidade de scripts de corte de texto.
2. Em exportadores DOCX (ex: `docx-js`), deve ser utilizado o elemento nativo de tabulação com preenchimento pontilhado (`w:tab w:leader="dot"`), garantindo que o Word nativo respeite a mesma regra visual.

---
**Fim do Documento.**
