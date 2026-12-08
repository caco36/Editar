import { SystemConfig } from "../config/SystemConfig.js";
import {
    DIV002_V6_PRESERVED_BATCH,
    DIV002_V6_PRECISION_OBSERVATIONS,
    clonePreservedConsolidatedBase,
    clonePreservedOptions,
    clonePreservedRecords
} from "../config/Div002PreservedV6Fixture.js";
import { AcademicEngine, TEMA_MAX, TEMA_MIN } from "../logic/AcademicEngine.js";
import {
    buildMatrizFromConfirmedBase,
    computeBaseFingerprint,
    createEmptyEditheLink,
    evaluateEditheLink,
    isCourseLengthValid,
    resolveEffectiveAcademicCourse,
    type EditheLinkState,
    type MatrizMetodologica
} from "../logic/EditheMatrixBridge.js";
import { EditheAgent, type EditheSessionState } from "./EditheAgent.js";
import { FISCAL_PROMPT_TEMPLATE, FiscalAgent } from "./FiscalAgent.js";
import { GenesisAI, MODEL as GENESIS_MODEL } from "./GenesisAI.js";
import { Orchestrator } from "./Orchestrator.js";
import { SearchAgent, type NormalizedVerifiedCitationItem } from "./SearchAgent.js";
import { BibliographicRagClient } from "./BibliographicRagClient.js";
import {
    errorManagementService,
    sanitizeErrorManagementText,
    type ErrorRecord
} from "./ErrorManagementService.js";

export type AuditStageId =
    | "etapa_1_identidade"
    | "etapa_2_opcoes10"
    | "etapa_3_matriz_rag_fiscal"
    | "etapa_4_sumario_abnt";

export type AuditExecutionMode = "deterministico" | "ia_real";
export type AuditSourceMode = "benchmark_opt01" | "projeto_atual";
export type AuditRunStatus = "APROVADO" | "DESVIO_DETECTADO" | "ERRO";
export type AuditCheckSeverity = "ok" | "desvio" | "critico";

export interface StageAuditCheck {
    code: string;
    label: string;
    category: string;
    expected: string;
    actual: string;
    passed: boolean;
    severity: AuditCheckSeverity;
    detail: string;
    targetModule?: string;
}

export interface StageAuditRunRecord {
    runId: string;
    timestamp: string;
    stageId: AuditStageId;
    stageLabel: string;
    mode: AuditExecutionMode;
    sourceMode: AuditSourceMode;
    durationMs: number;
    status: AuditRunStatus;
    apiCallsMade: number;
    modelUsed: string | null;
    expectedSummary: string;
    actualSummary: string;
    summaryStats: {
        totalChecks: number;
        passedCount: number;
        deviationCount: number;
        criticalCount: number;
    };
    inputsSnapshot: Record<string, any>;
    checks: StageAuditCheck[];
    rawOutput?: {
        sumarioBruto?: string;
        htmlRenderizadoA4?: string;
        matrizUsada?: MatrizMetodologica | null;
        fiscalAudit?: any;
        ragSummary?: any;
        modelMeta?: any;
    };
    errorMessage?: string | null;
    linkedErrorRecordId?: string | null;
}

export interface StageDescriptor {
    id: AuditStageId;
    order: number;
    shortTitle: string;
    title: string;
    subtitle: string;
    focusPriority: boolean;
    deterministicDescription: string;
    realDescription: string;
    realCostWarning: string;
}

export const STAGE_DESCRIPTORS: readonly StageDescriptor[] = Object.freeze([
    {
        id: "etapa_1_identidade",
        order: 1,
        shortTitle: "Etapa 1 · Identidade & Tema-E",
        title: "Etapa 1 — Identidade, Curso, Fonte e Base Tema-E (EDITHE)",
        subtitle: "Validação de curso mínimo, sigla/área, rendimento Arial/Times e integridade do Tema-E.",
        focusPriority: false,
        deterministicDescription:
            "Audita curso (>= 2 caracteres), fonte (Arial 2300 / Times 2500), completude do Tema-E e integridade do vínculo EDITHE.",
        realDescription:
            "Executa 1 chamada real controlada (GenesisAI.suggestDeepThemes) para verificar resposta JSON estruturada no modelo ativo.",
        realCostWarning: "1 chamada real à API Gemini (gemini-3-flash-preview) para validar sugestão estruturada."
    },
    {
        id: "etapa_2_opcoes10",
        order: 2,
        shortTitle: "Etapa 2 · 10 Opções & Travas",
        title: "Etapa 2 — Derivação das 10 Opções, Vínculo e Travas de Escolha",
        subtitle: "Conferência formal (34–84 chars, dois-pontos), completude por opção, reescolha 1/1 e aceite.",
        focusPriority: false,
        deterministicDescription:
            "Audita as 10 opções (OPT-01..OPT-10), regras de título, objetivos específicos, seleção provisória x aceite definitivo e ressalvas.",
        realDescription:
            "Sem chamada extra de LLM sobre o lote preservado (bloqueado contra regeneração); audita estrutura real salva no sistema.",
        realCostWarning: "0 chamadas quando houver lote preservado; se projeto limpo, requer jornada prévia na EDITHE."
    },
    {
        id: "etapa_3_matriz_rag_fiscal",
        order: 3,
        shortTitle: "Etapa 3 · Matriz, RAG & Fiscal",
        title: "Etapa 3 — Matriz 1:1, Citações (RAG Real x Mock) e Auditoria Fiscal",
        subtitle: "FOCO SUMÁRIO: Fidelidade 1:1 da matriz, origem real vs MOCK das citações, alocação TSAC [S] e FiscalAgent.",
        focusPriority: true,
        deterministicDescription:
            "Audita entrega 1:1 da MatrizMetodologica, abrangência real de FiscalAgent.auditMatriz e origem das citações (RAG Real vs MOCK local).",
        realDescription:
            "Consulta o RAG Real do servidor (/api/rag/search-tema-e — OpenAlex/SciELO/Tolerância Zero, 0 chamadas Gemini) e executa alocação TSAC.",
        realCostWarning: "0 chamadas Gemini LLM · Executa 1 consulta HTTP ao endpoint /api/rag/search-tema-e."
    },
    {
        id: "etapa_4_sumario_abnt",
        order: 4,
        shortTitle: "Etapa 4 · Sumário, MPL & ABNT",
        title: "Etapa 4 — Geração, Matemática MPL e Conformidade ABNT/Fiocruz do Sumário",
        subtitle: "FOCO SUMÁRIO: Parse linha-a-linha, matemática MPL, anti-gêmeos, Quadro 17 Fiocruz, paginação e extrapolação temática.",
        focusPriority: true,
        deterministicDescription:
            "Audita o Sumário ativo ou o benchmark real OPT-01: parse, paridade 1:1 de capítulos, fórmulas MPL, caixa Quadro 17, paginação e fidelidade às seções.",
        realDescription:
            "Executa 1 geração real controlada (GenesisAI.nameStructure + opção de FiscalAgent.auditSummary) e aplica todas as auditorias ABNT/MPL na resposta.",
        realCostWarning: "1 chamada real a gemini-3-flash-preview (ou 2 se 'Incluir Fiscal IA' estiver marcado)."
    }
]);

export const STAGE_AUDIT_STORAGE_KEY = "letra_alfa_stage_audits_v1";

/**
 * Snapshot determinístico exato da execução real única OPT-01 preservada em
 * artifacts/div002_opt01_sumario_evidence.json (0 chamadas à IA).
 */
export const BENCHMARK_OPT01_SUMARIO_BRUTO =
    "<center>SUMÁRIO</center>\n\n1 **INTRODUÇÃO**\n2 **MEDIAÇÃO E ALFABETIZAÇÃO: a perspectiva pedagógica**\n2.1 CONCEITOS FUNDAMENTAIS: a mediação na educação\n2.2 ALFABETIZAÇÃO E LETRAMENTO: processos complementares\n**2.2.1 O PAPEL DO MEDIADOR: interações no processo de ensino**\n**2.2.2 TEORIAS DE APRENDIZAGEM: contribuições para a prática docente**\n3 **DIFICULDADES DE LEITURA: o contexto da escola pública**\n3.1 DIAGNÓSTICO EDUCACIONAL: barreiras no aprendizado\n**3.1.1 FATORES SOCIOECONÔMICOS: impactos na proficiência leitora**\n4 **PRÁTICAS MEDIADORAS: o desenvolvimento da autonomia leitora**\n4.1 ESTRATÉGIAS DIDÁTICAS: intervenções eficazes\n**4.1.1 CÍRCULOS DE LEITURA: o diálogo como ferramenta**\n**4.1.2 TECNOLOGIA NA ESCOLA: recursos para o engajamento**\n**4.1.3 AVALIAÇÃO FORMATIVA: o acompanhamento do progresso**\n4.2 AUTONOMIA DO LEITOR: o objetivo final da mediação\n**4.2.1 PROTAGONISMO DISCENTE: a construção do sentido**\n**4.2.2 FORMAÇÃO CONTINUADA: o preparo do docente mediador**\n5 **CONCLUSÃO**\n**REFERÊNCIAS**";

export const BENCHMARK_OPT01_CITATIONS_MOCK: NormalizedVerifiedCitationItem[] = [
    { id: 1, text: "O marketing moderno exige adaptação constante.", author: "KOTLER", year: 2017, page: 45, type: "indireta", allowedInTsacSAsPrimaryBasis: true },
    { id: 2, text: "A estratégia competitiva baseia-se em diferenciação.", author: "PORTER", year: 2008, page: 112, type: "indireta", allowedInTsacSAsPrimaryBasis: true },
    { id: 3, text: "A inovação disruptiva transforma mercados estabelecidos, criando novas redes de valor e desestabilizando líderes.", author: "CHRISTENSEN", year: 2011, page: 89, type: "direta_longa", allowedInTsacSAsPrimaryBasis: true },
    { id: 4, text: "O comportamento do consumidor é influenciado por fatores culturais e sociais.", author: "SOLOMON", year: 2016, page: 23, type: "indireta", allowedInTsacSAsPrimaryBasis: true },
    { id: 5, text: "A gestão do conhecimento é o pilar da vantagem competitiva sustentável nas organizações do século XXI.", author: "NONAKA", year: 2008, page: 56, type: "direta_longa", allowedInTsacSAsPrimaryBasis: true }
];

