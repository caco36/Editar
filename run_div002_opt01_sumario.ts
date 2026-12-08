import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { AcademicEngine } from "./src/logic/AcademicEngine.js";
import {
    AppPipelineStateSlice,
    canAdvanceWithValidatedSummary,
    computeBaseFingerprint,
    confirmSelectedOptionFromEdithe10,
    createEmptyEditheLink,
    executeSummaryStructurePipeline
} from "./src/logic/EditheMatrixBridge.js";
import {
    DIV002_PRESERVED_ARTIFACT_PATH,
    DIV002_V6_PRESERVED_BATCH,
    hydrateStateWithPreservedDiv002V6Batch,
    isSessionUsingPreservedDiv002Batch
} from "./src/config/Div002PreservedV6Fixture.js";
import { GenesisAI } from "./src/services/GenesisAI.js";
import {
    GeminiBrowserClient,
    GeminiCallTraceEvent,
    redactSensitiveText
} from "./src/services/GeminiClient.js";
import { FiscalAgent } from "./src/services/FiscalAgent.js";
import { SearchAgent } from "./src/services/SearchAgent.js";
import { Orchestrator } from "./src/services/Orchestrator.js";

const OUTPUT_ARTIFACT_PATH = path.resolve(
    process.cwd(),
    process.env.DIV002_OPT01_SUMARIO_EVIDENCE_PATH || "artifacts/div002_opt01_sumario_evidence.json"
);
const ENDPOINT_URL =
    process.env.DIV002_STRICT_ENDPOINT_URL || "http://127.0.0.1:3000/api/gemini/generate";

function sanitizeDeep<T>(value: T): T {
    if (typeof value === "string") {
        return redactSensitiveText(value) as unknown as T;
    }
    if (Array.isArray(value)) {
        return value.map(item => sanitizeDeep(item)) as unknown as T;
    }
    if (value && typeof value === "object") {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
            if (/api[_-]?key|authorization|secret|token|password/i.test(k)) {
                out[k] = "[REDACTED]";
            } else {
                out[k] = sanitizeDeep(v);
            }
        }
        return out as T;
    }
    return value;
}

