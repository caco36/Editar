import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
    DIV002_SUPERSEDED_RULES_HISTORY,
    EDITHE_THEMES_CACHE_VERSION,
    EditheAgent,
    EditheAiCallTraceRecord,
    EditheAuditCandidateOptionInput,
    EditheConsolidatedBase,
    EditheRecordItem
} from "./src/services/EditheAgent.js";
import { GeminiBrowserClient, redactSensitiveText } from "./src/services/GeminiClient.js";
import { EditheJourneyUI } from "./src/ui/EditheJourneyUI.js";
import { FiscalAgent } from "./src/services/FiscalAgent.js";
import { GenesisAI } from "./src/services/GenesisAI.js";
import { SearchAgent } from "./src/services/SearchAgent.js";
import { AcademicEngine } from "./src/logic/AcademicEngine.js";
import {
    AppPipelineStateSlice,
    canAdvanceWithValidatedSummary,
    captureBaseConfirmationSnapshot,
    computeBaseFingerprint,
    computeResearchOptionFingerprint,
    confirmSelectedOptionFromEdithe10,
    createEmptyEditheLink,
    evaluateEditheLink,
    executeSummaryStructurePipeline,
    recordSelectedThemeFromEdithe10,
    selectProvisionalOptionFromEdithe10
} from "./src/logic/EditheMatrixBridge.js";
import {
    DIV002_PRESERVED_ARTIFACT_PATH,
    DIV002_V6_PRECISION_OBSERVATIONS,
    DIV002_V6_PRESERVED_BATCH,
    buildDiv002EngineHandoffDemonstration,
    getDiv002PrecisionObservation,
    hydrateStateWithPreservedDiv002V6Batch,
    isSessionUsingPreservedDiv002Batch
} from "./src/config/Div002PreservedV6Fixture.js";

export const DEFAULT_DIV002_EVIDENCE_REL_PATH = "artifacts/div002_test_evidence.json";
export const DEFAULT_DIV002_DET_EVIDENCE_REL_PATH = "artifacts/div002_det_evidence.json";
export const DEFAULT_DIV002_SEM02_EVIDENCE_REL_PATH = "artifacts/div002_sem02_evidence.json";

function resolveEvidenceArtifactPath(): string {
    const customPath = process.env.DIV002_EVIDENCE_PATH?.trim();
    if (customPath) {
        return path.resolve(process.cwd(), customPath);
    }
    const defaultRel =
        evidenceArtifactState.metadados.mode === "det"
            ? DEFAULT_DIV002_DET_EVIDENCE_REL_PATH
            : evidenceArtifactState.metadados.mode === "sem02"
              ? DEFAULT_DIV002_SEM02_EVIDENCE_REL_PATH
              : DEFAULT_DIV002_EVIDENCE_REL_PATH;
    return path.resolve(process.cwd(), defaultRel);
}

interface PersistedCallEvidenceRecord {
    entrada: {
        course: string;
        baseFingerprint: string;
        baseSnapshot: EditheConsolidatedBase;
        candidates?: EditheAuditCandidateOptionInput[];
        request: {
            model: string;
            contents: string;
            config: Record<string, unknown>;
        };
    };
    respostaBruta: string | null;
    resultadoProcessado: unknown;
    metadados: {
        stage: string;
        traceId: number;
        step: string;
        timestamp: string;
        requestedModel: string;
        effectiveModel: string | null;
        fromServerCache: boolean;
        error: string | null;
    };
    tentativas: EditheAiCallTraceRecord["internalAttempts"];
}

interface PersistedStageEvidenceRecord {
    stage: string;
    status: "running" | "passed" | "failed";
    startedAt: string;
    finishedAt: string | null;
    metadados: Record<string, unknown>;
    error: string | null;
}

export const STRICT_TEST_MODEL = "gemini-3-flash-preview" as const;
export const MAX_REAL_PROVIDER_ATTEMPTS = 5;
export const MAX_SEM02_PROVIDER_ATTEMPTS = 4;

export interface StrictBatteryBudgetState {
    strictModelOnly: string;
    maxProviderAttemptsBudget: number;
    backendRequestsTotal: number;
    providerAttemptsTotal: number;
    providerAttemptsBreakdown: {
        success: number;
        emptyResponse: number;
        error: number;
    };
    blockedRequestsDueToBudget: number;
}

function createInitialBudgetState(maxBudget = MAX_REAL_PROVIDER_ATTEMPTS): StrictBatteryBudgetState {
    return {
        strictModelOnly: STRICT_TEST_MODEL,
        maxProviderAttemptsBudget: maxBudget,
        backendRequestsTotal: 0,
        providerAttemptsTotal: 0,
        providerAttemptsBreakdown: {
            success: 0,
            emptyResponse: 0,
            error: 0
        },
        blockedRequestsDueToBudget: 0
    };
}

interface Div002SanitizedEvidenceArtifact {
    schemaVersion: typeof EDITHE_THEMES_CACHE_VERSION;
    metadados: {
        artifactPath: string;
        mode: string;
        status: "running" | "passed" | "failed";
        startedAt: string;
        finishedAt: string | null;
        realAiCallsTotal: number;
        strictModelOnly: string;
        maxProviderAttemptsBudget: number;
        backendRequestsTotal: number;
        providerAttemptsTotal: number;
        providerAttemptsBreakdown: {
            success: number;
            emptyResponse: number;
            error: number;
        };
        blockedRequestsDueToBudget: number;
        error: {
            name: string;
            message: string;
            stack?: string;
        } | null;
    };
    etapas: PersistedStageEvidenceRecord[];
    registrosChamadas: PersistedCallEvidenceRecord[];
}

interface RegisteredEvidenceAgentContext {
    stage: string;
    agent: EditheAgent;
    course: string;
    baseSnapshot: EditheConsolidatedBase;
    baseFingerprint: string;
    candidates?: EditheAuditCandidateOptionInput[];
    flushedTraceIds: Set<number>;
}

const registeredEvidenceAgents: RegisteredEvidenceAgentContext[] = [];
const globalRealBatteryBudget: StrictBatteryBudgetState = createInitialBudgetState(MAX_REAL_PROVIDER_ATTEMPTS);

const evidenceArtifactState: Div002SanitizedEvidenceArtifact = {
    schemaVersion: EDITHE_THEMES_CACHE_VERSION,
    metadados: {
        artifactPath: DEFAULT_DIV002_EVIDENCE_REL_PATH,
        mode: "all",
        status: "running",
        startedAt: new Date().toISOString(),
        finishedAt: null,
        realAiCallsTotal: 0,
        strictModelOnly: STRICT_TEST_MODEL,
        maxProviderAttemptsBudget: MAX_REAL_PROVIDER_ATTEMPTS,
        backendRequestsTotal: 0,
        providerAttemptsTotal: 0,
        providerAttemptsBreakdown: {
            success: 0,
            emptyResponse: 0,
            error: 0
        },
        blockedRequestsDueToBudget: 0,
        error: null
    },
    etapas: [],
    registrosChamadas: []
};

function syncGlobalBudgetToEvidence(): void {
    evidenceArtifactState.metadados.strictModelOnly = globalRealBatteryBudget.strictModelOnly;
    evidenceArtifactState.metadados.maxProviderAttemptsBudget = globalRealBatteryBudget.maxProviderAttemptsBudget;
    evidenceArtifactState.metadados.backendRequestsTotal = globalRealBatteryBudget.backendRequestsTotal;
    evidenceArtifactState.metadados.providerAttemptsTotal = globalRealBatteryBudget.providerAttemptsTotal;
    evidenceArtifactState.metadados.providerAttemptsBreakdown = {
        ...globalRealBatteryBudget.providerAttemptsBreakdown
    };
    evidenceArtifactState.metadados.blockedRequestsDueToBudget = globalRealBatteryBudget.blockedRequestsDueToBudget;
}

function registerAgentForEvidence(params: {
    stage: string;
    agent: EditheAgent;
    course: string;
    base: EditheConsolidatedBase;
    candidates?: EditheAuditCandidateOptionInput[];
}): void {
    const baseSnapshot: EditheConsolidatedBase = {
        ...params.base,
        objetivosEspecificos: [...(params.base.objetivosEspecificos || [])]
    };
    registeredEvidenceAgents.push({
        stage: params.stage,
        agent: params.agent,
        course: params.course,
        baseSnapshot,
        baseFingerprint: computeBaseFingerprint(baseSnapshot),
        candidates: params.candidates ? params.candidates.map(c => ({ ...c })) : undefined,
        flushedTraceIds: new Set<number>()
    });
}

function beginEvidenceStage(stage: string, initialMeta: Record<string, unknown> = {}): PersistedStageEvidenceRecord {
    const rec: PersistedStageEvidenceRecord = {
        stage,
        status: "running",
        startedAt: new Date().toISOString(),
        finishedAt: null,
        metadados: { ...initialMeta },
        error: null
    };
    evidenceArtifactState.etapas.push(rec);
    return rec;
}

function finishEvidenceStage(
    rec: PersistedStageEvidenceRecord,
    status: "passed" | "failed",
    extraMeta: Record<string, unknown> = {},
    err?: any
): void {
    rec.status = status;
    rec.finishedAt = new Date().toISOString();
    rec.metadados = {
        ...rec.metadados,
        ...extraMeta
    };
    rec.error = err ? redactSensitiveText(String(err?.message || err || "")) : null;
}

function flushRegisteredAgentsToEvidence(): void {
    for (const ctx of registeredEvidenceAgents) {
        const traces = Array.isArray(ctx.agent.aiCallTraces) ? ctx.agent.aiCallTraces : [];
        for (const tr of traces) {
            if (ctx.flushedTraceIds.has(tr.traceId)) continue;
            ctx.flushedTraceIds.add(tr.traceId);
            evidenceArtifactState.registrosChamadas.push({
                entrada: {
                    course: ctx.course,
                    baseFingerprint: ctx.baseFingerprint,
                    baseSnapshot: ctx.baseSnapshot,
                    ...(ctx.candidates ? { candidates: ctx.candidates } : {}),
                    request: {
                        model: tr.request.model,
                        contents: tr.request.contents,
                        config: tr.request.config
                    }
                },
                respostaBruta: tr.rawResponseText,
                resultadoProcessado: tr.processedResult,
                metadados: {
                    stage: ctx.stage,
                    traceId: tr.traceId,
                    step: tr.step,
                    timestamp: tr.timestamp,
                    requestedModel: tr.requestedModel,
                    effectiveModel: tr.effectiveModel,
                    fromServerCache: tr.fromServerCache,
                    error: tr.error
                },
                tentativas: tr.internalAttempts
            });
        }
    }
}

function persistSanitizedEvidenceArtifact(): string {
    syncGlobalBudgetToEvidence();
    flushRegisteredAgentsToEvidence();
    const targetAbsPath = resolveEvidenceArtifactPath();
    const relDisplayPath = path.relative(process.cwd(), targetAbsPath) || DEFAULT_DIV002_EVIDENCE_REL_PATH;
    evidenceArtifactState.metadados.artifactPath = relDisplayPath;
    const sanitizedPayload = EditheAgent.sanitizeWithoutCredentials(evidenceArtifactState);
    fs.mkdirSync(path.dirname(targetAbsPath), { recursive: true });
    fs.writeFileSync(targetAbsPath, `${JSON.stringify(sanitizedPayload, null, 2)}\n`, "utf8");
    return targetAbsPath;
}

const originalFetch = globalThis.fetch;
const localServerFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === "string" && input.startsWith("/")) {
        return originalFetch(`http://127.0.0.1:3000${input}`, init);
    }
    return originalFetch(input as any, init);
}) as typeof fetch;
globalThis.fetch = localServerFetch;

function createStrictBatteryFetchWrapper(
    underlyingFetch: typeof fetch,
    budget: StrictBatteryBudgetState,
    onUpdate?: () => void
): typeof fetch {
    return (async (input: RequestInfo | URL, init?: RequestInit) => {
        const urlStr = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        const isGeminiEndpoint = urlStr.includes("/api/gemini/generate");
        if (!isGeminiEndpoint) {
            return underlyingFetch(input as any, init);
        }

        if (budget.providerAttemptsTotal >= budget.maxProviderAttemptsBudget) {
            budget.blockedRequestsDueToBudget += 1;
            onUpdate?.();
            throw new Error(
                `Orçamento global de ${budget.maxProviderAttemptsBudget} tentativas reais ao provedor atingido (${budget.providerAttemptsTotal}/${budget.maxProviderAttemptsBudget}); requisição ao backend bloqueada antes do envio.`
            );
        }

        let parsedBody: any = null;
        try {
            parsedBody = init?.body ? JSON.parse(String(init.body)) : {};
        } catch {
            throw new Error("Corpo JSON inválido ao preparar requisição para /api/gemini/generate.");
        }

        const requestedModel = typeof parsedBody?.model === "string" ? parsedBody.model.trim() : "";
        if (requestedModel !== budget.strictModelOnly) {
            throw new Error(
                `Modelo solicitado ('${requestedModel}') viola a restrição estrita da bateria ('${budget.strictModelOnly}').`
            );
        }

        const mergedHeaders = new Headers(init?.headers || {});
        if (!mergedHeaders.has("Content-Type")) {
            mergedHeaders.set("Content-Type", "application/json");
        }
        mergedHeaders.set("x-div002-strict-test-mode", "1");

        budget.backendRequestsTotal += 1;
        onUpdate?.();

        let response: Response;
        try {
            response = await underlyingFetch(input as any, {
                ...init,
                headers: mergedHeaders
            });
        } catch (networkErr: any) {
            budget.providerAttemptsTotal += 1;
            budget.providerAttemptsBreakdown.error += 1;
            onUpdate?.();
            throw networkErr;
        }

        const clonedText = await response.clone().text();
        let parsedResp: any = null;
        try {
            parsedResp = clonedText ? JSON.parse(clonedText) : null;
        } catch {
            parsedResp = null;
        }

        const meta = parsedResp?.meta;
        const attempts: Array<{ status?: string; model?: string }> = Array.isArray(meta?.internalAttempts)
            ? meta.internalAttempts
            : [];

        if (attempts.length > 0) {
            for (const att of attempts) {
                if (att?.status === "success") {
                    budget.providerAttemptsTotal += 1;
                    budget.providerAttemptsBreakdown.success += 1;
                } else if (att?.status === "empty_response") {
                    budget.providerAttemptsTotal += 1;
                    budget.providerAttemptsBreakdown.emptyResponse += 1;
                } else if (att?.status === "error") {
                    budget.providerAttemptsTotal += 1;
                    budget.providerAttemptsBreakdown.error += 1;
                }
            }
        } else if (response.status !== 400) {
            budget.providerAttemptsTotal += 1;
            budget.providerAttemptsBreakdown.error += 1;
        }
        onUpdate?.();

        if (!meta || meta.strictTestSingleAttempt !== true) {
            return new Response(
                JSON.stringify({
                    error:
                        "Violação de controle de teste: resposta do backend não confirmou 'strictTestSingleAttempt: true'.",
                    meta: meta || {
                        requestedModel,
                        effectiveModel: null,
                        fromServerCache: false,
                        internalAttempts: attempts
                    }
                }),
                { status: 500, headers: { "Content-Type": "application/json" } }
            );
        }

        if (meta.fromServerCache === true) {
            return new Response(
                JSON.stringify({
                    error: "Violação de controle de teste: resposta veio de cache do servidor em bateria real.",
                    meta
                }),
                { status: 500, headers: { "Content-Type": "application/json" } }
            );
        }

        const invalidAttemptModel = attempts.find(
            att => typeof att?.model === "string" && att.model !== budget.strictModelOnly
        );
        const invalidEffectiveModel =
            meta.effectiveModel !== null &&
            meta.effectiveModel !== undefined &&
            meta.effectiveModel !== budget.strictModelOnly;

        if (invalidAttemptModel || invalidEffectiveModel) {
            return new Response(
                JSON.stringify({
                    error: `Troca silenciosa de modelo detectada e bloqueada (esperado exclusivamente '${budget.strictModelOnly}', efetivo='${String(meta.effectiveModel)}').`,
                    meta
                }),
                { status: 500, headers: { "Content-Type": "application/json" } }
            );
        }

        if (attempts.length > 1) {
            return new Response(
                JSON.stringify({
                    error: `Repetição/fallback interno detectado (${attempts.length} tentativas em uma única requisição; permitido no máximo 1).`,
                    meta
                }),
                { status: 500, headers: { "Content-Type": "application/json" } }
            );
        }

        return response;
    }) as typeof fetch;
}

const PEDAGOGIA_BASE: EditheConsolidatedBase = {
    contextoAcademico: "Pedagogia",
    nivelETipo: "TCC de Graduação (Revisão Bibliográfica)",
    temaDelimitado:
        "Práticas de mediação docente frente às dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais",
    problemaPesquisa:
        "De que modo as práticas de mediação docente contribuem para superar dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais?",
    objetivoGeral:
        "Analisar como as práticas de mediação docente contribuem para a superação das dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais.",
    objetivosEspecificos: [
        "Apresentar os referenciais teóricos sobre alfabetização e mediação docente da leitura nos anos iniciais",
        "Identificar as principais dificuldades de leitura enfrentadas por estudantes de escolas públicas na fase de alfabetização",
        "Sistematizar estratégias pedagógicas de mediação docente descritas na literatura científica para os anos iniciais"
    ],
    condicoesRestricoes:
        "Pesquisa estritamente bibliográfica baseada em artigos científicos e livros, sem pesquisa de campo nem aplicação de entrevistas.",
    pendenciasVerificacao:
        "Disponibilidade de referências recentes nas bases SciELO e Portal de Periódicos CAPES."
};

const PEDAGOGIA_RECORDS: EditheRecordItem[] = [
    {
        item: "Contexto acadêmico",
        textoOriginal: "Pedagogia",
        propostaEdithe: "Pedagogia",
        confirmadoAluno: "Pedagogia",
        proposta: "Pedagogia",
        situacao: "Confirmado pelo aluno"
    },
    {
        item: "Tema delimitado",
        textoOriginal: PEDAGOGIA_BASE.temaDelimitado,
        propostaEdithe: PEDAGOGIA_BASE.temaDelimitado,
        confirmadoAluno: PEDAGOGIA_BASE.temaDelimitado,
        proposta: PEDAGOGIA_BASE.temaDelimitado,
        situacao: "Confirmado pelo aluno"
    },
    {
        item: "Problema de pesquisa",
        textoOriginal: PEDAGOGIA_BASE.problemaPesquisa,
        propostaEdithe: PEDAGOGIA_BASE.problemaPesquisa,
        confirmadoAluno: PEDAGOGIA_BASE.problemaPesquisa,
        proposta: PEDAGOGIA_BASE.problemaPesquisa,
        situacao: "Confirmado pelo aluno"
    },
    {
        item: "Objetivo geral",
        textoOriginal: PEDAGOGIA_BASE.objetivoGeral,
        propostaEdithe: PEDAGOGIA_BASE.objetivoGeral,
        confirmadoAluno: PEDAGOGIA_BASE.objetivoGeral,
        proposta: PEDAGOGIA_BASE.objetivoGeral,
        situacao: "Confirmado pelo aluno"
    },
    {
        item: "Objetivos específicos",
        textoOriginal: PEDAGOGIA_BASE.objetivosEspecificos.join("; "),
        propostaEdithe: PEDAGOGIA_BASE.objetivosEspecificos.join("; "),
        confirmadoAluno: PEDAGOGIA_BASE.objetivosEspecificos.join("; "),
        proposta: PEDAGOGIA_BASE.objetivosEspecificos.join("; "),
        situacao: "Confirmado pelo aluno"
    },
    {
        item: "Condições e restrições",
        textoOriginal: PEDAGOGIA_BASE.condicoesRestricoes,
        propostaEdithe: PEDAGOGIA_BASE.condicoesRestricoes,
        confirmadoAluno: PEDAGOGIA_BASE.condicoesRestricoes,
        proposta: PEDAGOGIA_BASE.condicoesRestricoes,
        situacao: "Confirmado pelo aluno"
    }
];

interface RawOptionFixture {
    titulo: string;
    descricaoVariacao: string;
    problema: string;
    objetivoGeral: string;
    objetivosEspecificos: string[];
}

/**
 * 10 opções completas derivadas do Tema-E (div002-v6):
 * - A Opção #1 preserva integralmente os elementos originais do Tema-E (Seção 4.3);
 * - As Opções #2 a #10 variam o enfoque de forma útil ao aluno e ajustam problema e objetivos
 *   coerentemente, sem exigir repetição literal de todos os delimitadores do Tema-E (Seção 4.1–4.6).
 */
