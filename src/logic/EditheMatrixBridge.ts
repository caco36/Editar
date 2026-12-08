import { AcademicEngine, TEMA_MIN, TEMA_MAX } from "./AcademicEngine.js";
import type {
    EditheConfirmedOptionSnapshot,
    EditheConsolidatedBase,
    EditheRecordItem,
    EditheResearchOption,
    EditheSessionState
} from "../services/EditheAgent.js";
import { SystemConfig } from "../config/SystemConfig.js";

export type MatrizOrigem = 'EDITHE_CONFIRMADA' | 'CAMINHO_DIRETO' | null;

export interface MatrizMetodologica {
    tema: string;
    problema: string;
    objetivo_geral: string;
    objetivos_especificos: string[];
}

export interface MatrizRastreabilidadeEdithe {
    origem: 'OPCAO_PESQUISA_CONFIRMADA' | 'TEMA_E_CONFIRMADO';
    originTemaETitle: string;
    originTemaEBaseFingerprint: string;
    confirmedOptionId: string | null;
    confirmedOptionFingerprint: string | null;
    confirmedBaseFingerprint: string;
    preservaElementosOriginais: boolean;
}

export const RECHOICE_AVAILABLE_MESSAGE =
    'Você tem 1 oportunidade de reescolha, disponível somente antes da confirmação definitiva.';
export const RECHOICE_TRIGGERED_MESSAGE =
    'Você está utilizando sua única oportunidade de reescolha para ajustar a proposta e gerar novas opções de temas.';
export const RECHOICE_USED_MESSAGE =
    'Oportunidade de reescolha utilizada. Revise integralmente a base antes de confirmar.';
export const DEFINITIVE_ACCEPTANCE_LOCKED_MESSAGE =
    'Base confirmada definitivamente. Não é possível retornar ou alterá-la pela EDITHE.';

export const DEFINITIVE_WARNING_HEADING = 'ATENÇÃO — CONFIRMAÇÃO DEFINITIVA';
export const DEFINITIVE_DECLARATION_CHECKBOX_LABEL =
    'Li integralmente e compreendo que, após confirmar, não poderei voltar ou alterar esta base pela EDITHE.';
export const DEFINITIVE_CONFIRM_BUTTON_LABEL = 'Confirmar definitivamente e prosseguir';

export const LATERAL_CHAT_LOCKED_MESSAGE =
    'Chat lateral bloqueado durante a criação do sumário. Aguarde a geração do sumário e a aprovação da auditoria.';
export const LATERAL_CHAT_TECH_SUPPORT_NOTICE =
    'Assistência técnica desbloqueada. A base da Fase I confirmada definitivamente permanece fixada e não pode ser alterada por este chat.';

/**
 * O chat lateral só é liberado após o sumário ter sido gerado E aprovado na auditoria fiscal (DEFERIDO).
 */
export function isLateralChatUnlocked(state: {
    sumario?: string | null;
    sumarioReady?: boolean;
    structureValidated?: boolean;
    auditResult?: { status?: string | null } | null;
} | null | undefined): boolean {
    if (!state) return false;
    return Boolean(
        String(state.sumario || '').trim().length > 0 &&
            state.sumarioReady === true &&
            state.structureValidated === true &&
            state.auditResult?.status === 'DEFERIDO'
    );
}

export type EdithePendencyCode =
    | 'BASE_LEGADO_SEM_CORRESPONDENCIA'
    | 'BASE_NAO_CONFIRMADA'
    | 'BASE_INCOMPLETA'
    | 'BASE_ALTERADA_SEM_CONFIRMACAO'
    | 'OPCAO_NAO_CONFIRMADA'
    | 'ACEITE_DEFINITIVO_PENDENTE'
    | 'ELEMENTOS_OPCAO_ALTERADOS_SEM_CONFIRMACAO'
    | 'CURSO_DIVERGENTE'
    | 'TITULO_NAO_SELECIONADO'
    | 'TITULO_EDITADO_PENDENTE_CONFIRMACAO'
    | 'AUDITORIA_MATRIZ_INCOMPATIVEL';

export interface EditheConfirmedOptionBaseSlice {
    descricaoVariacao: string;
    problemaPesquisa: string;
    objetivoGeral: string;
    objetivosEspecificos: string[];
    preservaElementosOriginais: boolean;
}

export interface EditheLinkState {
    version: 1;
    journeyActive: boolean;
    confirmedCourse: string | null;
    confirmedCourseInput?: string | null;
    confirmedTheme: string | null;
    confirmedBaseFingerprint: string | null;
    confirmedAt: string | null;
    legacyUnverifiedBase: boolean;
    auditIncompatibleFingerprint: string | null;
    auditIncompatibleFeedback: string | null;
    originTemaETitle?: string | null;
    originTemaEBaseFingerprint?: string | null;
    provisionalOptionId?: string | null;
    confirmedOptionId?: string | null;
    confirmedOptionFingerprint?: string | null;
    confirmedOptionBase?: EditheConfirmedOptionBaseSlice | null;
    rechoiceUsed?: boolean;
    rechoiceInProgress?: boolean;
    courseCorrectionUsed?: boolean;
    stepBackUsed?: boolean;
    stepBackUsedMap?: Record<string, boolean>;
    definitiveAccepted?: boolean;
    definitiveDeclarationChecked?: boolean;
    definitiveAcceptedAt?: string | null;
}

export interface EditheLinkEvaluation {
    mode: 'EDITHE_SINCRONIZADO' | 'CAMINHO_DIRETO' | 'EDITHE_REVISAO';
    isSynchronized: boolean;
    journeyActive: boolean;
    pendingReasons: EdithePendencyCode[];
    pendingDescriptions: string[];
    currentBaseFingerprint: string;
    originTemaEBaseFingerprint: string;
    activeOptionId: string | null;
    provisionalOptionId: string | null;
    canConfirmEditedTitleInline: boolean;
    canRestoreConfirmedCourseInline: boolean;
}

export interface AppPipelineStateSlice {
    course: string;
    theme: string;
    pages: number;
    sumario: string;
    sumarioReady: boolean;
    auditResult: any;
    structureValidated: boolean;
    editorContent: Record<string, string>;
    editheSession: EditheSessionState;
    editheLink?: EditheLinkState | null;
    matrizAtiva?: MatrizMetodologica | null;
    matrizOrigem?: MatrizOrigem;
    matrizRastreabilidadeEdithe?: MatrizRastreabilidadeEdithe | null;
}

export interface PipelineDependencies {
    searchAgent: {
        mockCollectCitations(theme: string, course: string): Promise<any[]>;
    };
    ai: {
        generateMatriz(course: string, theme: string, citations: any[]): Promise<any>;
        nameStructure(matriz: MatrizMetodologica, numSubcapitulos: number, totalPages?: number): Promise<string>;
    };
    fiscalAgent: {
        auditMatriz(
            matriz: MatrizMetodologica,
            course: string,
            theme: string
        ): Promise<{ status: string; score: number; feedback: string }>;
        auditSummary?: (
            summary: string,
            course: string,
            theme: string,
            matriz?: MatrizMetodologica | null,
            targetSubchapters?: number
        ) => Promise<{ status: string; score?: number; feedback?: string }>;
    };
    orchestratorFactory: () => {
        allocateCitations(sumario: string, citations: any[]): Promise<any>;
    };
    onStageChange?: (
        state: 'loading' | 'audit' | 'error' | 'search',
        msg: string
    ) => void;
    onAuditFeedback?: (audit: { status: string; score: number; feedback: string }, sourceMode: 'EDITHE_SINCRONIZADO' | 'CAMINHO_DIRETO') => void;
}

export type PipelineExecutionResult =
    | {
          outcome: 'SUCCESS';
          mode: 'EDITHE_SINCRONIZADO' | 'CAMINHO_DIRETO';
          matriz: MatrizMetodologica;
          matrizOrigem: MatrizOrigem;
          evaluation: EditheLinkEvaluation;
      }
    | {
          outcome: 'TEST_SHORTCUT';
          mode: 'CAMINHO_DIRETO';
          evaluation: EditheLinkEvaluation;
      }
    | {
          outcome: 'BLOCKED_FOR_REVIEW';
          mode: 'EDITHE_REVISAO';
          evaluation: EditheLinkEvaluation;
      }
    | {
          outcome: 'STALE_EXECUTION_ABORTED';
          mode: 'EDITHE_SINCRONIZADO' | 'CAMINHO_DIRETO';
          evaluation: EditheLinkEvaluation;
      }
    | {
          outcome: 'AUDIT_REJECTED';
          mode: 'EDITHE_SINCRONIZADO' | 'CAMINHO_DIRETO';
          audit: { status: string; score: number; feedback: string };
          matriz: MatrizMetodologica;
          evaluation: EditheLinkEvaluation;
      }
    | {
          outcome: 'INVALID_COURSE';
          mode: 'EDITHE_SINCRONIZADO' | 'CAMINHO_DIRETO';
          message: string;
          evaluation: EditheLinkEvaluation;
      };

const activePipelineRuns = new WeakMap<object, number>();

export function createEmptyEditheLink(): EditheLinkState {
    return {
        version: 1,
        journeyActive: false,
        confirmedCourse: null,
        confirmedCourseInput: null,
        confirmedTheme: null,
        confirmedBaseFingerprint: null,
        confirmedAt: null,
        legacyUnverifiedBase: false,
        auditIncompatibleFingerprint: null,
        auditIncompatibleFeedback: null,
        originTemaETitle: null,
        originTemaEBaseFingerprint: null,
        provisionalOptionId: null,
        confirmedOptionId: null,
        confirmedOptionFingerprint: null,
        confirmedOptionBase: null,
        rechoiceUsed: false,
        rechoiceInProgress: false,
        courseCorrectionUsed: false,
        stepBackUsed: false,
        stepBackUsedMap: {},
        definitiveAccepted: false,
        definitiveDeclarationChecked: false,
        definitiveAcceptedAt: null
    };
}

export function isDefinitiveAcceptanceCompleted(state: {
    editheSession?: EditheSessionState | null;
    editheLink?: EditheLinkState | null;
}): boolean {
    const sess = state?.editheSession;
    const link = state?.editheLink;
    if (!sess || !link) return false;
    if (sess.definitiveAcceptance?.accepted !== true) return false;
    if (sess.definitiveAcceptance?.declarationChecked !== true) return false;
    if (link.definitiveAccepted !== true || link.definitiveDeclarationChecked !== true) return false;
    if (!sess.confirmedOptionFrom10 || !link.confirmedOptionId) return false;
    return sess.confirmedOptionFrom10.optionId === link.confirmedOptionId;
}

export function isRechoiceUsedInWork(state: {
    editheSession?: EditheSessionState | null;
    editheLink?: EditheLinkState | null;
}): boolean {
    return Boolean(state?.editheSession?.rechoiceUsed || state?.editheLink?.rechoiceUsed);
}

export function canTriggerSingleRechoice(state: {
    editheSession?: EditheSessionState | null;
    editheLink?: EditheLinkState | null;
}): boolean {
    if (isDefinitiveAcceptanceCompleted(state)) return false;
    if (state?.editheSession?.definitiveAcceptance?.accepted || state?.editheLink?.definitiveAccepted) {
        return false;
    }
    return !isRechoiceUsedInWork(state);
}

export const MIN_COURSE_TRIMMED_LENGTH = 2;

export const COURSE_MIN_LENGTH_MESSAGE =
    'Informe o curso ou a disciplina com pelo menos dois caracteres.';

/**
 * Regra canônica única de validação de preenchimento mínimo de Curso na Fase 1 (AF1-DIV-001):
 * exige pelo menos 2 caracteres após remover espaços das extremidades via trim().
 */
export function isCourseLengthValid(course: string | null | undefined): boolean {
    return String(course ?? '').trim().length >= MIN_COURSE_TRIMMED_LENGTH;
}

export function normalizeComparableCourse(val: string | null | undefined): string {
    return String(val || '')
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();
}