const PT_STOPWORDS = new Set([
    "como", "para", "sobre", "frente", "entre", "pelo", "pela", "pelos", "pelas",
    "com", "sem", "dos", "das", "nos", "nas", "uma", "uns", "umas", "que", "qual",
    "quais", "modo", "partir", "atraves", "processo", "contexto", "papel", "analisar",
    "definir", "identificar", "discutir", "compreender", "desenvolvimento", "perspectiva",
    "pratica", "praticas", "conceito", "conceitos", "inicial", "iniciais", "anos",
    "escola", "publica", "publicas", "estudo", "base", "geral", "especificos"
]);

function normalizeTextTokens(raw: string): string[] {
    return String(raw || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 4 && !PT_STOPWORDS.has(t))
        .map((t) => (t.length >= 6 ? t.slice(0, 5) : t));
}

function getStorageAdapter(): { getItem(k: string): string | null; setItem(k: string, v: string): void } | null {
    try {
        if (typeof localStorage !== "undefined" && localStorage) {
            return localStorage;
        }
    } catch {
        // Sem localStorage
    }
    return null;
}

function generateRunId(stageId: AuditStageId, mode: AuditExecutionMode): string {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const rand = Math.random().toString(36).slice(2, 6);
    const shortStage = stageId.replace("etapa_", "e").slice(0, 14);
    const shortMode = mode === "ia_real" ? "real" : "det";
    return `${shortStage}_${shortMode}_${stamp}_${rand}`;
}

export interface WorkspaceAuditSnapshot {
    course?: string;
    theme?: string;
    pages?: number;
    docFont?: string;
    sumario?: string;
    sumarioReady?: boolean;
    structureValidated?: boolean;
    auditResult?: any;
    matrizAtiva?: MatrizMetodologica | null;
    matrizOrigem?: string | null;
    matrizRastreabilidadeEdithe?: any;
    editorContent?: Record<string, string>;
    editheSession?: EditheSessionState | null;
    editheLink?: EditheLinkState | null;
}

function buildBenchmarkWorkspaceState(): WorkspaceAuditSnapshot {
    const base = clonePreservedConsolidatedBase();
    const options = clonePreservedOptions();
    const opt01 = options[0];
    const records = clonePreservedRecords();

    const session = EditheAgent.createInitialState(DIV002_V6_PRESERVED_BATCH.effectiveCourse);
    session.active = true;
    session.startedForCourse = DIV002_V6_PRESERVED_BATCH.effectiveCourse;
    session.initialCourseVerified = true;
    session.currentStep = "CONFIRMED";
    session.baseConfirmedByStudent = true;
    session.consolidatedBase = base;
    session.records = records;
    session.generatedThemes10 = options;
    session.provisionalOptionId = opt01.id;
    session.selectedThemeFrom10 = opt01.titulo;
    session.confirmedOptionFrom10 = {
        optionId: opt01.id,
        titulo: opt01.titulo,
        descricaoVariacao: opt01.descricaoVariacao,
        problema: opt01.problema,
        objetivoGeral: opt01.objetivoGeral,
        objetivosEspecificos: [...opt01.objetivosEspecificos],
        originTemaETitle: base.temaDelimitado,
        originBaseFingerprint: opt01.originBaseFingerprint,
        originThemesFingerprint: opt01.originThemesFingerprint,
        preservaElementosOriginais: opt01.preservaElementosOriginais,
        confirmedAt: "2026-10-30T17:15:00.000Z"
    };
    session.definitiveAcceptance = {
        accepted: true,
        declarationChecked: true,
        acceptedAt: "2026-10-30T17:15:00.000Z",
        optionId: opt01.id
    };

    const opt01Base = {
        problemaPesquisa: opt01.problema,
        objetivoGeral: opt01.objetivoGeral,
        objetivosEspecificos: [...opt01.objetivosEspecificos]
    };

    const editheLink: EditheLinkState = {
        ...createEmptyEditheLink(),
        journeyActive: true,
        confirmedCourse: DIV002_V6_PRESERVED_BATCH.effectiveCourse,
        confirmedCourseInput: DIV002_V6_PRESERVED_BATCH.effectiveCourse,
        confirmedTheme: opt01.titulo,
        confirmedBaseFingerprint: computeBaseFingerprint(opt01Base),
        confirmedAt: "2026-10-30T17:15:00.000Z",
        originTemaETitle: base.temaDelimitado,
        originTemaEBaseFingerprint: DIV002_V6_PRESERVED_BATCH.baseFingerprint,
        provisionalOptionId: opt01.id,
        confirmedOptionId: opt01.id,
        confirmedOptionBase: {
            descricaoVariacao: opt01.descricaoVariacao,
            ...opt01Base,
            preservaElementosOriginais: opt01.preservaElementosOriginais
        },
        definitiveAccepted: true,
        definitiveDeclarationChecked: true,
        definitiveAcceptedAt: "2026-10-30T17:15:00.000Z"
    };

    const matrizAtiva = buildMatrizFromConfirmedBase(opt01.titulo, opt01Base);

    return {
        course: DIV002_V6_PRESERVED_BATCH.effectiveCourse,
        theme: opt01.titulo,
        pages: 22,
        docFont: "Arial",
        sumario: BENCHMARK_OPT01_SUMARIO_BRUTO,
        sumarioReady: true,
        structureValidated: true,
        auditResult: {
            status: "DEFERIDO",
            score: 100,
            feedback: "Matriz Metodológica validada com sucesso. Objetivos específicos dentro da regra (3 a 5)."
        },
        matrizAtiva,
        matrizOrigem: "EDITHE_CONFIRMADA",
        matrizRastreabilidadeEdithe: {
            origem: "OPCAO_PESQUISA_CONFIRMADA",
            originTemaETitle: base.temaDelimitado,
            originTemaEBaseFingerprint: DIV002_V6_PRESERVED_BATCH.baseFingerprint,
            confirmedOptionId: opt01.id,
            confirmedBaseFingerprint: editheLink.confirmedBaseFingerprint,
            preservaElementosOriginais: false
        },
        editorContent: {
            "Sumário": BENCHMARK_OPT01_SUMARIO_BRUTO
        },
        editheSession: session,
        editheLink
    };
}

function resolveAuditContext(
    sourceMode: AuditSourceMode,
    workspaceState?: WorkspaceAuditSnapshot | null
): WorkspaceAuditSnapshot {
    if (sourceMode === "projeto_atual" && workspaceState) {
        return workspaceState;
    }
    return buildBenchmarkWorkspaceState();
}

export class StageAuditService {
    private runs: StageAuditRunRecord[] = [];
    private loaded = false;
    private listeners: Array<() => void> = [];

    constructor() {
        this.loadFromStorage();
    }

    public subscribe(cb: () => void): () => void {
        this.listeners.push(cb);
        return () => {
            this.listeners = this.listeners.filter((l) => l !== cb);
        };
    }

    private notify(): void {
        this.listeners.forEach((cb) => {
            try {
                cb();
            } catch {
                // Ignora erro de listener
            }
        });
    }

    private loadFromStorage(): void {
        if (this.loaded) return;
        this.loaded = true;
        const storage = getStorageAdapter();
        if (!storage) return;
        try {
            const raw = storage.getItem(STAGE_AUDIT_STORAGE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                this.runs = parsed;
            }
        } catch {
            this.runs = [];
        }
    }

    private persistToStorage(): void {
        const storage = getStorageAdapter();
        if (!storage) return;
        try {
            const sanitized = sanitizeErrorManagementText(
                JSON.stringify(this.runs.slice(0, 60))
            );
            storage.setItem(STAGE_AUDIT_STORAGE_KEY, sanitized);
        } catch {
            // Ignora cota de localStorage
        }
    }