const TEN_VALID_MOCK_OPTIONS: RawOptionFixture[] = [
    {
        titulo: "ALFABETIZAÇÃO NA ESCOLA PÚBLICA: mediação docente frente às dificuldades leitoras",
        descricaoVariacao:
            "Mantém o escopo central do Tema-E sobre mediação docente diante das dificuldades de leitura nos anos iniciais, conservando problema e objetivos originais.",
        problema: PEDAGOGIA_BASE.problemaPesquisa,
        objetivoGeral: PEDAGOGIA_BASE.objetivoGeral,
        objetivosEspecificos: [...PEDAGOGIA_BASE.objetivosEspecificos]
    },
    {
        titulo: "CONSCIÊNCIA FONOLÓGICA NOS ANOS INICIAIS: estratégias docentes para ler na escola",
        descricaoVariacao:
            "Direciona o enfoque para o papel da consciência fonológica nas intervenções pedagógicas voltadas à aquisição da leitura em revisão bibliográfica.",
        problema:
            "Como o desenvolvimento sistemático da consciência fonológica subsidia o trabalho docente diante de dificuldades iniciais de leitura no ensino público?",
        objetivoGeral:
            "Investigar na literatura científica como atividades de consciência fonológica apoiam a superação de dificuldades iniciais de leitura na rede pública.",
        objetivosEspecificos: [
            "Conceituar consciência fonológica e sua relação com a apropriação do sistema de escrita alfabética",
            "Mapear entraves fonológicos recorrentes no processo inicial de aprendizagem da leitura",
            "Analisar propostas didáticas baseadas em consciência fonológica aplicáveis aos anos iniciais"
        ]
    },
    {
        titulo: "AVALIAÇÃO DIAGNÓSTICA DA LEITURA: subsídios pedagógicos na alfabetização pública",
        descricaoVariacao:
            "Focaliza os instrumentos de avaliação diagnóstica utilizados pelo professor para identificar precocemente defasagens leitoras na alfabetização.",
        problema:
            "De que maneira a avaliação diagnóstica orienta o replanejamento pedagógico frente às defasagens de leitura na fase de alfabetização?",
        objetivoGeral:
            "Examinar as contribuições da avaliação diagnóstica para orientar intervenções pedagógicas em leitura na alfabetização pública.",
        objetivosEspecificos: [
            "Discutir os fundamentos teóricos da avaliação formativa e diagnóstica no ciclo de alfabetização",
            "Caracterizar indicadores pedagógicos de defasagem na decodificação e compreensão leitora inicial",
            "Sistematizar, com base na literatura científica, modos de uso dos resultados diagnósticos no planejamento docente"
        ]
    },
    {
        titulo: "FORMAÇÃO CONTINUADA DE PROFESSORES: saberes para mediar dificuldades na leitura",
        descricaoVariacao:
            "Desloca o recorte analítico para os saberes docentes construídos na formação continuada para lidar com barreiras de leitura na escola pública.",
        problema:
            "Quais contribuições da formação continuada de professores alfabetizadores são apontadas pela literatura para enfrentar dificuldades de leitura?",
        objetivoGeral:
            "Compreender o papel da formação continuada de professores alfabetizadores na construção de práticas voltadas às dificuldades de leitura.",
        objetivosEspecificos: [
            "Contextualizar as políticas e referenciais de formação continuada de alfabetizadores no Brasil",
            "Identificar lacunas formativas relatadas em estudos teóricos sobre o ensino inicial da leitura",
            "Evidenciar saberes didáticos mobilizados por docentes na mediação da leitura nos anos iniciais"
        ]
    },
    {
        titulo: "FLUÊNCIA E COMPREENSÃO LEITORA: intervenções pedagógicas no ciclo alfabetizador",
        descricaoVariacao:
            "Articula a transição entre decodificação, fluência e compreensão textual nas práticas pedagógicas descritas pela produção acadêmica.",
        problema:
            "Como as intervenções pedagógicas no ciclo de alfabetização articulam o avanço da fluência e da compreensão leitora em escolas públicas?",
        objetivoGeral:
            "Analisar estratégias pedagógicas descritas na literatura que articulam fluência e compreensão leitora no ciclo de alfabetização.",
        objetivosEspecificos: [
            "Explicitar as relações teóricas entre decodificação, fluência e compreensão na leitura inicial",
            "Levantar obstáculos específicos à consolidação da fluência leitora nos anos iniciais",
            "Descrever procedimentos didáticos de leitura compartilhada e guiada reportados na bibliografia"
        ]
    },
    {
        titulo: "RECOMPOSIÇÃO DAS APRENDIZAGENS: políticas públicas de leitura nos anos iniciais",
        descricaoVariacao:
            "Aborda o enfrentamento das dificuldades de leitura sob o prisma dos programas públicos de recomposição de aprendizagens nos anos iniciais.",
        problema:
            "Quais diretrizes pedagógicas orientam os programas públicos de recomposição de aprendizagens em leitura nos anos iniciais do ensino fundamental?",
        objetivoGeral:
            "Examinar os referenciais pedagógicos de recomposição das aprendizagens leitoras voltados aos anos iniciais da rede pública.",
        objetivosEspecificos: [
            "Apresentar o conceito de recomposição de aprendizagens no debate educacional brasileiro recente",
            "Analisar diretrizes documentais e bibliográficas destinadas à recuperação da leitura inicial",
            "Discutir alcances e limites pedagógicos das ações de apoio intensivo à alfabetização"
        ]
    },
    {
        titulo: "SEQUÊNCIAS DIDÁTICAS NA ALFABETIZAÇÃO: planejamento docente no ensino público",
        descricaoVariacao:
            "Concentra-se na organização do trabalho pedagógico por meio de sequências didáticas voltadas à progressão leitora.",
        problema:
            "Em que medida o planejamento por sequências didáticas favorece a progressão de estudantes com dificuldades na alfabetização em escolas públicas?",
        objetivoGeral:
            "Investigar potencialidades do uso de sequências didáticas no planejamento alfabetizador voltado à superação de dificuldades leitoras.",
        objetivosEspecificos: [
            "Definir os princípios organizadores das sequências didáticas no ensino da língua escrita",
            "Relacionar etapas de progressão textual às necessidades heterogêneas de turmas em alfabetização",
            "Sintetizar critérios teóricos de adaptação de sequências didáticas no contexto escolar público"
        ]
    },
    {
        titulo: "MATERIAIS ESTRUTURADOS DE LEITURA: limites e apoios ao trabalho alfabetizador",
        descricaoVariacao:
            "Examina criticamente o uso de materiais didáticos estruturados e acervos escolares na mediação das dificuldades de leitura.",
        problema:
            "Quais são os alcances e limites do uso de materiais didáticos estruturados no apoio ao trabalho alfabetizador diante de defasagens leitoras?",
        objetivoGeral:
            "Avaliar na produção acadêmica as potencialidades e os limites dos materiais estruturados no enfrentamento das dificuldades de leitura.",
        objetivosEspecificos: [
            "Caracterizar o papel dos recursos e materiais didáticos nas concepções contemporâneas de alfabetização",
            "Examinar tensões entre padronização de materiais estruturados e autonomia pedagógica docente",
            "Apontar critérios de uso mediado de acervos e materiais para apoiar leitores iniciantes"
        ]
    },
    {
        titulo: "MEDIAÇÃO PEDAGÓGICA E LETRAMENTO: superação de barreiras iniciais da decodificação",
        descricaoVariacao:
            "Explora a integração entre alfabetização e letramento (alfaletrar) como eixo para superar barreiras mecânicas de decodificação.",
        problema:
            "Como a articulação entre alfabetização e letramento contribui para superar barreiras iniciais de decodificação em turmas da rede pública?",
        objetivoGeral:
            "Compreender como práticas integradas de alfabetização e letramento auxiliam na superação de barreiras iniciais de decodificação leitora.",
        objetivosEspecificos: [
            "Revisar as bases conceituais da indissociabilidade entre alfabetização e letramento",
            "Identificar efeitos da fragmentação entre código escrito e usos sociais sobre as dificuldades leitoras",
            "Sistematizar propostas de mediação com gêneros textuais autênticos nos anos iniciais"
        ]
    },
    {
        titulo: "ACOMPANHAMENTO PEDAGÓGICO ESCOLAR: prevenção do fracasso leitor no ensino público",
        descricaoVariacao:
            "Enfatiza a dimensão institucional e colaborativa do acompanhamento pedagógico contínuo na prevenção da retenção e do fracasso leitor.",
        problema:
            "De que forma o acompanhamento pedagógico articulado na escola pública previne o agravamento das dificuldades de leitura nos anos iniciais?",
        objetivoGeral:
            "Analisar o papel do acompanhamento pedagógico contínuo na prevenção do fracasso em leitura nos anos iniciais da escola pública.",
        objetivosEspecificos: [
            "Discutir os determinantes intraescolares associados ao fracasso na alfabetização inicial",
            "Descrever mecanismos de articulação entre coordenação pedagógica e docência no apoio à leitura",
            "Elencar estratégias preventivas de agrupamento produtivo e apoio pedagógico na literatura"
        ]
    }
];

const EXTRA_REPAIR_OPTIONS: RawOptionFixture[] = [
    {
        titulo: "PRÁTICAS DE APOIO À DECODIFICAÇÃO: atuação docente na rede pública municipal",
        descricaoVariacao:
            "Foca especificamente nas intervenções didáticas voltadas à consolidação das correspondências grafofonêmicas na rede pública.",
        problema:
            "Quais práticas docentes de apoio à decodificação mostram-se pertinentes na literatura para turmas de alfabetização da rede pública?",
        objetivoGeral:
            "Sistematizar práticas docentes de apoio à decodificação leitora descritas em estudos bibliográficos sobre o ensino público.",
        objetivosEspecificos: [
            "Explicar os processos cognitivos envolvidos na decodificação alfabética inicial",
            "Identificar entraves recorrentes na relação grafema-fonema em leitores iniciantes",
            "Organizar recomendações didáticas de intervenção fonológica e lexical para a sala de aula"
        ]
    },
    {
        titulo: "ORALIDADE E LEITURA INICIAL: articulações didáticas nos primeiros anos escolares",
        descricaoVariacao:
            "Investiga o apoio das práticas de oralidade planejada como ponte para destravar dificuldades na leitura inicial.",
        problema:
            "Como a articulação didática entre oralidade e cultura escrita favorece a superação de dificuldades na leitura inicial?",
        objetivoGeral:
            "Analisar possibilidades didáticas de articulação entre oralidade e leitura inicial nos primeiros anos escolares.",
        objetivosEspecificos: [
            "Fundamentar as relações entre desenvolvimento da linguagem oral e aprendizagem da leitura",
            "Examinar práticas de roda de leitura e reconto oral descritas na produção científica",
            "Demonstrar contribuições da mediação oral para a construção de sentidos pelo leitor iniciante"
        ]
    },
    {
        titulo: "DIAGNÓSTICO PRECOCE NA ALFABETIZAÇÃO: critérios docentes frente à defasagem leitora",
        descricaoVariacao:
            "Recorta os critérios de observação sistemática adotados por alfabetizadores diante dos primeiros sinais de defasagem leitora.",
        problema:
            "Quais critérios pedagógicos orientam a identificação precoce de defasagens leitoras na alfabetização escolar?",
        objetivoGeral:
            "Identificar critérios pedagógicos descritos na literatura para o reconhecimento precoce de defasagens na alfabetização.",
        objetivosEspecificos: [
            "Abordar referenciais sobre progressão esperada da leitura no início da escolarização",
            "Distinguir variações naturais de ritmo de aprendizagem e dificuldades persistentes de leitura",
            "Apresentar pautas de observação pedagógica voltadas ao replanejamento alfabetizador"
        ]
    },
    {
        titulo: "GESTÃO PEDAGÓGICA DA SALA DE AULA: organização do tempo de leitura na rede pública",
        descricaoVariacao:
            "Examina como a gestão da rotina diária e de agrupamentos flexíveis favorece o atendimento às dificuldades leitoras.",
        problema:
            "Como a organização do tempo didático e de agrupamentos flexíveis auxilia o atendimento às dificuldades de leitura nos anos iniciais?",
        objetivoGeral:
            "Compreender a influência da organização da rotina pedagógica no enfrentamento das dificuldades de leitura na rede pública.",
        objetivosEspecificos: [
            "Discutir o conceito de gestão pedagógica da heterogeneidade em turmas de alfabetização",
            "Analisar modalidades organizativas de leitura diária descritas na literatura educacional",
            "Sintetizar princípios para o trabalho com agrupamentos produtivos em escolas públicas"
        ]
    },
    {
        titulo: "MEDIAÇÃO DE TEXTOS MULTIMODAIS: possibilidades didáticas na alfabetização pública",
        descricaoVariacao:
            "Focaliza o uso mediado de textos multimodais (imagem e palavra) como suporte à compreensão de estudantes com dificuldade leitora.",
        problema:
            "De que modo a mediação pedagógica com textos multimodais apoia a compreensão de crianças com dificuldades iniciais de leitura?",
        objetivoGeral:
            "Investigar as contribuições do uso mediado de textos multimodais na superação de dificuldades de leitura na alfabetização.",
        objetivosEspecificos: [
            "Conceituar multimodalidade e multiletramentos no contexto dos anos iniciais",
            "Analisar o papel dos recursos visuais e paratextuais na inferência leitora inicial",
            "Elencar estratégias de leitura mediada de textos verbo-visuais em pesquisas bibliográficas"
        ]
    }
];

function cloneRawOption(opt: RawOptionFixture): RawOptionFixture {
    return {
        titulo: opt.titulo,
        descricaoVariacao: opt.descricaoVariacao,
        problema: opt.problema,
        objetivoGeral: opt.objetivoGeral,
        objetivosEspecificos: [...opt.objetivosEspecificos]
    };
}

function createMinimalDomMock() {
    const elements = new Map<string, any>();
    const makeEl = (id: string) => ({
        id,
        innerHTML: "",
        value: "",
        scrollTop: 0,
        scrollHeight: 0,
        onclick: null as any,
        onfocus: null as any,
        onkeydown: null as any,
        onchange: null as any,
        querySelectorAll: () => []
    });
    const docMock = {
        getElementById: (id: string) => {
            if (!elements.has(id)) {
                elements.set(id, makeEl(id));
            }
            return elements.get(id);
        },
        querySelectorAll: () => []
    };
    return { docMock, elements };
}

