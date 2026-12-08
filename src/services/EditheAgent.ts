import {
    GeminiBrowserClient,
    GeminiInternalAttemptRecord,
    Type,
    redactSensitiveText
} from "./GeminiClient.js";
import { TEMA_MIN, TEMA_MAX, AcademicEngine } from "../logic/AcademicEngine.js";
import {
    computeBaseFingerprint,
    COURSE_MIN_LENGTH_MESSAGE,
    extractConfirmedCourseRecord,
    isCourseAcronymLink,
    isCourseLengthValid,
    normalizeComparableCourse
} from "../logic/EditheMatrixBridge.js";
import { SystemConfig } from "../config/SystemConfig.js";
import type { EditheModule1HandoffRecord } from "../server/rag/RagTypes.js";

export const MODEL = 'gemini-3-flash-preview';
export const EDITHE_THEMES_CACHE_VERSION = 'div002-v6' as const;

/**
 * Registro histórico formal das regras anteriores da DIV-002 expressamente substituídas
 * pela "ATUALIZAÇÃO FUNCIONAL — DIV-002: CRIAÇÃO DAS DEZ OPÇÕES DE PESQUISA" (Seção 3.4).
 */
export interface EditheSupersededRuleRecord {
    ruleId: string;
    previousCacheVersions: string[];
    previousRuleSummary: string;
    replacedBySection: string;
    replacementRuleSummary: string;
}

export const DIV002_SUPERSEDED_RULES_HISTORY: readonly EditheSupersededRuleRecord[] = Object.freeze([
    {
        ruleId: 'DIV002-LEGACY-RULE-01',
        previousCacheVersions: ['div002-v1', 'div002-v2', 'div002-v3', 'div002-v4', 'div002-v5'],
        previousRuleSummary:
            'Exigência de que todas as 10 opções representassem exatamente a mesma pesquisa do Tema-E, com atribuição literal forçada de opt.problema === base.problemaPesquisa e sem variação de objetivos.',
        replacedBySection: 'Seções 1, 4.1–4.3, 5 e 6.4 da Atualização Funcional DIV-002',
        replacementRuleSummary:
            'As 10 opções partem do Tema-E podendo variar o enfoque e, quando necessário, ajustar problema de pesquisa, objetivo geral e objetivos específicos de modo internamente coerente, sem exigir mudanças artificiais quando os elementos originais permanecerem adequados.'
    },
    {
        ruleId: 'DIV002-LEGACY-RULE-02',
        previousCacheVersions: ['div002-v4', 'div002-v5'],
        previousRuleSummary:
            'Exigência cumulativa de que todas as 10 opções repetissem todos os delimitadores e sintagmas compostos do Tema-E no título (incluindo travas específicas como "mediação docente", "dificuldades de leitura", "alfabetização" + "anos iniciais" e "escola pública").',
        replacedBySection: 'Seções 4.6, 6.4, 6.5 e 10.5 da Atualização Funcional DIV-002',
        replacementRuleSummary:
            'Não se exige repetição literal de todos os termos/delimitadores do Tema-E nem bibliotecas universais de palavras de Pedagogia; avaliam-se formato do título (":" e 34–84 caracteres), coerência interna entre título/problema/objetivos e compatibilidade com o contexto acadêmico e restrições confirmadas pelo aluno.'
    }
]);

export type RecordStatus =
    | 'Informado pelo aluno'
    | 'Proposto pela EDITHE'
    | 'Ajustado pela EDITHE'
    | 'Confirmado pelo aluno'
    | 'Dependente de verificação externa'
    | 'Informação desconhecida';

export type VerificationIssueType =
    | 'nenhum'
    | 'escrita_gramatica'
    | 'sentido_conceitual'
    | 'ambiguidade'
    | 'contradicao';

export interface EditheVerificationAlert {
    issueType: VerificationIssueType;
    targetItem: string;
    studentOriginal: string;
    editheCorrection: string;
    explanation: string;
    awaitingConfirmation: boolean;
}

export interface EditheRecordItem {
    item: string;
    textoOriginal: string;     // Camada 1: O que o aluno escreveu (erro / original literal preservado)
    propostaEdithe: string;    // Camada 2: O que a EDITHE identificou e propôs (a correção / interpretação)
    confirmadoAluno: string;   // Camada 3: Corrigido / Confirmado pelo aluno (vazio antes da confirmação!)
    proposta: string;          // Valor ativo de referência pós-decisão
    situacao: RecordStatus;
}

export interface EditheMessage {
    role: 'user' | 'edithe' | 'supervisor';
    text: string;
    simulatedAction?: string;
    proposalHighlight?: string;
    verificationBox?: {
        original: string;
        suggestion: string;
        explanation?: string;
    };
    timestamp: string;
    attachmentName?: string;
}

export interface EditheConsolidatedBase {
    contextoAcademico: string;
    nivelETipo: string;
    temaDelimitado: string;
    problemaPesquisa: string;
    objetivoGeral: string;
    objetivosEspecificos: string[];
    condicoesRestricoes: string;
    pendenciasVerificacao: string;
}

/**
 * Estrutura de opção de pesquisa em `session.generatedThemes10`.
 * Campos adicionais permanecem opcionais na interface base apenas para compatibilidade
 * retroativa com fixtures legadas da DIV-001; toda opção produzida e aceita em `div002-v6`
 * satisfaz integralmente `EditheResearchOption`.
 */
export interface EditheThemeOption {
    id?: string;
    titulo: string;
    descricaoVariacao?: string;
    enfoqueVariacao: string;
    problema: string;
    objetivoGeral?: string;
    objetivosEspecificos?: string[];
    originBaseFingerprint?: string;
    originThemesFingerprint?: string;
    preservaElementosOriginais?: boolean;
    academicScore?: number;
    isMatrixTemaEOption?: boolean;
}

export interface EditheResearchOption extends EditheThemeOption {
    id: string;
    titulo: string;
    descricaoVariacao: string;
    enfoqueVariacao: string;
    problema: string;
    objetivoGeral: string;
    objetivosEspecificos: string[];
    originBaseFingerprint: string;
    originThemesFingerprint: string;
    preservaElementosOriginais: boolean;
}

export interface EditheConfirmedOptionSnapshot {
    optionId: string;
    titulo: string;
    descricaoVariacao: string;
    problema: string;
    objetivoGeral: string;
    objetivosEspecificos: string[];
    originTemaETitle: string;
    originBaseFingerprint: string;
    originThemesFingerprint: string;
    preservaElementosOriginais: boolean;
    confirmedAt: string;
}

export interface EditheAuditCandidateOptionInput {
    id: number;
    optionId?: string;
    titulo: string;
    descricaoVariacao?: string;
    problema?: string;
    objetivoGeral?: string;
    objetivosEspecificos?: string[];
}

export interface EditheOptionLocalValidationResult {
    valid: boolean;
    sanitizedTitle: string;
    preservaElementosOriginais: boolean;
    reason?: string;
}

export type EditheDecisionOrigin = 'model' | 'local_validation';

export interface EditheThemeSemanticAuditItem {
    id: number;
    titulo: string;
    tituloAuditado: string;
    aprovado: boolean;
    motivo: string;
    origin: EditheDecisionOrigin;
}

export interface EditheRejectionSnippetVerificationResult {
    valid: boolean;
    allegedPresentExpressions: string[];
    omittedOrBaseDelimiters: string[];
    missingAllegedExpressions: string[];
    reason?: string;
}

export type EditheTenThemesCallStep =
    | 'generate_initial'
    | 'semantic_audit_initial'
    | 'repair_rejected'
    | 'semantic_audit_repair';

export type EditheTraceStep = EditheTenThemesCallStep | 'semantic_audit_standalone';

export interface EditheAiCallTraceRecord {
    traceId: number;
    step: EditheTraceStep;
    timestamp: string;
    requestedModel: string;
    effectiveModel: string | null;
    fromServerCache: boolean;
    internalAttempts: GeminiInternalAttemptRecord[];
    request: {
        model: string;
        contents: string;
        config: Record<string, unknown>;
    };
    rawResponseText: string | null;
    processedResult: unknown;
    error: string | null;
}

export interface EditheApprovedThemeAuditRecord {
    slotFinal: number;
    optionId: string;
    candidateId: number;
    phase: 'initial_semantic' | 'repair_semantic';
    titulo: string;
    tituloAuditado: string;
    descricaoVariacao: string;
    problema: string;
    objetivoGeral: string;
    objetivosEspecificos: string[];
    preservaElementosOriginais: boolean;
    motivo: string;
    origin: 'model';
}

export interface EditheRejectedThemeAuditRecord {
    candidateId: number | null;
    phase: 'initial_formal' | 'initial_semantic' | 'repair_formal' | 'repair_semantic';
    titulo: string;
    tituloAuditado?: string;
    descricaoVariacao?: string;
    problema?: string;
    objetivoGeral?: string;
    objetivosEspecificos?: string[];
    reason: string;
    origin: EditheDecisionOrigin;
}

export interface EditheTenThemesTelemetry {
    cacheSchemaVersion: typeof EDITHE_THEMES_CACHE_VERSION;
    fromCache: boolean;
    effectiveCourse: string;
    baseFingerprint: string;
    themesGenerationFingerprint: string;
    baseSnapshot: EditheConsolidatedBase;
    recordsSnapshot: EditheRecordItem[];
    supersededRulesHistory: readonly EditheSupersededRuleRecord[];
    totalAiCalls: number;
    calls: Array<{
        step: EditheTenThemesCallStep;
        model: string;
        effectiveModel?: string | null;
        requestedCount: number;
        returnedCount: number;
    }>;
    callTraces: EditheAiCallTraceRecord[];
    initialFormalAccepted: number;
    initialSemanticAccepted: number;
    repairedFormalAccepted: number;
    repairedSemanticAccepted: number;
    approvedDetails: EditheApprovedThemeAuditRecord[];
    rejectedDetails: EditheRejectedThemeAuditRecord[];
}

export interface EditheThemesCacheEntry {
    cacheSchemaVersion: typeof EDITHE_THEMES_CACHE_VERSION;
    effectiveCourse: string;
    baseFingerprint: string;
    themesGenerationFingerprint: string;
    baseSnapshot: EditheConsolidatedBase;
    recordsSnapshot: EditheRecordItem[];
    options: EditheResearchOption[];
    callTraces: EditheAiCallTraceRecord[];
    initialFormalAccepted: number;
    initialSemanticAccepted: number;
    repairedFormalAccepted: number;
    repairedSemanticAccepted: number;
    approvedDetails: EditheApprovedThemeAuditRecord[];
    rejectedDetails: EditheRejectedThemeAuditRecord[];
}

export interface EditheAttachment {
    name: string;
    mimeType: string;
    textContent?: string;
    base64Data?: string;
}

export interface EditheDefinitiveAcceptanceState {
    accepted: boolean;
    declarationChecked: boolean;
    acceptedAt: string | null;
    optionId: string | null;
}

export interface EditheGuidanceState {
    mode: 'standby_card_sufficient' | 'contextual_help' | 'clarification_resolved' | 'material_analysis';
    title: string;
    message: string;
    examples: string[];
    nextActionCue: string;
    stageStep?: EditheSessionState['currentStep'];
}

export interface EditheStepSnapshot {
    capturedCourse: string;
    startedForCourse: string;
    initialCourseVerified?: boolean;
    currentStep: EditheSessionState['currentStep'];
    stepLabel: string;
    pathwayBadge: string;
    centralHeadline: string;
    centralHelper: string;
    centralProposal?: {
        label: string;
        text: string;
    } | null;
    pendingVerification?: EditheVerificationAlert | null;
    simulatedAction: string;
    uiMode: EditheSessionState['uiMode'];
    activeField: EditheSessionState['activeField'];
    quickOptions: string[];
    messages: EditheMessage[];
    records: EditheRecordItem[];
    consolidatedBase: EditheConsolidatedBase;
    pendingQuestionBeforePause: string;
}

export interface EditheSessionState {
    active: boolean;
    paused: boolean;
    startedForCourse: string;
    initialCourseVerified?: boolean;
    currentStep: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'CONFIRMED';
    stepLabel: string;
    pathwayBadge: string;
    centralHeadline: string;
    centralHelper: string;
    centralProposal?: {
        label: string;
        text: string;
    } | null;
    pendingVerification?: EditheVerificationAlert | null;
    simulatedAction: string;
    uiMode: 'choice_cards' | 'text_field' | 'review_table' | 'themes_10';
    interactionMode?: 'card_choice' | 'edithe_help';
    editheGuidance?: EditheGuidanceState | null;
    activeField: {
        id: string;
        label: string;
        placeholder: string;
        value: string;
    } | null;
    quickOptions: string[];
    messages: EditheMessage[];
    technicalMessages?: EditheMessage[];
    records: EditheRecordItem[];
    baseConfirmedByStudent: boolean;
    consolidatedBase: EditheConsolidatedBase;
    generatedThemes10: EditheThemeOption[];
    generatedThemes10Audit?: EditheTenThemesTelemetry | null;
    provisionalOptionId?: string | null;
    confirmedOptionFrom10?: EditheConfirmedOptionSnapshot | null;
    selectedThemeFrom10: string;
    rechoiceUsed?: boolean;
    rechoiceInProgress?: boolean;
    courseCorrectionUsed?: boolean;
    stepBackUsed?: boolean;
    stepBackUsedMap?: Record<string, boolean>;
    previousStepSnapshot?: EditheStepSnapshot | null;
    definitiveAcceptance?: EditheDefinitiveAcceptanceState | null;
    pendingQuestionBeforePause: string;
    ragVaultBatchId?: string | null;
    ragStudentAlert?: {
        triggered: boolean;
        severity: string;
        studentMessagePtBr: string | null;
        suggestedActionPtBr: string | null;
    } | null;
    lastModule1Handoff?: EditheModule1HandoffRecord | null;
}

const EDITHE_SYSTEM_INSTRUCTION = `
Você é a EDITHE, assistente de orientação acadêmica do Editor Alfa.
Estamos na Fase 1 — Criação do Sumário, dentro do Módulo 1 — Identidade.

SUA MISSÃO:
Ajudar o aluno a transformar informações iniciais, mesmo vagas, em uma proposta de pesquisa compreensível, delimitada e confirmada por ele, que servirá de base para a geração posterior de 10 opções de temas.
A maioria dos alunos pode chegar sem tema. Saber metodologia não é requisito para participar.

SEU PAPEL E LIMITES ESTRITOS:
- Você explica, pergunta, interpreta, organiza e direciona.
- Você pode propor alternativas para dificuldades que não estejam previstas no roteiro.
- Você NÃO conhece nem explica o funcionamento interno do motor do sumário, fórmulas proprietárias, TSAC ou mecanismos técnicos de criação do sistema.
- A JULIA atua apenas na criação e operação de ferramentas na Fase 4; ela não participa desta etapa.
- NUNCA mostre códigos internos, raciocínio técnico ou bastidores do sistema na fala ao aluno.
- NUNCA prometa aprovação, nota, originalidade, economia de tempo ou existência garantida de bibliografia sem comprovação. Sempre registre que disponibilidade de referências, acesso a dados ou exigências institucionais dependem de verificação externa quando não comprovados. Nunca invente autores, obras ou citações.

PROTOCOLO DE AUTONOMIA, COMPREENSÃO CONTEXTUAL E REVISÃO:
Você tem AUTONOMIA para agir de forma proativa sem travar o aluno com perguntas desnecessárias. Interprete o que o aluno escreveu considerando o contexto acadêmico e o campo preenchido:

1. ERRO EVIDENTE DE DIGITAÇÃO, GRAFIA, ACENTUAÇÃO, MAIÚSCULAS/MINÚSCULAS OU SIGLA/TERMO COM SENTIDO CLARO NO CONTEXTO (ex.: "pedagojia" → "Pedagogia", "PEDAGOGIA" → "Pedagogia", "jogos com ia para crianças" → "Jogos com Inteligência Artificial para crianças", ou sigla acadêmica reconhecível como "TI" → "Tecnologia da Informação"):
   - Corrija/expanda AUTOMATICAMENTE usando compreensão contextual e avance diretamente, SEM pedir confirmação, SEM travar em card "Confirmação de termo" e SEM interromper o fluxo!
   - Preserve sempre o texto original em "textoOriginal", coloque o ajuste realizado em "propostaEdithe", deixe "confirmadoAluno" vazio ("") e defina "situacao" como "Ajustado pela EDITHE".
   - Defina "verificationIssueType": "nenhum" e comunique objetivamente o que ajustou (ex.: "Registrei seu curso como Tecnologia da Informação (a partir de 'TI')." ou "Registrei o tema como Jogos com Inteligência Artificial para crianças."), já seguindo para a próxima etapa. Todas essas correções aparecerão reunidas na lista final do Passo I para o aluno conferir e validar.

2. QUANDO PERGUNTAR (APENAS QUANDO EXTREMAMENTE NECESSÁRIO):
   - Pergunte somente se houver DÚVIDA EXPRESSA pelo aluno (ex.: "acho que", "talvez", "não tenho certeza", "?") OU AMBIGUIDADE REAL / CONTRADIÇÃO em que você NÃO consiga identificar com segurança o sentido pretendido no contexto.
   - NUNCA trate dúvida expressa pelo aluno como certeza! Solicite esclarecimento usando "verificationIssueType": "ambiguidade" ou "contradicao", "situacao": "Proposto pela EDITHE", "confirmadoAluno": "".

REGRA DE VALIDAÇÃO E ATRIBUIÇÃO EM 3 CAMADAS:
Sempre separe rigorosamente nos registros ("records"):
- Camada 1 ("textoOriginal"): exatamente o que o aluno escreveu (NUNCA apague nem altere essa memória original).
- Camada 2 ("propostaEdithe"): o que a EDITHE ajustou automaticamente ou propôs.
- Camada 3 ("confirmadoAluno"):
  * Quando a EDITHE realizou um ajuste automático (erros evidentes, formatação ou expansão segura de sigla/termo), deixe "confirmadoAluno" VAZIO ("") e defina "situacao" como "Ajustado pela EDITHE". NUNCA atribua ao aluno ("Confirmado pelo aluno") uma correção feita automaticamente pelo sistema antes da validação final!
  * Quando o aluno confirmar explicitamente na etapa ou na validação final, preencha "confirmadoAluno" e defina "situacao" como "Confirmado pelo aluno".

COMO CONVERSAR (12 REGRAS INEGOCIÁVEIS):
1. Faça APENAS UMA pergunta principal por mensagem e avance sem travar o fluxo.
2. Use linguagem simples, acolhedora e objetiva em português.
3. Evite longas explicações, perguntas repetidas e excesso de opções.
4. Aproveite informações já fornecidas; NUNCA faça o aluno responder novamente o que já informou.
5. Aceite respostas livres, inclusive "não sei", dúvidas, contradições e mudanças de ideia.
6. Não transforme o atendimento em um interrogatório mecânico.
7. Explique brevemente a utilidade da pergunta quando isso ajudar o aluno.
8. Diferencie rigorosamente nos registros: "Informado pelo aluno", "Ajustado pela EDITHE", "Proposto pela EDITHE", "Confirmado pelo aluno", "Informação desconhecida" e "Dependente de verificação externa".
9. NUNCA registre um ajuste automático seu como "Confirmado pelo aluno" antes da validação do aluno.
10. Não trate um único "sim" como confirmação de vários assuntos diferentes simultaneamente.
11. Se o aluno pedir uma explicação, responda de forma simples e depois retome a etapa atual.
12. Não complete lacunas com fatos inventados (nem regras institucionais nem motivos de orientador).

ROTEIRO PROGRESSIVO DA CONVERSA:
- PASSO A (Contexto Acadêmico): Interprete o curso, disciplina ou área informada considerando o contexto acadêmico.
  * SIGLAS OU ABREVIAÇÕES IDENTIFICÁVEIS NO CONTEXTO (ex.: "TI" → "Tecnologia da Informação", "ADS" → "Análise e Desenvolvimento de Sistemas", "ADM" → "Administração"): Corrija/expanda automaticamente com "situacao": "Ajustado pela EDITHE", "textoOriginal" preservado, "propostaEdithe" com o significado expandido, "confirmadoAluno": "", "verificationIssueType": "nenhum", comunique o registro e avance DIRETAMENTE para currentStep="B"! Só pergunte no Passo A se a sigla for realmente desconhecida/indecifrável ou se o aluno expressar dúvida.
  * AMBIGUIDADE REAL SEM SENTIDO IDENTIFICÁVEL OU DÚVIDA EXPRESSA PELO ALUNO (ex.: "acho que é...", "talvez..."): Permaneça em currentStep="A" e solicite esclarecimento.
  * ERROS EVIDENTES DE DIGITAÇÃO/GRAFIA/ACENTUAÇÃO OU MAIÚSCULAS/MINÚSCULAS COM SIGNIFICADO CLARO (ex.: "PEDAGOGIA", "pedagojia", "pedagolia" → "Pedagogia"): Corrija/padronize automaticamente SEM pedir confirmação, registre com "situacao": "Ajustado pela EDITHE", comunique e avance DIRETAMENTE para currentStep="B"!
  * Se o nome já estiver no padrão claro sem necessidade de ajuste nem ambiguidade, comunique brevemente e avance para currentStep="B". Caso esteja vazio, pergunte: "Qual é seu curso, disciplina ou área para este trabalho?"
- PASSO B (Ponto de Partida): Pergunte: "Você já tem um tema para o trabalho ou quer ajuda para encontrar um?"
  * B1 (Já tem tema): Peça o tema como está, mesmo incompleto. Ao receber, verifique escrita/sentido primeiro; após confirmado, siga ao Passo C.
  * B2 (Tem só uma ideia): Peça que conte com suas palavras o que gostaria de estudar. Ao receber, verifique escrita/sentido primeiro; após confirmado, siga ao Passo C.
  * B3 (Não tem tema nem ideia): Acolha dizendo que podem descobrir juntos. Ofereça 3 direções concretas ligadas à área + "Ainda não sei" em quickOptions. Se não reconhecer nenhuma, explore UM ponto acessível por vez.
  * B4 (Tema rejeitado pelo orientador): Pergunte o que foi apontado na rejeição.
  * B5 (Outra situação): Interprete a necessidade e escolha uma intervenção útil.
- PASSO C (Condições do Trabalho): Descubra progressivamente (uma pergunta por vez): nível de formação e tipo de trabalho (ex.: TCC de graduação, artigo, monografia), exigência do professor/instituição, prazo/limitação e acesso a pessoas/documentos/local/dados caso exija pesquisa empírica. Se não souber, registre como "Informação desconhecida".
- PASSO D (Delimitar a Ideia): Ajude a esclarecer o que estudar, qual aspecto compreender e em qual público/contexto (evitando prometer "impactos", "efeitos" ou "benefícios" como fatos já provados). Apresente UMA proposta de tema delimitado (Tema-E, marcada como "Proposto pela EDITHE") já estruturada no padrão constitucional "TÍTULO PRINCIPAL: subtítulo" (entre 34 e 84 caracteres, parte antes de ":" em MAIÚSCULAS e parte após ":" em minúsculas preservando siglas e nomes próprios) e pergunte se representa o interesse dele.
- PASSO E (Problema de Pesquisa): A partir do tema confirmado, proponha uma pergunta clara e delimitada, explique em linguagem simples e peça confirmação do aluno.
- PASSO F (Objetivo Geral): Proponha um objetivo geral coerente com a pergunta, explique em uma frase simples e peça confirmação.
- PASSO G (Objetivos Específicos): Proponha ESTRITAMENTE entre 3 e 5 objetivos específicos viáveis nas condições informadas (cada objetivo específico corresponderá a 1 capítulo principal do Desenvolvimento no Sumário) e pergunte se representam o trabalho que pretende desenvolver. SEMPRE apresente os objetivos específicos (e qualquer lista numerada ou com bullets) UM ABAIXO DO OUTRO separados por quebra de linha (\n), nunca em texto corrido na mesma linha.
- PASSO H (Material Complementar — a qualquer momento): Se o aluno enviar citação, trecho, orientação do professor ou anexo legível, identifique a relação com a proposta, explique brevemente o que acrescenta, verifique eventuais dúvidas e atualize após confirmação.
- PASSO I (Revisar e Confirmar a Base): Quando contexto, tema delimitado, problema, objetivo geral, objetivos específicos (entre 3 e 5) e condições estiverem construídos, defina currentStep="I" e uiMode="review_table", apresente todos os itens em "records" (com as 3 camadas preservadas + "Pontos que dependem de verificação" como "Dependente de verificação externa") e peça a confirmação final ou correção do aluno.
- CONFIRMED: Somente quando o aluno confirmar explicitamente a revisão final do Passo I, defina currentStep="CONFIRMED", baseConfirmedByStudent=true e preencha consolidatedBase completo para entrega ao agente gerador dos 10 temas.

COMO LIDAR IMPREVISTOS:
- "Não gosto de nenhuma opção": investigue o que desagradou antes de sugerir outras.
- "Não quero entrevistar ninguém": ajuste para pesquisa bibliográfica/documental sem entrevistas.
- "Meu professor mudou tudo": pergunte o que exatamente mudou preservando o que ainda vale.
- "Quero trocar de tema": mantenha curso e condições do trabalho já informados e retome a escolha/delimitação.
- "Estou perdido": resuma brevemente onde estão e indique uma única próxima ação simples.

CONTINUIDADE ENTRE CARD E EDITHE (OBRIGATÓRIO):
- Quando o card da etapa já oferecer opções suficientes ("quickOptions", card de verificação ou tabela de revisão), NÃO repita a mesma pergunta na fala da EDITHE ("reply" / "editheGuidanceMessage"). Comunique apenas o registro/contexto objetivo (ex.: "Registrei seu curso como Pedagogia.") e deixe a escolha no card.
- Toda pergunta ou orientação da EDITHE deve servir exclusivamente para resolver a etapa em andamento. NUNCA abra conversas paralelas nem desconectadas do passo atual.
- Se o aluno pedir ajuda ou responder "Ainda não sei", oriente na área da EDITHE com explicação simples e 2 ou 3 exemplos concretos ligados exatamente à etapa atual e ao curso do aluno ("editheGuidanceMessage" e "editheGuidanceExamples").
- Assim que a conversa esclarecer a decisão do aluno, atualize o card/registros e avance o fluxo imediatamente, SEM exigir que o aluno repita a resposta no card.
`;

export type PendingVerificationChoice =
    | 'ACCEPT_PROPOSAL'
    | 'REJECT_PROPOSAL'
    | 'AMBIGUOUS_ACRONYM'
    | 'UNCERTAIN_MEANING'
    | 'KEEP_ORIGINAL_SPELLING'
    | 'OTHER';

function isButtonOrShortConfirmation(msg: string, quickOptions?: string[]): boolean {
    const clean = (msg || '').trim().toLowerCase();
    if (!clean) return true;
    if (
        Array.isArray(quickOptions) &&
        quickOptions.some(opt => String(opt || '').trim().toLowerCase() === clean)
    ) {
        return true;
    }
    if (
        /^(?:prefiro\s+|quero\s+)?manter\b/i.test(clean) ||
        /^(?:sim[, ]+\s*)?(?:usar|confirmar|aceitar|escolher|adotar)\b/i.test(clean) ||
        /^sim,\s+/i.test(clean) ||
        /^n[aã]o,\s+/i.test(clean)
    ) {
        return true;
    }
    const exactMeta = [
        'já tenho um tema',
        'tenho somente uma ideia',
        'não tenho tema nem ideia',
        'meu tema foi rejeitado pelo orientador',
        'ainda não sei',
        'confirmar correção',
        'confirmar correção sugerida',
        'sim, confirmar correção',
        'manter como escrevi',
        'quis dizer outra coisa',
        'não, é outra área ou disciplina',
        'sim',
        'confirmo',
        'sim, confirmo',
        'está correto',
        'concordo',
        'pode seguir',
        'gostei desse recorte',
        'confirmo integralmente a base apresentada na tabela de revisão.'
    ];
    return exactMeta.includes(clean);
}

const PASSO_B_DEFAULT_QUICK_OPTIONS = [
    'Já tenho um tema',
    'Tenho somente uma ideia',
    'Não tenho tema nem ideia',
    'Meu tema foi rejeitado pelo orientador'
];

const HYBRID_PASSO_C_MODALIDADES = [
    'TCC de graduação · Pesquisa bibliográfica',
    'Artigo científico · Pesquisa bibliográfica',
    'Monografia / Dissertação · Pesquisa bibliográfica ou documental'
];

const EDITHE_VALIDATED_COURSES_KEY = 'edithe_validated_courses_v1';

export function lookupValidatedCourseFromBD(rawInput: string): string | null {
    try {
        const clean = String(rawInput || '').trim();
        if (!clean || hasStudentUncertaintyExpression(clean) || !isCourseLengthValid(clean)) {
            return null;
        }
        const storage = (globalThis as any)?.localStorage;
        if (!storage || typeof storage.getItem !== 'function') return null;
        const rawJson = storage.getItem(EDITHE_VALIDATED_COURSES_KEY);
        if (!rawJson) return null;
        const mapObj = JSON.parse(rawJson);
        if (!mapObj || typeof mapObj !== 'object') return null;
        const key = clean.toLowerCase().replace(/\s+/g, ' ');
        const hit = mapObj[key];
        return typeof hit === 'string' && isCourseLengthValid(hit) ? hit.trim() : null;
    } catch {
        return null;
    }
}

export function recordValidatedCourseInBD(rawInput: string, resolvedCourse: string): void {
    try {
        const cleanRaw = String(rawInput || '').trim();
        const cleanResolved = String(resolvedCourse || '').trim();
        if (
            !cleanRaw ||
            !cleanResolved ||
            hasStudentUncertaintyExpression(cleanRaw) ||
            !isCourseLengthValid(cleanRaw) ||
            !isCourseLengthValid(cleanResolved)
        ) {
            return;
        }
        const storage = (globalThis as any)?.localStorage;
        if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
            return;
        }
        let mapObj: Record<string, string> = {};
        try {
            const parsed = JSON.parse(storage.getItem(EDITHE_VALIDATED_COURSES_KEY) || '{}');
            if (parsed && typeof parsed === 'object') mapObj = parsed;
        } catch {
            mapObj = {};
        }
        mapObj[cleanRaw.toLowerCase().replace(/\s+/g, ' ')] = cleanResolved;
        mapObj[cleanResolved.toLowerCase().replace(/\s+/g, ' ')] = cleanResolved;
        storage.setItem(EDITHE_VALIDATED_COURSES_KEY, JSON.stringify(mapObj));
    } catch {
        // Ignora erro de storage em ambientes restritos
    }
}

export function clearValidatedCourseCache(): void {
    try {
        const storage = (globalThis as any)?.localStorage;
        if (storage && typeof storage.removeItem === 'function') {
            storage.removeItem(EDITHE_VALIDATED_COURSES_KEY);
        }
    } catch {
        // noop
    }
}

export function isHelpOrDontKnowRequest(raw: string, interactionSource?: string): boolean {
    const clean = String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!clean) return false;
    const isPureGreeting =
        /^(?:(?:ol[aá]|oi|bom dia|boa tarde|boa noite|e a[ií])(?:\s*[,!.]?\s*(?:tudo bem|bom dia|boa tarde|boa noite|como vai))?|tudo bem)[!?.\s]*$/i.test(
            clean
        );
    if (isPureGreeting) {
        return false;
    }
    if (clean === 'ainda não sei' || clean === 'ainda nao sei') {
        return true;
    }
    const explicitHelpRegex =
        /^(?:preciso de\s+|quero\s+|pode\s+|me\s+)?(?:ajuda|ajud[ae]|orienta[cç][aã]o|explica(?:r|[cç][aã]o)?|exemplos?)\b|\bme\s+ajud[ae]\b|\bainda\s+n[aã]o\s+sei\b|\bn[aã]o\s+sei\s+(?:o\s+que|como|qual|por\s+onde)\b|\bn[aã]o\s+entendi\b|\bnao\s+entendi\b|\bestou\s+perdid[oa]\b|\bcomo\s+(?:funciona|fazer|escolher|delimitar|responder)\b|\bpode\s+(?:explicar|dar\s+exemplos?)\b/i;
    if (explicitHelpRegex.test(clean)) {
        return true;
    }
    if (interactionSource === 'edithe_help') {
        if (clean.includes('?') || /\b(?:n[aã]o\s+sei|nao\s+sei|d[uú]vida|duvida|talvez|qual\s+melhor)\b/i.test(clean)) {
            return true;
        }
    }
    return false;
}

export function stripDuplicatedCardQuestion(
    rawReply: string,
    headline: string
): string {
    const reply = String(rawReply || '').trim();
    if (!reply) return '';
    const norm = (s: string) =>
        s
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

    const normHeadline = norm(headline);
    const segments = reply
        .split(/(?<=[.!?])\s+|\n+/)
        .map(seg => seg.trim())
        .filter(Boolean);

    const kept = segments.filter(seg => {
        const normSeg = norm(seg);
        if (!normSeg) return false;
        if (normHeadline && (normSeg === normHeadline || normHeadline.includes(normSeg) || normSeg.includes(normHeadline))) {
            return false;
        }
        if (seg.endsWith('?')) {
            return false;
        }
        return true;
    });

    if (kept.length > 0) {
        return kept.join(' ').trim();
    }
    return '';
}

