# REGISTRO FORMAL DE AUDITORIA E CORREÇÃO — DIV-001

**Status:** Correção aceita **exclusivamente no escopo analisado da DIV-001**.  
**Escopo e Limite de Validade:** Esta aceitação restringe-se estritamente aos pontos diagnosticados, implementados e verificados na `DIV-001` (incluindo os ajustes `DIV-001.A` e `DIV-001.B`). **Não amplia significado, cobertura nem aprovação** para a `DIV-002`, `DIV-011` ou quaisquer outras divergências do sistema.

---

## 1. DIAGNÓSTICO PRESERVADO

### 1.1 Núcleo da `DIV-001`
- Antes da correção, o fluxo de estruturação do sumário em `index.tsx` acionava incondicionalmente `GenesisAI.generateMatriz(course, theme, mockCitations)`, descartando a base metodológica construída e confirmada pelo aluno na Jornada EDITHE (`state.editheSession.consolidatedBase`: `problemaPesquisa`, `objetivoGeral` e `objetivosEspecificos`).
- Não havia distinção arquitetural em três vias entre:
  1. **Jornada EDITHE sincronizada e confirmada** (que deve reutilizar literalmente `1:1` a base confirmada, com `0` chamadas a `generateMatriz`);
  2. **Entrada direta** (sem vestígio de jornada na EDITHE, onde `generateMatriz` permanece aplicável);
  3. **Jornada EDITHE incompleta, desatualizada ou com pendência de revisão** (que deve ser retida para revisão preservando o histórico, jamais caindo silenciosamente no caminho direto).
- O vínculo não podia depender de um booleano simples: alterações posteriores de curso, edição manual de título, mutações na base sem nova confirmação ou restaurações de rascunho/biblioteca exigiam verificação composta de todas as condições simultaneamente.

### 1.2 Ponto Remanescente `DIV-001.A` (Identificado na Conferência do Chat)
- Na reconciliação de sessões legadas (`hasVerifiableLegacyBaseCorrespondence`), o uso inicial de `.includes(...)` aceitava indevidamente:
  1. Inversão da ordem dos objetivos específicos em relação ao registro confirmado;
  2. Objetivo específico reduzido a uma *substring* do texto confirmado em `session.records`.
- Sem comprovação estruturada, integral e ordenada (`1:1` por índice e igualdade estrita), dados antigos não podem ter confirmação histórica presumida e devem ser encaminhados à revisão (`EDITHE_REVISAO` / `BASE_LEGADO_SEM_CORRESPONDENCIA`).

### 1.3 Ponto Remanescente `DIV-001.B` (Identificado na Conferência do Chat)
- Uma mutação concorrente na base (por exemplo, alteração de `objetivoGeral` durante a execução assíncrona de `auditMatriz`) permitia que a execução referente à versão anterior concluísse com `SUCCESS`, gravando `sumarioReady = true` e `structureValidated = true`, mesmo com `evaluateEditheLink` já apontando revisão pendente.
- Adicionalmente, o botão principal de ação não podia utilizar flags residuais (`sumarioReady` / `structureValidated`) de uma execução anterior para avançar quando houvesse revisão pendente ou divergência em relação à matriz ativa.

---

## 2. ALTERAÇÕES REALIZADAS