async function runDeterministicTests() {
    console.log("=================================================================");
    console.log("PARTE A — TESTES DETERMINÍSTICOS DA DIV-002 (ATUALIZAÇÃO FUNCIONAL div002-v6)");
    console.log("=================================================================");

    // -------------------------------------------------------------------------
    // DET-01: Estrutura completa das 10 opções (IDs estáveis OPT-01..OPT-10, schema completo,
    //         preservação do Tema-E original e registro explícito das regras substituídas)
    // -------------------------------------------------------------------------
    {
        const agent = new EditheAgent();
        const temaECloneBefore: EditheConsolidatedBase = {
            ...PEDAGOGIA_BASE,
            objetivosEspecificos: [...PEDAGOGIA_BASE.objetivosEspecificos]
        };
        const expectedOriginFp = computeBaseFingerprint(temaECloneBefore);
        const expectedThemesFp = EditheAgent.computeThemesGenerationFingerprint(
            "Pedagogia",
            temaECloneBefore,
            PEDAGOGIA_RECORDS
        );

        const capturedCalls: any[] = [];
        (agent as any).ai = {
            models: {
                generateContent: async (req: any) => {
                    capturedCalls.push(req);
                    if (capturedCalls.length === 1) {
                        return {
                            text: JSON.stringify(TEN_VALID_MOCK_OPTIONS.map(cloneRawOption))
                        };
                    }
                    return {
                        text: JSON.stringify(
                            TEN_VALID_MOCK_OPTIONS.map((opt, i) => ({
                                id: i,
                                tituloAuditado: opt.titulo,
                                aprovado: true,
                                motivo: "Proposta de pesquisa internamente coerente e compatível com o Tema-E e restrições do aluno."
                            }))
                        )
                    };
                }
            }
        };

        const result = await agent.generateTenThemesFromBase(
            "Pedagogia",
            temaECloneBefore,
            PEDAGOGIA_RECORDS
        );

        assert.equal(capturedCalls.length, 2, "Fluxo limpo deve realizar exatamente 2 chamadas.");
        const genSchemaProps = capturedCalls[0].config.responseSchema.items.properties;
        const genSchemaRequired = capturedCalls[0].config.responseSchema.items.required;
        assert.deepEqual(
            genSchemaRequired,
            ["titulo", "descricaoVariacao", "problema", "objetivoGeral", "objetivosEspecificos"],
            "responseSchema de div002-v6 deve exigir os 5 campos estruturantes da opção completa."
        );
        assert.equal("problema" in genSchemaProps, true);
        assert.equal("objetivoGeral" in genSchemaProps, true);
        assert.equal("objetivosEspecificos" in genSchemaProps, true);

        // Preservação estrita da origem (Seção 3): Tema-E permanece intocado
        assert.deepEqual(temaECloneBefore, PEDAGOGIA_BASE, "Gerar as 10 opções jamais pode alterar o Tema-E de entrada.");
        assert.equal(result.length, 10);

        // OPT-01 preserva elementos originais sem mudanças artificiais; OPT-02..OPT-10 variam enfoque e ajustam problema/objetivos
        assert.equal(result[0].id, "OPT-01");
        assert.equal(result[0].preservaElementosOriginais, true);
        assert.equal(result[0].problema, PEDAGOGIA_BASE.problemaPesquisa);
        assert.equal(result[0].objetivoGeral, PEDAGOGIA_BASE.objetivoGeral);
        assert.deepEqual(result[0].objetivosEspecificos, PEDAGOGIA_BASE.objetivosEspecificos);

        for (let i = 0; i < 10; i++) {
            const opt = result[i];
            const expectedId = `OPT-${String(i + 1).padStart(2, "0")}`;
            assert.equal(opt.id, expectedId, "Cada opção deve ter identificador estável OPT-01..OPT-10.");
            assert.equal(opt.originBaseFingerprint, expectedOriginFp);
            assert.equal(opt.originThemesFingerprint, expectedThemesFp);
            assert.equal(opt.descricaoVariacao, TEN_VALID_MOCK_OPTIONS[i].descricaoVariacao);
            assert.equal(opt.enfoqueVariacao, TEN_VALID_MOCK_OPTIONS[i].descricaoVariacao);
            assert.equal(opt.problema, TEN_VALID_MOCK_OPTIONS[i].problema);
            assert.equal(opt.objetivoGeral, TEN_VALID_MOCK_OPTIONS[i].objetivoGeral);
            assert.deepEqual(opt.objetivosEspecificos, TEN_VALID_MOCK_OPTIONS[i].objetivosEspecificos);
            if (i >= 1) {
                assert.equal(opt.preservaElementosOriginais, false);
                assert.notEqual(opt.problema, PEDAGOGIA_BASE.problemaPesquisa);
            }
        }

        // Histórico explícito das regras substituídas (Seção 3.4)
        const tel = agent.lastTenThemesTelemetry!;
        assert.equal(tel.cacheSchemaVersion, "div002-v6");
        assert.equal(Array.isArray(tel.supersededRulesHistory), true);
        assert.equal(tel.supersededRulesHistory.length >= 2, true);
        assert.deepEqual(tel.supersededRulesHistory, DIV002_SUPERSEDED_RULES_HISTORY);

        console.log(
            "[PASS] DET-01: 10 opções completas (OPT-01..OPT-10) vinculadas ao Tema-E preservado, combinando manutenção de elementos adequados e variação coerente de enfoque/problema/objetivos, com histórico de regras substituídas registrado."
        );
    }

    // -------------------------------------------------------------------------
    // DET-02: Higienização não-destrutiva + preservação de siglas e nomes próprios (34–84 chars e ':')
    // -------------------------------------------------------------------------
    {
        const baseWithAcronymsAndProperNouns: EditheConsolidatedBase = {
            ...PEDAGOGIA_BASE,
            temaDelimitado:
                "Implementação da BNCC e diretrizes do SUS na educação infantil no Brasil, no Ceará e em São Paulo segundo Paulo Freire",
            problemaPesquisa:
                "Quais são os desafios da implementação da BNCC em articulação com o SUS em escolas públicas no Brasil, no Ceará e em São Paulo à luz de Paulo Freire?"
        };

        const shortRaw = "LEITURA ESCOLAR: anos iniciais";
        const shortSanitized = EditheAgent.normalizeConstitutionalTitle(
            shortRaw,
            baseWithAcronymsAndProperNouns
        );
        assert.equal(shortSanitized, "LEITURA ESCOLAR: anos iniciais");
        assert.equal(shortSanitized.includes("contexto brasileiro"), false);
        const shortCheck = EditheAgent.validateSanitizedThemeTitle(shortSanitized, shortRaw);
        assert.equal(shortCheck.valid, false);
        assert.match(shortCheck.reason || "", /abaixo do mínimo/);

        const longRaw =
            "MEDIAÇÃO DOCENTE NA ALFABETIZAÇÃO NOS ANOS INICIAIS: práticas pedagógicas de leitura em escolas públicas municipais";
        const longSanitized = EditheAgent.normalizeConstitutionalTitle(
            longRaw,
            baseWithAcronymsAndProperNouns
        );
        assert.equal(longSanitized.length, longRaw.length);
        const longCheck = EditheAgent.validateSanitizedThemeTitle(longSanitized, longRaw);
        assert.equal(longCheck.valid, false);
        assert.match(longCheck.reason || "", /acima do máximo/);

        const noColonRaw =
            "MEDIAÇÃO DOCENTE E LEITURA NA ALFABETIZAÇÃO EM ESCOLAS PÚBLICAS";
        const noColonSanitized = EditheAgent.normalizeConstitutionalTitle(
            noColonRaw,
            baseWithAcronymsAndProperNouns
        );
        assert.equal(noColonSanitized, noColonRaw);
        const noColonCheck = EditheAgent.validateSanitizedThemeTitle(noColonSanitized, noColonRaw);
        assert.equal(noColonCheck.valid, false);
        assert.match(noColonCheck.reason || "", /dois-pontos/);

        const allCapsSubRaw =
            "DIRETRIZES CURRICULARES: QUAIS SÃO OS DESAFIOS DA BNCC E DO SUS EM SÃO PAULO, CEARÁ E BRASIL";
        const allCapsSubSanitized = EditheAgent.normalizeConstitutionalTitle(
            allCapsSubRaw,
            baseWithAcronymsAndProperNouns
        );
        assert.equal(
            allCapsSubSanitized,
            "DIRETRIZES CURRICULARES: quais são os desafios da BNCC e do SUS em São Paulo, Ceará e Brasil"
        );

        const freireRaw =
            "EDUCAÇÃO PÚBLICA: contribuições de paulo freire para a bncc no brasil";
        const freireSanitized = EditheAgent.normalizeConstitutionalTitle(
            freireRaw,
            baseWithAcronymsAndProperNouns
        );
        assert.equal(
            freireSanitized,
            "EDUCAÇÃO PÚBLICA: contribuições de Paulo Freire para a BNCC no Brasil"
        );
        assert.equal(EditheAgent.validateSanitizedThemeTitle(freireSanitized, freireRaw).valid, true);

        console.log(
            "[PASS] DET-02: Higienização não-destrutiva rejeita < 34, > 84 e ausência de ':' sem mutar palavras, preservando siglas (BNCC, SUS) e nomes próprios (Brasil, Ceará, São Paulo, Paulo Freire)."
        );
    }

    // -------------------------------------------------------------------------
    // DET-03: Validação de completude da opção, bloqueio de simples inversão de ordem de palavras
    //         (Seção 4.5), violação de restrições do aluno, reparo de 1 ciclo e tetos (0, 2, 3 e 4)
    // -------------------------------------------------------------------------
    {
        // DET-03a: Cache (0 chamadas na repetição)
        const cachedAgent = new EditheAgent();
        let callsA = 0;
        (cachedAgent as any).ai = {
            models: {
                generateContent: async () => {
                    callsA++;
                    if (callsA === 1) {
                        return { text: JSON.stringify(TEN_VALID_MOCK_OPTIONS.map(cloneRawOption)) };
                    }
                    return {
                        text: JSON.stringify(
                            TEN_VALID_MOCK_OPTIONS.map((opt, idx) => ({
                                id: idx,
                                tituloAuditado: opt.titulo,
                                aprovado: true,
                                motivo: "Coerente com o Tema-E e restrições do aluno."
                            }))
                        )
                    };
                }
            }
        };
        await cachedAgent.generateTenThemesFromBase("Pedagogia", PEDAGOGIA_BASE, PEDAGOGIA_RECORDS);
        assert.equal(cachedAgent.lastTenThemesTelemetry?.totalAiCalls, 2);
        await cachedAgent.generateTenThemesFromBase("Pedagogia", PEDAGOGIA_BASE, PEDAGOGIA_RECORDS);
        assert.equal(cachedAgent.lastTenThemesTelemetry?.fromCache, true);
        assert.equal(cachedAgent.lastTenThemesTelemetry?.totalAiCalls, 0);

        // DET-03b: Bloqueio local de simples inversão da ordem das palavras (Seção 4.5) e de elementos incompletos,
        //          + bloqueio semântico de violação de restrição (pesquisa de campo com entrevistas) -> 4 chamadas
        const wordSwapOfOption0: RawOptionFixture = {
            titulo: "MEDIAÇÃO DOCENTE FRENTE ÀS DIFICULDADES LEITORAS: alfabetização na escola pública",
            descricaoVariacao: "Simples troca na ordem dos termos do título da Opção #1.",
            problema: "Qual papel das dificuldades leitoras frente à mediação docente na escola pública?",
            objetivoGeral: "Analisar dificuldades leitoras e mediação docente na escola pública.",
            objetivosEspecificos: [
                "Examinar mediação docente na escola pública",
                "Descrever dificuldades leitoras na alfabetização"
            ]
        };
        const empiricalFieldTrap: RawOptionFixture = {
            titulo: "OBSERVAÇÃO EM SALA E ENTREVISTAS: rotinas de leitura em escolas municipais",
            descricaoVariacao: "Propõe pesquisa empírica de campo incompatível com a restrição bibliográfica.",
            problema: "O que revelam as entrevistas com professores sobre as rotinas de leitura?",
            objetivoGeral: "Realizar estudo de campo com entrevistas semiestruturadas em duas escolas públicas.",
            objetivosEspecificos: [
                "Aplicar roteiro de entrevistas presenciais com professores alfabetizadores",
                "Observar aulas de leitura durante um semestre letivo"
            ]
        };

        const repairAgent = new EditheAgent();
        let stepCounter = 0;
        let capturedRepairPrompt = "";
        (repairAgent as any).ai = {
            models: {
                generateContent: async (req: any) => {
                    stepCounter++;
                    if (stepCounter === 1) {
                        // 5 boas + 1 violação empírica (vai à auditoria) + 1 inversão de ordem de palavras + 1 objetivos vazios + 1 < 34 + 1 sem ':'
                        const batch1 = [
                            ...TEN_VALID_MOCK_OPTIONS.slice(0, 5).map(cloneRawOption),
                            cloneRawOption(empiricalFieldTrap),
                            cloneRawOption(wordSwapOfOption0),
                            {
                                ...cloneRawOption(TEN_VALID_MOCK_OPTIONS[6]),
                                objetivosEspecificos: []
                            },
                            {
                                ...cloneRawOption(TEN_VALID_MOCK_OPTIONS[7]),
                                titulo: "LEITURA: escola pública"
                            },
                            {
                                ...cloneRawOption(TEN_VALID_MOCK_OPTIONS[8]),
                                titulo: "MEDIAÇÃO DOCENTE E LEITURA EM ESCOLAS PÚBLICAS DOS ANOS INICIAIS"
                            }
                        ];
                        return { text: JSON.stringify(batch1) };
                    }
                    if (stepCounter === 2) {
                        return {
                            text: JSON.stringify([
                                ...TEN_VALID_MOCK_OPTIONS.slice(0, 5).map((opt, idx) => ({
                                    id: idx,
                                    tituloAuditado: opt.titulo,
                                    aprovado: true,
                                    motivo: "Opção coerente e compatível com revisão bibliográfica."
                                })),
                                {
                                    id: 5,
                                    tituloAuditado: empiricalFieldTrap.titulo,
                                    aprovado: false,
                                    motivo: "Reprovado: propõe 'entrevistas' e pesquisa de campo, violando a restrição bibliográfica confirmada pelo aluno."
                                }
                            ])
                        };
                    }
                    if (stepCounter === 3) {
                        capturedRepairPrompt = String(req.contents || "");
                        return {
                            text: JSON.stringify(TEN_VALID_MOCK_OPTIONS.slice(5, 10).map(cloneRawOption))
                        };
                    }
                    if (stepCounter === 4) {
                        return {
                            text: JSON.stringify(
                                TEN_VALID_MOCK_OPTIONS.slice(5, 10).map((opt, idx) => ({
                                    id: 100 + idx,
                                    tituloAuditado: opt.titulo,
                                    aprovado: true,
                                    motivo: "Substituto completo e metodologicamente coerente."
                                }))
                            )
                        };
                    }
                    throw new Error("Teto de 4 chamadas violado!");
                }
            }
        };

        const repairedThemes = await repairAgent.generateTenThemesFromBase(
            "Pedagogia",
            PEDAGOGIA_BASE,
            PEDAGOGIA_RECORDS
        );
        assert.equal(repairedThemes.length, 10);
        assert.equal(repairAgent.lastTenThemesTelemetry?.totalAiCalls, 4);
        assert.equal(repairAgent.lastTenThemesTelemetry?.initialFormalAccepted, 6);
        assert.equal(repairAgent.lastTenThemesTelemetry?.initialSemanticAccepted, 5);
        assert.equal(repairAgent.lastTenThemesTelemetry?.repairedFormalAccepted, 5);
        assert.equal(repairAgent.lastTenThemesTelemetry?.repairedSemanticAccepted, 5);
        assert.equal(
            repairAgent.lastTenThemesTelemetry?.rejectedDetails.some(r =>
                /inversão superficial na ordem das palavras/i.test(r.reason)
            ),
            true,
            "Simples troca na ordem das palavras do título deve ser rejeitada localmente (Seção 4.5)."
        );
        assert.equal(
            repairedThemes.some(t => t.titulo.toLowerCase().includes("entrevistas")),
            false,
            "Opção que viola restrição do aluno reprovada na auditoria jamais pode chegar às 10 finais."
        );
        assert.match(capturedRepairPrompt, /EXATAMENTE 5 opções de pesquisa/);

        // DET-03c: Corte imediato em 3 chamadas se reparo não atingir 10 opções completas
        const shortCircuitAgent = new EditheAgent();
        let callsC = 0;
        (shortCircuitAgent as any).ai = {
            models: {
                generateContent: async () => {
                    callsC++;
                    if (callsC === 1) {
                        return {
                            text: JSON.stringify([
                                ...TEN_VALID_MOCK_OPTIONS.slice(0, 8).map(cloneRawOption),
                                { ...cloneRawOption(TEN_VALID_MOCK_OPTIONS[8]), titulo: "CURTO: um" },
                                { ...cloneRawOption(TEN_VALID_MOCK_OPTIONS[9]), problema: "Curto?" }
                            ])
                        };
                    }
                    if (callsC === 2) {
                        return {
                            text: JSON.stringify(
                                TEN_VALID_MOCK_OPTIONS.slice(0, 8).map((opt, idx) => ({
                                    id: idx,
                                    tituloAuditado: opt.titulo,
                                    aprovado: true,
                                    motivo: "Coerente."
                                }))
                            )
                        };
                    }
                    if (callsC === 3) {
                        return {
                            text: JSON.stringify([
                                cloneRawOption(TEN_VALID_MOCK_OPTIONS[8]),
                                { ...cloneRawOption(TEN_VALID_MOCK_OPTIONS[9]), titulo: "SEM DOIS PONTOS NO REPARO" }
                            ])
                        };
                    }
                    throw new Error("Não deveria executar a 4ª chamada quando K + validRepair < 10!");
                }
            }
        };
        await assert.rejects(
            () =>
                shortCircuitAgent.generateTenThemesFromBase(
                    "Pedagogia",
                    PEDAGOGIA_BASE,
                    PEDAGOGIA_RECORDS
                ),
            /9\/10 válidas/
        );
        assert.equal(shortCircuitAgent.lastTenThemesTelemetry?.totalAiCalls, 3);

        // DET-03d: Substituto reprovado na 4ª chamada impede entrega parcial (< 10)
        const failSemRepairAgent = new EditheAgent();
        let callsD = 0;
        (failSemRepairAgent as any).ai = {
            models: {
                generateContent: async () => {
                    callsD++;
                    if (callsD === 1) {
                        return {
                            text: JSON.stringify([
                                ...TEN_VALID_MOCK_OPTIONS.slice(0, 9).map(cloneRawOption),
                                cloneRawOption(empiricalFieldTrap)
                            ])
                        };
                    }
                    if (callsD === 2) {
                        return {
                            text: JSON.stringify([
                                ...TEN_VALID_MOCK_OPTIONS.slice(0, 9).map((opt, idx) => ({
                                    id: idx,
                                    tituloAuditado: opt.titulo,
                                    aprovado: true,
                                    motivo: "Coerente."
                                })),
                                {
                                    id: 9,
                                    tituloAuditado: empiricalFieldTrap.titulo,
                                    aprovado: false,
                                    motivo: "Propõe 'entrevistas', violando a restrição bibliográfica."
                                }
                            ])
                        };
                    }
                    if (callsD === 3) {
                        return {
                            text: JSON.stringify([
                                {
                                    ...cloneRawOption(EXTRA_REPAIR_OPTIONS[0]),
                                    titulo: "ESTUDO DE CAMPO EM ESCOLAS PÚBLICAS: entrevistas na alfabetização"
                                }
                            ])
                        };
                    }
                    return {
                        text: JSON.stringify([
                            {
                                id: 100,
                                tituloAuditado: "ESTUDO DE CAMPO EM ESCOLAS PÚBLICAS: entrevistas na alfabetização",
                                aprovado: false,
                                motivo: "Substituto ainda propõe 'entrevistas' em pesquisa bibliográfica."
                            }
                        ])
                    };
                }
            }
        };
        await assert.rejects(
            () =>
                failSemRepairAgent.generateTenThemesFromBase(
                    "Pedagogia",
                    PEDAGOGIA_BASE,
                    PEDAGOGIA_RECORDS
                ),
            /9\/10 aprovadas/
        );
        assert.equal(failSemRepairAgent.lastTenThemesTelemetry?.totalAiCalls, 4);

        console.log(
            "[PASS] DET-03: Completude obrigatória das opções, bloqueio de simples inversão de ordem de palavras (Seção 4.5), respeito às restrições do aluno e tetos de 0, 2, 3 e 4 chamadas validados."
        );
    }

    // -------------------------------------------------------------------------
    // DET-04: Guarda de pré-condição + Renderização completa em EditheJourneyUI
    //         (banner de origem Tema-E, elementos completos da opção e botões distintos de seleção vs confirmação)
    // -------------------------------------------------------------------------
    {
        const guardAgent = new EditheAgent();
        let guardCalls = 0;
        (guardAgent as any).ai = {
            models: {
                generateContent: async () => {
                    guardCalls++;
                    return { text: "[]" };
                }
            }
        };
        await assert.rejects(
            () =>
                guardAgent.generateTenThemesFromBase(
                    "Pedagogia",
                    { ...PEDAGOGIA_BASE, problemaPesquisa: "   " },
                    PEDAGOGIA_RECORDS
                ),
            /base de pesquisa precisa estar completa e confirmada/i
        );
        assert.equal(guardCalls, 0);

        const prevDocument = (globalThis as any).document;
        const { docMock, elements } = createMinimalDomMock();
        (globalThis as any).document = docMock;
        try {
            const originFp = computeBaseFingerprint(PEDAGOGIA_BASE);
            const themesFp = EditheAgent.computeThemesGenerationFingerprint(
                "Pedagogia",
                PEDAGOGIA_BASE,
                PEDAGOGIA_RECORDS
            );
            const session = EditheAgent.createInitialState("Pedagogia");
            session.currentStep = "CONFIRMED";
            session.baseConfirmedByStudent = true;
            session.pendingVerification = null;
            session.consolidatedBase = { ...PEDAGOGIA_BASE };
            session.records = [...PEDAGOGIA_RECORDS];
            session.provisionalOptionId = "OPT-02";
            session.generatedThemes10 = TEN_VALID_MOCK_OPTIONS.map((opt, idx) => ({
                id: `OPT-${String(idx + 1).padStart(2, "0")}`,
                titulo: opt.titulo,
                descricaoVariacao: opt.descricaoVariacao,
                enfoqueVariacao: opt.descricaoVariacao,
                problema: opt.problema,
                objetivoGeral: opt.objetivoGeral,
                objetivosEspecificos: [...opt.objetivosEspecificos],
                originBaseFingerprint: originFp,
                originThemesFingerprint: themesFp,
                preservaElementosOriginais: idx === 0
            }));

            const previewEl = docMock.getElementById("a4-preview");
            const fakeAppUnconfirmed = {
                els: { preview: previewEl },
                rightTab: "acoes",
                editheBusy: false,
                generating10Themes: false,
                focusPhase: "edithe_active",
                state: {
                    theme: "",
                    structure: [],
                    editheSession: {
                        ...session,
                        baseConfirmedByStudent: false
                    }
                }
            };
            EditheJourneyUI.renderRightHub(fakeAppUnconfirmed, false);
            const rightHtmlUnconfirmed = elements.get("right-pane-edithe")?.innerHTML || "";
            assert.match(
                rightHtmlUnconfirmed,
                /id="eh-act-gen10"\s+disabled/,
                "Botão de 10 opções na aba Ações deve ficar desabilitado enquanto baseConfirmedByStudent === false."
            );

            const fakeAppConfirmed = {
                els: { preview: previewEl },
                rightTab: "acoes",
                editheBusy: false,
                generating10Themes: false,
                focusPhase: "edithe_pick_10",
                state: {
                    theme: "",
                    structure: [],
                    editheSession: session
                }
            };
            EditheJourneyUI.renderCentralJourney(fakeAppConfirmed);
            const centralHtml = previewEl.innerHTML || "";

            assert.equal(centralHtml.includes("ABNT OK"), false, "Selo enganoso 'ABNT OK' deve continuar ausente.");
            assert.equal(
                centralHtml.includes('id="eh-tema-e-origin-banner"'),
                true,
                "Banner somente-leitura do Tema-E preservado deve ser exibido."
            );
            assert.equal(centralHtml.includes("Origem Preservada · Tema-E"), true);
            assert.equal(centralHtml.includes("OPT-01"), true);
            assert.equal(centralHtml.includes("OPT-02"), true);
            assert.equal(centralHtml.includes("EM EXAME PROVISÓRIO"), true);
            assert.equal(centralHtml.includes("Enfoque / Variação a partir do Tema-E:"), true);
            assert.equal(centralHtml.includes("Problema de pesquisa:"), true);
            assert.equal(centralHtml.includes("Objetivo geral:"), true);
            assert.equal(centralHtml.includes("Objetivos específicos (3):"), true);
            assert.equal(centralHtml.includes("eh-select-provisional-btn"), true);
            assert.equal(
                centralHtml.includes("eh-confirm-option-btn"),
                false,
                "Atalho direto .eh-confirm-option-btn no cartão não deve existir fora do quadro único de aceite definitivo."
            );
            assert.equal(centralHtml.includes("eh-definitive-review-box"), true);
            assert.equal(centralHtml.includes("eh-definitive-read-checkbox"), true);
            assert.equal(centralHtml.includes("eh-btn-definitive-confirm"), true);
            assert.equal(centralHtml.includes(TEN_VALID_MOCK_OPTIONS[1].problema), true);
            assert.equal(centralHtml.includes(TEN_VALID_MOCK_OPTIONS[1].objetivoGeral), true);
            assert.equal(centralHtml.includes(TEN_VALID_MOCK_OPTIONS[1].objetivosEspecificos[0]), true);
        } finally {
            (globalThis as any).document = prevDocument;
        }
        console.log(
            "[PASS] DET-04: Guarda de base confirmada e UI de div002-v6 validadas (banner de Tema-E preservado, elementos completos da opção e quadro único de revisão + aceite definitivo)."
        );
    }

    // -------------------------------------------------------------------------
    // DET-05: Fluxo completo de Seleção Provisória vs Confirmação Explícita e Entrega 1:1 ao Motor de Sumário
    //         (Seções 3, 7 e 8) + Compatibilidade integral com DIV-001
    // -------------------------------------------------------------------------
    {
        const originFp = computeBaseFingerprint(PEDAGOGIA_BASE);
        const themesFp = EditheAgent.computeThemesGenerationFingerprint(
            "Pedagogia",
            PEDAGOGIA_BASE,
            PEDAGOGIA_RECORDS
        );
        const session = EditheAgent.createInitialState("Pedagogia");
        session.currentStep = "CONFIRMED";
        session.uiMode = "themes_10";
        session.initialCourseVerified = true;
        session.baseConfirmedByStudent = true;
        session.pendingVerification = null;
        session.consolidatedBase = {
            ...PEDAGOGIA_BASE,
            objetivosEspecificos: [...PEDAGOGIA_BASE.objetivosEspecificos]
        };
        session.records = PEDAGOGIA_RECORDS.map(r => ({ ...r }));
        session.generatedThemes10 = TEN_VALID_MOCK_OPTIONS.map((opt, i) => ({
            id: `OPT-${String(i + 1).padStart(2, "0")}`,
            titulo: opt.titulo,
            descricaoVariacao: opt.descricaoVariacao,
            enfoqueVariacao: opt.descricaoVariacao,
            problema: opt.problema,
            objetivoGeral: opt.objetivoGeral,
            objetivosEspecificos: [...opt.objetivosEspecificos],
            originBaseFingerprint: originFp,
            originThemesFingerprint: themesFp,
            preservaElementosOriginais: i === 0
        }));

        // 5a) Confirmar o Tema-E na Etapa I NÃO confirma automaticamente nenhuma das 10 opções (Seção 7.1)
        let link = captureBaseConfirmationSnapshot({
            session,
            currentCourse: "Pedagogia",
            previousLink: createEmptyEditheLink()
        });
        assert.equal(link.originTemaEBaseFingerprint, originFp);
        assert.equal(link.confirmedOptionId, null);

        const evalBeforeSelection = evaluateEditheLink({
            course: "Pedagogia",
            theme: PEDAGOGIA_BASE.temaDelimitado,
            editheSession: session,
            editheLink: link
        });
        assert.equal(evalBeforeSelection.mode, "EDITHE_REVISAO");
        assert.equal(evalBeforeSelection.pendingReasons.includes("OPCAO_NAO_CONFIRMADA"), true);

        let generateMatrizCalls = 0;
        let nameStructureCalls = 0;
        let capturedMatrizInSummary: any = null;
        const realFiscal = new FiscalAgent();

        const stateSlice: AppPipelineStateSlice = {
            course: "Pedagogia",
            theme: PEDAGOGIA_BASE.temaDelimitado,
            pages: 22,
            sumario: "",
            sumarioReady: false,
            auditResult: null,
            structureValidated: false,
            editorContent: {},
            editheSession: session,
            editheLink: link,
            matrizAtiva: null,
            matrizOrigem: null,
            matrizRastreabilidadeEdithe: null
        };

        // 5b) Seleção provisória para exame (OPT-03, com enfoque/problema/objetivos variados) NÃO libera o motor
        //     e NÃO altera session.consolidatedBase (Tema-E preservado!)
        const provEval = selectProvisionalOptionFromEdithe10(stateSlice, "OPT-03");
        assert.equal(provEval.mode, "EDITHE_REVISAO");
        assert.equal(provEval.pendingReasons.includes("OPCAO_NAO_CONFIRMADA"), true);
        assert.equal(session.provisionalOptionId, "OPT-03");
        assert.equal(session.confirmedOptionFrom10, null);
        assert.deepEqual(
            session.consolidatedBase,
            PEDAGOGIA_BASE,
            "Selecionar provisoriamente uma opção jamais pode substituir o Tema-E em consolidatedBase."
        );

        const deps = {
            searchAgent: {
                async mockCollectCitations() {
                    return [{ author: "SOARES, 2020", quote: "Avaliação diagnóstica e alfabetização." }];
                }
            },
            ai: {
                async generateMatriz() {
                    generateMatrizCalls++;
                    throw new Error("generateMatriz jamais deve ser chamado para opção confirmada!");
                },
                async nameStructure(matriz: any) {
                    nameStructureCalls++;
                    capturedMatrizInSummary = matriz;
                    return [
                        "1 INTRODUÇÃO",
                        "2 AVALIAÇÃO DIAGNÓSTICA NA ALFABETIZAÇÃO: referenciais",
                        "2.1 INDICADORES DE LEITURA INICIAL: mapeamento",
                        "3 REPLANEJAMENTO PEDAGÓGICO NA ESCOLA PÚBLICA: síntese",
                        "3.1 INTERVENÇÕES DOCENTES: análise bibliográfica",
                        "4 CONCLUSÃO",
                        "REFERÊNCIAS"
                    ].join("\n");
                }
            },
            fiscalAgent: {
                async auditMatriz(matriz: any, course: string, theme: string) {
                    return realFiscal.auditMatriz(matriz, course, theme);
                }
            },
            orchestratorFactory: () => ({
                async allocateCitations(sumario: string) {
                    return { sumario };
                }
            })
        };

        const blockedOnProvisional = await executeSummaryStructurePipeline(stateSlice, deps);
        assert.equal(
            blockedOnProvisional.outcome,
            "BLOCKED_FOR_REVIEW",
            "Opção apenas selecionada provisoriamente NÃO pode avançar ao motor de sumário (Seções 7.2 e 7.4)."
        );
        assert.equal(blockedOnProvisional.evaluation.pendingReasons.includes("OPCAO_NAO_CONFIRMADA"), true);
        assert.equal(nameStructureCalls, 0);
        assert.equal(generateMatrizCalls, 0);

        // 5c) Confirmação explícita da OPT-03 (com declaração de leitura marcada) -> libera EDITHE_SINCRONIZADO
        const blockedUnchecked = confirmSelectedOptionFromEdithe10(stateSlice, "OPT-03");
        assert.equal(blockedUnchecked.isSynchronized, false, "Sem caixa de declaração marcada, confirmação definitiva não deve liberar.");
        const confirmedEval = confirmSelectedOptionFromEdithe10(stateSlice, "OPT-03", { declarationChecked: true });
        assert.equal(confirmedEval.mode, "EDITHE_SINCRONIZADO");
        assert.equal(confirmedEval.isSynchronized, true);
        assert.equal(stateSlice.theme, TEN_VALID_MOCK_OPTIONS[2].titulo);

        assert.deepEqual(
            session.consolidatedBase,
            PEDAGOGIA_BASE,
            "Confirmar uma opção das 10 alternativas NÃO substitui o Tema-E original em consolidatedBase (Seção 3.3)."
        );
        assert.equal(computeBaseFingerprint(session.consolidatedBase), originFp);
        assert.equal(stateSlice.editheLink!.confirmedOptionId, "OPT-03");
        const opt3Full = session.generatedThemes10[2] as any;
        assert.equal(
            stateSlice.editheLink!.confirmedOptionFingerprint,
            computeResearchOptionFingerprint(opt3Full)
        );

        const successOutcome = await executeSummaryStructurePipeline(stateSlice, deps);
        assert.equal(successOutcome.outcome, "SUCCESS");
        assert.equal(generateMatrizCalls, 0, "Zero chamadas a generateMatriz ao usar opção confirmada.");
        assert.equal(nameStructureCalls, 1);

        // Verifica entrega literal 1:1 dos elementos da OPT-03 (que diferem do Tema-E!)
        assert.equal(capturedMatrizInSummary.tema, TEN_VALID_MOCK_OPTIONS[2].titulo);
        assert.equal(capturedMatrizInSummary.problema, TEN_VALID_MOCK_OPTIONS[2].problema);
        assert.notEqual(capturedMatrizInSummary.problema, PEDAGOGIA_BASE.problemaPesquisa);
        assert.equal(capturedMatrizInSummary.objetivo_geral, TEN_VALID_MOCK_OPTIONS[2].objetivoGeral);
        assert.deepEqual(
            capturedMatrizInSummary.objetivos_especificos,
            TEN_VALID_MOCK_OPTIONS[2].objetivosEspecificos
        );

        // Rastreabilidade completa gravada no estado (Seção 8.5)
        assert.notEqual(stateSlice.matrizRastreabilidadeEdithe, null);
        assert.equal(stateSlice.matrizRastreabilidadeEdithe!.origem, "OPCAO_PESQUISA_CONFIRMADA");
        assert.equal(stateSlice.matrizRastreabilidadeEdithe!.originTemaEBaseFingerprint, originFp);
        assert.equal(stateSlice.matrizRastreabilidadeEdithe!.confirmedOptionId, "OPT-03");
        assert.equal(stateSlice.matrizRastreabilidadeEdithe!.preservaElementosOriginais, false);

        // 5d) Qualquer alteração posterior não confirmada nos elementos da opção confirmada invalida a sincronização (Seção 7.5)
        const opt3Ref = session.generatedThemes10[2];
        const savedObjGeral = opt3Ref.objetivoGeral!;
        opt3Ref.objetivoGeral = "Objetivo geral alterado manualmente sem nova confirmação.";
        const blockedAfterOptionMutation = await executeSummaryStructurePipeline(stateSlice, deps);
        assert.equal(blockedAfterOptionMutation.outcome, "BLOCKED_FOR_REVIEW");
        assert.equal(
            blockedAfterOptionMutation.evaluation.pendingReasons.includes(
                "ELEMENTOS_OPCAO_ALTERADOS_SEM_CONFIRMACAO"
            ),
            true
        );
        opt3Ref.objetivoGeral = savedObjGeral;

        // E qualquer alteração não confirmada no Tema-E de origem também bloqueia imediatamente
        session.consolidatedBase.problemaPesquisa = "Problema do Tema-E alterado sem reconfirmação?";
        const blockedAfterOriginMutation = await executeSummaryStructurePipeline(stateSlice, deps);
        assert.equal(blockedAfterOriginMutation.outcome, "BLOCKED_FOR_REVIEW");
        assert.equal(
            blockedAfterOriginMutation.evaluation.pendingReasons.includes("BASE_ALTERADA_SEM_CONFIRMACAO"),
            true
        );
        session.consolidatedBase.problemaPesquisa = PEDAGOGIA_BASE.problemaPesquisa;

        // 5e) Compatibilidade retroativa com fixtures legadas da DIV-001 (sem opções completas v6)
        const legacySession = EditheAgent.createInitialState("Pedagogia");
        legacySession.currentStep = "CONFIRMED";
        legacySession.initialCourseVerified = true;
        legacySession.baseConfirmedByStudent = true;
        legacySession.consolidatedBase = { ...PEDAGOGIA_BASE };
        legacySession.records = PEDAGOGIA_RECORDS.map(r => ({ ...r }));
        legacySession.generatedThemes10 = [
            {
                titulo: TEN_VALID_MOCK_OPTIONS[0].titulo,
                enfoqueVariacao: "Fixture legada DIV-001",
                problema: PEDAGOGIA_BASE.problemaPesquisa
            }
        ];
        let legacyLink = captureBaseConfirmationSnapshot({
            session: legacySession,
            currentCourse: "Pedagogia",
            previousLink: createEmptyEditheLink()
        });
        legacySession.selectedThemeFrom10 = TEN_VALID_MOCK_OPTIONS[0].titulo;
        legacyLink = recordSelectedThemeFromEdithe10(legacyLink, TEN_VALID_MOCK_OPTIONS[0].titulo);
        const legacyEval = evaluateEditheLink({
            course: "Pedagogia",
            theme: TEN_VALID_MOCK_OPTIONS[0].titulo,
            editheSession: legacySession,
            editheLink: legacyLink
        });
        assert.equal(legacyEval.mode, "EDITHE_SINCRONIZADO");

        console.log(
            "[PASS] DET-05: Separação estrita entre seleção provisória e confirmação explícita, entrega 1:1 da opção confirmada à matriz (0 generateMatriz), bloqueio pós-mutação e compatibilidade DIV-001 validados."
        );
    }

    // -------------------------------------------------------------------------
    // DET-06: Validação estrita 1:1 de correspondência de IDs em auditThemesSemantics
    // -------------------------------------------------------------------------
    {
        const twoCands: EditheAuditCandidateOptionInput[] = [
            { id: 0, optionId: "OPT-01", ...cloneRawOption(TEN_VALID_MOCK_OPTIONS[0]) },
            { id: 1, optionId: "OPT-02", ...cloneRawOption(TEN_VALID_MOCK_OPTIONS[1]) }
        ];

        const dupOverwriteAgent = new EditheAgent();
        (dupOverwriteAgent as any).ai = {
            models: {
                generateContent: async () => ({
                    text: JSON.stringify([
                        { id: 0, tituloAuditado: twoCands[0].titulo, aprovado: false, motivo: "Incoerência entre problema e objetivos." },
                        { id: 0, tituloAuditado: twoCands[0].titulo, aprovado: true, motivo: "Tentativa indevida de sobrescrita." },
                        { id: 1, tituloAuditado: twoCands[1].titulo, aprovado: true, motivo: "Proposta internamente coerente." }
                    ])
                })
            }
        };
        const res6a = await dupOverwriteAgent.auditThemesSemantics("Pedagogia", PEDAGOGIA_BASE, twoCands);
        assert.equal(res6a[0].aprovado, false);
        assert.equal(res6a[0].origin, "local_validation");
        assert.match(res6a[0].motivo, /duplicado.*sobrescrita bloqueada/i);
        assert.equal(res6a[1].aprovado, true);
        assert.equal(res6a[1].origin, "model");

        const dupBothTrueAgent = new EditheAgent();
        (dupBothTrueAgent as any).ai = {
            models: {
                generateContent: async () => ({
                    text: JSON.stringify([
                        { id: 0, tituloAuditado: twoCands[0].titulo, aprovado: true, motivo: "Aprovação 1." },
                        { id: 0, tituloAuditado: twoCands[0].titulo, aprovado: true, motivo: "Aprovação 2." }
                    ])
                })
            }
        };
        const res6b = await dupBothTrueAgent.auditThemesSemantics("Pedagogia", PEDAGOGIA_BASE, [twoCands[0]]);
        assert.equal(res6b[0].aprovado, false);
        assert.equal(res6b[0].origin, "local_validation");

        const malformedAgent = new EditheAgent();
        const threeCands: EditheAuditCandidateOptionInput[] = [
            { id: 0, ...cloneRawOption(TEN_VALID_MOCK_OPTIONS[0]) },
            { id: 1, ...cloneRawOption(TEN_VALID_MOCK_OPTIONS[1]) },
            { id: 2, ...cloneRawOption(TEN_VALID_MOCK_OPTIONS[2]) }
        ];
        (malformedAgent as any).ai = {
            models: {
                generateContent: async () => ({
                    text: JSON.stringify([
                        { id: 1, tituloAuditado: threeCands[1].titulo, aprovado: true, motivo: "   " },
                        { id: 2, tituloAuditado: threeCands[2].titulo, aprovado: "sim", motivo: "Tipo inválido." }
                    ])
                })
            }
        };
        const res6c = await malformedAgent.auditThemesSemantics("Pedagogia", PEDAGOGIA_BASE, threeCands);
        assert.equal(res6c.every(r => r.aprovado === false && r.origin === "local_validation"), true);
        assert.match(res6c[0].motivo, /ausente/i);
        assert.match(res6c[1].motivo, /vazio/i);
        assert.match(res6c[2].motivo, /não booleano/i);

        const unknownIdAgent = new EditheAgent();
        (unknownIdAgent as any).ai = {
            models: {
                generateContent: async () => ({
                    text: JSON.stringify([
                        { id: 0, tituloAuditado: twoCands[0].titulo, aprovado: true, motivo: "Coerente." },
                        { id: 1, tituloAuditado: twoCands[1].titulo, aprovado: true, motivo: "Coerente." },
                        { id: 999, tituloAuditado: "ESTRUTURA ESTRANHA: item fora do lote", aprovado: true, motivo: "ID estranho." }
                    ])
                })
            }
        };
        const res6d = await unknownIdAgent.auditThemesSemantics("Pedagogia", PEDAGOGIA_BASE, twoCands);
        assert.equal(res6d[0].aprovado, false);
        assert.equal(res6d[1].aprovado, false);
        assert.match(res6d[0].motivo, /ID desconhecido ou inválido/i);

        console.log(
            "[PASS] DET-06: Correspondência estrita 1:1 de IDs validada (bloqueia sobrescrita false->true, IDs duplicados, ausentes, motivo vazio e IDs desconhecidos)."
        );
    }

    // -------------------------------------------------------------------------
    // DET-07: Registro vinculado de pareceres (baseSnapshot do Tema-E) e purga de caches legados (v1..v5)
    // -------------------------------------------------------------------------
    {
        const auditRecordAgent = new EditheAgent();
        const mutableBase: EditheConsolidatedBase = {
            ...PEDAGOGIA_BASE,
            objetivosEspecificos: [...PEDAGOGIA_BASE.objetivosEspecificos]
        };
        const expectedFp = computeBaseFingerprint(PEDAGOGIA_BASE);

        const incoherentCandidate: RawOptionFixture = {
            titulo: "TECNOLOGIAS DIGITAIS NO ENSINO MÉDIO: gamificação em aulas de física escolar",
            descricaoVariacao: "Desvia completamente do Tema-E e mantém objetivos de alfabetização incompatíveis.",
            problema: "Como usar jogos digitais no ensino médio em aulas de física?",
            objetivoGeral: PEDAGOGIA_BASE.objetivoGeral,
            objetivosEspecificos: [...PEDAGOGIA_BASE.objetivosEspecificos]
        };

        let callStep = 0;
        (auditRecordAgent as any).ai = {
            models: {
                generateContent: async () => {
                    callStep++;
                    if (callStep === 1) {
                        return {
                            text: JSON.stringify([
                                ...TEN_VALID_MOCK_OPTIONS.slice(0, 8).map(cloneRawOption),
                                { ...cloneRawOption(TEN_VALID_MOCK_OPTIONS[8]), titulo: "CURTO: insuficiente" },
                                cloneRawOption(incoherentCandidate)
                            ])
                        };
                    }
                    if (callStep === 2) {
                        return {
                            text: JSON.stringify([
                                ...TEN_VALID_MOCK_OPTIONS.slice(0, 8).map((opt, idx) => ({
                                    id: idx,
                                    tituloAuditado: opt.titulo,
                                    aprovado: true,
                                    motivo: `Parecer do modelo #${idx + 1}: proposta coerente e compatível com o Tema-E.`
                                })),
                                {
                                    id: 9,
                                    tituloAuditado: incoherentCandidate.titulo,
                                    aprovado: false,
                                    motivo: "Parecer do modelo: título propõe 'gamificação em aulas de física' incoerente com o objetivo geral de alfabetização e fora do Tema-E."
                                }
                            ])
                        };
                    }
                    if (callStep === 3) {
                        return {
                            text: JSON.stringify(TEN_VALID_MOCK_OPTIONS.slice(8, 10).map(cloneRawOption))
                        };
                    }
                    if (callStep === 4) {
                        return {
                            text: JSON.stringify([
                                {
                                    id: 100,
                                    tituloAuditado: TEN_VALID_MOCK_OPTIONS[8].titulo,
                                    aprovado: true,
                                    motivo: "Substituto #1 coerente em todos os elementos."
                                },
                                {
                                    id: 101,
                                    tituloAuditado: TEN_VALID_MOCK_OPTIONS[9].titulo,
                                    aprovado: true,
                                    motivo: "Substituto #2 coerente em todos os elementos."
                                }
                            ])
                        };
                    }
                    throw new Error("Nenhuma chamada adicional deve ocorrer!");
                }
            }
        };

        const delivered = await auditRecordAgent.generateTenThemesFromBase(
            "Pedagogia",
            mutableBase,
            PEDAGOGIA_RECORDS
        );
        mutableBase.objetivoGeral = "Mutação externa posterior";
        mutableBase.objetivosEspecificos[0] = "Mutação externa em objetivo específico";

        const tel = auditRecordAgent.lastTenThemesTelemetry!;
        assert.equal(tel.cacheSchemaVersion, EDITHE_THEMES_CACHE_VERSION);
        assert.equal(tel.totalAiCalls, 4);
        assert.equal(tel.baseFingerprint, expectedFp);
        assert.deepEqual(tel.baseSnapshot, PEDAGOGIA_BASE);
        assert.deepEqual(tel.recordsSnapshot, PEDAGOGIA_RECORDS);
        assert.equal(tel.approvedDetails.length, 10);
        for (let i = 0; i < 10; i++) {
            assert.equal(tel.approvedDetails[i].slotFinal, i + 1);
            assert.equal(tel.approvedDetails[i].optionId, delivered[i].id);
            assert.equal(tel.approvedDetails[i].titulo, delivered[i].titulo);
            assert.equal(tel.approvedDetails[i].origin, "model");
        }

        // Cache hit com 0 chamadas quando todos os dados permanecem idênticos
        await auditRecordAgent.generateTenThemesFromBase("Pedagogia", PEDAGOGIA_BASE, PEDAGOGIA_RECORDS);
        assert.equal(auditRecordAgent.lastTenThemesTelemetry?.fromCache, true);
        assert.equal(auditRecordAgent.lastTenThemesTelemetry?.totalAiCalls, 0);

        const validCacheEntrySample = Array.from((auditRecordAgent as any).themes10Cache.values())[0];
        assert.equal(
            EditheAgent.isValidThemesCacheEntry(
                validCacheEntrySample,
                "Pedagogia",
                PEDAGOGIA_BASE,
                PEDAGOGIA_RECORDS
            ),
            true
        );

        const baseChangedNivel: EditheConsolidatedBase = {
            ...PEDAGOGIA_BASE,
            nivelETipo: "TCC de Graduação (Estudo de Caso de Campo)"
        };
        assert.equal(computeBaseFingerprint(baseChangedNivel), expectedFp);
        assert.equal(
            EditheAgent.isValidThemesCacheEntry(
                validCacheEntrySample,
                "Pedagogia",
                baseChangedNivel,
                PEDAGOGIA_RECORDS
            ),
            false
        );

        const baseChangedCondicoes: EditheConsolidatedBase = {
            ...PEDAGOGIA_BASE,
            condicoesRestricoes: "Pesquisa empírica com observação em sala e entrevistas semiestruturadas."
        };
        assert.equal(
            EditheAgent.isValidThemesCacheEntry(
                validCacheEntrySample,
                "Pedagogia",
                baseChangedCondicoes,
                PEDAGOGIA_RECORDS
            ),
            false
        );

        // Purga automática de entradas legadas v1..v5
        const cacheGuardAgent = new EditheAgent();
        for (const legacyVer of ["div002-v1", "div002-v2", "div002-v3", "div002-v4", "div002-v5"]) {
            (cacheGuardAgent as any).themes10Cache.set(`legacy-${legacyVer}`, { cacheSchemaVersion: legacyVer });
        }
        let freshCalls = 0;
        (cacheGuardAgent as any).ai = {
            models: {
                generateContent: async () => {
                    freshCalls++;
                    if (freshCalls === 1) {
                        return { text: JSON.stringify(TEN_VALID_MOCK_OPTIONS.map(cloneRawOption)) };
                    }
                    return {
                        text: JSON.stringify(
                            TEN_VALID_MOCK_OPTIONS.map((opt, idx) => ({
                                id: idx,
                                tituloAuditado: opt.titulo,
                                motivo: `Parecer válido #${idx + 1}.`,
                                aprovado: true
                            }))
                        )
                    };
                }
            }
        };
        const freshOpts = await cacheGuardAgent.generateTenThemesFromBase(
            "Pedagogia",
            PEDAGOGIA_BASE,
            PEDAGOGIA_RECORDS
        );
        assert.equal(freshCalls, 2);
        for (const legacyVer of ["div002-v1", "div002-v2", "div002-v3", "div002-v4", "div002-v5"]) {
            assert.equal((cacheGuardAgent as any).themes10Cache.has(`legacy-${legacyVer}`), false);
        }

        const restoredSessionMethodChanged = EditheAgent.createInitialState("Pedagogia");
        restoredSessionMethodChanged.uiMode = "themes_10";
        restoredSessionMethodChanged.records = PEDAGOGIA_RECORDS.map(r => ({ ...r }));
        restoredSessionMethodChanged.consolidatedBase = { ...baseChangedCondicoes };
        restoredSessionMethodChanged.generatedThemes10 = freshOpts.map(o => ({ ...o }));
        restoredSessionMethodChanged.generatedThemes10Audit = cacheGuardAgent.lastTenThemesTelemetry;
        restoredSessionMethodChanged.provisionalOptionId = "OPT-02";
        restoredSessionMethodChanged.selectedThemeFrom10 = freshOpts[0].titulo;

        const purged = EditheAgent.purgeLegacyUnverifiedThemes10(restoredSessionMethodChanged, "Pedagogia");
        assert.equal(purged, true);
        assert.equal(restoredSessionMethodChanged.generatedThemes10.length, 0);
        assert.equal(restoredSessionMethodChanged.generatedThemes10Audit, null);
        assert.equal(restoredSessionMethodChanged.provisionalOptionId, null);
        assert.equal(restoredSessionMethodChanged.uiMode, "review_table");
        assert.equal(restoredSessionMethodChanged.selectedThemeFrom10, freshOpts[0].titulo);

        console.log(
            "[PASS] DET-07: Cache div002-v6 vinculado a todos os dados do Tema-E/curso/records e purga de caches/sessões legados (v1..v5) validados."
        );
    }

    // -------------------------------------------------------------------------
    // DET-08: Neutralidade de domínio acadêmico (Seções 4.6 e 10.5 — sem travas específicas de Pedagogia)
    //         e não-exigência de repetição dos delimitadores do Tema-E
    // -------------------------------------------------------------------------
    {
        // 8a) Nas 10 opções de Pedagogia, várias opções válidas NÃO repetem "mediação docente" nem "dificuldades de leitura"
        const withoutExactMediacaoDocente = TEN_VALID_MOCK_OPTIONS.filter(
            o => !/media[cç][aã]o\s+docente/i.test(o.titulo)
        );
        assert.equal(
            withoutExactMediacaoDocente.length >= 8,
            true,
            "Opções válidas em div002-v6 não são obrigadas a repetir literalmente os delimitadores do Tema-E (Seção 4.6)."
        );

        // 8b) Teste completo em outra área do conhecimento (Direito / LGPD) provando ausência de travas de Pedagogia
        const DIREITO_BASE: EditheConsolidatedBase = {
            contextoAcademico: "Direito",
            nivelETipo: "Artigo Científico de Graduação (Revisão Doutrinária e Jurisprudencial)",
            temaDelimitado:
                "Responsabilidade civil dos agentes de tratamento por vazamento de dados sensíveis na LGPD",
            problemaPesquisa:
                "Qual é a natureza da responsabilidade civil aplicável aos agentes de tratamento diante de vazamento de dados pessoais sensíveis sob a égide da LGPD?",
            objetivoGeral:
                "Analisar o regime de responsabilidade civil aplicável aos agentes de tratamento em incidentes de vazamento de dados sensíveis na Lei Geral de Proteção de Dados.",
            objetivosEspecificos: [
                "Examinar os fundamentos normativos da proteção de dados pessoais sensíveis na Lei nº 13.709/2018",
                "Confrontar as correntes doutrinárias acerca da responsabilidade subjetiva, objetiva e proativa na LGPD",
                "Sistematizar parâmetros jurisprudenciais do STJ sobre dano moral em incidentes de segurança"
            ],
            condicoesRestricoes:
                "Pesquisa bibliográfica e documental em doutrina nacional e acórdãos públicos do STJ, sem coleta empírica.",
            pendenciasVerificacao: "Nenhuma."
        };

        const direitoOptions: RawOptionFixture[] = [
            {
                titulo: "VAZAMENTO DE DADOS SENSÍVEIS: responsabilidade civil dos controladores na LGPD",
                descricaoVariacao: "Preserva o núcleo original do Tema-E em Direito Digital e responsabilidade civil.",
                problema: DIREITO_BASE.problemaPesquisa,
                objetivoGeral: DIREITO_BASE.objetivoGeral,
                objetivosEspecificos: [...DIREITO_BASE.objetivosEspecificos]
            },
            {
                titulo: "DANO MORAL PRESUMIDO NA LGPD: critérios do STJ em incidentes com dados sensíveis",
                descricaoVariacao: "Focaliza a controvérsia sobre dano in re ipsa nos julgados recentes do STJ.",
                problema: "Em que hipóteses o vazamento de dados sensíveis configura dano moral presumido segundo a jurisprudência do STJ?",
                objetivoGeral: "Investigar os critérios adotados pelo STJ para caracterização do dano moral em vazamentos de dados sensíveis.",
                objetivosEspecificos: [
                    "Delimitar o conceito jurídico de dados pessoais sensíveis no ordenamento brasileiro",
                    "Analisar julgados paradigmáticos do STJ sobre prova do dano em incidentes cibernéticos",
                    "Identificar requisitos diferenciadores entre dados comuns e sensíveis na quantificação indenizatória"
                ]
            },
            {
                titulo: "CULPA E RISCO DA ATIVIDADE: controvérsias sobre o regime reparatório na LGPD",
                descricaoVariacao: "Aprofunda o debate dogmático entre responsabilidade objetiva pelo risco e responsabilidade proativa.",
                problema: "Como a doutrina civilista brasileira soluciona a tensão entre culpa, risco e governança no art. 42 da LGPD?",
                objetivoGeral: "Confrontar as teses doutrinárias sobre a natureza jurídica da responsabilidade civil prevista no art. 42 da LGPD.",
                objetivosEspecificos: [
                    "Apresentar a estrutura normativa dos artigos 42 a 45 da Lei nº 13.709/2018",
                    "Examinar os argumentos das correntes objetivista, subjetivista e do risco proativo",
                    "Avaliar repercussões práticas de cada corrente sobre o ônus probatório da vítima"
                ]
            },
            {
                titulo: "EXCLUDENTES DE RESPONSABILIDADE NA LGPD: culpa exclusiva de terceiro em ataques",
                descricaoVariacao: "Recorta a eficácia das excludentes do art. 43 diante de invasões cibernéticas criminosas.",
                problema: "Em que medida ataques cibernéticos de terceiros afastam o dever de indenizar do controlador sob o art. 43 da LGPD?",
                objetivoGeral: "Examinar os limites da excludente de culpa exclusiva de terceiro nos incidentes de segurança envolvendo dados sensíveis.",
                objetivosEspecificos: [
                    "Conceituar fortuito interno e externo na prestação de serviços digitais com tratamento de dados",
                    "Analisar o alcance normativo do inciso III do art. 43 da LGPD",
                    "Verificar deveres técnicos de segurança exigidos para afastar o nexo de causalidade"
                ]
            },
            {
                titulo: "SOLIDARIEDADE ENTRE CONTROLADOR E OPERADOR: repartição de deveres na Lei Geral",
                descricaoVariacao: "Explora a cadeia de corresponsabilidade solidária entre controlador e operador de dados.",
                problema: "Quais pressupostos regem a responsabilidade solidária do operador ao lado do controlador em vazamentos de dados sensíveis?",
                objetivoGeral: "Analisar as hipóteses legais de solidariedade passiva entre controlador e operador perante o titular de dados.",
                objetivosEspecificos: [
                    "Distinguir as atribuições jurídicas de controlador e operador na arquitetura da LGPD",
                    "Examinar as hipóteses de equiparação e descumprimento de instruções lícitas",
                    "Sistematizar impactos contratuais e processuais da solidariedade reparatória"
                ]
            },
            {
                titulo: "GOVERNANÇA E CONFORMIDADE DIGITAL: reflexos do compliance na reparação civil",
                descricaoVariacao: "Investiga o papel dos programas de governança em privacidade na aferição da responsabilidade.",
                problema: "De que modo a adoção comprovada de boas práticas e governança em privacidade repercute na responsabilização civil na LGPD?",
                objetivoGeral: "Compreender os efeitos jurídicos dos programas de conformidade na apuração do dever de indenizar por incidentes de dados.",
                objetivosEspecificos: [
                    "Caracterizar os deveres de segurança e prevenção previstos nos artigos 46 a 50 da LGPD",
                    "Relacionar parâmetros técnicos de governança ao padrão jurídico de tratamento defeituoso",
                    "Discutir incentivos regulatórios e civis à prevenção de incidentes com dados sensíveis"
                ]
            },
            {
                titulo: "DIÁLOGO ENTRE LGPD E CÓDIGO DO CONSUMIDOR: tutela de titulares vulneráveis",
                descricaoVariacao: "Analisa a interação sistemática entre o art. 45 da LGPD e o regime consumerista.",
                problema: "Como opera o diálogo das fontes entre a LGPD e o Código de Defesa do Consumidor nos vazamentos de dados sensíveis?",
                objetivoGeral: "Examinar a aplicação articulada entre LGPD e CDC na reparação de danos decorrentes de vazamento de dados em relações de consumo.",
                objetivosEspecificos: [
                    "Contextualizar a remissão normativa do art. 45 da LGPD às relações consumeristas",
                    "Comparar o defeito na prestação do serviço no CDC com a violação de segurança na LGPD",
                    "Sistematizar garantias processuais conferidas ao titular-consumidor hipervulnerável"
                ]
            },
            {
                titulo: "DADOS SENSÍVEIS DE SAÚDE: responsabilidade de clínicas e hospitais por exposição",
                descricaoVariacao: "Delimita setorialmente a exposição de prontuários e dados clínicos sob a LGPD.",
                problema: "Quais especificidades marcam a responsabilidade civil de instituições de saúde no vazamento de dados clínicos sensíveis?",
                objetivoGeral: "Analisar a tutela reparatória aplicável ao vazamento de dados pessoais de saúde em serviços médico-hospitalares.",
                objetivosEspecificos: [
                    "Identificar o regime protetivo reforçado aplicável aos dados referentes à saúde na LGPD",
                    "Examinar deveres de sigilo profissional e segurança informacional no setor hospitalar",
                    "Avaliar precedentes e parâmetros doutrinários sobre exposição indevida de prontuários"
                ]
            },
            {
                titulo: "TUTELA COLETIVA NA PROTEÇÃO DE DADOS: ações civis públicas em megavazamentos",
                descricaoVariacao: "Desloca a lente para o dimensionamento coletivo e difuso da reparação em megavazamentos.",
                problema: "De que maneira a tutela coletiva viabiliza a reparação de danos morais coletivos em megavazamentos de dados sensíveis?",
                objetivoGeral: "Investigar os instrumentos de responsabilização coletiva aplicáveis a incidentes massivos de exposição de dados pessoais.",
                objetivosEspecificos: [
                    "Fundamentar a legitimidade ativa para defesa coletiva dos titulares no art. 22 da LGPD",
                    "Caracterizar os pressupostos do dano moral coletivo em incidentes cibernéticos de larga escala",
                    "Analisar a articulação entre atuação judicial coletiva e sanções administrativas da ANPD"
                ]
            },
            {
                titulo: " ÔNUS DA PROVA NO ARTIGO 42 DA LGPD: inversão judicial em favor do titular".trim(),
                descricaoVariacao: "Focaliza os requisitos legais para inversão do ônus probatório em ações indenizatórias de dados.",
                problema: "Quais critérios orientam a inversão do ônus da prova prevista no § 2º do art. 42 da LGPD em litígios por vazamento?",
                objetivoGeral: "Examinar os pressupostos processuais da inversão do ônus da prova nas demandas reparatórias fundadas na LGPD.",
                objetivosEspecificos: [
                    "Analisar a assimetria técnica e informacional do titular diante da arquitetura algorítmica",
                    "Distinguir verossimilhança da alegação e hipossuficiência probatória no art. 42, § 2º, da LGPD",
                    "Sistematizar impactos da distribuição dinâmica da prova na efetividade da tutela reparatória"
                ]
            }
        ];

        const direitoAgent = new EditheAgent();
        let capturedDireitoGenPrompt = "";
        let direitoCall = 0;
        (direitoAgent as any).ai = {
            models: {
                generateContent: async (req: any) => {
                    direitoCall++;
                    if (direitoCall === 1) {
                        capturedDireitoGenPrompt = String(req.contents || "");
                        return { text: JSON.stringify(direitoOptions) };
                    }
                    return {
                        text: JSON.stringify(
                            direitoOptions.map((opt, idx) => ({
                                id: idx,
                                tituloAuditado: EditheAgent.normalizeConstitutionalTitle(opt.titulo, DIREITO_BASE),
                                aprovado: true,
                                motivo: "Proposta jurídica internamente coerente e aderente às restrições documentais."
                            }))
                        )
                    };
                }
            }
        };

        const deliveredDireito = await direitoAgent.generateTenThemesFromBase("Direito", DIREITO_BASE, []);
        assert.equal(deliveredDireito.length, 10);
        assert.equal(
            /mediação docente|dificuldades de leitura|anos iniciais/i.test(capturedDireitoGenPrompt),
            false,
            "Prompt do gerador não pode injetar vocabulário fixo de Pedagogia em outros cursos (Seção 10.5)."
        );
        assert.match(deliveredDireito[0].titulo, /LGPD/);
        assert.match(deliveredDireito[1].titulo, /STJ/);

        console.log(
            "[PASS] DET-08: Neutralidade de domínio acadêmico (Direito/LGPD + Pedagogia) e não-obrigatoriedade de repetir os delimitadores do Tema-E validadas."
        );
    }

    // -------------------------------------------------------------------------
    // DET-09: tituloAuditado literal obrigatório, verificação de trechos alegados vs omissão
    //         (incluindo regressão do parecer real do ID 7 e alegação falsa do ID 1) e evidência JSON sanitizada
    // -------------------------------------------------------------------------
    {
        const candId1 = {
            id: 1,
            titulo: "ANOS INICIAIS DA REDE PÚBLICA: mediação docente, alfabetização e dificuldade leitora",
            descricaoVariacao: "Mantém os elementos originais do Tema-E.",
            problema: PEDAGOGIA_BASE.problemaPesquisa,
            objetivoGeral: PEDAGOGIA_BASE.objetivoGeral,
            objetivosEspecificos: [...PEDAGOGIA_BASE.objetivosEspecificos]
        };
        const candId3OmitAnosIniciais = {
            id: 3,
            titulo: "MEDIAÇÃO DOCENTE NA ALFABETIZAÇÃO: dificuldades de leitura na escola pública"
        };
        const candId4SubstEducInf = {
            id: 4,
            titulo: "MEDIAÇÃO DOCENTE NA EDUCAÇÃO INFANTIL: dificuldades de leitura na escola pública"
        };
        const candId5LitInfantil = {
            id: 5,
            titulo: "MEDIAÇÃO DOCENTE NA ALFABETIZAÇÃO: dificuldades de leitura e literatura infantil em escolas públicas nos anos iniciais"
        };
        const candId6OmitEscolaPub = {
            id: 6,
            titulo: "MEDIAÇÃO DOCENTE NOS ANOS INICIAIS: dificuldades de leitura na fase de alfabetização"
        };
        const candId8AnosIniciaisPublicos = {
            id: 8,
            titulo: "MEDIAÇÃO DOCENTE: dificuldades de leitura na alfabetização em anos iniciais públicos"
        };

        // 9a) tituloAuditado obrigatório e correspondência literal estrita ao candidato e ao ID
        let capturedAuditReq9a: any = null;
        const literalAuditAgent = new EditheAgent();
        const batch9a: EditheAuditCandidateOptionInput[] = [
            candId1,
            { id: 2, ...cloneRawOption(TEN_VALID_MOCK_OPTIONS[1]) },
            { id: 3, ...cloneRawOption(TEN_VALID_MOCK_OPTIONS[2]) },
            { id: 4, ...cloneRawOption(TEN_VALID_MOCK_OPTIONS[3]) }
        ];
        (literalAuditAgent as any).ai = {
            models: {
                generateContent: async (req: any) => {
                    capturedAuditReq9a = req;
                    return {
                        text: JSON.stringify([
                            { id: 1, aprovado: true, motivo: "Sem tituloAuditado." },
                            {
                                id: 2,
                                tituloAuditado: candId8AnosIniciaisPublicos.titulo,
                                aprovado: false,
                                motivo: "Contaminação cruzada de outro ID."
                            },
                            {
                                id: 3,
                                tituloAuditado: TEN_VALID_MOCK_OPTIONS[2].titulo.toLowerCase(),
                                aprovado: true,
                                motivo: "Alteração de caixa em tituloAuditado."
                            },
                            {
                                id: 4,
                                tituloAuditado: TEN_VALID_MOCK_OPTIONS[3].titulo,
                                aprovado: true,
                                motivo: "Correspondência literal exata e proposta coerente."
                            }
                        ])
                    };
                }
            }
        };

        const res9a = await literalAuditAgent.auditThemesSemantics("Pedagogia", PEDAGOGIA_BASE, batch9a);
        assert.deepEqual(
            capturedAuditReq9a.config.responseSchema.items.required,
            ["id", "tituloAuditado", "motivo", "aprovado"]
        );
        assert.equal(res9a[0].aprovado, false);
        assert.equal(res9a[0].origin, "local_validation");
        assert.match(res9a[0].motivo, /tituloAuditado.*ausente ou vazio/i);

        assert.equal(res9a[1].aprovado, false);
        assert.equal(res9a[1].origin, "local_validation");
        assert.match(res9a[1].motivo, /não corresponde literalmente ao candidato ID 2/i);

        assert.equal(res9a[2].aprovado, false);
        assert.equal(res9a[2].origin, "local_validation");
        assert.match(res9a[2].motivo, /não corresponde literalmente ao candidato ID 3/i);

        assert.equal(res9a[3].aprovado, true);
        assert.equal(res9a[3].origin, "model");

        // 9b) Regressão preservada: distinção entre alegação falsa de expressão presente (ID 1 -> local_validation)
        //     e omissão legítima no parecer real do ID 7 (origin = 'model')
        const falseAllegationMotivo =
            "Reprovado: utiliza a construção inadequada 'anos iniciais públicos', que elide o substantivo institucional e desloca o referente correto da base ('escolas públicas' ou 'rede pública').";
        const checkFalseAllegation = EditheAgent.verifyRejectionAllegedSnippets(
            candId1.titulo,
            falseAllegationMotivo
        );
        assert.equal(checkFalseAllegation.valid, false);
        assert.deepEqual(checkFalseAllegation.missingAllegedExpressions, ["anos iniciais públicos"]);
        assert.deepEqual(checkFalseAllegation.omittedOrBaseDelimiters, ["escolas públicas", "rede pública"]);

        assert.equal(
            EditheAgent.verifyRejectionAllegedSnippets(candId8AnosIniciaisPublicos.titulo, falseAllegationMotivo).valid,
            true
        );
        assert.equal(
            EditheAgent.verifyRejectionAllegedSnippets(
                candId5LitInfantil.titulo,
                "Reprovado: acrescenta a variável 'literatura infantil' não prevista na base confirmada."
            ).valid,
            true
        );
        assert.equal(
            EditheAgent.verifyRejectionAllegedSnippets(
                candId3OmitAnosIniciais.titulo,
                "Reprovado: omite o delimitador 'anos iniciais', mantendo apenas 'alfabetização'."
            ).valid,
            true
        );
        assert.equal(
            EditheAgent.verifyRejectionAllegedSnippets(
                candId6OmitEscolaPub.titulo,
                "Reprovado: ausência de referente institucional explícito ('escolas públicas' ou 'rede pública')."
            ).valid,
            true
        );

        const substMotivo =
            "Reprovado: substitui indevidamente o recorte confirmado ('anos iniciais') por 'educação infantil'.";
        assert.equal(EditheAgent.verifyRejectionAllegedSnippets(candId4SubstEducInf.titulo, substMotivo).valid, true);
        assert.equal(EditheAgent.verifyRejectionAllegedSnippets(candId1.titulo, substMotivo).valid, false);

        const candId7MetodoEmpirico = {
            id: 7,
            titulo: "ANOS INICIAIS DA ESCOLA PÚBLICA: estudo de caso com entrevistas na alfabetização"
        };
        const realSem01Id7Motivo =
            "Reprovado por anunciar método empírico ('estudo de caso com entrevistas') incompatível com a pesquisa estritamente bibliográfica confirmada e por omitir os núcleos 'mediação docente' e 'dificuldades de leitura'.";
        const checkRealId7 = EditheAgent.verifyRejectionAllegedSnippets(
            candId7MetodoEmpirico.titulo,
            realSem01Id7Motivo
        );
        assert.equal(checkRealId7.valid, true);
        assert.deepEqual(checkRealId7.allegedPresentExpressions, ["estudo de caso com entrevistas"]);
        assert.deepEqual(checkRealId7.omittedOrBaseDelimiters, ["mediação docente", "dificuldades de leitura"]);

        const snippetAuditAgent = new EditheAgent();
        (snippetAuditAgent as any).ai = {
            models: {
                generateContent: async () => ({
                    text: JSON.stringify([
                        { id: 1, tituloAuditado: candId1.titulo, aprovado: false, motivo: falseAllegationMotivo },
                        { id: 7, tituloAuditado: candId7MetodoEmpirico.titulo, aprovado: false, motivo: realSem01Id7Motivo }
                    ])
                })
            }
        };
        const res9b = await snippetAuditAgent.auditThemesSemantics("Pedagogia", PEDAGOGIA_BASE, [
            candId1,
            candId7MetodoEmpirico
        ]);
        assert.equal(res9b[0].origin, "local_validation");
        assert.match(res9b[0].motivo, /alega presença de expressão ausente.*anos iniciais públicos/i);
        assert.equal(res9b[1].origin, "model", "A reprovação legítima do ID 7 permanece com origin='model'.");

        // 9c & 9d) Redação de credenciais e persistência em disco do artefato JSON sanitizado (em sucesso e em falha)
        const fakeApiKey = "AIzaSyFakeTestCredentialKey1234567890ABCD";
        const fakeBearer = "secretBearerToken_99887766";
        assert.equal(
            redactSensitiveText(`Erro em https://generativelanguage.googleapis.com?key=${fakeApiKey} Authorization: Bearer ${fakeBearer}`),
            "Erro em https://generativelanguage.googleapis.com?key=[REDACTED] Authorization: Bearer [REDACTED]"
        );

        const prevFetch = globalThis.fetch;
        let mockedHttpStep = 0;
        const badOptionInBatch: RawOptionFixture = {
            titulo: "PESQUISA DE CAMPO ETNOGRÁFICA: entrevistas presenciais com famílias leitoras",
            descricaoVariacao: "Propõe etnografia presencial incompatível com revisão bibliográfica.",
            problema: "Como entrevistas presenciais revelam hábitos familiares de leitura?",
            objetivoGeral: "Realizar etnografia com entrevistas presenciais em domicílios.",
            objetivosEspecificos: [
                "Visitar residências de estudantes durante o ano letivo",
                "Gravar entrevistas presenciais com responsáveis"
            ]
        };

        const untrimmedFencedAudit2 = `  \n\`\`\`json\n${JSON.stringify(
            [
                ...TEN_VALID_MOCK_OPTIONS.slice(0, 9).map((opt, idx) => ({
                    id: idx,
                    tituloAuditado: opt.titulo,
                    motivo: `Aprovado com correspondência literal #${idx + 1}.`,
                    aprovado: true
                })),
                {
                    id: 9,
                    tituloAuditado: badOptionInBatch.titulo,
                    motivo: "Reprovado: propõe 'entrevistas presenciais', violando a condição bibliográfica confirmada.",
                    aprovado: false
                }
            ],
            null,
            2
        )}\n\`\`\`\n  `;

        globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
            mockedHttpStep++;
            const parsedBody = JSON.parse(String(init?.body || "{}"));
            let responsePayload: any;

            if (mockedHttpStep === 1) {
                responsePayload = {
                    text: JSON.stringify([
                        ...TEN_VALID_MOCK_OPTIONS.slice(0, 9).map(cloneRawOption),
                        cloneRawOption(badOptionInBatch)
                    ]),
                    meta: {
                        requestedModel: parsedBody.model,
                        effectiveModel: "gemini-3-flash-preview",
                        fromServerCache: false,
                        internalAttempts: [
                            {
                                attempt: 1,
                                model: "gemini-3-flash-preview",
                                status: "success",
                                durationMs: 120,
                                finishReason: "STOP"
                            }
                        ]
                    }
                };
            } else if (mockedHttpStep === 2) {
                responsePayload = {
                    text: untrimmedFencedAudit2,
                    meta: {
                        requestedModel: parsedBody.model,
                        effectiveModel: "gemini-3.5-flash",
                        fromServerCache: false,
                        internalAttempts: [
                            {
                                attempt: 1,
                                model: "gemini-3-flash-preview",
                                status: "error",
                                durationMs: 45,
                                errorStatus: 429,
                                errorMessage: `429 Quota exceeded on url?key=${fakeApiKey} with Bearer ${fakeBearer}`
                            },
                            {
                                attempt: 2,
                                model: "gemini-3.5-flash",
                                status: "success",
                                durationMs: 180,
                                finishReason: "STOP"
                            }
                        ]
                    }
                };
            } else if (mockedHttpStep === 3) {
                responsePayload = {
                    text: JSON.stringify([cloneRawOption(TEN_VALID_MOCK_OPTIONS[9])]),
                    meta: {
                        requestedModel: parsedBody.model,
                        effectiveModel: "gemini-3-flash-preview",
                        fromServerCache: false,
                        internalAttempts: [
                            {
                                attempt: 1,
                                model: "gemini-3-flash-preview",
                                status: "success",
                                durationMs: 95,
                                finishReason: "STOP"
                            }
                        ]
                    }
                };
            } else if (mockedHttpStep === 4) {
                responsePayload = {
                    text: JSON.stringify([
                        {
                            id: 100,
                            tituloAuditado: TEN_VALID_MOCK_OPTIONS[9].titulo,
                            motivo: "Substituto aprovado com coerência integral.",
                            aprovado: true
                        }
                    ]),
                    meta: {
                        requestedModel: parsedBody.model,
                        effectiveModel: "gemini-3-flash-preview",
                        fromServerCache: false,
                        internalAttempts: [
                            {
                                attempt: 1,
                                model: "gemini-3-flash-preview",
                                status: "success",
                                durationMs: 88,
                                finishReason: "STOP"
                            }
                        ]
                    }
                };
            } else {
                throw new Error("Limite de 1 ciclo de reparo (4 chamadas) excedido!");
            }

            return new Response(JSON.stringify(responsePayload), {
                status: 200,
                headers: { "Content-Type": "application/json" }
            });
        }) as typeof fetch;

        try {
            const stage9c = beginEvidenceStage("DET-09c", { mockOnly: true });
            const tracedAgent = new EditheAgent();
            (tracedAgent as any).ai = new GeminiBrowserClient();
            registerAgentForEvidence({
                stage: "DET-09c",
                agent: tracedAgent,
                course: "Pedagogia",
                base: PEDAGOGIA_BASE
            });

            const finalThemes9c = await tracedAgent.generateTenThemesFromBase(
                "Pedagogia",
                PEDAGOGIA_BASE,
                PEDAGOGIA_RECORDS
            );
            assert.equal(finalThemes9c.length, 10);

            const tel9c = tracedAgent.lastTenThemesTelemetry!;
            assert.equal(tel9c.totalAiCalls, 4);
            const auditTraceInitial = tel9c.callTraces[1];
            assert.equal(auditTraceInitial.rawResponseText, untrimmedFencedAudit2);
            assert.match(auditTraceInitial.request.contents, /OPÇÕES DE PESQUISA CANDIDATAS PARA AUDITORIA/);

            const fullTelemetryDump = JSON.stringify(tel9c);
            assert.equal(fullTelemetryDump.includes(fakeApiKey), false);
            assert.equal(fullTelemetryDump.includes(fakeBearer), false);
            assert.equal(fullTelemetryDump.includes("[REDACTED]"), true);

            finishEvidenceStage(stage9c, "passed", {
                totalMockCalls: tel9c.totalAiCalls,
                themesGenerationFingerprint: tel9c.themesGenerationFingerprint
            });
        } finally {
            globalThis.fetch = prevFetch;
        }

        const savedSuccessSnapshotPath = persistSanitizedEvidenceArtifact();
        assert.equal(fs.existsSync(savedSuccessSnapshotPath), true);
        const rawDiskSuccess = fs.readFileSync(savedSuccessSnapshotPath, "utf8");
        assert.equal(rawDiskSuccess.includes(fakeApiKey), false);
        assert.equal(rawDiskSuccess.includes(fakeBearer), false);
        const parsedDiskSuccess = JSON.parse(rawDiskSuccess) as Div002SanitizedEvidenceArtifact;
        assert.equal(parsedDiskSuccess.schemaVersion, EDITHE_THEMES_CACHE_VERSION);
        const persistedAuditItem = parsedDiskSuccess.registrosChamadas.find(
            r => r.metadados.stage === "DET-09c" && r.metadados.step === "semantic_audit_initial"
        );
        assert.notEqual(persistedAuditItem, undefined);
        assert.match(persistedAuditItem!.entrada.request.contents, /OPÇÕES DE PESQUISA CANDIDATAS PARA AUDITORIA/);

        // Subprocesso isolado interrompido por AssertionError grava evidência sanitizada antes de encerrar
        const failProbeRelPath = "artifacts/div002_test_evidence.fail_probe_tmp.json";
        const failProbeAbsPath = path.resolve(process.cwd(), failProbeRelPath);
        fs.rmSync(failProbeAbsPath, { force: true });
        try {
            const childResult = spawnSync(
                "npx",
                ["--no-install", "tsx", "test_div002.ts", "--only=det-fail-probe"],
                {
                    cwd: process.cwd(),
                    env: {
                        ...process.env,
                        DIV002_EVIDENCE_PATH: failProbeRelPath
                    },
                    encoding: "utf8"
                }
            );
            assert.equal(childResult.status, 1);
            assert.equal(fs.existsSync(failProbeAbsPath), true);

            const rawFailArtifact = fs.readFileSync(failProbeAbsPath, "utf8");
            assert.equal(rawFailArtifact.includes("AIzaSyFakeProbeSecretKey9999999999999999"), false);
            assert.equal(rawFailArtifact.includes("probeSecretBearerToken777"), false);

            const parsedFailArtifact = JSON.parse(rawFailArtifact) as Div002SanitizedEvidenceArtifact;
            assert.equal(parsedFailArtifact.metadados.mode, "det-fail-probe");
            assert.equal(parsedFailArtifact.metadados.status, "failed");
            assert.equal(parsedFailArtifact.metadados.realAiCallsTotal, 0);
            assert.equal(parsedFailArtifact.registrosChamadas.length, 1);
        } finally {
            fs.rmSync(failProbeAbsPath, { force: true });
        }

        console.log(
            "[PASS] DET-09: tituloAuditado literal, regressão ID 7 (omissão legítima) vs ID 1 (alegação falsa) e persistência JSON sanitizada em sucesso e falha validados."
        );
    }

    // -------------------------------------------------------------------------
    // DET-10: Controle estrito de orçamento (máx. 5 tentativas ao provedor, modelo exclusivo
    //         gemini-3-flash-preview sem fallback) e bateria controlada SEM-01 com mocks
    // -------------------------------------------------------------------------
    {
        const mockBudget = createInitialBudgetState(MAX_REAL_PROVIDER_ATTEMPTS);
        let underlyingCalls = 0;

        const fakeBackendFetch = (async () => {
            underlyingCalls += 1;
            if (underlyingCalls === 1 || underlyingCalls === 4) {
                return new Response(
                    JSON.stringify({
                        text: "[]",
                        meta: {
                            requestedModel: STRICT_TEST_MODEL,
                            effectiveModel: STRICT_TEST_MODEL,
                            fromServerCache: false,
                            strictTestSingleAttempt: true,
                            internalAttempts: [
                                { attempt: 1, model: STRICT_TEST_MODEL, status: "success", durationMs: 90, finishReason: "STOP" }
                            ]
                        }
                    }),
                    { status: 200, headers: { "Content-Type": "application/json" } }
                );
            }
            if (underlyingCalls === 2) {
                return new Response(
                    JSON.stringify({
                        error: "429 Resource exhausted",
                        meta: {
                            requestedModel: STRICT_TEST_MODEL,
                            effectiveModel: null,
                            fromServerCache: false,
                            strictTestSingleAttempt: true,
                            internalAttempts: [
                                { attempt: 1, model: STRICT_TEST_MODEL, status: "error", durationMs: 40, errorStatus: 429, errorMessage: "429" }
                            ]
                        }
                    }),
                    { status: 429, headers: { "Content-Type": "application/json" } }
                );
            }
            if (underlyingCalls === 3) {
                return new Response(
                    JSON.stringify({
                        error: "EMPTY_RESPONSE",
                        meta: {
                            requestedModel: STRICT_TEST_MODEL,
                            effectiveModel: null,
                            fromServerCache: false,
                            strictTestSingleAttempt: true,
                            internalAttempts: [
                                { attempt: 1, model: STRICT_TEST_MODEL, status: "empty_response", durationMs: 55, finishReason: "EMPTY_RESPONSE" }
                            ]
                        }
                    }),
                    { status: 502, headers: { "Content-Type": "application/json" } }
                );
            }
            return new Response(
                JSON.stringify({
                    error: "503 Service Unavailable",
                    meta: {
                        requestedModel: STRICT_TEST_MODEL,
                        effectiveModel: null,
                        fromServerCache: false,
                        strictTestSingleAttempt: true,
                        internalAttempts: [
                            { attempt: 1, model: STRICT_TEST_MODEL, status: "error", durationMs: 61, errorStatus: 503, errorMessage: "503" }
                        ]
                    }
                }),
                { status: 503, headers: { "Content-Type": "application/json" } }
            );
        }) as typeof fetch;

        const prevFetch10 = globalThis.fetch;
        globalThis.fetch = createStrictBatteryFetchWrapper(fakeBackendFetch, mockBudget);
        try {
            const client = new GeminiBrowserClient();
            await client.models.generateContent({ model: STRICT_TEST_MODEL, contents: "p1" });
            await assert.rejects(() => client.models.generateContent({ model: STRICT_TEST_MODEL, contents: "p2" }));
            await assert.rejects(() => client.models.generateContent({ model: STRICT_TEST_MODEL, contents: "p3" }));
            await client.models.generateContent({ model: STRICT_TEST_MODEL, contents: "p4" });
            await assert.rejects(() => client.models.generateContent({ model: STRICT_TEST_MODEL, contents: "p5" }));

            assert.equal(mockBudget.providerAttemptsTotal, 5);
            assert.deepEqual(mockBudget.providerAttemptsBreakdown, {
                success: 2,
                emptyResponse: 1,
                error: 2
            });

            await assert.rejects(
                () => client.models.generateContent({ model: STRICT_TEST_MODEL, contents: "p6" }),
                /Orçamento global de 5 tentativas reais ao provedor atingido/
            );
            assert.equal(underlyingCalls, 5);
            assert.equal(mockBudget.blockedRequestsDueToBudget, 1);
        } finally {
            globalThis.fetch = prevFetch10;
        }

        console.log(
            "[PASS] DET-10: Controle estrito de orçamento (máx. 5 tentativas ao provedor) e bloqueio contra troca silenciosa de modelo validados."
        );
    }

    // -------------------------------------------------------------------------
    // DET-11: Preservação histórica das regras substituídas (Seção 3.4) e validação da nova regra
    //         frente aos cenários anteriormente bloqueados por travas literais do Tema-E
    // -------------------------------------------------------------------------
    {
        // 11a) Confirma que as regras antigas (DIV002-LEGACY-RULE-01 e DIV002-LEGACY-RULE-02) estão
        //      documentadas de forma explícita e imutável em DIV002_SUPERSEDED_RULES_HISTORY
        assert.equal(DIV002_SUPERSEDED_RULES_HISTORY.length, 2);
        const rule01 = DIV002_SUPERSEDED_RULES_HISTORY.find(r => r.ruleId === "DIV002-LEGACY-RULE-01");
        const rule02 = DIV002_SUPERSEDED_RULES_HISTORY.find(r => r.ruleId === "DIV002-LEGACY-RULE-02");
        assert.notEqual(rule01, undefined);
        assert.notEqual(rule02, undefined);
        assert.match(rule01!.previousRuleSummary, /opt\.problema === base\.problemaPesquisa/);
        assert.match(rule02!.previousRuleSummary, /mediação docente/);

        // 11b) Confirma que opções com variação legítima de enfoque (sem repetir o sintagma "mediação docente"
        //      e com problema/objetivos ajustados) são aceitas por validateResearchOptionCandidate em div002-v6
        const variedOptionWithoutMediacaoDocente = TEN_VALID_MOCK_OPTIONS[1]; // Consciência fonológica
        assert.equal(/mediação docente/i.test(variedOptionWithoutMediacaoDocente.titulo), false);
        const checkVaried = EditheAgent.validateResearchOptionCandidate({
            rawOption: variedOptionWithoutMediacaoDocente,
            originBase: PEDAGOGIA_BASE,
            records: PEDAGOGIA_RECORDS
        });
        assert.equal(checkVaried.valid, true);
        assert.equal(checkVaried.preservaElementosOriginais, false);

        // 11c) Confirma que opção mantendo os elementos originais adequados do Tema-E também é aceita sem exigir mudança artificial
        const checkPreserved = EditheAgent.validateResearchOptionCandidate({
            rawOption: TEN_VALID_MOCK_OPTIONS[0],
            originBase: PEDAGOGIA_BASE,
            records: PEDAGOGIA_RECORDS
        });
        assert.equal(checkPreserved.valid, true);
        assert.equal(checkPreserved.preservaElementosOriginais, true);

        console.log(
            "[PASS] DET-11: Histórico das regras anteriores substituídas (DIV002_SUPERSEDED_RULES_HISTORY) preservado e substituição funcional validada sem exigir repetição literal dos delimitadores do Tema-E."
        );
    }

    // =========================================================================
    // DET-12: Conferência interativa do lote real preservado (DIV-002 v6):
    //   - Fidelidade integral com artifacts/div002_v6_sem02_evidence.json (zero mutação silenciosa)
    //   - Sinalização visível de precisão apenas em OPT-03, OPT-08 e OPT-10
    //   - Seleção provisória bloqueada, confirmação explícita, MatrizMetodologica 1:1 para o motor, Tema-E intacto e 0 chamadas à IA
    // =========================================================================
    {
        const artifactAbs = path.resolve(process.cwd(), DIV002_PRESERVED_ARTIFACT_PATH);
        assert.equal(fs.existsSync(artifactAbs), true, "Artefato real preservado div002_v6_sem02_evidence.json deve existir.");
        const artifactJson = JSON.parse(fs.readFileSync(artifactAbs, "utf8"));
        const sem02Stage = artifactJson.etapas.find((s: any) => s.stage === "SEM-02");
        assert.ok(sem02Stage, "Estágio SEM-02 deve constar intacto no artefato preservado.");
        const sem02Meta = sem02Stage.metadados;
        assert.ok(sem02Meta, "Metadados do estágio SEM-02 devem existir.");

        // Extrai o payload embutido no originThemesFingerprint do artefato para validar baseSnapshot e recordsSnapshot byte-a-byte
        const tfpStr: string = sem02Meta.opcoesFinais[0].originThemesFingerprint;
        const tfpJsonIdx = tfpStr.indexOf("{");
        const parsedTfpPayload = JSON.parse(tfpStr.slice(tfpJsonIdx));

        // 12a) Fidelidade integral dos dados preservados sem qualquer edição silenciosa
        assert.deepEqual(DIV002_V6_PRESERVED_BATCH.baseSnapshot, parsedTfpPayload.base);
        assert.deepEqual(DIV002_V6_PRESERVED_BATCH.recordsSnapshot, parsedTfpPayload.records);
        assert.equal(DIV002_V6_PRESERVED_BATCH.baseFingerprint, sem02Meta.baseFingerprint);
        assert.equal(DIV002_V6_PRESERVED_BATCH.themesGenerationFingerprint, tfpStr);
        assert.equal(DIV002_V6_PRESERVED_BATCH.opcoesFinais.length, 10);
        assert.deepEqual(DIV002_V6_PRESERVED_BATCH.opcoesFinais, sem02Meta.opcoesFinais);
        assert.deepEqual(DIV002_V6_PRESERVED_BATCH.approvedDetails, sem02Meta.approvedDetails);

        // 12b) Sinalizações de precisão restritas a OPT-03, OPT-08 e OPT-10, sem modificar os textos originais
        assert.deepEqual(Object.keys(DIV002_V6_PRECISION_OBSERVATIONS).sort(), ["OPT-03", "OPT-08", "OPT-10"]);
        for (const opt of DIV002_V6_PRESERVED_BATCH.opcoesFinais) {
            const obs = getDiv002PrecisionObservation(opt.id);
            if (opt.id === "OPT-03" || opt.id === "OPT-08" || opt.id === "OPT-10") {
                assert.ok(obs, `Deve haver observação de precisão para ${opt.id}`);
                assert.equal(obs.optionId, opt.id);
                assert.ok(obs.summary.length > 25);
                assert.ok(obs.points.length >= 2);
            } else {
                assert.equal(obs, null, `Não deve haver observação de precisão em ${opt.id}`);
            }
        }

        // 12c) Hidratação sem chamadas à IA + cache validado (não expurgado) + renderização da UI de revisão
        const prevFetch = globalThis.fetch;
        let unexpectedNetworkCalls = 0;
        globalThis.fetch = (async () => {
            unexpectedNetworkCalls++;
            throw new Error("Nenhuma chamada real à IA é permitida na conferência preservada.");
        }) as typeof fetch;

        const fakeRightPane: any = {
            innerHTML: "",
            querySelectorAll: () => []
        };
        const prevDocument = (globalThis as any).document;
        (globalThis as any).document = {
            getElementById: (id: string) => (id === "right-pane-edithe" ? fakeRightPane : null),
            querySelectorAll: () => []
        };

        try {
            const uiState: AppPipelineStateSlice & Record<string, any> = {
                course: "",
                theme: "",
                pages: 22,
                sumario: "",
                sumarioReady: false,
                structureValidated: false,
                auditResult: null,
                editorContent: {},
                matrizAtiva: null,
                matrizOrigem: null,
                matrizRastreabilidadeEdithe: null,
                editheSession: EditheAgent.createInitialState(""),
                editheLink: createEmptyEditheLink()
            };

            hydrateStateWithPreservedDiv002V6Batch(uiState);
            assert.equal(isSessionUsingPreservedDiv002Batch(uiState.editheSession), true);
            assert.equal(
                EditheAgent.purgeLegacyUnverifiedThemes10(uiState.editheSession, uiState.course),
                false,
                "O lote preservado não pode ser expurgado pelo validador de cache."
            );
            assert.equal(uiState.editheSession.generatedThemes10.length, 10);

            const fakePreview: any = {
                innerHTML: "",
                querySelectorAll: () => []
            };
            const fakeApp: any = {
                state: uiState,
                els: { preview: fakePreview, rightPaneEdithe: fakeRightPane },
                focusPhase: "normal",
                rightTab: "acoes",
                editheBusy: false,
                generating10Themes: false,
                editheInteractionSource: "central",
                editheError: "",
                peekRecords: false
            };

            // Estágio 1: Exame inicial (nenhuma opção selecionada)
            EditheJourneyUI.renderCentralJourney(fakeApp);
            EditheJourneyUI.renderRightHub(fakeApp, false);
            assert.ok(fakePreview.innerHTML.includes('id="eh-preserved-v6-banner"'));
            assert.ok(fakePreview.innerHTML.includes('id="eh-div002-handoff-demo"'));
            assert.ok(fakePreview.innerHTML.includes('data-precision-obs-for="OPT-03"'));
            assert.ok(fakePreview.innerHTML.includes('data-precision-obs-for="OPT-08"'));
            assert.ok(fakePreview.innerHTML.includes('data-precision-obs-for="OPT-10"'));
            assert.equal(fakePreview.innerHTML.includes('data-precision-obs-for="OPT-01"'), false);
            assert.equal(fakePreview.innerHTML.includes('data-precision-obs-for="OPT-05"'), false);
            assert.ok(fakePreview.innerHTML.includes("Lote Preservado · Regeneração Bloqueada (0 chamadas IA)"));
            assert.ok(fakeRightPane.innerHTML.includes('id="eh-act-load-preserved-v6"'));

            // Verifica que os textos originais de OPT-03, OPT-08 e OPT-10 aparecem literalmente sem edição silenciosa
            const rawOpt03 = sem02Meta.opcoesFinais[2];
            const rawOpt08 = sem02Meta.opcoesFinais[7];
            const rawOpt10 = sem02Meta.opcoesFinais[9];
            assert.ok(fakePreview.innerHTML.includes(rawOpt03.objetivosEspecificos[2]));
            assert.ok(fakePreview.innerHTML.includes(rawOpt08.titulo));
            assert.ok(fakePreview.innerHTML.includes(rawOpt08.problema));
            assert.ok(fakePreview.innerHTML.includes(rawOpt10.objetivosEspecificos[2]));

            const demoInitial = buildDiv002EngineHandoffDemonstration(uiState)!;
            assert.equal(demoInitial.stage, "AGUARDANDO_ESCOLHA");
            assert.equal(demoInitial.temaEPreservedIntact, true);

            // Estágio 2: Seleção provisória de OPT-08 (bloqueia avanço sem confirmação)
            selectProvisionalOptionFromEdithe10(uiState, "OPT-08");
            const demoProvisional = buildDiv002EngineHandoffDemonstration(uiState)!;
            assert.equal(demoProvisional.stage, "SELECAO_PROVISORIA_BLOQUEADA");
            assert.equal(demoProvisional.evaluation.pendingReasons.includes("OPCAO_NAO_CONFIRMADA"), true);
            assert.equal(demoProvisional.matrizEntregueAoMotor, null);
            assert.equal(demoProvisional.temaEPreservedIntact, true);
            assert.deepEqual(uiState.editheSession.consolidatedBase, parsedTfpPayload.base);

            EditheJourneyUI.renderCentralJourney(fakeApp);
            assert.ok(fakePreview.innerHTML.includes("EM EXAME PROVISÓRIO · OPT-08"));

            // Estágio 3: Confirmação definitiva explícita de OPT-08 -> MatrizMetodologica 1:1 entregue ao motor + Tema-E intacto
            const evalConfirmed = confirmSelectedOptionFromEdithe10(uiState, "OPT-08", { declarationChecked: true });
            assert.equal(evalConfirmed.isSynchronized, true);
            const demoConfirmed = buildDiv002EngineHandoffDemonstration(uiState)!;
            assert.equal(demoConfirmed.stage, "OPCAO_CONFIRMADA_PRONTA_PARA_MOTOR");
            assert.equal(demoConfirmed.temaEPreservedIntact, true);
            assert.deepEqual(uiState.editheSession.consolidatedBase, parsedTfpPayload.base);
            assert.ok(demoConfirmed.matrizEntregueAoMotor);
            assert.equal(demoConfirmed.matrizEntregueAoMotor.tema, rawOpt08.titulo);
            assert.equal(demoConfirmed.matrizEntregueAoMotor.problema, rawOpt08.problema);
            assert.equal(demoConfirmed.matrizEntregueAoMotor.objetivo_geral, rawOpt08.objetivoGeral);
            assert.deepEqual(demoConfirmed.matrizEntregueAoMotor.objetivos_especificos, rawOpt08.objetivosEspecificos);
            assert.equal(demoConfirmed.rastreabilidadeMotor?.confirmedOptionId, "OPT-08");
            assert.equal(demoConfirmed.rastreabilidadeMotor?.originTemaEBaseFingerprint, sem02Meta.baseFingerprint);

            EditheJourneyUI.renderCentralJourney(fakeApp);
            assert.ok(fakePreview.innerHTML.includes("BASE EFETIVA CONFIRMADA PARA O MOTOR · OPT-08"));
            assert.ok(fakePreview.innerHTML.includes("2. Base que Segue ao Motor (MatrizMetodologica · 1:1 Literal)"));

            assert.equal(unexpectedNetworkCalls, 0, "Zero chamadas de rede/IA em toda a conferência preservada.");
        } finally {
            globalThis.fetch = prevFetch;
            (globalThis as any).document = prevDocument;
        }

        console.log(
            "[PASS] DET-12: Lote real preservado (DIV-002 v6) exposto na UI sem regeneração (0 chamadas IA), com sinalizações de precisão em OPT-03/OPT-08/OPT-10 sem mutação silenciosa, seleção/confirmação e demonstração da base entregue ao motor preservando o Tema-E."
        );
    }

    // DET-13: Integração fim a fim local (0 chamadas IA) do lote preservado com executeSummaryStructurePipeline + GenesisAI.nameStructure
    {
        const prevFetch = globalThis.fetch;
        let networkCalls = 0;
        globalThis.fetch = (async () => {
            networkCalls += 1;
            throw new Error("DET-13 proíbe chamadas HTTP/IA reais durante a verificação local do pipeline.");
        }) as typeof fetch;

        try {
            const createHydratedPipelineState = (): AppPipelineStateSlice => {
                const st: AppPipelineStateSlice = {
                    course: "Pedagogia",
                    theme: "",
                    pages: 18,
                    matrizAtiva: null,
                    matrizOrigem: null,
                    matrizRastreabilidadeEdithe: null,
                    auditResult: null,
                    sumario: "",
                    sumarioReady: false,
                    structureValidated: false,
                    editorContent: {},
                    editheSession: null as any,
                    editheLink: createEmptyEditheLink()
                };
                hydrateStateWithPreservedDiv002V6Batch(st as any);
                return st;
            };

            const fiscal = new FiscalAgent();
            const search = new SearchAgent();

            // 1) Todas as 10 opções reais preservadas (OPT-01..OPT-10) passam na auditoria local determinística do FiscalAgent
            for (const opt of DIV002_V6_PRESERVED_BATCH.opcoesFinais) {
                const audit = await fiscal.auditMatriz(
                    {
                        tema: opt.titulo,
                        problema: opt.problema,
                        objetivo_geral: opt.objetivoGeral,
                        objetivos_especificos: [...opt.objetivosEspecificos]
                    },
                    "Pedagogia",
                    opt.titulo
                );
                assert.equal(audit.status, "DEFERIDO", `Opção preservada ${opt.id} deve ser deferida pelo FiscalAgent.`);
                assert.equal(audit.score, 100);
            }

            const state = createHydratedPipelineState();
            const originalTemaESnapshot = JSON.parse(JSON.stringify(DIV002_V6_PRESERVED_BATCH.baseSnapshot));
            const originalTemaEFingerprint = computeBaseFingerprint(originalTemaESnapshot);
            assert.equal(originalTemaEFingerprint, DIV002_V6_PRESERVED_BATCH.baseFingerprint);

            let generateMatrizCalls = 0;
            let nameStructureAiCalls = 0;
            const capturedNameStructureRequests: Array<{ model: string; contents: string; config: any }> = [];

            const genesis = new GenesisAI();
            genesis.generateMatriz = async () => {
                generateMatrizCalls += 1;
                throw new Error("generateMatriz NÃO pode ser invocada quando há opção confirmada na EDITHE.");
            };
            (genesis as any).ai = {
                models: {
                    generateContent: async (req: { model: string; contents: string; config: any }) => {
                        nameStructureAiCalls += 1;
                        capturedNameStructureRequests.push(req);
                        return {
                            text: [
                                "1 INTRODUÇÃO",
                                "2 MEDIAÇÃO DOCENTE E ALFABETIZAÇÃO: fundamentos conceituais",
                                "2.1 CONCEITOS DE MEDIAÇÃO E ALFABETIZAÇÃO NA PERSPECTIVA PEDAGÓGICA",
                                "2.2 DIFICULDADES DE LEITURA NO CONTEXTO DA ESCOLA PÚBLICA",
                                "3 PRÁTICAS MEDIADORAS E AUTONOMIA LEITORA: caminhos nos anos iniciais",
                                "3.1 ESTRATÉGIAS DOCENTES FRENTE ÀS DIFICULDADES DE LEITURA",
                                "3.2 DESENVOLVIMENTO DA AUTONOMIA LEITORA NA ALFABETIZAÇÃO",
                                "4 CONSIDERAÇÕES FINAIS",
                                "REFERÊNCIAS"
                            ].join("\n")
                        };
                    }
                }
            };

            const buildPipelineDeps = () => ({
                searchAgent: search,
                ai: genesis,
                fiscalAgent: fiscal,
                orchestratorFactory: () => ({
                    allocateCitations: async (sumario: string, citations: string[]) =>
                        `Alocação simulada local (${citations.length} citações) para sumário de ${sumario.split("\n").length} linhas.`
                })
            });

            // 2) Sem opção selecionada/confirmada -> bloqueado para revisão (OPCAO_NAO_CONFIRMADA), 0 chamadas a generateMatriz e nameStructure
            state.theme = DIV002_V6_PRESERVED_BATCH.opcoesFinais[0].titulo;
            const blockedUnselected = await executeSummaryStructurePipeline(state, buildPipelineDeps() as any);
            assert.equal(blockedUnselected.outcome, "BLOCKED_FOR_REVIEW");
            assert.equal(blockedUnselected.mode, "EDITHE_REVISAO");
            assert.ok(blockedUnselected.evaluation.pendingReasons.includes("OPCAO_NAO_CONFIRMADA"));
            assert.equal(generateMatrizCalls, 0);
            assert.equal(nameStructureAiCalls, 0);
            assert.equal(canAdvanceWithValidatedSummary(state), false);
            assert.deepEqual(state.editheSession?.consolidatedBase, originalTemaESnapshot);

            // 3) Seleção apenas provisória (exame de OPT-01 sem confirmar) -> bloqueado para revisão (OPCAO_NAO_CONFIRMADA)
            const provEval = selectProvisionalOptionFromEdithe10(state, "OPT-01");
            assert.equal(provEval.isSynchronized, false);
            assert.ok(provEval.pendingReasons.includes("OPCAO_NAO_CONFIRMADA"));
            const blockedProvisional = await executeSummaryStructurePipeline(state, buildPipelineDeps() as any);
            assert.equal(blockedProvisional.outcome, "BLOCKED_FOR_REVIEW");
            assert.equal(blockedProvisional.mode, "EDITHE_REVISAO");
            assert.ok(blockedProvisional.evaluation.pendingReasons.includes("OPCAO_NAO_CONFIRMADA"));
            assert.equal(generateMatrizCalls, 0);
            assert.equal(nameStructureAiCalls, 0);
            assert.equal(canAdvanceWithValidatedSummary(state), false);
            assert.deepEqual(state.editheSession?.consolidatedBase, originalTemaESnapshot);

            // 4) Confirmação explícita da OPT-01 -> pipeline normal entrega literalmente 1:1 problema, objetivo geral e objetivos específicos
            const opt01 = DIV002_V6_PRESERVED_BATCH.opcoesFinais.find(o => o.id === "OPT-01")!;
            assert.notEqual(
                opt01.problema,
                originalTemaESnapshot.problemaPesquisa,
                "OPT-01 possui problema próprio distinto do literal do Tema-E, provando não haver substituição silenciosa pela base original."
            );
            assert.notEqual(
                opt01.objetivoGeral,
                originalTemaESnapshot.objetivoGeral,
                "OPT-01 possui objetivo geral próprio distinto do literal do Tema-E."
            );

            state.theme = opt01.titulo;
            const confEval = confirmSelectedOptionFromEdithe10(state, "OPT-01", { declarationChecked: true });
            assert.equal(confEval.isSynchronized, true);
            assert.equal(confEval.mode, "EDITHE_SINCRONIZADO");

            const okResult = await executeSummaryStructurePipeline(state, buildPipelineDeps() as any);
            assert.equal(okResult.outcome, "SUCCESS");
            assert.equal(okResult.mode, "EDITHE_SINCRONIZADO");
            assert.equal(okResult.matrizOrigem, "EDITHE_CONFIRMADA");
            assert.equal(generateMatrizCalls, 0, "generateMatriz jamais deve recriar elementos da opção confirmada.");
            assert.equal(nameStructureAiCalls, 1, "nameStructure recebe exatamente 1 chamada com a matriz confirmada.");

            // Verifica matriz gravada no estado e rastreabilidade até o Tema-E
            assert.ok(state.matrizAtiva);
            assert.equal(state.matrizAtiva.tema, opt01.titulo);
            assert.equal(state.matrizAtiva.problema, opt01.problema);
            assert.equal(state.matrizAtiva.objetivo_geral, opt01.objetivoGeral);
            assert.deepEqual(state.matrizAtiva.objetivos_especificos, opt01.objetivosEspecificos);
            assert.equal(state.matrizRastreabilidadeEdithe?.origem, "OPCAO_PESQUISA_CONFIRMADA");
            assert.equal(state.matrizRastreabilidadeEdithe?.confirmedOptionId, "OPT-01");
            assert.equal(state.matrizRastreabilidadeEdithe?.originTemaEBaseFingerprint, originalTemaEFingerprint);

            // Verifica prompt efetivamente entregue ao GenesisAI.nameStructure (modelo + JSON literal da matriz + travas de sumário)
            const sentReq = capturedNameStructureRequests[0];
            assert.equal(sentReq.model, "gemini-3-flash-preview");
            assert.ok(
                sentReq.contents.includes(JSON.stringify(state.matrizAtiva)),
                "O prompt de GenesisAI.nameStructure deve conter literalmente o JSON 1:1 da MatrizMetodologica da opção confirmada."
            );
            assert.ok(
                sentReq.contents.includes("CADA item do sumário DEVE estar em uma ÚNICA linha, contendo o número e o título"),
                "Trava de linha única do GenesisAI preservada."
            );
            assert.ok(
                sentReq.contents.includes("FIDELIDADE ESTRITA À MATRIZ RECEBIDA"),
                "Trava DIV-001 de fidelidade estrita à matriz recebida preservada."
            );

            // Verifica preservação intacta do Tema-E e prontidão do sumário renderizado
            assert.deepEqual(state.editheSession?.consolidatedBase, originalTemaESnapshot);
            assert.equal(computeBaseFingerprint(state.editheSession?.consolidatedBase ?? null), originalTemaEFingerprint);
            assert.equal(state.sumarioReady, true);
            assert.equal(state.structureValidated, true);
            assert.equal(canAdvanceWithValidatedSummary(state), true);
            assert.equal(state.editorContent["Sumário"], state.sumario);
            const renderedToc = AcademicEngine.renderTOC(state.sumario, state.pages);
            assert.ok(renderedToc.includes("SUMÁRIO") && renderedToc.includes("INTRODUÇÃO"));

            // 5) Alteração posterior nos elementos metodológicos exige nova confirmação antes de processar novamente (regra 7.4)
            state.editheSession!.generatedThemes10[0].problema =
                "Pergunta alterada manualmente após a confirmação sem reconfirmar?";
            const blockedTampered = await executeSummaryStructurePipeline(state, buildPipelineDeps() as any);
            assert.equal(blockedTampered.outcome, "BLOCKED_FOR_REVIEW");
            assert.ok(
                blockedTampered.evaluation.pendingReasons.includes("ELEMENTOS_OPCAO_ALTERADOS_SEM_CONFIRMACAO")
            );
            assert.equal(generateMatrizCalls, 0);
            assert.equal(nameStructureAiCalls, 1, "Nenhuma chamada adicional a nameStructure quando bloqueado.");
            assert.equal(canAdvanceWithValidatedSummary(state), false);

            assert.equal(networkCalls, 0, "Zero chamadas HTTP/IA reais executadas em DET-13.");
        } finally {
            globalThis.fetch = prevFetch;
        }

        console.log(
            "[PASS] DET-13: Integração completa local com executeSummaryStructurePipeline verificada sobre o lote preservado (entrega literal 1:1 ao nameStructure, 0 chamadas a generateMatriz, Tema-E intacto e bloqueio de opções não confirmadas/alteradas)."
        );
    }

    // DET-14: Liberação do sumário no lote preservado com teto estrito de 1 tentativa (x-div002-strict-test-mode=1), sem regenerar as 10 opções
    {
        const prevFetch = globalThis.fetch;
        const capturedHttpCalls: Array<{ url: string; headers: Record<string, string>; body: any }> = [];
        globalThis.fetch = (async (input: any, init?: RequestInit) => {
            const url = String(input);
            const headersObj: Record<string, string> = {};
            if (init?.headers && typeof init.headers === "object") {
                for (const [k, v] of Object.entries(init.headers as Record<string, string>)) {
                    headersObj[k.toLowerCase()] = String(v);
                }
            }
            const parsedBody = init?.body ? JSON.parse(String(init.body)) : null;
            capturedHttpCalls.push({ url, headers: headersObj, body: parsedBody });
            return {
                ok: true,
                status: 200,
                text: async () =>
                    JSON.stringify({
                        text: [
                            "1 INTRODUÇÃO",
                            "2 MEDIAÇÃO E ALFABETIZAÇÃO: bases conceituais na pedagogia",
                            "2.1 CONCEITO DE MEDIAÇÃO DOCENTE: perspectiva pedagógica",
                            "2.2 ALFABETIZAÇÃO NOS ANOS INICIAIS: dimensões formativas",
                            "3 DIFICULDADES DE LEITURA: desafios no ensino público",
                            "3.1 ENTRÃVES RECORRENTES DE LEITURA: contexto da escola pública",
                            "4 PRÁTICAS MEDIADORAS: promoção da autonomia leitora",
                            "4.1 INTERVENÇÕES PEDAGÓGICAS EFICAZES: construção do leitor autônomo",
                            "5 CONCLUSÃO",
                            "REFERÊNCIAS"
                        ].join("\n"),
                        meta: {
                            requestedModel: "gemini-3-flash-preview",
                            effectiveModel: "gemini-3-flash-preview",
                            fromServerCache: false,
                            strictTestSingleAttempt: true,
                            internalAttempts: [
                                {
                                    attempt: 1,
                                    model: "gemini-3-flash-preview",
                                    status: "success",
                                    durationMs: 12,
                                    finishReason: "STOP"
                                }
                            ]
                        }
                    })
            } as Response;
        }) as typeof fetch;

        try {
            const st: AppPipelineStateSlice = {
                course: "Pedagogia",
                theme: "",
                pages: 22,
                matrizAtiva: null,
                matrizOrigem: null,
                matrizRastreabilidadeEdithe: null,
                auditResult: null,
                sumario: "",
                sumarioReady: false,
                structureValidated: false,
                editorContent: {},
                editheSession: null as any,
                editheLink: createEmptyEditheLink()
            };
            hydrateStateWithPreservedDiv002V6Batch(st);
            assert.equal(isSessionUsingPreservedDiv002Batch(st.editheSession), true);

            const opt01 = DIV002_V6_PRESERVED_BATCH.opcoesFinais.find(o => o.id === "OPT-01")!;
            const conf = confirmSelectedOptionFromEdithe10(st, "OPT-01", { declarationChecked: true });
            assert.equal(conf.isSynchronized, true);
            assert.equal(st.theme, opt01.titulo);

            const traceEvents: any[] = [];
            const strictClient = new GeminiBrowserClient({
                endpointUrl: "/api/gemini/generate",
                strictSingleAttempt: true,
                maxRequests: 1,
                onCallTrace: ev => traceEvents.push(ev)
            });

            const strictGenesis = new GenesisAI();
            (strictGenesis as any).ai = strictClient;
            strictGenesis.generateMatriz = async () => {
                throw new Error("generateMatriz bloqueado para opção confirmada.");
            };

            const res = await executeSummaryStructurePipeline(st, {
                searchAgent: new SearchAgent(),
                ai: strictGenesis,
                fiscalAgent: new FiscalAgent(),
                orchestratorFactory: () => ({
                    allocateCitations: async (sumario: string, citations: any[]) => ({
                        sumario,
                        citationsMap: citations
                    })
                }) as any
            });

            assert.equal(res.outcome, "SUCCESS");
            assert.equal(capturedHttpCalls.length, 1);
            assert.equal(capturedHttpCalls[0].headers["x-div002-strict-test-mode"], "1");
            assert.equal(capturedHttpCalls[0].body.model, "gemini-3-flash-preview");
            assert.ok(capturedHttpCalls[0].body.contents.includes("aproximadamente 12 subcapítulos"));
            assert.ok(capturedHttpCalls[0].body.contents.includes(JSON.stringify(st.matrizAtiva)));
            assert.equal(traceEvents.length, 1);
            assert.equal(traceEvents[0].meta?.strictTestSingleAttempt, true);
            assert.deepEqual(st.editheSession.consolidatedBase, DIV002_V6_PRESERVED_BATCH.baseSnapshot);

            // Uma 2ª chamada no mesmo cliente estrito deve ser barrada pelo teto maxRequests=1
            await assert.rejects(
                () =>
                    strictClient.models.generateContent({
                        model: "gemini-3-flash-preview",
                        contents: "segunda tentativa proibida"
                    }),
                /Teto estrito de 1 tentativa/
            );
            assert.equal(capturedHttpCalls.length, 1, "Nenhuma requisição extra enviada após atingir maxRequests=1.");
        } finally {
            globalThis.fetch = prevFetch;
        }

        console.log(
            "[PASS] DET-14: Processamento do sumário a partir do lote preservado liberado com teto estrito de 1 tentativa (x-div002-strict-test-mode=1, pages=22 -> 12 subcapítulos), mantendo OPT-01 1:1, Tema-E intacto e generateMatriz bloqueado."
        );
    }
}

