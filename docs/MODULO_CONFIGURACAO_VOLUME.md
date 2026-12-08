# ESPECIFICAÇÃO TÉCNICA E FUNCIONAL: CONFIGURAÇÃO DE VOLUME E MOTOR MATEMÁTICO
**Versão:** 1.0  
**Subsistema:** Genesis Pro / Editor Alfa (MPL Engine v1.2)  
**Arquivo de Referência no Frontend:** `index.html` (linhas 472-493) e `src/logic/AcademicEngine.ts` (linhas 11-50)  
**Finalidade:** Especificação da arquitetura matemática da paginação, fatiamento de capítulos, proporções percentuais e rendimento de caracteres.

---

## 1. VISÃO GERAL DO MÓDULO

O módulo de **Configuração de Volume** é o terceiro card da barra lateral da tela inicial. Sua finalidade é calcular a densidade do trabalho acadêmico antes da escrita do texto, definindo a meta de laudas físicas, o total estimado de caracteres e a partição matemática dos capítulos teóricos.

O card é composto por:
1. **Contador Dinâmico de Páginas (`#pg-count`):** Mostra o valor atual de **P** selecionado pelo aluno.
2. **Slider Deslizante (`#page-slider`):** Seletor de volume configurado no intervalo do Plano Básico (15 a 22 páginas; limite global de 1 a 120 páginas no motor).
3. **Pílula de Caracteres Totais (`#stat-words`):** Exibe a estimativa global de caracteres com espaços calculada pela fórmula `P * RENDIMENTO_PAG`.
4. **Pílula de Rendimento (`R`):** Valor de referência fixado em **2.300 caracteres por lauda ABNT**.

```
┌────────────────────────────────────────────────────────┐
│               CONFIGURAÇÃO DE VOLUME                   │
├────────────────────────────────────────────────────────┤
│ PÁGINAS (P):                                        22 │
│ [───────────────●────────────────────────────────────] │
├──────────────────────────┬─────────────────────────────┤
│      50.600              │            2300             │
│   Caracteres (C)         │          Rend. (R)          │
└──────────────────────────┴─────────────────────────────┘
```

---

## 2. A FÓRMULA MESTRE DA PAGINAÇÃO: P = I + D + C

O sistema não permite que a Inteligência Artificial decida aleatoriamente em quais páginas os capítulos ficarão. Modelos de linguagem não possuem consciência geométrica de páginas físicas. A paginação é 100% resolvida por fórmulas matemáticas determinísticas dentro do `AcademicEngine.ts`.

A equação fundamental que rege todo o documento é:
$$\mathbf{P = I + D + C}$$

Onde:
* $\mathbf{P}$ = Volume Total de Páginas Físicas do trabalho;
* $\mathbf{I}$ = Volume de Páginas da **Introdução** (Capítulo 1);
* $\mathbf{D}$ = Volume de Páginas do **Desenvolvimento** (Capítulos teóricos centrais);
* $\mathbf{C}$ = Volume de Páginas da **Conclusão / Considerações Finais**.

---

## 3. PROPORÇÕES PERCENTUAIS DOS BLOCOS (FUNÇÃO `calculateVolume`)

No código `src/logic/AcademicEngine.ts`, o particionamento proporcional do trabalho é calculado pelas seguintes regras:

### 3.1 Introdução ($I$): ~8,5% do Total
$$\mathbf{I = \lceil P \times 0.085 \rceil}$$
* Em um TCC de 20 páginas: $\lceil 20 \times 0.085 \rceil = \lceil 1.7 \rceil = \mathbf{2\text{ páginas}}$ (inicia na pág. 1 e encerra na pág. 2).
* Em um TCC de 22 páginas: $\lceil 22 \times 0.085 \rceil = \lceil 1.87 \rceil = \mathbf{2\text{ páginas}}$.

### 3.2 Conclusão ($C$): ~7% do Saldo Restante
$$\mathbf{C = \lceil (P - I) \times 0.07 \rceil}$$
* Em um TCC de 20 páginas: $\lceil (20 - 2) \times 0.07 \rceil = \lceil 1.26 \rceil = \mathbf{2\text{ páginas}}$ (inicia na pág. 19 e encerra na pág. 20).
* Em um TCC de 22 páginas: $\lceil (22 - 2) \times 0.07 \rceil = \lceil 1.4 \rceil = \mathbf{2\text{ páginas}}$ (inicia na pág. 21 e encerra na pág. 22).

### 3.3 Desenvolvimento ($D$): O Saldo dos Capítulos Teóricos
$$\mathbf{D = P - (I + C)}$$
* Em um TCC de 20 páginas: $20 - (2 + 2) = \mathbf{16\text{ páginas}}$ de miolo teórico.
* Em um TCC de 22 páginas: $22 - (2 + 2) = \mathbf{18\text{ páginas}}$ de miolo teórico.

### 3.4 Referências Bibliográficas
* Sempre alocadas imediatamente após o término do trabalho: $\mathbf{P + 1}$.

---

## 4. O FATIAMENTO TSAC (FUNÇÃO `calculateSubchapters`)

Para garantir que o `GenesisAI` não crie capítulos rasos demais nem capítulos inchados, o motor calcula a quantidade exata de subcapítulos teóricos necessários para preencher o miolo do Desenvolvimento:

```typescript
const tsacSizeInPages = 1.5; // Tamanho ideal de um bloco TSAC (45 linhas)
const numSubcapitulos = Math.floor(devPages / tsacSizeInPages);
```

* **Constante TSAC:** Cada subseção de desenvolvimento é projetada para conter aproximadamente **1,5 páginas** (uma média de 45 a 48 linhas de texto acadêmico denso e fundamentado).
* **Fórmula de Fatiamento:** Para um miolo $D = 18$ páginas:
  $$\text{Subcapítulos} = \lfloor 18 / 1.5 \rfloor = \mathbf{12\text{ subcapítulos teóricos}}$$
* Esse número é repassado ao `GenesisAI.nameStructure(matriz, numSubcapitulos)` como meta obrigatória de distribuição de seções secundárias e terciárias.

---

## 5. O ALGORITMO ANTI-GÊMEOS (REMOÇÃO DA SIMETRIA ARTIFICIAL)

Se as páginas fossem divididas puramente de forma aritmética, todos os capítulos teriam o mesmo número de páginas (ex: Cap. 2 com 4 págs, Cap. 3 com 4 págs, Cap. 4 com 4 págs). Em bancas avaliadoras, a simetria perfeita é um sinal claro de geração robótica.

### O Algoritmo Determinístico por Hash do Título:
O sistema varia as páginas somando `0` ou `1` com base no texto do título do capítulo:
```typescript
const seed = (str: string) => {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
    return Math.abs(h);
};

let variation = 0;
if (ch.level === 1) variation = (seed(ch.title) % 2);
```

* **Benefício:** A variação parece orgânica e humana para quem lê o sumário, mas é **100% determinística** (o mesmo sumário gera sempre as mesmas páginas a cada recarregamento, sem a instabilidade de números aleatórios).

---

## 6. DIRETRIZES PARA O BACKEND DO MOTOR

1. O backend deve receber o parâmetro `pages` e validar o intervalo permitido do plano do usuário.
2. O cálculo de volume deve retornar a estrutura de intervalos pronta (`intervals.intro`, `intervals.development`, `intervals.conclusion`) para que o frontend apenas renderize sem discrepâncias.
3. A meta de caracteres (`totalChars`) deve ser utilizada pelo orquestrador de redação para controlar o tamanho dos parágrafos gerados pelo `WritingAgent`.

---
**Fim do Documento.**
