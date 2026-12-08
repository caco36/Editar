# ESPECIFICAÇÃO TÉCNICA E FUNCIONAL: DELIMITAÇÃO DE TEMA
**Versão:** 1.0  
**Subsistema:** Genesis Pro / Editor Alfa (MPL Engine v1.2)  
**Arquivo de Referência no Frontend:** `index.html` (linhas 458-471) e `index.tsx` (linhas 923-936)  
**Finalidade:** Especificação da validação constitucional do tema, cálculo de caracteres e controle de estados do Semáforo.

---

## 1. VISÃO GERAL DO MÓDULO

O módulo de **Delimitação de Tema** é o segundo card da barra lateral esquerda da tela inicial. Sua função é garantir que a proposta de pesquisa do aluno possua viabilidade acadêmica, profundidade científica e obedeça rigorosamente aos limites espaciais da folha A4 conforme as normas ABNT NBR 14724 e Fiocruz.

O card é composto por:
1. **Rótulo de Instrução Normativa:** `TÍTULO PRINCIPAL : SUBTEMA`
2. **Campo de Entrada Textual (`#theme-field`):** Onde o tema é digitado ou injetado via modal de ideias.
3. **Semáforo Reativo em Tempo Real (`#theme-semaphore` e `#semaphore-msg`):** Componente visual de auditoria instantânea com 4 estados de cores e mensagens diretivas.

```
┌────────────────────────────────────────────────────────┐
│                 DELIMITAÇÃO DE TEMA                    │
├────────────────────────────────────────────────────────┤
│ Rótulo: TÍTULO PRINCIPAL : SUBTEMA                     │
│ Campo: [ TÍTULO : Subtítulo detalhado                ] │
├────────────────────────────────────────────────────────┤
│ [SEMÁFORO] ● ENGINE EM STANDBY / CONSTITUIÇÃO VALIDADA │
└────────────────────────────────────────────────────────┘
```

---

## 2. A MATEMÁTICA CONSTITUCIONAL: LIMITES DE 34 A 84 CARACTERES

No arquivo `src/logic/AcademicEngine.ts`, o sistema estabelece duas constantes constitucionais:
```typescript
export const TEMA_MIN = 34;
export const TEMA_MAX = 84;
```

### 2.1 Por que o Limite Mínimo é 34 Caracteres? (A Síndrome do Tema Genérico)
* **Critério Científico:** Na pesquisa acadêmica, temas excessivamente curtos (ex.: *"Educação Inclusiva"*, 18 caracteres; *"Inteligência Artificial"*, 25 caracteres) indicam ausência de recorte temático e impossibilidade de defesa em um trabalho de 15 a 22 páginas.
* **Solução:** O piso de 34 caracteres obriga o aluno a aplicar a **Regra do Pivot**, adicionando uma delimitação de problema, público-alvo ou recorte geográfico/temporal (ex.: *"EDUCAÇÃO INCLUSIVA: Desafios docentes no ensino básico"*, 56 caracteres).

### 2.2 Por que o Limite Máximo é 84 Caracteres? (O Colapso da Capa ABNT)
* **Critério Espacial/Geométrico:** Em uma página A4 padronizada pela ABNT:
  * Margens: 3 cm superior e esquerda; 2 cm inferior e direita;
  * Fonte: Arial ou Times New Roman 12 pt, Caixa Alta e Negrito;
  * Capacidade média por linha: 35 a 40 caracteres.
* **Efeito Cascata:** Um título de até 84 caracteres ocupa no máximo 2 a 3 linhas elegantes. Acima de 84 caracteres (ex.: 120 caracteres), o título quebra em 4 ou 5 linhas. Na **Folha de Rosto**, esse excesso empurra para baixo a nota tipográfica de apresentação do trabalho (recuo de 8 cm), comprimindo a cidade e o ano contra a margem inferior de 2 cm e violando a ABNT.

---

## 3. A REGRA DO PIVOT (O CARACTERE DIVISOR `:`)

O sistema exige formalmente a inclusão do caractere **dois pontos (`:`)**:
* **Antes dos dois pontos (Âncora Geral):** Deve conter o macrotema do trabalho, preferencialmente grafado em letras MAIÚSCULAS.
* **Depois dos dois pontos (Pivot Delimitador):** Deve conter o subtítulo em minúsculo, especificando a aplicação, o estudo de caso ou o método.
* **Validação Lógica:** `const hasColon = this.state.theme.includes(':');`. Se o tema tiver comprimento válido mas não contiver `:`, o sistema bloqueia o avanço.

---

## 4. O SEMÁFORO REATIVO: OS 4 ESTADOS VISUAIS

A cada caractere inserido no input `#theme-field`, o método reativo `update()` avalia o texto e atualiza as classes CSS e o texto explicativo:

| Estado | Classe CSS | Cor da Borda/Fundo | Mensagem no Semáforo | Regra Lógica Aplicada | Efeito no Botão Principal |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Standby** | `sem-none` | Cinza / Neutro | `ENGINE EM STANDBY` | `theme.length === 0` | Desabilitado (`disabled = true`) |
| **Alerta (Curto)** | `sem-yellow` | Amarelo Dourado | `TEMA MUITO CURTO (X)` | `len > 0 && len < 34` | Desabilitado (`disabled = true`) |
| **Bloqueio (Longo)** | `sem-red` | Vermelho | `TEMA MUITO LONGO (X)` | `len > 84` | Desabilitado (`disabled = true`) |
| **Bloqueio (Sem Pivot)** | `sem-red` | Vermelho | `FALTA SUBTEMA (:)` | `34 <= len <= 84 && !hasColon` | Desabilitado (`disabled = true`) |
| **Aprovado** | `sem-green` | Verde Esmeralda | `CONSTITUIÇÃO VALIDADA` | `34 <= len <= 84 && hasColon` | **Liberado** (se curso > 2 caracteres) |

### 4.1 O Atalho de Engenharia (`TESTE`)
Para fins de depuração rápida no frontend, se o aluno digitar exatamente `TESTE`:
* `status = 'green'`;
* `msg = 'MODO DE TESTE ATIVADO'`;
* O botão principal é liberado imediatamente, permitindo testar o fluxo sem consumir a API externa.

---

## 5. REQUISITOS PARA O BACKEND DO MOTOR

Ao processar a estrutura no backend, os seguintes contratos devem ser validados:
1. Rejeição com HTTP 422 caso a string do tema enviada pela requisição não possua entre 34 e 84 caracteres ou não possua `:`.
2. A sanitização no backend deve remover quebras de linha (`\n`) indevidas dentro do tema para proteger a diagramação das folhas pré-textuais.
3. Preservação do tema no payload de sessão para que os agentes de auditoria (`FiscalAgent`) usem o texto do tema como chave de cruzamento com a blacklist de termos coloquiais.

---
**Fim do Documento.**