1. **`src/logic/EditheMatrixBridge.ts` (Módulo de Ponte e Guarda de Sincronia):**
   - Implementação do estado composto de vínculo (`EditheLinkState`), `computeBaseFingerprint`, `evaluateEditheLink` e roteamento determinístico em 3 ramos (`executeSummaryStructurePipeline`):
     - `EDITHE_SINCRONIZADO`: cópia literal `1:1` de `problemaPesquisa`, `objetivoGeral` e `objetivosEspecificos` via `buildMatrizFromConfirmedBase` (`matrizOrigem = 'EDITHE_CONFIRMADA'`), com **zero** chamadas a `generateMatriz`.
     - `CAMINHO_DIRETO`: entrada sem traço de jornada EDITHE, mantendo `generateMatriz` (`matrizOrigem = 'CAMINHO_DIRETO'`).
     - `EDITHE_REVISAO`: bloqueio preventivo (`BLOCKED_FOR_REVIEW`) sem *fallback* silencioso e sem perda de histórico, cobrindo curso divergente, título editado pendente de confirmação, base incompleta/alterada, incompatibilidade apontada pelo `FiscalAgent` (sem truncar nem inventar objetivos; discussão da faixa mantida fora deste escopo, na `DIV-011`) e dados legados sem correspondência verificável.
   - **Correção `DIV-001.A`:** Substituição de `.includes(...)` por `extractOrderedLegacySpecificObjectives` com exigência de separadores estruturados inequívocos, mesma cardinalidade e igualdade literal estrita (`===`) índice a índice na mesma ordem.
   - **Correção `DIV-001.B`:** Controle de corrida por execução (`activePipelineRuns` + `executionSnapshot` imutável + `checkExecutionGuard` em todas as fronteiras assíncronas, incluindo pós-`auditMatriz` e pós-`nameStructure`), *commit* atômico apenas se o contexto final permanecer idêntico ao snapshot inicial, retorno `STALE_EXECUTION_ABORTED` / `BLOCKED_FOR_REVIEW` com limpeza de `sumarioReady` e `structureValidated`, e função `canAdvanceWithValidatedSummary(state)` para bloquear avanço com flags antigas.
2. **`index.tsx` (Integração de Fluxo e UI):**
   - Integração do `EditheMatrixBridge` no ciclo de confirmação da EDITHE, seleção dos 10 temas, restauração de rascunho/biblioteca, painel de pendências de revisão (com confirmação explícita de título editado — mesma pesquisa vs. reabertura de revisão no Passo I — e restauração inline de curso) e blindagem do botão principal e transições de tela via `canAdvanceWithValidatedSummary(this.state)`.
3. **`src/services/GenesisAI.ts` (Preservação na Nomeação da Estrutura):**
   - Inclusão de diretriz explícita de fidelidade estrita à matriz recebida em `nameStructure`, mantendo intactos o modelo `gemini-3-flash-preview` e a trava obrigatória de número + título na mesma linha.
4. **`test_div001.ts` (Suíte Automatizada Dedicada):**
   - Bateria determinística cobrindo os 12 cenários de contrato, condições de autorização e casos `DIV-001.A` / `DIV-001.B`.

---

## 3. REGISTRO SEPARADO DE VERIFICAÇÃO

Conforme determinação de governança, registram-se separadamente os testes executados no ambiente do **Builder** e a **conferência técnica realizada no chat**.

### 3.1 Testes Executados no Builder (Ambiente Local / Automatizado)

- **Comandos executados no Builder:**
  - `npx --no-install tsx test_div001.ts` → **12/12 cenários aprovados** (código de saída `0`).
  - Verificação estática TypeScript (`lint_applet` / `tsc --noEmit`) → **0 erros**.
  - Compilação do pacote da aplicação (`compile_applet` / `vite build`) → **concluída com sucesso**.