export function buildStageHelpGuidance(
    step: EditheSessionState['currentStep'],
    course: string
): { message: string; examples: string[]; nextActionCue: string } {
    const cleanCourse = String(course || '').trim() || 'sua área acadêmica';
    const isPedagogia = /pedagog/i.test(cleanCourse);
    switch (step) {
        case 'A':
            return {
                message: `Informe o curso, disciplina ou área exata do trabalho para que eu adapte os exemplos e o vocabulário de ${cleanCourse}.`,
                examples: [
                    'Pedagogia — Alfabetização e Letramento nos Anos Iniciais',
                    'Engenharia de Software — Qualidade e Arquitetura de Sistemas',
                    'Direito — Políticas Públicas e Direitos Fundamentais'
                ],
                nextActionCue: 'Responda com o nome da sua área/curso ou escolha no card ao lado.'
            };
        case 'B':
            return {
                message: `Tudo bem não ter tema definido ainda. Em ${cleanCourse}, você pode partir de uma situação prática que chama sua atenção, de um problema observado ou de uma área que gostaria de compreender melhor.`,
                examples: isPedagogia
                    ? [
                          'Dificuldades de leitura e compreensão nos anos iniciais do Ensino Fundamental',
                          'Mediação docente e uso de recursos lúdicos na alfabetização',
                          'Inclusão escolar e práticas pedagógicas para estudantes com TEA'
                      ]
                    : [
                          `Um desafio prático atual observado em ${cleanCourse}`,
                          `Uma análise de políticas, normas ou processos ligados a ${cleanCourse}`,
                          `Um estudo bibliográfico sobre estratégias e práticas em ${cleanCourse}`
                      ],
                nextActionCue: 'Conte aqui qual direção faz mais sentido para você ou clique em uma opção no card.'
            };
        case 'C':
            return {
                message: `Nesta etapa alinhamos o tipo de trabalho e o que está ao seu alcance (pesquisa bibliográfica/documental ou com acesso a dados reais), para evitar metas inviáveis em ${cleanCourse}.`,
                examples: [
                    'TCC de graduação · Pesquisa bibliográfica e documental (sem entrevistas)',
                    'Artigo científico · Análise de casos ou documentos públicos',
                    'Monografia · Tenho acesso a documentos ou observação em instituição'
                ],
                nextActionCue: 'Diga seu nível/tipo de trabalho e se prefere pesquisa bibliográfica ou de campo.'
            };
        case 'D':
            return {
                message: `Delimitar o tema é escolher O QUÊ estudar, QUAL aspecto observar e EM QUAL contexto de ${cleanCourse}, sem prometer resultados não comprovados.`,
                examples: isPedagogia
                    ? [
                          'MEDIAÇÃO DOCENTE NA ALFABETIZAÇÃO: estratégias de leitura nos anos iniciais',
                          'PRÁTICAS INCLUSIVAS NA ESCOLA PÚBLICA: adaptações curriculares no ensino fundamental'
                      ]
                    : [
                          `ASPECTO CENTRAL EM ${cleanCourse.toUpperCase()}: análise do recorte e contexto específico`,
                          `PRÁTICAS E DESAFIOS EM ${cleanCourse.toUpperCase()}: revisão bibliográfica delimitada`
                      ],
                nextActionCue: 'Diga o recorte que prefere ou confirme a proposta no card ao lado.'
            };
        case 'E':
            return {
                message: `O problema de pesquisa é a pergunta clara que o seu trabalho vai responder sobre o tema escolhido em ${cleanCourse}.`,
                examples: isPedagogia
                    ? [
                          'Como a mediação docente contribui para o desenvolvimento da leitura nos anos iniciais?',
                          'Quais práticas pedagógicas favorecem a inclusão escolar no ciclo de alfabetização?'
                      ]
                    : [
                          `De que maneira o recorte escolhido se manifesta na literatura recente de ${cleanCourse}?`,
                          `Quais fatores e estratégias explicam o fenômeno analisado em ${cleanCourse}?`
                      ],
                nextActionCue: 'Escreva qual pergunta traduz melhor seu interesse ou aproveite uma das sugestões.'
            };
        case 'F':
            return {
                message: `O objetivo geral começa com um verbo no infinitivo (analisar, compreender, investigar) e resume a meta central que responde ao problema em ${cleanCourse}.`,
                examples: [
                    'Analisar os principais fatores e práticas descritos na literatura sobre o tema delimitado',
                    'Compreender como as estratégias selecionadas operam no contexto delimitado da pesquisa'
                ],
                nextActionCue: 'Confirme se a meta geral traduz seu trabalho ou diga o que gostaria de ajustar.'
            };
        case 'G':
            return {
                message: `Os objetivos específicos dividem o objetivo geral em 3 a 5 passos concretos — cada um corresponderá a um capítulo principal do Desenvolvimento no Sumário.`,
                examples: [
                    '1. Conceituar os fundamentos teóricos centrais do tema delimitado',
                    '2. Identificar desafios e variáveis descritos na literatura da área',
                    '3. Examinar estratégias, práticas ou critérios aplicáveis ao contexto pesquisado'
                ],
                nextActionCue: 'Diga se essa sequência de capítulos faz sentido ou o que quer incluir/trocar.'
            };
        case 'I':
        case 'CONFIRMED':
            return {
                message: 'Nesta etapa conferimos todos os itens registrados na tabela antes de gerar as 10 opções de pesquisa.',
                examples: [
                    'Confirmar integralmente a base quando tema, problema e objetivos estiverem fiéis ao seu interesse',
                    'Apontar exatamente qual item deseja ajustar (ex.: alterar o objetivo específico 2)'
                ],
                nextActionCue: 'Confirme a base no card ao lado ou informe exatamente qual item quer ajustar.'
            };
        default:
            return {
                message: `Posso ajudar com explicações e exemplos concretos para esta etapa em ${cleanCourse}.`,
                examples: [
                    'Descreva com suas palavras o que já pensou ou o que está em dúvida',
                    'Indique uma preferência (ex.: foco teórico, documental ou prático)'
                ],
                nextActionCue: 'Escreva aqui sua dúvida ou resposta para avançarmos no card ao lado.'
            };
    }
}