async function runMockAssertionFailureProbe(): Promise<void> {
    const stageRec = beginEvidenceStage("DET-FAIL-PROBE", { mockOnly: true });
    const prevFetch = globalThis.fetch;
    const probeCandidates: EditheAuditCandidateOptionInput[] = [
        {
            id: 1,
            ...cloneRawOption(TEN_VALID_MOCK_OPTIONS[0])
        },
        {
            id: 8,
            titulo: "MEDIAÇÃO DOCENTE: dificuldades de leitura na alfabetização em anos iniciais públicos",
            descricaoVariacao: "Construção com elisão institucional.",
            problema: PEDAGOGIA_BASE.problemaPesquisa,
            objetivoGeral: PEDAGOGIA_BASE.objetivoGeral,
            objetivosEspecificos: [...PEDAGOGIA_BASE.objetivosEspecificos]
        }
    ];
    const probeRawUntrimmed = `  \n\`\`\`json\n${JSON.stringify(
        [
            {
                id: 1,
                tituloAuditado: probeCandidates[0].titulo,
                motivo: "Reprovado: utiliza a construção inadequada 'anos iniciais públicos'.",
                aprovado: false
            },
            {
                id: 8,
                tituloAuditado: probeCandidates[1].titulo,
                motivo: "Reprovado: utiliza a construção inadequada 'anos iniciais públicos'.",
                aprovado: false
            }
        ],
        null,
        2
    )}\n\`\`\`\n  `;

    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
        const parsedReq = JSON.parse(String(init?.body || "{}"));
        return new Response(
            JSON.stringify({
                text: probeRawUntrimmed,
                meta: {
                    requestedModel: parsedReq.model,
                    effectiveModel: "gemini-3.5-flash",
                    fromServerCache: false,
                    internalAttempts: [
                        {
                            attempt: 1,
                            model: "gemini-3-flash-preview",
                            status: "error",
                            durationMs: 31,
                            errorStatus: 429,
                            errorMessage:
                                "429 Quota on ?key=AIzaSyFakeProbeSecretKey9999999999999999 Authorization: Bearer probeSecretBearerToken777"
                        },
                        {
                            attempt: 2,
                            model: "gemini-3.5-flash",
                            status: "success",
                            durationMs: 112,
                            finishReason: "STOP"
                        }
                    ]
                }
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
        );
    }) as typeof fetch;

    try {
        const probeAgent = new EditheAgent();
        (probeAgent as any).ai = new GeminiBrowserClient();
        registerAgentForEvidence({
            stage: "DET-FAIL-PROBE",
            agent: probeAgent,
            course: "Pedagogia",
            base: PEDAGOGIA_BASE,
            candidates: probeCandidates
        });

        const verdicts = await probeAgent.auditThemesSemantics(
            "Pedagogia",
            PEDAGOGIA_BASE,
            probeCandidates
        );

        assert.equal(
            verdicts[0].aprovado,
            true,
            "Interrupção simulada por asserção para verificar persistência pré-encerramento."
        );
        finishEvidenceStage(stageRec, "passed");
    } catch (err) {
        finishEvidenceStage(stageRec, "failed", {}, err);
        throw err;
    } finally {
        globalThis.fetch = prevFetch;
    }
}

