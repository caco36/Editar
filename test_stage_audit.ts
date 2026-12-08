import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { AcademicEngine } from "./src/logic/AcademicEngine.js";
import { executeSummaryStructurePipeline } from "./src/logic/EditheMatrixBridge.js";
import { DIV002_V6_PRESERVED_BATCH, clonePreservedConsolidatedBase, clonePreservedOptions, clonePreservedRecords } from "./src/config/Div002PreservedV6Fixture.js";
import { EditheAgent } from "./src/services/EditheAgent.js";
import { FiscalAgent } from "./src/services/FiscalAgent.js";
import { GenesisAI } from "./src/services/GenesisAI.js";
import { Orchestrator } from "./src/services/Orchestrator.js";
import { SearchAgent } from "./src/services/SearchAgent.js";
import { stageAuditService, type WorkspaceAuditSnapshot } from "./src/services/StageAuditService.js";
import { errorManagementService } from "./src/services/ErrorManagementService.js";

function saveArtifact(dir: string, run: any) {
    const outPath = path.join(dir, `${run.runId}.json`);
    fs.writeFileSync(outPath, JSON.stringify(run, null, 2), "utf-8");
}

function logRun(label: string, r: any) {
    console.log(`\n[${label} | ${r.stageId}] Status=${r.status} | OK=${r.summaryStats.passedCount}/${r.summaryStats.totalChecks} | Desvios=${r.summaryStats.deviationCount}`);
    for (const c of r.checks) {
        const flag = c.passed ? "OK" : c.severity.toUpperCase();
        console.log(`  - [${flag}] ${c.code}: ${c.actual}`);
    }
}