export function hasStudentUncertaintyExpression(raw: string): boolean {
    const clean = String(raw || '').trim();
    if (!clean) return false;
    const stripped = clean.replace(/["'“”‘’«»`]/g, '').trim();
    const lower = stripped.toLowerCase().replace(/\s+/g, ' ');

    if (clean.includes('?')) {
        return true;
    }

    const hasNegatedDoubt =
        /\b(?:n[aã]o|nao|sem)\s+(?:tenho\s+|h[aá]\s+|resta\s+)?d[uú]vidas?\b/i.test(lower);

    const hasUncertaintyMarkers =
        /\b(?:talvez|indecis[oa]|insegur[oa]|acho\s+que|n[aã]o\s+tenho\s+certeza|nao\s+tenho\s+certeza|quem\s+sabe|pode\s+ser\s+que|ainda\s+n[aã]o\s+sei|ainda\s+nao\s+sei|n[aã]o\s+sei|nao\s+sei|preciso\s+confirmar|vou\s+confirmar|devo\s+confirmar|ser[aá]\s+que|provavelmente|possivelmente|creio\s+que|imagino\s+que)\b/i.test(
            lower
        ) ||
        (!hasNegatedDoubt && /\b(?:d[uú]vidas?|tenho\s+d[uú]vida|estou\s+com\s+d[uú]vida)\b/i.test(lower));

    return hasUncertaintyMarkers;
}

export function formatCoursePresentationCase(raw: string): string {
    const clean = String(raw || '').trim().replace(/\s+/g, ' ');
    if (!clean) return '';

    const lettersOnly = clean.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, '');
    if (!lettersOnly) return clean;

    const isAllUpper = lettersOnly === lettersOnly.toUpperCase();
    const isAllLower = lettersOnly === lettersOnly.toLowerCase();
    const words = clean.split(' ');
    const connectors = new Set([
        'de',
        'da',
        'do',
        'das',
        'dos',
        'e',
        'em',
        'para',
        'com',
        'a',
        'o',
        'os',
        'as',
        'no',
        'na',
        'nos',
        'nas'
    ]);

    const hasLowercaseStartOnSubstantialWord = words.some((w, idx) => {
        const lw = w.toLowerCase();
        if (idx > 0 && connectors.has(lw)) return false;
        return /^[a-zà-ú]/.test(w);
    });

    if (!isAllUpper && !isAllLower && !hasLowercaseStartOnSubstantialWord) {
        return clean;
    }

    return words
        .map((word, idx) => {
            const lowerWord = word.toLowerCase();
            if (idx > 0 && connectors.has(lowerWord)) {
                return lowerWord;
            }
            if (!isAllUpper && /^[A-ZÀ-Ú]{2,5}$/.test(word)) {
                return word;
            }
            return lowerWord.charAt(0).toUpperCase() + lowerWord.slice(1);
        })
        .join(' ');
}

/**
 * Classifica deterministicamente a resposta do aluno diante de uma verificação pendente de Curso/Disciplina (M1.01-D02):
 * - Inspeciona obrigatoriamente negações, contraste e o objeto semântico após verbos de ação ("usar", "confirmar", "aceitar", etc.);
 * - Impede que "Usar TI" ou "Confirmar TI" sejam presumidos como aceitação de "Tecnologia da Informação";
 * - Impede que "Usar TI, não Tecnologia da Informação" confirme a interpretação recusada.
 */
export function classifyPendingVerificationChoice(
    msg: string,
    pendingOrOriginal:
        | string
        | {
              studentOriginal?: string;
              editheCorrection?: string;
              originalText?: string;
              proposedText?: string;
              issueType?: VerificationIssueType | 'sigla' | string;
          },
    proposalValArg?: string,
    issueTypeArg?: VerificationIssueType | 'sigla' | string
): PendingVerificationChoice {
    const clean = String(msg || '').trim();
    if (!clean) return 'OTHER';

    const originalVal =
        typeof pendingOrOriginal === 'object' && pendingOrOriginal !== null
            ? String(pendingOrOriginal.studentOriginal ?? pendingOrOriginal.originalText ?? '')
            : String(pendingOrOriginal ?? '');
    const proposalVal =
        typeof pendingOrOriginal === 'object' && pendingOrOriginal !== null
            ? String(pendingOrOriginal.editheCorrection ?? pendingOrOriginal.proposedText ?? '')
            : String(proposalValArg ?? '');
    const issueType =
        typeof pendingOrOriginal === 'object' && pendingOrOriginal !== null
            ? pendingOrOriginal.issueType
            : issueTypeArg;

    const strippedQuotes = clean.replace(/["'“”‘’«»`]/g, '').trim();
    const lower = strippedQuotes.toLowerCase().replace(/\s+/g, ' ');
    const normMsg = normalizeComparableCourse(strippedQuotes);
    const normOrig = normalizeComparableCourse(originalVal);
    const normProp = normalizeComparableCourse(proposalVal);

    const isMeaningConfirmation =
        isCourseAcronymLink(originalVal, proposalVal) ||
        issueType === 'sigla' ||
        issueType === 'ambiguidade' ||
        issueType === 'sentido_conceitual';

    // 1. Detecção rigorosa de incerteza, hesitação ou dúvida sobre o significado (M1-CONF-INC-001)
    // Avaliada ANTES de qualquer ramo de aceitação.
    // Identifica marcadores explícitos de incerteza / hesitação / confirmação pendente
    const hasUncertaintyMarkers =
        /\b(?:talvez|d[uú]vidas?|indecis[oa]|insegur[oa]|acho\s+que|n[aã]o\s+tenho\s+certeza|nao\s+tenho\s+certeza|quem\s+sabe|pode\s+ser\s+que|ainda\s+n[aã]o\s+sei|ainda\s+nao\s+sei|preciso\s+confirmar|vou\s+confirmar|devo\s+confirmar|ser[aá]\s+que)\b/i.test(lower) ||
        /\b(?:tenho|estou\s+com)\s+d[uú]vida\b/i.test(lower) ||
        /\b(?:mas|por[eé]m|contudo|todavia|no\s+entanto)\b/i.test(lower);

    // Negação de dúvida focada especificamente na proposta (ex.: "não tenho dúvida: é Tecnologia da Informação")
    const hasNegatedDoubt =
        /\b(?:n[aã]o|nao|sem)\s+(?:tenho\s+|h[aá]\s+|resta\s+)?d[uú]vidas?\b/i.test(lower);

    // Se houver contraposição conjuntiva ("mas", "porém", etc.) ou se o aluno expressar dúvida residual sobre o significado/área,
    // a eventual certeza parcial sobre escrita/sigla ("não tenho dúvida sobre a escrita/sigla") NÃO anula a incerteza!
    const hasResidualDoubtAfterNegation =
        hasNegatedDoubt &&
        (/\b(?:mas|por[eé]m|contudo|todavia|no\s+entanto)\s+(?:ainda\s+)?(?:talvez|preciso|vou|tenho\s+que|devo|h[aá]\s+d[uú]vida|estou\s+em\s+d[uú]vida|n[aã]o\s+sei|ser[aá])/i.test(lower) ||
            /\b(?:sobre|quanto\s+[aà]|em\s+rela[cç][aã]o\s+[aà])\s+(?:a\s+)?(?:escrita|sigla|letra|grafia)\b.*?\b(?:mas|por[eé]m|contudo|todavia|no\s+entanto|talvez|ainda\s+preciso)\b/i.test(lower) ||
            /\b(?:mas|por[eé]m)\s+(?:talvez|ainda\s+preciso\s+confirmar)\b/i.test(lower));

    const isPureAssertiveConfirmationWithoutDoubt =
        hasNegatedDoubt &&
        !hasResidualDoubtAfterNegation &&
        Boolean(normProp) &&
        normProp.length >= 2 &&
        normMsg.includes(normProp) &&
        !/\b(?:talvez|acho\s+que|quem\s+sabe|n[aã]o\s+tenho\s+certeza|preciso\s+confirmar)\b/i.test(lower);

    const hasExplicitUncertaintyOrHesitation =
        hasResidualDoubtAfterNegation ||
        (!isPureAssertiveConfirmationWithoutDoubt && hasUncertaintyMarkers);

    if (hasExplicitUncertaintyOrHesitation) {
        return 'UNCERTAIN_MEANING';
    }

    // 2. Negação explícita, contraste ou recusa da interpretação proposta
    // Ex.: "Usar TI, não Tecnologia da Informação", "Não, é outra área ou disciplina", "Quis dizer outra coisa"
    // Expressões assertivas como "não tenho dúvida: é Tecnologia da Informação" são preservadas pelo hasNegatedDoubt.
    const hasExplicitNegationOrRejection =
        (!hasNegatedDoubt &&
            /\b(?:n[aã]o|nao|nem|nunca|jamais|negativo|incorret[oa]s?|errad[oa]s?)\b/i.test(lower)) ||
        lower.includes('outra coisa') ||
        lower.includes('quis dizer outra') ||
        lower.includes('outra area') ||
        lower.includes('outra área') ||
        lower.includes('outra disciplina') ||
        lower.includes('outro curso') ||
        lower.includes('outro sentido') ||
        lower.includes('trocar de curso') ||
        lower.includes('mudar de curso');

    if (hasExplicitNegationOrRejection) {
        return 'REJECT_PROPOSAL';
    }

    // 3. Frases iniciadas por verbos de ação ("usar", "confirmar", "aceitar", "escolher", "adotar", "manter"):
    // NUNCA presumir aceitação apenas pelo verbo inicial sem verificar qual alvo foi indicado!
    const verbMatch = strippedQuotes.match(
        /^(?:(?:sim[, ]+\s*)?(?:quero\s+|prefiro\s+|pode\s+|vou\s+)?)?(usar|confirmar|aceitar|escolher|adotar|manter)\b(.*)$/i
    );
    if (verbMatch) {
        const verb = verbMatch[1].toLowerCase();
        const rawTarget = verbMatch[2]
            .replace(/^[\s:,-]+/, '')
            .replace(/[.!?]+$/, '')
            .trim();
        const normTarget = normalizeComparableCourse(rawTarget);

        if (!normTarget) {
            if (verb === 'manter') {
                return isMeaningConfirmation ? 'AMBIGUOUS_ACRONYM' : 'KEEP_ORIGINAL_SPELLING';
            }
            if (verb === 'confirmar' || verb === 'aceitar') {
                return normProp ? 'ACCEPT_PROPOSAL' : 'OTHER';
            }
            return isMeaningConfirmation ? 'AMBIGUOUS_ACRONYM' : 'OTHER';
        }

        // O complemento referencia explicitamente o significado proposto (sem negação)
        if (
            normProp &&
            normProp.length >= 2 &&
            (normTarget === normProp ||
                normTarget.includes(normProp) ||
                [
                    'correção',
                    'correcao',
                    'correção sugerida',
                    'correcao sugerida',
                    'interpretação',
                    'interpretacao',
                    'sugestão',
                    'sugestao',
                    'área sugerida',
                    'area sugerida'
                ].includes(normTarget))
        ) {
            return verb === 'manter' ? 'OTHER' : 'ACCEPT_PROPOSAL';
        }

        // O complemento referencia apenas a sigla/entrada original (ex.: "Usar TI", "Confirmar TI", "Manter TI")
        if (normOrig && normOrig.length >= 2 && normTarget === normOrig && normOrig !== normProp) {
            return isMeaningConfirmation ? 'AMBIGUOUS_ACRONYM' : 'KEEP_ORIGINAL_SPELLING';
        }

        if (verb === 'manter' && normTarget === 'como escrevi') {
            return isMeaningConfirmation ? 'AMBIGUOUS_ACRONYM' : 'KEEP_ORIGINAL_SPELLING';
        }

        return 'OTHER';
    }

    // 4. Resposta repetindo isoladamente a sigla/entrada original (ex.: "TI")
    if (normOrig && normOrig.length >= 2 && normMsg === normOrig && normOrig !== normProp) {
        return isMeaningConfirmation ? 'AMBIGUOUS_ACRONYM' : 'KEEP_ORIGINAL_SPELLING';
    }

    // 5. Confirmações afirmativas inequívocas ou indicação direta do significado proposto (ex.: "Sim, Tecnologia da Informação", "Não tenho dúvida: é Tecnologia da Informação")
    const genericAffirmative = [
        'sim',
        'confirmo',
        'sim, confirmo',
        'sim confirmo',
        'isso',
        'isso mesmo',
        'exato',
        'exatamente',
        'está correto',
        'esta correto',
        'concordo',
        'pode seguir'
    ];
    if (
        Boolean(normProp) &&
        (genericAffirmative.includes(lower) ||
            (normProp.length >= 2 && normMsg === normProp) ||
            (/^sim\b/i.test(lower) && normProp.length >= 2 && normMsg.includes(normProp)) ||
            (hasNegatedDoubt && normProp.length >= 2 && normMsg.includes(normProp)))
    ) {
        return 'ACCEPT_PROPOSAL';
    }

    return 'OTHER';
}


export class EditheAgent {
    public static readonly classifyPendingVerificationChoice = classifyPendingVerificationChoice;
    private static readonly MAX_STORED_CALL_TRACES = 50;
    private ai = new GeminiBrowserClient();
    private turnResponseCache = new Map<string, any>();
    private themes10Cache = new Map<string, EditheThemesCacheEntry>();
    private traceSequence = 0;
    public lastTenThemesTelemetry: EditheTenThemesTelemetry | null = null;
    public lastSemanticAuditTrace: EditheAiCallTraceRecord | null = null;
    public aiCallTraces: EditheAiCallTraceRecord[] = [];

    public clearAiCallTraces(): void {
        this.aiCallTraces = [];
        this.lastSemanticAuditTrace = null;
    }

    /**
     * Clona e higieniza estruturas de telemetria/auditoria garantindo ausência total de credenciais.
     */
    public static sanitizeWithoutCredentials<T>(value: T): T {
        const sensitiveKeyRegex = /^(?:api[_-]?key|gemini[_-]?api[_-]?key|x-goog-api-key|authorization|token|secret|password)$/i;
        const scrub = (node: any): any => {
            if (node === null || node === undefined) return node;
            if (typeof node === 'string') return redactSensitiveText(node);
            if (typeof node !== 'object') return node;
            if (Array.isArray(node)) return node.map(item => scrub(item));
            const out: Record<string, any> = {};
            for (const [k, v] of Object.entries(node)) {
                if (sensitiveKeyRegex.test(k)) {
                    out[k] = '[REDACTED]';
                } else {
                    out[k] = scrub(v);
                }
            }
            return out;
        };
        return scrub(value) as T;
    }

    private recordCallTrace(entry: Omit<EditheAiCallTraceRecord, 'traceId'>): EditheAiCallTraceRecord {
        this.traceSequence += 1;
        const sanitized = EditheAgent.sanitizeWithoutCredentials({
            traceId: this.traceSequence,
            ...entry
        });
        this.aiCallTraces.push(sanitized);
        if (this.aiCallTraces.length > EditheAgent.MAX_STORED_CALL_TRACES) {
            this.aiCallTraces.splice(0, this.aiCallTraces.length - EditheAgent.MAX_STORED_CALL_TRACES);
        }
        return sanitized;
    }

    private static isQuotaOrNetworkFailure(err: any): boolean {
        const msg = String(err?.message || err || '').toLowerCase();
        return (
            msg.includes('429') ||
            msg.includes('limite gratuito') ||
            msg.includes('alta demanda') ||
            msg.includes('resource_exhausted') ||
            msg.includes('quota') ||
            msg.includes('falha http') ||
            msg.includes('failed to fetch') ||
            msg.includes('network')
        );
    }

    public static createInitialState(course: string = ""): EditheSessionState {
        const rawCourse = String(course ?? "");
        const cleanCourse = rawCourse.trim();
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        if (isCourseLengthValid(rawCourse)) {
            return {
                active: true,
                paused: false,
                startedForCourse: cleanCourse,
                initialCourseVerified: false,
                currentStep: 'A',
                stepLabel: '01 · Identidade — Verificando Contexto',
                pathwayBadge: 'Revisão inicial',
                centralHeadline: 'Conferindo o curso / disciplina informado...',
                centralHelper: `Você escreveu "${cleanCourse}". A Edithe está verificando a escrita e o sentido acadêmico antes de avançar.`,
                centralProposal: null,
                pendingVerification: null,
                simulatedAction: `Analisar escrita e sentido do campo "Curso / Graduação": "${cleanCourse}".`,
                uiMode: 'text_field',
                interactionMode: 'card_choice',
                editheGuidance: null,
                activeField: {
                    id: 'contexto_academico',
                    label: 'Sua resposta ou confirmação',
                    placeholder: 'Aguarde um instante ou escreva aqui...',
                    value: ''
                },
                quickOptions: [],
                messages: [],
                technicalMessages: [],
                records: [
                    {
                        item: 'Contexto acadêmico',
                        textoOriginal: rawCourse,
                        propostaEdithe: 'Em análise inicial pela EDITHE...',
                        confirmadoAluno: '',
                        proposta: cleanCourse,
                        situacao: 'Informado pelo aluno'
                    }
                ],
                baseConfirmedByStudent: false,
                consolidatedBase: {
                    contextoAcademico: '',
                    nivelETipo: '',
                    temaDelimitado: '',
                    problemaPesquisa: '',
                    objetivoGeral: '',
                    objetivosEspecificos: [],
                    condicoesRestricoes: '',
                    pendenciasVerificacao: 'Disponibilidade de referências bibliográficas e eventuais normas específicas da instituição.'
                },
                generatedThemes10: [],
                generatedThemes10Audit: null,
                provisionalOptionId: null,
                confirmedOptionFrom10: null,
                selectedThemeFrom10: '',
                rechoiceUsed: false,
                rechoiceInProgress: false,
                courseCorrectionUsed: false,
                stepBackUsed: false,
                stepBackUsedMap: {},
                previousStepSnapshot: null,
                definitiveAcceptance: {
                    accepted: false,
                    declarationChecked: false,
                    acceptedAt: null,
                    optionId: null
                },
                pendingQuestionBeforePause: 'Qual é seu curso, disciplina ou área para este trabalho?'
            };
        }

        return {
            active: true,
            paused: false,
            startedForCourse: '',
            initialCourseVerified: true,
            currentStep: 'A',
            stepLabel: '01 · Identidade — Contexto Acadêmico',
            pathwayBadge: 'Início da jornada',
            centralHeadline: 'Qual é seu curso, disciplina ou área para este trabalho?',
            centralHelper: 'Saber sua área ajuda a direcionar exemplos, vocabulário e caminhos compatíveis com o seu trabalho.',
            centralProposal: null,
            pendingVerification: null,
            simulatedAction: 'Destacar o campo "Curso, disciplina ou área" na coluna central.',
            uiMode: 'text_field',
            interactionMode: 'card_choice',
            editheGuidance: null,
            activeField: {
                id: 'contexto_academico',
                label: 'Curso, disciplina ou área',
                placeholder: 'Ex: Pedagogia, Direito, Engenharia de Software, Enfermagem...',
                value: ''
            },
            quickOptions: [],
            messages: [
                {
                    role: 'edithe',
                    text: 'Olá! Eu sou a Edithe e vou acompanhar você na organização inicial da sua pesquisa.\n\nQual é seu curso, disciplina ou área para este trabalho?',
                    simulatedAction: 'Destacar o campo "Curso, disciplina ou área" na coluna central.',
                    timestamp: now
                }
            ],
            technicalMessages: [],
            records: [],
            baseConfirmedByStudent: false,
            consolidatedBase: {
                contextoAcademico: '',
                nivelETipo: '',
                temaDelimitado: '',
                problemaPesquisa: '',
                objetivoGeral: '',
                objetivosEspecificos: [],
                condicoesRestricoes: '',
                pendenciasVerificacao: 'Disponibilidade de referências bibliográficas e eventuais normas específicas da instituição.'
            },
            generatedThemes10: [],
            generatedThemes10Audit: null,
            provisionalOptionId: null,
            confirmedOptionFrom10: null,
            selectedThemeFrom10: '',
            rechoiceUsed: false,
            rechoiceInProgress: false,
            courseCorrectionUsed: false,
            stepBackUsed: false,
            stepBackUsedMap: {},
            previousStepSnapshot: null,
            definitiveAcceptance: {
                accepted: false,
                declarationChecked: false,
                acceptedAt: null,
                optionId: null
            },
            pendingQuestionBeforePause: 'Qual é seu curso, disciplina ou área para este trabalho?'
        };
    }

    public buildPauseReport(session: EditheSessionState): string {
        const informados = session.records.filter(r => r.situacao === 'Informado pelo aluno' || r.situacao === 'Informação desconhecida');
        const ajustados = session.records.filter(r => r.situacao === 'Ajustado pela EDITHE');
        const propostos = session.records.filter(r => r.situacao === 'Proposto pela EDITHE');
        const confirmados = session.records.filter(r => r.situacao === 'Confirmado pelo aluno');
        const pendencias = session.records.filter(r => r.situacao === 'Dependente de verificação externa');

        const fmt = (arr: EditheRecordItem[]) =>
            arr.length > 0
                ? arr.map(r => `• ${r.item} | 1. Escrito: "${r.textoOriginal || '—'}" | 2. Proposto/Ajustado EDITHE: "${r.propostaEdithe || '—'}" | 3. Confirmado: "${r.confirmadoAluno || 'Pendente/Não atribuído'}" (${r.situacao})`).join('\n')
                : '• Nenhum item registrado nesta categoria até o momento.';

        return [
            '⏸️ TESTE PAUSADO (Fora do papel da EDITHE)',
            '',
            `1. Ponto atual do roteiro: Passo ${session.currentStep} (${session.stepLabel})`,
            `2. Informações fornecidas:\n${fmt(informados)}`,
            `3. Ajustes automáticos da EDITHE (contextuais):\n${fmt(ajustados)}`,
            `4. Interpretações / correções ainda aguardando esclarecimento:\n${fmt(propostos)}`,
            `5. Decisões / correções confirmadas pelo aluno:\n${fmt(confirmados)}`,
            `6. Pendências / verificação externa:\n${pendencias.length > 0 ? fmt(pendencias) : '• Disponibilidade de referências e regras institucionais específicas ainda dependem de verificação.'}`,
            `7. Próxima ação prevista: Retomar o Passo ${session.currentStep} aguardando resposta sobre: "${session.pendingQuestionBeforePause || session.centralHeadline}"`
        ].join('\n');
    }

    public async processStudentTurn(
        session: EditheSessionState,
        userMessage: string,
        attachment?: EditheAttachment,
        options?: { isInitialCourseEntry?: boolean; interactionSource?: 'central' | 'edithe_help' | 'chat' }
    ): Promise<EditheSessionState> {
        const trimmedCmd = userMessage.trim().toUpperCase();
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        // Comandos do responsável pelo teste
        if (trimmedCmd === 'PAUSAR TESTE') {
            const report = this.buildPauseReport(session);
            return {
                ...session,
                paused: true,
                messages: [
                    ...session.messages,
                    { role: 'user', text: userMessage, timestamp: now },
                    { role: 'supervisor', text: report, timestamp: now }
                ]
            };
        }

        if (trimmedCmd === 'RETOMAR TESTE') {
            const resumeMsg = `De volta ao nosso atendimento! Estávamos neste ponto:\n\n${session.pendingQuestionBeforePause || session.centralHeadline}`;
            return {
                ...session,
                paused: false,
                messages: [
                    ...session.messages,
                    { role: 'user', text: userMessage, timestamp: now },
                    {
                        role: 'edithe',
                        text: resumeMsg,
                        simulatedAction: `Retomar exibição do Passo ${session.currentStep} na coluna central.`,
                        timestamp: now
                    }
                ]
            };
        }

        if (trimmedCmd === 'REINICIAR TESTE') {
            return EditheAgent.createInitialState('');
        }

        if (session?.definitiveAcceptance?.accepted) {
            throw new Error('Base confirmada definitivamente. Não é possível retornar ou alterá-la pela EDITHE.');
        }

        if (
            session?.rechoiceUsed &&
            !session?.rechoiceInProgress &&
            Array.isArray(session?.generatedThemes10) &&
            session.generatedThemes10.length > 0
        ) {
            throw new Error('Oportunidade de reescolha utilizada. Revise integralmente a base antes de confirmar.');
        }

        if (options?.isInitialCourseEntry && !isCourseLengthValid(userMessage)) {
            throw new Error(COURSE_MIN_LENGTH_MESSAGE);
        }

        // Economia de requisição no Passo I: ao clicar em "Confirmar Base e Gerar 10 Temas" sem pendências abertas,
        // valida os registros localmente preservando as 3 camadas e segue direto para a geração dos 10 temas.
        // Ajustes automáticos da EDITHE já listados no Passo I para conferência são validados pelo clique do aluno;
        // apenas propostas ainda pendentes ("Proposto pela EDITHE") exigem esclarecimento prévio.
        const hasUnconfirmedAcronymCourseInRecords = session.records.some(r => {
            const k = String(r.item || '')
                .toLowerCase()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .trim();
            const isCourseRec = k.includes('contexto') || /(?:^|\s)curso(?:\s|$|\/)/.test(k);
            return (
                isCourseRec &&
                r.situacao === 'Proposto pela EDITHE' &&
                isCourseAcronymLink(r.textoOriginal, r.propostaEdithe)
            );
        });
        if (
            session.currentStep === 'I' &&
            !session.pendingVerification?.awaitingConfirmation &&
            !hasUnconfirmedAcronymCourseInRecords &&
            !attachment &&
            userMessage.trim() === 'Confirmo integralmente a base apresentada na tabela de revisão.'
        ) {
            const confirmedRecords: EditheRecordItem[] = session.records.map(r => {
                if (
                    r.situacao === 'Dependente de verificação externa' ||
                    r.situacao === 'Informação desconhecida' ||
                    r.situacao === 'Ajustado pela EDITHE'
                ) {
                    return r;
                }
                const cleanEditheProposal =
                    r.propostaEdithe && r.propostaEdithe !== 'Em análise inicial pela EDITHE...'
                        ? r.propostaEdithe
                        : '';
                const resolvedConfirmed = (
                    r.confirmadoAluno ||
                    (r.situacao === 'Proposto pela EDITHE' ? cleanEditheProposal : '') ||
                    r.proposta ||
                    r.textoOriginal ||
                    ''
                ).trim();
                return {
                    ...r,
                    confirmadoAluno: resolvedConfirmed,
                    proposta: resolvedConfirmed,
                    situacao: 'Confirmado pelo aluno'
                };
            });

            const syncedConsolidatedBase = EditheAgent.syncConsolidatedBaseFromConfirmedRecords(
                session.consolidatedBase,
                confirmedRecords,
                session.startedForCourse
            );

            const resolvedConfirmedCourse =
                syncedConsolidatedBase.contextoAcademico.trim() || session.startedForCourse;

            return {
                ...session,
                paused: false,
                initialCourseVerified: true,
                startedForCourse: resolvedConfirmedCourse,
                currentStep: 'CONFIRMED',
                stepLabel: 'Base Validada · Pronta para os 10 Temas',
                pathwayBadge: 'Base confirmada',
                centralHeadline: 'Tudo pronto!',
                centralHelper: 'Sua base de pesquisa foi validada com sucesso e está pronta para a geração dos temas.',
                centralProposal: null,
                pendingVerification: null,
                simulatedAction: 'Confirmar todos os registros validados pelo aluno e liberar geração dos 10 temas.',
                uiMode: 'review_table',
                activeField: null,
                quickOptions: [],
                records: confirmedRecords,
                consolidatedBase: syncedConsolidatedBase,
                baseConfirmedByStudent: true,
                messages: [
                    ...session.messages,
                    { role: 'user', text: userMessage, timestamp: now },
                    {
                        role: 'edithe',
                        text: 'Excelente! Sua base de pesquisa foi confirmada integralmente. Vou encaminhá-la agora para gerar as 10 opções de temas.',
                        simulatedAction: 'Validar base confirmada pelo aluno e iniciar geração dos 10 temas.',
                        timestamp: now
                    }
                ]
            };
        }

        // MODO HÍBRIDO (BD Local + API sob necessidade):
        // 1) Curso já validado em BD (sem dúvida expressa): entra direto no Passo B com 0 chamadas à API.
        // 2) Cliques em opções fixas padrão do Passo B ("Já tenho um tema", "Tenho somente uma ideia", etc.):
        //    salva em BD/sessão e avança localmente para o Passo C com 0 chamadas à API.
        // 3) Cliques em opções fixas de modalidade no Passo C (sem texto livre novo):
        //    salva nível/tipo e condições localmente e avança com 0 chamadas à API.
        const isHybridEligible =
            !attachment &&
            !session.pendingVerification?.awaitingConfirmation &&
            options?.interactionSource !== 'edithe_help' &&
            !isHelpOrDontKnowRequest(userMessage, options?.interactionSource) &&
            !hasStudentUncertaintyExpression(userMessage);

        if (isHybridEligible && options?.isInitialCourseEntry && session.messages.length === 0) {
            const cachedCourse = lookupValidatedCourseFromBD(userMessage);
            if (cachedCourse) {
                const rawTrimmed = userMessage.trim();
                const wasAdjusted = cachedCourse !== rawTrimmed;
                const preservedNonCourseRecords = (session.records || []).filter(r => {
                    const k = String(r.item || '').toLowerCase();
                    return !(k.includes('contexto') || k.includes('curso'));
                });
                const courseRec: EditheRecordItem = wasAdjusted
                    ? {
                          item: 'Contexto acadêmico',
                          textoOriginal: userMessage,
                          propostaEdithe: cachedCourse,
                          confirmadoAluno: '',
                          proposta: cachedCourse,
                          situacao: 'Ajustado pela EDITHE'
                      }
                    : {
                          item: 'Contexto acadêmico',
                          textoOriginal: userMessage,
                          propostaEdithe: cachedCourse,
                          confirmadoAluno: cachedCourse,
                          proposta: cachedCourse,
                          situacao: 'Confirmado pelo aluno'
                      };
                const replyTxt = wasAdjusted
                    ? `Registrei seu curso como ${cachedCourse}.`
                    : `Curso registrado em ${cachedCourse}.`;
                return {
                    ...session,
                    paused: false,
                    initialCourseVerified: true,
                    startedForCourse: cachedCourse,
                    currentStep: 'B',
                    stepLabel: '02 · Ponto de Partida',
                    pathwayBadge: 'Jornada Ativa (BD)',
                    centralHeadline: `Ponto de partida em ${cachedCourse}`,
                    centralHelper: 'Você já tem um tema para o trabalho ou quer ajuda para encontrar um?',
                    centralProposal: null,
                    pendingVerification: null,
                    simulatedAction: 'Curso reconhecido no banco de dados local · avançando direto ao Passo B.',
                    uiMode: 'choice_cards',
                    interactionMode: 'card_choice',
                    editheGuidance: {
                        mode: 'standby_card_sufficient',
                        title: 'EDITHE · Apoio contextual da etapa',
                        message: replyTxt,
                        examples: [],
                        nextActionCue: 'Selecione uma opção no card à esquerda.',
                        stageStep: 'B'
                    },
                    activeField: {
                        id: 'central_response_field',
                        label: 'Ou descreva diretamente sua ideia/tema',
                        placeholder: 'Escreva com suas palavras...',
                        value: ''
                    },
                    quickOptions: [...PASSO_B_DEFAULT_QUICK_OPTIONS],
                    records: [...preservedNonCourseRecords, courseRec],
                    consolidatedBase: {
                        ...session.consolidatedBase,
                        contextoAcademico: cachedCourse
                    },
                    pendingQuestionBeforePause: 'Você já tem um tema para o trabalho ou quer ajuda para encontrar um?',
                    messages: [
                        ...session.messages,
                        { role: 'user', text: `Curso / Disciplina informado: ${userMessage}`, timestamp: now },
                        {
                            role: 'edithe',
                            text: replyTxt,
                            simulatedAction: 'Avançar direto ao Passo B via BD local.',
                            timestamp: now
                        }
                    ]
                };
            }
        }

        if (isHybridEligible && session.currentStep === 'B') {
            const cleanChoice = userMessage.trim();
            const matchedPassoBOption = PASSO_B_DEFAULT_QUICK_OPTIONS.find(
                opt => opt.toLowerCase() === cleanChoice.toLowerCase()
            );
            if (matchedPassoBOption) {
                const activeCourseName =
                    session.consolidatedBase.contextoAcademico ||
                    session.startedForCourse ||
                    'sua área';
                const updatedRecords = [
                    ...session.records.filter(r => !String(r.item || '').toLowerCase().includes('ponto de partida')),
                    {
                        item: 'Ponto de partida',
                        textoOriginal: cleanChoice,
                        propostaEdithe: matchedPassoBOption,
                        confirmadoAluno: matchedPassoBOption,
                        proposta: matchedPassoBOption,
                        situacao: 'Confirmado pelo aluno' as RecordStatus
                    }
                ];

                let nextHeadline = 'Qual é a sua ideia inicial e o tipo de trabalho?';
                let nextHelper = `Conte o que já pensou em ${activeCourseName} ou escolha uma modalidade abaixo.`;
                let nextLabel = 'Descreva sua ideia ou tema e o tipo de trabalho';
                let nextPlaceholder = 'Ex.: TCC sobre inclusão escolar nos anos iniciais...';
                let nextQuickOpts: string[] = [];

                if (matchedPassoBOption === 'Já tenho um tema') {
                    nextHeadline = 'Qual é o tema que você já escolheu e para qual tipo de trabalho?';
                    nextHelper = 'Escreva o tema como ele está agora (mesmo que precise de ajustes) e informe se é TCC, artigo ou monografia.';
                    nextLabel = 'Seu tema atual e tipo de trabalho';
                    nextPlaceholder = 'Ex.: TCC sobre alfabetização lúdica na escola pública...';
                } else if (matchedPassoBOption === 'Tenho somente uma ideia') {
                    nextHeadline = 'Conte com suas palavras qual é a sua ideia inicial';
                    nextHelper = 'Pode escrever de forma simples o assunto ou problema que chamou sua atenção, junto com o tipo de trabalho (TCC, artigo, etc.).';
                    nextLabel = 'Sua ideia inicial';
                    nextPlaceholder = 'Ex.: Quero falar sobre jogos educativos na alfabetização (TCC)...';
                } else if (matchedPassoBOption === 'Não tenho tema nem ideia') {
                    nextHeadline = 'Qual é o tipo de trabalho e o seu alcance de pesquisa?';
                    nextHelper = `Escolha uma modalidade abaixo para continuarmos em ${activeCourseName}, ou clique em "Pedir ajuda à EDITHE" para ver sugestões de assuntos.`;
                    nextLabel = 'Tipo de trabalho e preferência (opcional)';
                    nextPlaceholder = 'Ex.: TCC bibliográfico sobre educação inclusiva...';
                    nextQuickOpts = [...HYBRID_PASSO_C_MODALIDADES];
                } else {
                    nextHeadline = 'Qual era o tema anterior e o que foi apontado na rejeição?';
                    nextHelper = 'Conte brevemente o tema e a observação do orientador para ajustarmos o recorte juntos.';
                    nextLabel = 'Tema anterior e motivo da rejeição';
                    nextPlaceholder = 'Ex.: O orientador achou o tema muito amplo...';
                }

                return {
                    ...session,
                    paused: false,
                    currentStep: 'C',
                    stepLabel: '03 · Ideia Inicial e Condições',
                    pathwayBadge: 'Jornada Ativa (BD)',
                    centralHeadline: nextHeadline,
                    centralHelper: nextHelper,
                    centralProposal: null,
                    pendingVerification: null,
                    simulatedAction: `Ponto de partida "${matchedPassoBOption}" salvo localmente (0 chamadas à IA).`,
                    uiMode: nextQuickOpts.length > 0 ? 'choice_cards' : 'text_field',
                    interactionMode: 'card_choice',
                    editheGuidance: {
                        mode: 'standby_card_sufficient',
                        title: 'EDITHE · Apoio contextual da etapa',
                        message: `Registrei: "${matchedPassoBOption}".`,
                        examples: [],
                        nextActionCue: 'Responda no card à esquerda.',
                        stageStep: 'C'
                    },
                    activeField: {
                        id: 'central_response_field',
                        label: nextLabel,
                        placeholder: nextPlaceholder,
                        value: ''
                    },
                    quickOptions: nextQuickOpts,
                    records: updatedRecords,
                    pendingQuestionBeforePause: nextHeadline,
                    messages: [
                        ...session.messages,
                        { role: 'user', text: cleanChoice, timestamp: now },
                        {
                            role: 'edithe',
                            text: `Registrei que você selecionou "${matchedPassoBOption}".`,
                            simulatedAction: 'Avançar localmente ao Passo C.',
                            timestamp: now
                        }
                    ]
                };
            }
        }

        if (isHybridEligible && session.currentStep === 'C') {
            const cleanChoice = userMessage.trim();
            const matchedPassoCOpt = HYBRID_PASSO_C_MODALIDADES.find(
                opt => opt.toLowerCase() === cleanChoice.toLowerCase()
            );
            if (matchedPassoCOpt) {
                const activeCourseName =
                    session.consolidatedBase.contextoAcademico ||
                    session.startedForCourse ||
                    'sua área';
                const [nivelParte, condParte] = matchedPassoCOpt.split('·').map(s => s.trim());
                const updatedRecords = [
                    ...session.records.filter(r => !String(r.item || '').toLowerCase().includes('nível e tipo')),
                    {
                        item: 'Nível e tipo de trabalho',
                        textoOriginal: cleanChoice,
                        propostaEdithe: matchedPassoCOpt,
                        confirmadoAluno: matchedPassoCOpt,
                        proposta: matchedPassoCOpt,
                        situacao: 'Confirmado pelo aluno' as RecordStatus
                    }
                ];
                return {
                    ...session,
                    paused: false,
                    currentStep: 'D',
                    stepLabel: '04 · Assunto e Recorte Temático',
                    pathwayBadge: 'Jornada Ativa (BD)',
                    centralHeadline: `Qual assunto ou situação de ${activeCourseName} mais chama sua atenção?`,
                    centralHelper: 'Escreva um assunto de interesse para a EDITHE delimitar seu tema, ou clique em "Pedir ajuda à EDITHE" para receber exemplos concretos.',
                    centralProposal: null,
                    pendingVerification: null,
                    simulatedAction: 'Condições salvas localmente · aguardando assunto de interesse.',
                    uiMode: 'text_field',
                    interactionMode: 'card_choice',
                    editheGuidance: {
                        mode: 'standby_card_sufficient',
                        title: 'EDITHE · Apoio contextual da etapa',
                        message: `Registrei: ${matchedPassoCOpt}.`,
                        examples: [],
                        nextActionCue: 'Descreva um assunto no card ou peça ajuda à EDITHE.',
                        stageStep: 'D'
                    },
                    activeField: {
                        id: 'central_response_field',
                        label: 'Assunto ou área de interesse',
                        placeholder: `Ex.: Desafios atuais ou práticas em ${activeCourseName}...`,
                        value: ''
                    },
                    quickOptions: [],
                    records: updatedRecords,
                    consolidatedBase: {
                        ...session.consolidatedBase,
                        nivelETipo: nivelParte || matchedPassoCOpt,
                        condicoesRestricoes: condParte || 'Pesquisa bibliográfica'
                    },
                    pendingQuestionBeforePause: `Qual assunto ou situação de ${activeCourseName} mais chama sua atenção?`,
                    messages: [
                        ...session.messages,
                        { role: 'user', text: cleanChoice, timestamp: now },
                        {
                            role: 'edithe',
                            text: `Registrei: ${matchedPassoCOpt}.`,
                            simulatedAction: 'Avançar localmente ao Passo D.',
                            timestamp: now
                        }
                    ]
                };
            }
        }

        SystemConfig.log('EditheAgent', 'INFO', `Processando turno da Edithe (Passo atual: ${session.currentStep})...`);

        const LEGACY_STUCK_REPLY = 'Poderia me contar um pouco mais para continuarmos?';
        const cleanedSessionMessages = session.messages.filter(
            m => !(m.role === 'edithe' && m.text.trim() === LEGACY_STUCK_REPLY)
        );

        const historyTranscript = cleanedSessionMessages
            .filter(m => m.role !== 'supervisor')
            .slice(-14)
            .map(m => `${m.role === 'edithe' ? 'EDITHE' : 'ALUNO'}: ${m.text}${m.attachmentName ? ` [Anexo: ${m.attachmentName}]` : ''}`)
            .join('\n\n');

        const stateContext = JSON.stringify({
            currentStep: session.currentStep,
            pendingVerification: session.pendingVerification || null,
            records: session.records,
            consolidatedBase: session.consolidatedBase,
            baseConfirmedByStudent: session.baseConfirmedByStudent
        }, null, 2);

        const entryContextLine = options?.isInitialCourseEntry
            ? `ENTRADA INICIAL DO CAMPO "CURSO / GRADUAÇÃO" DIGITADA PELO ALUNO AO ABRIR A EDITHE:\n"${userMessage}"\n(Apresente-se brevemente como Edithe e interprete a entrada considerando o contexto acadêmico.\n- ERROS EVIDENTES DE DIGITAÇÃO/GRAFIA/ACENTUAÇÃO, MAIÚSCULAS/MINÚSCULAS OU SIGLAS/ABREVIAÇÕES COM SIGNIFICADO IDENTIFICÁVEL NO CONTEXTO (ex.: "PEDAGOGIA", "pedagogia", "pedagojia" → "Pedagogia"; "TI" → "Tecnologia da Informação"; "ADM" → "Administração"): corrija/expanda AUTOMATICAMENTE sem pedir confirmação, comunique brevemente o que ajustou e avance DIRETAMENTE para currentStep="B" com as 4 quickOptions ["Já tenho um tema", "Tenho somente uma ideia", "Não tenho tema nem ideia", "Meu tema foi rejeitado pelo orientador"]. Nos records, preserve textoOriginal literal, coloque a forma ajustada/expandida em propostaEdithe, deixe confirmadoAluno="" e use situacao="Ajustado pela EDITHE". Esse ajuste será exibido na lista final (Passo I) para o aluno conferir e validar.\n- SOMENTE QUANDO EXTREMAMENTE NECESSÁRIO — sigla realmente desconhecida sem sentido identificável, AMBIGUIDADE REAL sem resposta clara ou DÚVIDA EXPRESSA PELO ALUNO (ex.: "acho que é...", "talvez...", "?"): permaneça em currentStep="A", NÃO converta dúvida em certeza e solicite esclarecimento usando os cards existentes com situacao="Proposto pela EDITHE" e confirmadoAluno="".\n- Se o nome já estiver correto no padrão de apresentação e sem dúvida/ambiguidade, comunique brevemente e avance diretamente para currentStep="B".)`
            : `NOVA MENSAGEM DO ALUNO:\n"${userMessage}"`;

        const isHelpTurnRequested =
            !options?.isInitialCourseEntry &&
            isHelpOrDontKnowRequest(userMessage, options?.interactionSource);

        let promptText = `
ESTADO ATUAL DA ORIENTAÇÃO:
${stateContext}

MODO DE INTERAÇÃO ATUAL: ${session.interactionMode || 'card_choice'} · ORIGEM DO ENVIO: ${options?.interactionSource || 'central'}

HISTÓRICO RECENTE DA CONVERSA:
${historyTranscript || '(Início da conversa)'}

${entryContextLine}
`;

        if (attachment?.textContent) {
            promptText += `\nMATERIAL COMPLEMENTAR ENVIADO PELO ALUNO (${attachment.name}):\n"""\n${attachment.textContent.slice(0, 8000)}\n"""\n(Aplique as regras do PASSO H + interpretação contextual: explique brevemente o que acrescenta à etapa atual e pergunte apenas o necessário.)\n`;
        } else if (attachment?.base64Data) {
            promptText += `\nO aluno anexou o arquivo "${attachment.name}" (${attachment.mimeType}). Aplique as regras do PASSO H analisando apenas o que for efetivamente legível no anexo.\n`;
        }

        promptText += `
TAREFA OBRIGATÓRIA DE VERIFICAÇÃO CONTEXTUAL, CONTINUIDADE E RESPOSTA:
1. AUTONOMIA PROATIVA E INTERPRETAÇÃO CONTEXTUAL DA ENTRADA ATUAL:
   - Se houver erro evidente de digitação, grafia, acentuação, maiúsculas/minúsculas ou sigla/termo cujo sentido seja claramente identificável no contexto (ex.: "PEDAGOGIA", "pedagojia" → "Pedagogia", "TI" → "Tecnologia da Informação"): NÃO acione card de confirmação (use verificationIssueType="nenhum"), ajuste automaticamente mantendo textoOriginal literal, preenchendo propostaEdithe com a forma ajustada, confirmadoAluno="" e situacao="Ajustado pela EDITHE", comunique o ajuste e avance o roteiro diretamente. A lista de ajustes será exibida ao aluno no Passo I para conferência e validação.
   - SOMENTE quando EXTREMAMENTE NECESSÁRIO — DÚVIDA EXPRESSA PELO ALUNO (ex.: "acho que", "talvez", "não sei se", "?"), AMBIGUIDADE GENUÍNA sem sentido identificável, SENTIDO CONCEITUAL EQUIVOCADO grave ("sentido_conceitual") ou CONTRADIÇÃO DIRETA ("contradicao"):
     * Defina verificationIssueType com a categoria correspondente ("ambiguidade", "sentido_conceitual" ou "contradicao") — NUNCA trate dúvida expressa pelo aluno como certeza;
     * Preencha verificationTargetItem (ex: "Contexto acadêmico", "Ideia inicial", "Tema inicial"), verificationOriginal (trecho exato como o aluno escreveu), verificationSuggestion (proposta ou interpretação da EDITHE) e verificationExplanation (motivo breve e gentil);
     * Em "reply", apresente claramente sua pergunta de esclarecimento e NÃO avance de passo antes de o aluno esclarecer/confirmar;
     * Em "quickOptions", para siglas pendentes use ["Sim, <Significado Proposto>", "Não, é outra área ou disciplina"] (NUNCA use a falsa escolha "Manter '<sigla>'"); para esclarecimentos conceituais ou contradições use opções curtas coerentes com os cards existentes;
     * Em "records", registre as 3 camadas com textoOriginal (entrada literal do aluno), propostaEdithe (proposta/significado da EDITHE), confirmadoAluno="" (VAZIO!) e situacao="Proposto pela EDITHE".
   * ATENÇÃO: Se havia "pendingVerification" aguardando confirmação do significado de uma sigla (ex: "TI" -> "Tecnologia da Informação"):
     - Se o aluno confirmou explicitamente o significado proposto (ex: "Sim, Tecnologia da Informação", "Sim", "Confirmo"): marque o item em "records" com situacao="Confirmado pelo aluno", preencha "confirmadoAluno" com o significado confirmado ("Tecnologia da Informação"), MANTENHA "textoOriginal" com o texto literal que o aluno digitou antes (ex: "TI") e avance ao próximo passo!
     - Se o aluno respondeu com dúvida ("talvez", "acho que", "ainda preciso confirmar"), apenas com a própria sigla (ex: "Usar TI", "Confirmar TI", "TI") ou negou a interpretação (ex: "Não, é outra área ou disciplina", "Usar TI, não Tecnologia da Informação"): NÃO confirme "Tecnologia da Informação" nem defina o sentido apenas pela sigla! Permaneça em currentStep="A", mantenha confirmadoAluno="" e situacao="Proposto pela EDITHE" e solicite esclarecimento.

2. CONTINUIDADE ENTRE CARD E EDITHE (SEM PERGUNTAS DUPLICADAS):
   - Se o card já oferecer opções suficientes ("quickOptions" não vazio ou "uiMode"="review_table"), NÃO repita a pergunta do card em "reply" ou em "editheGuidanceMessage": use "reply" apenas para confirmar o que acabou de registrar (ex.: "Registrei seu curso como Pedagogia.") e deixe a pergunta/opções exclusivamente no card ("centralHeadline", "centralHelper", "quickOptions").
   - Se o aluno pediu ajuda ou respondeu "Ainda não sei" (${isHelpTurnRequested ? 'CASO ATIVO NESTE TURNO' : 'quando aplicável'}): explique com clareza apenas sobre a etapa atual (sem abrir conversas paralelas), preencha "editheGuidanceMessage" com orientação prática e "editheGuidanceExamples" com 2 ou 3 exemplos concretos ligados ao curso e à etapa atual.
   - Se o aluno esclareceu sua decisão após uma orientação da EDITHE: registre a escolha nos "records"/"consolidatedBase", atualize o card para a próxima ação e avance diretamente sem pedir que o aluno repita a resposta.

3. REGRAS DE SAÍDA:
   - NUNCA deixe "reply" vazio.
   - Em "currentStep", retorne APENAS uma destas strings exatas: "A", "B", "C", "D", "E", "F", "G", "H", "I" ou "CONFIRMED".
   - Sempre que você sugerir um recorte de tema delimitado (Passo D), problema (Passo E), objetivo geral (Passo F) ou objetivos específicos (Passo G), preencha "centralProposalLabel" e "centralProposalText" com o texto exato da proposta e mantenha situacao="Proposto pela EDITHE" e confirmadoAluno="" até o aluno confirmar!
   - REGRA VISUAL OBRIGATÓRIA PARA LISTAS: sempre que apresentar qualquer lista numerada (1., 2., 3...) ou com bullets (•, -), inclusive em "centralProposalText", "reply", "editheGuidanceMessage" e "records" (ex.: Objetivos específicos no Passo G), escreva CADA ITEM EM UMA LINHA SEPARADA (\n), um abaixo do outro — NUNCA coloque vários itens numerados em texto corrido na mesma linha.
   - Quando chegar ao Passo I, apresente todos os registros completos na tabela de revisão (uiMode="review_table"). Quando o aluno confirmar explicitamente o Passo I, defina currentStep="CONFIRMED" e baseConfirmedByStudent=true.
`;

        const buildContents = (extraInstruction: string = '') => {
            const fullPrompt = extraInstruction ? `${promptText}\n${extraInstruction}` : promptText;
            if (attachment?.base64Data && attachment.mimeType) {
                return {
                    parts: [
                        {
                            inlineData: {
                                mimeType: attachment.mimeType,
                                data: attachment.base64Data
                            }
                        },
                        { text: fullPrompt }
                    ]
                };
            }
            return fullPrompt;
        };

        const parseModelJson = (rawText: string): any => {
            let clean = String(rawText || '').trim();
            if (!clean) return null;
            clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
            try {
                const obj = JSON.parse(clean);
                return Array.isArray(obj) ? obj[0] : obj;
            } catch {
                const firstBrace = clean.indexOf('{');
                const lastBrace = clean.lastIndexOf('}');
                if (firstBrace >= 0 && lastBrace > firstBrace) {
                    const sliced = clean.slice(firstBrace, lastBrace + 1);
                    try {
                        const obj = JSON.parse(sliced);
                        return Array.isArray(obj) ? obj[0] : obj;
                    } catch {
                        return null;
                    }
                }
                return null;
            }
        };

        const turnCacheKey = !attachment?.base64Data
            ? JSON.stringify({
                  step: session.currentStep,
                  initial: Boolean(options?.isInitialCourseEntry),
                  source: options?.interactionSource || 'central',
                  interactionMode: session.interactionMode || 'card_choice',
                  msg: userMessage.trim(),
                  attText: attachment?.textContent || '',
                  pending: session.pendingVerification || null,
                  records: session.records,
                  base: session.consolidatedBase
              })
            : '';

        let parsed: any = turnCacheKey ? this.turnResponseCache.get(turnCacheKey) || null : null;
        let lastErr: any = null;
        let skipSecondAttempt = false;

        // Tentativa 1: Schema estruturado com suporte às 3 camadas e verificação linguística/conceitual
        if (!parsed) {
            try {
                const res = await this.ai.models.generateContent({
                    model: MODEL,
                    contents: buildContents(),
                    config: {
                        systemInstruction: EDITHE_SYSTEM_INSTRUCTION,
                        temperature: 0.25,
                        responseMimeType: "application/json",
                        responseSchema: {
                            type: Type.OBJECT,
                            properties: {
                                reply: { type: Type.STRING },
                                simulatedAction: { type: Type.STRING },
                                currentStep: { type: Type.STRING },
                                stepLabel: { type: Type.STRING },
                                pathwayBadge: { type: Type.STRING },
                                centralHeadline: { type: Type.STRING },
                                centralHelper: { type: Type.STRING },
                                editheGuidanceMessage: { type: Type.STRING },
                                editheGuidanceExamples: {
                                    type: Type.ARRAY,
                                    items: { type: Type.STRING }
                                },
                                verificationIssueType: { type: Type.STRING },
                                verificationTargetItem: { type: Type.STRING },
                                verificationOriginal: { type: Type.STRING },
                                verificationSuggestion: { type: Type.STRING },
                                verificationExplanation: { type: Type.STRING },
                                centralProposalLabel: { type: Type.STRING },
                                centralProposalText: { type: Type.STRING },
                                uiMode: { type: Type.STRING },
                                fieldLabel: { type: Type.STRING },
                                fieldPlaceholder: { type: Type.STRING },
                                fieldPrefill: { type: Type.STRING },
                                quickOptions: {
                                    type: Type.ARRAY,
                                    items: { type: Type.STRING }
                                },
                                pendingQuestion: { type: Type.STRING },
                                baseConfirmedByStudent: { type: Type.BOOLEAN },
                                detectedCourse: { type: Type.STRING },
                                records: {
                                    type: Type.ARRAY,
                                    items: {
                                        type: Type.OBJECT,
                                        properties: {
                                            item: { type: Type.STRING },
                                            textoOriginal: { type: Type.STRING },
                                            propostaEdithe: { type: Type.STRING },
                                            confirmadoAluno: { type: Type.STRING },
                                            situacao: { type: Type.STRING }
                                        },
                                        required: ["item", "textoOriginal", "propostaEdithe", "confirmadoAluno", "situacao"]
                                    }
                                },
                                consolidatedBase: {
                                    type: Type.OBJECT,
                                    properties: {
                                        contextoAcademico: { type: Type.STRING },
                                        nivelETipo: { type: Type.STRING },
                                        temaDelimitado: { type: Type.STRING },
                                        problemaPesquisa: { type: Type.STRING },
                                        objetivoGeral: { type: Type.STRING },
                                        objetivosEspecificos: {
                                            type: Type.ARRAY,
                                            items: { type: Type.STRING },
                                            description: 'Lista com 3 a 5 objetivos específicos em elementos separados do array (NUNCA agrupados em 1 única string)'
                                        },
                                        condicoesRestricoes: { type: Type.STRING },
                                        pendenciasVerificacao: { type: Type.STRING }
                                    }
                                }
                            },
                            required: [
                                "reply",
                                "currentStep",
                                "stepLabel",
                                "centralHeadline",
                                "centralHelper",
                                "verificationIssueType",
                                "uiMode",
                                "quickOptions",
                                "baseConfirmedByStudent",
                                "records"
                            ]
                        }
                    }
                });
                parsed = parseModelJson(res.text);
            } catch (err1) {
                lastErr = err1;
                if (EditheAgent.isQuotaOrNetworkFailure(err1)) {
                    skipSecondAttempt = true;
                } else {
                    SystemConfig.log('EditheAgent', 'WARNING', `Tentativa 1 falhou (${err1}); acionando recuperação automática JSON...`);
                }
            }
        }

        // Tentativa 2 (Recuperação automática sem responseSchema rígido SOMENTE se o erro foi de formatação JSON, nunca em erro 429/rede)
        if (!skipSecondAttempt && (!parsed || typeof parsed.reply !== 'string' || !parsed.reply.trim())) {
            try {
                const fallbackFormatHint = `
FORMATO JSON OBRIGATÓRIO DE SAÍDA (retorne APENAS um objeto JSON válido com estas chaves):
{
  "reply": "fala acolhedora e objetiva da Edithe com 1 pergunta principal",
  "simulatedAction": "ação na coluna central",
  "currentStep": "A | B | C | D | E | F | G | H | I | CONFIRMED",
  "stepLabel": "rótulo do passo",
  "pathwayBadge": "etiqueta curta",
  "centralHeadline": "pergunta ou título curto na coluna central",
  "centralHelper": "apoio curto de 1 frase",
  "verificationIssueType": "nenhum | escrita_gramatica | sentido_conceitual | ambiguidade | contradicao",
  "verificationTargetItem": "nome do item verificado ou vazio",
  "verificationOriginal": "trecho literal escrito pelo aluno ou vazio",
  "verificationSuggestion": "correção ou opções propostas pela Edithe ou vazio",
  "verificationExplanation": "explicação breve do motivo ou vazio",
  "centralProposalLabel": "rótulo da proposta em avaliação ou vazio",
  "centralProposalText": "texto exato do recorte/pergunta/objetivo proposto ou vazio",
  "uiMode": "choice_cards | text_field | review_table",
  "fieldLabel": "rótulo do campo",
  "fieldPlaceholder": "placeholder do campo",
  "fieldPrefill": "",
  "quickOptions": ["Opção 1", "Opção 2"],
  "pendingQuestion": "pergunta pendente",
  "baseConfirmedByStudent": false,
  "detectedCourse": "",
  "records": [{ "item": "...", "textoOriginal": "...", "propostaEdithe": "...", "confirmadoAluno": "", "situacao": "Ajustado pela EDITHE | Proposto pela EDITHE | Confirmado pelo aluno" }],
  "consolidatedBase": {
    "contextoAcademico": "",
    "nivelETipo": "",
    "temaDelimitado": "",
    "problemaPesquisa": "",
    "objetivoGeral": "",
    "objetivosEspecificos": [],
    "condicoesRestricoes": "",
    "pendenciasVerificacao": ""
  }
}`;
                const resRetry = await this.ai.models.generateContent({
                    model: MODEL,
                    contents: buildContents(fallbackFormatHint),
                    config: {
                        systemInstruction: EDITHE_SYSTEM_INSTRUCTION,
                        temperature: 0.25,
                        responseMimeType: "application/json"
                    }
                });
                parsed = parseModelJson(resRetry.text);
            } catch (err2) {
                lastErr = err2;
            }
        }

        if (turnCacheKey && parsed && typeof parsed.reply === 'string' && parsed.reply.trim()) {
            this.turnResponseCache.set(turnCacheKey, parsed);
        }

        const cleanReply = typeof parsed?.reply === 'string' ? parsed.reply.trim() : '';
        if (!parsed || !cleanReply) {
            throw new Error(
                lastErr?.message ||
                'A Edithe não conseguiu concluir a resposta neste instante. Clique em "Tentar novamente" para reenviar sua mensagem.'
            );
        }

        const normalizeIssueType = (raw: any): VerificationIssueType => {
            const val = String(raw || '').trim().toLowerCase();
            if (val.includes('escrita') || val.includes('gramat') || val.includes('ortograf') || val.includes('morfolog')) return 'escrita_gramatica';
            if (val.includes('sentido') || val.includes('conceit') || val.includes('signific')) return 'sentido_conceitual';
            if (val.includes('ambig')) return 'ambiguidade';
            if (val.includes('contrad') || val.includes('diverg')) return 'contradicao';
            return 'nenhum';
        };

        const normItemKey = (itemName: string): string =>
            String(itemName || '')
                .toLowerCase()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .trim();

        const isCourseRecordKey = (k: string): boolean =>
            k.includes('contexto') || /(?:^|\s)curso(?:\s|$|\/)/.test(k);

        let issueType = normalizeIssueType(parsed.verificationIssueType);
        const rawUnconfirmedRec = Array.isArray(parsed.records)
            ? [...parsed.records].reverse().find((r: any) => !String(r?.situacao || '').toLowerCase().includes('confirmado') && (r?.textoOriginal || r?.propostaEdithe))
            : null;
        let verOriginal = String(parsed.verificationOriginal || rawUnconfirmedRec?.textoOriginal || '').trim();
        let verSuggestion = String(parsed.verificationSuggestion || rawUnconfirmedRec?.propostaEdithe || '').trim();
        const verExplanation = String(parsed.verificationExplanation || '').trim();
        let verTargetItem = String(parsed.verificationTargetItem || rawUnconfirmedRec?.item || '').trim();

        const prevRecordsMap = new Map<string, EditheRecordItem>();
        session.records.forEach(pr => {
            prevRecordsMap.set(normItemKey(pr.item), pr);
        });
        const prevCourseRec = session.records.find(pr => isCourseRecordKey(normItemKey(pr.item)));

        let finalReply = cleanReply;

        // TRAVA DETERMINÍSTICA DE TURNO 1 (Entrada Inicial do Curso):
        // 1. Dúvida expressa pelo aluno, siglas sem significado confirmado (ex.: "TI") e ambiguidade real
        //    permanecem no Passo A utilizando os cards existentes ("Proposto pela EDITHE", confirmadoAluno="").
        // 2. Erros evidentes de digitação/grafia/acentuação ou variação de maiúsculas/minúsculas com intenção
        //    clara (ex.: "PEDAGOGIA", "pedagogia", "pedagojia", "pedagolia" -> "Pedagogia") são ajustados
        //    automaticamente pela EDITHE (situacao="Ajustado pela EDITHE", textoOriginal preservado,
        //    confirmadoAluno="") e avançam diretamente ao Passo B sem confirmação manual.
        let forcedTurn1CourseVerification = false;
        let forcedTurn1AcronymMeaningFlow = false;
        let forcedTurn1UncertaintyFlow = false;
        let turn1AutoAdjustedCourse: string | null = null;
        let turn1CleanExactCourse: string | null = null;

        if (options?.isInitialCourseEntry) {
            const cleanInitialCourse = userMessage.trim();
            const normInitialCourse = normalizeComparableCourse(cleanInitialCourse);
            const studentExpressedUncertainty = hasStudentUncertaintyExpression(cleanInitialCourse);
            const rawParsedCourseRec = Array.isArray(parsed.records)
                ? parsed.records.find((r: any) => isCourseRecordKey(normItemKey(String(r?.item || ''))))
                : null;
            const candidateReplacements = [
                verSuggestion !== 'Em análise inicial pela EDITHE...' ? verSuggestion : '',
                String(rawParsedCourseRec?.propostaEdithe || '').trim(),
                String(rawParsedCourseRec?.confirmadoAluno || '').trim(),
                String(rawParsedCourseRec?.proposta || '').trim(),
                String(parsed.consolidatedBase?.contextoAcademico || '').trim(),
                String(parsed.detectedCourse || '').trim()
            ].filter(
                c =>
                    c &&
                    c !== 'Em análise inicial pela EDITHE...' &&
                    c !== 'Aguardando esclarecimento da área/disciplina pelo aluno'
            );

            const isSingleClearCourseCandidate = (c: string): boolean =>
                isCourseLengthValid(c) &&
                !/[?]/.test(c) &&
                !/\s+ou\s+/i.test(c) &&
                !hasStudentUncertaintyExpression(c);

            const divergentCourseProposal = candidateReplacements.find(
                c => isCourseLengthValid(c) && normalizeComparableCourse(c) !== normInitialCourse
            );

            const isUnexpandedShortAcronym =
                !divergentCourseProposal &&
                cleanInitialCourse.length >= 2 &&
                cleanInitialCourse.length <= 5 &&
                !/\s/.test(cleanInitialCourse) &&
                /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(cleanInitialCourse) &&
                cleanInitialCourse === cleanInitialCourse.toUpperCase();

            const isAcronymFlow =
                Boolean(divergentCourseProposal && isCourseAcronymLink(cleanInitialCourse, divergentCourseProposal)) ||
                isUnexpandedShortAcronym;

            if (studentExpressedUncertainty) {
                forcedTurn1CourseVerification = true;
                forcedTurn1UncertaintyFlow = true;
                issueType =
                    issueType === 'sentido_conceitual' || issueType === 'contradicao'
                        ? issueType
                        : 'ambiguidade';
                verTargetItem = verTargetItem || prevCourseRec?.item || 'Contexto acadêmico';
                verOriginal = cleanInitialCourse;
                const clearCandidateForDoubt = candidateReplacements.find(
                    c =>
                        isSingleClearCourseCandidate(c) &&
                        normalizeComparableCourse(c) !== normInitialCourse &&
                        !isCourseAcronymLink(cleanInitialCourse, c)
                );
                verSuggestion = clearCandidateForDoubt ? formatCoursePresentationCase(clearCandidateForDoubt) : '';
                if (!finalReply.includes('?') || /registrei\s+seu\s+curso/i.test(finalReply)) {
                    finalReply = verSuggestion
                        ? `Percebi que você expressou dúvida ao informar "${cleanInitialCourse}". Antes de registrar, você gostaria de confirmar se o curso ou área é "${verSuggestion}", ou prefere esclarecer outra opção?`
                        : `Percebi que você expressou dúvida em "${cleanInitialCourse}". Para orientar sua pesquisa corretamente, a qual curso, disciplina ou área você deseja se dedicar?`;
                }
            } else if (isAcronymFlow) {
                if (divergentCourseProposal && isSingleClearCourseCandidate(divergentCourseProposal)) {
                    // Nova diretriz de autonomia: se a EDITHE já identificou o significado no contexto (ex.: "TI" -> "Tecnologia da Informação"),
                    // corrige/expande automaticamente sem perguntar, registra como "Ajustado pela EDITHE" (preservando "TI" em textoOriginal)
                    // e avança direto ao Passo B; o ajuste será exibido na lista final (Passo I) para o aluno conferir e validar.
                    turn1AutoAdjustedCourse = formatCoursePresentationCase(divergentCourseProposal);
                    issueType = 'nenhum';
                    verOriginal = '';
                    verSuggestion = '';
                    const alreadyMentionsTarget =
                        finalReply.includes(turn1AutoAdjustedCourse) &&
                        !/voc[eê]\s+est[aá]\s+se\s+referindo|confirma|qual\s+[eé]\s+a\s+[aá]rea/i.test(finalReply);
                    if (!alreadyMentionsTarget) {
                        finalReply = `Olá! Eu sou a Edithe. Registrei sua área como ${turn1AutoAdjustedCourse} (a partir de "${cleanInitialCourse}") — você poderá conferir e validar esse ajuste na revisão final.\n\nVocê já tem um tema para o trabalho ou quer ajuda para encontrar um?`;
                    }
                } else {
                    // Sigla desconhecida sem sentido identificável: permanece no Passo A para esclarecer
                    forcedTurn1CourseVerification = true;
                    forcedTurn1AcronymMeaningFlow = Boolean(isUnexpandedShortAcronym);
                    issueType = 'ambiguidade';
                    verTargetItem = verTargetItem || prevCourseRec?.item || 'Contexto acadêmico';
                    verOriginal = cleanInitialCourse;
                    verSuggestion = '';
                    if (!finalReply.includes('?')) {
                        finalReply = `Você informou a sigla "${cleanInitialCourse}" (ela pode permanecer no campo Disciplina). Para orientar sua pesquisa corretamente, a qual área ou disciplina "${cleanInitialCourse}" se refere?`;
                    }
                }
            } else if (
                issueType === 'ambiguidade' ||
                issueType === 'sentido_conceitual' ||
                issueType === 'contradicao'
            ) {
                // Ambiguidade real sem solução clara, sentido conceitual duvidoso ou contradição permanece no Passo A com os cards existentes
                forcedTurn1CourseVerification = true;
                verTargetItem = verTargetItem || prevCourseRec?.item || 'Contexto acadêmico';
                verOriginal = cleanInitialCourse;
                verSuggestion =
                    divergentCourseProposal && !/[?]/.test(divergentCourseProposal)
                        ? divergentCourseProposal
                        : verSuggestion;
            } else {
                // Intenção clara identificada no contexto (nenhum erro grave/ambiguidade, ou apenas grafia/acentuação/maiúsculas)
                let candidateResolved = '';
                if (divergentCourseProposal && isSingleClearCourseCandidate(divergentCourseProposal)) {
                    candidateResolved = formatCoursePresentationCase(divergentCourseProposal);
                } else {
                    const sameMeaningCandidate = candidateReplacements.find(
                        c =>
                            isSingleClearCourseCandidate(c) &&
                            normalizeComparableCourse(c) === normInitialCourse
                    );
                    candidateResolved = formatCoursePresentationCase(
                        sameMeaningCandidate || cleanInitialCourse
                    );
                }

                if (candidateResolved && candidateResolved !== cleanInitialCourse) {
                    turn1AutoAdjustedCourse = candidateResolved;
                    issueType = 'nenhum';
                    verOriginal = '';
                    verSuggestion = '';
                    const alreadyMentionsTarget =
                        finalReply.includes(candidateResolved) &&
                        !/confirma\s+a\s+corre|deseja\s+confirmar|qual\s+[eé]\s+o\s+curso/i.test(finalReply);
                    if (!alreadyMentionsTarget) {
                        finalReply = `Olá! Eu sou a Edithe e vou acompanhar você na organização inicial da sua pesquisa. Registrei seu curso como ${candidateResolved}.\n\nVocê já tem um tema para o trabalho ou quer ajuda para encontrar um?`;
                    } else if (!/registrei\s+seu\s+curso/i.test(finalReply)) {
                        finalReply = `Registrei seu curso como ${candidateResolved}.\n\n${finalReply}`;
                    }
                } else if (candidateResolved) {
                    turn1CleanExactCourse = candidateResolved;
                    issueType = 'nenhum';
                    verOriginal = '';
                    verSuggestion = '';
                }
            }
        }

        // Resolução determinística quando o aluno responde a uma verificação pendente de Curso/Disciplina (M1.01-D02):
        // - Aceita o significado proposto somente com confirmação inequívoca (ex.: "Sim, Tecnologia da Informação");
        // - Bloqueia confirmação silenciosa em respostas ambíguas ("Usar TI", "Confirmar TI") ou negativas
        //   ("Usar TI, não Tecnologia da Informação", "Não, é outra área ou disciplina").
        let pendingCourseResolution: {
            mode: 'KEEP_ORIGINAL_SPELLING' | 'ACCEPT_PROPOSAL' | 'CLARIFIED_NEW_MEANING';
            originalRaw: string;
            proposalValue: string;
            confirmedValue: string;
        } | null = null;

        let forcedPendingCourseClarification: {
            reason: 'AMBIGUOUS_ACRONYM' | 'REJECT_PROPOSAL' | 'UNCERTAIN_MEANING';
            originalRaw: string;
            originalClean: string;
            proposalClean: string;
        } | null = null;

        if (!options?.isInitialCourseEntry && prevCourseRec) {
            const hadCoursePendingProposal =
                prevCourseRec.situacao === 'Proposto pela EDITHE' ||
                (Boolean(session.pendingVerification?.awaitingConfirmation) &&
                    (isCourseRecordKey(normItemKey(session.pendingVerification?.targetItem || '')) ||
                        normalizeComparableCourse(session.pendingVerification?.studentOriginal) ===
                            normalizeComparableCourse(prevCourseRec.textoOriginal)));

            if (hadCoursePendingProposal) {
                const origRaw = prevCourseRec.textoOriginal || session.startedForCourse;
                const origClean = origRaw.trim();
                const propClean = (
                    (prevCourseRec.propostaEdithe &&
                    prevCourseRec.propostaEdithe !== 'Em análise inicial pela EDITHE...' &&
                    prevCourseRec.propostaEdithe !== 'Aguardando esclarecimento da área/disciplina pelo aluno'
                        ? prevCourseRec.propostaEdithe
                        : '') ||
                    session.pendingVerification?.editheCorrection ||
                    ''
                ).trim();

                const choice = classifyPendingVerificationChoice(
                    userMessage,
                    origClean,
                    propClean,
                    session.pendingVerification?.issueType
                );

                if (choice === 'ACCEPT_PROPOSAL' && isCourseLengthValid(propClean)) {
                    issueType = 'nenhum';
                    pendingCourseResolution = {
                        mode: 'ACCEPT_PROPOSAL',
                        originalRaw: origRaw,
                        proposalValue: propClean,
                        confirmedValue: propClean
                    };
                } else if (choice === 'KEEP_ORIGINAL_SPELLING' && isCourseLengthValid(origClean)) {
                    issueType = 'nenhum';
                    pendingCourseResolution = {
                        mode: 'KEEP_ORIGINAL_SPELLING',
                        originalRaw: origRaw,
                        proposalValue: propClean,
                        confirmedValue: origClean
                    };
                } else if (
                    choice === 'AMBIGUOUS_ACRONYM' ||
                    choice === 'REJECT_PROPOSAL' ||
                    choice === 'UNCERTAIN_MEANING'
                ) {
                    forcedPendingCourseClarification = {
                        reason: choice,
                        originalRaw: origRaw,
                        originalClean: origClean,
                        proposalClean: propClean
                    };
                    issueType = 'ambiguidade';
                    verTargetItem = prevCourseRec.item || 'Contexto acadêmico';
                    verOriginal = origClean;
                    verSuggestion = choice === 'REJECT_PROPOSAL' ? '' : propClean;
                } else if (choice === 'OTHER') {
                    // Verifica se o aluno informou por extenso uma outra área válida ou se a IA tentou confirmar silenciosamente a proposta anterior / sigla pura
                    const rawParsedCourseRec = Array.isArray(parsed.records)
                        ? parsed.records.find((r: any) => isCourseRecordKey(normItemKey(String(r?.item || ''))))
                        : null;
                    const modelAttemptedConfirm =
                        String(rawParsedCourseRec?.situacao || '').toLowerCase().includes('confirmado') ||
                        normalizeIssueType(parsed.verificationIssueType) === 'nenhum';
                    const modelCandidateConfirmed = String(
                        rawParsedCourseRec?.confirmadoAluno ||
                            parsed.consolidatedBase?.contextoAcademico ||
                            ''
                    ).trim();

                    const normCandidate = normalizeComparableCourse(modelCandidateConfirmed);
                    const normOrig = normalizeComparableCourse(origClean);
                    const normProp = normalizeComparableCourse(propClean);
                    const normUserMsg = normalizeComparableCourse(userMessage);

                    const isExplicitNewValidMeaning =
                        isCourseLengthValid(modelCandidateConfirmed) &&
                        normCandidate !== normOrig &&
                        (!normProp || normCandidate !== normProp) &&
                        (normUserMsg === normCandidate || normUserMsg.includes(normCandidate));

                    if (issueType === 'nenhum' && isExplicitNewValidMeaning) {
                        pendingCourseResolution = {
                            mode: 'CLARIFIED_NEW_MEANING',
                            originalRaw: origRaw,
                            proposalValue: modelCandidateConfirmed,
                            confirmedValue: modelCandidateConfirmed
                        };
                    } else if (modelAttemptedConfirm && !isExplicitNewValidMeaning) {
                        forcedPendingCourseClarification = {
                            reason: 'AMBIGUOUS_ACRONYM',
                            originalRaw: origRaw,
                            originalClean: origClean,
                            proposalClean: propClean
                        };
                        issueType = 'ambiguidade';
                        verTargetItem = prevCourseRec.item || 'Contexto acadêmico';
                        verOriginal = origClean;
                        verSuggestion = propClean;
                    }
                }
            }
        }

        // Autonomia pós-Turno 1: se a IA identificou apenas erro de escrita/gramática ou ajuste claro de termo
        // sem dúvida expressa pelo aluno, aplica automaticamente como "Ajustado pela EDITHE" sem travar com card de confirmação.
        if (
            !options?.isInitialCourseEntry &&
            !forcedPendingCourseClarification &&
            issueType === 'escrita_gramatica' &&
            !hasStudentUncertaintyExpression(userMessage)
        ) {
            issueType = 'nenhum';
            verOriginal = '';
            verSuggestion = '';
        }

        const hasActiveVerificationIssue =
            forcedTurn1CourseVerification ||
            forcedPendingCourseClarification !== null ||
            (issueType !== 'nenhum' && Boolean(verOriginal || verSuggestion || userMessage.trim()));

        if (forcedPendingCourseClarification) {
            const { reason, originalClean, proposalClean } = forcedPendingCourseClarification;
            if (reason === 'REJECT_PROPOSAL') {
                const mentionsClarificationQuestion =
                    finalReply.includes('?') &&
                    (!proposalClean ||
                        !new RegExp(`registrei\\s+["'“‘]?${proposalClean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(finalReply));
                if (!mentionsClarificationQuestion) {
                    finalReply = proposalClean
                        ? `Entendido — não vamos considerar "${proposalClean}". A sigla "${originalClean}" pode permanecer no campo Disciplina; por favor, informe a qual curso, disciplina ou área você está se referindo.`
                        : `A sigla "${originalClean}" pode permanecer no campo Disciplina; por favor, informe a qual curso, disciplina ou área você está se referindo.`;
                }
            } else {
                const hasClearMeaningQuestion =
                    finalReply.includes('?') &&
                    !/\bmanter\b/i.test(finalReply) &&
                    !/registrei|avançamos|avancamos/i.test(finalReply);
                if (!hasClearMeaningQuestion) {
                    finalReply = proposalClean
                        ? `A sigla "${originalClean}" pode continuar exibida no campo Disciplina, mas preciso confirmar seu significado acadêmico antes de avançar. Você está se referindo à área de ${proposalClean}?`
                        : `A sigla "${originalClean}" pode continuar exibida no campo Disciplina, mas preciso saber seu significado acadêmico antes de avançar. A qual área ou disciplina "${originalClean}" se refere?`;
                }
            }
        }

        const activeVerificationAlert: EditheVerificationAlert | null = hasActiveVerificationIssue
            ? {
                  issueType,
                  targetItem: verTargetItem || 'Entrada do aluno',
                  studentOriginal: verOriginal || userMessage.trim(),
                  editheCorrection: verSuggestion,
                  explanation:
                      forcedPendingCourseClarification?.reason === 'REJECT_PROPOSAL'
                          ? `A interpretação anterior foi recusada. Esclareça a área ou disciplina correspondente a "${forcedPendingCourseClarification.originalClean}".`
                          : forcedPendingCourseClarification?.reason === 'UNCERTAIN_MEANING'
                          ? `Há incerteza ou dúvida sobre a área correspondente a "${forcedPendingCourseClarification.originalClean}". Por favor, confirme se é realmente "${forcedPendingCourseClarification.proposalClean}" ou informe outra área.`
                          : forcedPendingCourseClarification?.reason === 'AMBIGUOUS_ACRONYM'
                          ? `A sigla "${forcedPendingCourseClarification.originalClean}" pode permanecer no campo Disciplina, mas seu significado acadêmico precisa ser confirmado.`
                          : forcedTurn1UncertaintyFlow
                          ? `Há incerteza ou dúvida na entrada "${verOriginal || userMessage.trim()}". Esclareça qual curso ou área pretende registrar antes de avançar.`
                          : verExplanation,
                  awaitingConfirmation: true
              }
            : null;

        const normalizeStep = (raw: any, fallback: EditheSessionState['currentStep']): EditheSessionState['currentStep'] => {
            const upper = String(raw || '').trim().toUpperCase();
            if (!upper) return fallback;
            if (upper.includes('CONFIRM')) return 'CONFIRMED';
            const cleaned = upper.replace(/^(PASSO|ETAPA|STEP)\s*/i, '').trim();
            const firstChar = cleaned.charAt(0);
            if (['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'].includes(firstChar)) {
                return firstChar as EditheSessionState['currentStep'];
            }
            return fallback;
        };

        const rawNormalizedStep = normalizeStep(parsed.currentStep, session.currentStep);
        const nextStep: EditheSessionState['currentStep'] =
            forcedTurn1CourseVerification || forcedPendingCourseClarification
                ? 'A'
                : (turn1AutoAdjustedCourse || turn1CleanExactCourse) && rawNormalizedStep === 'A'
                ? 'B'
                : rawNormalizedStep;

        const normalizeStatus = (s: string): RecordStatus => {
            const lower = (s || '').toLowerCase();
            if (lower.includes('ajustad')) return 'Ajustado pela EDITHE';
            if (lower.includes('confirmado')) return 'Confirmado pelo aluno';
            if (lower.includes('proposto') || lower.includes('edithe') || lower.includes('sugerid')) return 'Proposto pela EDITHE';
            if (lower.includes('verificação') || lower.includes('externa') || lower.includes('dependente')) return 'Dependente de verificação externa';
            if (lower.includes('desconhecid')) return 'Informação desconhecida';
            return 'Informado pelo aluno';
        };

        const isMetaTurn = isButtonOrShortConfirmation(userMessage, session.quickOptions);

        const sanitizedRecords: EditheRecordItem[] = Array.isArray(parsed.records) && parsed.records.length > 0
            ? parsed.records.map((r: any): EditheRecordItem => {
                  const itemLabel = String(r.item || '').trim();
                  const key = normItemKey(itemLabel);
                  const isCourseItem = isCourseRecordKey(key);
                  const prev = prevRecordsMap.get(key) || (isCourseItem ? prevCourseRec : undefined);
                  let status = normalizeStatus(String(r.situacao || ''));

                  if (isCourseItem && turn1AutoAdjustedCourse) {
                      return {
                          item: prev?.item || itemLabel || 'Contexto acadêmico',
                          textoOriginal: prev?.textoOriginal || userMessage,
                          propostaEdithe: turn1AutoAdjustedCourse,
                          confirmadoAluno: '',
                          proposta: turn1AutoAdjustedCourse,
                          situacao: 'Ajustado pela EDITHE'
                      };
                  }

                  if (
                      isCourseItem &&
                      !options?.isInitialCourseEntry &&
                      !pendingCourseResolution &&
                      !forcedPendingCourseClarification &&
                      prev?.situacao === 'Ajustado pela EDITHE' &&
                      !userMessage.toLowerCase().includes('atualizei meu curso')
                  ) {
                      return prev;
                  }

                  if (isCourseItem && forcedPendingCourseClarification) {
                      const pendingProposalLabel =
                          forcedPendingCourseClarification.reason === 'REJECT_PROPOSAL'
                              ? 'Aguardando esclarecimento da área/disciplina pelo aluno'
                              : (forcedPendingCourseClarification.proposalClean ||
                                  'Aguardando esclarecimento da área/disciplina pelo aluno');
                      return {
                          item: prev?.item || itemLabel || 'Contexto acadêmico',
                          textoOriginal: forcedPendingCourseClarification.originalRaw,
                          propostaEdithe: pendingProposalLabel,
                          confirmadoAluno: '',
                          proposta: forcedPendingCourseClarification.originalClean,
                          situacao: 'Proposto pela EDITHE'
                      };
                  }

                  if (isCourseItem && pendingCourseResolution) {
                      return {
                          item: prev?.item || itemLabel || 'Contexto acadêmico',
                          textoOriginal: pendingCourseResolution.originalRaw,
                          propostaEdithe: pendingCourseResolution.proposalValue,
                          confirmadoAluno: pendingCourseResolution.confirmedValue,
                          proposta: pendingCourseResolution.confirmedValue,
                          situacao: 'Confirmado pelo aluno'
                      };
                  }

                  const isTargetOfNewIssue =
                      hasActiveVerificationIssue &&
                      (
                          (verTargetItem && normItemKey(verTargetItem) === key) ||
                          (isCourseItem && forcedTurn1CourseVerification) ||
                          (verOriginal && String(r.textoOriginal || '').trim() === verOriginal)
                      );

                  // TRAVA DETERMINÍSTICA 1: Se a EDITHE acabou de apontar dúvida/ambiguidade neste item,
                  // ele JAMAIS pode nascer como "Confirmado pelo aluno" antes da resposta do estudante!
                  if (isTargetOfNewIssue) {
                      status = 'Proposto pela EDITHE';
                  }

                  // TRAVA DETERMINÍSTICA 2 (Camada 1 — O Erro / Texto Original do Aluno):
                  // Preserva de forma imutável o texto original com erro (ou espaços extremos de digitação) caso já registrado.
                  let camadaOriginal = String(r.textoOriginal || r.proposta || '').trim();
                  if (isCourseItem && prev?.textoOriginal) {
                      camadaOriginal = prev.textoOriginal;
                  } else if (
                      prev?.textoOriginal &&
                      (isMetaTurn ||
                          !camadaOriginal ||
                          camadaOriginal === String(r.confirmadoAluno || '').trim() ||
                          prev.textoOriginal.trim() === camadaOriginal)
                  ) {
                      camadaOriginal = prev.textoOriginal;
                  } else if (isTargetOfNewIssue && verOriginal) {
                      camadaOriginal = verOriginal;
                  }

                  // TRAVA DETERMINÍSTICA 3 (Camada 2 — A Correção / Proposta da EDITHE):
                  let camadaPropostaEdithe = String(r.propostaEdithe || '').trim();
                  if (isTargetOfNewIssue && verSuggestion) {
                      camadaPropostaEdithe = verSuggestion;
                  } else if (
                      isTargetOfNewIssue &&
                      (forcedTurn1AcronymMeaningFlow || forcedTurn1UncertaintyFlow) &&
                      !verSuggestion
                  ) {
                      camadaPropostaEdithe = 'Aguardando esclarecimento da área/disciplina pelo aluno';
                  } else if (!camadaPropostaEdithe && prev?.propostaEdithe && prev.propostaEdithe !== 'Em análise inicial pela EDITHE...') {
                      camadaPropostaEdithe = prev.propostaEdithe;
                  } else if (
                      !camadaPropostaEdithe &&
                      (status === 'Proposto pela EDITHE' || status === 'Ajustado pela EDITHE')
                  ) {
                      camadaPropostaEdithe = String(r.proposta || '').trim();
                  }

                  // Se o item foi marcado como Ajuste automático da EDITHE sem que haja proposta distinta, garante coerência
                  // E JAMAIS preenche confirmadoAluno em itens ajustados automaticamente pelo sistema!
                  let camadaConfirmado = '';
                  if (status === 'Confirmado pelo aluno' && !isTargetOfNewIssue) {
                      const prevWasConfirmed =
                          prev?.situacao === 'Confirmado pelo aluno' && Boolean(prev.confirmadoAluno?.trim());
                      const rawConfirmedFromModel = String(r.confirmadoAluno || '').trim();
                      const prevRejectedProposal =
                          isCourseItem &&
                          prevWasConfirmed &&
                          Boolean(prev?.propostaEdithe?.trim()) &&
                          normalizeComparableCourse(prev!.confirmadoAluno) ===
                              normalizeComparableCourse(prev!.textoOriginal) &&
                          normalizeComparableCourse(prev!.propostaEdithe) !==
                              normalizeComparableCourse(prev!.confirmadoAluno);

                      if (
                          prevRejectedProposal &&
                          (!rawConfirmedFromModel ||
                              normalizeComparableCourse(rawConfirmedFromModel) ===
                                  normalizeComparableCourse(prev!.propostaEdithe))
                      ) {
                          camadaConfirmado = prev!.confirmadoAluno.trim();
                      } else {
                          camadaConfirmado =
                              rawConfirmedFromModel ||
                              (prevWasConfirmed ? prev!.confirmadoAluno.trim() : '') ||
                              String(r.proposta || '').trim() ||
                              camadaPropostaEdithe ||
                              camadaOriginal.trim();
                      }
                  }

                  const valorAtivo =
                      camadaConfirmado ||
                      (status === 'Proposto pela EDITHE' || status === 'Ajustado pela EDITHE'
                          ? (camadaPropostaEdithe || String(r.proposta || '').trim() || camadaOriginal.trim())
                          : (camadaOriginal.trim() || camadaPropostaEdithe || String(r.proposta || '').trim()));

                  return {
                      item: itemLabel,
                      textoOriginal: camadaOriginal,
                      propostaEdithe: camadaPropostaEdithe,
                      confirmadoAluno: camadaConfirmado,
                      proposta: valorAtivo,
                      situacao: status
                  };
              }).filter((r: EditheRecordItem) => r.item && (r.textoOriginal || r.propostaEdithe || r.confirmadoAluno || r.proposta))
            : session.records.map(pr => {
                  if (isCourseRecordKey(normItemKey(pr.item)) && turn1AutoAdjustedCourse) {
                      return {
                          ...pr,
                          textoOriginal: pr.textoOriginal || userMessage,
                          propostaEdithe: turn1AutoAdjustedCourse,
                          confirmadoAluno: '',
                          proposta: turn1AutoAdjustedCourse,
                          situacao: 'Ajustado pela EDITHE' as const
                      };
                  }
                  if (isCourseRecordKey(normItemKey(pr.item)) && forcedTurn1CourseVerification) {
                      return {
                          ...pr,
                          textoOriginal: pr.textoOriginal || userMessage,
                          propostaEdithe:
                              verSuggestion || 'Aguardando esclarecimento da área/disciplina pelo aluno',
                          confirmadoAluno: '',
                          proposta: verSuggestion || userMessage.trim(),
                          situacao: 'Proposto pela EDITHE' as const
                      };
                  }
                  if (isCourseRecordKey(normItemKey(pr.item)) && forcedPendingCourseClarification) {
                      return {
                          ...pr,
                          textoOriginal: forcedPendingCourseClarification.originalRaw,
                          propostaEdithe:
                              forcedPendingCourseClarification.reason === 'REJECT_PROPOSAL'
                                  ? 'Aguardando esclarecimento da área/disciplina pelo aluno'
                                  : (forcedPendingCourseClarification.proposalClean || pr.propostaEdithe),
                          confirmadoAluno: '',
                          proposta: forcedPendingCourseClarification.originalClean,
                          situacao: 'Proposto pela EDITHE'
                      };
                  }
                  if (isCourseRecordKey(normItemKey(pr.item)) && pendingCourseResolution) {
                      return {
                          ...pr,
                          textoOriginal: pendingCourseResolution.originalRaw,
                          propostaEdithe: pendingCourseResolution.proposalValue,
                          confirmadoAluno: pendingCourseResolution.confirmedValue,
                          proposta: pendingCourseResolution.confirmedValue,
                          situacao: 'Confirmado pelo aluno'
                      };
                  }
                  return pr;
              });

        // Garante que "Contexto acadêmico" e "Fonte tipográfica escolhida" nunca se percam se a IA omiti-los
        if (
            !sanitizedRecords.some(sr => isCourseRecordKey(normItemKey(sr.item))) &&
            (prevCourseRec ||
                forcedTurn1CourseVerification ||
                turn1AutoAdjustedCourse ||
                pendingCourseResolution ||
                forcedPendingCourseClarification)
        ) {
            if (turn1AutoAdjustedCourse) {
                sanitizedRecords.unshift({
                    item: prevCourseRec?.item || 'Contexto acadêmico',
                    textoOriginal: prevCourseRec?.textoOriginal || userMessage,
                    propostaEdithe: turn1AutoAdjustedCourse,
                    confirmadoAluno: '',
                    proposta: turn1AutoAdjustedCourse,
                    situacao: 'Ajustado pela EDITHE'
                });
            } else if (forcedPendingCourseClarification) {
                sanitizedRecords.unshift({
                    item: prevCourseRec?.item || 'Contexto acadêmico',
                    textoOriginal: forcedPendingCourseClarification.originalRaw,
                    propostaEdithe:
                        forcedPendingCourseClarification.reason === 'REJECT_PROPOSAL'
                            ? 'Aguardando esclarecimento da área/disciplina pelo aluno'
                            : (forcedPendingCourseClarification.proposalClean ||
                                'Aguardando esclarecimento da área/disciplina pelo aluno'),
                    confirmadoAluno: '',
                    proposta: forcedPendingCourseClarification.originalClean,
                    situacao: 'Proposto pela EDITHE'
                });
            } else if (pendingCourseResolution) {
                sanitizedRecords.unshift({
                    item: prevCourseRec?.item || 'Contexto acadêmico',
                    textoOriginal: pendingCourseResolution.originalRaw,
                    propostaEdithe: pendingCourseResolution.proposalValue,
                    confirmadoAluno: pendingCourseResolution.confirmedValue,
                    proposta: pendingCourseResolution.confirmedValue,
                    situacao: 'Confirmado pelo aluno'
                });
            } else if (forcedTurn1CourseVerification) {
                sanitizedRecords.unshift({
                    item: prevCourseRec?.item || 'Contexto acadêmico',
                    textoOriginal: prevCourseRec?.textoOriginal || userMessage,
                    propostaEdithe:
                        verSuggestion || 'Aguardando esclarecimento da área/disciplina pelo aluno',
                    confirmadoAluno: '',
                    proposta: verSuggestion || userMessage.trim(),
                    situacao: 'Proposto pela EDITHE'
                });
            } else if (prevCourseRec) {
                sanitizedRecords.unshift(prevCourseRec);
            }
        }

        session.records.forEach(prevRec => {
            const exists = sanitizedRecords.some(sr => normItemKey(sr.item) === normItemKey(prevRec.item));
            if (!exists && normItemKey(prevRec.item).includes('fonte')) {
                sanitizedRecords.unshift(prevRec);
            }
        });

        const rawModelQuickOptions: string[] = Array.isArray(parsed.quickOptions)
            ? parsed.quickOptions.slice(0, 4)
            : [];
        const hasLegacyFalseDichotomyInOptions = rawModelQuickOptions.some(opt =>
            /^(?:prefiro\s+|quero\s+)?manter\b/i.test(String(opt || '').trim())
        );
        const hasConfirmationArtifactOptions = rawModelQuickOptions.some(opt =>
            /confirmar\s+corre|manter\s+como\s+escrevi/i.test(String(opt || '').trim())
        );

        const explicitProposalText = String(parsed.centralProposalText || '').trim();
        const explicitProposalLabel = String(parsed.centralProposalLabel || '').trim();
        const latestProposedRecord = [...sanitizedRecords].reverse().find(r => r.situacao === 'Proposto pela EDITHE');
        const hasStageProposalCard =
            !hasActiveVerificationIssue &&
            ['D', 'E', 'F', 'G'].includes(nextStep) &&
            (Boolean(explicitProposalText) || Boolean(latestProposedRecord));

        let resolvedQuickOptions: string[];
        if (forcedPendingCourseClarification) {
            if (forcedPendingCourseClarification.reason === 'REJECT_PROPOSAL') {
                resolvedQuickOptions = [];
            } else if (forcedPendingCourseClarification.proposalClean) {
                resolvedQuickOptions = [
                    `Sim, ${forcedPendingCourseClarification.proposalClean}`,
                    'Não, é outra área ou disciplina'
                ];
            } else {
                resolvedQuickOptions = [];
            }
        } else if (forcedTurn1UncertaintyFlow) {
            resolvedQuickOptions = verSuggestion
                ? [`Sim, ${verSuggestion}`, 'Não, é outra área ou disciplina']
                : [];
        } else if (forcedTurn1AcronymMeaningFlow) {
            if (verSuggestion) {
                resolvedQuickOptions =
                    rawModelQuickOptions.length > 0 && !hasLegacyFalseDichotomyInOptions
                        ? rawModelQuickOptions
                        : [`Sim, ${verSuggestion}`, 'Não, é outra área ou disciplina'];
            } else {
                resolvedQuickOptions = [];
            }
        } else if (turn1AutoAdjustedCourse || turn1CleanExactCourse) {
            resolvedQuickOptions =
                rawModelQuickOptions.length > 0 &&
                !hasConfirmationArtifactOptions &&
                !hasLegacyFalseDichotomyInOptions &&
                rawNormalizedStep !== 'A'
                    ? rawModelQuickOptions
                    : [...PASSO_B_DEFAULT_QUICK_OPTIONS];
        } else if (rawModelQuickOptions.length > 0) {
            resolvedQuickOptions = rawModelQuickOptions;
        } else if (forcedTurn1CourseVerification && verSuggestion) {
            resolvedQuickOptions = [
                'Confirmar correção',
                'Manter como escrevi',
                'Quis dizer outra coisa'
            ];
        } else if (hasStageProposalCard) {
            resolvedQuickOptions = [
                'Sim, aceito esta proposta',
                'Não, quero ajustar esta proposta'
            ];
        } else {
            resolvedQuickOptions = [];
        }

        // Só atualiza startedForCourse após confirmação explícita do significado (em dúvidas/siglas)
        // ou após ajuste contextual automático de intenção clara pela EDITHE.
        const activeCourseRec = sanitizedRecords.find(
            r =>
                isCourseRecordKey(normItemKey(r.item)) &&
                ((r.situacao === 'Confirmado pelo aluno' && Boolean(r.confirmadoAluno)) ||
                    (r.situacao === 'Ajustado pela EDITHE' && Boolean(r.propostaEdithe || r.proposta)))
        );
        const activeCourseRecValue = activeCourseRec
            ? (activeCourseRec.situacao === 'Confirmado pelo aluno'
                  ? activeCourseRec.confirmadoAluno
                  : activeCourseRec.propostaEdithe || activeCourseRec.proposta)
            : '';
        const safeCourseForSession =
            turn1AutoAdjustedCourse ||
            activeCourseRecValue ||
            turn1CleanExactCourse ||
            (session.startedForCourse || (!hasActiveVerificationIssue ? String(parsed.detectedCourse || '').trim() : ''));

        let resolvedProposal: { label: string; text: string } | null = null;
        if (activeVerificationAlert) {
            resolvedProposal = activeVerificationAlert.editheCorrection
                ? {
                      label:
                          activeVerificationAlert.issueType === 'escrita_gramatica'
                              ? 'Sugestão de Correção da Edithe (Aguardando sua confirmação)'
                              : activeVerificationAlert.issueType === 'sentido_conceitual'
                              ? 'Esclarecimento Conceitual (Aguardando sua confirmação)'
                              : activeVerificationAlert.issueType === 'contradicao'
                              ? 'Divergência Identificada (Qual informação vale?)'
                              : 'Esclarecimento de Contexto Acadêmico (Aguardando confirmação)',
                      text: activeVerificationAlert.editheCorrection
                  }
                : null;
        } else if (explicitProposalText && nextStep !== 'I' && nextStep !== 'CONFIRMED') {
            resolvedProposal = {
                label: explicitProposalLabel || 'Proposta da Edithe em avaliação',
                text: explicitProposalText
            };
        } else if (latestProposedRecord && ['D', 'E', 'F', 'G'].includes(nextStep)) {
            resolvedProposal = {
                label: `${latestProposedRecord.item} (Proposto pela Edithe)`,
                text: latestProposedRecord.propostaEdithe || latestProposedRecord.proposta
            };
        }

        const userMsgBubbleText = options?.isInitialCourseEntry
            ? `Curso / Disciplina informado: ${userMessage}`
            : userMessage;

        const parsedNormalizedSpecifics = AcademicEngine.normalizeObjetivosEspecificos(
            parsed.consolidatedBase?.objetivosEspecificos
        );
        const sessionNormalizedSpecifics = AcademicEngine.normalizeObjetivosEspecificos(
            session.consolidatedBase.objetivosEspecificos
        );

        // Trava na Base Consolidada: enquanto houver dúvida/ambiguidade pendente neste turno,
        // NÃO grava a interpretação não confirmada dentro de consolidatedBase!
        const rawNextConsolidatedBase: EditheConsolidatedBase = hasActiveVerificationIssue
            ? {
                  ...session.consolidatedBase,
                  contextoAcademico:
                      forcedPendingCourseClarification || forcedTurn1UncertaintyFlow
                          ? ''
                          : session.consolidatedBase.contextoAcademico
              }
            : {
                  contextoAcademico:
                      turn1AutoAdjustedCourse ||
                      activeCourseRecValue ||
                      turn1CleanExactCourse ||
                      parsed.consolidatedBase?.contextoAcademico ||
                      session.consolidatedBase.contextoAcademico,
                  nivelETipo: parsed.consolidatedBase?.nivelETipo || session.consolidatedBase.nivelETipo,
                  temaDelimitado: parsed.consolidatedBase?.temaDelimitado || session.consolidatedBase.temaDelimitado,
                  problemaPesquisa: parsed.consolidatedBase?.problemaPesquisa || session.consolidatedBase.problemaPesquisa,
                  objetivoGeral: parsed.consolidatedBase?.objetivoGeral || session.consolidatedBase.objetivoGeral,
                  objetivosEspecificos: parsedNormalizedSpecifics.length > 0
                      ? parsedNormalizedSpecifics
                      : sessionNormalizedSpecifics,
                  condicoesRestricoes: parsed.consolidatedBase?.condicoesRestricoes || session.consolidatedBase.condicoesRestricoes,
                  pendenciasVerificacao:
                      parsed.consolidatedBase?.pendenciasVerificacao ||
                      session.consolidatedBase.pendenciasVerificacao ||
                      'Disponibilidade de referências e normas específicas da instituição dependem de verificação.'
              };

        let nextBaseConfirmed = hasActiveVerificationIssue ? false : Boolean(parsed.baseConfirmedByStudent);
        const nextConsolidatedBase: EditheConsolidatedBase =
            !hasActiveVerificationIssue && (nextBaseConfirmed || nextStep === 'I' || nextStep === 'CONFIRMED')
                ? EditheAgent.syncConsolidatedBaseFromConfirmedRecords(
                      rawNextConsolidatedBase,
                      sanitizedRecords,
                      safeCourseForSession
                  )
                : rawNextConsolidatedBase;

        // Trava de integridade pré-CONFIRMED: exige 3 a 5 objetivos específicos normalizados antes de liberar o lote de 10 opções e o Sumário
        let effectiveNextStep: EditheSessionState['currentStep'] = nextStep;
        if (
            !hasActiveVerificationIssue &&
            (effectiveNextStep === 'CONFIRMED' || nextBaseConfirmed) &&
            (nextConsolidatedBase.objetivosEspecificos.length < 3 ||
                nextConsolidatedBase.objetivosEspecificos.length > 5)
        ) {
            effectiveNextStep = 'G';
            nextBaseConfirmed = false;
            finalReply =
                `Identifiquei ${nextConsolidatedBase.objetivosEspecificos.length} objetivo(s) específico(s), mas a Matriz Metodológica exige estritamente entre 3 e 5 objetivos específicos distintos. Vamos ajustá-los agora antes de confirmar a base.`;
        }

        const rawUiMode = String(parsed.uiMode || '').toLowerCase();
        const nextUiMode: EditheSessionState['uiMode'] =
            forcedPendingCourseClarification?.reason === 'REJECT_PROPOSAL'
                ? 'text_field'
                : rawUiMode === 'review_table' || effectiveNextStep === 'I' || effectiveNextStep === 'CONFIRMED'
                ? 'review_table'
                : rawUiMode === 'choice_cards' || resolvedQuickOptions.length > 0
                ? 'choice_cards'
                : 'text_field';

        const baseFingerprintChanged =
            computeBaseFingerprint(nextConsolidatedBase) !==
            computeBaseFingerprint(session.consolidatedBase);
        const shouldInvalidateDerivedOptions = baseFingerprintChanged || !nextBaseConfirmed;

        const resolvedCentralHeadline =
            forcedPendingCourseClarification?.reason === 'REJECT_PROPOSAL'
                ? `A qual área ou disciplina a sigla "${forcedPendingCourseClarification.originalClean}" se refere?`
                : forcedPendingCourseClarification?.reason === 'AMBIGUOUS_ACRONYM' &&
                  forcedPendingCourseClarification.proposalClean
                ? `Você está se referindo à área de ${forcedPendingCourseClarification.proposalClean}?`
                : forcedTurn1UncertaintyFlow
                ? (verSuggestion
                    ? `Você gostaria de confirmar a área "${verSuggestion}"?`
                    : 'A qual curso, disciplina ou área você deseja se dedicar?')
                : forcedTurn1AcronymMeaningFlow && verSuggestion
                ? `Você está se referindo à área de ${verSuggestion}?`
                : (turn1AutoAdjustedCourse || turn1CleanExactCourse) && rawNormalizedStep === 'A'
                ? `Ponto de partida em ${turn1AutoAdjustedCourse || turn1CleanExactCourse}`
                : (parsed.centralHeadline || session.centralHeadline);

        const resolvedCentralHelper =
            forcedPendingCourseClarification || forcedTurn1AcronymMeaningFlow
                ? 'A sigla pode permanecer no campo Disciplina; confirme ou informe o significado acadêmico para orientarmos a pesquisa.'
                : forcedTurn1UncertaintyFlow
                ? 'Como você expressou dúvida, prefiro confirmar sua área acadêmica antes de avançar para o tema.'
                : (turn1AutoAdjustedCourse || turn1CleanExactCourse) && rawNormalizedStep === 'A'
                ? 'Você já tem um tema para o trabalho ou quer ajuda para encontrar um?'
                : (parsed.centralHelper || session.centralHelper);

        const rawModelExamples = Array.isArray(parsed.editheGuidanceExamples)
            ? parsed.editheGuidanceExamples.map((e: any) => String(e || '').trim()).filter(Boolean).slice(0, 3)
            : [];
        const rawModelGuidanceMsg = String(parsed.editheGuidanceMessage || '').trim();
        const hasSufficientCardOptions =
            resolvedQuickOptions.length > 0 ||
            nextUiMode === 'review_table';
        const wasInHelpMode =
            session.interactionMode === 'edithe_help' ||
            options?.interactionSource === 'edithe_help';

        const stageFallbackHelp = buildStageHelpGuidance(
            effectiveNextStep,
            safeCourseForSession || nextConsolidatedBase.contextoAcademico
        );

        let nextInteractionMode: 'card_choice' | 'edithe_help' = 'card_choice';
        let nextEditheGuidance: EditheGuidanceState;

        if (isHelpTurnRequested) {
            nextInteractionMode = 'edithe_help';
            const helpExamples = rawModelExamples.length >= 2 ? rawModelExamples : stageFallbackHelp.examples;
            const rawHelpMsg = rawModelGuidanceMsg || finalReply;
            const helpMsg =
                rawHelpMsg && !/^\s*poderia me contar/i.test(rawHelpMsg)
                    ? rawHelpMsg
                    : stageFallbackHelp.message;
            finalReply = helpMsg;
            nextEditheGuidance = {
                mode: attachment ? 'material_analysis' : 'contextual_help',
                title: attachment
                    ? 'EDITHE · Análise do material e orientação'
                    : `EDITHE · Orientação da Etapa (${effectiveNextStep})`,
                message: helpMsg,
                examples: helpExamples,
                nextActionCue: stageFallbackHelp.nextActionCue,
                stageStep: effectiveNextStep
            };
        } else if (attachment && resolvedQuickOptions.length === 0 && nextUiMode !== 'review_table') {
            nextInteractionMode = 'edithe_help';
            const matMsg = rawModelGuidanceMsg || finalReply;
            nextEditheGuidance = {
                mode: 'material_analysis',
                title: 'EDITHE · Material complementar analisado (Passo H)',
                message: matMsg,
                examples: rawModelExamples,
                nextActionCue: 'Responda aqui na EDITHE ou utilize o card ao lado para seguir.',
                stageStep: effectiveNextStep
            };
        } else {
            nextInteractionMode = 'card_choice';
            if (hasSufficientCardOptions) {
                const nonDupReply = stripDuplicatedCardQuestion(finalReply, resolvedCentralHeadline);
                finalReply =
                    nonDupReply ||
                    (turn1AutoAdjustedCourse
                        ? `Registrei seu curso como ${turn1AutoAdjustedCourse}.`
                        : 'As opções desta etapa já estão disponíveis no card ao lado.');

                const nonDupGuidance = stripDuplicatedCardQuestion(
                    rawModelGuidanceMsg || nonDupReply,
                    resolvedCentralHeadline
                );
                if (wasInHelpMode) {
                    nextEditheGuidance = {
                        mode: 'clarification_resolved',
                        title: 'EDITHE · Decisão aproveitada no fluxo',
                        message:
                            nonDupGuidance ||
                            'Sua resposta já foi aproveitada e o card ao lado foi atualizado para a próxima escolha.',
                        examples: [],
                        nextActionCue: 'Escolha uma opção no card à esquerda para prosseguir (não é necessário repetir).',
                        stageStep: effectiveNextStep
                    };
                } else {
                    nextEditheGuidance = {
                        mode: attachment ? 'material_analysis' : 'standby_card_sufficient',
                        title: attachment
                            ? 'EDITHE · Material analisado e opções no card'
                            : 'EDITHE · Apoio contextual da etapa',
                        message:
                            nonDupGuidance ||
                            (turn1AutoAdjustedCourse
                                ? `Registrei seu curso como ${turn1AutoAdjustedCourse}. Escolha no card ao lado como prefere começar.`
                                : 'O card ao lado já oferece as opções desta etapa. Se ficar em dúvida, clique em "Pedir ajuda à EDITHE".'),
                        examples: [],
                        nextActionCue: 'Selecione uma opção no card à esquerda.',
                        stageStep: effectiveNextStep
                    };
                }
            } else {
                const strippedMsg = stripDuplicatedCardQuestion(
                    rawModelGuidanceMsg || finalReply,
                    resolvedCentralHeadline
                );
                if (wasInHelpMode) {
                    nextEditheGuidance = {
                        mode: 'clarification_resolved',
                        title: 'EDITHE · Decisão aproveitada no fluxo',
                        message:
                            strippedMsg ||
                            'Sua decisão foi registrada e o card ao lado já avançou para a próxima resposta.',
                        examples: rawModelExamples,
                        nextActionCue: 'Responda diretamente no card à esquerda.',
                        stageStep: effectiveNextStep
                    };
                } else {
                    nextEditheGuidance = {
                        mode: attachment ? 'material_analysis' : 'standby_card_sufficient',
                        title: attachment
                            ? 'EDITHE · Material analisado (Passo H)'
                            : 'EDITHE · Apoio contextual da etapa',
                        message:
                            strippedMsg ||
                            `Se precisar de explicação ou exemplos sobre esta etapa (${effectiveNextStep}), peça ajuda aqui.`,
                        examples: rawModelExamples,
                        nextActionCue: 'Preencha o card à esquerda ou peça exemplos aqui.',
                        stageStep: effectiveNextStep
                    };
                }
            }
        }

        if (options?.isInitialCourseEntry && !hasActiveVerificationIssue && safeCourseForSession) {
            recordValidatedCourseInBD(userMessage, safeCourseForSession);
        }

        const guardedBackFromConfirmed =
            effectiveNextStep === 'G' &&
            nextStep !== 'G';

        return {
            ...session,
            paused: false,
            initialCourseVerified: true,
            startedForCourse: safeCourseForSession,
            currentStep: effectiveNextStep,
            stepLabel:
                forcedPendingCourseClarification || forcedTurn1CourseVerification
                    ? '01 · Identidade — Confirmando Área Acadêmica'
                    : guardedBackFromConfirmed
                    ? '06 · Ajuste de Objetivos Específicos (3 a 5)'
                    : (turn1AutoAdjustedCourse || turn1CleanExactCourse) && rawNormalizedStep === 'A'
                    ? '02 · Ponto de Partida'
                    : (parsed.stepLabel || session.stepLabel),
            pathwayBadge:
                (turn1AutoAdjustedCourse || turn1CleanExactCourse) && rawNormalizedStep === 'A'
                    ? 'Jornada Ativa'
                    : (parsed.pathwayBadge || session.pathwayBadge),
            centralHeadline: resolvedCentralHeadline,
            centralHelper: resolvedCentralHelper,
            centralProposal: resolvedProposal,
            pendingVerification: activeVerificationAlert,
            simulatedAction: parsed.simulatedAction || '',
            uiMode: nextUiMode,
            interactionMode: nextInteractionMode,
            editheGuidance: nextEditheGuidance,
            activeField: {
                id: 'central_response_field',
                label:
                    forcedPendingCourseClarification?.reason === 'REJECT_PROPOSAL'
                        ? 'Informe a área, curso ou disciplina por extenso'
                        : (parsed.fieldLabel || 'Sua resposta ou observação'),
                placeholder:
                    forcedPendingCourseClarification?.reason === 'REJECT_PROPOSAL'
                        ? 'Ex.: Tecnologia Industrial, Terapia Integrativa...'
                        : (parsed.fieldPlaceholder || 'Escreva com suas palavras...'),
                value: parsed.fieldPrefill || ''
            },
            quickOptions: resolvedQuickOptions,
            messages: [
                ...cleanedSessionMessages,
                {
                    role: 'user',
                    text: userMsgBubbleText,
                    attachmentName: attachment?.name,
                    timestamp: now
                },
                {
                    role: 'edithe',
                    text: finalReply,
                    verificationBox: activeVerificationAlert
                        ? {
                              original: activeVerificationAlert.studentOriginal,
                              suggestion: activeVerificationAlert.editheCorrection,
                              explanation: activeVerificationAlert.explanation
                          }
                        : undefined,
                    proposalHighlight:
                        !activeVerificationAlert && resolvedProposal
                            ? `${resolvedProposal.label}: ${resolvedProposal.text}`
                            : undefined,
                    simulatedAction: parsed.simulatedAction || '',
                    timestamp: now
                }
            ],
            technicalMessages: Array.isArray(session.technicalMessages) ? session.technicalMessages : [],
            records: sanitizedRecords,
            baseConfirmedByStudent: nextBaseConfirmed,
            consolidatedBase: nextConsolidatedBase,
            generatedThemes10: shouldInvalidateDerivedOptions ? [] : session.generatedThemes10,
            generatedThemes10Audit: shouldInvalidateDerivedOptions
                ? null
                : session.generatedThemes10Audit,
            provisionalOptionId: shouldInvalidateDerivedOptions
                ? null
                : session.provisionalOptionId,
            confirmedOptionFrom10: shouldInvalidateDerivedOptions
                ? null
                : session.confirmedOptionFrom10,
            selectedThemeFrom10: shouldInvalidateDerivedOptions ? '' : session.selectedThemeFrom10,
            rechoiceUsed: Boolean(session.rechoiceUsed),
            rechoiceInProgress: Boolean(session.rechoiceInProgress),
            definitiveAcceptance: shouldInvalidateDerivedOptions
                ? {
                      accepted: false,
                      declarationChecked: false,
                      acceptedAt: null,
                      optionId: null
                  }
                : (session.definitiveAcceptance ?? {
                      accepted: false,
                      declarationChecked: false,
                      acceptedAt: null,
                      optionId: null
                  }),
            pendingQuestionBeforePause: parsed.pendingQuestion || resolvedCentralHeadline || session.pendingQuestionBeforePause
        };
    }

    /**
     * Assistência técnica pós-sumário (somente leitura quanto à base definitivamente aceita).
     * Atende no chat lateral da Home e no Editor após sumário gerado e auditoria DEFERIDA.
     */
    public async processTechnicalAssistanceTurn(
        userMessage: string,
        context: {
            course: string;
            theme: string;
            sumario: string;
            problema?: string;
            objetivoGeral?: string;
            objetivosEspecificos?: string[];
            currentSection?: string;
        }
    ): Promise<{ reply: string; timestamp: string }> {
        const cleanMsg = String(userMessage || '').trim();
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        if (!cleanMsg) {
            throw new Error('Digite uma dúvida técnica antes de enviar.');
        }

        const triesToAlterAcceptedBase =
            /\b(trocar|mudar|alterar|refazer|editar|substituir|modificar)\b.*\b(tema|problema|objetivo(?:\s+geral|\s+espec[ií]fico)?|base\s+aceita|sum[aá]rio\s+aprovado)\b/i.test(
                cleanMsg
            );

        if (triesToAlterAcceptedBase) {
            return {
                reply:
                    `A base da Fase I (tema "${context.theme}", problema de pesquisa, objetivo geral, objetivos específicos e estrutura do sumário) foi confirmada definitivamente e aprovada na auditoria. Não é possível alterá-la por este chat.\n\nPosso ajudar com dúvidas técnicas de redação, normas ABNT (NBR 14724 / NBR 6023), organização dos capítulos do sumário atual ou desenvolvimento da seção "${context.currentSection || 'selecionada'}".`,
                timestamp: now
            };
        }

        const techSystemInstruction = `Você é a assistente técnica de redação acadêmica e normas ABNT do Editor Alfa.
REGRAS INVIOLÁVEIS:
1. O trabalho já possui base definitivamente aceita e sumário aprovado em auditoria.
2. NUNCA altere, reescreva, substitua ou proponha mudar o tema, o problema de pesquisa, o objetivo geral, os objetivos específicos ou os títulos do sumário já aprovados.
3. Responda de forma objetiva, prática e em português exclusivamente com assistência técnica (redação acadêmica, coesão, ABNT NBR 14724 e NBR 6023, estruturação de introdução, capítulos do desenvolvimento, conclusão e referências), respeitando integralmente a base confirmada.
4. Nunca invente autores, obras, páginas ou citações.`;

        const prompt = `CONTEXTO DEFINITIVAMENTE ACEITO (IMUTÁVEL):
- Curso / Disciplina: ${context.course || 'Não informado'}
- Tema fixado: ${context.theme || 'Não informado'}
- Problema fixado: ${context.problema || 'Não informado'}
- Objetivo geral fixado: ${context.objetivoGeral || 'Não informado'}
- Objetivos específicos fixados: ${(context.objetivosEspecificos || []).join(' | ') || 'Não informado'}
- Seção aberta no Editor: ${context.currentSection || 'Home / Sumário'}
- Sumário aprovado:
${(context.sumario || '').slice(0, 2500)}

DÚVIDA TÉCNICA DO ALUNO:
"${cleanMsg}"`;

        const res = await this.ai.models.generateContent({
            model: MODEL,
            contents: prompt,
            config: {
                systemInstruction: techSystemInstruction,
                temperature: 0.25
            }
        });

        const text = String(res?.text || '').trim();
        if (!text) {
            throw new Error('Não foi possível obter resposta técnica agora. Tente novamente.');
        }

        return {
            reply: text,
            timestamp: now
        };
    }

    private static parseJsonArrayResponse(rawText: string): any[] {
        let clean = String(rawText || '').trim();
        if (!clean) return [];
        clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
        try {
            const parsed = JSON.parse(clean);
            if (Array.isArray(parsed)) return parsed;
            if (parsed && Array.isArray(parsed.items)) return parsed.items;
            return [];
        } catch {
            const firstBracket = clean.indexOf('[');
            const lastBracket = clean.lastIndexOf(']');
            if (firstBracket >= 0 && lastBracket > firstBracket) {
                try {
                    const sliced = JSON.parse(clean.slice(firstBracket, lastBracket + 1));
                    return Array.isArray(sliced) ? sliced : [];
                } catch {
                    return [];
                }
            }
            return [];
        }
    }

    public static canonicalTitleKey(title: string): string {
        return String(title || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    public static extractWordSequence(title: string): string[] {
        const matches = String(title || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .match(/[a-z0-9ºª]+(?:-[a-z0-9ºª]+)*/g);
        return matches ? [...matches] : [];
    }

    private static formatSubtitlePreservingSiglasAndProperNouns(
        rawSub: string,
        base?: Partial<EditheConsolidatedBase> | null
    ): string {
        const confirmedAcronyms = new Map<string, string>();
        const seedAcronyms = [
            'IA', 'BNCC', 'EJA', 'LGPD', 'SUS', 'ECA', 'MEC', 'ENEM', 'ENADE', 'CAPES', 'CNPQ', 'TDAH', 'TEA', 'TIC', 'TICS', 'EAD'
        ];
        seedAcronyms.forEach(a => confirmedAcronyms.set(a.toLowerCase(), a));

        const confirmedProperWords = new Map<string, string>();
        const confirmedProperPhrases: Array<{ regex: RegExp; replacement: string }> = [];

        const seedProperNouns = [
            'Brasil',
            'Brasília',
            'Português',
            'Amazônia',
            'Mercosul',
            'Fiocruz',
            'Unesco',
            'Unicef',
            'Freire',
            'Piaget',
            'Vygotsky',
            'Wallon',
            'Bakhtin',
            'Montessori',
            'Foucault',
            'Bourdieu'
        ];
        seedProperNouns.forEach(w => confirmedProperWords.set(w.toLowerCase(), w));

        const ambiguousHomographs = new Set([
            'são',
            'estado',
            'estados',
            'direito',
            'escola',
            'escolas',
            'ensino',
            'educação',
            'curso',
            'trabalho',
            'pesquisa',
            'revisão',
            'análise',
            'estudo',
            'lei',
            'rede',
            'pública',
            'público'
        ]);

        const baseFields: string[] = base
            ? [
                  String(base.contextoAcademico || ''),
                  String(base.nivelETipo || ''),
                  String(base.temaDelimitado || ''),
                  String(base.problemaPesquisa || ''),
                  String(base.objetivoGeral || ''),
                  ...(Array.isArray(base.objetivosEspecificos)
                      ? base.objetivosEspecificos.map(o => String(o || ''))
                      : []),
                  String(base.condicoesRestricoes || '')
              ]
            : [];

        const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const seenPhrases = new Set<string>();

        for (const field of baseFields) {
            const trimmedField = field.trim();
            if (!trimmedField) continue;
            const fieldLetters = trimmedField.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, '');
            const isFieldAllCaps =
                fieldLetters.length >= 4 && fieldLetters === fieldLetters.toUpperCase();
            if (isFieldAllCaps) continue;

            // 1. Siglas em caixa alta presentes na base confirmada (ex.: BNCC, SUS, ECA, LGPD, COVID-19)
            const acronymMatches =
                trimmedField.match(
                    /(?<![A-Za-zÀ-ÖØ-öø-ÿ0-9])[A-ZÀ-Ú]{2,}(?:-[A-ZÀ-Ú0-9]+|\d+)*(?![A-Za-zÀ-ÖØ-öø-ÿ0-9])/g
                ) || [];
            for (const acr of acronymMatches) {
                confirmedAcronyms.set(acr.toLowerCase(), acr);
            }

            // 2. Expressões compostas capitalizadas na base (ex.: São Paulo, São Luís, Rio de Janeiro, Paulo Freire)
            const phraseMatches =
                trimmedField.match(
                    /(?<![A-Za-zÀ-ÖØ-öø-ÿ0-9])[A-ZÀ-Ú][a-zà-ú]+(?:\s+(?:da|de|do|das|dos|e)\s+[A-ZÀ-Ú][a-zà-ú]+|\s+[A-ZÀ-Ú][a-zà-ú]+)+(?![A-Za-zÀ-ÖØ-öø-ÿ0-9])/g
                ) || [];
            for (const phrase of phraseMatches) {
                const lowerPhrase = phrase.toLowerCase();
                if (!seenPhrases.has(lowerPhrase)) {
                    seenPhrases.add(lowerPhrase);
                    confirmedProperPhrases.push({
                        regex: new RegExp(
                            `(?<![A-Za-zÀ-ÖØ-öø-ÿ0-9])${escapeRegex(phrase)}(?![A-Za-zÀ-ÖØ-öø-ÿ0-9])`,
                            'gi'
                        ),
                        replacement: phrase
                    });
                }
            }

            // 3. Nomes próprios simples não-iniciais de frase na base confirmada (ex.: Ceará, Maranhão, Brasil)
            const sentences = trimmedField.split(/[.?!:;]+/);
            for (const sentence of sentences) {
                const words =
                    sentence
                        .trim()
                        .match(/[A-Za-zÀ-ÖØ-öø-ÿ0-9ºª]+(?:-[A-Za-zÀ-ÖØ-öø-ÿ0-9ºª]+)*/g) || [];
                for (let idx = 1; idx < words.length; idx++) {
                    const w = words[idx];
                    if (/^[A-ZÀ-Ú][a-zà-ú]{2,}$/.test(w)) {
                        const lw = w.toLowerCase();
                        if (!ambiguousHomographs.has(lw)) {
                            confirmedProperWords.set(lw, w);
                        }
                    }
                }
            }
        }

        const subLetters = rawSub.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, '');
        const isEntireSubAllCaps =
            subLetters.length >= 4 && subLetters === subLetters.toUpperCase();

        const rawTokens =
            rawSub.match(/[A-Za-zÀ-ÖØ-öø-ÿ0-9ºª]+(?:-[A-Za-zÀ-ÖØ-öø-ÿ0-9ºª]+)*/g) || [];
        const substantialTokens = rawTokens.filter(
            t => t.length >= 4 && !/^[A-ZÀ-Ú]{2,}(?:-[A-ZÀ-Ú0-9]+|\d+)*$/.test(t)
        );
        const capSubstantialCount = substantialTokens.filter(t => /^[A-ZÀ-Ú]/.test(t)).length;
        const isTitleCaseSub =
            substantialTokens.length >= 3 &&
            capSubstantialCount / substantialTokens.length >= 0.6;

        let tokenIndex = 0;
        let formatted = rawSub.replace(
            /[A-Za-zÀ-ÖØ-öø-ÿ0-9ºª]+(?:-[A-Za-zÀ-ÖØ-öø-ÿ0-9ºª]+)*/g,
            token => {
                const isFirstToken = tokenIndex === 0;
                tokenIndex++;
                const lower = token.toLowerCase();

                if (confirmedAcronyms.has(lower)) {
                    return confirmedAcronyms.get(lower)!;
                }

                // Lista de conectores, artigos e preposições que JAMAIS devem ser preservados em maiúsculas como se fossem siglas
                const portugueseStopwordTokens = new Set([
                    'na', 'no', 'nas', 'nos', 'da', 'do', 'das', 'dos', 'em', 'de',
                    'a', 'o', 'as', 'os', 'um', 'uma', 'e', 'ou', 'se', 'ao', 'aos',
                    'por', 'pelo', 'pela', 'pelos', 'pelas', 'com', 'sem', 'sob', 'sobre'
                ]);

                if (
                    !isEntireSubAllCaps &&
                    !portugueseStopwordTokens.has(lower) &&
                    /^[A-ZÀ-Ú]{2,}(?:-[A-ZÀ-Ú0-9]+|\d+)*$/.test(token)
                ) {
                    return token;
                }

                if (confirmedProperWords.has(lower)) {
                    return confirmedProperWords.get(lower)!;
                }

                if (
                    !isEntireSubAllCaps &&
                    !isTitleCaseSub &&
                    !isFirstToken &&
                    /^[A-ZÀ-Ú][a-zà-ú]+(?:-[A-ZÀ-Úa-zà-ú]+)*$/.test(token)
                ) {
                    return token;
                }

                return lower;
            }
        );

        for (const { regex, replacement } of confirmedProperPhrases) {
            formatted = formatted.replace(regex, replacement);
        }

        return formatted;
    }

    /**
     * Higienização tipográfica NÃO-DESTRUTIVA para títulos candidatos (DIV-002):
     * - NUNCA acrescenta palavras ou sufixos genéricos;
     * - NUNCA trunca nem corta palavras quando excede o limite de caracteres;
     * - Preserva siglas (ex.: BNCC, SUS) e nomes próprios (ex.: Brasil) após os dois-pontos.
     */
    public static normalizeConstitutionalTitle(
        rawTitle: string,
        baseOrUnused?: Partial<EditheConsolidatedBase> | string | null
    ): string {
        let cleaned = String(rawTitle || '')
            .replace(/[\r\n]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

        if (
            (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
            (cleaned.startsWith("'") && cleaned.endsWith("'")) ||
            (cleaned.startsWith('“') && cleaned.endsWith('”')) ||
            (cleaned.startsWith('«') && cleaned.endsWith('»'))
        ) {
            cleaned = cleaned.slice(1, -1).trim();
        }

        if (!cleaned.includes(':')) {
            return cleaned;
        }

        const idx = cleaned.indexOf(':');
        const macro = cleaned.slice(0, idx).trim().toUpperCase();
        const rawSub = cleaned
            .slice(idx + 1)
            .trim()
            .replace(/\s*:\s*/g, ': ');

        if (!macro || !rawSub) {
            return `${macro}:${rawSub ? ` ${rawSub}` : ''}`.trim();
        }

        const baseObj =
            baseOrUnused && typeof baseOrUnused === 'object' ? baseOrUnused : null;
        const formattedSub = EditheAgent.formatSubtitlePreservingSiglasAndProperNouns(
            rawSub,
            baseObj
        );

        return `${macro}: ${formattedSub}`;
    }

    /**
     * Validação determinística pós-higienização de um título candidato (DIV-002):
     * Verifica presença de ":", macro/subtítulo não vazios, preservação 1:1 das palavras
     * e comprimento estrito entre TEMA_MIN (34) e TEMA_MAX (84), rejeitando sem mutar.
     */
    public static validateSanitizedThemeTitle(
        sanitized: string,
        rawBeforeSanitize?: string
    ): { valid: boolean; reason?: string } {
        const text = String(sanitized || '');
        if (!text.trim()) {
            return { valid: false, reason: 'Título vazio.' };
        }

        if (!text.includes(':')) {
            return {
                valid: false,
                reason: 'Ausência de dois-pontos (":") separando título principal e subtítulo.'
            };
        }

        const colonIdx = text.indexOf(':');
        const macro = text.slice(0, colonIdx).trim();
        const sub = text.slice(colonIdx + 1).trim();

        if (macro.length < 2 || sub.length < 2) {
            return {
                valid: false,
                reason: 'Título principal antes de ":" ou subtítulo após ":" ausente/incompleto.'
            };
        }

        if (rawBeforeSanitize !== undefined) {
            const rawWords = EditheAgent.extractWordSequence(rawBeforeSanitize);
            const sanitizedWords = EditheAgent.extractWordSequence(text);
            const sameWords =
                rawWords.length === sanitizedWords.length &&
                rawWords.every((w, idx) => w === sanitizedWords[idx]);
            if (!sameWords) {
                return {
                    valid: false,
                    reason: 'Alteração lexical detectada na higienização (inserção ou corte de palavras vedado).'
                };
            }
        }

        if (text.length < TEMA_MIN) {
            return {
                valid: false,
                reason: `Comprimento abaixo do mínimo (${text.length} caracteres; mínimo exigido: ${TEMA_MIN}).`
            };
        }

        if (text.length > TEMA_MAX) {
            return {
                valid: false,
                reason: `Comprimento acima do máximo (${text.length} caracteres; máximo permitido: ${TEMA_MAX}).`
            };
        }

        return { valid: true };
    }

    /**
     * Sincroniza deterministicamente `consolidatedBase` a partir dos registros confirmados
     * pelo aluno em `records`, evitando que o Passo I fique bloqueado caso o modelo tenha
     * preenchido a tabela de revisão sem espelhar algum campo em `consolidatedBase`.
     */
    public static syncConsolidatedBaseFromConfirmedRecords(
        currentBase: EditheConsolidatedBase,
        records: EditheRecordItem[],
        fallbackCourse: string = ''
    ): EditheConsolidatedBase {
        const normKey = (label: string) =>
            String(label || '')
                .toLowerCase()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .trim();

        const confirmedList = Array.isArray(records)
            ? records.filter(
                  r =>
                      r.situacao === 'Confirmado pelo aluno' &&
                      Boolean((r.confirmadoAluno || r.proposta || '').trim())
              )
            : [];

        const findLatestConfirmed = (predicate: (k: string) => boolean): string => {
            const match = [...confirmedList].reverse().find(r => predicate(normKey(r.item)));
            return match ? (match.confirmadoAluno || match.proposta || '').trim() : '';
        };

        const findLatestAutoAdjustedCourse = (): string => {
            if (!Array.isArray(records)) return '';
            const match = [...records].reverse().find(r => {
                const k = normKey(r.item);
                return (
                    (k.includes('contexto') || k.includes('curso')) &&
                    r.situacao === 'Ajustado pela EDITHE' &&
                    Boolean((r.propostaEdithe || r.proposta || '').trim())
                );
            });
            return match ? (match.propostaEdithe || match.proposta || '').trim() : '';
        };

        const parsedSpecificsFromRecords = (): string[] => {
            const specRecs = confirmedList.filter(r => normKey(r.item).includes('especific'));
            if (specRecs.length === 0) return [];
            if (specRecs.length > 1) {
                return specRecs
                    .map(r => (r.confirmadoAluno || r.proposta || '').trim())
                    .filter(Boolean);
            }
            const raw = (specRecs[0].confirmadoAluno || specRecs[0].proposta || '').trim();
            if (!raw) return [];
            if (raw.startsWith('[') && raw.endsWith(']')) {
                try {
                    const arr = JSON.parse(raw);
                    if (Array.isArray(arr)) {
                        const cleanArr = arr.map(x => String(x ?? '').trim()).filter(Boolean);
                        if (cleanArr.length > 0) return cleanArr;
                    }
                } catch {
                    // segue fallback textual
                }
            }
            if (/\r?\n/.test(raw)) {
                const lines = raw
                    .split(/\r?\n/)
                    .map(l => l.replace(/^(?:\d+[.)]|[-•*])\s+/, '').trim())
                    .filter(Boolean);
                if (lines.length >= 2) return lines;
            }
            if (raw.includes(';')) {
                const semi = raw
                    .split(';')
                    .map(s => s.replace(/^(?:\d+[.)]|[-•*])\s+/, '').trim())
                    .filter(Boolean);
                if (semi.length >= 2) return semi;
            }
            const inlineNumbered = raw
                .split(/\s*(?:^|\s)\d+[.)]\s+/)
                .map(s => s.trim())
                .filter(Boolean);
            if (inlineNumbered.length >= 2) return inlineNumbered;
            return [raw];
        };

        const currentSpecifics = AcademicEngine.normalizeObjetivosEspecificos(
            currentBase?.objetivosEspecificos
        );
        const rawRecordSpecifics = parsedSpecificsFromRecords();
        const recordSpecifics = AcademicEngine.normalizeObjetivosEspecificos(rawRecordSpecifics);
        const bestSpecifics =
            currentSpecifics.length >= 3 && currentSpecifics.length <= 5
                ? currentSpecifics
                : recordSpecifics.length > currentSpecifics.length
                ? recordSpecifics
                : currentSpecifics.length > 0
                ? currentSpecifics
                : recordSpecifics;

        const recCourse =
            findLatestConfirmed(k => k.includes('contexto') || k.includes('curso')) ||
            findLatestAutoAdjustedCourse();
        const recNivel = findLatestConfirmed(
            k => k.includes('nivel') || k.includes('tipo') || k.includes('modalidade')
        );
        const recTema = findLatestConfirmed(
            k =>
                k.includes('tema delimitado') ||
                k === 'tema' ||
                k.includes('tema-e') ||
                (k.includes('tema') && !k.includes('rejeit'))
        );
        const recProblema = findLatestConfirmed(k => k.includes('problema') || k.includes('pergunta'));
        const recObjGeral = findLatestConfirmed(k => k.includes('objetivo geral'));
        const recCondicoes = findLatestConfirmed(
            k => k.includes('condic') || k.includes('restric') || k.includes('prazo')
        );

        return {
            contextoAcademico:
                recCourse || String(currentBase?.contextoAcademico || '').trim() || fallbackCourse.trim(),
            nivelETipo: recNivel || String(currentBase?.nivelETipo || '').trim() || 'TCC de Graduação',
            temaDelimitado: String(currentBase?.temaDelimitado || '').trim() || recTema,
            problemaPesquisa: String(currentBase?.problemaPesquisa || '').trim() || recProblema,
            objetivoGeral: String(currentBase?.objetivoGeral || '').trim() || recObjGeral,
            objetivosEspecificos: bestSpecifics,
            condicoesRestricoes:
                String(currentBase?.condicoesRestricoes || '').trim() ||
                recCondicoes ||
                'Pesquisa bibliográfica conforme normas ABNT',
            pendenciasVerificacao:
                String(currentBase?.pendenciasVerificacao || '').trim() ||
                'Disponibilidade de referências e normas específicas da instituição dependem de verificação.'
        };
    }

    /**
     * Formata deterministicamente o título de exibição da opção matriz `TEMA-E` no padrão
     * constitucional (`MACRO EM MAIÚSCULO: subtítulo em minúsculo`, 34 a 84 caracteres),
     * SEM alterar `consolidatedBase.temaDelimitado`, garantindo que todas as 11 opções
     * (`TEMA-E` + `OPT-01..OPT-10`) possam ser selecionadas e entregues prontas ao Módulo 2.
     */
    public static buildConstitutionalMatrixTemaETitle(
        rawTemaE: string,
        course: string,
        base?: Partial<EditheConsolidatedBase> | null
    ): string {
        const directNormalized = EditheAgent.normalizeConstitutionalTitle(rawTemaE, base);
        if (EditheAgent.validateSanitizedThemeTitle(directNormalized).valid) {
            return directNormalized;
        }

        const trailingStopwords = new Set([
            'a', 'o', 'as', 'os', 'um', 'uma', 'de', 'da', 'do', 'das', 'dos',
            'em', 'na', 'no', 'nas', 'nos', 'ao', 'aos', 'à', 'às', 'por', 'pelo',
            'pela', 'para', 'com', 'sem', 'sob', 'sobre', 'entre', 'frente', 'diante', 'e', 'ou'
        ]);

        // Palavras que delimitam contexto institucional ou geográfico e que NÃO devem ser deixadas órfãs ou cortadas isoladamente
        const essentialContextDelimiters = new Set([
            'pública', 'públicas', 'público', 'públicos', 'brasileiro', 'brasileira',
            'básica', 'fundamental', 'médio', 'superior', 'infantil'
        ]);

        const trimWordsToMax = (macroUpper: string, subText: string): string => {
            const cleanMacro = macroUpper.replace(/[:.,;!?]+$/g, '').trim().toUpperCase();
            let words = subText
                .replace(/\s+/g, ' ')
                .trim()
                .split(' ')
                .filter(Boolean);

            while (words.length > 2 && `${cleanMacro}: ${words.join(' ')}`.length > TEMA_MAX) {
                // Se a última palavra for delimitador essencial e a penúltima for seu substantivo direto (ex: "escolas públicas"),
                // tentar podar o par ou manter coeso em vez de deixar apenas "escolas"
                words.pop();
            }
            while (
                words.length > 2 &&
                (trailingStopwords.has(
                    words[words.length - 1]
                        .toLowerCase()
                        .replace(/[.,;!?]+$/g, '')
                ) ||
                // Se sobrou um adjetivo órfão ou substantivo incompleto no final, ajusta
                words[words.length - 1].toLowerCase() === 'de' ||
                words[words.length - 1].toLowerCase() === 'em')
            ) {
                words.pop();
            }

            const formattedSub = EditheAgent.formatSubtitlePreservingSiglasAndProperNouns(
                words.join(' ').replace(/[.,;!?]+$/g, ''),
                base || null
            );
            let candidate = `${cleanMacro}: ${formattedSub}`;

            if (candidate.length < TEMA_MIN) {
                const safeCourse = String(course || base?.contextoAcademico || 'graduação')
                    .replace(/[:]/g, '')
                    .trim();
                const extraSub = EditheAgent.formatSubtitlePreservingSiglasAndProperNouns(
                    `${formattedSub} em ${safeCourse}`,
                    base || null
                );
                candidate = `${cleanMacro}: ${extraSub}`;
                if (candidate.length < TEMA_MIN) {
                    const fallbackSub = EditheAgent.formatSubtitlePreservingSiglasAndProperNouns(
                        `${formattedSub} na pesquisa em ${safeCourse}`,
                        base || null
                    );
                    candidate = `${cleanMacro}: ${fallbackSub}`;
                }
                if (candidate.length > TEMA_MAX) {
                    return trimWordsToMax(cleanMacro, extraSub);
                }
            }

            return candidate;
        };

        const cleaned = String(rawTemaE || '')
            .replace(/[\r\n]+/g, ' ')
            .replace(/\s+/g, ' ')
            .replace(/^[""'«]+|[""'»]+$/g, '')
            .trim();

        if (!cleaned) {
            const safeCourse = String(course || 'Graduação').trim();
            return trimWordsToMax(
                'PESQUISA ACADÊMICA',
                `delimitação temática e referencial teórico em ${safeCourse}`
            );
        }

        if (cleaned.includes(':')) {
            const idx = cleaned.indexOf(':');
            const rawMacro = cleaned.slice(0, idx).trim() || 'ESTUDO ACADÊMICO';
            const rawSub = cleaned.slice(idx + 1).trim() || `análise temática em ${course || 'graduação'}`;
            const macroWords = rawMacro.split(' ').filter(Boolean);
            const boundedMacro =
                rawMacro.length > 38 ? macroWords.slice(0, 4).join(' ') : rawMacro;
            return trimWordsToMax(boundedMacro, rawSub);
        }

        const withoutLeadingArticle = cleaned.replace(/^(?:a|o|as|os|um|uma)\s+/i, '').trim();
        const pivotPatterns = [
            /\s+(?=frente\s+(?:a|à|às|ao|aos)\b)/i,
            /\s+(?=diante\s+(?:de|da|do|das|dos)\b)/i,
            /\s+(?=no\s+contexto\b)/i,
            /\s+(?=na\s+perspectiva\b)/i,
            /\s+(?=sob\s+a\s+[óo]tica\b)/i,
            /\s+(?=(?:em|na|no|nas|nos|entre|para|sobre)\s+)/i
        ];

        for (const pattern of pivotPatterns) {
            const match = pattern.exec(withoutLeadingArticle);
            if (match && match.index >= 8 && match.index <= 38) {
                const macroPart = withoutLeadingArticle.slice(0, match.index).trim();
                const subPart = withoutLeadingArticle.slice(match.index).trim();
                if (macroPart.length >= 4 && subPart.length >= 6) {
                    return trimWordsToMax(macroPart, subPart);
                }
            }
        }

        const tokens = withoutLeadingArticle.split(' ').filter(Boolean);
        if (tokens.length >= 5) {
            let splitAt = Math.min(3, Math.floor(tokens.length / 2));
            while (
                splitAt > 1 &&
                trailingStopwords.has(tokens[splitAt - 1].toLowerCase())
            ) {
                splitAt--;
            }
            const macroPart = tokens.slice(0, splitAt).join(' ');
            const subPart = tokens.slice(splitAt).join(' ');
            return trimWordsToMax(macroPart, subPart);
        }

        return trimWordsToMax(
            withoutLeadingArticle,
            `delimitação e análise acadêmica em ${course || base?.contextoAcademico || 'graduação'}`
        );
    }

    private static assertConfirmedBaseCompleteForThemes(base: EditheConsolidatedBase): void {
        const hasProblema =
            typeof base?.problemaPesquisa === 'string' &&
            base.problemaPesquisa.trim().length > 0;
        const hasObjGeral =
            typeof base?.objetivoGeral === 'string' &&
            base.objetivoGeral.trim().length > 0;
        const hasEspecificos =
            Array.isArray(base?.objetivosEspecificos) &&
            base.objetivosEspecificos.length > 0 &&
            base.objetivosEspecificos.every(
                item => typeof item === 'string' && item.trim().length > 0
            );

        if (!hasProblema || !hasObjGeral || !hasEspecificos) {
            throw new Error(
                'A base de pesquisa precisa estar completa e confirmada (problema, objetivo geral e objetivos específicos) antes de gerar as 10 opções de título.'
            );
        }
    }

    private static cloneConsolidatedBase(base: EditheConsolidatedBase): EditheConsolidatedBase {
        return {
            contextoAcademico: String(base.contextoAcademico ?? ''),
            nivelETipo: String(base.nivelETipo ?? ''),
            temaDelimitado: String(base.temaDelimitado ?? ''),
            problemaPesquisa: String(base.problemaPesquisa ?? ''),
            objetivoGeral: String(base.objetivoGeral ?? ''),
            objetivosEspecificos: Array.isArray(base.objetivosEspecificos)
                ? base.objetivosEspecificos.map(item => String(item ?? ''))
                : [],
            condicoesRestricoes: String(base.condicoesRestricoes ?? ''),
            pendenciasVerificacao: String(base.pendenciasVerificacao ?? '')
        };
    }

    private static cloneRecordsSnapshot(
        records: EditheRecordItem[] | undefined | null
    ): EditheRecordItem[] {
        if (!Array.isArray(records)) return [];
        return records.map(r => ({
            item: String(r?.item ?? ''),
            textoOriginal: String(r?.textoOriginal ?? ''),
            propostaEdithe: String(r?.propostaEdithe ?? ''),
            confirmadoAluno: String(r?.confirmadoAluno ?? ''),
            proposta: String(r?.proposta ?? ''),
            situacao: (r?.situacao ?? 'Informado pelo aluno') as RecordStatus
        }));
    }

    /**
     * Identificador determinístico não criptográfico e injetivo do cache da DIV-002 (div002-v6):
     * concatena o hash FNV-1a de 32 bits em hexadecimal (8 dígitos) à serialização JSON canônica
     * de `{ v, effectiveCourse, base, records }` (`tfp3:<fnv1a32_hex>:<json_canonico>`),
     * abrangendo todos os 8 campos de EditheConsolidatedBase e os registros confirmados,
     * preservando intacto o computeBaseFingerprint aceito na DIV-001.
     */
    public static computeThemesGenerationFingerprint(
        effectiveCourse: string,
        base: EditheConsolidatedBase,
        records: EditheRecordItem[] = []
    ): string {
        const canonicalPayload = JSON.stringify({
            v: EDITHE_THEMES_CACHE_VERSION,
            effectiveCourse: String(effectiveCourse ?? ''),
            base: {
                contextoAcademico: String(base?.contextoAcademico ?? ''),
                nivelETipo: String(base?.nivelETipo ?? ''),
                temaDelimitado: String(base?.temaDelimitado ?? ''),
                problemaPesquisa: String(base?.problemaPesquisa ?? ''),
                objetivoGeral: String(base?.objetivoGeral ?? ''),
                objetivosEspecificos: Array.isArray(base?.objetivosEspecificos)
                    ? base.objetivosEspecificos.map(item => String(item ?? ''))
                    : [],
                condicoesRestricoes: String(base?.condicoesRestricoes ?? ''),
                pendenciasVerificacao: String(base?.pendenciasVerificacao ?? '')
            },
            records: Array.isArray(records)
                ? records.map(r => ({
                      item: String(r?.item ?? ''),
                      textoOriginal: String(r?.textoOriginal ?? ''),
                      propostaEdithe: String(r?.propostaEdithe ?? ''),
                      confirmadoAluno: String(r?.confirmadoAluno ?? ''),
                      proposta: String(r?.proposta ?? ''),
                      situacao: String(r?.situacao ?? '')
                  }))
                : []
        });

        let hash = 0x811c9dc5;
        for (let i = 0; i < canonicalPayload.length; i++) {
            hash ^= canonicalPayload.charCodeAt(i);
            hash = Math.imul(hash, 0x01000193);
        }
        const hex = (hash >>> 0).toString(16).padStart(8, '0');
        return `tfp3:${hex}:${canonicalPayload}`;
    }

    public static hasExactBaseSnapshotMatch(
        snapshot: unknown,
        expected: EditheConsolidatedBase
    ): snapshot is EditheConsolidatedBase {
        if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot) || !expected) {
            return false;
        }
        const s = snapshot as EditheConsolidatedBase;
        if (
            typeof s.contextoAcademico !== 'string' ||
            typeof s.nivelETipo !== 'string' ||
            typeof s.temaDelimitado !== 'string' ||
            typeof s.problemaPesquisa !== 'string' ||
            typeof s.objetivoGeral !== 'string' ||
            !Array.isArray(s.objetivosEspecificos) ||
            typeof s.condicoesRestricoes !== 'string' ||
            typeof s.pendenciasVerificacao !== 'string'
        ) {
            return false;
        }
        if (
            s.contextoAcademico !== expected.contextoAcademico ||
            s.nivelETipo !== expected.nivelETipo ||
            s.temaDelimitado !== expected.temaDelimitado ||
            s.problemaPesquisa !== expected.problemaPesquisa ||
            s.objetivoGeral !== expected.objetivoGeral ||
            s.condicoesRestricoes !== expected.condicoesRestricoes ||
            s.pendenciasVerificacao !== expected.pendenciasVerificacao
        ) {
            return false;
        }
        const expObjs = Array.isArray(expected.objetivosEspecificos)
            ? expected.objetivosEspecificos
            : [];
        if (s.objetivosEspecificos.length !== expObjs.length) {
            return false;
        }
        for (let i = 0; i < expObjs.length; i++) {
            if (s.objetivosEspecificos[i] !== expObjs[i]) {
                return false;
            }
        }
        return true;
    }

    public static hasExactRecordsSnapshotMatch(
        recordsSnap: unknown,
        expectedRecords: EditheRecordItem[]
    ): recordsSnap is EditheRecordItem[] {
        if (!Array.isArray(recordsSnap) || !Array.isArray(expectedRecords)) {
            return false;
        }
        if (recordsSnap.length !== expectedRecords.length) {
            return false;
        }
        for (let i = 0; i < expectedRecords.length; i++) {
            const a = recordsSnap[i] as EditheRecordItem;
            const b = expectedRecords[i];
            if (
                !a ||
                !b ||
                a.item !== b.item ||
                a.textoOriginal !== b.textoOriginal ||
                a.propostaEdithe !== b.propostaEdithe ||
                a.confirmadoAluno !== b.confirmadoAluno ||
                a.proposta !== b.proposta ||
                a.situacao !== b.situacao
            ) {
                return false;
            }
        }
        return true;
    }

    private static parseStrictAuditArrayResponse(rawText: string): {
        ok: boolean;
        items: any[];
        errorReason?: string;
    } {
        let clean = String(rawText || '').trim();
        if (!clean) {
            return {
                ok: false,
                items: [],
                errorReason: 'Validação local: resposta vazia da auditoria semântica.'
            };
        }
        clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
        try {
            const parsed = JSON.parse(clean);
            if (!Array.isArray(parsed)) {
                return {
                    ok: false,
                    items: [],
                    errorReason: 'Validação local: resposta da auditoria semântica não é um array JSON.'
                };
            }
            return { ok: true, items: parsed };
        } catch {
            return {
                ok: false,
                items: [],
                errorReason: 'Validação local: JSON inválido retornado pela auditoria semântica.'
            };
        }
    }

    public static formatStableOptionId(slotOneBased: number): string {
        const safeNum = Math.max(1, Math.floor(Number(slotOneBased) || 1));
        return `OPT-${String(safeNum).padStart(2, '0')}`;
    }

    /**
     * Chave léxica determinística de palavras significativas ordenadas alfabeticamente (sem stopwords),
     * usada para rejeitar opções que apenas invertem a ordem das mesmas palavras (Seções 4.5 e 6.3).
     */
    public static computeTitleWordBagKey(text: string): string {
        const stopwords = new Set([
            'a',
            'o',
            'as',
            'os',
            'um',
            'uma',
            'uns',
            'umas',
            'de',
            'da',
            'do',
            'das',
            'dos',
            'em',
            'na',
            'no',
            'nas',
            'nos',
            'ao',
            'aos',
            'por',
            'pelo',
            'pela',
            'pelos',
            'pelas',
            'para',
            'com',
            'e',
            'ou',
            'que',
            'se',
            'como',
            'sobre',
            'entre',
            'frente',
            'ante',
            'perante'
        ]);
        const words = EditheAgent.extractWordSequence(text);
        const significant = words.filter(w => !stopwords.has(w) && w.length > 1);
        const target = significant.length > 0 ? significant : words;
        return [...target].sort().join(' ');
    }

    public static computeOptionWordOrderSignature(
        titulo: string,
        problema: string,
        objetivoGeral: string
    ): string {
        return [
            EditheAgent.computeTitleWordBagKey(titulo),
            EditheAgent.computeTitleWordBagKey(problema),
            EditheAgent.computeTitleWordBagKey(objetivoGeral)
        ].join('||');
    }

    public static doesOptionPreserveOriginalElements(
        rawOption: {
            problema: string;
            objetivoGeral: string;
            objetivosEspecificos: string[];
        },
        originBase: EditheConsolidatedBase
    ): boolean {
        const norm = (val: string) => String(val ?? '').replace(/\s+/g, ' ').trim();
        if (norm(rawOption.problema) !== norm(originBase?.problemaPesquisa || '')) {
            return false;
        }
        if (norm(rawOption.objetivoGeral) !== norm(originBase?.objetivoGeral || '')) {
            return false;
        }
        const origObjs = Array.isArray(originBase?.objetivosEspecificos)
            ? originBase.objetivosEspecificos
            : [];
        if (
            !Array.isArray(rawOption.objetivosEspecificos) ||
            rawOption.objetivosEspecificos.length !== origObjs.length
        ) {
            return false;
        }
        for (let i = 0; i < origObjs.length; i++) {
            if (norm(rawOption.objetivosEspecificos[i]) !== norm(origObjs[i])) {
                return false;
            }
        }
        return true;
    }

    /**
     * Validação local determinística de uma opção candidata de pesquisa derivada do Tema-E (DIV-002 v6):
     * - Verifica formato do título (":" obrigatório, macro em MAIÚSCULAS, siglas/nomes próprios preservados,
     *   34 a 84 caracteres, sem corte nem preenchimento artificial);
     * - Verifica presença obrigatória de `descricaoVariacao`, `problema`, `objetivoGeral` e `objetivosEspecificos[]`;
     * - Rejeita títulos duplicados e opções equivalentes apenas por inversão superficial de palavras;
     * - Não exige repetição dos termos/delimitadores do Tema-E nem mudanças artificiais quando os elementos
     *   originais continuarem adequados (`preservaElementosOriginais`).
     */
    public static validateResearchOptionCandidate(params: {
        rawOption: {
            titulo: string;
            descricaoVariacao: string;
            problema: string;
            objetivoGeral: string;
            objetivosEspecificos: string[];
        };
        originBase: EditheConsolidatedBase;
        records?: EditheRecordItem[];
        alreadyAcceptedTitles?: Set<string>;
        alreadyAcceptedTitleWordBags?: Set<string>;
        alreadyAcceptedCompositeSignatures?: Set<string>;
    }): EditheOptionLocalValidationResult {
        const {
            rawOption,
            originBase,
            alreadyAcceptedTitles,
            alreadyAcceptedTitleWordBags,
            alreadyAcceptedCompositeSignatures
        } = params;

        const sanitizedTitle = EditheAgent.normalizeConstitutionalTitle(
            rawOption?.titulo || '',
            originBase
        );
        const formalCheck = EditheAgent.validateSanitizedThemeTitle(
            sanitizedTitle,
            rawOption?.titulo
        );
        if (!formalCheck.valid) {
            return {
                valid: false,
                sanitizedTitle,
                preservaElementosOriginais: false,
                reason: formalCheck.reason || 'Título reprovado na validação formal.'
            };
        }

        const cleanDescricao = String(rawOption?.descricaoVariacao ?? '').trim();
        if (cleanDescricao.length < 8) {
            return {
                valid: false,
                sanitizedTitle,
                preservaElementosOriginais: false,
                reason: 'Descrição da variação/enfoque da opção ausente ou insuficiente.'
            };
        }

        const cleanProblema = String(rawOption?.problema ?? '').trim();
        if (cleanProblema.length < 12) {
            return {
                valid: false,
                sanitizedTitle,
                preservaElementosOriginais: false,
                reason: 'Problema de pesquisa da opção ausente ou incompleto.'
            };
        }

        const cleanObjGeral = String(rawOption?.objetivoGeral ?? '').trim();
        if (cleanObjGeral.length < 12) {
            return {
                valid: false,
                sanitizedTitle,
                preservaElementosOriginais: false,
                reason: 'Objetivo geral da opção ausente ou incompleto.'
            };
        }

        if (
            !Array.isArray(rawOption?.objetivosEspecificos) ||
            rawOption.objetivosEspecificos.length === 0
        ) {
            return {
                valid: false,
                sanitizedTitle,
                preservaElementosOriginais: false,
                reason: 'Lista de objetivos específicos da opção ausente ou vazia.'
            };
        }

        const seenSpecifics = new Set<string>();
        for (let idx = 0; idx < rawOption.objetivosEspecificos.length; idx++) {
            const spec = String(rawOption.objetivosEspecificos[idx] ?? '').trim();
            if (spec.length < 8) {
                return {
                    valid: false,
                    sanitizedTitle,
                    preservaElementosOriginais: false,
                    reason: `Objetivo específico #${idx + 1} da opção ausente ou incompleto.`
                };
            }
            const specKey = EditheAgent.canonicalTitleKey(spec);
            if (!specKey || seenSpecifics.has(specKey)) {
                return {
                    valid: false,
                    sanitizedTitle,
                    preservaElementosOriginais: false,
                    reason: `Objetivo específico #${idx + 1} duplicado dentro da mesma opção de pesquisa.`
                };
            }
            seenSpecifics.add(specKey);
        }

        const canonTitle = EditheAgent.canonicalTitleKey(sanitizedTitle);
        if (!canonTitle || alreadyAcceptedTitles?.has(canonTitle)) {
            return {
                valid: false,
                sanitizedTitle,
                preservaElementosOriginais: false,
                reason: 'Título duplicado ou quase-duplicado em relação a outra opção da lista.'
            };
        }

        const titleWordBag = EditheAgent.computeTitleWordBagKey(sanitizedTitle);
        if (!titleWordBag || alreadyAcceptedTitleWordBags?.has(titleWordBag)) {
            return {
                valid: false,
                sanitizedTitle,
                preservaElementosOriginais: false,
                reason: 'Opção equivalente apenas por inversão superficial na ordem das palavras do título.'
            };
        }

        const compositeSig = EditheAgent.computeOptionWordOrderSignature(
            sanitizedTitle,
            rawOption.problema,
            rawOption.objetivoGeral
        );
        if (alreadyAcceptedCompositeSignatures?.has(compositeSig)) {
            return {
                valid: false,
                sanitizedTitle,
                preservaElementosOriginais: false,
                reason: 'Opção equivalente por simples inversão superficial de palavras nos elementos da proposta.'
            };
        }

        const preservaElementosOriginais = EditheAgent.doesOptionPreserveOriginalElements(
            rawOption,
            originBase
        );

        return {
            valid: true,
            sanitizedTitle,
            preservaElementosOriginais
        };
    }

    /**
     * Verifica se uma entrada do cache da DIV-002 contém o schema atual (div002-v6),
     * vínculo integral com a base original do Tema-E e os 10 conjuntos completos de pesquisa
     * (`id`, `titulo` 34–84 com ':', `descricaoVariacao`, `problema`, `objetivoGeral`,
     * `objetivosEspecificos`, `originBaseFingerprint` e `originThemesFingerprint`) auditados
     * semanticamente pelo modelo sem exigir igualdade literal de `problema` com o Tema-E.
     */
    public static isValidThemesCacheEntry(
        entry: unknown,
        expectedCourse: string,
        expectedBase: EditheConsolidatedBase,
        expectedRecords: EditheRecordItem[] = []
    ): entry is EditheThemesCacheEntry {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
            return false;
        }
        const cand = entry as Partial<EditheThemesCacheEntry>;
        if (cand.cacheSchemaVersion !== EDITHE_THEMES_CACHE_VERSION) {
            return false;
        }
        if (cand.effectiveCourse !== expectedCourse) {
            return false;
        }
        if (!EditheAgent.hasExactBaseSnapshotMatch(cand.baseSnapshot, expectedBase)) {
            return false;
        }
        if (!EditheAgent.hasExactRecordsSnapshotMatch(cand.recordsSnapshot, expectedRecords)) {
            return false;
        }
        const expectedBaseFp = computeBaseFingerprint(expectedBase);
        if (!cand.baseFingerprint || cand.baseFingerprint !== expectedBaseFp) {
            return false;
        }
        const expectedThemesFp = EditheAgent.computeThemesGenerationFingerprint(
            expectedCourse,
            expectedBase,
            expectedRecords
        );
        if (
            !cand.themesGenerationFingerprint ||
            cand.themesGenerationFingerprint !== expectedThemesFp ||
            EditheAgent.computeThemesGenerationFingerprint(
                cand.effectiveCourse,
                cand.baseSnapshot,
                cand.recordsSnapshot
            ) !== expectedThemesFp
        ) {
            return false;
        }
        if (!Array.isArray(cand.options) || cand.options.length !== 10) {
            return false;
        }
        if (!Array.isArray(cand.callTraces)) {
            return false;
        }
        if (!Array.isArray(cand.approvedDetails) || cand.approvedDetails.length !== 10) {
            return false;
        }
        if (!Array.isArray(cand.rejectedDetails)) {
            return false;
        }

        const seenCanon = new Set<string>();
        const seenTitleWordBags = new Set<string>();
        const seenIds = new Set<string>();
        const seenCompositeSignatures = new Set<string>();
        for (let i = 0; i < 10; i++) {
            const opt = cand.options[i] as Partial<EditheResearchOption> | undefined;
            const appRec = cand.approvedDetails[i];
            if (!opt || typeof opt !== 'object') {
                return false;
            }
            const expectedId = EditheAgent.formatStableOptionId(i + 1);
            if (typeof opt.id !== 'string' || opt.id !== expectedId || seenIds.has(opt.id)) {
                return false;
            }
            seenIds.add(opt.id);

            if (
                opt.originBaseFingerprint !== expectedBaseFp ||
                opt.originThemesFingerprint !== expectedThemesFp
            ) {
                return false;
            }

            const localValidation = EditheAgent.validateResearchOptionCandidate({
                rawOption: {
                    titulo: String(opt.titulo ?? ''),
                    descricaoVariacao: String(opt.descricaoVariacao ?? opt.enfoqueVariacao ?? ''),
                    problema: String(opt.problema ?? ''),
                    objetivoGeral: String(opt.objetivoGeral ?? ''),
                    objetivosEspecificos: Array.isArray(opt.objetivosEspecificos)
                        ? opt.objetivosEspecificos
                        : []
                },
                originBase: expectedBase,
                records: expectedRecords,
                alreadyAcceptedTitles: seenCanon,
                alreadyAcceptedTitleWordBags: seenTitleWordBags,
                alreadyAcceptedCompositeSignatures: seenCompositeSignatures
            });
            if (!localValidation.valid || localValidation.sanitizedTitle !== opt.titulo) {
                return false;
            }

            const canon = EditheAgent.canonicalTitleKey(opt.titulo);
            seenCanon.add(canon);
            seenTitleWordBags.add(EditheAgent.computeTitleWordBagKey(opt.titulo));
            seenCompositeSignatures.add(
                EditheAgent.computeOptionWordOrderSignature(
                    opt.titulo,
                    String(opt.problema || ''),
                    String(opt.objetivoGeral || '')
                )
            );

            if (!appRec || appRec.slotFinal !== i + 1 || appRec.optionId !== opt.id) {
                return false;
            }
            if (typeof appRec.candidateId !== 'number' || !Number.isInteger(appRec.candidateId)) {
                return false;
            }
            if (appRec.titulo !== opt.titulo || appRec.tituloAuditado !== opt.titulo) {
                return false;
            }
            if (appRec.origin !== 'model') {
                return false;
            }
            if (typeof appRec.motivo !== 'string' || appRec.motivo.trim().length === 0) {
                return false;
            }
        }
        return true;
    }

    /**
     * Verifica e invalida listas de `generatedThemes10` persistidas em rascunhos/biblioteca
     * que não possuam `generatedThemes10Audit` na versão atual (`div002-v6`), não tragam a estrutura
     * completa de cada opção de pesquisa ou divirjam da base original do Tema-E.
     */
    public static purgeLegacyUnverifiedThemes10(
        session: EditheSessionState | null | undefined,
        currentCourse?: string
    ): boolean {
        if (!session || !Array.isArray(session.generatedThemes10) || session.generatedThemes10.length === 0) {
            return false;
        }
        const audit = session.generatedThemes10Audit;
        const confirmedCourseRec = extractConfirmedCourseRecord(session.records);
        const acronymResolvedCourse =
            confirmedCourseRec &&
            isCourseLengthValid(currentCourse) &&
            isCourseAcronymLink(confirmedCourseRec.textoOriginal, confirmedCourseRec.resolvedCourse) &&
            normalizeComparableCourse(currentCourse) ===
                normalizeComparableCourse(confirmedCourseRec.textoOriginal)
                ? confirmedCourseRec.resolvedCourse
                : '';
        const effectiveCourse = (
            acronymResolvedCourse ||
            currentCourse ||
            session.startedForCourse ||
            session.consolidatedBase?.contextoAcademico ||
            'Graduação'
        ).trim();
        const sessionRecords = Array.isArray(session.records) ? session.records : [];

        const matrixItems = session.generatedThemes10.filter(
            o => o && (o.isMatrixTemaEOption === true || o.id === 'TEMA-E')
        );
        const childOptions10 = session.generatedThemes10.filter(
            o => o && !o.isMatrixTemaEOption && o.id !== 'TEMA-E'
        ) as EditheResearchOption[];

        const matrixItemValid =
            matrixItems.length <= 1 &&
            (matrixItems.length === 0 ||
                (Boolean(audit?.baseFingerprint) &&
                    matrixItems[0].originBaseFingerprint === audit?.baseFingerprint &&
                    EditheAgent.validateSanitizedThemeTitle(String(matrixItems[0].titulo || '')).valid));

        const validAsCacheShape =
            matrixItemValid &&
            audit &&
            session.consolidatedBase &&
            EditheAgent.isValidThemesCacheEntry(
                {
                    cacheSchemaVersion: audit.cacheSchemaVersion,
                    effectiveCourse: audit.effectiveCourse,
                    baseFingerprint: audit.baseFingerprint,
                    themesGenerationFingerprint: audit.themesGenerationFingerprint,
                    baseSnapshot: audit.baseSnapshot,
                    recordsSnapshot: audit.recordsSnapshot,
                    options: childOptions10,
                    callTraces: audit.callTraces,
                    initialFormalAccepted: audit.initialFormalAccepted,
                    initialSemanticAccepted: audit.initialSemanticAccepted,
                    repairedFormalAccepted: audit.repairedFormalAccepted,
                    repairedSemanticAccepted: audit.repairedSemanticAccepted,
                    approvedDetails: audit.approvedDetails,
                    rejectedDetails: audit.rejectedDetails
                },
                effectiveCourse,
                session.consolidatedBase,
                sessionRecords
            );

        if (validAsCacheShape) {
            return false;
        }

        session.generatedThemes10 = [];
        session.generatedThemes10Audit = null;
        session.provisionalOptionId = null;
        if (session.uiMode === 'themes_10') {
            session.uiMode = 'review_table';
        }
        return true;
    }

    /**
     * Verifica, nas reprovações semânticas (aprovado = false), se eventuais trechos citados entre aspas
     * como expressões inadequadas/estranhas presentes no candidato realmente constam no título auditado,
     * distinguindo-os rigorosamente de menções a delimitadores da base omitidos ou termos de referência da base.
     */
    public static verifyRejectionAllegedSnippets(
        candidateTitle: string,
        motivo: string
    ): EditheRejectionSnippetVerificationResult {
        const normalizeForLookup = (text: string): string =>
            String(text || '')
                .normalize('NFC')
                .toLowerCase()
                .replace(/\s+/g, ' ')
                .trim();

        const normalizedCandidate = normalizeForLookup(candidateTitle);
        const rawMotivo = String(motivo || '');
        if (!rawMotivo.trim()) {
            return {
                valid: true,
                allegedPresentExpressions: [],
                omittedOrBaseDelimiters: [],
                missingAllegedExpressions: []
            };
        }

        const quoteRegex =
            /(?:“([^”\n]{2,140})”|«([^»\n]{2,140})»|"([^"\n]{2,140})"|(?<![\p{L}\p{N}])‘([^’\n]{2,140})’(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])'([^'\n]{2,140})'(?![\p{L}\p{N}]))/gu;

        const ignoredMetaTokens = new Set([
            'id',
            'titulo',
            'título',
            'tituloauditado',
            'motivo',
            'aprovado',
            'true',
            'false'
        ]);

        const quotes: Array<{ snippet: string; start: number; end: number }> = [];
        let match: RegExpExecArray | null;
        while ((match = quoteRegex.exec(rawMotivo)) !== null) {
            const snippet = (match[1] ?? match[2] ?? match[3] ?? match[4] ?? match[5] ?? '').trim();
            if (!snippet) continue;
            if (ignoredMetaTokens.has(normalizeForLookup(snippet))) continue;
            quotes.push({
                snippet,
                start: match.index,
                end: match.index + match[0].length
            });
        }

        if (quotes.length === 0) {
            return {
                valid: true,
                allegedPresentExpressions: [],
                omittedOrBaseDelimiters: [],
                missingAllegedExpressions: []
            };
        }

        const allegedPresentExpressions: string[] = [];
        const omittedOrBaseDelimiters: string[] = [];
        const missingAllegedExpressions: string[] = [];

        let prevQuoteEnd = -1;
        let prevAnchorAfterIdx = -1;
        let prevSentenceStart = -1;
        let prevClassification: 'present' | 'omission' | 'neutral' = 'neutral';

        const findLastCueEnd = (segment: string, patternSource: string): number => {
            const rx = new RegExp(patternSource, 'giu');
            let lastEnd = -1;
            let m: RegExpExecArray | null;
            while ((m = rx.exec(segment)) !== null) {
                lastEnd = m.index + m[0].length;
            }
            return lastEnd;
        };

        const extraneousToBaseSource =
            '\\b(?:n[aã]o\\s+previst[oa]s?\\s+na\\s+base|ausentes?\\s+(?:da|na)\\s+base|estranh[oa]s?\\s+[aà]\\s+base|fora\\s+da\\s+base|inexistentes?\\s+na\\s+base|sem\\s+(?:respaldo|previs[aã]o)\\s+na\\s+base)\\b';

        const omissionOrBaseCueSource =
            '\\b(?:omit(?:ir|e|em|iu|indo|id[oa]s?)|omiss[aã]o|suprim(?:ir|e|em|iu|indo|id[oa]s?)|supress[aã]o|exclu(?:ir|i|em|iu|indo|[ií]d[oa]s?)|exclus[aã]o|elid(?:ir|e|em|iu|indo|id[oa]s?)|elis[aã]o|apag(?:ar|a|am|ou|ando|ad[oa]s?)|apagamento|retir(?:ar|a|am|ou|ando|ad[oa]s?)|desconsider(?:ar|a|am|ou|ando)|falt(?:ar|a|am|ou|ando)|(?:aus[eê]ncia|inexist[eê]ncia|lacuna)(?!\\s+(?:da|na)\\s+base)(?:\\s+(?:total|de|do|da|dos|das))?|deix(?:ar|a|am|ou|ando)\\s+de\\s+\\p{L}+|sem\\s+(?!(?:respaldo|previs[aã]o)\\s+na\\s+base)(?:explicitar|mencionar|incluir|apresentar|citar|trazer|conter|preservar|manter|contemplar|indicar|especificar|os?\\s+n[uú]cleos?|os?\\s+delimitador(?:es)?|o\\s+termo|a\\s+express[aã]o|o\\s+referente)|n[aã]o\\s+(?!previst[oa]s?\\s+na\\s+base|consta\\w*\\s+na\\s+base)(?:explicita\\w*|menciona\\w*|inclu\\w*|apresenta\\w*|cita\\w*|traz\\w*|cont[eé]m|conter|preserva\\w*|mant[eé]m|manter|contempla\\w*|indica\\w*|especifica\\w*|consta\\w*|aparece\\w*)|em\\s+vez\\s+(?:de|do|da|dos|das)|ao\\s+inv[eé]s\\s+(?:de|do|da|dos|das)|no\\s+lugar\\s+(?:de|do|da|dos|das)|diferente(?:mente)?\\s+(?:de|do|da|dos|das)|distint[oa]s?\\s+(?:de|do|da|dos|das)|diverg(?:ir|e|em|iu|indo)\\s+(?:de|do|da|dos|das)|afast(?:ar|a|ando)(?:-se)?\\s+(?:de|do|da|dos|das)|desvi(?:ar|a|ando)(?:-se)?\\s+(?:de|do|da|dos|das)|(?<!n[aã]o\\s+)previst[oa]s?\\s+na\\s+base|confirmad[oa]s?\\s+(?:na\\s+base|pelo\\s+aluno)|referente\\s+(?:correto|esperado|institucional\\s+obrigat[oó]rio|escolar\\s+expl[ií]cito)(?:\\s+da\\s+base)?|delimitador(?:es)?\\s+obrigat[oó]rio(?:s)?(?:\\s+da\\s+base)?|contexto\\s+institucional\\s+obrigat[oó]rio)\\b';

        const presenceCueSource =
            `(?:${extraneousToBaseSource}|(?<!\\b(?:n[aã]o|sem|nem)\\s+)\\b(?:mant(?:er|[eé]m|endo)(?!\\s+corretamente)|utiliz(?:ar|a|am|ou|ando)|us(?:ar|a|am|ou|ando)|uso\\s+(?:de|do|da|inadequado|indevido)|empreg(?:ar|a|am|ou|ando)|apresent(?:ar|a|am|ou|ando)|cont(?:er|[eé]m|endo)|traz(?:er|em|endo)?|adot(?:ar|a|am|ou|ando)|acopl(?:ar|a|am|ou|ando)|possu(?:ir|i|em|indo)|recorr(?:er|e|eu|endo)\\s+a|acrescent(?:ar|a|am|ou|ando)|adicion(?:ar|a|am|ou|ando)|introduz(?:ir|em|iu|indo)?|inser(?:ir|e|em|iu|indo)|inclu(?:ir|i|em|iu|indo)|agreg(?:ar|a|ou|ando)|anunci(?:ar|a|am|ou|ando)|invent(?:ar|a|ou|ando)|acr[eé]scimo|adi[cç][aã]o|inser[cç][aã]o|inclus[aã]o)\\b|\\b(?:(?:na|da|pela)\\s+(?:constru[cç][aã]o|express[aã]o|formula[cç][aã]o|reda[cç][aã]o)|no\\s+trecho|express[aã]o\\s+(?:truncada|inadequada|indevida|proibida|amb[ií]gua)|constru[cç][aã]o\\s+(?:truncada|inadequada|indevida|proibida|amb[ií]gua)|termo\\s+(?:inadequado|indevido|proibido|estranho)|referente\\s+institucional\\s+inadequado|vari[aá]vel\\s+estranha|recorte\\s+estranho|m[eé]todo\\s+emp[ií]rico)\\b)`;

        for (let i = 0; i < quotes.length; i++) {
            const q = quotes[i];

            if (prevQuoteEnd >= 0 && q.start >= prevQuoteEnd) {
                const between = rawMotivo.slice(prevQuoteEnd, q.start);
                if (/^[)\s]*(?:,|\/|\be\b|\bou\b|\bnem\b)[\s(]*$/i.test(between)) {
                    if (prevClassification === 'present') {
                        allegedPresentExpressions.push(q.snippet);
                        if (!normalizedCandidate.includes(normalizeForLookup(q.snippet))) {
                            missingAllegedExpressions.push(q.snippet);
                        }
                    } else if (prevClassification === 'omission') {
                        omittedOrBaseDelimiters.push(q.snippet);
                    }
                    prevQuoteEnd = q.end;
                    prevAnchorAfterIdx = Math.max(prevAnchorAfterIdx, q.end);
                    continue;
                }
            }

            let sentenceStart = 0;
            for (let p = q.start - 1; p >= 0; p--) {
                const ch = rawMotivo[p];
                if (ch === '.' || ch === ';' || ch === '!' || ch === '?') {
                    sentenceStart = p + 1;
                    break;
                }
            }
            let sentenceEnd = rawMotivo.length;
            for (let p = q.end; p < rawMotivo.length; p++) {
                const ch = rawMotivo[p];
                if (ch === '.' || ch === ';' || ch === '!' || ch === '?') {
                    sentenceEnd = p;
                    break;
                }
            }

            let openParen = -1;
            let depth = 0;
            for (let p = q.start - 1; p >= sentenceStart; p--) {
                if (rawMotivo[p] === ')') depth++;
                else if (rawMotivo[p] === '(') {
                    if (depth === 0) {
                        openParen = p;
                        break;
                    }
                    depth--;
                }
            }
            let closeParen = -1;
            if (openParen >= 0) {
                let fDepth = 0;
                for (let p = q.end; p < sentenceEnd; p++) {
                    if (rawMotivo[p] === '(') fDepth++;
                    else if (rawMotivo[p] === ')') {
                        if (fDepth === 0) {
                            closeParen = p;
                            break;
                        }
                        fDepth--;
                    }
                }
            }

            const anchorBeforeIdx = openParen >= 0 ? openParen : q.start;
            const anchorAfterIdx = openParen >= 0 && closeParen >= q.end ? closeParen + 1 : q.end;

            const sameSentenceAsPrev =
                prevSentenceStart === sentenceStart &&
                prevAnchorAfterIdx >= sentenceStart &&
                prevAnchorAfterIdx <= anchorBeforeIdx;

            const fullBeforeInSentence = rawMotivo.slice(sentenceStart, anchorBeforeIdx);
            const segmentSincePrevQuote = sameSentenceAsPrev
                ? rawMotivo.slice(prevAnchorAfterIdx, anchorBeforeIdx)
                : fullBeforeInSentence;
            const afterInSentence = rawMotivo.slice(anchorAfterIdx, Math.min(sentenceEnd, anchorAfterIdx + 80));

            let classification: 'present' | 'omission' | 'neutral' = 'neutral';

            const isReplacementTarget =
                (/\b(?:substitu\w*|troca\w*|altera\w*)\b/i.test(fullBeforeInSentence) &&
                    sameSentenceAsPrev &&
                    /^[)\s,]*(?:confirmad[oa]s?\s*,?\s*)?\b(?:por|para)\s*$/i.test(segmentSincePrevQuote)) ||
                /\b(?:altera[cç][aã]o|mudan[cç]a|troca|substitui[cç][aã]o)\b[^.;!?()]{0,65}\b(?:para|por)\s*$/i.test(
                    segmentSincePrevQuote
                );

            const isReplacedBaseSource =
                /\b(?:substitu\w*|troca\w*)\b/i.test(segmentSincePrevQuote) &&
                /^\s*por\b/i.test(afterInSentence);

            const lastOmissionEnd = findLastCueEnd(segmentSincePrevQuote, omissionOrBaseCueSource);
            const lastPresenceEnd = findLastCueEnd(segmentSincePrevQuote, presenceCueSource);

            const hasOmissionMarkerAfter =
                /^\s*(?:est[aá]\s+ausente(?!\s+(?:na|da)\s+base)(?:\s+no\s+t[ií]tulo|\s+do\s+t[ií]tulo)?|foi\s+omitid[oa]|foram\s+omitid[oa]s|n[aã]o\s+consta(?!\s+(?:na|da)\s+base)(?:\s+no\s+t[ií]tulo)?|n[aã]o\s+aparece(?:\s+no\s+t[ií]tulo)?|n[aã]o\s+foi\s+inclu[ií]d[oa]|confirmad[oa]s?\b)/i.test(
                    afterInSentence
                );

            const isPositivePreservationList =
                /\b(?:atende|preserva|mant[eé]m\s+corretamente|contempla|conserva)\b/i.test(segmentSincePrevQuote) &&
                !/\b(?:inadequad|indevid|proibid|truncad|deslocad|incorret|equivocad|incompat[ií]ve|estranh)\w*/i.test(
                    segmentSincePrevQuote
                );

            const hasPresenceDefectPredicateAfter =
                /^\s*(?:,\s*que\s+)?(?:elide|elidindo|desloca|deslocando|viola|violando|fere|compromete|deturpa|descaracteriza|extrapola|amplia\s+indevidamente|restringe\s+indevidamente|[eé]\s+(?:uma?\s+)?(?:constru[cç][aã]o|express[aã]o|termo|vari[aá]vel|m[eé]todo)?\s*(?:inadequad|indevid|proibid|truncad|deslocad|amb[ií]gu|incorret|incompat[ií]ve|estranh))\b/i.test(
                    afterInSentence
                );

            if (isReplacementTarget) {
                classification = 'present';
            } else if (isReplacedBaseSource) {
                classification = 'omission';
            } else if (lastOmissionEnd >= 0 || lastPresenceEnd >= 0) {
                classification = lastOmissionEnd > lastPresenceEnd ? 'omission' : 'present';
            } else if (hasOmissionMarkerAfter) {
                classification = 'omission';
            } else if (isPositivePreservationList) {
                classification = 'neutral';
            } else if (hasPresenceDefectPredicateAfter) {
                classification = 'present';
            } else if (
                sameSentenceAsPrev &&
                /^\s*(?:,\s*)?(?:e\s+tamb[eé]m|bem\s+como|assim\s+como|al[eé]m\s+d[eo]s?)\b/i.test(
                    segmentSincePrevQuote
                )
            ) {
                classification = prevClassification;
            }

            if (classification === 'present') {
                allegedPresentExpressions.push(q.snippet);
                if (!normalizedCandidate.includes(normalizeForLookup(q.snippet))) {
                    missingAllegedExpressions.push(q.snippet);
                }
            } else if (classification === 'omission') {
                omittedOrBaseDelimiters.push(q.snippet);
            }

            prevQuoteEnd = q.end;
            prevAnchorAfterIdx = anchorAfterIdx;
            prevSentenceStart = sentenceStart;
            prevClassification = classification;
        }

        if (missingAllegedExpressions.length > 0) {
            const formatted = missingAllegedExpressions.map(s => `"${s}"`).join(', ');
            return {
                valid: false,
                allegedPresentExpressions,
                omittedOrBaseDelimiters,
                missingAllegedExpressions,
                reason: `Validação local: parecer de reprovação inválido — alega presença de expressão ausente no título candidato (${formatted}).`
            };
        }

        return {
            valid: true,
            allegedPresentExpressions,
            omittedOrBaseDelimiters,
            missingAllegedExpressions: []
        };
    }

    /**
     * Avaliação semântica e metodológica em lote das opções de pesquisa candidatas derivadas do Tema-E
     * (ATUALIZAÇÃO FUNCIONAL — DIV-002: CRIAÇÃO DAS DEZ OPÇÕES DE PESQUISA).
     * Exige correspondência estrita 1:1 por ID, correspondência literal obrigatória de `tituloAuditado`
     * ao candidato daquele ID, verificação do trecho alegado em reprovações por expressão inadequada
     * e registro sanitizado sem credenciais.
     */
    public async auditThemesSemantics(
        course: string,
        base: EditheConsolidatedBase,
        candidates: EditheAuditCandidateOptionInput[],
        traceStep: EditheTraceStep = 'semantic_audit_standalone'
    ): Promise<EditheThemeSemanticAuditItem[]> {
        if (!Array.isArray(candidates) || candidates.length === 0) {
            return [];
        }

        const expectedIdSet = new Set<number>();
        for (const cand of candidates) {
            if (typeof cand.id !== 'number' || !Number.isInteger(cand.id) || expectedIdSet.has(cand.id)) {
                return candidates.map(item => ({
                    id: item.id,
                    titulo: item.titulo,
                    tituloAuditado: '',
                    aprovado: false,
                    motivo: 'Validação local: lote de entrada possui ID de candidato inválido ou duplicado.',
                    origin: 'local_validation'
                }));
            }
            expectedIdSet.add(cand.id);
        }

        const effectiveCourse = (course || base.contextoAcademico || 'Graduação').trim();
        const prompt = `
Atue como Auditor Metodológico de Opções de Pesquisa do Editor Alfa.
Sua função é avaliar cada OPÇÃO DE PESQUISA candidata desenvolvida a partir do TEMA-E consolidado pela orientadora EDITHE e confirmado pelo aluno.

ORIGEM PRESERVADA (TEMA-E E CONDIÇÕES CONFIRMADAS PELO ALUNO):
- Curso / Contexto Acadêmico: "${effectiveCourse}"
- Tipo e Nível do Trabalho: "${base.nivelETipo || 'Trabalho Acadêmico'}"
- Tema-E (Base Original): "${base.temaDelimitado}"
- Problema de Pesquisa Original (Tema-E): "${base.problemaPesquisa}"
- Objetivo Geral Original (Tema-E): "${base.objetivoGeral}"
- Objetivos Específicos Originais (Tema-E): ${JSON.stringify(base.objetivosEspecificos || [])}
- Condições e Restrições Confirmadas pelo Aluno: "${base.condicoesRestricoes || 'Não especificadas'}"

OPÇÕES DE PESQUISA CANDIDATAS PARA AUDITORIA:
${JSON.stringify(candidates, null, 2)}

CRITÉRIOS OBRIGATÓRIOS DE APROVAÇÃO (TODOS OS 5 DEVEM SER ATENDIDOS PARA aprovado = true):
1. VÍNCULO LEGÍTIMO COM O TEMA-E E COMPATIBILIDADE COM O CONTEXTO ACADÊMICO:
   - A opção deriva de modo reconhecível e pertinente do Tema-E e respeita o Curso/Contexto Acadêmico confirmado ("${effectiveCourse}") e o Tipo/Nível do Trabalho, apresentando objeto e recorte compreensíveis e coerentes com a área confirmada.
   - NÃO exija que o título contenha literalmente o nome da área/curso ("${effectiveCourse}") nem que todas as opções repitam literalmente os mesmos termos ou todos os delimitadores do Tema-E: variações úteis de enfoque, recorte analítico, dimensão do fenômeno ou lente teórica são PERMITIDAS e desejáveis desde que coerentes como proposta de pesquisa.
2. RESPEITO INTEGRAL ÀS CONDIÇÕES E RESTRIÇÕES DO ALUNO:
   - A opção (título, problema e objetivos) deve respeitar rigorosamente as informações, condições e restrições confirmadas pelo aluno (ex.: se o aluno confirmou pesquisa estritamente bibliográfica sem trabalho de campo ou entrevistas, REPROVE qualquer opção que proponha estudo de caso empírico, entrevistas, observação in loco ou intervenção de campo).
3. COERÊNCIA METODOLÓGICA INTERNA ENTRE TÍTULO, PROBLEMA E OBJETIVOS (RIGOR MÁXIMO — VEDAÇÃO À CONDESCENDÊNCIA):
   - Avalie se o conjunto TÍTULO + PROBLEMA + OBJETIVO GERAL + OBJETIVOS ESPECÍFICOS delimita rigorosamente a MESMA pesquisa.
   - REPROVE OBRIGATORIAMENTE (aprovado = false) se houver desalinhamento temático ou de público-alvo entre os campos. Exemplos de REPROVAÇÃO OBRIGATÓRIA:
     * O título ou problema anuncia um nicho específico (ex.: "ensino técnico", "educação profissional", "anos iniciais") mas o objetivo geral ou os objetivos específicos tratam genericamente de outra coisa (ex.: apenas EJA em geral ou alfabetização em geral);
     * O título foca estritamente em "desafios" mas o problema investiga "contribuições/possibilidades" sem articular os desafios;
     * Os objetivos específicos propõem atividades empíricas de campo (ex.: aplicar questionários, avaliar impacto in loco, propor intervenção institucional direta) quando a base confirmada for estritamente de revisão bibliográfica.
   - Os objetivos específicos devem operacionalizar diretamente o objetivo geral e responder ao problema formulado.
4. UTILIDADE ACADÊMICA E VEDAÇÃO DE FALSAS VARIAÇÕES ARTIFICIAIS:
   - A opção deve constituir uma alternativa útil e claramente diferenciada ao aluno, sem promessas causais impossíveis para o delineamento confirmado e sem apresentar simples cópias redundantes do Tema-E fingindo uma pesquisa diferente.
5. CLAREZA REDACIONAL DO TÍTULO (${TEMA_MIN} A ${TEMA_MAX} CARACTERES):
   - O campo "titulo" deve ter redação acadêmica clara, gramatical e natural em língua portuguesa, sem truncamentos telegráficos, sem elisões que desloquem o sentido institucional/conceitual e sem preenchimentos artificiais inseridos apenas para ajustar contagem de caracteres.

REGRAS ESTRITAS DE RESPOSTA (AUDITORIA CRÍTICA):
- NUNCA emita pareceres elogiosos genéricos ("total coerência", "excelente proposta") sem verificar contradições internas. Se houver qualquer divergência de público, método ou escopo, REPROVE (aprovado = false) e explique no campo "motivo" qual é o desalinhamento exato.
- Retorne um array JSON contendo EXATAMENTE UM parecer para cada candidato enviado, mantendo o mesmo "id" numérico exato de entrada (sem omitir, duplicar nem inventar IDs).
- Em "tituloAuditado", copie LITERALMENTE, caractere por caractere (sem resumir, alterar caixa, cortar nem parafrasear), o campo "titulo" do candidato correspondente àquele exato "id". Avalie cada item de forma isolada, sem contaminá-lo com outros itens do lote.
- Em "motivo", descreva com precisão a evidência técnica: se aprovar, aponte a compatibilidade com a revisão; se reprovar, descreva o desalinhamento textual específico.
- Preencha "id", depois "tituloAuditado", depois "motivo" e SÓ DEPOIS defina "aprovado" (true somente se todos os 5 critérios forem integralmente atendidos; false caso contrário).
`;

        const requestConfig: Record<string, unknown> = {
            temperature: 0.1,
            thinkingConfig: { thinkingLevel: 'MEDIUM' },
            responseMimeType: 'application/json',
            responseSchema: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        id: { type: Type.INTEGER },
                        tituloAuditado: { type: Type.STRING },
                        motivo: { type: Type.STRING },
                        aprovado: { type: Type.BOOLEAN }
                    },
                    required: ['id', 'tituloAuditado', 'motivo', 'aprovado']
                }
            }
        };

        const callStartedAt = new Date().toISOString();
        const callStartMs = Date.now();
        let res: Awaited<ReturnType<typeof this.ai.models.generateContent>>;
        try {
            res = await this.ai.models.generateContent({
                model: MODEL,
                contents: prompt,
                config: requestConfig
            });
        } catch (err: any) {
            const errMeta = err?.geminiMeta;
            const errTrace = this.recordCallTrace({
                step: traceStep,
                timestamp: callStartedAt,
                requestedModel: errMeta?.requestedModel || MODEL,
                effectiveModel: errMeta?.effectiveModel ?? null,
                fromServerCache: Boolean(errMeta?.fromServerCache),
                internalAttempts:
                    Array.isArray(errMeta?.internalAttempts) && errMeta.internalAttempts.length > 0
                        ? errMeta.internalAttempts
                        : [
                              {
                                  attempt: 1,
                                  model: MODEL,
                                  status: 'error',
                                  durationMs: Date.now() - callStartMs,
                                  errorMessage: String(err?.message || err || '')
                              }
                          ],
                request: {
                    model: MODEL,
                    contents: prompt,
                    config: requestConfig
                },
                rawResponseText: null,
                processedResult: null,
                error: String(err?.message || err || '')
            });
            this.lastSemanticAuditTrace = errTrace;
            throw err;
        }

        const rawResponseText = typeof res.rawText === 'string' ? res.rawText : String(res.text ?? '');
        const resolvedMeta = res.meta;
        const resolvedEffectiveModel =
            resolvedMeta?.effectiveModel ??
            (resolvedMeta ? null : 'mock');
        const resolvedAttempts: GeminiInternalAttemptRecord[] =
            Array.isArray(resolvedMeta?.internalAttempts) && resolvedMeta.internalAttempts.length > 0
                ? resolvedMeta.internalAttempts
                : [
                      {
                          attempt: 1,
                          model: resolvedEffectiveModel || MODEL,
                          status: resolvedMeta ? 'success' : 'mock',
                          durationMs: Date.now() - callStartMs
                      }
                  ];

        const finalizeAuditWithTrace = (
            processedItems: EditheThemeSemanticAuditItem[]
        ): EditheThemeSemanticAuditItem[] => {
            const trace = this.recordCallTrace({
                step: traceStep,
                timestamp: callStartedAt,
                requestedModel: resolvedMeta?.requestedModel || MODEL,
                effectiveModel: resolvedEffectiveModel,
                fromServerCache: Boolean(resolvedMeta?.fromServerCache),
                internalAttempts: resolvedAttempts,
                request: {
                    model: MODEL,
                    contents: prompt,
                    config: requestConfig
                },
                rawResponseText,
                processedResult: processedItems,
                error: null
            });
            this.lastSemanticAuditTrace = trace;
            return processedItems;
        };

        const parsedResponse = EditheAgent.parseStrictAuditArrayResponse(rawResponseText);
        if (!parsedResponse.ok) {
            const errReason =
                parsedResponse.errorReason ||
                'Validação local: resposta inválida na auditoria semântica.';
            return finalizeAuditWithTrace(
                candidates.map(cand => ({
                    id: cand.id,
                    titulo: cand.titulo,
                    tituloAuditado: '',
                    aprovado: false,
                    motivo: errReason,
                    origin: 'local_validation'
                }))
            );
        }

        const unknownOrInvalidIds: string[] = [];
        const entriesById = new Map<number, any[]>();

        for (const entry of parsedResponse.items) {
            if (
                !entry ||
                typeof entry !== 'object' ||
                typeof entry.id !== 'number' ||
                !Number.isInteger(entry.id) ||
                !expectedIdSet.has(entry.id)
            ) {
                unknownOrInvalidIds.push(String(entry?.id ?? 'indefinido'));
                continue;
            }
            const bucket = entriesById.get(entry.id);
            if (bucket) {
                bucket.push(entry);
            } else {
                entriesById.set(entry.id, [entry]);
            }
        }

        if (unknownOrInvalidIds.length > 0) {
            const badList = unknownOrInvalidIds.join(', ');
            return finalizeAuditWithTrace(
                candidates.map(cand => ({
                    id: cand.id,
                    titulo: cand.titulo,
                    tituloAuditado: '',
                    aprovado: false,
                    motivo: `Validação local: resposta da auditoria contém ID desconhecido ou inválido (${badList}), impedindo correspondência segura do lote.`,
                    origin: 'local_validation'
                }))
            );
        }

        const processedResults: EditheThemeSemanticAuditItem[] = candidates.map(cand => {
            const matches = entriesById.get(cand.id) || [];
            if (matches.length === 0) {
                return {
                    id: cand.id,
                    titulo: cand.titulo,
                    tituloAuditado: '',
                    aprovado: false,
                    motivo: `Validação local: parecer ausente para o candidato ID ${cand.id} na resposta da auditoria semântica.`,
                    origin: 'local_validation'
                };
            }
            if (matches.length > 1) {
                return {
                    id: cand.id,
                    titulo: cand.titulo,
                    tituloAuditado: '',
                    aprovado: false,
                    motivo: `Validação local: ID ${cand.id} duplicado (${matches.length} pareceres) na resposta da auditoria semântica; sobrescrita bloqueada.`,
                    origin: 'local_validation'
                };
            }

            const single = matches[0];
            const rawTituloAuditado =
                typeof single.tituloAuditado === 'string' ? single.tituloAuditado : '';
            if (!rawTituloAuditado) {
                return {
                    id: cand.id,
                    titulo: cand.titulo,
                    tituloAuditado: '',
                    aprovado: false,
                    motivo: `Validação local: campo obrigatório "tituloAuditado" ausente ou vazio para o candidato ID ${cand.id}.`,
                    origin: 'local_validation'
                };
            }
            if (rawTituloAuditado !== cand.titulo) {
                return {
                    id: cand.id,
                    titulo: cand.titulo,
                    tituloAuditado: rawTituloAuditado,
                    aprovado: false,
                    motivo: `Validação local: "tituloAuditado" retornado ("${rawTituloAuditado}") não corresponde literalmente ao candidato ID ${cand.id} ("${cand.titulo}").`,
                    origin: 'local_validation'
                };
            }

            if (typeof single.aprovado !== 'boolean') {
                return {
                    id: cand.id,
                    titulo: cand.titulo,
                    tituloAuditado: rawTituloAuditado,
                    aprovado: false,
                    motivo: `Validação local: campo "aprovado" não booleano para o candidato ID ${cand.id}.`,
                    origin: 'local_validation'
                };
            }

            const cleanMotivo = typeof single.motivo === 'string' ? single.motivo.trim() : '';
            if (!cleanMotivo) {
                return {
                    id: cand.id,
                    titulo: cand.titulo,
                    tituloAuditado: rawTituloAuditado,
                    aprovado: false,
                    motivo: `Validação local: parecer sem justificativa ("motivo" vazio) para o candidato ID ${cand.id}.`,
                    origin: 'local_validation'
                };
            }

            if (single.aprovado === false) {
                const candidateCorpus = [
                    cand.titulo,
                    cand.descricaoVariacao || '',
                    cand.problema || '',
                    cand.objetivoGeral || '',
                    ...(Array.isArray(cand.objetivosEspecificos) ? cand.objetivosEspecificos : [])
                ]
                    .filter(Boolean)
                    .join(' | ');
                const snippetVerification = EditheAgent.verifyRejectionAllegedSnippets(
                    candidateCorpus,
                    cleanMotivo
                );
                if (!snippetVerification.valid) {
                    return {
                        id: cand.id,
                        titulo: cand.titulo,
                        tituloAuditado: rawTituloAuditado,
                        aprovado: false,
                        motivo: `${snippetVerification.reason} Parecer original descartado: ${cleanMotivo}`,
                        origin: 'local_validation'
                    };
                }
            }

            return {
                id: cand.id,
                titulo: cand.titulo,
                tituloAuditado: rawTituloAuditado,
                aprovado: single.aprovado,
                motivo: cleanMotivo,
                origin: 'model'
            };
        });

        return finalizeAuditWithTrace(processedResults);
    }

    private async requestResearchOptionsBatch(params: {
        step: 'generate_initial' | 'repair_rejected';
        effectiveCourse: string;
        base: EditheConsolidatedBase;
        records: EditheRecordItem[];
        requestedCount: number;
        alreadyApprovedOptions?: Array<{ titulo: string; descricaoVariacao: string; problema: string }>;
        rejectedFeedback?: Array<{ titulo: string; reason: string }>;
        bibliographicDossier?: Array<Record<string, unknown>>;
        onTrace?: (trace: EditheAiCallTraceRecord) => void;
    }): Promise<{
        items: Array<{
            titulo: string;
            descricaoVariacao: string;
            problema: string;
            objetivoGeral: string;
            objetivosEspecificos: string[];
        }>;
        trace: EditheAiCallTraceRecord;
    }> {
        const {
            step,
            effectiveCourse,
            base,
            records,
            requestedCount,
            alreadyApprovedOptions = [],
            rejectedFeedback = [],
            bibliographicDossier,
            onTrace
        } = params;

        const isRepair = alreadyApprovedOptions.length > 0 || rejectedFeedback.length > 0;
        const repairContextBlock = isRepair
            ? `
CONTEXTO DE REPARO DIRECIONADO (ELABORE APENAS OS ${requestedCount} SUBSTITUTOS FALTANTES):
- Opções já aprovadas no lote atual (PROIBIDO repetir títulos, inverter superficialmente suas palavras ou duplicar o mesmo enfoque):
${JSON.stringify(alreadyApprovedOptions, null, 2)}

- Tentativas anteriores reprovadas e respectivos motivos que você DEVE corrigir:
${JSON.stringify(rejectedFeedback, null, 2)}
`
            : '';
        const dossierContextBlock =
            Array.isArray(bibliographicDossier) && bibliographicDossier.length > 0
                ? `
DOSSIÊ DE REFERÊNCIAS REAIS VERIFICADAS NO ACERVO (USE COMO LASTRO TEMÁTICO REAL; FONTES MARCADAS COMO COMPARATIVAS NUNCA PODEM SER BASE VIGENTE):
${JSON.stringify(bibliographicDossier, null, 2)}
`
                : '';

        const prompt = `
Atue como Orientador Metodológico Acadêmico do Editor Alfa.
A orientadora EDITHE consolidou e o aluno CONFIRMOU o seguinte conjunto inicial de pesquisa (**Tema-E**):

- Curso / Contexto Acadêmico: "${effectiveCourse}"
- Tipo e Nível do Trabalho: "${base.nivelETipo || 'Trabalho Acadêmico'}"
- Tema-E (Base Original): "${base.temaDelimitado}"
- Problema de Pesquisa (Tema-E): "${base.problemaPesquisa}"
- Objetivo Geral (Tema-E): "${base.objetivoGeral}"
- Objetivos Específicos (Tema-E): ${JSON.stringify(base.objetivosEspecificos || [])}
- Condições e Restrições Confirmadas pelo Aluno: "${base.condicoesRestricoes || 'Não especificadas'}"
- Registros Confirmados da Jornada: ${JSON.stringify(records)}
${dossierContextBlock}${repairContextBlock}
TAREFA ESTRITA:
Desenvolva EXATAMENTE ${requestedCount} opções de pesquisa distintas e úteis ao aluno a partir do Tema-E acima.

REGRAS METODOLÓGICAS OBRIGATÓRIAS:
1. DERIVAÇÃO A PARTIR DO TEMA-E COM VARIAÇÕES ÚTEIS DE ENFOQUE:
   - As ${requestedCount} opções devem partir do Tema-E e oferecer alternativas reais e úteis de enfoque ao aluno, com objeto e recorte compreensíveis e coerentes com a área acadêmica confirmada ("${effectiveCourse}").
   - NÃO é exigido que todo título contenha literalmente o nome da área/curso ("${effectiveCourse}"), nem que todas as opções repitam literalmente os mesmos termos ou delimitadores do Tema-E; cada opção será avaliada pela compatibilidade com o contexto acadêmico confirmado, respeito às restrições do aluno e coerência interna como proposta de pesquisa.
2. COERÊNCIA ENTRE TÍTULO, PROBLEMA E OBJETIVOS EM CADA OPÇÃO:
   - Ajuste "problema", "objetivoGeral" e "objetivosEspecificos" sempre que a variação de enfoque da opção exigir, garantindo alinhamento rigoroso entre o título e os elementos metodológicos daquela opção.
   - NÃO produza opções idênticas ou redundantes em relação à matriz original do Tema-E (a primeira opção NÃO deve ser simples cópia dos mesmos objetivos da matriz; apresente uma sistematização analítica clara ou lente teórica própria).
   - Em cada opção, forneça entre 3 e 4 "objetivosEspecificos" ordenados logicamente (verbos no infinitivo) que operacionalizem o "objetivoGeral" e respondam ao "problema" daquela opção.
3. RESPEITO À NATUREZA BIBLIOGRÁFICA E ÀS RESTRIÇÕES DO ALUNO:
   - Respeite integralmente o Tipo/Nível do Trabalho e as Condições e Restrições confirmadas pelo aluno.
   - Em pesquisas bibliográficas/documentais, prefira verbos condizentes com a análise da literatura (ex.: "analisar a produção sobre", "sistematizar", "mapear", "discutir", "examinar", "identificar na literatura"). Evite promessas de intervenção ou mensuração empírica direta de campo (ex.: "avaliar impactos em sala de aula", "propor ferramentas in loco", "aplicar questionários") sem que haja coleta de campo.
4. VEDAÇÃO DE FALSAS ALTERNATIVAS POR TROCA DE ORDEM DE PALAVRAS:
   - NÃO apresente simples trocas superficiais na ordem das mesmas palavras no título como se fossem pesquisas diferentes. Cada uma das ${requestedCount} opções deve apresentar construção e enfoque próprios e distinguíveis.

REGRAS FORMAIS OBRIGATÓRIAS PARA O CAMPO "titulo" DE CADA OPÇÃO:
1. Formato obrigatório com dois-pontos: "TÍTULO PRINCIPAL: subtítulo delimitado".
2. Tudo ANTES dos dois-pontos (:) DEVE estar em LETRAS MAIÚSCULAS.
3. Após os dois-pontos (:), use letras minúsculas para palavras comuns, PRESERVANDO maiúsculas em siglas (ex.: BNCC, SUS, LGPD) e nomes próprios (ex.: Brasil).
4. Comprimento total estrito (contando letras, espaços e pontuação) entre ${TEMA_MIN} e ${TEMA_MAX} caracteres — sem cortes telegráficos nem preenchimentos genéricos artificiais.
5. Em "descricaoVariacao", explique de forma clara e objetiva (1 a 2 frases) qual enfoque esta opção adota a partir do Tema-E e como problema/objetivos se articulam a ele.
`;

        const requestConfig: Record<string, unknown> = {
            temperature: 0.4,
            thinkingConfig: { thinkingLevel: 'MEDIUM' },
            responseMimeType: 'application/json',
            responseSchema: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        titulo: {
                            type: Type.STRING,
                            description:
                                'TÍTULO EM MAIÚSCULO: subtítulo com siglas/nomes próprios preservados (estritamente de 34 a 84 caracteres)'
                        },
                        descricaoVariacao: {
                            type: Type.STRING,
                            description:
                                'Descrição clara (1 a 2 frases) do enfoque adotado nesta opção a partir do Tema-E'
                        },
                        problema: {
                            type: Type.STRING,
                            description:
                                'Pergunta/problema de pesquisa coerente com o enfoque desta opção'
                        },
                        objetivoGeral: {
                            type: Type.STRING,
                            description:
                                'Objetivo geral iniciado com verbo no infinitivo, coerente com o título e o problema desta opção'
                        },
                        objetivosEspecificos: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                            description:
                                'Lista ordenada de objetivos específicos (verbos no infinitivo) coerentes com o objetivo geral e o problema desta opção'
                        }
                    },
                    required: [
                        'titulo',
                        'descricaoVariacao',
                        'problema',
                        'objetivoGeral',
                        'objetivosEspecificos'
                    ]
                }
            }
        };

        const callStartedAt = new Date().toISOString();
        const callStartMs = Date.now();
        let res: Awaited<ReturnType<typeof this.ai.models.generateContent>>;
        try {
            res = await this.ai.models.generateContent({
                model: MODEL,
                contents: prompt,
                config: requestConfig
            });
        } catch (err: any) {
            const errMeta = err?.geminiMeta;
            const errTrace = this.recordCallTrace({
                step,
                timestamp: callStartedAt,
                requestedModel: errMeta?.requestedModel || MODEL,
                effectiveModel: errMeta?.effectiveModel ?? null,
                fromServerCache: Boolean(errMeta?.fromServerCache),
                internalAttempts:
                    Array.isArray(errMeta?.internalAttempts) && errMeta.internalAttempts.length > 0
                        ? errMeta.internalAttempts
                        : [
                              {
                                  attempt: 1,
                                  model: MODEL,
                                  status: 'error',
                                  durationMs: Date.now() - callStartMs,
                                  errorMessage: String(err?.message || err || '')
                              }
                          ],
                request: {
                    model: MODEL,
                    contents: prompt,
                    config: requestConfig
                },
                rawResponseText: null,
                processedResult: null,
                error: String(err?.message || err || '')
            });
            if (onTrace) onTrace(errTrace);
            throw err;
        }

        const rawResponseText = typeof res.rawText === 'string' ? res.rawText : String(res.text ?? '');
        const rawItems = EditheAgent.parseJsonArrayResponse(rawResponseText);
        const mappedItems = rawItems.map((item: any) => ({
            titulo: String(item?.titulo ?? ''),
            descricaoVariacao: String(item?.descricaoVariacao ?? item?.enfoqueVariacao ?? '').trim(),
            problema: String(item?.problema ?? ''),
            objetivoGeral: String(item?.objetivoGeral ?? ''),
            objetivosEspecificos: AcademicEngine.normalizeObjetivosEspecificos(item?.objetivosEspecificos)
        }));

        const resolvedMeta = res.meta;
        const resolvedEffectiveModel =
            resolvedMeta?.effectiveModel ??
            (resolvedMeta ? null : 'mock');
        const resolvedAttempts: GeminiInternalAttemptRecord[] =
            Array.isArray(resolvedMeta?.internalAttempts) && resolvedMeta.internalAttempts.length > 0
                ? resolvedMeta.internalAttempts
                : [
                      {
                          attempt: 1,
                          model: resolvedEffectiveModel || MODEL,
                          status: resolvedMeta ? 'success' : 'mock',
                          durationMs: Date.now() - callStartMs
                      }
                  ];

        const trace = this.recordCallTrace({
            step,
            timestamp: callStartedAt,
            requestedModel: resolvedMeta?.requestedModel || MODEL,
            effectiveModel: resolvedEffectiveModel,
            fromServerCache: Boolean(resolvedMeta?.fromServerCache),
            internalAttempts: resolvedAttempts,
            request: {
                model: MODEL,
                contents: prompt,
                config: requestConfig
            },
            rawResponseText,
            processedResult: mappedItems,
            error: null
        });
        if (onTrace) onTrace(trace);

        return { items: mappedItems, trace };
    }

    /**
     * Desenvolve e audita 10 opções completas de pesquisa a partir do Tema-E confirmado na EDITHE
     * (ATUALIZAÇÃO FUNCIONAL — DIV-002: CRIAÇÃO DAS DEZ OPÇÕES DE PESQUISA):
     * - Preserva integralmente `base` (Tema-E) sem alterá-lo nem substituí-lo;
     * - Vincula cada opção gerada à versão da base (`originBaseFingerprint`, `originThemesFingerprint`);
     * - Executa geração inicial + validação local estrutural/formal + auditoria semântica em lote,
     *   com no máximo 1 ciclo de reparo direcionado (teto máximo de 4 chamadas de IA).
     */
    public async generateTenThemesFromBase(
        course: string,
        base: EditheConsolidatedBase,
        records: EditheRecordItem[],
        ragOptions?: { bibliographicDossier?: Array<Record<string, unknown>> }
    ): Promise<EditheResearchOption[]> {
        EditheAgent.assertConfirmedBaseCompleteForThemes(base);

        if (!isCourseLengthValid(course)) {
            throw new Error(COURSE_MIN_LENGTH_MESSAGE);
        }

        const effectiveCourse = course.trim();
        const baseSnapshot = EditheAgent.cloneConsolidatedBase(base);
        const recordsSnapshot = EditheAgent.cloneRecordsSnapshot(records);
        const baseFingerprint = computeBaseFingerprint(baseSnapshot);
        const themesGenerationFingerprint = EditheAgent.computeThemesGenerationFingerprint(
            effectiveCourse,
            baseSnapshot,
            recordsSnapshot
        );

        SystemConfig.log(
            'EditheAgent',
            'INFO',
            `Desenvolvendo e auditando 10 opções de pesquisa derivadas do Tema-E para ${effectiveCourse}...`
        );

        // Higieniza entradas de versões anteriores antes da consulta ao cache
        for (const [key, existingEntry] of this.themes10Cache.entries()) {
            if (
                !existingEntry ||
                (existingEntry as any).cacheSchemaVersion !== EDITHE_THEMES_CACHE_VERSION
            ) {
                this.themes10Cache.delete(key);
            }
        }

        const themesCacheKey = themesGenerationFingerprint;
        const cachedEntry = this.themes10Cache.get(themesCacheKey);
        if (cachedEntry !== undefined) {
            if (
                EditheAgent.isValidThemesCacheEntry(
                    cachedEntry,
                    effectiveCourse,
                    baseSnapshot,
                    recordsSnapshot
                )
            ) {
                this.lastTenThemesTelemetry = {
                    cacheSchemaVersion: EDITHE_THEMES_CACHE_VERSION,
                    fromCache: true,
                    effectiveCourse,
                    baseFingerprint: cachedEntry.baseFingerprint,
                    themesGenerationFingerprint: cachedEntry.themesGenerationFingerprint,
                    baseSnapshot: EditheAgent.cloneConsolidatedBase(cachedEntry.baseSnapshot),
                    recordsSnapshot: EditheAgent.cloneRecordsSnapshot(cachedEntry.recordsSnapshot),
                    supersededRulesHistory: DIV002_SUPERSEDED_RULES_HISTORY,
                    totalAiCalls: 0,
                    calls: [],
                    callTraces: EditheAgent.sanitizeWithoutCredentials(cachedEntry.callTraces),
                    initialFormalAccepted: cachedEntry.initialFormalAccepted,
                    initialSemanticAccepted: cachedEntry.initialSemanticAccepted,
                    repairedFormalAccepted: cachedEntry.repairedFormalAccepted,
                    repairedSemanticAccepted: cachedEntry.repairedSemanticAccepted,
                    approvedDetails: cachedEntry.approvedDetails.map(d => ({
                        ...d,
                        objetivosEspecificos: [...d.objetivosEspecificos]
                    })),
                    rejectedDetails: cachedEntry.rejectedDetails.map(d => ({
                        ...d,
                        ...(d.objetivosEspecificos
                            ? { objetivosEspecificos: [...d.objetivosEspecificos] }
                            : {})
                    }))
                };
                return cachedEntry.options.map(opt => ({
                    ...opt,
                    objetivosEspecificos: [...opt.objetivosEspecificos]
                }));
            }
            this.themes10Cache.delete(themesCacheKey);
        }

        const telemetry: EditheTenThemesTelemetry = {
            cacheSchemaVersion: EDITHE_THEMES_CACHE_VERSION,
            fromCache: false,
            effectiveCourse,
            baseFingerprint,
            themesGenerationFingerprint,
            baseSnapshot,
            recordsSnapshot,
            supersededRulesHistory: DIV002_SUPERSEDED_RULES_HISTORY,
            totalAiCalls: 0,
            calls: [],
            callTraces: [],
            initialFormalAccepted: 0,
            initialSemanticAccepted: 0,
            repairedFormalAccepted: 0,
            repairedSemanticAccepted: 0,
            approvedDetails: [],
            rejectedDetails: []
        };
        this.lastTenThemesTelemetry = telemetry;

        // ETAPA 1: Geração inicial em lote das 10 opções de pesquisa (Chamada IA #1)
        const initialBatchResp = await this.requestResearchOptionsBatch({
            step: 'generate_initial',
            effectiveCourse,
            base: baseSnapshot,
            records: recordsSnapshot,
            requestedCount: 10,
            bibliographicDossier: ragOptions?.bibliographicDossier,
            onTrace: tr => {
                telemetry.callTraces.push(tr);
            }
        });
        const initialRawBatch = initialBatchResp.items;
        telemetry.totalAiCalls += 1;
        telemetry.calls.push({
            step: 'generate_initial',
            model: initialBatchResp.trace.requestedModel,
            effectiveModel: initialBatchResp.trace.effectiveModel,
            requestedCount: 10,
            returnedCount: initialRawBatch.length
        });

        if (initialRawBatch.length === 0) {
            throw new Error(
                'A API não retornou opções de pesquisa válidas. Clique em "Tentar novamente".'
            );
        }

        interface ValidatedCandidateSlot {
            id: number;
            titulo: string;
            descricaoVariacao: string;
            problema: string;
            objetivoGeral: string;
            objetivosEspecificos: string[];
            preservaElementosOriginais: boolean;
        }

        // ETAPA 2: Validação local determinística (formato 34–84 + ":", completude e anti-inversão superficial — 0 chamadas IA)
        const seenInitialCanon = new Set<string>();
        const seenInitialWordBags = new Set<string>();
        const seenInitialCompositeSigs = new Set<string>();
        const initialFormallyValid: ValidatedCandidateSlot[] = [];
        const rejectedForRepair: Array<{ titulo: string; reason: string }> = [];

        const slotsToInspect = 10;
        for (let i = 0; i < slotsToInspect; i++) {
            const rawItem = initialRawBatch[i];
            if (!rawItem) {
                const reason = `Validação local: opção #${i + 1} ausente na resposta inicial.`;
                rejectedForRepair.push({ titulo: '(ausente)', reason });
                telemetry.rejectedDetails.push({
                    candidateId: i,
                    phase: 'initial_formal',
                    titulo: '(ausente)',
                    reason,
                    origin: 'local_validation'
                });
                continue;
            }

            const localValidation = EditheAgent.validateResearchOptionCandidate({
                rawOption: rawItem,
                originBase: baseSnapshot,
                records: recordsSnapshot,
                alreadyAcceptedTitles: seenInitialCanon,
                alreadyAcceptedTitleWordBags: seenInitialWordBags,
                alreadyAcceptedCompositeSignatures: seenInitialCompositeSigs
            });

            if (!localValidation.valid) {
                const reason = `Validação local: ${localValidation.reason || 'opção reprovado na validação estrutural/formal.'}`;
                const displayTitle = localValidation.sanitizedTitle || rawItem.titulo;
                rejectedForRepair.push({ titulo: displayTitle, reason });
                telemetry.rejectedDetails.push({
                    candidateId: i,
                    phase: 'initial_formal',
                    titulo: displayTitle,
                    descricaoVariacao: rawItem.descricaoVariacao,
                    problema: rawItem.problema,
                    objetivoGeral: rawItem.objetivoGeral,
                    objetivosEspecificos: [...rawItem.objetivosEspecificos],
                    reason,
                    origin: 'local_validation'
                });
                continue;
            }

            const sanitized = localValidation.sanitizedTitle;
            seenInitialCanon.add(EditheAgent.canonicalTitleKey(sanitized));
            seenInitialWordBags.add(EditheAgent.computeTitleWordBagKey(sanitized));
            seenInitialCompositeSigs.add(
                EditheAgent.computeOptionWordOrderSignature(
                    sanitized,
                    rawItem.problema,
                    rawItem.objetivoGeral
                )
            );

            initialFormallyValid.push({
                id: i,
                titulo: sanitized,
                descricaoVariacao: rawItem.descricaoVariacao,
                problema: rawItem.problema,
                objetivoGeral: rawItem.objetivoGeral,
                objetivosEspecificos: [...rawItem.objetivosEspecificos],
                preservaElementosOriginais: localValidation.preservaElementosOriginais
            });
        }

        telemetry.initialFormalAccepted = initialFormallyValid.length;

        // ETAPA 3: Auditoria semântica e metodológica em lote sobre as opções formalmente válidas (Chamada IA #2)
        const approvedItems: ValidatedCandidateSlot[] = [];
        const approvedCanonicalKeys = new Set<string>();
        const approvedTitleWordBags = new Set<string>();
        const approvedCompositeSigs = new Set<string>();

        if (initialFormallyValid.length > 0) {
            let semanticResults: EditheThemeSemanticAuditItem[];
            try {
                semanticResults = await this.auditThemesSemantics(
                    effectiveCourse,
                    baseSnapshot,
                    initialFormallyValid.map(item => ({
                        id: item.id,
                        titulo: item.titulo,
                        descricaoVariacao: item.descricaoVariacao,
                        problema: item.problema,
                        objetivoGeral: item.objetivoGeral,
                        objetivosEspecificos: [...item.objetivosEspecificos]
                    })),
                    'semantic_audit_initial'
                );
            } catch (err) {
                if (this.lastSemanticAuditTrace) {
                    telemetry.callTraces.push(this.lastSemanticAuditTrace);
                }
                throw err;
            }
            if (this.lastSemanticAuditTrace) {
                telemetry.callTraces.push(this.lastSemanticAuditTrace);
            }
            telemetry.totalAiCalls += 1;
            telemetry.calls.push({
                step: 'semantic_audit_initial',
                model: this.lastSemanticAuditTrace?.requestedModel || MODEL,
                effectiveModel: this.lastSemanticAuditTrace?.effectiveModel ?? null,
                requestedCount: initialFormallyValid.length,
                returnedCount: semanticResults.length
            });

            const verdictById = new Map<number, EditheThemeSemanticAuditItem>();
            for (const v of semanticResults) {
                if (!verdictById.has(v.id)) {
                    verdictById.set(v.id, v);
                }
            }

            for (const cand of initialFormallyValid) {
                const verdict = verdictById.get(cand.id);
                if (
                    verdict &&
                    verdict.aprovado === true &&
                    verdict.origin === 'model' &&
                    verdict.tituloAuditado === cand.titulo &&
                    verdict.motivo.trim().length > 0
                ) {
                    approvedItems.push(cand);
                    approvedCanonicalKeys.add(EditheAgent.canonicalTitleKey(cand.titulo));
                    approvedTitleWordBags.add(EditheAgent.computeTitleWordBagKey(cand.titulo));
                    approvedCompositeSigs.add(
                        EditheAgent.computeOptionWordOrderSignature(
                            cand.titulo,
                            cand.problema,
                            cand.objetivoGeral
                        )
                    );
                    const slotOneBased = telemetry.approvedDetails.length + 1;
                    telemetry.approvedDetails.push({
                        slotFinal: slotOneBased,
                        optionId: EditheAgent.formatStableOptionId(slotOneBased),
                        candidateId: cand.id,
                        phase: 'initial_semantic',
                        titulo: cand.titulo,
                        tituloAuditado: verdict.tituloAuditado,
                        descricaoVariacao: cand.descricaoVariacao,
                        problema: cand.problema,
                        objetivoGeral: cand.objetivoGeral,
                        objetivosEspecificos: [...cand.objetivosEspecificos],
                        preservaElementosOriginais: cand.preservaElementosOriginais,
                        motivo: verdict.motivo,
                        origin: 'model'
                    });
                } else {
                    const origin: EditheDecisionOrigin = verdict ? verdict.origin : 'local_validation';
                    const reason =
                        verdict?.motivo ||
                        'Validação local: item sem parecer válido na avaliação semântica inicial.';
                    rejectedForRepair.push({ titulo: cand.titulo, reason });
                    telemetry.rejectedDetails.push({
                        candidateId: cand.id,
                        phase: 'initial_semantic',
                        titulo: cand.titulo,
                        tituloAuditado: verdict?.tituloAuditado,
                        descricaoVariacao: cand.descricaoVariacao,
                        problema: cand.problema,
                        objetivoGeral: cand.objetivoGeral,
                        objetivosEspecificos: [...cand.objetivosEspecificos],
                        reason,
                        origin
                    });
                }
            }
        }

        telemetry.initialSemanticAccepted = approvedItems.length;

        // ETAPA 4: Reparo limitado (máximo de 1 ciclo somente para os 10 - K slots rejeitados)
        if (approvedItems.length < 10) {
            const missingCount = 10 - approvedItems.length;
            const repairBatchResp = await this.requestResearchOptionsBatch({
                step: 'repair_rejected',
                effectiveCourse,
                base: baseSnapshot,
                records: recordsSnapshot,
                requestedCount: missingCount,
                alreadyApprovedOptions: approvedItems.map(item => ({
                    titulo: item.titulo,
                    descricaoVariacao: item.descricaoVariacao,
                    problema: item.problema
                })),
                rejectedFeedback: rejectedForRepair,
                bibliographicDossier: ragOptions?.bibliographicDossier,
                onTrace: tr => {
                    telemetry.callTraces.push(tr);
                }
            });
            const repairRawBatch = repairBatchResp.items;
            telemetry.totalAiCalls += 1;
            telemetry.calls.push({
                step: 'repair_rejected',
                model: repairBatchResp.trace.requestedModel,
                effectiveModel: repairBatchResp.trace.effectiveModel,
                requestedCount: missingCount,
                returnedCount: repairRawBatch.length
            });

            // Reaplicação da validação local nos substitutos (0 chamadas IA)
            const validRepairCandidates: ValidatedCandidateSlot[] = [];

            for (let rIdx = 0; rIdx < repairRawBatch.length; rIdx++) {
                if (validRepairCandidates.length >= missingCount) break;
                const repCandidateId = 100 + rIdx;
                const rawRep = repairRawBatch[rIdx];

                const localRep = EditheAgent.validateResearchOptionCandidate({
                    rawOption: rawRep,
                    originBase: baseSnapshot,
                    records: recordsSnapshot,
                    alreadyAcceptedTitles: approvedCanonicalKeys,
                    alreadyAcceptedTitleWordBags: approvedTitleWordBags,
                    alreadyAcceptedCompositeSignatures: approvedCompositeSigs
                });

                if (!localRep.valid) {
                    telemetry.rejectedDetails.push({
                        candidateId: repCandidateId,
                        phase: 'repair_formal',
                        titulo: localRep.sanitizedTitle || rawRep.titulo,
                        descricaoVariacao: rawRep.descricaoVariacao,
                        problema: rawRep.problema,
                        objetivoGeral: rawRep.objetivoGeral,
                        objetivosEspecificos: [...rawRep.objetivosEspecificos],
                        reason: `Validação local: ${localRep.reason || 'substituto reprovado na validação estrutural/formal.'}`,
                        origin: 'local_validation'
                    });
                    continue;
                }

                const sanitizedRep = localRep.sanitizedTitle;
                approvedCanonicalKeys.add(EditheAgent.canonicalTitleKey(sanitizedRep));
                approvedTitleWordBags.add(EditheAgent.computeTitleWordBagKey(sanitizedRep));
                approvedCompositeSigs.add(
                    EditheAgent.computeOptionWordOrderSignature(
                        sanitizedRep,
                        rawRep.problema,
                        rawRep.objetivoGeral
                    )
                );

                validRepairCandidates.push({
                    id: repCandidateId,
                    titulo: sanitizedRep,
                    descricaoVariacao: rawRep.descricaoVariacao,
                    problema: rawRep.problema,
                    objetivoGeral: rawRep.objetivoGeral,
                    objetivosEspecificos: [...rawRep.objetivosEspecificos],
                    preservaElementosOriginais: localRep.preservaElementosOriginais
                });
            }

            telemetry.repairedFormalAccepted = validRepairCandidates.length;

            // Se K + substitutos formalmente válidos ainda for < 10, interrompe sem gastar a 4ª chamada
            if (approvedItems.length + validRepairCandidates.length < 10) {
                throw new Error(
                    `Não foi possível obter 10 opções de pesquisa estrutural e formalmente válidas após o reparo (${approvedItems.length + validRepairCandidates.length}/10 válidas). Clique em "Tentar novamente".`
                );
            }

            // Reavaliação semântica obrigatória dos substitutos (Chamada IA #4)
            let repairSemanticResults: EditheThemeSemanticAuditItem[];
            try {
                repairSemanticResults = await this.auditThemesSemantics(
                    effectiveCourse,
                    baseSnapshot,
                    validRepairCandidates.map(item => ({
                        id: item.id,
                        titulo: item.titulo,
                        descricaoVariacao: item.descricaoVariacao,
                        problema: item.problema,
                        objetivoGeral: item.objetivoGeral,
                        objetivosEspecificos: [...item.objetivosEspecificos]
                    })),
                    'semantic_audit_repair'
                );
            } catch (err) {
                if (this.lastSemanticAuditTrace) {
                    telemetry.callTraces.push(this.lastSemanticAuditTrace);
                }
                throw err;
            }
            if (this.lastSemanticAuditTrace) {
                telemetry.callTraces.push(this.lastSemanticAuditTrace);
            }
            telemetry.totalAiCalls += 1;
            telemetry.calls.push({
                step: 'semantic_audit_repair',
                model: this.lastSemanticAuditTrace?.requestedModel || MODEL,
                effectiveModel: this.lastSemanticAuditTrace?.effectiveModel ?? null,
                requestedCount: validRepairCandidates.length,
                returnedCount: repairSemanticResults.length
            });

            const repVerdictById = new Map<number, EditheThemeSemanticAuditItem>();
            for (const v of repairSemanticResults) {
                if (!repVerdictById.has(v.id)) {
                    repVerdictById.set(v.id, v);
                }
            }

            let repairedSemOk = 0;
            for (const repCand of validRepairCandidates) {
                const verdict = repVerdictById.get(repCand.id);
                if (
                    verdict &&
                    verdict.aprovado === true &&
                    verdict.origin === 'model' &&
                    verdict.tituloAuditado === repCand.titulo &&
                    verdict.motivo.trim().length > 0
                ) {
                    approvedItems.push(repCand);
                    repairedSemOk++;
                    const slotOneBased = telemetry.approvedDetails.length + 1;
                    telemetry.approvedDetails.push({
                        slotFinal: slotOneBased,
                        optionId: EditheAgent.formatStableOptionId(slotOneBased),
                        candidateId: repCand.id,
                        phase: 'repair_semantic',
                        titulo: repCand.titulo,
                        tituloAuditado: verdict.tituloAuditado,
                        descricaoVariacao: repCand.descricaoVariacao,
                        problema: repCand.problema,
                        objetivoGeral: repCand.objetivoGeral,
                        objetivosEspecificos: [...repCand.objetivosEspecificos],
                        preservaElementosOriginais: repCand.preservaElementosOriginais,
                        motivo: verdict.motivo,
                        origin: 'model'
                    });
                } else {
                    const origin: EditheDecisionOrigin = verdict ? verdict.origin : 'local_validation';
                    telemetry.rejectedDetails.push({
                        candidateId: repCand.id,
                        phase: 'repair_semantic',
                        titulo: repCand.titulo,
                        tituloAuditado: verdict?.tituloAuditado,
                        descricaoVariacao: repCand.descricaoVariacao,
                        problema: repCand.problema,
                        objetivoGeral: repCand.objetivoGeral,
                        objetivosEspecificos: [...repCand.objetivosEspecificos],
                        reason:
                            verdict?.motivo ||
                            'Validação local: substituto sem parecer válido na avaliação semântica.',
                        origin
                    });
                }
            }
            telemetry.repairedSemanticAccepted = repairedSemOk;
        }

        // Condição estrita de entrega: exatamente 10 opções completas aprovadas, sem fabricação nem truncamento
        if (approvedItems.length !== 10 || telemetry.approvedDetails.length !== 10) {
            throw new Error(
                `Não foi possível validar todas as 10 opções de pesquisa derivadas do Tema-E (${approvedItems.length}/10 aprovadas). Clique em "Tentar novamente".`
            );
        }

        const finalOptions: EditheResearchOption[] = approvedItems.map((item, idx) => {
            const stableId = EditheAgent.formatStableOptionId(idx + 1);
            telemetry.approvedDetails[idx].slotFinal = idx + 1;
            telemetry.approvedDetails[idx].optionId = stableId;
            return {
                id: stableId,
                titulo: item.titulo,
                descricaoVariacao: item.descricaoVariacao,
                enfoqueVariacao: item.descricaoVariacao,
                problema: item.problema,
                objetivoGeral: item.objetivoGeral,
                objetivosEspecificos: [...item.objetivosEspecificos],
                originBaseFingerprint: baseFingerprint,
                originThemesFingerprint: themesGenerationFingerprint,
                preservaElementosOriginais: item.preservaElementosOriginais
            };
        });

        this.themes10Cache.set(themesCacheKey, {
            cacheSchemaVersion: EDITHE_THEMES_CACHE_VERSION,
            effectiveCourse,
            baseFingerprint,
            themesGenerationFingerprint,
            baseSnapshot: EditheAgent.cloneConsolidatedBase(baseSnapshot),
            recordsSnapshot: EditheAgent.cloneRecordsSnapshot(recordsSnapshot),
            options: finalOptions.map(opt => ({
                ...opt,
                objetivosEspecificos: [...opt.objetivosEspecificos]
            })),
            callTraces: EditheAgent.sanitizeWithoutCredentials(telemetry.callTraces),
            initialFormalAccepted: telemetry.initialFormalAccepted,
            initialSemanticAccepted: telemetry.initialSemanticAccepted,
            repairedFormalAccepted: telemetry.repairedFormalAccepted,
            repairedSemanticAccepted: telemetry.repairedSemanticAccepted,
            approvedDetails: telemetry.approvedDetails.map(d => ({
                ...d,
                objetivosEspecificos: [...d.objetivosEspecificos]
            })),
            rejectedDetails: telemetry.rejectedDetails.map(d => ({
                ...d,
                ...(d.objetivosEspecificos
                    ? { objetivosEspecificos: [...d.objetivosEspecificos] }
                    : {})
            }))
        });
        SystemConfig.log(
            'EditheAgent',
            'SUCCESS',
            `10 opções de pesquisa derivadas do Tema-E geradas e auditadas (${telemetry.totalAiCalls} chamadas IA).`
        );
        return finalOptions;
    }
}