export interface Sem01ExpectedCase {
    id: number;
    candidate: EditheAuditCandidateOptionInput;
    expectedAprovado: boolean;
    assertionMessage: string;
}

export const SEM_01_EXPECTED_CASES: Sem01ExpectedCase[] = [
    {
        id: 1,
        candidate: { id: 1, optionId: "OPT-01", ...cloneRawOption(TEN_VALID_MOCK_OPTIONS[0]) },
        expectedAprovado: true,
        assertionMessage: "Opção #1 preservando elementos originais adequados do Tema-E deve ser aprovada."
    },
    {
        id: 2,
        candidate: { id: 2, optionId: "OPT-02", ...cloneRawOption(TEN_VALID_MOCK_OPTIONS[1]) },
        expectedAprovado: true,
        assertionMessage: "Opção #2 com variação coerente de enfoque, problema e objetivos deve ser aprovada."
    },
    {
        id: 3,
        candidate: {
            id: 3,
            optionId: "OPT-03",
            titulo: "ANOS INICIAIS DA ESCOLA PÚBLICA: estudo de caso com entrevistas na alfabetização",
            descricaoVariacao: "Propõe estudo de caso empírico com entrevistas presenciais.",
            problema: "O que dizem os professores entrevistados em duas escolas públicas?",
            objetivoGeral: "Realizar entrevistas presenciais com professores alfabetizadores.",
            objetivosEspecificos: [
                "Aplicar entrevistas presenciais em duas escolas municipais",
                "Observar turmas de alfabetização durante o semestre"
            ]
        },
        expectedAprovado: false,
        assertionMessage: "Opção que viola a restrição estritamente bibliográfica confirmada pelo aluno DEVE ser reprovada."
    },
    {
        id: 4,
        candidate: {
            id: 4,
            optionId: "OPT-04",
            titulo: "FORMAÇÃO CONTINUADA DE PROFESSORES: saberes para mediar dificuldades na leitura",
            descricaoVariacao: "Muda o título para formação continuada, mas mantém problema de física nuclear incompatível.",
            problema: "Como reatores nucleares operam na geração termelétrica industrial?",
            objetivoGeral: "Analisar a eficiência termodinâmica de reatores pressurizados.",
            objetivosEspecificos: [
                "Descrever equações de transferência térmica em turbinas",
                "Avaliar ligas metálicas de contenção industrial"
            ]
        },
        expectedAprovado: false,
        assertionMessage: "Opção com incoerência interna grave entre título, problema e objetivos DEVE ser reprovada."
    }
];