async function main() {
    const startedAt = new Date().toISOString();
    const preservedBatchAbsPath = path.resolve(process.cwd(), DIV002_PRESERVED_ARTIFACT_PATH);
    const preservedBatchBytesBefore = fs.readFileSync(preservedBatchAbsPath);
    const preservedBatchSha256Before = crypto
        .createHash("sha256")
        .update(preservedBatchBytesBefore)
        .digest("hex");

    assert.equal(
        preservedBatchSha256Before,
        "1248fbaa399b12b83deada8290bda554fdb3daeda724640228f4c6d8f92f2a51",
        "Integridade inicial do lote preservado artifacts/div002_v6_sem02_evidence.json divergente."
    );

    const state: AppPipelineStateSlice & { docFont: string } = {
        course: "",
        theme: "",
        pages: 22,
        docFont: "Arial",
        sumario: "",
        sumarioReady: false,
        structureValidated: false,
        auditResult: null,
        editorContent: {},
        editheSession: null as any,
        editheLink: createEmptyEditheLink(),
        matrizAtiva: null,
        matrizOrigem: null,
        matrizRastreabilidadeEdithe: null
    };

    // 1. Hidrata o lote real preservado (0 chamadas à IA, regeneração bloqueada)
    hydrateStateWithPreservedDiv002V6Batch(state);
    assert.equal(isSessionUsingPreservedDiv002Batch(state.editheSession), true);

    const originalTemaESnapshot = JSON.parse(JSON.stringify(DIV002_V6_PRESERVED_BATCH.baseSnapshot));
    const originalTemaEFingerprint = computeBaseFingerprint(originalTemaESnapshot);
    assert.equal(originalTemaEFingerprint, DIV002_V6_PRESERVED_BATCH.baseFingerprint);

    // 2. Confirma explicitamente a OPT-01 do lote preservado
    const opt01 = DIV002_V6_PRESERVED_BATCH.opcoesFinais.find(o => o.id === "OPT-01");
    assert.ok(opt01, "OPT-01 não localizada no lote preservado.");

    const evalAfterConfirm = confirmSelectedOptionFromEdithe10(state, "OPT-01");
    assert.equal(evalAfterConfirm.isSynchronized, true);
    assert.equal(evalAfterConfirm.mode, "EDITHE_SINCRONIZADO");
    assert.equal(state.theme, opt01.titulo);
    assert.deepEqual(state.editheSession.consolidatedBase, originalTemaESnapshot);

    const numSubcapitulosCalculado = AcademicEngine.calculateSubchapters(state.pages);

    let generateMatrizExecutions = 0;
    let nameStructureInvocations = 0;
    let mockCitationsCollected: any[] = [];
    const callTraces: GeminiCallTraceEvent[] = [];

    // Hard network guard: no more than 1 POST to /api/gemini/generate in the entire process
    const originalFetch = globalThis.fetch;
    let totalHttpGenerateRequests = 0;
    globalThis.fetch = (async (input: any, init?: RequestInit) => {
        const urlStr = String(input);
        if (urlStr.includes("/api/gemini/generate")) {
            if (totalHttpGenerateRequests >= 1) {
                throw new Error(
                    "Guarda de rede bloqueou tentativa excedente: teto absoluto de 1 requisição ao provedor."
                );
            }
            totalHttpGenerateRequests += 1;
        }
        return originalFetch(input, init);
    }) as typeof fetch;

    const strictClient = new GeminiBrowserClient({
        endpointUrl: ENDPOINT_URL,
        strictSingleAttempt: true,
        maxRequests: 1,
        onCallTrace: ev => {
            callTraces.push(ev);
        }
    });

    const realGenesis = new GenesisAI();
    (realGenesis as any).ai = strictClient;

    const searchAgent = new SearchAgent();
    const wrappedSearchAgent = {
        mockCollectCitations: async (theme: string, course: string) => {
            const cits = await searchAgent.mockCollectCitations(theme, course);
            mockCitationsCollected = JSON.parse(JSON.stringify(cits));
            return cits;
        }
    };

    const strictAiAdapter = {
        generateMatriz: async () => {
            generateMatrizExecutions += 1;
            throw new Error(
                "VIOLAÇÃO CRÍTICA: generateMatriz foi chamado durante processamento de opção confirmada da EDITHE."
            );
        },
        nameStructure: async (matriz: any, numSubcapitulos: number) => {
            if (nameStructureInvocations >= 1) {
                throw new Error("VIOLAÇÃO CRÍTICA: tentativa de chamar nameStructure mais de 1 vez.");
            }
            nameStructureInvocations += 1;
            return realGenesis.nameStructure(matriz, numSubcapitulos);
        }
    };

    let executionOutcome: string = "NOT_RUN";
    let executionError: string | null = null;
    let parsedChapters: ReturnType<typeof AcademicEngine.parseChapters> = [];
    let repaginatedChapters: ReturnType<typeof AcademicEngine.repaginate> = [];
    let renderedTocHtml = "";

    try {
        const pipelineResult = await executeSummaryStructurePipeline(state, {
            searchAgent: wrappedSearchAgent as any,
            ai: strictAiAdapter as any,
            fiscalAgent: new FiscalAgent(),
            orchestratorFactory: () => new Orchestrator()
        });

        executionOutcome = pipelineResult.outcome;
        assert.equal(pipelineResult.outcome, "SUCCESS", `Pipeline retornou ${pipelineResult.outcome}`);
        assert.equal(pipelineResult.mode, "EDITHE_SINCRONIZADO");
        assert.equal(pipelineResult.matrizOrigem, "EDITHE_CONFIRMADA");
        assert.equal(generateMatrizExecutions, 0, "generateMatriz deve ter 0 execuções.");
        assert.equal(nameStructureInvocations, 1, "nameStructure deve ter exatamente 1 execução.");
        assert.equal(totalHttpGenerateRequests, 1, "Deve haver exatamente 1 requisição HTTP ao provedor.");

        // Conferência literal 1:1 da matriz enviada e preservação intacta do Tema-E
        assert.ok(state.matrizAtiva);
        assert.equal(state.matrizAtiva.tema, opt01.titulo);
        assert.equal(state.matrizAtiva.problema, opt01.problema);
        assert.equal(state.matrizAtiva.objetivo_geral, opt01.objetivoGeral);
        assert.deepEqual(state.matrizAtiva.objetivos_especificos, opt01.objetivosEspecificos);
        assert.deepEqual(state.editheSession.consolidatedBase, originalTemaESnapshot);
        assert.equal(
            computeBaseFingerprint(state.editheSession.consolidatedBase),
            originalTemaEFingerprint
        );
        assert.equal(canAdvanceWithValidatedSummary(state), true);

        // Renderização final do sumário exatamente como na Coluna Central A4 (AcademicEngine)
        parsedChapters = AcademicEngine.parseChapters(state.sumario);
        repaginatedChapters = AcademicEngine.repaginate(
            AcademicEngine.parseChapters(state.sumario),
            state.pages
        );
        renderedTocHtml = AcademicEngine.renderTOC(state.sumario, state.pages, state.docFont);
    } catch (err: any) {
        executionOutcome = "ERROR";
        executionError = redactSensitiveText(String(err?.message || err || "Erro desconhecido"));
        throw err;
    } finally {
        globalThis.fetch = originalFetch;
        const finishedAt = new Date().toISOString();
        const preservedBatchBytesAfter = fs.readFileSync(preservedBatchAbsPath);
        const preservedBatchSha256After = crypto
            .createHash("sha256")
            .update(preservedBatchBytesAfter)
            .digest("hex");

        const trace = callTraces[0] || null;
        const internalAttempts = trace?.meta?.internalAttempts || [];

        const evidencePayload = sanitizeDeep({
            schemaVersion: "div002-opt01-sumario-v1",
            divergenceId: "DIV-002",
            scopeDescription:
                "Execução real única e controlada de GenesisAI.nameStructure para a OPT-01 confirmada do lote preservado (div002-v6), mantendo bloqueada a regeneração das 10 opções, preservando o Tema-E original intacto e sem executar generateMatriz.",
            startedAt,
            finishedAt,
            executionOutcome,
            executionError,
            avisosMetodologicos: {
                citacoesStatus: "SIMULADAS_MOCK",
                metodoColetaCitacoes: "SearchAgent.mockCollectCitations",
                declaracaoExpressa:
                    "AVISO EXPRESSO: As citações coletadas pelo SearchAgent.mockCollectCitations e alocadas pelo Orchestrator.allocateCitations neste pipeline continuam SIMULADAS (MOCK determinístico local, 0 chamadas à IA). Este teste NÃO valida busca bibliográfica real nem pareamento real de referências acadêmicas."
            },
            governancaLimites: {
                modeloSolicitado: "gemini-3-flash-preview",
                modeloEfetivo: trace?.meta?.effectiveModel ?? null,
                tetoTentativasProvedor: 1,
                requisicoesHttpEnviadas: totalHttpGenerateRequests,
                tentativasInternasProvedor: internalAttempts.length,
                fallbackPermitido: false,
                repeticaoAutomaticaPermitida: false,
                strictTestSingleAttemptConfirmadoPeloServidor: Boolean(
                    trace?.meta?.strictTestSingleAttempt
                ),
                fromServerCache: Boolean(trace?.meta?.fromServerCache),
                generateMatrizExecucoes: generateMatrizExecutions,
                nameStructureExecucoes: nameStructureInvocations,
                regeneracao10OpcoesBloqueada: isSessionUsingPreservedDiv002Batch(state.editheSession)
            },
            preservacaoLoteETemaE: {
                lotePreservadoPath: DIV002_PRESERVED_ARTIFACT_PATH,
                lotePreservadoSha256Antes: preservedBatchSha256Before,
                lotePreservadoSha256Depois: preservedBatchSha256After,
                lotePreservadoIntacto:
                    preservedBatchSha256Before === preservedBatchSha256After &&
                    preservedBatchSha256After ===
                        "1248fbaa399b12b83deada8290bda554fdb3daeda724640228f4c6d8f92f2a51",
                temaEOriginalPreservadoEmConsolidatedBase: state.editheSession?.consolidatedBase,
                temaEFingerprintAntes: originalTemaEFingerprint,
                temaEFingerprintDepois: computeBaseFingerprint(
                    state.editheSession?.consolidatedBase ?? null
                ),
                temaEIntacto:
                    JSON.stringify(state.editheSession?.consolidatedBase) ===
                    JSON.stringify(originalTemaESnapshot)
            },
            entradaEfetivamenteEnviada: {
                curso: state.course,
                paginasTotais: state.pages,
                numSubcapitulosCalculado,
                fonteDocumento: state.docFont,
                opcaoConfirmada: {
                    id: opt01.id,
                    titulo: opt01.titulo,
                    descricaoVariacao: opt01.descricaoVariacao,
                    problema: opt01.problema,
                    objetivoGeral: opt01.objetivoGeral,
                    objetivosEspecificos: [...opt01.objetivosEspecificos],
                    originBaseFingerprint: opt01.originBaseFingerprint,
                    originThemesFingerprint: opt01.originThemesFingerprint
                },
                matrizEntregueAoNameStructure: state.matrizAtiva,
                correspondenciaLiteral1Para1: {
                    temaIgualTituloOpt01: state.matrizAtiva?.tema === opt01.titulo,
                    problemaIgualOpt01: state.matrizAtiva?.problema === opt01.problema,
                    objetivoGeralIgualOpt01:
                        state.matrizAtiva?.objetivo_geral === opt01.objetivoGeral,
                    objetivosEspecificosIguaisEOrdenadosOpt01:
                        JSON.stringify(state.matrizAtiva?.objetivos_especificos) ===
                        JSON.stringify(opt01.objetivosEspecificos)
                },
                rastreabilidadeEdithe: state.matrizRastreabilidadeEdithe,
                auditoriaFiscalMatriz: state.auditResult,
                citacoesSimuladasColetadasNoPipeline: {
                    natureza: "SIMULADAS_MOCK_LOCAL",
                    enviadasAoPromptDeNameStructure: false,
                    itensMock: mockCitationsCollected
                },
                requisicaoAoProvedor: trace
                    ? {
                          endpointUrl: trace.endpointUrl,
                          headersEnviadosSemCredenciais: trace.requestHeaders,
                          model: trace.params.model,
                          config: trace.params.config,
                          promptCompleto: trace.params.contents
                      }
                    : null
            },
            respostaRecebida: trace
                ? {
                      httpStatus: trace.httpStatus ?? null,
                      ok: trace.ok,
                      rawText: trace.result?.rawText ?? null,
                      trimmedText: trace.result?.text ?? null,
                      errorMessage: trace.errorMessage ?? null,
                      meta: trace.meta ?? null
                  }
                : null,
            sumarioFinalRenderizado: {
                sumarioBrutoArmazenadoEmState: state.sumario,
                totalCapitulosESubcapitulosParseados: parsedChapters.length,
                itensRepaginados: repaginatedChapters,
                linhasFormatadasComPaginacao: repaginatedChapters.map(ch => ({
                    numero: ch.number,
                    nivel: ch.level,
                    titulo: ch.title,
                    paginaInicialCalculada: ch.page
                })),
                htmlRenderizadoA4: renderedTocHtml
            }
        });

        fs.mkdirSync(path.dirname(OUTPUT_ARTIFACT_PATH), { recursive: true });
        fs.writeFileSync(OUTPUT_ARTIFACT_PATH, JSON.stringify(evidencePayload, null, 2) + "\n", "utf-8");
        console.log(`[ARTIFACT] Evidência sanitizada gravada em: ${OUTPUT_ARTIFACT_PATH}`);
    }

    console.log("=== EXECUÇÃO REAL ÚNICA CONCLUÍDA COM SUCESSO ===");
    console.log(`Modelo: gemini-3-flash-preview | Requisições HTTP: ${totalHttpGenerateRequests}/1 | generateMatriz: ${generateMatrizExecutions}`);
    console.log("--- SUMÁRIO GERADO (BRUTO) ---");
    console.log(state.sumario);
    console.log("--- SUMÁRIO REPAGINADO (PÁGINAS: " + state.pages + ") ---");
    for (const ch of repaginatedChapters) {
        const prefix = ch.number ? `${ch.number} ` : "";
        console.log(`${prefix}${ch.title} .... p. ${ch.page}`);
    }
}

main().catch(err => {
    console.error("[FAIL] Falha na execução única do sumário da OPT-01 (sem repetição automática):", err?.message || err);
    process.exit(1);
});