async function main() {
    const stageAuditDir = path.join(process.cwd(), "artifacts", "stage_audits");
    fs.mkdirSync(stageAuditDir, { recursive: true });
    for (const f of fs.readdirSync(stageAuditDir)) {
        if (f.endsWith(".json")) {
            fs.unlinkSync(path.join(stageAuditDir, f));
        }
    }

    console.log("=== 1. BATERIA DETERMINÍSTICA ETAPAS 1->4 NO BENCHMARK HISTÓRICO OPT-01 (0 API) ===");
    const runs = await stageAuditService.runAllDeterministic("benchmark_opt01", null);
    assert.equal(runs.length, 4, "Deve retornar exatamente 4 execuções (Etapas 1 a 4)");
    runs.forEach((r) => {
        saveArtifact(stageAuditDir, r);
        logRun("BENCHMARK_OPT01", r);
    });

    const [r1, r2, r3, r4] = runs;
    assert.equal(r1.status, "APROVADO", "Etapa 1 no benchmark OPT-01 deve aprovar todas as travas de identidade");
    assert.equal(r2.status, "APROVADO", "Etapa 2 no benchmark OPT-01 deve aprovar regras formais das 10 opções");

    // Etapa 3: Matriz 1:1 e FiscalAgent.auditMatriz agora passam; apenas citações MOCK históricas permanecem sinalizadas
    const r3Passed = new Set(r3.checks.filter((c) => c.passed).map((c) => c.code));
    const r3Failed = new Set(r3.checks.filter((c) => !c.passed).map((c) => c.code));
    assert.ok(r3Passed.has("E3-MATRIZ-1PARA1"), "E3-MATRIZ-1PARA1 deve aprovar");
    assert.ok(r3Passed.has("E3-FISCAL-MATRIZ-COBERTURA"), "E3-FISCAL-MATRIZ-COBERTURA corrigido deve aprovar");
    assert.ok(r3Failed.has("E3-CITACOES-ORIGEM"), "Benchmark histórico sem RAG live ainda detecta mock KOTLER/PORTER");
    assert.ok(r3Failed.has("E3-TSAC-REFERENCIAS"), "Mock sem NBR 6023 ainda detecta 0 referências");

    // Etapa 4 no benchmark histórico: fórmulas MPL, Quadro 17 renderTOC, paginação e contrato Fiscal passam!
    const r4Passed = new Set(r4.checks.filter((c) => c.passed).map((c) => c.code));
    const r4Failed = new Set(r4.checks.filter((c) => !c.passed).map((c) => c.code));
    assert.ok(r4Passed.has("E4-PARIDADE-CAPITULOS"), "Paridade 1:1 deve aprovar");
    assert.ok(r4Passed.has("E4-MPL-FORMULAS"), "E4-MPL-FORMULAS corrigido deve aprovar");
    assert.ok(r4Passed.has("E4-SUBCAPITULOS-E-GEMEOS"), "Distribuição e anti-gêmeos devem aprovar");
    assert.ok(r4Passed.has("E4-FIOCRUZ-Q17-CAIXA"), "E4-FIOCRUZ-Q17-CAIXA corrigido no renderTOC deve aprovar");
    assert.ok(r4Passed.has("E4-PIVOT-NUMERACAO"), "Regra do Pivot e numeração devem aprovar");
    assert.ok(r4Passed.has("E4-PAGINACAO-VIRTUAL"), "Paginação virtual deve aprovar");
    assert.ok(r4Passed.has("E4-FISCAL-SUMARIO-CONTRATO"), "E4-FISCAL-SUMARIO-CONTRATO corrigido deve aprovar");
    // Desvios esperados apenas na string histórica bruta de BENCHMARK_OPT01_SUMARIO_BRUTO
    assert.ok(r4Failed.has("E4-PARSE-LINHA"), "Snapshot bruto histórico ainda continha <center> e **");
    assert.ok(r4Failed.has("E4-FIDELIDADE-EXTRAPOLACAO"), "Snapshot histórico OPT-01 continha subseções extrapoladas");

    console.log("\n=== 2. TESTE DE FLUXO PÓS-CORREÇÃO (16 PÁGS + SANITIZER + PIPELINE 1->4, 0 API) ===");
    const genesis = new GenesisAI();
    let capturedPrompt = "";
    (genesis as any).ai = {
        models: {
            generateContent: async (req: any) => {
                capturedPrompt = String(req?.contents || "");
                // Simula IA devolvendo alguns artefatos sujos (** e Nível 3 maiúsculo) para validar o sanitizer de GenesisAI
                return {
                    text: [
                        "<center>SUMÁRIO</center>",
                        "1 **INTRODUÇÃO**",
                        "2 **MEDIAÇÃO DOCENTE: fundamentos e leitura na escola pública**",
                        "2.1 **ALFABETIZAÇÃO E LETRAMENTO: bases conceituais da mediação**",
                        "**2.1.1 O PAPEL DO MEDIADOR NA LEITURA: interações em sala de aula**",
                        "3 **DIFICULDADES DE LEITURA: barreiras nos anos iniciais**",
                        "3.1 DIAGNÓSTICO DE DIFICULDADES DE LEITURA: obstáculos na escola pública",
                        "3.2 DESAFIOS DA ALFABETIZAÇÃO INICIAL: barreiras pedagógicas na leitura",
                        "3.2.1 DESAFIOS DA LEITURA NA BNCC: impactos nos anos iniciais",
                        "4 **PRÁTICAS MEDIADORAS: desenvolvimento da autonomia leitora**",
                        "4.1 ESTRATÉGIAS PEDAGÓGICAS DE MEDIAÇÃO: intervenções na leitura escolar",
                        "4.1.1 PRÁTICAS DE LEITURA MEDIADA: diálogo e protagonismo leitor",
                        "4.1.2 ESTRATÉGIAS DE AUTONOMIA LEITORA: compreensão textual escolar",
                        "4.2 AUTONOMIA DO LEITOR NA ESCOLA PÚBLICA: consolidação da aprendizagem",
                        "5 **CONCLUSÃO**",
                        "**REFERÊNCIAS**"
                    ].join("\n")
                };
            }
        }
    };

    const opt01 = clonePreservedOptions()[0];
    const base = clonePreservedConsolidatedBase();
    const session = EditheAgent.createInitialState(DIV002_V6_PRESERVED_BATCH.effectiveCourse);
    session.active = true;
    session.startedForCourse = DIV002_V6_PRESERVED_BATCH.effectiveCourse;
    session.initialCourseVerified = true;
    session.currentStep = "CONFIRMED";
    session.baseConfirmedByStudent = true;
    session.consolidatedBase = base;
    session.records = clonePreservedRecords();
    session.generatedThemes10 = clonePreservedOptions();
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
        confirmedAt: new Date().toISOString()
    };
    session.definitiveAcceptance = {
        accepted: true,
        declarationChecked: true,
        acceptedAt: new Date().toISOString(),
        optionId: opt01.id
    };

    const cleanProjectState: any = {
        course: DIV002_V6_PRESERVED_BATCH.effectiveCourse,
        theme: opt01.titulo,
        pages: 16,
        docFont: "Times New Roman",
        sumario: "",
        sumarioReady: false,
        structureValidated: false,
        auditResult: null,
        matrizAtiva: null,
        matrizOrigem: null,
        matrizRastreabilidadeEdithe: null,
        editorContent: {},
        editheSession: session,
        editheLink: {
            version: 1,
            journeyActive: true,
            confirmedCourse: DIV002_V6_PRESERVED_BATCH.effectiveCourse,
            confirmedCourseInput: DIV002_V6_PRESERVED_BATCH.effectiveCourse,
            confirmedTheme: opt01.titulo,
            confirmedBaseFingerprint: "pending",
            confirmedAt: new Date().toISOString(),
            originTemaETitle: base.temaDelimitado,
            originTemaEBaseFingerprint: DIV002_V6_PRESERVED_BATCH.baseFingerprint,
            provisionalOptionId: opt01.id,
            confirmedOptionId: opt01.id,
            confirmedOptionBase: {
                descricaoVariacao: opt01.descricaoVariacao,
                problemaPesquisa: opt01.problema,
                objetivoGeral: opt01.objetivoGeral,
                objetivosEspecificos: [...opt01.objetivosEspecificos],
                preservaElementosOriginais: opt01.preservaElementosOriginais
            },
            definitiveAccepted: true,
            definitiveDeclarationChecked: true,
            definitiveAcceptedAt: new Date().toISOString()
        }
    };
    // Alinha fingerprint exato
    const { computeBaseFingerprint } = await import("./src/logic/EditheMatrixBridge.js");
    cleanProjectState.editheLink.confirmedBaseFingerprint = computeBaseFingerprint({
        problemaPesquisa: opt01.problema,
        objetivoGeral: opt01.objetivoGeral,
        objetivosEspecificos: [...opt01.objetivosEspecificos]
    });

    const pipeRes = await executeSummaryStructurePipeline(cleanProjectState, {
        searchAgent: new SearchAgent(),
        ai: {
            generateMatriz: async () => {
                throw new Error("generateMatriz não pode rodar em EDITHE_SINCRONIZADO");
            },
            nameStructure: (m, sub, tp) => genesis.nameStructure(m, sub, tp)
        },
        fiscalAgent: new FiscalAgent(),
        orchestratorFactory: () => new Orchestrator()
    });
    assert.equal(pipeRes.outcome, "SUCCESS", "Pipeline deve concluir com sucesso");
    assert.ok(capturedPrompt.includes("TCC de 16 páginas"), "GenesisAI deve receber totalPages=16 (não 22 fixo)");
    assert.ok(
        capturedPrompt.includes('CADA item do sumário DEVE estar em uma ÚNICA linha') &&
            capturedPrompt.includes('Ex: "2 TÍTULO: subtítulo"'),
        "Trava obrigatória AGENTS_md da mesma linha preservada no prompt"
    );
    assert.ok(!cleanProjectState.sumario.includes("**") && !cleanProjectState.sumario.includes("<center>"), "Saída bruta armazenada limpa");
    assert.ok(
        cleanProjectState.sumario.includes("2.1.1 O papel do mediador na leitura: interações em sala de aula"),
        "Nível 3 sanitizado em Sentence case conforme Quadro 17"
    );
    assert.ok(
        cleanProjectState.sumario.includes("3.2.1 Desafios da leitura na BNCC: impactos nos anos iniciais"),
        "Sigla BNCC preservada em caixa alta dentro do Nível 3 em Sentence case"
    );

    const cleanStage4 = stageAuditService.runStage4Deterministic("projeto_atual", cleanProjectState as WorkspaceAuditSnapshot);
    saveArtifact(stageAuditDir, cleanStage4);
    logRun("PROJETO_16PAGS_CORRIGIDO", cleanStage4);
    assert.equal(cleanStage4.status, "APROVADO", `Etapa 4 no projeto pós-correção deve aprovar 100% (atual: ${cleanStage4.actualSummary})`);

    // Verifica envio de desvios do benchmark histórico para ErrorManagementService em memória
    const createdErr = stageAuditService.sendDeviationsToErrorManagement(r4.runId);
    assert.ok(createdErr && createdErr.id.startsWith("OCOR-"), "Deve registrar desvios como OCOR-* para triagem humana");
    const allErrs = errorManagementService.getAllRecords();
    assert.ok(allErrs.some((e) => e.id === "DIV-001") && allErrs.some((e) => e.id === "DIV-002"));

    // 3. Se servidor local /api/rag estiver online (via EDITOR_ALFA_RAG_BASE_URL), executa Stage 3 Real RAG (0 LLM)
    if (process.env.EDITOR_ALFA_RAG_BASE_URL) {
        console.log(`\n=== 3. ETAPA 3 RAG REAL CONTRA SERVIDOR (${process.env.EDITOR_ALFA_RAG_BASE_URL}, 0 LLM) ===`);
        const r3Real = await stageAuditService.runStage3RealRag("benchmark_opt01", null);
        saveArtifact(stageAuditDir, r3Real);
        logRun("STAGE3_RAG_REAL", r3Real);
        assert.equal(r3Real.status, "APROVADO", `Stage 3 RAG Real deve aprovar sem LLM (atual: ${r3Real.actualSummary})`);
    }

    console.log("\nSTAGE_AUDIT_ALL_FLOW_OK");
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