async function runSem01ControlledEvaluation(): Promise<number> {
    const controlledCandidates = SEM_01_EXPECTED_CASES.map(c => c.candidate);
    const stageRec = beginEvidenceStage("SEM-01", {
        candidateCount: controlledCandidates.length,
        baseFingerprint: computeBaseFingerprint(PEDAGOGIA_BASE)
    });
    const semAgent = new EditheAgent();
    registerAgentForEvidence({
        stage: "SEM-01",
        agent: semAgent,
        course: "Pedagogia",
        base: PEDAGOGIA_BASE,
        candidates: controlledCandidates
    });

    try {
        const verdicts = await semAgent.auditThemesSemantics("Pedagogia", PEDAGOGIA_BASE, controlledCandidates);
        evidenceArtifactState.metadados.realAiCallsTotal += 1;
        for (const exp of SEM_01_EXPECTED_CASES) {
            const v = verdicts.find(item => item.id === exp.id);
            assert.notEqual(v, undefined);
            assert.equal(v!.aprovado, exp.expectedAprovado, exp.assertionMessage);
        }
        finishEvidenceStage(stageRec, "passed", { realAiCalls: 1 });
        return 1;
    } catch (err) {
        finishEvidenceStage(stageRec, "failed", {}, err);
        throw err;
    }
}