function normalizeRecordKey(val: string | null | undefined): string {
    return String(val || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function fnv1aHex(input: string): string {
    let hash = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Identificador determinístico não criptográfico da base metodológica:
 * concatena o hash FNV-1a de 32 bits em hexadecimal (8 dígitos) à serialização JSON canônica
 * da tupla ordenada [problemaPesquisa, objetivoGeral, objetivosEspecificos] (`fp1:<fnv1a32_hex>:<json_canonico>`).
 * Qualquer alteração literal em problemaPesquisa, objetivoGeral ou qualquer item/ordem
 * de objetivosEspecificos produz um identificador distinto.
 */
export function computeBaseFingerprint(
    base?: Partial<EditheConsolidatedBase> | null
): string {
    const canonicalTuple = [
        String(base?.problemaPesquisa ?? ''),
        String(base?.objetivoGeral ?? ''),
        Array.isArray(base?.objetivosEspecificos)
            ? base!.objetivosEspecificos.map(item => String(item ?? ''))
            : []
    ];
    const serialized = JSON.stringify(canonicalTuple);
    return `fp1:${fnv1aHex(serialized)}:${serialized}`;
}

/**
 * Identificador determinístico não criptográfico de integridade da opção de pesquisa:
 * concatena o hash FNV-1a de 32 bits em hexadecimal (8 dígitos) à serialização JSON canônica
 * da tupla ordenada [id, titulo, problema, objetivoGeral, objetivosEspecificos, originBaseFingerprint]
 * (`optfp1:<fnv1a32_hex>:<json_canonico>`).
 */
export function computeResearchOptionFingerprint(option: {
    id: string;
    titulo: string;
    problema: string;
    objetivoGeral: string;
    objetivosEspecificos: string[];
    originBaseFingerprint: string;
}): string {
    const tuple = [
        String(option.id ?? ''),
        String(option.titulo ?? ''),
        String(option.problema ?? ''),
        String(option.objetivoGeral ?? ''),
        Array.isArray(option.objetivosEspecificos)
            ? option.objetivosEspecificos.map(item => String(item ?? ''))
            : [],
        String(option.originBaseFingerprint ?? '')
    ];
    const serialized = JSON.stringify(tuple);
    return `optfp1:${fnv1aHex(serialized)}:${serialized}`;
}

export function isCompleteResearchOption(opt: unknown): opt is EditheResearchOption {
    if (!opt || typeof opt !== 'object') return false;
    const c = opt as Partial<EditheResearchOption>;
    return (
        typeof c.id === 'string' &&
        c.id.trim().length > 0 &&
        typeof c.titulo === 'string' &&
        c.titulo.trim().length > 0 &&
        typeof c.descricaoVariacao === 'string' &&
        c.descricaoVariacao.trim().length > 0 &&
        typeof c.problema === 'string' &&
        c.problema.trim().length > 0 &&
        typeof c.objetivoGeral === 'string' &&
        c.objetivoGeral.trim().length > 0 &&
        Array.isArray(c.objetivosEspecificos) &&
        c.objetivosEspecificos.length > 0 &&
        c.objetivosEspecificos.every(o => typeof o === 'string' && o.trim().length > 0) &&
        typeof c.originBaseFingerprint === 'string' &&
        c.originBaseFingerprint.trim().length > 0
    );
}

export function hasCompleteResearchOptionsInSession(
    session?: EditheSessionState | null
): boolean {
    if (!session || !Array.isArray(session.generatedThemes10) || session.generatedThemes10.length === 0) {
        return false;
    }
    return session.generatedThemes10.some(opt => isCompleteResearchOption(opt));
}

export function isConsolidatedBaseComplete(
    base?: Partial<EditheConsolidatedBase> | null
): base is EditheConsolidatedBase {
    if (!base) return false;
    if (typeof base.problemaPesquisa !== 'string' || base.problemaPesquisa.trim().length === 0) {
        return false;
    }
    if (typeof base.objetivoGeral !== 'string' || base.objetivoGeral.trim().length === 0) {
        return false;
    }
    if (!Array.isArray(base.objetivosEspecificos) || base.objetivosEspecificos.length === 0) {
        return false;
    }
    return base.objetivosEspecificos.every(
        obj => typeof obj === 'string' && obj.trim().length > 0
    );
}

/**
 * Verifica se há qualquer vestígio real de jornada iniciada na EDITHE,
 * diferenciando-a do estado inicial limpo criado por EditheAgent.createInitialState('').
 */
export function hasEditheJourneyTrace(
    session?: EditheSessionState | null,
    link?: EditheLinkState | null
): boolean {
    if (link?.journeyActive) return true;
    if (!session) return false;

    if (session.startedForCourse && session.startedForCourse.trim().length > 0) return true;
    if (session.currentStep && session.currentStep !== 'A') return true;
    if (session.baseConfirmedByStudent) return true;
    if (Array.isArray(session.records) && session.records.length > 0) return true;
    if (Array.isArray(session.generatedThemes10) && session.generatedThemes10.length > 0) return true;
    if (session.provisionalOptionId && session.provisionalOptionId.trim().length > 0) return true;
    if (session.confirmedOptionFrom10) return true;
    if (session.selectedThemeFrom10 && session.selectedThemeFrom10.trim().length > 0) return true;
    if (session.rechoiceUsed || session.rechoiceInProgress || session.definitiveAcceptance?.accepted) return true;

    if (Array.isArray(session.messages)) {
        if (session.messages.length > 1) return true;
        if (session.messages.some(m => m.role !== 'edithe')) return true;
    }

    const cb = session.consolidatedBase;
    if (cb) {
        if (cb.contextoAcademico && cb.contextoAcademico.trim().length > 0) return true;
        if (cb.nivelETipo && cb.nivelETipo.trim().length > 0) return true;
        if (cb.temaDelimitado && cb.temaDelimitado.trim().length > 0) return true;
        if (cb.problemaPesquisa && cb.problemaPesquisa.trim().length > 0) return true;
        if (cb.objetivoGeral && cb.objetivoGeral.trim().length > 0) return true;
        if (cb.condicoesRestricoes && cb.condicoesRestricoes.trim().length > 0) return true;
        if (Array.isArray(cb.objetivosEspecificos) && cb.objetivosEspecificos.length > 0) return true;
    }

    return false;
}

export interface ConfirmedCourseRecordSlice {
    textoOriginal: string;
    propostaEdithe: string;
    confirmadoAluno: string;
    resolvedCourse: string;
    situacao: 'Confirmado pelo aluno' | 'Ajustado pela EDITHE';
}

export function extractConfirmedCourseRecord(
    records?: EditheRecordItem[] | null
): ConfirmedCourseRecordSlice | null {
    if (!Array.isArray(records)) return null;
    const match = [...records].reverse().find(r => {
        const key = normalizeRecordKey(r.item);
        if (!(key.includes('contexto') || key.includes('curso'))) return false;
        if (r.situacao === 'Confirmado pelo aluno' && Boolean(r.confirmadoAluno && r.confirmadoAluno.trim())) {
            return true;
        }
        if (
            r.situacao === 'Ajustado pela EDITHE' &&
            Boolean((r.propostaEdithe || r.proposta || '').trim())
        ) {
            return true;
        }
        return false;
    });
    if (!match) return null;
    const isConfirmedByStudent = match.situacao === 'Confirmado pelo aluno';
    const resolvedCourse = isConfirmedByStudent
        ? match.confirmadoAluno.trim()
        : (match.propostaEdithe || match.proposta || '').trim();
    return {
        textoOriginal: String(match.textoOriginal ?? ''),
        propostaEdithe: String(match.propostaEdithe ?? ''),
        confirmadoAluno: isConfirmedByStudent ? match.confirmadoAluno.trim() : '',
        resolvedCourse,
        situacao: isConfirmedByStudent ? 'Confirmado pelo aluno' : 'Ajustado pela EDITHE'
    };
}

export function extractConfirmedCourseFromRecords(
    records?: EditheRecordItem[] | null
): string | null {
    const rec = extractConfirmedCourseRecord(records);
    return rec ? rec.resolvedCourse : null;
}

/**
 * Identifica se a entrada original e o significado confirmado formam vínculo sigla/abreviação → área acadêmica
 * (ex.: "TI" -> "Tecnologia da Informação", "IA" -> "Inteligência Artificial", "ADS" -> "Análise e Desenvolvimento de Sistemas"),
 * distinguindo-o de correções ortográficas de nomes por extenso (ex.: "pedagojia" -> "Pedagogia").
 */
export function isCourseAcronymLink(
    originalInput: string | null | undefined,
    confirmedMeaning: string | null | undefined
): boolean {
    if (!isCourseLengthValid(originalInput) || !isCourseLengthValid(confirmedMeaning)) {
        return false;
    }
    const cleanOrig = String(originalInput).trim();
    const cleanMeaning = String(confirmedMeaning).trim();
    if (normalizeComparableCourse(cleanOrig) === normalizeComparableCourse(cleanMeaning)) {
        return false;
    }
    if (/\s/.test(cleanOrig) || cleanOrig.length > 10) {
        return false;
    }
    if (!/^[A-Za-zÀ-ÖØ-öø-ÿ0-9./&-]{2,10}$/.test(cleanOrig)) {
        return false;
    }
    const hasLetter = /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(cleanOrig);
    if (!hasLetter || cleanMeaning.length <= cleanOrig.length) {
        return false;
    }
    const isUpperToken = cleanOrig === cleanOrig.toUpperCase();
    const isShortAbbrevToMultiWord = cleanOrig.length <= 5 && cleanMeaning.includes(' ');
    const isSubstantialExpansion = cleanOrig.length * 2 <= cleanMeaning.length;
    return isUpperToken || isShortAbbrevToMultiWord || isSubstantialExpansion;
}

export function resolveConfirmedCourseLink(
    session?: EditheSessionState | null,
    link?: EditheLinkState | null
): { confirmedMeaning: string | null; confirmedOriginalInput: string | null } {
    const rec = extractConfirmedCourseRecord(session?.records);
    const confirmedMeaning =
        (link?.confirmedCourse && link.confirmedCourse.trim()) ||
        rec?.resolvedCourse ||
        null;

    let confirmedOriginalInput: string | null = null;
    if (
        link?.confirmedCourseInput !== undefined &&
        link.confirmedCourseInput !== null &&
        isCourseLengthValid(link.confirmedCourseInput)
    ) {
        confirmedOriginalInput = String(link.confirmedCourseInput);
    } else if (
        rec &&
        isCourseLengthValid(rec.textoOriginal) &&
        (!confirmedMeaning ||
            normalizeComparableCourse(rec.resolvedCourse) ===
                normalizeComparableCourse(confirmedMeaning))
    ) {
        confirmedOriginalInput = rec.textoOriginal;
    }

    return { confirmedMeaning, confirmedOriginalInput };
}

/**
 * Verifica se o campo Disciplina/Curso atual (#course-field) está sincronizado com a confirmação na EDITHE:
 * aceita tanto o significado acadêmico confirmado ("Tecnologia da Informação") quanto a sigla original
 * vinculada ("TI" ou " TI "), rejeitando valores com comprimento insuficiente ou divergentes.
 */
export function isCourseSynchronizedWithConfirmation(
    currentCourse: string | null | undefined,
    session?: EditheSessionState | null,
    link?: EditheLinkState | null
): boolean {
    if (!isCourseLengthValid(currentCourse)) {
        return false;
    }
    const { confirmedMeaning, confirmedOriginalInput } = resolveConfirmedCourseLink(session, link);
    if (!isCourseLengthValid(confirmedMeaning)) {
        return false;
    }
    const normCurrent = normalizeComparableCourse(currentCourse);
    if (normCurrent === normalizeComparableCourse(confirmedMeaning)) {
        return true;
    }
    if (
        confirmedOriginalInput &&
        isCourseAcronymLink(confirmedOriginalInput, confirmedMeaning) &&
        normCurrent === normalizeComparableCourse(confirmedOriginalInput)
    ) {
        return true;
    }
    return false;
}

/**
 * Retorna o contexto/significado acadêmico efetivo para os consumidores (orientação, busca RAG,
 * pontuação, geração dos 10 temas, coleta de citações e auditoria metodológica), mesmo quando a sigla
 * permanece exibida no campo Disciplina (#course-field).
 */
export function resolveEffectiveAcademicCourse(state: {
    course?: string;
    editheSession?: EditheSessionState | null;
    editheLink?: EditheLinkState | null;
}): string {
    if (
        hasEditheJourneyTrace(state.editheSession, state.editheLink) &&
        isCourseSynchronizedWithConfirmation(state.course, state.editheSession, state.editheLink)
    ) {
        const { confirmedMeaning } = resolveConfirmedCourseLink(
            state.editheSession,
            state.editheLink
        );
        if (confirmedMeaning && isCourseLengthValid(confirmedMeaning)) {
            return confirmedMeaning.trim();
        }
    }
    return String(state.course ?? '').trim();
}

function isConstitutionalTitleValid(theme: string): boolean {
    const trimmed = String(theme || '').trim();
    return (
        trimmed.length >= TEMA_MIN &&
        trimmed.length <= TEMA_MAX &&
        trimmed.includes(':')
    );
}

/**
 * Cópia literal 1:1 da base metodológica confirmada pelo aluno (seja do Tema-E em modo direto
 * da EDITHE, seja da opção escolhida e confirmada dentre as 10 alternativas) para a Matriz Metodológica,
 * preservando texto e ordem exata dos objetivos específicos sem regeneração por IA.
 */
export function buildMatrizFromConfirmedBase(
    theme: string,
    confirmedBase: Pick<
        EditheConsolidatedBase,
        'problemaPesquisa' | 'objetivoGeral' | 'objetivosEspecificos'
    >
): MatrizMetodologica {
    const objs = AcademicEngine.normalizeObjetivosEspecificos(confirmedBase.objetivosEspecificos);
    const finalObjs = objs.length > 0 ? objs : [
        "Analisar o referencial teórico fundamental do tema proposto",
        "Identificar as principais variáveis e desafios abordados na literatura",
        "Sistematizar as diretrizes e conclusões decorrentes da investigação"
    ];
    return {
        tema: theme,
        problema: confirmedBase.problemaPesquisa,
        objetivo_geral: confirmedBase.objetivoGeral,
        objetivos_especificos: finalObjs
    };
}

/**
 * Registra o snapshot verificável no momento em que o aluno confirma o Tema-E (Passo I).
 * Seção 7.5: A confirmação do Tema-E NÃO equivale à confirmação antecipada das 10 alternativas geradas.
 */
export function captureBaseConfirmationSnapshot(params: {
    session: EditheSessionState;
    currentCourse: string;
    previousLink?: EditheLinkState | null;
}): EditheLinkState {
    const { session, currentCourse, previousLink } = params;
    const prev = previousLink || createEmptyEditheLink();

    const persistedRechoiceUsed = Boolean(session.rechoiceUsed || prev.rechoiceUsed);
    const persistedRechoiceInProgress = Boolean(session.rechoiceInProgress || prev.rechoiceInProgress);
    const persistedCourseCorrectionUsed = Boolean(session.courseCorrectionUsed || prev.courseCorrectionUsed);
    const persistedStepBackMap: Record<string, boolean> = {
        ...(prev.stepBackUsedMap || {}),
        ...(session.stepBackUsedMap || {})
    };
    const persistedStepBackUsed = Boolean(
        persistedStepBackMap[session.currentStep] || session.stepBackUsed
    );
    const persistedDefAccepted = Boolean(
        session.definitiveAcceptance?.accepted && prev.definitiveAccepted
    );
    const persistedDefChecked = Boolean(
        session.definitiveAcceptance?.declarationChecked && prev.definitiveDeclarationChecked
    );
    const persistedDefAcceptedAt = persistedDefAccepted
        ? (session.definitiveAcceptance?.acceptedAt || prev.definitiveAcceptedAt || null)
        : null;

    if (
        !session.baseConfirmedByStudent ||
        session.pendingVerification?.awaitingConfirmation ||
        !isConsolidatedBaseComplete(session.consolidatedBase)
    ) {
        return {
            ...prev,
            version: 1,
            journeyActive: true,
            confirmedBaseFingerprint: null,
            originTemaEBaseFingerprint: null,
            rechoiceUsed: persistedRechoiceUsed,
            rechoiceInProgress: persistedRechoiceInProgress,
            courseCorrectionUsed: persistedCourseCorrectionUsed,
            stepBackUsed: persistedStepBackUsed,
            stepBackUsedMap: persistedStepBackMap,
            definitiveAccepted: false,
            definitiveDeclarationChecked: false,
            definitiveAcceptedAt: null
        };
    }

    const newTemaEFp = computeBaseFingerprint(session.consolidatedBase);
    const courseRec = extractConfirmedCourseRecord(session.records);
    const recordCourse = courseRec?.resolvedCourse || null;
    const resolvedCourse = (
        recordCourse ||
        session.consolidatedBase.contextoAcademico.trim() ||
        session.startedForCourse.trim() ||
        currentCourse.trim()
    ) || null;
    const resolvedCourseInput =
        courseRec && isCourseLengthValid(courseRec.textoOriginal)
            ? courseRec.textoOriginal
            : (prev.confirmedCourseInput ?? null);

    const hasComplete10 = hasCompleteResearchOptionsInSession(session);
    const prevOriginFp = prev.originTemaEBaseFingerprint || prev.confirmedBaseFingerprint;
    const sameTemaEAsBefore = prevOriginFp === newTemaEFp;

    // Se a base do Tema-E mudou, limpa eventual opção confirmada de versão anterior
    if (!sameTemaEAsBefore) {
        session.confirmedOptionFrom10 = null;
        session.provisionalOptionId = null;
        session.definitiveAcceptance = {
            accepted: false,
            declarationChecked: false,
            acceptedAt: null,
            optionId: null
        };
    }

    if (hasComplete10) {
        const keepConfirmedOption =
            sameTemaEAsBefore &&
            Boolean(prev.confirmedOptionId) &&
            Boolean(session.confirmedOptionFrom10) &&
            session.confirmedOptionFrom10?.optionId === prev.confirmedOptionId &&
            session.confirmedOptionFrom10?.originBaseFingerprint === newTemaEFp;

        if (keepConfirmedOption && prev.confirmedOptionBase) {
            const optBaseFp = computeBaseFingerprint(prev.confirmedOptionBase);
            const keepIncomp =
                prev.auditIncompatibleFingerprint &&
                prev.auditIncompatibleFingerprint === optBaseFp
                    ? prev.auditIncompatibleFingerprint
                    : null;
            return {
                version: 1,
                journeyActive: true,
                confirmedCourse: resolvedCourse,
                confirmedCourseInput: resolvedCourseInput,
                confirmedTheme: prev.confirmedTheme,
                confirmedBaseFingerprint: optBaseFp,
                confirmedAt: prev.confirmedAt || new Date().toISOString(),
                legacyUnverifiedBase: false,
                auditIncompatibleFingerprint: keepIncomp,
                auditIncompatibleFeedback: keepIncomp ? prev.auditIncompatibleFeedback : null,
                originTemaETitle: session.consolidatedBase.temaDelimitado || null,
                originTemaEBaseFingerprint: newTemaEFp,
                provisionalOptionId: session.provisionalOptionId ?? prev.confirmedOptionId ?? null,
                confirmedOptionId: prev.confirmedOptionId ?? null,
                confirmedOptionFingerprint: prev.confirmedOptionFingerprint ?? null,
                confirmedOptionBase: {
                    ...prev.confirmedOptionBase,
                    objetivosEspecificos: [...prev.confirmedOptionBase.objetivosEspecificos]
                },
                rechoiceUsed: persistedRechoiceUsed,
                rechoiceInProgress: persistedRechoiceInProgress,
                courseCorrectionUsed: persistedCourseCorrectionUsed,
                stepBackUsed: persistedStepBackUsed,
                stepBackUsedMap: persistedStepBackMap,
                definitiveAccepted: persistedDefAccepted,
                definitiveDeclarationChecked: persistedDefChecked,
                definitiveAcceptedAt: persistedDefAcceptedAt
            };
        }

        // Há 10 opções completas geradas, mas nenhuma opção recebeu aceite definitivo ainda
        return {
            version: 1,
            journeyActive: true,
            confirmedCourse: resolvedCourse,
            confirmedCourseInput: resolvedCourseInput,
            confirmedTheme: null,
            confirmedBaseFingerprint: newTemaEFp,
            confirmedAt: new Date().toISOString(),
            legacyUnverifiedBase: false,
            auditIncompatibleFingerprint: null,
            auditIncompatibleFeedback: null,
            originTemaETitle: session.consolidatedBase.temaDelimitado || null,
            originTemaEBaseFingerprint: newTemaEFp,
            provisionalOptionId: session.provisionalOptionId ?? null,
            confirmedOptionId: null,
            confirmedOptionFingerprint: null,
            confirmedOptionBase: null,
            rechoiceUsed: persistedRechoiceUsed,
            rechoiceInProgress: persistedRechoiceInProgress,
            courseCorrectionUsed: persistedCourseCorrectionUsed,
            stepBackUsed: persistedStepBackUsed,
            stepBackUsedMap: persistedStepBackMap,
            definitiveAccepted: false,
            definitiveDeclarationChecked: Boolean(
                session.provisionalOptionId && session.definitiveAcceptance?.declarationChecked
            ),
            definitiveAcceptedAt: null
        };
    }

    // Modo legado / direto sobre Tema-E (sem lista de 10 opções completas de pesquisa)
    const selectedIn10 =
        session.selectedThemeFrom10 &&
        Array.isArray(session.generatedThemes10) &&
        session.generatedThemes10.some(t => t.titulo.trim() === session.selectedThemeFrom10.trim())
            ? session.selectedThemeFrom10.trim()
            : null;

    const preservedTheme =
        sameTemaEAsBefore && prev.confirmedTheme
            ? prev.confirmedTheme
            : selectedIn10;

    const keepIncompatibleAudit =
        prev.auditIncompatibleFingerprint && prev.auditIncompatibleFingerprint === newTemaEFp
            ? prev.auditIncompatibleFingerprint
            : null;

    return {
        version: 1,
        journeyActive: true,
        confirmedCourse: resolvedCourse,
        confirmedCourseInput: resolvedCourseInput,
        confirmedTheme: preservedTheme,
        confirmedBaseFingerprint: newTemaEFp,
        confirmedAt: new Date().toISOString(),
        legacyUnverifiedBase: false,
        auditIncompatibleFingerprint: keepIncompatibleAudit,
        auditIncompatibleFeedback: keepIncompatibleAudit ? prev.auditIncompatibleFeedback : null,
        originTemaETitle: session.consolidatedBase.temaDelimitado || null,
        originTemaEBaseFingerprint: newTemaEFp,
        provisionalOptionId: null,
        confirmedOptionId: null,
        confirmedOptionFingerprint: null,
        confirmedOptionBase: null,
        rechoiceUsed: persistedRechoiceUsed,
        rechoiceInProgress: persistedRechoiceInProgress,
        courseCorrectionUsed: persistedCourseCorrectionUsed,
        stepBackUsed: persistedStepBackUsed,
        stepBackUsedMap: persistedStepBackMap,
        definitiveAccepted: false,
        definitiveDeclarationChecked: false,
        definitiveAcceptedAt: null
    };
}

/**
 * Registra seleção de título legado da EDITHE (compatibilidade retroativa DIV-001).
 */
export function recordSelectedThemeFromEdithe10(
    link: EditheLinkState | null | undefined,
    pickedTitle: string
): EditheLinkState {
    const baseLink = link ? { ...link } : createEmptyEditheLink();
    return {
        ...baseLink,
        version: 1,
        journeyActive: true,
        confirmedTheme: String(pickedTitle || '').trim() || null
    };
}

/**
 * Registra apenas a SELEÇÃO PROVISÓRIA de uma das 10 opções de pesquisa para exame e revisão integral:
 * - NÃO substitui nem altera a base original do Tema-E (`session.consolidatedBase`);
 * - Preenche automaticamente `state.theme` (Módulo II permanece sem edição manual);
 * - Permite comparação e troca livre entre opções do mesmo lote ANTES do aceite definitivo, SEM consumir a oportunidade de reescolha;
 * - Bloqueia qualquer troca de opção caso o aceite definitivo já tenha sido realizado;
 * - Enquanto não houver marcação da declaração + aceite definitivo em `confirmSelectedOptionFromEdithe10`,
 *   o processamento permanece bloqueado em `EDITHE_REVISAO` (`OPCAO_NAO_CONFIRMADA` / `ACEITE_DEFINITIVO_PENDENTE`).
 */
export function selectProvisionalOptionFromEdithe10(
    state: {
        course: string;
        theme: string;
        editheSession: EditheSessionState;
        editheLink?: EditheLinkState | null;
    },
    optionId: string
): EditheLinkEvaluation {
    const session = state.editheSession;
    const prevLink = state.editheLink ? { ...state.editheLink } : createEmptyEditheLink();

    // Após o aceite definitivo, troca de opção temática é terminantemente bloqueada (mesmo que reescolha não tenha sido usada).
    if (session?.definitiveAcceptance?.accepted || prevLink.definitiveAccepted) {
        return evaluateEditheLink(state);
    }

    const cleanId = String(optionId || '').trim();
    const matched = Array.isArray(session?.generatedThemes10)
        ? session.generatedThemes10.find(o => isCompleteResearchOption(o) && o.id === cleanId)
        : undefined;

    const originFp = isConsolidatedBaseComplete(session?.consolidatedBase)
        ? computeBaseFingerprint(session.consolidatedBase)
        : prevLink.originTemaEBaseFingerprint ?? null;

    if (matched && isCompleteResearchOption(matched)) {
        const switchedOption = session.provisionalOptionId !== matched.id;
        const nextChecked = switchedOption
            ? false
            : Boolean(session.definitiveAcceptance?.declarationChecked);

        session.provisionalOptionId = matched.id;
        session.confirmedOptionFrom10 = null;
        session.selectedThemeFrom10 = matched.titulo;
        state.theme = matched.titulo;
        session.definitiveAcceptance = {
            accepted: false,
            declarationChecked: nextChecked,
            acceptedAt: null,
            optionId: matched.id
        };

        state.editheLink = {
            ...prevLink,
            version: 1,
            journeyActive: true,
            originTemaETitle:
                session.consolidatedBase?.temaDelimitado || prevLink.originTemaETitle || null,
            originTemaEBaseFingerprint: prevLink.originTemaEBaseFingerprint || originFp,
            provisionalOptionId: matched.id,
            confirmedOptionId: null,
            confirmedOptionFingerprint: null,
            confirmedOptionBase: null,
            confirmedTheme: null,
            definitiveAccepted: false,
            definitiveDeclarationChecked: nextChecked,
            definitiveAcceptedAt: null,
            rechoiceUsed: Boolean(session.rechoiceUsed || prevLink.rechoiceUsed),
            rechoiceInProgress: Boolean(session.rechoiceInProgress || prevLink.rechoiceInProgress),
            courseCorrectionUsed: Boolean(session.courseCorrectionUsed || prevLink.courseCorrectionUsed),
            stepBackUsed: Boolean(session.stepBackUsed || prevLink.stepBackUsed),
            stepBackUsedMap: { ...(prevLink.stepBackUsedMap || {}), ...(session.stepBackUsedMap || {}) }
        };
    }

    return evaluateEditheLink(state);
}

/**
 * Registra o estado da caixa de declaração de leitura integral antes do aceite definitivo.
 * Marcar a caixa habilita apenas o botão "Confirmar definitivamente e prosseguir", sem liberar ainda o processamento.
 */
export function setDefinitiveDeclarationChecked(
    state: {
        editheSession: EditheSessionState;
        editheLink?: EditheLinkState | null;
    },
    checked: boolean
): boolean {
    const session = state.editheSession;
    const link = state.editheLink;
    if (!session) return false;
    if (session.definitiveAcceptance?.accepted || link?.definitiveAccepted) {
        return true;
    }
    const targetOptionId = session.provisionalOptionId || link?.provisionalOptionId || null;
    if (!targetOptionId && checked) {
        return false;
    }
    const nextChecked = Boolean(checked);
    session.definitiveAcceptance = {
        accepted: false,
        declarationChecked: nextChecked,
        acceptedAt: null,
        optionId: targetOptionId
    };
    if (link) {
        link.definitiveAccepted = false;
        link.definitiveDeclarationChecked = nextChecked;
        link.definitiveAcceptedAt = null;
    }
    return nextChecked;
}

/**
 * Executa o único retorno permitido à EDITHE (antes do aceite definitivo) para ajustar a proposta
 * e recriar as opções temáticas. Consome irreversivelmente a única oportunidade de reescolha.
 */
export function triggerSingleRechoiceToEdithe(state: {
    course: string;
    theme: string;
    sumarioReady?: boolean;
    structureValidated?: boolean;
    matrizAtiva?: MatrizMetodologica | null;
    matrizOrigem?: MatrizOrigem;
    matrizRastreabilidadeEdithe?: MatrizRastreabilidadeEdithe | null;
    editheSession: EditheSessionState;
    editheLink?: EditheLinkState | null;
}): { allowed: boolean; reason: 'OK' | 'ALREADY_ACCEPTED' | 'RECHOICE_ALREADY_USED'; message: string } {
    const session = state.editheSession;
    const prevLink = state.editheLink ? { ...state.editheLink } : createEmptyEditheLink();

    if (session?.definitiveAcceptance?.accepted || prevLink.definitiveAccepted) {
        return {
            allowed: false,
            reason: 'ALREADY_ACCEPTED',
            message: DEFINITIVE_ACCEPTANCE_LOCKED_MESSAGE
        };
    }

    if (session?.rechoiceUsed || prevLink.rechoiceUsed) {
        return {
            allowed: false,
            reason: 'RECHOICE_ALREADY_USED',
            message: RECHOICE_USED_MESSAGE
        };
    }

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    session.rechoiceUsed = true;
    session.rechoiceInProgress = true;
    session.generatedThemes10 = [];
    session.generatedThemes10Audit = null;
    session.ragVaultBatchId = null;
    session.ragStudentAlert = null;
    session.provisionalOptionId = null;
    session.confirmedOptionFrom10 = null;
    session.selectedThemeFrom10 = '';
    session.definitiveAcceptance = {
        accepted: false,
        declarationChecked: false,
        acceptedAt: null,
        optionId: null
    };
    session.active = true;
    session.paused = false;
    session.currentStep = 'I';
    session.stepLabel = '07 · Reescolha Única — Ajustar Proposta';
    session.pathwayBadge = 'Reescolha única (1/1)';
    session.centralHeadline = 'Ajuste sua proposta para gerar novas opções de temas';
    session.centralHelper = RECHOICE_TRIGGERED_MESSAGE;
    session.centralProposal = null;
    session.uiMode = 'review_table';
    session.interactionMode = 'card_choice';
    session.editheGuidance = null;
    session.baseConfirmedByStudent = false;
    session.quickOptions = [];
    session.activeField = {
        id: 'central_response_field',
        label: 'O que você deseja ajustar na sua proposta?',
        placeholder: 'Descreva o ajuste desejado ou clique em Confirmar Tema-E e Gerar 10 Opções...',
        value: ''
    };
    session.messages = [
        ...(Array.isArray(session.messages) ? session.messages : []),
        {
            role: 'edithe',
            text: RECHOICE_TRIGGERED_MESSAGE,
            simulatedAction: 'Reabrir orientação na EDITHE consumindo a única oportunidade de reescolha.',
            timestamp: now
        }
    ];

    // Limpa tema do Módulo II para manter bloqueio até escolher nova opção
    state.theme = '';
    if (typeof state.sumarioReady === 'boolean') state.sumarioReady = false;
    if (typeof state.structureValidated === 'boolean') state.structureValidated = false;
    if ('matrizAtiva' in state) state.matrizAtiva = null;
    if ('matrizOrigem' in state) state.matrizOrigem = null;
    if ('matrizRastreabilidadeEdithe' in state) state.matrizRastreabilidadeEdithe = null;

    state.editheLink = {
        ...prevLink,
        version: 1,
        journeyActive: true,
        confirmedTheme: null,
        confirmedBaseFingerprint: null,
        originTemaEBaseFingerprint: null,
        provisionalOptionId: null,
        confirmedOptionId: null,
        confirmedOptionFingerprint: null,
        confirmedOptionBase: null,
        rechoiceUsed: true,
        rechoiceInProgress: true,
        courseCorrectionUsed: Boolean(session.courseCorrectionUsed || prevLink.courseCorrectionUsed),
        stepBackUsed: Boolean(session.stepBackUsed || prevLink.stepBackUsed),
        stepBackUsedMap: { ...(prevLink.stepBackUsedMap || {}), ...(session.stepBackUsedMap || {}) },
        definitiveAccepted: false,
        definitiveDeclarationChecked: false,
        definitiveAcceptedAt: null
    };

    return {
        allowed: true,
        reason: 'OK',
        message: RECHOICE_TRIGGERED_MESSAGE
    };
}

/**
 * Registra o ACEITE DEFINITIVO explícito da opção escolhida pelo aluno dentre as alternativas geradas:
 * - Exige declaração de leitura integral marcada (`declarationChecked === true`);
 * - Após o aceite definitivo, fixa tema, problema, objetivo geral e objetivos específicos, bloqueando retorno,
 *   recriação, troca de opção ou alteração via EDITHE (mesmo que a reescolha não tenha sido utilizada);
 * - Preserva intacto o Tema-E original em `session.consolidatedBase` para rastreabilidade.
 */
export function confirmSelectedOptionFromEdithe10(
    state: {
        course: string;
        theme: string;
        editheSession: EditheSessionState;
        editheLink?: EditheLinkState | null;
    },
    optionId?: string,
    options?: { declarationChecked?: boolean }
): EditheLinkEvaluation {
    const session = state.editheSession;
    const prevLink = state.editheLink ? { ...state.editheLink } : createEmptyEditheLink();

    // Após o aceite definitivo, nenhuma re-confirmação ou troca é permitida.
    if (session?.definitiveAcceptance?.accepted || prevLink.definitiveAccepted) {
        return evaluateEditheLink(state);
    }

    const targetId = String(optionId || session?.provisionalOptionId || '').trim();
    if (
        !session ||
        !targetId ||
        !session.baseConfirmedByStudent ||
        session.pendingVerification?.awaitingConfirmation ||
        !isConsolidatedBaseComplete(session.consolidatedBase)
    ) {
        return evaluateEditheLink(state);
    }

    const isDeclared =
        options?.declarationChecked !== undefined
            ? Boolean(options.declarationChecked)
            : Boolean(session.definitiveAcceptance?.declarationChecked);
    if (!isDeclared) {
        return evaluateEditheLink(state);
    }

    const originTemaEFp = computeBaseFingerprint(session.consolidatedBase);
    const matched = Array.isArray(session.generatedThemes10)
        ? session.generatedThemes10.find(o => isCompleteResearchOption(o) && o.id === targetId)
        : undefined;

    if (!matched || !isCompleteResearchOption(matched)) {
        return evaluateEditheLink(state);
    }

    if (matched.originBaseFingerprint !== originTemaEFp) {
        return evaluateEditheLink(state);
    }

    const courseRec = extractConfirmedCourseRecord(session.records);
    const recordCourse = courseRec?.resolvedCourse || null;
    const resolvedCourse =
        prevLink.confirmedCourse ||
        recordCourse ||
        session.consolidatedBase.contextoAcademico.trim() ||
        String(state.course || '').trim() ||
        session.startedForCourse.trim() ||
        null;
    const resolvedCourseInput =
        prevLink.confirmedCourseInput ??
        (courseRec && isCourseLengthValid(courseRec.textoOriginal)
            ? courseRec.textoOriginal
            : null);

    const nowIso = new Date().toISOString();
    const optionBaseSlice: EditheConfirmedOptionBaseSlice = {
        descricaoVariacao: matched.descricaoVariacao,
        problemaPesquisa: matched.problema,
        objetivoGeral: matched.objetivoGeral,
        objetivosEspecificos: [...matched.objetivosEspecificos],
        preservaElementosOriginais: Boolean(matched.preservaElementosOriginais)
    };
    const optionBaseFp = computeBaseFingerprint(optionBaseSlice);
    const optionFullFp = computeResearchOptionFingerprint({
        id: matched.id,
        titulo: matched.titulo,
        problema: matched.problema,
        objetivoGeral: matched.objetivoGeral,
        objetivosEspecificos: matched.objetivosEspecificos,
        originBaseFingerprint: matched.originBaseFingerprint
    });

    const snapshot: EditheConfirmedOptionSnapshot = {
        optionId: matched.id,
        titulo: matched.titulo,
        descricaoVariacao: matched.descricaoVariacao,
        problema: matched.problema,
        objetivoGeral: matched.objetivoGeral,
        objetivosEspecificos: [...matched.objetivosEspecificos],
        originTemaETitle: session.consolidatedBase.temaDelimitado,
        originBaseFingerprint: originTemaEFp,
        originThemesFingerprint: matched.originThemesFingerprint || '',
        preservaElementosOriginais: Boolean(matched.preservaElementosOriginais),
        confirmedAt: nowIso
    };

    session.provisionalOptionId = matched.id;
    session.confirmedOptionFrom10 = snapshot;
    session.selectedThemeFrom10 = matched.titulo;
    session.rechoiceInProgress = false;
    session.rechoiceUsed = Boolean(session.rechoiceUsed || prevLink.rechoiceUsed);
    session.definitiveAcceptance = {
        accepted: true,
        declarationChecked: true,
        acceptedAt: nowIso,
        optionId: matched.id
    };
    state.theme = matched.titulo;

    const keepIncompatibleAudit =
        prevLink.auditIncompatibleFingerprint &&
        prevLink.auditIncompatibleFingerprint === optionBaseFp
            ? prevLink.auditIncompatibleFingerprint
            : null;

    state.editheLink = {
        version: 1,
        journeyActive: true,
        confirmedCourse: resolvedCourse,
        confirmedCourseInput: resolvedCourseInput,
        confirmedTheme: matched.titulo,
        confirmedBaseFingerprint: optionBaseFp,
        confirmedAt: nowIso,
        legacyUnverifiedBase: false,
        auditIncompatibleFingerprint: keepIncompatibleAudit,
        auditIncompatibleFeedback: keepIncompatibleAudit ? prevLink.auditIncompatibleFeedback : null,
        originTemaETitle: session.consolidatedBase.temaDelimitado || null,
        originTemaEBaseFingerprint: originTemaEFp,
        provisionalOptionId: matched.id,
        confirmedOptionId: matched.id,
        confirmedOptionFingerprint: optionFullFp,
        confirmedOptionBase: optionBaseSlice,
        rechoiceUsed: Boolean(session.rechoiceUsed),
        rechoiceInProgress: false,
        courseCorrectionUsed: Boolean(session.courseCorrectionUsed || prevLink.courseCorrectionUsed),
        stepBackUsed: Boolean(session.stepBackUsed || prevLink.stepBackUsed),
        stepBackUsedMap: { ...(prevLink.stepBackUsedMap || {}), ...(session.stepBackUsedMap || {}) },
        definitiveAccepted: true,
        definitiveDeclarationChecked: true,
        definitiveAcceptedAt: nowIso
    };

    return evaluateEditheLink(state);
}

function extractOrderedLegacySpecificObjectives(
    specificRecords: EditheRecordItem[],
    normText: (s: string) => string
): string[] | null {
    if (specificRecords.length === 0) return null;

    const allConfirmedAndNonEmpty = specificRecords.every(
        r =>
            r.situacao === 'Confirmado pelo aluno' &&
            Boolean(r.confirmadoAluno && r.confirmadoAluno.trim())
    );
    if (!allConfirmedAndNonEmpty) return null;

    if (specificRecords.length === 1) {
        const raw = specificRecords[0].confirmadoAluno.trim();
        if (!raw) return null;

        if (raw.startsWith('[') && raw.endsWith(']')) {
            try {
                const parsed = JSON.parse(raw);
                if (
                    !Array.isArray(parsed) ||
                    parsed.length === 0 ||
                    !parsed.every(item => typeof item === 'string' && item.trim().length > 0)
                ) {
                    return null;
                }
                return parsed.map(item => normText(item));
            } catch {
                return null;
            }
        }

        if (/\r?\n/.test(raw)) {
            const lines = raw
                .split(/\r?\n/)
                .map(line => line.trim())
                .filter(line => line.length > 0);
            if (lines.length === 0) return null;

            const allSequentialNumbered = lines.every((line, idx) =>
                new RegExp(`^${idx + 1}[.)]\\s+`).test(line)
            );
            const anyNumbered = lines.some(line => /^\d+[.)]\s+/.test(line));
            if (anyNumbered && !allSequentialNumbered) {
                return null;
            }

            const allBulleted = lines.every(line => /^[-•*]\s+/.test(line));
            const cleaned = lines.map((line, idx) => {
                if (allSequentialNumbered) {
                    return line.replace(new RegExp(`^${idx + 1}[.)]\\s+`), '');
                }
                if (allBulleted) {
                    return line.replace(/^[-•*]\s+/, '');
                }
                return line;
            });

            const normalizedLines = cleaned.map(normText);
            return normalizedLines.some(item => item.length === 0) ? null : normalizedLines;
        }

        if (raw.includes(';')) {
            const parts = raw.split(';').map(normText);
            if (parts.some(part => part.length === 0)) {
                return null;
            }
            return parts;
        }

        return [normText(raw)];
    }

    // Múltiplos registros individuais: exige 1 objetivo integral por registro e numeração sequencial se houver índice no rótulo
    const extracted: string[] = [];
    for (let idx = 0; idx < specificRecords.length; idx++) {
        const rec = specificRecords[idx];
        const rawVal = rec.confirmadoAluno.trim();
        if (!rawVal || rawVal.includes(';') || /\r?\n/.test(rawVal)) {
            return null;
        }
        const key = normalizeRecordKey(rec.item);
        const explicitIndexMatch = key.match(/\b(\d+)\b/);
        if (explicitIndexMatch && Number(explicitIndexMatch[1]) !== idx + 1) {
            return null;
        }
        extracted.push(normText(rawVal));
    }
    return extracted;
}

/**
 * Verifica correspondência histórica integral e ordenada em dados legados (anteriores à existência de editheLink).
 * Condição 3 / DIV-001.A: Nunca presume confirmação histórica sem correspondência integral e ordenada
 * nos registros; quando os registros antigos não permitirem essa comprovação, encaminha à revisão.
 */
export function hasVerifiableLegacyBaseCorrespondence(session: EditheSessionState): boolean {
    if (!session.baseConfirmedByStudent) return false;
    if (session.currentStep !== 'CONFIRMED') return false;
    if (session.pendingVerification?.awaitingConfirmation) return false;
    if (!isConsolidatedBaseComplete(session.consolidatedBase)) return false;
    if (!Array.isArray(session.records) || session.records.length === 0) return false;

    const hasPendingProposal = session.records.some(
        r => r.situacao === 'Proposto pela EDITHE'
    );
    if (hasPendingProposal) return false;

    const normText = (s: string) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
    const targetProblema = normText(session.consolidatedBase.problemaPesquisa);
    const targetObjGeral = normText(session.consolidatedBase.objetivoGeral);
    const targetSpecifics = session.consolidatedBase.objetivosEspecificos.map(normText);

    const problemaRecords = session.records.filter(r => {
        const k = normalizeRecordKey(r.item);
        return k.includes('problema') || k.includes('pergunta');
    });
    if (
        problemaRecords.length === 0 ||
        problemaRecords.some(r => r.situacao !== 'Confirmado pelo aluno' || !r.confirmadoAluno?.trim())
    ) {
        return false;
    }
    const latestProblema = problemaRecords[problemaRecords.length - 1];
    if (normText(latestProblema.confirmadoAluno) !== targetProblema) {
        return false;
    }

    const objGeralRecords = session.records.filter(r => {
        const k = normalizeRecordKey(r.item);
        return k.includes('objetivo geral');
    });
    if (
        objGeralRecords.length === 0 ||
        objGeralRecords.some(r => r.situacao !== 'Confirmado pelo aluno' || !r.confirmadoAluno?.trim())
    ) {
        return false;
    }
    const latestObjGeral = objGeralRecords[objGeralRecords.length - 1];
    if (normText(latestObjGeral.confirmadoAluno) !== targetObjGeral) {
        return false;
    }

    const specificRecords = session.records.filter(r => {
        const k = normalizeRecordKey(r.item);
        return k.includes('especific');
    });
    const extractedSpecifics = extractOrderedLegacySpecificObjectives(specificRecords, normText);
    if (!extractedSpecifics || extractedSpecifics.length !== targetSpecifics.length) {
        return false;
    }

    for (let i = 0; i < targetSpecifics.length; i++) {
        if (extractedSpecifics[i] !== targetSpecifics[i]) {
            return false;
        }
    }

    return true;
}

/**
 * Reconcilia estado restaurado de rascunho ou biblioteca.
 * Condição 3: Dados antigos sem correspondência verificável não recebem confirmação presumida
 * e são encaminhados à revisão.
 */
export function reconcileRestoredEditheState(rawState: {
    course?: string;
    theme?: string;
    editheSession?: EditheSessionState | null;
    editheLink?: EditheLinkState | null;
}): EditheLinkState {
    const session = rawState.editheSession || null;
    const rawLink = rawState.editheLink || null;

    if (!hasEditheJourneyTrace(session, rawLink)) {
        return createEmptyEditheLink();
    }

    if (rawLink && rawLink.version === 1) {
        const courseRec = session ? extractConfirmedCourseRecord(session.records) : null;
        const restoredRechoiceUsed = Boolean(rawLink.rechoiceUsed || session?.rechoiceUsed);
        const restoredRechoiceInProgress = Boolean(rawLink.rechoiceInProgress || session?.rechoiceInProgress);
        const restoredCourseCorrectionUsed = Boolean(
            rawLink.courseCorrectionUsed || session?.courseCorrectionUsed
        );
        const restoredStepBackMap: Record<string, boolean> = {
            ...(rawLink.stepBackUsedMap || {}),
            ...(session?.stepBackUsedMap || {})
        };
        const hasStepBackMapEntries = Object.keys(restoredStepBackMap).length > 0;
        const restoredStepBackUsed = session?.currentStep
            ? Boolean(
                  restoredStepBackMap[session.currentStep] ||
                      (!hasStepBackMapEntries && (rawLink.stepBackUsed || session?.stepBackUsed)) ||
                      (session.previousStepSnapshot === null && session?.stepBackUsed)
              )
            : Boolean(rawLink.stepBackUsed || session?.stepBackUsed);
        const restoredDefAccepted = Boolean(
            rawLink.definitiveAccepted &&
            session?.definitiveAcceptance?.accepted &&
            rawLink.confirmedOptionId &&
            session?.confirmedOptionFrom10?.optionId === rawLink.confirmedOptionId
        );
        const restoredDefChecked = Boolean(
            restoredDefAccepted ||
            (rawLink.definitiveDeclarationChecked && session?.definitiveAcceptance?.declarationChecked)
        );
        const restoredDefAcceptedAt = restoredDefAccepted
            ? (rawLink.definitiveAcceptedAt || session?.definitiveAcceptance?.acceptedAt || rawLink.confirmedAt || null)
            : null;

        if (session) {
            session.rechoiceUsed = restoredRechoiceUsed;
            session.rechoiceInProgress = restoredRechoiceInProgress;
            session.courseCorrectionUsed = restoredCourseCorrectionUsed;
            session.stepBackUsed = restoredStepBackUsed;
            session.stepBackUsedMap = restoredStepBackMap;
            session.definitiveAcceptance = {
                accepted: restoredDefAccepted,
                declarationChecked: restoredDefChecked,
                acceptedAt: restoredDefAcceptedAt,
                optionId: restoredDefAccepted
                    ? (rawLink.confirmedOptionId || session.confirmedOptionFrom10?.optionId || null)
                    : (session.provisionalOptionId || rawLink.provisionalOptionId || null)
            };
        }

        return {
            version: 1,
            journeyActive: true,
            confirmedCourse: rawLink.confirmedCourse ? String(rawLink.confirmedCourse).trim() : null,
            confirmedCourseInput:
                rawLink.confirmedCourseInput !== undefined && rawLink.confirmedCourseInput !== null
                    ? String(rawLink.confirmedCourseInput)
                    : courseRec && isCourseLengthValid(courseRec.textoOriginal)
                    ? courseRec.textoOriginal
                    : null,
            confirmedTheme: rawLink.confirmedTheme ? String(rawLink.confirmedTheme).trim() : null,
            confirmedBaseFingerprint: rawLink.confirmedBaseFingerprint
                ? String(rawLink.confirmedBaseFingerprint)
                : null,
            confirmedAt: rawLink.confirmedAt || null,
            legacyUnverifiedBase: Boolean(rawLink.legacyUnverifiedBase),
            auditIncompatibleFingerprint: rawLink.auditIncompatibleFingerprint || null,
            auditIncompatibleFeedback: rawLink.auditIncompatibleFeedback || null,
            originTemaETitle: rawLink.originTemaETitle ? String(rawLink.originTemaETitle) : null,
            originTemaEBaseFingerprint: rawLink.originTemaEBaseFingerprint
                ? String(rawLink.originTemaEBaseFingerprint)
                : null,
            provisionalOptionId: rawLink.provisionalOptionId
                ? String(rawLink.provisionalOptionId)
                : null,
            confirmedOptionId: rawLink.confirmedOptionId ? String(rawLink.confirmedOptionId) : null,
            confirmedOptionFingerprint: rawLink.confirmedOptionFingerprint
                ? String(rawLink.confirmedOptionFingerprint)
                : null,
            confirmedOptionBase: rawLink.confirmedOptionBase
                ? {
                      descricaoVariacao: String(rawLink.confirmedOptionBase.descricaoVariacao ?? ''),
                      problemaPesquisa: String(rawLink.confirmedOptionBase.problemaPesquisa ?? ''),
                      objetivoGeral: String(rawLink.confirmedOptionBase.objetivoGeral ?? ''),
                      objetivosEspecificos: Array.isArray(
                          rawLink.confirmedOptionBase.objetivosEspecificos
                      )
                          ? rawLink.confirmedOptionBase.objetivosEspecificos.map(o => String(o ?? ''))
                          : [],
                      preservaElementosOriginais: Boolean(
                          rawLink.confirmedOptionBase.preservaElementosOriginais
                      )
                  }
                : null,
            rechoiceUsed: restoredRechoiceUsed,
            rechoiceInProgress: restoredRechoiceInProgress,
            courseCorrectionUsed: restoredCourseCorrectionUsed,
            stepBackUsed: restoredStepBackUsed,
            stepBackUsedMap: restoredStepBackMap,
            definitiveAccepted: restoredDefAccepted,
            definitiveDeclarationChecked: restoredDefChecked,
            definitiveAcceptedAt: restoredDefAcceptedAt
        };
    }

    // Restauração de dados antigos (sem editheLink salvo)
    const currentCourse = String(rawState.course || '').trim();
    const currentTheme = String(rawState.theme || '').trim();

    const courseRec = session ? extractConfirmedCourseRecord(session.records) : null;
    const recordConfirmedCourse = courseRec?.resolvedCourse || null;
    const matchesDirect =
        isCourseLengthValid(recordConfirmedCourse) &&
        isCourseLengthValid(currentCourse) &&
        normalizeComparableCourse(recordConfirmedCourse) === normalizeComparableCourse(currentCourse);
    const matchesAcronym = Boolean(
        courseRec &&
            isCourseLengthValid(recordConfirmedCourse) &&
            isCourseLengthValid(currentCourse) &&
            isCourseAcronymLink(courseRec.textoOriginal, recordConfirmedCourse) &&
            normalizeComparableCourse(courseRec.textoOriginal) ===
                normalizeComparableCourse(currentCourse)
    );
    const verifiedCourse = matchesDirect || matchesAcronym ? recordConfirmedCourse : null;
    const verifiedCourseInput = matchesAcronym && courseRec ? courseRec.textoOriginal : null;

    const hasComplete10 = hasCompleteResearchOptionsInSession(session);
    const verifiedTheme =
        !hasComplete10 &&
        session &&
        currentTheme &&
        session.selectedThemeFrom10 &&
        session.selectedThemeFrom10.trim() === currentTheme &&
        Array.isArray(session.generatedThemes10) &&
        session.generatedThemes10.some(t => t && String(t.titulo || '').trim() === currentTheme)
            ? currentTheme
            : null;

    const baseVerifiable = session ? hasVerifiableLegacyBaseCorrespondence(session) : false;
    const legacyTemaEFp =
        baseVerifiable && session ? computeBaseFingerprint(session.consolidatedBase) : null;

    return {
        version: 1,
        journeyActive: true,
        confirmedCourse: verifiedCourse,
        confirmedCourseInput: verifiedCourseInput,
        confirmedTheme: verifiedTheme,
        confirmedBaseFingerprint: legacyTemaEFp,
        confirmedAt: null,
        legacyUnverifiedBase: !baseVerifiable,
        auditIncompatibleFingerprint: null,
        auditIncompatibleFeedback: null,
        originTemaETitle: session?.consolidatedBase?.temaDelimitado || null,
        originTemaEBaseFingerprint: legacyTemaEFp,
        provisionalOptionId: session?.provisionalOptionId ?? null,
        confirmedOptionId: null,
        confirmedOptionFingerprint: null,
        confirmedOptionBase: null,
        rechoiceUsed: Boolean(session?.rechoiceUsed),
        rechoiceInProgress: Boolean(session?.rechoiceInProgress),
        courseCorrectionUsed: Boolean(session?.courseCorrectionUsed),
        stepBackUsed: Boolean(session?.stepBackUsed),
        stepBackUsedMap: { ...(session?.stepBackUsedMap || {}) },
        definitiveAccepted: false,
        definitiveDeclarationChecked: false,
        definitiveAcceptedAt: null
    };
}

function describePendency(
    code: EdithePendencyCode,
    state: {
        course?: string;
        theme?: string;
        editheSession?: EditheSessionState | null;
        editheLink?: EditheLinkState | null;
    }
): string {
    const link = state.editheLink;
    const session = state.editheSession;
    switch (code) {
        case 'BASE_LEGADO_SEM_CORRESPONDENCIA':
            return 'Os dados restaurados não possuem correspondência histórica verificável de confirmação na EDITHE; revise e confirme a base antes de processar.';
        case 'BASE_NAO_CONFIRMADA':
            return 'A base inicial de pesquisa (Tema-E) na EDITHE ainda não recebeu confirmação final no Passo I.';
        case 'BASE_INCOMPLETA':
            return 'A base de pesquisa está incompleta (problema, objetivo geral ou objetivos específicos ausentes/em branco).';
        case 'BASE_ALTERADA_SEM_CONFIRMACAO':
            return 'A base consolidada (problema ou objetivos) sofreu alteração após a última confirmação e precisa ser reconfirmada na EDITHE.';
        case 'OPCAO_NAO_CONFIRMADA': {
            const provId = session?.provisionalOptionId || link?.provisionalOptionId;
            return provId
                ? `A opção ${provId} está selecionada para revisão. Leia integralmente a base, marque a declaração de leitura e clique em "${DEFINITIVE_CONFIRM_BUTTON_LABEL}" antes de processar.`
                : 'As opções de pesquisa foram geradas a partir do Tema-E, mas nenhuma opção foi escolhida e confirmada definitivamente.';
        }
        case 'ACEITE_DEFINITIVO_PENDENTE':
            return `Marque a declaração de leitura integral e clique em "${DEFINITIVE_CONFIRM_BUTTON_LABEL}" antes de processar a estrutura.`;
        case 'ELEMENTOS_OPCAO_ALTERADOS_SEM_CONFIRMACAO':
            return `Os elementos metodológicos (título, problema ou objetivos) da opção ${link?.confirmedOptionId || ''} foram alterados após a confirmação e exigem nova confirmação antes do processamento.`;
        case 'CURSO_DIVERGENTE':
            if (!isCourseLengthValid(state.course)) {
                return link?.confirmedCourse
                    ? `${COURSE_MIN_LENGTH_MESSAGE} O curso/disciplina atual ("${state.course || ''}") também diverge do curso confirmado na EDITHE ("${link.confirmedCourse}").`
                    : COURSE_MIN_LENGTH_MESSAGE;
            }
            return link?.confirmedCourse
                ? `O curso/disciplina atual ("${state.course || ''}") diverge do curso confirmado na EDITHE ("${link.confirmedCourse}").`
                : 'O curso/disciplina atual ainda não possui confirmação correspondente na EDITHE.';
        case 'TITULO_NAO_SELECIONADO':
            return 'Nenhum título/tema foi selecionado ou confirmado para esta pesquisa.';
        case 'TITULO_EDITADO_PENDENTE_CONFIRMACAO':
            return link?.confirmedTheme
                ? `O título atual no Módulo 2 foi editado em relação ao título confirmado ("${link.confirmedTheme}"). Confirme se representa a mesma pesquisa ou revise o escopo na EDITHE.`
                : 'O título preenchido no Módulo 2 ainda não foi vinculado/confirmado para a base da EDITHE.';
        case 'AUDITORIA_MATRIZ_INCOMPATIVEL':
            return link?.auditIncompatibleFeedback
                ? `Incompatibilidade estrutural apontada pela auditoria na matriz confirmada: ${link.auditIncompatibleFeedback}`
                : 'A matriz confirmada apresentou incompatibilidade estrutural na auditoria e requer ajuste na EDITHE.';
    }
}

function resolveActiveMethodologicalBaseForEvaluation(
    session?: EditheSessionState | null,
    link?: EditheLinkState | null
): {
    usingOptionFlow: boolean;
    originTemaEFingerprint: string;
    activeBase: Pick<
        EditheConsolidatedBase,
        'problemaPesquisa' | 'objetivoGeral' | 'objetivosEspecificos'
    > | null;
    activeBaseFingerprint: string;
} {
    const originTemaEFingerprint = computeBaseFingerprint(session?.consolidatedBase);
    const usingOptionFlow =
        hasCompleteResearchOptionsInSession(session) ||
        Boolean(session?.provisionalOptionId) ||
        Boolean(session?.confirmedOptionFrom10) ||
        Boolean(link?.confirmedOptionId) ||
        Boolean(link?.provisionalOptionId);

    if (!usingOptionFlow) {
        return {
            usingOptionFlow: false,
            originTemaEFingerprint,
            activeBase: session?.consolidatedBase ?? null,
            activeBaseFingerprint: originTemaEFingerprint
        };
    }

    const snap = session?.confirmedOptionFrom10;
    if (snap) {
        const optionSlice = {
            problemaPesquisa: snap.problema,
            objetivoGeral: snap.objetivoGeral,
            objetivosEspecificos: Array.isArray(snap.objetivosEspecificos)
                ? snap.objetivosEspecificos
                : []
        };
        return {
            usingOptionFlow: true,
            originTemaEFingerprint,
            activeBase: optionSlice,
            activeBaseFingerprint: computeBaseFingerprint(optionSlice)
        };
    }

    if (link?.confirmedOptionBase) {
        return {
            usingOptionFlow: true,
            originTemaEFingerprint,
            activeBase: link.confirmedOptionBase,
            activeBaseFingerprint: computeBaseFingerprint(link.confirmedOptionBase)
        };
    }

    return {
        usingOptionFlow: true,
        originTemaEFingerprint,
        activeBase: null,
        activeBaseFingerprint: originTemaEFingerprint
    };
}

/**
 * Avaliador composto puro de todas as condições de sincronização (DIV-001 + DIV-002).
 * - Preserva o Tema-E original em `session.consolidatedBase`;
 * - Distingue seleção provisória (`provisionalOptionId`) de confirmação final (`confirmedOptionId`);
 * - Detecta qualquer alteração posterior nos elementos metodológicos da opção ou do Tema-E.
 */
export function evaluateEditheLink(state: {
    course: string;
    theme: string;
    editheSession: EditheSessionState;
    editheLink?: EditheLinkState | null;
}): EditheLinkEvaluation {
    const session = state.editheSession;
    const link = state.editheLink || null;
    const resolved = resolveActiveMethodologicalBaseForEvaluation(session, link);

    if (!hasEditheJourneyTrace(session, link)) {
        return {
            mode: 'CAMINHO_DIRETO',
            isSynchronized: false,
            journeyActive: false,
            pendingReasons: [],
            pendingDescriptions: [],
            currentBaseFingerprint: resolved.activeBaseFingerprint,
            originTemaEBaseFingerprint: resolved.originTemaEFingerprint,
            activeOptionId: null,
            provisionalOptionId: null,
            canConfirmEditedTitleInline: false,
            canRestoreConfirmedCourseInline: false
        };
    }

    const pendingReasons: EdithePendencyCode[] = [];
    const pushUniqueReason = (code: EdithePendencyCode) => {
        if (!pendingReasons.includes(code)) {
            pendingReasons.push(code);
        }
    };

    if (link?.legacyUnverifiedBase) {
        pushUniqueReason('BASE_LEGADO_SEM_CORRESPONDENCIA');
    }

    if (!isConsolidatedBaseComplete(session?.consolidatedBase)) {
        pushUniqueReason('BASE_INCOMPLETA');
    }

    const expectedOriginFp = link?.originTemaEBaseFingerprint ||
        (!resolved.usingOptionFlow ? link?.confirmedBaseFingerprint ?? null : null);

    if (
        !session?.baseConfirmedByStudent ||
        Boolean(session?.pendingVerification?.awaitingConfirmation) ||
        (!link?.confirmedBaseFingerprint && !expectedOriginFp && !link?.legacyUnverifiedBase)
    ) {
        pushUniqueReason('BASE_NAO_CONFIRMADA');
    }

    // Verifica integridade do Tema-E de origem
    if (expectedOriginFp && resolved.originTemaEFingerprint !== expectedOriginFp) {
        pushUniqueReason('BASE_ALTERADA_SEM_CONFIRMACAO');
    }

    const activeProvisionalId =
        session?.provisionalOptionId ?? link?.provisionalOptionId ?? null;
    const activeConfirmedOptionId = link?.confirmedOptionId ?? null;

    if (resolved.usingOptionFlow) {
        if (
            !activeConfirmedOptionId ||
            !session?.confirmedOptionFrom10 ||
            session.confirmedOptionFrom10.optionId !== activeConfirmedOptionId ||
            (activeProvisionalId !== null && activeProvisionalId !== activeConfirmedOptionId)
        ) {
            pushUniqueReason('OPCAO_NAO_CONFIRMADA');
        } else {
            if (
                session.definitiveAcceptance?.accepted !== true ||
                session.definitiveAcceptance?.declarationChecked !== true ||
                link?.definitiveAccepted !== true ||
                link?.definitiveDeclarationChecked !== true
            ) {
                pushUniqueReason('ACEITE_DEFINITIVO_PENDENTE');
            }
            const snap = session.confirmedOptionFrom10;
            const snapBase = {
                problemaPesquisa: snap.problema,
                objetivoGeral: snap.objetivoGeral,
                objetivosEspecificos: snap.objetivosEspecificos
            };
            if (!isConsolidatedBaseComplete(snapBase as EditheConsolidatedBase)) {
                pushUniqueReason('BASE_INCOMPLETA');
            }
            if (snap.originBaseFingerprint !== resolved.originTemaEFingerprint) {
                pushUniqueReason('BASE_ALTERADA_SEM_CONFIRMACAO');
            }

            const currentSnapBaseFp = computeBaseFingerprint(snapBase);
            if (!link?.confirmedBaseFingerprint || currentSnapBaseFp !== link.confirmedBaseFingerprint) {
                pushUniqueReason('ELEMENTOS_OPCAO_ALTERADOS_SEM_CONFIRMACAO');
            }

            const currentSnapFullFp = computeResearchOptionFingerprint({
                id: snap.optionId,
                titulo: snap.titulo,
                problema: snap.problema,
                objetivoGeral: snap.objetivoGeral,
                objetivosEspecificos: snap.objetivosEspecificos,
                originBaseFingerprint: snap.originBaseFingerprint
            });
            if (
                link?.confirmedOptionFingerprint &&
                currentSnapFullFp !== link.confirmedOptionFingerprint
            ) {
                pushUniqueReason('ELEMENTOS_OPCAO_ALTERADOS_SEM_CONFIRMACAO');
            }

            // Se a lista de 10 opções continuar presente na sessão, verifica também se o item correspondente não sofreu edição sem reconfirmação
            if (Array.isArray(session.generatedThemes10) && session.generatedThemes10.length > 0) {
                const matchingInList = session.generatedThemes10.find(
                    item => item && item.id === activeConfirmedOptionId
                );
                if (!matchingInList || !isCompleteResearchOption(matchingInList)) {
                    pushUniqueReason('ELEMENTOS_OPCAO_ALTERADOS_SEM_CONFIRMACAO');
                } else {
                    const listFullFp = computeResearchOptionFingerprint({
                        id: matchingInList.id,
                        titulo: matchingInList.titulo,
                        problema: matchingInList.problema,
                        objetivoGeral: matchingInList.objetivoGeral,
                        objetivosEspecificos: matchingInList.objetivosEspecificos,
                        originBaseFingerprint: matchingInList.originBaseFingerprint
                    });
                    if (
                        link?.confirmedOptionFingerprint &&
                        listFullFp !== link.confirmedOptionFingerprint
                    ) {
                        pushUniqueReason('ELEMENTOS_OPCAO_ALTERADOS_SEM_CONFIRMACAO');
                    }
                }
            }
        }
    } else {
        if (link?.confirmedBaseFingerprint && resolved.originTemaEFingerprint !== link.confirmedBaseFingerprint) {
            pushUniqueReason('BASE_ALTERADA_SEM_CONFIRMACAO');
        }
    }

    if (
        !isCourseLengthValid(link?.confirmedCourse) ||
        !isCourseSynchronizedWithConfirmation(state.course, session, link)
    ) {
        pushUniqueReason('CURSO_DIVERGENTE');
    }

    const trimmedTheme = String(state.theme || '').trim();
    if (!trimmedTheme) {
        pushUniqueReason('TITULO_NAO_SELECIONADO');
    } else if (
        !pendingReasons.includes('OPCAO_NAO_CONFIRMADA') &&
        !pendingReasons.includes('ACEITE_DEFINITIVO_PENDENTE') &&
        (!link?.confirmedTheme || link.confirmedTheme.trim() !== trimmedTheme)
    ) {
        pushUniqueReason('TITULO_EDITADO_PENDENTE_CONFIRMACAO');
    }

    if (
        link?.auditIncompatibleFingerprint &&
        link?.confirmedBaseFingerprint &&
        link.auditIncompatibleFingerprint === link.confirmedBaseFingerprint
    ) {
        pushUniqueReason('AUDITORIA_MATRIZ_INCOMPATIVEL');
    }

    const isSynchronized = pendingReasons.length === 0;
    const isDefAccepted = Boolean(session?.definitiveAcceptance?.accepted && link?.definitiveAccepted);
    const canConfirmEditedTitleInline =
        !isDefAccepted &&
        pendingReasons.includes('TITULO_EDITADO_PENDENTE_CONFIRMACAO') &&
        !pendingReasons.includes('OPCAO_NAO_CONFIRMADA') &&
        !pendingReasons.includes('ACEITE_DEFINITIVO_PENDENTE') &&
        !pendingReasons.includes('ELEMENTOS_OPCAO_ALTERADOS_SEM_CONFIRMACAO') &&
        isConstitutionalTitleValid(trimmedTheme);
    const canRestoreConfirmedCourseInline =
        pendingReasons.includes('CURSO_DIVERGENTE') &&
        isCourseLengthValid(link?.confirmedCourse);

    return {
        mode: isSynchronized ? 'EDITHE_SINCRONIZADO' : 'EDITHE_REVISAO',
        isSynchronized,
        journeyActive: true,
        pendingReasons,
        pendingDescriptions: pendingReasons.map(code => describePendency(code, state)),
        currentBaseFingerprint: resolved.activeBaseFingerprint,
        originTemaEBaseFingerprint: resolved.originTemaEFingerprint,
        activeOptionId: activeConfirmedOptionId,
        provisionalOptionId: activeProvisionalId,
        canConfirmEditedTitleInline,
        canRestoreConfirmedCourseInline
    };
}

/**
 * Confirma que o título editado no Módulo 2 mantém a mesma pesquisa já confirmada (do Tema-E ou da opção confirmada).
 * Condição 1: Resolve APENAS a pendência do título (confirmedTheme), mantendo intactas quaisquer
 * outras pendências existentes (curso, base/opção incompleta ou alterada, opção não confirmada, legado ou auditoria).
 */
export function confirmEditedTitleSameResearch(state: {
    course: string;
    theme: string;
    editheSession: EditheSessionState;
    editheLink?: EditheLinkState | null;
}): EditheLinkEvaluation {
    if (state.editheSession?.definitiveAcceptance?.accepted || state.editheLink?.definitiveAccepted) {
        return evaluateEditheLink(state);
    }
    const trimmedTheme = String(state.theme || '').trim();
    if (!trimmedTheme || !isConstitutionalTitleValid(trimmedTheme)) {
        return evaluateEditheLink(state);
    }

    const prevLink = state.editheLink ? { ...state.editheLink } : createEmptyEditheLink();
    const previousTitle =
        prevLink.confirmedTheme ||
        state.editheSession.selectedThemeFrom10 ||
        state.editheSession.consolidatedBase.temaDelimitado ||
        '—';

    let nextOptionFp = prevLink.confirmedOptionFingerprint ?? null;
    if (
        prevLink.confirmedOptionId &&
        state.editheSession.confirmedOptionFrom10 &&
        state.editheSession.confirmedOptionFrom10.optionId === prevLink.confirmedOptionId
    ) {
        state.editheSession.confirmedOptionFrom10 = {
            ...state.editheSession.confirmedOptionFrom10,
            titulo: trimmedTheme
        };
        if (Array.isArray(state.editheSession.generatedThemes10)) {
            const optInList = state.editheSession.generatedThemes10.find(
                o => o && o.id === prevLink.confirmedOptionId
            );
            if (optInList) {
                optInList.titulo = trimmedTheme;
            }
        }
        nextOptionFp = computeResearchOptionFingerprint({
            id: state.editheSession.confirmedOptionFrom10.optionId,
            titulo: trimmedTheme,
            problema: state.editheSession.confirmedOptionFrom10.problema,
            objetivoGeral: state.editheSession.confirmedOptionFrom10.objetivoGeral,
            objetivosEspecificos: state.editheSession.confirmedOptionFrom10.objetivosEspecificos,
            originBaseFingerprint: state.editheSession.confirmedOptionFrom10.originBaseFingerprint
        });
    }

    state.editheLink = {
        ...prevLink,
        version: 1,
        journeyActive: true,
        confirmedTheme: trimmedTheme,
        confirmedOptionFingerprint: nextOptionFp
    };
    state.editheSession.selectedThemeFrom10 = trimmedTheme;

    if (!prevLink.confirmedOptionId && Array.isArray(state.editheSession.records)) {
        state.editheSession.records.push({
            item: 'Título final ajustado (mesma pesquisa)',
            textoOriginal: previousTitle,
            propostaEdithe: 'Manutenção literal do problema e objetivos confirmados na EDITHE',
            confirmadoAluno: trimmedTheme,
            proposta: trimmedTheme,
            situacao: 'Confirmado pelo aluno'
        });
    }

    return evaluateEditheLink(state);
}

/**
 * Restaura apenas o curso confirmado anteriormente na EDITHE (caso editado por engano),
 * sem apagar nenhuma outra pendência existente (Condição 1).
 */
export function restoreConfirmedCourseInline(state: {
    course: string;
    theme: string;
    editheSession: EditheSessionState;
    editheLink?: EditheLinkState | null;
}): EditheLinkEvaluation {
    if (
        state.editheLink?.confirmedCourseInput &&
        isCourseAcronymLink(state.editheLink.confirmedCourseInput, state.editheLink.confirmedCourse)
    ) {
        state.course = state.editheLink.confirmedCourseInput;
    } else if (
        state.editheLink?.confirmedCourse &&
        isCourseLengthValid(state.editheLink.confirmedCourse)
    ) {
        state.course = state.editheLink.confirmedCourse;
    }
    return evaluateEditheLink(state);
}

/**
 * Reabre a jornada da EDITHE em modo de revisão (Passo I) preservando 100% da base consolidada,
 * do histórico de mensagens, das 3 camadas de registros e das 10 opções geradas.
 */
export function prepareEditheSessionForReview(
    session: EditheSessionState,
    link: EditheLinkState | null | undefined,
    pendingDescriptions: string[]
): { session: EditheSessionState; link: EditheLinkState } {
    const prevLink = link ? { ...link } : createEmptyEditheLink();
    if (session.definitiveAcceptance?.accepted || prevLink.definitiveAccepted) {
        return { session, link: prevLink };
    }
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const summaryText =
        pendingDescriptions.length > 0
            ? pendingDescriptions.map((d, idx) => `${idx + 1}. ${d}`).join('\n')
            : 'Revise e confirme os itens da sua base antes de processar o sumário.';

    const updatedSession: EditheSessionState = {
        ...session,
        active: true,
        paused: false,
        currentStep: 'I',
        stepLabel: '07 · Revisão da Base (Ajuste antes do Sumário)',
        pathwayBadge: 'Revisão solicitada',
        centralHeadline: 'Vamos revisar e confirmar sua base de pesquisa antes de gerar o sumário?',
        centralHelper:
            'Sua base e todo o histórico foram preservados. Confira os pontos pendentes abaixo, ajuste o que mudou ou confirme novamente a base.',
        centralProposal: null,
        uiMode: 'review_table',
        baseConfirmedByStudent: false,
        activeField: {
            id: 'central_response_field',
            label: 'O que você deseja ajustar ou confirmar?',
            placeholder: 'Descreva o ajuste desejado ou clique em Confirmar Base...',
            value: ''
        },
        messages: [
            ...(Array.isArray(session.messages) ? session.messages : []),
            {
                role: 'edithe',
                text: `Identificamos pontos que precisam da sua revisão antes de processar o sumário (mantive todo o nosso histórico e base intactos):\n\n${summaryText}\n\nVocê pode me dizer o que deseja ajustar ou confirmar a base na tabela de revisão.`,
                simulatedAction: 'Exibir tabela de revisão (Passo I) preservando a base construída.',
                timestamp: now
            }
        ]
    };

    const updatedLink: EditheLinkState = {
        ...prevLink,
        version: 1,
        journeyActive: true,
        confirmedBaseFingerprint: null,
        originTemaEBaseFingerprint: null,
        confirmedOptionId: null,
        confirmedOptionFingerprint: null,
        confirmedOptionBase: null,
        legacyUnverifiedBase: false
    };

    return { session: updatedSession, link: updatedLink };
}

/**
 * Guarda de avanço do botão principal (DIV-001.B + DIV-002):
 * Impede que o botão avance para a Etapa 2 usando flags (`sumarioReady` / `structureValidated`)
 * remanescentes de uma execução anterior quando houver revisão pendente na EDITHE ou quando
 * a matriz ativa não corresponder exatamente à versão atual confirmada da pesquisa.
 */
export function canAdvanceWithValidatedSummary(state: AppPipelineStateSlice): boolean {
    if (!state.sumarioReady || !state.structureValidated || !String(state.sumario || '').trim()) {
        return false;
    }

    const linkEval = evaluateEditheLink(state);
    if (linkEval.mode === 'EDITHE_REVISAO') {
        return false;
    }

    const isLegacyTestShortcut =
        linkEval.mode === 'CAMINHO_DIRETO' &&
        String(state.theme || '').toUpperCase() === 'TESTE';
    if (!isLegacyTestShortcut && !isCourseLengthValid(state.course)) {
        return false;
    }

    if (linkEval.mode === 'EDITHE_SINCRONIZADO') {
        if (state.matrizOrigem !== 'EDITHE_CONFIRMADA' || !state.matrizAtiva) {
            return false;
        }
        const activeMatrizFp = computeBaseFingerprint({
            problemaPesquisa: state.matrizAtiva.problema,
            objetivoGeral: state.matrizAtiva.objetivo_geral,
            objetivosEspecificos: state.matrizAtiva.objetivos_especificos
        });
        if (activeMatrizFp !== linkEval.currentBaseFingerprint) {
            return false;
        }
        if (String(state.matrizAtiva.tema || '').trim() !== String(state.theme || '').trim()) {
            return false;
        }
    }

    return true;
}

/**
 * Pipeline unificado de processamento da estrutura do sumário (DIV-001 + DIV-002).
 * Implementa os 3 ramos estritos:
 * - Ramo 1 (EDITHE_SINCRONIZADO): envia ao motor literalmente a base confirmada pelo aluno
 *   (da opção de pesquisa confirmada dentre as 10, mantendo rastreabilidade ao Tema-E, ou do Tema-E
 *   quando em modo direto da EDITHE), com ZERO chamadas a `GenesisAI.generateMatriz`.
 * - Ramo 2 (CAMINHO_DIRETO): fluxo direto sem vínculo com a EDITHE (chama `generateMatriz`).
 * - Ramo 3 (EDITHE_REVISAO): bloqueia substituição silenciosa, preserva histórico e solicita revisão/confirmação.
 */
export async function executeSummaryStructurePipeline(
    state: AppPipelineStateSlice,
    deps: PipelineDependencies
): Promise<PipelineExecutionResult> {
    const runId = (activePipelineRuns.get(state) || 0) + 1;
    activePipelineRuns.set(state, runId);

    const initialEval = evaluateEditheLink(state);

    // Atalho de diagnóstico legado ("TESTE") apenas quando não há jornada da EDITHE ativa
    if (
        initialEval.mode === 'CAMINHO_DIRETO' &&
        String(state.theme || '').toUpperCase() === 'TESTE'
    ) {
        state.sumario =
            "1 INTRODUÇÃO\n2 DESENVOLVIMENTO\n2.1 CONCEITOS\n2.1.1 Histórico\n3 CONCLUSÃO\nREFERÊNCIAS";
        state.sumarioReady = true;
        state.structureValidated = true;
        state.editorContent['Sumário'] = state.sumario;
        return {
            outcome: 'TEST_SHORTCUT',
            mode: 'CAMINHO_DIRETO',
            evaluation: initialEval
        };
    }

    // Ramo 3: Jornada EDITHE iniciada, mas com pendências de confirmação, integridade ou correspondência
    if (initialEval.mode === 'EDITHE_REVISAO') {
        state.sumarioReady = false;
        state.structureValidated = false;
        SystemConfig.log(
            'System',
            'WARN',
            `Processamento retido para revisão/confirmação na EDITHE (${initialEval.pendingReasons.join(', ')}).`
        );
        return {
            outcome: 'BLOCKED_FOR_REVIEW',
            mode: 'EDITHE_REVISAO',
            evaluation: initialEval
        };
    }

    // Revalidação obrigatória de Curso antes da execução do pipeline (incluindo CAMINHO_DIRETO) — AF1-DIV-001
    if (!isCourseLengthValid(state.course)) {
        state.sumarioReady = false;
        state.structureValidated = false;
        SystemConfig.log(
            'System',
            'WARN',
            `Processamento bloqueado (${initialEval.mode}): ${COURSE_MIN_LENGTH_MESSAGE}`
        );
        return {
            outcome: 'INVALID_COURSE',
            mode: initialEval.mode,
            message: COURSE_MIN_LENGTH_MESSAGE,
            evaluation: initialEval
        };
    }

    state.sumarioReady = false;
    state.structureValidated = false;

    const effectiveAcademicCourse =
        initialEval.mode === 'EDITHE_SINCRONIZADO'
            ? resolveEffectiveAcademicCourse(state)
            : String(state.course || '').trim();

    if (!isCourseLengthValid(effectiveAcademicCourse)) {
        state.sumarioReady = false;
        state.structureValidated = false;
        return {
            outcome: 'INVALID_COURSE',
            mode: initialEval.mode,
            message: COURSE_MIN_LENGTH_MESSAGE,
            evaluation: initialEval
        };
    }

    const executionSnapshot = {
        runId,
        mode: initialEval.mode,
        course: String(state.course || ''),
        effectiveAcademicCourse,
        theme: String(state.theme || ''),
        pages: state.pages,
        baseFingerprint: initialEval.currentBaseFingerprint,
        originTemaEBaseFingerprint: initialEval.originTemaEBaseFingerprint,
        confirmedBaseFingerprint: state.editheLink?.confirmedBaseFingerprint ?? null,
        confirmedOptionId: state.editheLink?.confirmedOptionId ?? null,
        confirmedOptionFingerprint: state.editheLink?.confirmedOptionFingerprint ?? null,
        confirmedTheme: state.editheLink?.confirmedTheme ?? null,
        confirmedCourse: state.editheLink?.confirmedCourse ?? null,
        confirmedCourseInput: state.editheLink?.confirmedCourseInput ?? null
    };

    const checkExecutionGuard = (stageLabel: string): PipelineExecutionResult | null => {
        const currentEval = evaluateEditheLink(state);
        const isSupersededRun = activePipelineRuns.get(state) !== executionSnapshot.runId;

        if (currentEval.mode === 'EDITHE_REVISAO') {
            if (!isSupersededRun) {
                state.sumarioReady = false;
                state.structureValidated = false;
            }
            SystemConfig.log(
                'System',
                'WARN',
                `Execução interrompida (${stageLabel}): vínculo entrou em revisão (${currentEval.pendingReasons.join(', ')}).`
            );
            return {
                outcome: 'BLOCKED_FOR_REVIEW',
                mode: 'EDITHE_REVISAO',
                evaluation: currentEval
            };
        }

        const versionChanged =
            isSupersededRun ||
            !isCourseLengthValid(state.course) ||
            currentEval.mode !== executionSnapshot.mode ||
            String(state.course || '') !== executionSnapshot.course ||
            String(state.theme || '') !== executionSnapshot.theme ||
            state.pages !== executionSnapshot.pages ||
            currentEval.currentBaseFingerprint !== executionSnapshot.baseFingerprint ||
            currentEval.originTemaEBaseFingerprint !== executionSnapshot.originTemaEBaseFingerprint ||
            (state.editheLink?.confirmedBaseFingerprint ?? null) !==
                executionSnapshot.confirmedBaseFingerprint ||
            (state.editheLink?.confirmedOptionId ?? null) !== executionSnapshot.confirmedOptionId ||
            (state.editheLink?.confirmedOptionFingerprint ?? null) !==
                executionSnapshot.confirmedOptionFingerprint ||
            (state.editheLink?.confirmedTheme ?? null) !== executionSnapshot.confirmedTheme ||
            (state.editheLink?.confirmedCourse ?? null) !== executionSnapshot.confirmedCourse ||
            (state.editheLink?.confirmedCourseInput ?? null) !==
                executionSnapshot.confirmedCourseInput;

        if (versionChanged) {
            if (!isSupersededRun) {
                state.sumarioReady = false;
                state.structureValidated = false;
            }
            SystemConfig.log(
                'System',
                'WARN',
                `Execução referente a versão anterior descartada (${stageLabel}) sem liberar resultado para a pesquisa atual.`
            );
            return {
                outcome: 'STALE_EXECUTION_ABORTED',
                mode: currentEval.mode,
                evaluation: currentEval
            };
        }

        return null;
    };

    // 1º SearchAgent: Coleta de citações usando o significado acadêmico confirmado quando em EDITHE_SINCRONIZADO
    deps.onStageChange?.('search', 'SEARCH AGENT: COLETANDO CITAÇÕES...');
    const mockCitations = await deps.searchAgent.mockCollectCitations(
        state.theme,
        effectiveAcademicCourse
    );
    const guardAfterSearch = checkExecutionGuard('pós-coleta de citações');
    if (guardAfterSearch) return guardAfterSearch;

    let matriz: MatrizMetodologica;
    let matrizOrigem: MatrizOrigem;
    let rastreabilidade: MatrizRastreabilidadeEdithe | null = null;

    if (initialEval.mode === 'EDITHE_SINCRONIZADO') {
        // Ramo 1: Cópia literal 1:1 da base confirmada pelo aluno — ZERO chamadas a generateMatriz
        deps.onStageChange?.('loading', 'EDITHE: APLICANDO MATRIZ CONFIRMADA...');
        const resolvedActive = resolveActiveMethodologicalBaseForEvaluation(
            state.editheSession,
            state.editheLink
        );
        const confirmedBaseForEngine =
            resolvedActive.activeBase || state.editheSession.consolidatedBase;

        matriz = buildMatrizFromConfirmedBase(state.theme, confirmedBaseForEngine);
        matrizOrigem = 'EDITHE_CONFIRMADA';

        const activeOptId = state.editheLink?.confirmedOptionId ?? null;
        rastreabilidade = {
            origem: activeOptId ? 'OPCAO_PESQUISA_CONFIRMADA' : 'TEMA_E_CONFIRMADO',
            originTemaETitle:
                state.editheLink?.originTemaETitle ||
                state.editheSession.consolidatedBase.temaDelimitado ||
                '',
            originTemaEBaseFingerprint: resolvedActive.originTemaEFingerprint,
            confirmedOptionId: activeOptId,
            confirmedOptionFingerprint: state.editheLink?.confirmedOptionFingerprint ?? null,
            confirmedBaseFingerprint: resolvedActive.activeBaseFingerprint,
            preservaElementosOriginais: activeOptId
                ? Boolean(state.editheSession.confirmedOptionFrom10?.preservaElementosOriginais)
                : true
        };

        SystemConfig.log(
            'System',
            'INFO',
            activeOptId
                ? `Matriz Metodológica carregada literalmente da opção confirmada ${activeOptId} (derivada do Tema-E; generateMatriz ignorado).`
                : 'Matriz Metodológica carregada literalmente de editheSession.consolidatedBase (generateMatriz ignorado).'
        );
    } else {
        // Ramo 2: Entrada direta sem vínculo com a EDITHE
        deps.onStageChange?.('loading', 'GENESIS AI: FUNDAÇÃO METODOLÓGICA...');
        const generated = await deps.ai.generateMatriz(
            state.course,
            state.theme,
            mockCitations
        );
        const guardAfterGenerate = checkExecutionGuard('pós-generateMatriz');
        if (guardAfterGenerate) return guardAfterGenerate;

        matriz = {
            tema: state.theme,
            problema: String(generated?.problema ?? ''),
            objetivo_geral: String(generated?.objetivo_geral ?? ''),
            objetivos_especificos: Array.isArray(generated?.objetivos_especificos)
                ? [...generated.objetivos_especificos]
                : []
        };
        matrizOrigem = 'CAMINHO_DIRETO';
        rastreabilidade = null;
    }

    // 3º FiscalAgent: Auditoria da Matriz usando o significado acadêmico confirmado quando em EDITHE_SINCRONIZADO
    deps.onStageChange?.('audit', 'AUDITORIA FISCAL (ANÁLISE)...');
    const audit = await deps.fiscalAgent.auditMatriz(
        matriz,
        effectiveAcademicCourse,
        state.theme
    );
    const guardAfterAudit = checkExecutionGuard('pós-auditMatriz');
    if (guardAfterAudit) return guardAfterAudit;

    state.auditResult = audit;
    deps.onAuditFeedback?.(audit, initialEval.mode);

    if (audit.status === 'INDEFERIDO') {
        state.matrizAtiva = matriz;
        state.matrizOrigem = matrizOrigem;
        state.matrizRastreabilidadeEdithe = rastreabilidade;
        SystemConfig.log('System', 'CRITICAL', `Matriz Indeferida: ${audit.feedback}`);
        if (initialEval.mode === 'EDITHE_SINCRONIZADO') {
            const prevLink = state.editheLink ? { ...state.editheLink } : createEmptyEditheLink();
            state.editheLink = {
                ...prevLink,
                auditIncompatibleFingerprint: prevLink.confirmedBaseFingerprint,
                auditIncompatibleFeedback: audit.feedback
            };
            deps.onStageChange?.('error', 'REVISÃO NECESSÁRIA NA EDITHE');
            return {
                outcome: 'AUDIT_REJECTED',
                mode: 'EDITHE_SINCRONIZADO',
                audit,
                matriz,
                evaluation: evaluateEditheLink(state)
            };
        }

        deps.onStageChange?.('error', 'REPROVADO PELO FISCAL');
        return {
            outcome: 'AUDIT_REJECTED',
            mode: 'CAMINHO_DIRETO',
            audit,
            matriz,
            evaluation: evaluateEditheLink(state)
        };
    }

    // 4º & 5º AcademicEngine: Cálculo de subcapítulos (intocado)
    deps.onStageChange?.('loading', 'ACADEMIC ENGINE: CALCULANDO ESTRUTURA...');
    const numSubcapitulos = AcademicEngine.calculateSubchapters(state.pages);

    // 6º GenesisAI: Nomeação da Estrutura com a matriz preservada e totalPages real do projeto
    deps.onStageChange?.('loading', 'GENESIS AI: NOMEANDO ESTRUTURA...');
    const generatedSumario = await deps.ai.nameStructure(matriz, numSubcapitulos, state.pages);
    const guardAfterNaming = checkExecutionGuard('pós-nameStructure');
    if (guardAfterNaming) return guardAfterNaming;

    // 7º Orchestrator: Alocação de Citações
    deps.onStageChange?.('loading', 'ORCHESTRATOR: ALOCANDO CITAÇÕES...');
    const orchestrator = deps.orchestratorFactory();
    const allocationResult = await orchestrator.allocateCitations(generatedSumario, mockCitations);
    const guardBeforeCommit = checkExecutionGuard('pré-commit final');
    if (guardBeforeCommit) return guardBeforeCommit;

    const finalEval = evaluateEditheLink(state);
    state.matrizAtiva = matriz;
    state.matrizOrigem = matrizOrigem;
    state.matrizRastreabilidadeEdithe = rastreabilidade;
    state.sumario = generatedSumario;
    state.sumarioReady = true;
    state.structureValidated = true;
    state.editorContent['Sumário'] = generatedSumario;
    if (allocationResult && typeof allocationResult === 'object') {
        if (allocationResult.sectionsAllocation) {
            state.editorContent['__tsac_allocation_json__'] = JSON.stringify(allocationResult.sectionsAllocation);
        }
        if (
            Array.isArray(allocationResult.abntReferencesNbr6023) &&
            allocationResult.abntReferencesNbr6023.length > 0 &&
            !state.editorContent['Referências'] &&
            !state.editorContent['REFERÊNCIAS']
        ) {
            state.editorContent['Referências'] = allocationResult.abntReferencesNbr6023.join('\n\n');
        }
    }
    SystemConfig.log('System', 'SUCCESS', `Estrutura 100% Deferida e Pareada (Origem: ${matrizOrigem}).`);

    return {
        outcome: 'SUCCESS',
        mode: initialEval.mode,
        matriz,
        matrizOrigem,
        evaluation: finalEval
    };
}