- **Cobertura dos 12 cenários executados em `test_div001.ts`:**
  1. `CENARIO-1`: Ramo 1 (`EDITHE_SINCRONIZADO`) reutiliza `1:1` problema, objetivo geral e objetivos específicos em ordem, com `calls(generateMatriz) = 0` e `matrizOrigem = 'EDITHE_CONFIRMADA'`.
  2. `CENARIO-1B`: Inspeção direta de `GenesisAI.nameStructure` comprovando modelo `gemini-3-flash-preview`, trava de linha única preservada e serialização literal da matriz confirmada no prompt.
  3. `CENARIO-2`: Ramo 2 (`CAMINHO_DIRETO`) sem vínculo EDITHE executa `generateMatriz` (`1` chamada) com `matrizOrigem = 'CAMINHO_DIRETO'`.
  4. `CENARIO-3A`: Ramo 3 (`EDITHE_REVISAO`) retém base não confirmada ou incompleta com `calls(generateMatriz) = 0` e histórico intacto.
  5. `CENARIO-3B`: Edição posterior do título exige decisão explícita (confirmar mesma pesquisa ou reabrir revisão no Passo I preservando base/registros).
  6. `CENARIO-3C`: Reprovação no `FiscalAgent` (ex.: 2 ou 6 objetivos) retém para revisão sem truncar, excluir, inventar objetivos nem regenerar matriz.
  7. `CONDICAO-1`: Vínculo composto — resolver uma pendência (ex.: título ou curso) não apaga outras pendências ativas.
  8. `CONDICAO-2`: Divergência contra `confirmedBaseFingerprint` (edição textual, inversão de ordem ou mutação pré-matriz) bloqueia o processamento antes do estruturador.
  9. `CONDICAO-3-E-3D`: Restauração de dados antigos sem correspondência verificável encaminha à revisão; sessões verificáveis e formato atual são preservados.
  10. `DIV-001.A-1`: Restauração legada rejeita inversão da ordem dos objetivos específicos e registros em texto corrido sem delimitação estruturada.
  11. `DIV-001.A-2`: Restauração legada rejeita objetivo específico reduzido a *substring* do registro confirmado.
  12. `DIV-001.B`: Alteração concorrente de `objetivoGeral` durante `auditMatriz` (com ou sem reconfirmação concorrente V2) impede `SUCCESS` da versão anterior (`sumarioReady = false`, `structureValidated = false`, `calls(nameStructure) = 0`), e `canAdvanceWithValidatedSummary` bloqueia o avanço do botão quando há flags antigas diante de revisão pendente.
- **Limitação registrada dos testes do Builder:** Os testes automatizados do Builder comprovam deterministicamente o roteamento, a supressão de `generateMatriz`, a entrega literal da matriz confirmada ao estruturador e as guardas de estado/concorrência; a fidelidade semântica final dos títulos gerados pelo LLM em produção é distinta da igualdade dos argumentos enviados.

### 3.2 Conferência Realizada no Chat (Auditoria Independente)

1. **Revisão da Proposta Inicial:** Avaliou a proposta conceitual, validou a cópia literal e a contagem de chamadas de `generateMatriz`, corrigiu a referência de caminho para `state.editheSession.consolidatedBase` e exigiu a separação explícita do terceiro caminho (`EDITHE_REVISAO`), a preservação da faixa atual sem alteração automática de objetivos (mantendo a faixa para a `DIV-011`) e o tratamento de edição posterior de título e restauração de sessão.
2. **Autorização Condicionada de Implementação:** Estabeleceu três condições mandatórias (vínculo sincronizado apenas com 100% das condições satisfeitas; comparação com a identificação da base confirmada antes do processamento; não presunção de confirmação histórica sem correspondência verificável na restauração).
3. **Inspeção de Código, Diffs e Execução Real (Rodada de Conferência):** Auditou diretamente `EditheMatrixBridge.ts`, `test_div001.ts`, os trechos alterados de `index.tsx` e `GenesisAI.ts` e a saída dos testes, reproduzindo dois pontos remanescentes (`DIV-001.A` sobre ordem/substring na restauração legada e `DIV-001.B` sobre mutação concorrente durante `auditMatriz` e guarda contra avanço do botão por flags anteriores).
4. **Conferência dos Ajustes Finais e Aceitação Circunscrita:** Verificou os trechos corrigidos de `DIV-001.A` e `DIV-001.B` e a bateria expandida (`12/12`), declarando a **correção da `DIV-001` aceita estritamente no escopo analisado**, sem extrapolação para outras divergências.