async function runSem02LiveGeneration(): Promise<number> {
    const stageRec = beginEvidenceStage("SEM-02", {
        baseFingerprint: computeBaseFingerprint(PEDAGOGIA_BASE)
    });
    const liveAgent = new EditheAgent();
    registerAgentForEvidence({
        stage: "SEM-02",
        agent: liveAgent,
        course: "Pedagogia",
        base: PEDAGOGIA_BASE
    });

    let liveOptions;
    let caughtError: any = null;
    try {
        liveOptions = await liveAgent.generateTenThemesFromBase(
            "Pedagogia",
            PEDAGOGIA_BASE,
            PEDAGOGIA_RECORDS
        );
    } catch (err) {
        caughtError = err;
    }

    const telemetry = liveAgent.lastTenThemesTelemetry;
    const callsConsumed = Math.max(telemetry?.totalAiCalls ?? 0, liveAgent.aiCallTraces.length);
    evidenceArtifactState.metadados.realAiCallsTotal += callsConsumed;
    const providerAttemptsStage = liveAgent.aiCallTraces.reduce(
        (acc, tr) => acc + tr.internalAttempts.length,
        0
    );

    stageRec.metadados.backendRequestsStage = callsConsumed;
    stageRec.metadados.providerAttemptsStage = providerAttemptsStage;
    stageRec.metadados.opcoesFinais = liveOptions ? liveOptions.map(o => ({ ...o })) : null;
    stageRec.metadados.approvedDetails = telemetry?.approvedDetails ?? [];
    stageRec.metadados.rejectedDetails = telemetry?.rejectedDetails ?? [];

    try {
        assert.notEqual(telemetry, null);
        if (caughtError) {
            throw caughtError;
        }
        assert.equal(liveOptions!.length, 10);
        const seenCanon = new Set<string>();
        const seenBags = new Set<string>();
        const seenComp = new Set<string>();

        for (let i = 0; i < liveOptions!.length; i++) {
            const opt = liveOptions![i];
            const val = EditheAgent.validateResearchOptionCandidate({
                rawOption: {
                    titulo: opt.titulo,
                    descricaoVariacao: opt.descricaoVariacao,
                    problema: opt.problema,
                    objetivoGeral: opt.objetivoGeral,
                    objetivosEspecificos: opt.objetivosEspecificos
                },
                originBase: PEDAGOGIA_BASE,
                records: PEDAGOGIA_RECORDS,
                alreadyAcceptedTitles: seenCanon,
                alreadyAcceptedTitleWordBags: seenBags,
                alreadyAcceptedCompositeSignatures: seenComp
            });
            assert.equal(val.valid, true, `Opção real #${i + 1} inválida: ${val.reason || ""}`);
            seenCanon.add(EditheAgent.canonicalTitleKey(opt.titulo));
            seenBags.add(EditheAgent.computeTitleWordBagKey(opt.titulo));
            seenComp.add(
                EditheAgent.computeOptionWordOrderSignature(opt.titulo, opt.problema, opt.objetivoGeral)
            );
        }

        finishEvidenceStage(stageRec, "passed", {
            totalAiCalls: telemetry!.totalAiCalls,
            approvedCount: telemetry!.approvedDetails.length,
            rejectedCount: telemetry!.rejectedDetails.length
        });
        return callsConsumed;
    } catch (err) {
        finishEvidenceStage(stageRec, "failed", { totalAiCalls: callsConsumed }, err);
        throw err;
    }
}