    private async syncRunToServer(run: StageAuditRunRecord): Promise<void> {
        if (typeof fetch !== "function" || typeof window === "undefined") return;
        try {
            await fetch("/api/dev/stage-audit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ run })
            });
        } catch {
            // Falha silenciosa se servidor offline
        }
    }

    public async syncFromServer(): Promise<StageAuditRunRecord[]> {
        if (typeof fetch !== "function" || typeof window === "undefined") {
            return this.getAllRuns();
        }
        try {
            const res = await fetch("/api/dev/stage-audit");
            if (!res.ok) return this.getAllRuns();
            const payload = await res.json();
            if (Array.isArray(payload?.runs)) {
                const byId = new Map<string, StageAuditRunRecord>();
                for (const r of this.runs) {
                    if (r?.runId) byId.set(r.runId, r);
                }
                for (const r of payload.runs) {
                    if (r?.runId && !byId.has(r.runId)) {
                        byId.set(r.runId, r);
                    }
                }
                this.runs = Array.from(byId.values())
                    .sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)))
                    .slice(0, 80);
                this.persistToStorage();
                this.notify();
            }
        } catch {
            // Servidor indisponível
        }
        return this.getAllRuns();
    }

    public getAllRuns(): StageAuditRunRecord[] {
        this.loadFromStorage();
        return [...this.runs];
    }

    public getLatestRunByStage(stageId: AuditStageId): StageAuditRunRecord | null {
        this.loadFromStorage();
        return this.runs.find((r) => r.stageId === stageId) || null;
    }

    public getRunById(runId: string): StageAuditRunRecord | null {
        this.loadFromStorage();
        return this.runs.find((r) => r.runId === runId) || null;
    }

    public clearRuns(): void {
        this.runs = [];
        this.persistToStorage();
        this.notify();
        if (typeof fetch === "function" && typeof window !== "undefined") {
            fetch("/api/dev/stage-audit", { method: "DELETE" }).catch(() => {});
        }
    }

    private saveRun(run: StageAuditRunRecord): StageAuditRunRecord {
        this.loadFromStorage();
        this.runs.unshift(run);
        if (this.runs.length > 80) {
            this.runs = this.runs.slice(0, 80);
        }
        this.persistToStorage();
        this.syncRunToServer(run).catch(() => {});
        this.notify();

        const statusLog = run.status === "APROVADO" ? "SUCCESS" : run.status === "DESVIO_DETECTADO" ? "WARN" : "ERROR";
        SystemConfig.log(
            "StageAudit",
            statusLog,
            `[${run.stageLabel} · ${run.mode.toUpperCase()}] ${run.status}: ${run.summaryStats.passedCount}/${run.summaryStats.totalChecks} OK, ${run.summaryStats.deviationCount} desvio(s).`
        );
        return run;
    }

    private finalizeRunRecord(params: {
        stageId: AuditStageId;
        mode: AuditExecutionMode;
        sourceMode: AuditSourceMode;
        startedAt: number;
        apiCallsMade: number;
        modelUsed: string | null;
        checks: StageAuditCheck[];
        inputsSnapshot: Record<string, any>;
        rawOutput?: StageAuditRunRecord["rawOutput"];
        errorMessage?: string | null;
    }): StageAuditRunRecord {
        const descriptor = STAGE_DESCRIPTORS.find((d) => d.id === params.stageId)!;
        const passedCount = params.checks.filter((c) => c.passed).length;
        const criticalCount = params.checks.filter((c) => !c.passed && c.severity === "critico").length;
        const deviationCount = params.checks.filter((c) => !c.passed).length;
        const status: AuditRunStatus = params.errorMessage
            ? "ERRO"
            : deviationCount > 0
              ? "DESVIO_DETECTADO"
              : "APROVADO";

        const deviationNames = params.checks
            .filter((c) => !c.passed)
            .map((c) => `${c.code} (${c.label})`)
            .join("; ");

        const expectedSummary = descriptor.deterministicDescription;
        const actualSummary = params.errorMessage
            ? `Erro na execução: ${params.errorMessage}`
            : deviationCount === 0
              ? `Todos os ${passedCount} critérios aprovados sem desvios.`
              : `${passedCount}/${params.checks.length} critérios aprovados; ${deviationCount} desvio(s) detectado(s): ${deviationNames}.`;

        const record: StageAuditRunRecord = {
            runId: generateRunId(params.stageId, params.mode),
            timestamp: new Date().toISOString(),
            stageId: params.stageId,
            stageLabel: descriptor.shortTitle,
            mode: params.mode,
            sourceMode: params.sourceMode,
            durationMs: Math.max(0, Date.now() - params.startedAt),
            status,
            apiCallsMade: params.apiCallsMade,
            modelUsed: params.modelUsed,
            expectedSummary,
            actualSummary,
            summaryStats: {
                totalChecks: params.checks.length,
                passedCount,
                deviationCount,
                criticalCount
            },
            inputsSnapshot: params.inputsSnapshot,
            checks: params.checks,
            rawOutput: params.rawOutput,
            errorMessage: params.errorMessage || null,
            linkedErrorRecordId: null
        };

        return this.saveRun(record);
    }

    // =========================================================================
    // ETAPA 1: IDENTIDADE, CURSO, FONTE E BASE TEMA-E
    // =========================================================================
    public runStage1Deterministic(
        sourceMode: AuditSourceMode = "benchmark_opt01",
        workspaceState?: WorkspaceAuditSnapshot | null
    ): StageAuditRunRecord {
        const startedAt = Date.now();
        const ctx = resolveAuditContext(sourceMode, workspaceState);
        const checks: StageAuditCheck[] = [];

        const courseRaw = String(ctx.course || "");
        const courseOk = isCourseLengthValid(courseRaw);
        const effectiveCourse = resolveEffectiveAcademicCourse({
            course: courseRaw,
            editheSession: ctx.editheSession || undefined,
            editheLink: ctx.editheLink || undefined
        });

        checks.push({
            code: "E1-COURSE-MIN",
            label: "Comprimento mínimo do Curso/Disciplina",
            category: "Identidade",
            expected: "Curso preenchido com >= 2 caracteres válidos (trim).",
            actual: `"${courseRaw}" (len=${courseRaw.trim().length}) · Curso efetivo: "${effectiveCourse || "—"}"`,
            passed: courseOk,
            severity: courseOk ? "ok" : "critico",
            detail: courseOk
                ? "Curso atende à regra canônica AF1-DIV-001."
                : "Campo Curso vazio ou abaixo de 2 caracteres impede fluxo sincronizado.",
            targetModule: "EditheMatrixBridge.ts"
        });

        const docFont = String(ctx.docFont || "Arial");
        const expectedYield = docFont.toLowerCase().includes("times") ? 2500 : 2300;
        const actualYield = AcademicEngine.getCharsPerPage(docFont);
        checks.push({
            code: "E1-FONT-REND",
            label: "Consistência Fonte x Rendimento (chars/pág)",
            category: "Parametrização Física",
            expected: `Arial = 2300 | Times New Roman = 2500 (para ${docFont}: ${expectedYield}).`,
            actual: `${docFont} -> ${actualYield} caracteres/página`,
            passed: actualYield === expectedYield,
            severity: actualYield === expectedYield ? "ok" : "desvio",
            detail: "Vínculo entre seletor tipográfico e cálculo volumétrico MPL.",
            targetModule: "AcademicEngine.ts"
        });

        const base = ctx.editheSession?.consolidatedBase;
        const objCount = Array.isArray(base?.objetivosEspecificos)
            ? base!.objetivosEspecificos.filter((o) => String(o || "").trim().length > 0).length
            : 0;
        const baseComplete = Boolean(
            base?.temaDelimitado?.trim() &&
                base?.problemaPesquisa?.trim() &&
                base?.objetivoGeral?.trim() &&
                objCount >= 3 &&
                objCount <= 5
        );
        checks.push({
            code: "E1-TEMA-E-BASE",
            label: "Completude da Base Metodológica Tema-E",
            category: "Base EDITHE",
            expected: "Tema delimitado, problema, objetivo geral e 3–5 objetivos específicos preenchidos.",
            actual: base
                ? `Tema="${String(base.temaDelimitado || "").slice(0, 60)}" | Objetivos=${objCount}`
                : "Nenhuma base EDITHE consolidada encontrada.",
            passed: baseComplete,
            severity: baseComplete ? "ok" : "desvio",
            detail: baseComplete
                ? "Tema-E consolidado completo e pronto para derivar opções ou seguir direto."
                : "Base Tema-E ausente ou com quantidade de objetivos fora de 3..5.",
            targetModule: "EditheAgent.ts"
        });

        if (ctx.editheSession) {
            const evalRes = evaluateEditheLink({
                course: courseRaw,
                theme: String(ctx.theme || ""),
                editheSession: ctx.editheSession,
                editheLink: ctx.editheLink || null
            });
            const linkClean = evalRes.mode === "EDITHE_SINCRONIZADO" || evalRes.mode === "CAMINHO_DIRETO";
            checks.push({
                code: "E1-PONTE-SYNC",
                label: "Estado da Ponte EDITHE (evaluateEditheLink)",
                category: "Integridade Ponte",
                expected: "EDITHE_SINCRONIZADO ou CAMINHO_DIRETO válido sem pendências ocultas.",
                actual: `mode=${evalRes.mode}${evalRes.pendingReasons.length ? ` (${evalRes.pendingReasons.join(", ")})` : ""}`,
                passed: linkClean,
                severity: linkClean ? "ok" : "desvio",
                detail: linkClean
                    ? "Ponte íntegra com fingerprints consistentes."
                    : evalRes.pendingDescriptions.join(" | "),
                targetModule: "EditheMatrixBridge.ts"
            });
        }

        return this.finalizeRunRecord({
            stageId: "etapa_1_identidade",
            mode: "deterministico",
            sourceMode,
            startedAt,
            apiCallsMade: 0,
            modelUsed: null,
            checks,
            inputsSnapshot: {
                sourceMode,
                course: courseRaw,
                effectiveCourse,
                docFont,
                pages: ctx.pages || 22,
                temaE: base?.temaDelimitado || null
            }
        });
    }

    public async runStage1Real(
        sourceMode: AuditSourceMode = "benchmark_opt01",
        workspaceState?: WorkspaceAuditSnapshot | null
    ): Promise<StageAuditRunRecord> {
        const startedAt = Date.now();
        const ctx = resolveAuditContext(sourceMode, workspaceState);
        const course = resolveEffectiveAcademicCourse({
            course: String(ctx.course || "Pedagogia"),
            editheSession: ctx.editheSession || undefined,
            editheLink: ctx.editheLink || undefined
        }) || "Pedagogia";

        try {
            const ai = new GenesisAI();
            const proposals = await ai.suggestDeepThemes(course);
            const list = Array.isArray(proposals) ? proposals : [];
            const validCount = list.filter(
                (p) =>
                    typeof p?.titulo === "string" &&
                    p.titulo.includes(":") &&
                    p.titulo.trim().length >= TEMA_MIN &&
                    p.titulo.trim().length <= TEMA_MAX &&
                    typeof p?.problema === "string" &&
                    p.problema.trim().length > 10
            ).length;

            const checks: StageAuditCheck[] = [
                {
                    code: "E1-REAL-SUGESTOES",
                    label: "Análise Profunda real (GenesisAI.suggestDeepThemes)",
                    category: "IA Real",
                    expected: "3 propostas com título formatado (TÍTULO: subtítulo, 34–84 chars) e problema.",
                    actual: `${list.length} propostas recebidas; ${validCount} conformes às regras formais.`,
                    passed: list.length === 3 && validCount === 3,
                    severity: list.length === 3 && validCount === 3 ? "ok" : "desvio",
                    detail: list.map((p) => p?.titulo).join(" | "),
                    targetModule: "GenesisAI.ts"
                }
            ];

            return this.finalizeRunRecord({
                stageId: "etapa_1_identidade",
                mode: "ia_real",
                sourceMode,
                startedAt,
                apiCallsMade: 1,
                modelUsed: GENESIS_MODEL,
                checks,
                inputsSnapshot: { sourceMode, course },
                rawOutput: { modelMeta: proposals }
            });
        } catch (err: any) {
            return this.finalizeRunRecord({
                stageId: "etapa_1_identidade",
                mode: "ia_real",
                sourceMode,
                startedAt,
                apiCallsMade: 1,
                modelUsed: GENESIS_MODEL,
                checks: [],
                inputsSnapshot: { sourceMode, course },
                errorMessage: sanitizeErrorManagementText(String(err?.message || err))
            });
        }
    }

    // =========================================================================
    // ETAPA 2: 10 OPÇÕES DE PESQUISA & TRAVAS DE ESCOLHA
    // =========================================================================
    public runStage2Deterministic(
        sourceMode: AuditSourceMode = "benchmark_opt01",
        workspaceState?: WorkspaceAuditSnapshot | null
    ): StageAuditRunRecord {
        const startedAt = Date.now();
        const ctx = resolveAuditContext(sourceMode, workspaceState);
        const checks: StageAuditCheck[] = [];

        const options = Array.isArray(ctx.editheSession?.generatedThemes10)
            ? ctx.editheSession!.generatedThemes10
            : [];

        checks.push({
            code: "E2-QTD-10",
            label: "Quantidade e IDs estáveis das 10 opções (OPT-01..OPT-10)",
            category: "Contrato do Lote",
            expected: "Exatamente 10 opções com IDs sequenciais OPT-01 a OPT-10.",
            actual: `${options.length} opção(ões) encontrada(s)`,
            passed: options.length === 10,
            severity: options.length === 10 ? "ok" : "critico",
            detail:
                options.length === 10
                    ? `IDs: ${options.map((o: any) => o?.id || "?").join(", ")}`
                    : "Lote incompleto ou ainda não gerado no projeto atual.",
            targetModule: "EditheAgent.ts"
        });

        const invalidTitles: string[] = [];
        const incompleteOptions: string[] = [];
        options.forEach((opt: any, idx: number) => {
            const title = String(opt?.titulo || "").trim();
            const parts = title.split(":");
            const left = (parts[0] || "").trim();
            const right = parts.slice(1).join(":").trim();
            const leftUpperOk = left.length > 0 && left === left.toUpperCase();
            const lenOk = title.length >= TEMA_MIN && title.length <= TEMA_MAX;
            const hasColon = title.includes(":") && right.length > 0;
            if (!lenOk || !hasColon || !leftUpperOk) {
                invalidTitles.push(`${opt?.id || idx + 1} (${title.length}ch): "${title}"`);
            }
            const objs = Array.isArray(opt?.objetivosEspecificos) ? opt.objetivosEspecificos : [];
            if (!opt?.problema || !opt?.objetivoGeral || objs.length < 3 || objs.length > 5) {
                incompleteOptions.push(`${opt?.id || idx + 1} (objs=${objs.length})`);
            }
        });

        checks.push({
            code: "E2-TITULOS-CONST",
            label: "Regras constitucionais dos títulos (34–84 chars + Pivot CAIXA ALTA: minúsculo)",
            category: "Normalização de Títulos",
            expected: "0 opções violando 34–84 caracteres, dois-pontos ou CAIXA ALTA à esquerda.",
            actual: `${options.length - invalidTitles.length}/${options.length} títulos válidos`,
            passed: options.length > 0 && invalidTitles.length === 0,
            severity: invalidTitles.length === 0 && options.length > 0 ? "ok" : "desvio",
            detail:
                invalidTitles.length === 0
                    ? "Todos os títulos seguem comprimento e formato com dois-pontos."
                    : `Desvios: ${invalidTitles.join(" | ")}`,
            targetModule: "EditheAgent.ts"
        });

        checks.push({
            code: "E2-COMPLETUDE-MATRIZ",
            label: "Completude metodológica individual de cada opção",
            category: "Coesão Metodológica",
            expected: "Cada opção possui problema, objetivo geral e 3–5 objetivos específicos.",
            actual: `${options.length - incompleteOptions.length}/${options.length} completas`,
            passed: options.length > 0 && incompleteOptions.length === 0,
            severity: incompleteOptions.length === 0 && options.length > 0 ? "ok" : "critico",
            detail:
                incompleteOptions.length === 0
                    ? "Todas as opções carregam estrutura completa para entrega 1:1."
                    : `Incompletas: ${incompleteOptions.join(", ")}`,
            targetModule: "EditheAgent.ts"
        });

        const flaggedPrecision = options
            .map((o: any) => o?.id)
            .filter((id: string) => Boolean(DIV002_V6_PRECISION_OBSERVATIONS[id]));
        const hasFlaggedNotice = flaggedPrecision.length > 0;
        checks.push({
            code: "E2-RESSALVAS-PRECISAO",
            label: "Sinalização de observações de precisão (OPT-03, OPT-08, OPT-10)",
            category: "Qualidade Metodológica",
            expected: "Opções com ressalvas documentadas claramente sinalizadas para revisão do usuário.",
            actual: hasFlaggedNotice
                ? `Sinalizadas ${flaggedPrecision.length} opções (${flaggedPrecision.join(", ")}) para conferência sem mutação silenciosa.`
                : "Nenhuma opção do lote possui ressalva catalogada.",
            passed: true,
            severity: "ok",
            detail: hasFlaggedNotice
                ? flaggedPrecision.map((id: string) => `${id}: ${DIV002_V6_PRECISION_OBSERVATIONS[id].summary}`).join(" | ")
                : "Sem observações catalogadas no conjunto atual.",
            targetModule: "Div002PreservedV6Fixture.ts"
        });

        return this.finalizeRunRecord({
            stageId: "etapa_2_opcoes10",
            mode: "deterministico",
            sourceMode,
            startedAt,
            apiCallsMade: 0,
            modelUsed: null,
            checks,
            inputsSnapshot: {
                sourceMode,
                totalOptions: options.length,
                provisionalOptionId: ctx.editheSession?.provisionalOptionId || null,
                confirmedOptionId: ctx.editheSession?.confirmedOptionFrom10?.optionId || null,
                definitiveAccepted: Boolean(ctx.editheSession?.definitiveAcceptance?.accepted)
            }
        });
    }

    // =========================================================================
    // ETAPA 3 (FOCO): MATRIZ 1:1, CITAÇÕES RAG vs MOCK E FISCAL
    // =========================================================================
    public async runStage3Deterministic(
        sourceMode: AuditSourceMode = "benchmark_opt01",
        workspaceState?: WorkspaceAuditSnapshot | null
    ): Promise<StageAuditRunRecord> {
        const startedAt = Date.now();
        const ctx = resolveAuditContext(sourceMode, workspaceState);
        const checks: StageAuditCheck[] = [];

        const matriz = ctx.matrizAtiva || null;
        const confirmedOpt = ctx.editheSession?.confirmedOptionFrom10 || null;
        const baseTemaE = ctx.editheSession?.consolidatedBase || null;

        // 1. Correspondência 1:1 da Matriz entregue
        let matrizMatches = false;
        let matrizDetail = "Nenhuma MatrizMetodologica ativa no estado.";
        if (matriz) {
            if (confirmedOpt) {
                const sameTema = matriz.tema.trim() === confirmedOpt.titulo.trim();
                const sameProb = matriz.problema.trim() === confirmedOpt.problema.trim();
                const sameObjG = matriz.objetivo_geral.trim() === confirmedOpt.objetivoGeral.trim();
                const sameObjsE =
                    JSON.stringify(matriz.objetivos_especificos) ===
                    JSON.stringify(confirmedOpt.objetivosEspecificos);
                matrizMatches = sameTema && sameProb && sameObjG && sameObjsE;
                matrizDetail = `Vínculo 1:1 com ${confirmedOpt.optionId}: tema=${sameTema}, problema=${sameProb}, objGeral=${sameObjG}, objsEspecificos=${sameObjsE}. Tema-E preservado separadamente="${baseTemaE?.temaDelimitado || "—"}"`;
            } else if (baseTemaE) {
                const sameProb = matriz.problema.trim() === baseTemaE.problemaPesquisa.trim();
                const sameObjG = matriz.objetivo_geral.trim() === baseTemaE.objetivoGeral.trim();
                const sameObjsE =
                    JSON.stringify(matriz.objetivos_especificos) ===
                    JSON.stringify(baseTemaE.objetivosEspecificos);
                matrizMatches = sameProb && sameObjG && sameObjsE;
                matrizDetail = `Vínculo 1:1 com Tema-E: problema=${sameProb}, objGeral=${sameObjG}, objsEspecificos=${sameObjsE}.`;
            } else {
                matrizMatches = Boolean(matriz.tema && matriz.problema && matriz.objetivo_geral);
                matrizDetail = "Matriz gerada em Caminho Direto (sem sessão EDITHE vinculada).";
            }
        }

        checks.push({
            code: "E3-MATRIZ-1PARA1",
            label: "Fidelidade 1:1 da MatrizMetodologica entregue ao motor",
            category: "Ponte EDITHE -> Sumário",
            expected: "Matriz idêntica (1:1) à opção confirmada / base consolidada, sem regeneração silenciosa.",
            actual: matriz ? (matrizMatches ? `1:1 confirmada (${matriz.objetivos_especificos.length} objetivos)` : "Divergência detectada entre matriz e base confirmada") : "Matriz ausente",
            passed: Boolean(matriz && matrizMatches),
            severity: matriz && matrizMatches ? "ok" : "critico",
            detail: matrizDetail,
            targetModule: "EditheMatrixBridge.ts"
        });

        // 2. Auditoria dinâmica de FiscalAgent.auditMatriz (3-5 objetivos + completude + anti-duplicidade + aderência temática)
        const fiscal = new FiscalAgent();
        const objList = matriz?.objetivos_especificos || [];
        const auditRes = matriz
            ? await fiscal.auditMatriz(matriz, String(ctx.course || ""), String(ctx.theme || ""))
            : { status: "INDEFERIDO", score: 0, feedback: "Sem matriz." };

        const adversarialDisconnectedRes = await fiscal.auditMatriz(
            {
                tema: String(ctx.theme || "MEDIAÇÃO DOCENTE NA ESCOLA PÚBLICA"),
                problema: "Qual o protocolo cirúrgico de anestesia veterinária em equinos de grande porte?",
                objetivo_geral: "Analisar procedimentos de cardiologia veterinária invasiva em hospitais equestres.",
                objetivos_especificos: [
                    "Descrever anestesia geral em cavalos atletas",
                    "Avaliar suturas cardíacas em medicina veterinária",
                    "Identificar antibióticos pós-operatórios para equinos"
                ]
            },
            String(ctx.course || "Pedagogia"),
            String(ctx.theme || "MEDIAÇÃO DOCENTE NA ESCOLA PÚBLICA")
        );
        const adversarialDuplicateRes = await fiscal.auditMatriz(
            {
                tema: String(ctx.theme || "MEDIAÇÃO DOCENTE NA ESCOLA PÚBLICA"),
                problema: String(matriz?.problema || "Como a mediação docente impacta a leitura na escola pública?"),
                objetivo_geral: String(matriz?.objetivo_geral || "Analisar a mediação docente na leitura."),
                objetivos_especificos: [
                    "Examinar práticas de leitura na escola pública",
                    "Examinar práticas de leitura na escola pública",
                    "Identificar desafios na alfabetização escolar"
                ]
            },
            String(ctx.course || "Pedagogia"),
            String(ctx.theme || "MEDIAÇÃO DOCENTE NA ESCOLA PÚBLICA")
        );

        const matrizCountOk = objList.length >= 3 && objList.length <= 5 && auditRes.status === "DEFERIDO";
        const blocksInvalidMatrices =
            adversarialDisconnectedRes.status === "INDEFERIDO" &&
            adversarialDuplicateRes.status === "INDEFERIDO";
        const fiscalMatrizPassed = Boolean(matriz && matrizCountOk && blocksInvalidMatrices);

        checks.push({
            code: "E3-FISCAL-MATRIZ-COBERTURA",
            label: "Cobertura real da auditoria FiscalAgent.auditMatriz",
            category: "Auditoria Fiscal",
            expected: "Aprovar matriz válida (3–5 objetivos aderentes) e indeferir matriz desconexa ou com objetivos duplicados.",
            actual: `Matriz ativa="${auditRes.status}" (score=${auditRes.score}) | Teste matriz desconexa="${adversarialDisconnectedRes.status}" | Teste duplicidade="${adversarialDuplicateRes.status}".`,
            passed: fiscalMatrizPassed,
            severity: fiscalMatrizPassed ? "ok" : "desvio",
            detail: fiscalMatrizPassed
                ? `FiscalAgent.auditMatriz valida completude, ausência de duplicidade, blacklist e aderência temática ao curso "${ctx.course}" sem custo extra de API.`
                : `Falha detectada na cobertura de auditMatriz: desconexa=${adversarialDisconnectedRes.status}, duplicada=${adversarialDuplicateRes.status}.`,
            targetModule: "FiscalAgent.ts"
        });

        // 3. Origem das citações (RAG Real vs Fallback Mock local)
        let citationsUsed: NormalizedVerifiedCitationItem[] = [];
        let allocRaw = ctx.editorContent?.["__tsac_allocation_json__"]
            ? JSON.parse(ctx.editorContent["__tsac_allocation_json__"])
            : Orchestrator.getLastAllocation()?.sectionsAllocation || null;

        if (sourceMode === "benchmark_opt01") {
            citationsUsed = BENCHMARK_OPT01_CITATIONS_MOCK;
        } else if (Orchestrator.getLastAllocation()?.citationsMap?.length) {
            citationsUsed = Orchestrator.getLastAllocation()!.citationsMap;
        }

        const isMockFallback =
            citationsUsed.length > 0 &&
            citationsUsed.every(
                (c) =>
                    !c.abntReferenceNbr6023 &&
                    ["KOTLER", "PORTER", "CHRISTENSEN", "SOLOMON", "NONAKA"].includes(String(c.author).toUpperCase())
            );

        const ragHasRealWorks = citationsUsed.some((c) => Boolean(c.abntReferenceNbr6023 && c.workId));
        checks.push({
            code: "E3-CITACOES-ORIGEM",
            label: "Origem e aderência temática das citações coletadas (SearchAgent)",
            category: "Busca Bibliográfica (RAG)",
            expected: `Citações reais e verificadas aderentes ao curso "${ctx.course}" com referência ABNT NBR 6023.`,
            actual:
                citationsUsed.length === 0
                    ? "Nenhuma citação coletada/alocada registrada no estado atual."
                    : isMockFallback
                      ? `DESVIO: Citações simuladas/MOCK de Marketing/Administração (${citationsUsed.map((c) => c.author).join(", ")}) usadas em trabalho de "${ctx.course}"!`
                      : `${citationsUsed.length} citação(ões) real(is) do RAG com NBR 6023.`,
            passed: ragHasRealWorks && !isMockFallback,
            severity: isMockFallback ? "critico" : ragHasRealWorks ? "ok" : "desvio",
            detail: isMockFallback
                ? "Na evidência OPT-01 e no fallback offline de SearchAgent.ts, os itens mock são de Administração/Marketing (KOTLER/PORTER/CHRISTENSEN) e não validam Pedagogia nem geram REFERÊNCIAS NBR 6023."
                : ragHasRealWorks
                  ? "Acervo validado com abntReferenceNbr6023 presente."
                  : "Execute o modo Real (RAG Servidor) da Etapa 3 para verificar obras reais sem gastar Gemini LLM.",
            targetModule: "SearchAgent.ts"
        });

        // 4. Alocação TSAC [S] e Referências NBR 6023
        const orch = new Orchestrator();
        const allocResult = ctx.sumario && citationsUsed.length > 0
            ? await orch.allocateCitations(ctx.sumario, citationsUsed)
            : null;
        const devSectionsCount = allocResult ? Object.keys(allocResult.sectionsAllocation).length : (allocRaw ? Object.keys(allocRaw).length : 0);
        const refsCount = allocResult ? allocResult.abntReferencesNbr6023.length : 0;

        checks.push({
            code: "E3-TSAC-REFERENCIAS",
            label: "Alocação TSAC [S] e geração de Referências ABNT NBR 6023",
            category: "Preparação TSAC",
            expected: "Todas as seções de desenvolvimento mapeadas com citações e lista REFERÊNCIAS NBR 6023 preenchida (> 0).",
            actual: `Seções mapeadas=${devSectionsCount} | Referências ABNT NBR 6023 geradas=${refsCount}`,
            passed: devSectionsCount > 0 && refsCount > 0,
            severity: devSectionsCount > 0 && refsCount > 0 ? "ok" : "desvio",
            detail:
                refsCount === 0
                    ? "Lista abntReferencesNbr6023 ficou vazia (0 referências) porque citações sem abntReferenceNbr6023 não alimentam a seção REFERÊNCIAS."
                    : `${refsCount} referência(s) ABNT ordenada(s) pronta(s) para o Editor.`,
            targetModule: "Orchestrator.ts"
        });

        return this.finalizeRunRecord({
            stageId: "etapa_3_matriz_rag_fiscal",
            mode: "deterministico",
            sourceMode,
            startedAt,
            apiCallsMade: 0,
            modelUsed: null,
            checks,
            inputsSnapshot: {
                sourceMode,
                course: ctx.course,
                theme: ctx.theme,
                matrizPresente: Boolean(matriz),
                matrizCountOk,
                citationsSampleCount: citationsUsed.length
            },
            rawOutput: {
                matrizUsada: matriz,
                fiscalAudit: auditRes,
                ragSummary: {
                    citationsCount: citationsUsed.length,
                    isMockFallback,
                    devSectionsMapped: devSectionsCount,
                    abntReferencesCount: refsCount
                }
            }
        });
    }

    public async runStage3RealRag(
        sourceMode: AuditSourceMode = "benchmark_opt01",
        workspaceState?: WorkspaceAuditSnapshot | null
    ): Promise<StageAuditRunRecord> {
        const startedAt = Date.now();
        const ctx = resolveAuditContext(sourceMode, workspaceState);
        const effectiveCourse = resolveEffectiveAcademicCourse({
            course: String(ctx.course || "Pedagogia"),
            editheSession: ctx.editheSession || undefined,
            editheLink: ctx.editheLink || undefined
        }) || "Pedagogia";
        const temaE =
            ctx.editheSession?.consolidatedBase?.temaDelimitado ||
            String(ctx.theme || "MEDIAÇÃO DOCENTE: superação de dificuldades de leitura na escola pública");

        try {
            const report = await BibliographicRagClient.searchTemaE(temaE, effectiveCourse);
            if (!report) {
                throw new Error("Servidor RAG indisponível neste ambiente.");
            }

            const workById = new Map(report.validatedWorks.map((w) => [w.workId, w]));
            const citations: NormalizedVerifiedCitationItem[] = report.citationCards.map((card, idx) => {
                const work = workById.get(card.workId);
                return {
                    id: card.citationId || idx + 1,
                    workId: card.workId,
                    citationId: card.citationId,
                    text: card.supportingContentForTsacS,
                    author: work?.authors?.[0] || card.nbr10520Narrative.split("(")[0].trim(),
                    year: card.year,
                    page: card.pageLocator,
                    type: card.citationKind.toLowerCase(),
                    citationKind: card.citationKind,
                    nbr10520Parenthetical: card.nbr10520Parenthetical,
                    nbr10520Narrative: card.nbr10520Narrative,
                    abntReferenceNbr6023: work?.abntReferenceNbr6023 || "",
                    officialUrl: work?.officialUrl || "",
                    normativeStatus: card.normativeStatus,
                    allowedInTsacSAsPrimaryBasis: card.allowedInTsacSAsPrimaryBasis,
                    usageGuidance: card.usageGuidance,
                    keywords: card.keywords
                };
            });

            const orch = new Orchestrator();
            const alloc = await orch.allocateCitations(
                String(ctx.sumario || BENCHMARK_OPT01_SUMARIO_BRUTO),
                citations
            );

            const checks: StageAuditCheck[] = [
                {
                    code: "E3-RAG-REAL-OBRAS",
                    label: "Consulta RAG Real Tolerância Zero (/api/rag/search-tema-e)",
                    category: "Busca Bibliográfica Real",
                    expected: "Ao menos 3 obras acadêmicas validadas e 3 fichas de citação primárias.",
                    actual: `${report.validatedWorks.length} obra(s) aprovada(s), ${report.citationCards.length} citação(ões), ${report.discardedZeroToleranceCount} descartada(s) na Tolerância Zero.`,
                    passed: report.validatedWorks.length >= 3 && citations.length >= 3,
                    severity: report.validatedWorks.length >= 3 ? "ok" : "desvio",
                    detail: `Consulta normalizada: "${report.normalizedSearchQuery}" | Brutas: ${report.fetchedRawCandidatesCount} | Novas aprovadas: ${report.approvedNewWorksCount} | Reaproveitadas do RAG: ${report.reusedFromServerRagCount}.`,
                    targetModule: "RagRoutes.ts"
                },
                {
                    code: "E3-RAG-REAL-TSAC-ALLOC",
                    label: "Alocação real no Sumário e Referências NBR 6023",
                    category: "Preparação TSAC",
                    expected: "Seções do desenvolvimento mapeadas e referências ABNT NBR 6023 geradas.",
                    actual: `${Object.keys(alloc.sectionsAllocation).length} seção(ões) alocada(s) | ${alloc.abntReferencesNbr6023.length} referência(s) NBR 6023.`,
                    passed: Object.keys(alloc.sectionsAllocation).length > 0 && alloc.abntReferencesNbr6023.length > 0,
                    severity: alloc.abntReferencesNbr6023.length > 0 ? "ok" : "desvio",
                    detail: alloc.abntReferencesNbr6023.slice(0, 4).join(" | "),
                    targetModule: "Orchestrator.ts"
                }
            ];

            return this.finalizeRunRecord({
                stageId: "etapa_3_matriz_rag_fiscal",
                mode: "ia_real",
                sourceMode,
                startedAt,
                apiCallsMade: 0, // 0 chamadas Gemini LLM (apenas consulta RAG OpenAlex/SciELO/local)
                modelUsed: "rag-servidor (0 LLM)",
                checks,
                inputsSnapshot: { sourceMode, effectiveCourse, temaE },
                rawOutput: {
                    matrizUsada: ctx.matrizAtiva || null,
                    ragSummary: {
                        validatedWorksCount: report.validatedWorks.length,
                        citationCardsCount: report.citationCards.length,
                        discardedCount: report.discardedZeroToleranceCount,
                        abntReferencesCount: alloc.abntReferencesNbr6023.length,
                        sampleReferences: alloc.abntReferencesNbr6023.slice(0, 6)
                    }
                }
            });
        } catch (err: any) {
            return this.finalizeRunRecord({
                stageId: "etapa_3_matriz_rag_fiscal",
                mode: "ia_real",
                sourceMode,
                startedAt,
                apiCallsMade: 0,
                modelUsed: "rag-servidor (0 LLM)",
                checks: [],
                inputsSnapshot: { sourceMode, effectiveCourse, temaE },
                errorMessage: sanitizeErrorManagementText(String(err?.message || err))
            });
        }
    }

    // =========================================================================
    // ETAPA 4 (FOCO PRINCIPAL): SUMÁRIO — PARSE, MPL, ABNT QUADRO 17 & FIDELIDADE
    // =========================================================================
    public evaluateSumarioChecks(params: {
        rawSumario: string;
        pages: number;
        docFont: string;
        course: string;
        matriz: MatrizMetodologica | null;
        fiscalAudit?: any;
    }): { checks: StageAuditCheck[]; htmlRenderizadoA4: string } {
        const { rawSumario, pages, docFont, course, matriz } = params;
        const checks: StageAuditCheck[] = [];
        const trimmedRaw = String(rawSumario || "").trim();

        if (!trimmedRaw) {
            checks.push({
                code: "E4-SUMARIO-VAZIO",
                label: "Existência de Sumário para auditoria",
                category: "Pré-condição",
                expected: "Texto bruto do Sumário preenchido.",
                actual: "Sumário vazio no estado selecionado.",
                passed: false,
                severity: "critico",
                detail: "Gere o Sumário no workspace ou selecione o Benchmark OPT-01 para auditar.",
                targetModule: "AcademicEngine.ts"
            });
            return { checks, htmlRenderizadoA4: "" };
        }

        // 1. Parse linha-a-linha & ruído de formatação bruta
        const parsed = AcademicEngine.parseChapters(trimmedRaw);
        const repaginated = AcademicEngine.repaginate(parsed.map((p) => ({ ...p })), pages);
        const orphanTitles = parsed.filter((c) => c.title === "TÍTULO NÃO ESPECIFICADO");
        const hasRawArtifacts = trimmedRaw.includes("**") || /<center>/i.test(trimmedRaw);

        checks.push({
            code: "E4-PARSE-LINHA",
            label: "Integridade do parser na mesma linha (parseChapters) e limpeza de saída bruta",
            category: "Parser Estrutural",
            expected: "Todos os capítulos parseados com número + título na mesma linha, sem marcadores HTML/Markdown brutos.",
            actual: `${parsed.length} itens parseados; órfãos=${orphanTitles.length}; contém HTML/Markdown bruto (** ou <center>)=${hasRawArtifacts ? "SIM" : "NÃO"}.`,
            passed: parsed.length >= 4 && orphanTitles.length === 0 && !hasRawArtifacts,
            severity: orphanTitles.length > 0 ? "critico" : hasRawArtifacts ? "desvio" : "ok",
            detail: hasRawArtifacts
                ? "GenesisAI.ts pede 'APENAS o texto... um item por linha', mas o modelo devolveu '<center>SUMÁRIO</center>' e '**...**' armazenados diretamente em state.sumario (AcademicEngine.clean remove apenas na renderização, não limpa state.sumario)."
                : "Saída limpa e 100% parseada na mesma linha.",
            targetModule: "GenesisAI.ts / AcademicEngine.ts"
        });

        // 2. Paridade 1:1 Objetivos Específicos <-> Capítulos de Desenvolvimento
        const introItem = parsed.find((c) => c.level === 1 && c.title.toUpperCase().includes("INTRODUÇÃO"));
        const conclItem = parsed.find(
            (c) =>
                c.level === 1 &&
                (c.title.toUpperCase().includes("CONCLUSÃO") || c.title.toUpperCase().includes("CONSIDERAÇÕES FINAIS"))
        );
        const refItem = parsed.find((c) => c.title.toUpperCase().includes("REFERÊNCIAS"));
        const devLevel1 = parsed.filter(
            (c) =>
                c.level === 1 &&
                !c.title.toUpperCase().includes("INTRODUÇÃO") &&
                !c.title.toUpperCase().includes("CONCLUSÃO") &&
                !c.title.toUpperCase().includes("CONSIDERAÇÕES FINAIS") &&
                !c.title.toUpperCase().includes("REFERÊNCIAS")
        );
        const expectedDevCount = matriz?.objetivos_especificos?.length || devLevel1.length || 3;
        const expectedDevNumbers = Array.from({ length: expectedDevCount }, (_, idx) => String(idx + 2));
        const actualDevNumbers = devLevel1.map((c) => c.number);
        const seqMatches =
            Boolean(introItem && introItem.number === "1") &&
            Boolean(conclItem && conclItem.number === String(expectedDevCount + 2)) &&
            Boolean(refItem && refItem.number === "" && refItem.level === 0) &&
            JSON.stringify(actualDevNumbers) === JSON.stringify(expectedDevNumbers);

        checks.push({
            code: "E4-PARIDADE-CAPITULOS",
            label: "Paridade 1:1 Objetivos Específicos <-> Capítulos Nível 1",
            category: "Estrutura Macro",
            expected: `Cap 1 INTRODUÇÃO, Desenvolvimento [${expectedDevNumbers.join(", ")}] (${expectedDevCount} capítulos), Cap ${expectedDevCount + 2} CONCLUSÃO e REFERÊNCIAS sem número.`,
            actual: `Intro=${introItem?.number || "ausente"}, Dev=[${actualDevNumbers.join(", ")}] (${devLevel1.length}), Conclusão=${conclItem?.number || "ausente"}, Ref=${refItem ? (refItem.number === "" ? "sem número" : refItem.number) : "ausente"}.`,
            passed: seqMatches,
            severity: seqMatches ? "ok" : "critico",
            detail: seqMatches
                ? "Sequência numérica macro 100% alinhada aos objetivos específicos."
                : "Divergência entre a contagem de objetivos específicos e capítulos Nível 1 gerados.",
            targetModule: "GenesisAI.ts / AcademicEngine.ts"
        });

        // 3. Matemática MPL (calculateVolume vs calculateSubchapters vs parâmetro totalPages em GenesisAI)
        const targetSubchapters = AcademicEngine.calculateSubchapters(pages);
        const vol = AcademicEngine.calculateVolume(pages, docFont);
        const expectedFromVolume = Math.max(1, Math.floor(vol.development / 1.5));
        const planCustomPages = AcademicEngine.calculateChapterStructurePlan(16, expectedDevCount);
        const planDefaultPages = AcademicEngine.calculateChapterStructurePlan(pages, expectedDevCount);
        const genesisAcceptsTotalPages = GenesisAI.prototype.nameStructure.toString().includes("totalPages");
        const mplUnifiedOk =
            targetSubchapters === expectedFromVolume &&
            planCustomPages.targetSubchaptersCount !== AcademicEngine.calculateChapterStructurePlan(22, expectedDevCount).targetSubchaptersCount &&
            genesisAcceptsTotalPages;

        checks.push({
            code: "E4-MPL-FORMULAS",
            label: "Consistência Matemática MPL (calculateSubchapters x calculateVolume x GenesisAI)",
            category: "Matemática MPL",
            expected: "calculateSubchapters unificado com calculateVolume e GenesisAI.nameStructure usando totalPages real do projeto.",
            actual: `P=${pages} | Volume: I=${vol.intro}, D=${vol.development}, C=${vol.conclusion} | alvoSub=${targetSubchapters} (=floor(${vol.development}/1.5)=${expectedFromVolume}) | P=16->${planCustomPages.targetSubchaptersCount} subcaps | GenesisAI.totalPages=${genesisAcceptsTotalPages ? "SIM" : "NÃO"}.`,
            passed: mplUnifiedOk,
            severity: mplUnifiedOk ? "ok" : "desvio",
            detail: mplUnifiedOk
                ? `Fórmulas MPL 100% unificadas via SystemConfig (${SystemConfig.mplIntroPercent}% / ${SystemConfig.mplConclusionPercent}%) e GenesisAI.nameStructure parametrizado com totalPages=${pages} (plano=${planDefaultPages.targetSubchaptersCount} subcapítulos).`
                : "Divergência detectada entre calculateSubchapters, calculateVolume ou parâmetro fixo em GenesisAI.",
            targetModule: "GenesisAI.ts / AcademicEngine.ts"
        });

        // 4. Quantidade de Subcapítulos + Regra Anti-Gêmeos
        const devSubsections = parsed.filter((c) => c.level >= 2);
        const countsByChapter: Record<string, number> = {};
        devLevel1.forEach((ch) => {
            countsByChapter[ch.number] = parsed.filter(
                (item) => item.level >= 2 && item.number.startsWith(`${ch.number}.`)
            ).length;
        });
        const distValues = Object.values(countsByChapter);
        const hasTwins = new Set(distValues).size < distValues.length;
        const diffTarget = Math.abs(devSubsections.length - targetSubchapters);

        checks.push({
            code: "E4-SUBCAPITULOS-E-GEMEOS",
            label: "Alvo de Subcapítulos (TSAC) e Regra Anti-Gêmeos",
            category: "Distribuição TSAC",
            expected: `~${targetSubchapters} subcapítulos (tolerância ±2) com quantidades assimétricas entre capítulos de desenvolvimento.`,
            actual: `${devSubsections.length} subcapítulos gerados (alvo=${targetSubchapters}, dif=${diffTarget}). Distribuição por capítulo: ${JSON.stringify(countsByChapter)} | Gêmeos=${hasTwins ? "SIM" : "NÃO"}.`,
            passed: diffTarget <= 2 && !hasTwins,
            severity: diffTarget > 2 || hasTwins ? "desvio" : "ok",
            detail: !hasTwins && diffTarget <= 2
                ? "Quantidade de subcapítulos e assimetria entre capítulos atendem ao plano."
                : "Distribuição de subcapítulos fora da tolerância ou capítulos com mesma quantidade.",
            targetModule: "GenesisAI.ts"
        });

        // 5. ABNT / Manual Fiocruz Quadro 17 — Caixa de Nível 3+ efetivamente renderizada em renderTOC
        const htmlRenderizadoA4 = AcademicEngine.renderTOC(trimmedRaw, pages, docFont);
        const level3PlusItems = parsed.filter((c) => c.level >= 3);
        const upperLevel3Violations: string[] = [];
        level3PlusItems.forEach((item) => {
            const renderedTitle = AcademicEngine.formatSectionTitleByLevel(item.title, item.level);
            const renderedInHtml = htmlRenderizadoA4.includes(renderedTitle);
            if (!renderedInHtml) {
                upperLevel3Violations.push(`${item.number} não renderizado como "${renderedTitle}"`);
                return;
            }
            const headPart = renderedTitle.includes(":") ? renderedTitle.split(":")[0].trim() : renderedTitle;
            const nonAcronymUpperWords = headPart
                .split(/\s+/)
                .filter((w) => w.length > 5 && w === w.toUpperCase());
            if (nonAcronymUpperWords.length > 0 || (headPart === headPart.toUpperCase() && headPart.length > 5)) {
                upperLevel3Violations.push(`${item.number} "${renderedTitle}"`);
            }
        });

        checks.push({
            code: "E4-FIOCRUZ-Q17-CAIXA",
            label: "Quadro 17 Fiocruz — Caixa Alta vs Caixa Baixa nos Níveis 3, 4 e 5 (renderTOC)",
            category: "Norma ABNT / Fiocruz",
            expected: "Níveis 1 e 2: CAIXA ALTA. Níveis 3, 4 e 5: apenas 1ª letra maiúscula (Sentence case + siglas) no TOC renderizado, inclusive antes dos ':'.",
            actual:
                level3PlusItems.length === 0
                    ? "Nenhuma seção de nível 3+ presente."
                    : upperLevel3Violations.length === 0
                      ? `${level3PlusItems.length}/${level3PlusItems.length} seções de Nível 3+ renderizadas em caixa baixa (Sentence case) conforme Quadro 17.`
                      : `${upperLevel3Violations.length} seção(ões) de Nível 3+ em CAIXA ALTA indevida no TOC renderizado (${upperLevel3Violations.slice(0, 3).join("; ")}).`,
            passed: upperLevel3Violations.length === 0,
            severity: upperLevel3Violations.length === 0 ? "ok" : "critico",
            detail:
                upperLevel3Violations.length > 0
                    ? `Violações encontradas na renderização Quadro 17: ${upperLevel3Violations.join(" | ")}`
                    : `AcademicEngine.renderTOC normaliza Níveis 3–5 corretamente (${level3PlusItems.map((i) => `${i.number} -> "${AcademicEngine.formatSectionTitleByLevel(i.title, i.level)}"`).slice(0, 2).join(" | ")}).`,
            targetModule: "AcademicEngine.ts / GenesisAI.ts"
        });

        // 6. Regra do Pivot (:), subtítulo minúsculo, ausência de "Capítulo" e ponto final após número
        const pivotViolations: string[] = [];
        const numberingPunctViolations: string[] = [];
        parsed.forEach((item) => {
            if (/^cap[ií]tulo\b/i.test(item.title)) {
                pivotViolations.push(`${item.number} contém palavra 'Capítulo'`);
            }
            if (item.title.includes(":")) {
                const sub = item.title.split(":").slice(1).join(":").trim();
                if (sub && sub !== sub.toLowerCase()) {
                    // Verifica se tem maiúsculas indevidas no subtítulo (heurística ignorando siglas curtas)
                    const nonAcronymUpper = sub.split(/\s+/).filter((w) => w.length > 3 && w === w.toUpperCase());
                    if (nonAcronymUpper.length > 0) {
                        pivotViolations.push(`${item.number} subtítulo com caixa alta: "${sub}"`);
                    }
                }
            }
            if (/\.$/.test(item.number)) {
                numberingPunctViolations.push(item.number);
            }
        });

        checks.push({
            code: "E4-PIVOT-NUMERACAO",
            label: "Regra do Pivot (subtítulo minúsculo) e numeração sem ponto final",
            category: "Norma ABNT / Fiocruz",
            expected: "Subtítulo após ':' em minúsculo, sem palavra 'Capítulo' e sem ponto após último dígito.",
            actual: `Violações Pivot=${pivotViolations.length}; Pontuação numérica=${numberingPunctViolations.length}`,
            passed: pivotViolations.length === 0 && numberingPunctViolations.length === 0,
            severity: pivotViolations.length === 0 && numberingPunctViolations.length === 0 ? "ok" : "desvio",
            detail:
                pivotViolations.length === 0 && numberingPunctViolations.length === 0
                    ? "Subtítulos e numeração progressiva limpos."
                    : [...pivotViolations, ...numberingPunctViolations].join(" | "),
            targetModule: "AcademicEngine.ts"
        });

        // 7. Paginação Virtual (repaginate — lógica matemática protegida por AGENTS_md)
        const numericPages = repaginated.map((c) => ({
            item: `${c.number || c.title}`,
            level: c.level,
            page: parseInt(c.page, 10)
        }));
        let monotonic = true;
        const collisions: string[] = [];
        const seenPages = new Map<number, string>();
        for (let i = 0; i < numericPages.length; i++) {
            const curr = numericPages[i];
            if (Number.isNaN(curr.page) || curr.page < 1 || curr.page > pages + 1) {
                monotonic = false;
            }
            if (i > 0 && curr.page < numericPages[i - 1].page) {
                monotonic = false;
            }
            if (seenPages.has(curr.page)) {
                collisions.push(`pág ${curr.page}: ${seenPages.get(curr.page)} e ${curr.item}`);
            } else {
                seenPages.set(curr.page, curr.item);
            }
        }
        const devLevel1Pages = repaginated
            .filter((c) => c.level === 1 && !/INTRODUÇÃO|CONCLUSÃO|CONSIDERAÇÕES/i.test(c.title))
            .map((c) => parseInt(c.page, 10));
        const devChaptersDistinctPages = new Set(devLevel1Pages).size === devLevel1Pages.length;
        const refPageOk = Number(refItem ? repaginated.find((r) => r.title === "REFERÊNCIAS")?.page : 0) === pages + 1;
        const paginationOk = monotonic && refPageOk && devChaptersDistinctPages;

        checks.push({
            code: "E4-PAGINACAO-VIRTUAL",
            label: "Sequência de Paginação Virtual (repaginate protegido por AGENTS_md)",
            category: "Paginação Física",
            expected: `Ordem crescente contínua de 1 até ${pages}, capítulos Nível 1 em páginas distintas e REFERÊNCIAS na pág. ${pages + 1}.`,
            actual: `Monotônica=${monotonic ? "SIM" : "NÃO"} | Caps Nível 1 distintos=${devChaptersDistinctPages ? "SIM" : "NÃO"} (${devLevel1Pages.join(",")}) | REFERÊNCIAS pág=${refItem ? repaginated.find((r) => r.title === "REFERÊNCIAS")?.page : "—"} (subitens no mesmo intervalo=${collisions.length}).`,
            passed: paginationOk,
            severity: !paginationOk ? "critico" : "ok",
            detail: paginationOk
                ? `Paginação virtual monotônica e capítulos principais espaçados (${devLevel1Pages.join(" -> ")}), preservando repaginate conforme AGENTS_md.`
                : `Regressão detectada na paginação virtual: monotonic=${monotonic}, refPageOk=${refPageOk}, devDistinct=${devChaptersDistinctPages}.`,
            targetModule: "AcademicEngine.ts"
        });

        // 8. Fidelidade Temática & Detecção de Subseções Extrapoladas / Subdetalhamento
        if (matriz) {
            const matrixTokens = new Set<string>([
                ...normalizeTextTokens(course),
                ...normalizeTextTokens(matriz.tema),
                ...normalizeTextTokens(matriz.problema),
                ...normalizeTextTokens(matriz.objetivo_geral),
                ...(matriz.objetivos_especificos || []).flatMap((o) => normalizeTextTokens(o))
            ]);
            // Adiciona termos pedagógicos naturalmente esperados quando presentes na matriz
            const extrapolatedCandidates: string[] = [];
            const lowCoverageChapters: string[] = [];

            devLevel1.forEach((ch, idx) => {
                const objText = matriz.objetivos_especificos?.[idx] || "";
                const objTokens = new Set([
                    ...normalizeTextTokens(objText),
                    ...normalizeTextTokens(matriz.tema),
                    ...normalizeTextTokens(matriz.objetivo_geral)
                ]);
                const subs = parsed.filter((s) => s.level >= 2 && s.number.startsWith(`${ch.number}.`));
                const allChapterText = `${ch.title} ${subs.map((s) => s.title).join(" ")}`;
                const chTokens = normalizeTextTokens(allChapterText);
                const overlapObj = chTokens.filter((t) => objTokens.has(t)).length;

                if (overlapObj === 0 || subs.length < 2) {
                    lowCoverageChapters.push(
                        `Cap ${ch.number} (subseções=${subs.length}, aderência=${overlapObj} tokens ao Obj ${idx + 1})`
                    );
                }

                subs.forEach((sub) => {
                    const subLeft = sub.title.split(":")[0];
                    const leftTokens = normalizeTextTokens(subLeft);
                    const matched = leftTokens.filter((t) => matrixTokens.has(t));
                    if (leftTokens.length > 0 && matched.length === 0) {
                        extrapolatedCandidates.push(`${sub.number} ${sub.title}`);
                    }
                });
            });

            const fidelityOk = extrapolatedCandidates.length === 0 && lowCoverageChapters.length === 0;
            checks.push({
                code: "E4-FIDELIDADE-EXTRAPOLACAO",
                label: "Fidelidade à Matriz e detecção de subseções extrapoladas / subdetalhadas",
                category: "Coerência Semântica",
                expected: "Subseções derivadas diretamente dos objetivos confirmados, sem introduzir novos recortes (ex.: tecnologia, formação docente) nem subdetalhar capítulo.",
                actual: `Possíveis extrapolações=${extrapolatedCandidates.length}; Capítulos com baixa densidade/cobertura=${lowCoverageChapters.length}.`,
                passed: fidelityOk,
                severity: extrapolatedCandidates.length > 0 ? "desvio" : lowCoverageChapters.length > 0 ? "desvio" : "ok",
                detail: fidelityOk
                    ? "Todas as subseções permanecem dentro do vocabulário e recorte da matriz."
                    : `Capítulos subdetalhados/fracos: [${lowCoverageChapters.join(" | ") || "nenhum"}]. Subseções candidatas a extrapolação fora da matriz: [${extrapolatedCandidates.join(" | ") || "nenhuma"}].`,
                targetModule: "GenesisAI.ts"
            });
        }

        // 9. Contrato atualizado de FiscalAgent.auditSummary
        const contractPromptSample = FISCAL_PROMPT_TEMPLATE(
            trimmedRaw,
            course || "Pedagogia",
            matriz?.tema || "Tema de Teste",
            true,
            matriz || {
                tema: "Tema de Teste",
                problema: "Problema de Teste",
                objetivo_geral: "Objetivo Geral",
                objetivos_especificos: ["Obj 1", "Obj 2", "Obj 3", "Obj 4"]
            },
            targetSubchapters
        );
        const promptHasExactDevCount = contractPromptSample.includes(
            `ESTRITAMENTE ${matriz?.objetivos_especificos?.length || 4} capítulos principais de Desenvolvimento`
        );
        const promptHasAntiExtrapolation = contractPromptSample.includes("ANTI-EXTRAPOLAÇÃO");
        const promptHasQuadro17 = contractPromptSample.includes("Níveis 3, 4 e 5: apenas a primeira letra maiúscula");
        const contractUpdated = promptHasExactDevCount && promptHasAntiExtrapolation && promptHasQuadro17;

        checks.push({
            code: "E4-FISCAL-SUMARIO-CONTRATO",
            label: "Contrato de auditoria de Sumário (FiscalAgent.auditSummary)",
            category: "Auditoria Fiscal",
            expected: "FiscalAgent.auditSummary aceita matriz completa (objetivos_especificos) + targetSubchapters, valida paridade N+2, Quadro 17 e anti-extrapolação.",
            actual: `Paridade N=${matriz?.objetivos_especificos?.length || 4}=${promptHasExactDevCount ? "SIM" : "NÃO"} | Anti-Extrapolação=${promptHasAntiExtrapolation ? "SIM" : "NÃO"} | Quadro 17=${promptHasQuadro17 ? "SIM" : "NÃO"}`,
            passed: contractUpdated,
            severity: contractUpdated ? "ok" : "desvio",
            detail: params.fiscalAudit
                ? `Parecer Fiscal anexado (${params.fiscalAudit.status}, score=${params.fiscalAudit.score}) com contrato completo de Matriz e Quadro 17.`
                : contractUpdated
                  ? "Contrato de FiscalAgent.auditSummary atualizado para auditar paridade 1:1 dos objetivos específicos, Quadro 17 Fiocruz e anti-extrapolação."
                  : "Contrato de FiscalAgent.auditSummary incompleto.",
            targetModule: "FiscalAgent.ts / EditheMatrixBridge.ts"
        });

        return { checks, htmlRenderizadoA4 };
    }

    public runStage4Deterministic(
        sourceMode: AuditSourceMode = "benchmark_opt01",
        workspaceState?: WorkspaceAuditSnapshot | null
    ): StageAuditRunRecord {
        const startedAt = Date.now();
        const ctx = resolveAuditContext(sourceMode, workspaceState);
        const pages = Number(ctx.pages || 22);
        const docFont = String(ctx.docFont || "Arial");
        const rawSumario = String(ctx.sumario || "");
        const matriz = ctx.matrizAtiva || null;

        const { checks, htmlRenderizadoA4 } = this.evaluateSumarioChecks({
            rawSumario,
            pages,
            docFont,
            course: String(ctx.course || ""),
            matriz
        });

        return this.finalizeRunRecord({
            stageId: "etapa_4_sumario_abnt",
            mode: "deterministico",
            sourceMode,
            startedAt,
            apiCallsMade: 0,
            modelUsed: null,
            checks,
            inputsSnapshot: {
                sourceMode,
                course: ctx.course,
                theme: ctx.theme,
                pages,
                docFont,
                targetSubchaptersCalculated: AcademicEngine.calculateSubchapters(pages),
                objetivosCount: matriz?.objetivos_especificos?.length || 0
            },
            rawOutput: {
                sumarioBruto: rawSumario,
                htmlRenderizadoA4,
                matrizUsada: matriz
            }
        });
    }

    public async runStage4RealSumario(
        sourceMode: AuditSourceMode = "benchmark_opt01",
        workspaceState?: WorkspaceAuditSnapshot | null,
        options?: { includeFiscalAudit?: boolean }
    ): Promise<StageAuditRunRecord> {
        const startedAt = Date.now();
        const ctx = resolveAuditContext(sourceMode, workspaceState);
        const pages = Number(ctx.pages || 22);
        const docFont = String(ctx.docFont || "Arial");
        const matriz = ctx.matrizAtiva || null;
        const effectiveCourse = resolveEffectiveAcademicCourse({
            course: String(ctx.course || "Pedagogia"),
            editheSession: ctx.editheSession || undefined,
            editheLink: ctx.editheLink || undefined
        }) || "Pedagogia";

        if (!matriz) {
            return this.finalizeRunRecord({
                stageId: "etapa_4_sumario_abnt",
                mode: "ia_real",
                sourceMode,
                startedAt,
                apiCallsMade: 0,
                modelUsed: null,
                checks: [],
                inputsSnapshot: { sourceMode, pages, docFont },
                errorMessage: "Nenhuma MatrizMetodologica ativa encontrada para enviar ao GenesisAI.nameStructure."
            });
        }

        let apiCallsMade = 0;
        try {
            const targetSubchapters = AcademicEngine.calculateSubchapters(pages);
            const ai = new GenesisAI();
            apiCallsMade += 1;
            const generatedSumario = await ai.nameStructure(matriz, targetSubchapters, pages);

            let fiscalAudit: any = null;
            if (options?.includeFiscalAudit) {
                const fiscal = new FiscalAgent();
                apiCallsMade += 1;
                fiscalAudit = await fiscal.auditSummary(
                    generatedSumario,
                    effectiveCourse,
                    String(matriz.tema || ctx.theme || ""),
                    matriz,
                    targetSubchapters
                );
            }

            const { checks, htmlRenderizadoA4 } = this.evaluateSumarioChecks({
                rawSumario: generatedSumario,
                pages,
                docFont,
                course: effectiveCourse,
                matriz,
                fiscalAudit
            });

            if (fiscalAudit) {
                checks.push({
                    code: "E4-FISCAL-IA-PARECER",
                    label: "Parecer em tempo real do FiscalAgent.auditSummary",
                    category: "Auditoria Fiscal Real",
                    expected: "Status DEFERIDO com score >= 80 e alinhamento estrutural.",
                    actual: `Status=${fiscalAudit.status} | Score=${fiscalAudit.score}`,
                    passed: fiscalAudit.status === "DEFERIDO",
                    severity: fiscalAudit.status === "DEFERIDO" ? "ok" : "critico",
                    detail: String(fiscalAudit.feedback || "Sem feedback"),
                    targetModule: "FiscalAgent.ts"
                });
            }

            return this.finalizeRunRecord({
                stageId: "etapa_4_sumario_abnt",
                mode: "ia_real",
                sourceMode,
                startedAt,
                apiCallsMade,
                modelUsed: GENESIS_MODEL,
                checks,
                inputsSnapshot: {
                    sourceMode,
                    course: effectiveCourse,
                    theme: matriz.tema,
                    pages,
                    docFont,
                    targetSubchapters
                },
                rawOutput: {
                    sumarioBruto: generatedSumario,
                    htmlRenderizadoA4,
                    matrizUsada: matriz,
                    fiscalAudit
                }
            });
        } catch (err: any) {
            return this.finalizeRunRecord({
                stageId: "etapa_4_sumario_abnt",
                mode: "ia_real",
                sourceMode,
                startedAt,
                apiCallsMade,
                modelUsed: GENESIS_MODEL,
                checks: [],
                inputsSnapshot: { sourceMode, course: effectiveCourse, pages, docFont },
                errorMessage: sanitizeErrorManagementText(String(err?.message || err))
            });
        }
    }

    public async runAllDeterministic(
        sourceMode: AuditSourceMode = "benchmark_opt01",
        workspaceState?: WorkspaceAuditSnapshot | null
    ): Promise<StageAuditRunRecord[]> {
        const r1 = this.runStage1Deterministic(sourceMode, workspaceState);
        const r2 = this.runStage2Deterministic(sourceMode, workspaceState);
        const r3 = await this.runStage3Deterministic(sourceMode, workspaceState);
        const r4 = this.runStage4Deterministic(sourceMode, workspaceState);
        return [r1, r2, r3, r4];
    }

    public sendDeviationsToErrorManagement(runId: string): ErrorRecord | null {
        const run = this.getRunById(runId);
        if (!run) return null;
        const failedChecks = run.checks.filter((c) => !c.passed);
        if (failedChecks.length === 0) return null;

        const expectedList = failedChecks.map((c) => `• [${c.code}] ${c.expected}`).join("\n");
        const actualList = failedChecks.map((c) => `• [${c.code}] ${c.actual} — ${c.detail}`).join("\n");

        const created = errorManagementService.createRecord({
            id: errorManagementService.suggestNextId("OCOR"),
            titulo: `Desvios em ${run.stageLabel} (${failedChecks.length} ocorrência${failedChecks.length > 1 ? "s" : ""})`,
            descricao: `Execução ${run.runId} (${run.mode} / ${run.sourceMode}) identificou ${failedChecks.length} desvio(s) em relação aos critérios esperados da etapa.`,
            localizacao: {
                fase: "Auditoria por Etapa (Editor Alfa)",
                modulo: Array.from(new Set(failedChecks.map((c) => c.targetModule).filter(Boolean))).join(" | ") || run.stageLabel,
                etapa: run.stageLabel
            },
            esperado: expectedList,
            ocorrido: actualList,
            origem: "ocorrencia_tecnica",
            situacao: "em_analise",
            defeitoConfirmado: false,
            diagnosticoInicial: `Mapeamento automático de desvios pela bateria ${run.mode} na etapa ${run.stageLabel} em ${run.timestamp}. Pendente priorização cirúrgica pelo usuário.`,
            autorOuFonte: "StageAuditService (Testes por Etapa)",
            evidenciasIniciais: [
                {
                    tipo: "teste",
                    referencia: `StageAudit:${run.runId}`,
                    descricao: `${run.summaryStats.passedCount}/${run.summaryStats.totalChecks} aprovados; desvios: ${failedChecks.map((c) => c.code).join(", ")}`
                }
            ]
        });

        run.linkedErrorRecordId = created.id;
        this.persistToStorage();
        this.syncRunToServer(run).catch(() => {});
        this.notify();
        return created;
    }

    public exportRunsAsJson(stageId?: AuditStageId): string {
        this.loadFromStorage();
        const filtered = stageId ? this.runs.filter((r) => r.stageId === stageId) : this.runs;
        const payload = {
            aplicativo: "Editor Alfa",
            modulo: "Testes e Auditoria por Etapa",
            versaoEsquema: 1,
            exportadoEm: new Date().toISOString(),
            filtroEtapa: stageId || "todas",
            totalExecucoes: filtered.length,
            execucoes: filtered
        };
        return sanitizeErrorManagementText(JSON.stringify(payload, null, 2));
    }
}

export const stageAuditService = new StageAuditService();