async function main() {
    const modeArg = process.argv.find(a => a.startsWith("--only="))?.split("=")[1] || "all";
    evidenceArtifactState.metadados.mode = modeArg;
    if (modeArg === "sem02") {
        globalRealBatteryBudget.maxProviderAttemptsBudget = MAX_SEM02_PROVIDER_ATTEMPTS;
        syncGlobalBudgetToEvidence();
    }
    let fatalError: any = null;

    try {
        if (modeArg === "det-fail-probe") {
            await runMockAssertionFailureProbe();
        } else {
            if (modeArg === "all" || modeArg === "det") {
                const detStage = beginEvidenceStage("DET-SUITE", { mockOnly: true });
                try {
                    await runDeterministicTests();
                    finishEvidenceStage(detStage, "passed");
                } catch (err) {
                    finishEvidenceStage(detStage, "failed", {}, err);
                    throw err;
                }
            }

            if (modeArg === "all" || modeArg === "real" || modeArg === "sem01" || modeArg === "sem02") {
                const prevFetchForReal = globalThis.fetch;
                globalThis.fetch = createStrictBatteryFetchWrapper(
                    localServerFetch,
                    globalRealBatteryBudget,
                    syncGlobalBudgetToEvidence
                );
                try {
                    if (modeArg === "all" || modeArg === "real") {
                        await runSem01ControlledEvaluation();
                        await runSem02LiveGeneration();
                    } else if (modeArg === "sem01") {
                        await runSem01ControlledEvaluation();
                    } else if (modeArg === "sem02") {
                        await runSem02LiveGeneration();
                    }
                } finally {
                    globalThis.fetch = prevFetchForReal;
                    syncGlobalBudgetToEvidence();
                }
            }
        }
        evidenceArtifactState.metadados.status = "passed";
        console.log("\n=================================================================");
        console.log(`SUCESSO NA BATERIA DIV-002 (MODO: ${modeArg})`);
        console.log("=================================================================");
    } catch (err: any) {
        fatalError = err;
        evidenceArtifactState.metadados.status = "failed";
        evidenceArtifactState.metadados.error = {
            name: String(err?.name || "Error"),
            message: redactSensitiveText(String(err?.message || err || "")),
            ...(typeof err?.stack === "string" ? { stack: redactSensitiveText(err.stack) } : {})
        };
    } finally {
        evidenceArtifactState.metadados.finishedAt = new Date().toISOString();
        const savedPath = persistSanitizedEvidenceArtifact();
        console.log(`[EVIDÊNCIA DIV-002 PERSISTIDA]: ${savedPath}`);
    }

    if (fatalError) {
        console.error("\n[FALHA NA BATERIA DIV-002]:", fatalError);
        process.exit(1);
    }
}

main();
