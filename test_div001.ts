import assert from "node:assert/strict";
import { EditheAgent } from "./src/services/EditheAgent.js";
import { FiscalAgent } from "./src/services/FiscalAgent.js";
import { GenesisAI, MODEL as GENESIS_MODEL } from "./src/services/GenesisAI.js";
import {
    AppPipelineStateSlice,
    buildMatrizFromConfirmedBase,
    canAdvanceWithValidatedSummary,
    captureBaseConfirmationSnapshot,
    computeBaseFingerprint,
    confirmEditedTitleSameResearch,
    createEmptyEditheLink,
    evaluateEditheLink,
    executeSummaryStructurePipeline,
    hasVerifiableLegacyBaseCorrespondence,
    MatrizMetodologica,
    prepareEditheSessionForReview,
    reconcileRestoredEditheState,
    recordSelectedThemeFromEdithe10,
    restoreConfirmedCourseInline
} from "./src/logic/EditheMatrixBridge.js";

const VALID_THEME_1 =
    "ALFABETIZAÇÃO NOS ANOS INICIAIS: práticas de leitura em escolas públicas";
const VALID_THEME_EDITED =
    "ALFABETIZAÇÃO NA REDE PÚBLICA: mediação docente da leitura no ciclo inicial";
const DIRECT_THEME =
    "DIREITO DIGITAL NO BRASIL: proteção de dados pessoais em contratos públicos";

function createConfirmedEditheState(customObjectives?: string[]): AppPipelineStateSlice {
    const course = "Pedagogia";
    const objetivos = customObjectives ?? [
        "Mapear os referenciais teóricos sobre mediação docente na alfabetização inicial",
        "Identificar estratégias pedagógicas de estímulo à leitura em turmas do 1º e 2º ano",
        "Analisar limites materiais relatados na literatura recente sobre escolas públicas",
        "Sistematizar diretrizes bibliográficas aplicáveis ao planejamento de leitura escolar"
    ];
    const problema =
        "De que modo as estratégias de mediação docente contribuem para superar dificuldades de leitura na alfabetização em escolas públicas?";
    const objetivoGeral =
        "Compreender como estratégias de mediação docente apoiam o desenvolvimento da leitura na alfabetização em escolas públicas.";

    const session = EditheAgent.createInitialState(course);
    session.currentStep = "CONFIRMED";
    session.uiMode = "themes_10";
    session.initialCourseVerified = true;
    session.baseConfirmedByStudent = true;
    session.pendingVerification = null;
    session.consolidatedBase = {
        contextoAcademico: course,
        nivelETipo: "TCC de Graduação (Revisão Bibliográfica)",
        temaDelimitado: "Mediação docente da leitura na alfabetização em escolas públicas",
        problemaPesquisa: problema,
        objetivoGeral: objetivoGeral,
        objetivosEspecificos: [...objetivos],
        condicoesRestricoes: "Pesquisa estritamente bibliográfica, sem ida a campo.",
        pendenciasVerificacao: "Disponibilidade de acervo atualizado na biblioteca institucional."
    };
    session.records = [
        {
            item: "Fonte tipográfica escolhida",
            textoOriginal: "Arial",
            propostaEdithe: "Fonte selecionada no módulo de identidade",
            confirmadoAluno: "Arial",
            proposta: "Arial",
            situacao: "Confirmado pelo aluno"
        },
        {
            item: "Contexto acadêmico",
            textoOriginal: "pedagogia",
            propostaEdithe: "Pedagogia",
            confirmadoAluno: course,
            proposta: course,
            situacao: "Confirmado pelo aluno"
        },
        {
            item: "Problema de pesquisa",
            textoOriginal: "como ajudar alunos a ler",
            propostaEdithe: problema,
            confirmadoAluno: problema,
            proposta: problema,
            situacao: "Confirmado pelo aluno"
        },
        {
            item: "Objetivo geral",
            textoOriginal: "entender a mediação",
            propostaEdithe: objetivoGeral,
            confirmadoAluno: objetivoGeral,
            proposta: objetivoGeral,
            situacao: "Confirmado pelo aluno"
        },
        {
            item: "Objetivos específicos",
            textoOriginal: "estudar teoria e estratégias",
            propostaEdithe: objetivos.join("; "),
            confirmadoAluno: objetivos.join("; "),
            proposta: objetivos.join("; "),
            situacao: "Confirmado pelo aluno"
        }
    ];
    session.generatedThemes10 = [
        {
            titulo: VALID_THEME_1,
            enfoqueVariacao: "Fiel à proposta central confirmada",
            problema
        }
    ];
    session.selectedThemeFrom10 = VALID_THEME_1;

    let link = captureBaseConfirmationSnapshot({
        session,
        currentCourse: course,
        previousLink: createEmptyEditheLink()
    });
    link = recordSelectedThemeFromEdithe10(link, VALID_THEME_1);

    return {
        course,
        theme: VALID_THEME_1,
        pages: 24,
        sumario: "",
        sumarioReady: false,
        auditResult: null,
        structureValidated: false,
        editorContent: {},
        editheSession: session,
        editheLink: link,
        matrizAtiva: null,
        matrizOrigem: null
    };
}

function createSpiedDependencies(options?: {
    onBeforeSearchReturn?: () => void;
    onDuringAuditMatriz?: () => void;
}) {
    const realFiscal = new FiscalAgent();
    const counters = {
        searchCitations: 0,
        generateMatriz: 0,
        auditMatriz: 0,
        nameStructure: 0,
        allocateCitations: 0
    };
    const captured = {
        nameStructureMatriz: null as MatrizMetodologica | null,
        nameStructureSubchapters: 0 as number,
        auditMatrizArg: null as MatrizMetodologica | null
    };

    const deps = {
        searchAgent: {
            async mockCollectCitations(_theme: string, _course: string) {
                counters.searchCitations += 1;
                options?.onBeforeSearchReturn?.();
                return [{ author: "SOARES, 2020", quote: "Alfabetização e letramento." }];
            }
        },
        ai: {
            async generateMatriz(_course: string, _theme: string, _citations: any[]) {
                counters.generateMatriz += 1;
                return {
                    problema: "PROBLEMA GERADO PELO CAMINHO DIRETO?",
                    objetivo_geral: "OBJETIVO GERAL DO CAMINHO DIRETO",
                    objetivos_especificos: [
                        "Objetivo direto 1",
                        "Objetivo direto 2",
                        "Objetivo direto 3"
                    ]
                };
            },
            async nameStructure(matriz: MatrizMetodologica, numSubcapitulos: number) {
                counters.nameStructure += 1;
                captured.nameStructureMatriz = {
                    ...matriz,
                    objetivos_especificos: [...matriz.objetivos_especificos]
                };
                captured.nameStructureSubchapters = numSubcapitulos;
                return [
                    "1 INTRODUÇÃO",
                    "2 REFERENCIAL TEÓRICO: mediação na alfabetização",
                    "2.1 PRÁTICAS DE LEITURA: fundamentos",
                    "3 ESTRATÉGIAS DOCENTES: ciclo inicial",
                    "3.1 MEDIAÇÃO ESCOLAR: desafios atuais",
                    "3.1.1 Limites materiais",
                    "4 DIRETRIZES PEDAGÓGICAS: planejamento escolar",
                    "4.1 SÍNTESE APLICADA: recomendações",
                    "5 CONCLUSÃO",
                    "REFERÊNCIAS"
                ].join("\n");
            }
        },
        fiscalAgent: {
            async auditMatriz(matriz: MatrizMetodologica, course: string, theme: string) {
                counters.auditMatriz += 1;
                captured.auditMatrizArg = matriz;
                const auditRes = await realFiscal.auditMatriz(matriz, course, theme);
                options?.onDuringAuditMatriz?.();
                return auditRes;
            }
        },
        orchestratorFactory: () => ({
            async allocateCitations(sumario: string, _citations: any[]) {
                counters.allocateCitations += 1;
                return { sumario };
            }
        })
    };

    return { counters, captured, deps };
}

interface TestReportItem {
    id: string;
    name: string;
    passed: boolean;
    details: string;
}

const results: TestReportItem[] = [];

async function runCase(id: string, name: string, fn: () => Promise<string>) {
    try {
        const details = await fn();
        results.push({ id, name, passed: true, details });
        console.log(`✅ [PASS] ${id} — ${name}: ${details}`);
    } catch (err: any) {
        results.push({ id, name, passed: false, details: err?.stack || String(err) });
        console.error(`❌ [FAIL] ${id} — ${name}:`, err);
    }
}

async function main() {
    // 1. Cenário 1 (Ramo 1): Base EDITHE confirmada, completa e sincronizada
    await runCase(
        "CENARIO-1",
        "Ramo 1 — Reutilização literal 1:1 da base confirmada na EDITHE sem chamar generateMatriz",
        async () => {
            const state = createConfirmedEditheState();
            const originalBaseSnapshot = JSON.parse(
                JSON.stringify(state.editheSession.consolidatedBase)
            );
            const { counters, captured, deps } = createSpiedDependencies();

            const res = await executeSummaryStructurePipeline(state, deps);

            assert.equal(res.outcome, "SUCCESS");
            assert.equal(res.mode, "EDITHE_SINCRONIZADO");
            assert.equal(counters.generateMatriz, 0, "generateMatriz NÃO pode ser chamado no Ramo 1");
            assert.equal(counters.auditMatriz, 1);
            assert.equal(counters.nameStructure, 1);
            assert.equal(state.matrizOrigem, "EDITHE_CONFIRMADA");
            assert.ok(captured.nameStructureMatriz, "nameStructure deve receber a matriz");

            // Igualdade literal estrita (===) de texto e ordem contra editheSession.consolidatedBase
            assert.equal(captured.nameStructureMatriz!.tema, state.theme);
            assert.equal(
                captured.nameStructureMatriz!.problema,
                state.editheSession.consolidatedBase.problemaPesquisa
            );
            assert.equal(
                captured.nameStructureMatriz!.objetivo_geral,
                state.editheSession.consolidatedBase.objetivoGeral
            );
            assert.equal(
                captured.nameStructureMatriz!.objetivos_especificos.length,
                state.editheSession.consolidatedBase.objetivosEspecificos.length
            );
            for (let i = 0; i < originalBaseSnapshot.objetivosEspecificos.length; i++) {
                assert.equal(
                    captured.nameStructureMatriz!.objetivos_especificos[i],
                    originalBaseSnapshot.objetivosEspecificos[i],
                    `Objetivo específico no índice ${i} deve ser idêntico em texto e posição`
                );
            }
            assert.notEqual(
                state.matrizAtiva!.objetivos_especificos,
                state.editheSession.consolidatedBase.objetivosEspecificos,
                "Cópia defensiva de array para impedir mutação acidental por referência"
            );

            return `calls(generateMatriz)=${counters.generateMatriz}, calls(nameStructure)=${counters.nameStructure}, matrizOrigem=${state.matrizOrigem}, 4/4 objetivos idênticos em texto e ordem`;
        }
    );

    // 1B. Inspeção direta de GenesisAI.nameStructure (instância real com cliente interceptado)
    await runCase(
        "CENARIO-1B",
        "GenesisAI.nameStructure — Preserva modelo gemini-3-flash-preview, trava de linha única e serialização literal da matriz confirmada",
        async () => {
            assert.equal(GENESIS_MODEL, "gemini-3-flash-preview");
            const state = createConfirmedEditheState();
            const matriz = buildMatrizFromConfirmedBase(
                state.theme,
                state.editheSession.consolidatedBase
            );

            const realAi = new GenesisAI();
            let capturedModel = "";
            let capturedPrompt = "";
            (realAi as any).ai = {
                models: {
                    generateContent: async (params: any) => {
                        capturedModel = params.model;
                        capturedPrompt = String(params.contents || "");
                        return { text: "1 INTRODUÇÃO\n2 TÍTULO: subtítulo\n3 CONCLUSÃO\nREFERÊNCIAS" };
                    }
                }
            };

            await realAi.nameStructure(matriz, 13);

            assert.equal(capturedModel, "gemini-3-flash-preview");
            assert.ok(
                capturedPrompt.includes(JSON.stringify(matriz)),
                "Prompt de nameStructure deve conter o JSON literal da matriz confirmada (incluindo tema, problema, objetivo_geral e objetivos_especificos em ordem)"
            );
            assert.ok(
                capturedPrompt.includes(
                    "CADA item do sumário DEVE estar em uma ÚNICA linha, contendo o número e o título"
                ),
                "Trava obrigatória de número + título na mesma linha (Regra 2.B) deve permanecer intacta"
            );
            assert.ok(
                capturedPrompt.includes("FIDELIDADE ESTRITA À MATRIZ RECEBIDA (MANDATÓRIO)"),
                "Instrução de fidelidade estrita à matriz recebida deve constar no prompt"
            );

            return `Modelo=${capturedModel}, JSON literal da matriz presente no prompt, trava de linha única intacta`;
        }
    );

    // 2. Cenário 2 (Ramo 2): Entrada direta sem jornada na EDITHE
    await runCase(
        "CENARIO-2",
        "Ramo 2 — Entrada direta sem vínculo com a EDITHE mantém chamada a generateMatriz",
        async () => {
            const state: AppPipelineStateSlice = {
                course: "Direito",
                theme: DIRECT_THEME,
                pages: 22,
                sumario: "",
                sumarioReady: false,
                auditResult: null,
                structureValidated: false,
                editorContent: {},
                editheSession: EditheAgent.createInitialState(""),
                editheLink: createEmptyEditheLink(),
                matrizAtiva: null,
                matrizOrigem: null
            };
            const { counters, deps } = createSpiedDependencies();

            const res = await executeSummaryStructurePipeline(state, deps);

            assert.equal(res.outcome, "SUCCESS");
            assert.equal(res.mode, "CAMINHO_DIRETO");
            assert.equal(counters.generateMatriz, 1, "Caminho direto deve chamar generateMatriz 1 vez");
            assert.equal(counters.nameStructure, 1);
            assert.equal(state.matrizOrigem, "CAMINHO_DIRETO");

            return `calls(generateMatriz)=${counters.generateMatriz}, matrizOrigem=${state.matrizOrigem}`;
        }
    );

    // 3. Cenário 3a (Ramo 3): Jornada EDITHE iniciada, mas base não confirmada ou incompleta
    await runCase(
        "CENARIO-3A",
        "Ramo 3 — Base da EDITHE incompleta ou sem confirmação final bloqueia sem fallback para generateMatriz",
        async () => {
            // Subcaso 3a.1: Jornada em andamento (Passo G), ainda não confirmada
            const stateUnconfirmed = createConfirmedEditheState();
            stateUnconfirmed.editheSession.currentStep = "G";
            stateUnconfirmed.editheSession.baseConfirmedByStudent = false;
            stateUnconfirmed.editheLink!.confirmedBaseFingerprint = null;
            const recordsCountBefore = stateUnconfirmed.editheSession.records.length;

            const spy1 = createSpiedDependencies();
            const res1 = await executeSummaryStructurePipeline(stateUnconfirmed, spy1.deps);
            assert.equal(res1.outcome, "BLOCKED_FOR_REVIEW");
            assert.equal(spy1.counters.generateMatriz, 0);
            assert.equal(spy1.counters.nameStructure, 0);
            assert.ok(res1.evaluation.pendingReasons.includes("BASE_NAO_CONFIRMADA"));
            assert.equal(stateUnconfirmed.editheSession.records.length, recordsCountBefore);

            // Subcaso 3a.2: Flag marcada, mas objetivo específico vazio (base incompleta)
            const stateIncomplete = createConfirmedEditheState();
            stateIncomplete.editheSession.consolidatedBase.objetivosEspecificos = ["Objetivo 1", "   "];
            const spy2 = createSpiedDependencies();
            const res2 = await executeSummaryStructurePipeline(stateIncomplete, spy2.deps);
            assert.equal(res2.outcome, "BLOCKED_FOR_REVIEW");
            assert.equal(spy2.counters.generateMatriz, 0);
            assert.equal(spy2.counters.nameStructure, 0);
            assert.ok(res2.evaluation.pendingReasons.includes("BASE_INCOMPLETA"));

            return `Subcasos 3a.1 e 3a.2 retidos em EDITHE_REVISAO com calls(generateMatriz)=0 e histórico preservado`;
        }
    );

    // 4. Cenário 3b (Ramo 3): Edição posterior do título e reabertura de revisão
    await runCase(
        "CENARIO-3B",
        "Ramo 3 — Edição posterior do título exige confirmação explícita (mesma pesquisa vs. revisar escopo)",
        async () => {
            const state = createConfirmedEditheState();
            state.theme = VALID_THEME_EDITED; // Editado manualmente no Módulo 2

            const spyBlocked = createSpiedDependencies();
            const resBlocked = await executeSummaryStructurePipeline(state, spyBlocked.deps);
            assert.equal(resBlocked.outcome, "BLOCKED_FOR_REVIEW");
            assert.equal(spyBlocked.counters.generateMatriz, 0);
            assert.ok(
                resBlocked.evaluation.pendingReasons.includes("TITULO_EDITADO_PENDENTE_CONFIRMACAO")
            );
            assert.equal(resBlocked.evaluation.canConfirmEditedTitleInline, true);

            // Caminho B1: Aluno confirma que o título editado mantém a mesma pesquisa
            const evalAfterConfirm = confirmEditedTitleSameResearch(state);
            assert.equal(evalAfterConfirm.isSynchronized, true);
            assert.equal(evalAfterConfirm.mode, "EDITHE_SINCRONIZADO");

            const spyProceed = createSpiedDependencies();
            const resProceed = await executeSummaryStructurePipeline(state, spyProceed.deps);
            assert.equal(resProceed.outcome, "SUCCESS");
            assert.equal(spyProceed.counters.generateMatriz, 0);
            assert.equal(spyProceed.captured.nameStructureMatriz!.tema, VALID_THEME_EDITED);
            assert.equal(
                spyProceed.captured.nameStructureMatriz!.problema,
                state.editheSession.consolidatedBase.problemaPesquisa
            );

            // Caminho B2: Aluno declara que mudou o escopo e abre revisão na EDITHE preservando tudo
            const stateScopeChange = createConfirmedEditheState();
            stateScopeChange.theme = VALID_THEME_EDITED;
            const origBase = JSON.stringify(stateScopeChange.editheSession.consolidatedBase);
            const origRecordsLen = stateScopeChange.editheSession.records.length;
            const evalScope = evaluateEditheLink(stateScopeChange);
            const reopened = prepareEditheSessionForReview(
                stateScopeChange.editheSession,
                stateScopeChange.editheLink,
                evalScope.pendingDescriptions
            );
            assert.equal(reopened.session.currentStep, "I");
            assert.equal(reopened.session.uiMode, "review_table");
            assert.equal(reopened.session.baseConfirmedByStudent, false);
            assert.equal(JSON.stringify(reopened.session.consolidatedBase), origBase);
            assert.equal(reopened.session.records.length, origRecordsLen);

            return `Edição retida (calls=0), confirmação 'mesma pesquisa' avança com calls(generateMatriz)=0, e opção 'revisar escopo' abre Passo I preservando 100% da base/registros`;
        }
    );

    // 5. Cenário 3c (Ramo 3): Incompatibilidade no FiscalAgent sem truncar nem inventar objetivos
    await runCase(
        "CENARIO-3C",
        "Ramo 3 — Base da EDITHE reprovada no FiscalAgent (ex.: 2 ou 6 objetivos) não trunca nem regenera matriz",
        async () => {
            const twoObjs = [
                "Analisar os fundamentos conceituais da alfabetização",
                "Identificar práticas de mediação docente em leitura"
            ];
            const state2 = createConfirmedEditheState(twoObjs);
            const spy2 = createSpiedDependencies();
            const res2 = await executeSummaryStructurePipeline(state2, spy2.deps);

            assert.equal(res2.outcome, "AUDIT_REJECTED");
            assert.equal(spy2.counters.generateMatriz, 0);
            assert.equal(spy2.counters.nameStructure, 0);
            assert.deepEqual(state2.editheSession.consolidatedBase.objetivosEspecificos, twoObjs);
            assert.ok(res2.evaluation.pendingReasons.includes("AUDITORIA_MATRIZ_INCOMPATIVEL"));

            const sixObjs = ["Obj 1", "Obj 2", "Obj 3", "Obj 4", "Obj 5", "Obj 6"];
            const state6 = createConfirmedEditheState(sixObjs);
            const spy6 = createSpiedDependencies();
            const res6 = await executeSummaryStructurePipeline(state6, spy6.deps);

            assert.equal(res6.outcome, "AUDIT_REJECTED");
            assert.equal(spy6.counters.generateMatriz, 0);
            assert.equal(spy6.counters.nameStructure, 0);
            assert.deepEqual(state6.editheSession.consolidatedBase.objetivosEspecificos, sixObjs);

            // Nova tentativa sem revisar na EDITHE permanece bloqueada antes de chamar qualquer agente
            const spyRetry = createSpiedDependencies();
            const resRetry = await executeSummaryStructurePipeline(state6, spyRetry.deps);
            assert.equal(resRetry.outcome, "BLOCKED_FOR_REVIEW");
            assert.equal(spyRetry.counters.auditMatriz, 0);
            assert.equal(spyRetry.counters.generateMatriz, 0);

            return `Casos com 2 e 6 objetivos retidos sem truncar/inventar objetivos e com calls(generateMatriz)=0, calls(nameStructure)=0`;
        }
    );

    // 6. CONDIÇÃO 1 DA AUTORIZAÇÃO: Resolver uma pendência NÃO pode apagar outras
    await runCase(
        "CONDICAO-1",
        "Condição 1 — Vínculo composto: resolver uma pendência (ex.: título) não apaga outras (curso e base alterada)",
        async () => {
            const state = createConfirmedEditheState();
            const originalGeral = state.editheSession.consolidatedBase.objetivoGeral;

            // Introduz 3 pendências simultâneas:
            state.theme = VALID_THEME_EDITED; // 1. Título editado
            state.course = "Psicologia"; // 2. Curso alterado
            state.editheSession.consolidatedBase.objetivoGeral =
                "Objetivo geral alterado sem nova confirmação"; // 3. Base alterada

            const evalInitial = evaluateEditheLink(state);
            assert.equal(evalInitial.isSynchronized, false);
            assert.ok(evalInitial.pendingReasons.includes("TITULO_EDITADO_PENDENTE_CONFIRMACAO"));
            assert.ok(evalInitial.pendingReasons.includes("CURSO_DIVERGENTE"));
            assert.ok(evalInitial.pendingReasons.includes("BASE_ALTERADA_SEM_CONFIRMACAO"));

            // Passo A: Resolve APENAS a pendência do título
            const evalAfterTitle = confirmEditedTitleSameResearch(state);
            assert.equal(evalAfterTitle.isSynchronized, false, "Vínculo NÃO pode sincronizar ainda");
            assert.ok(!evalAfterTitle.pendingReasons.includes("TITULO_EDITADO_PENDENTE_CONFIRMACAO"));
            assert.ok(
                evalAfterTitle.pendingReasons.includes("CURSO_DIVERGENTE"),
                "Pendência de curso NÃO pode ser apagada ao confirmar o título"
            );
            assert.ok(
                evalAfterTitle.pendingReasons.includes("BASE_ALTERADA_SEM_CONFIRMACAO"),
                "Pendência de base alterada NÃO pode ser apagada ao confirmar o título"
            );

            const spyAfterTitle = createSpiedDependencies();
            const resAfterTitle = await executeSummaryStructurePipeline(state, spyAfterTitle.deps);
            assert.equal(resAfterTitle.outcome, "BLOCKED_FOR_REVIEW");
            assert.equal(spyAfterTitle.counters.generateMatriz, 0);
            assert.equal(spyAfterTitle.counters.nameStructure, 0);

            // Passo B: Resolve APENAS a pendência do curso
            const evalAfterCourse = restoreConfirmedCourseInline(state);
            assert.equal(evalAfterCourse.isSynchronized, false, "Ainda resta pendência de base alterada");
            assert.ok(!evalAfterCourse.pendingReasons.includes("CURSO_DIVERGENTE"));
            assert.ok(
                evalAfterCourse.pendingReasons.includes("BASE_ALTERADA_SEM_CONFIRMACAO"),
                "Pendência de base alterada deve continuar ativa"
            );

            const spyAfterCourse = createSpiedDependencies();
            const resAfterCourse = await executeSummaryStructurePipeline(state, spyAfterCourse.deps);
            assert.equal(resAfterCourse.outcome, "BLOCKED_FOR_REVIEW");
            assert.equal(spyAfterCourse.counters.generateMatriz, 0);

            // Passo C: Somente quando a última pendência (base) também é resolvida o vínculo sincroniza
            state.editheSession.consolidatedBase.objetivoGeral = originalGeral;
            const evalFinal = evaluateEditheLink(state);
            assert.equal(evalFinal.isSynchronized, true);
            assert.equal(evalFinal.pendingReasons.length, 0);

            return `3 pendências simultâneas testadas passo a passo: resolver título manteve [CURSO_DIVERGENTE, BASE_ALTERADA_SEM_CONFIRMACAO]; resolver curso manteve [BASE_ALTERADA_SEM_CONFIRMACAO]; sincronizou apenas com 100% satisfeito`;
        }
    );

    // 7. CONDIÇÃO 2 DA AUTORIZAÇÃO: Comparação com confirmedBaseFingerprint antes do processamento
    await runCase(
        "CONDICAO-2",
        "Condição 2 — Comparação da base atual com confirmedBaseFingerprint impede uso de alterações não confirmadas",
        async () => {
            // Subcaso 2.1: Alteração textual no problema de pesquisa sem reconfirmação
            const stateTextMut = createConfirmedEditheState();
            const fpConfirmed = stateTextMut.editheLink!.confirmedBaseFingerprint;
            stateTextMut.editheSession.consolidatedBase.problemaPesquisa += " (recorte não confirmado)";
            const fpMutated = computeBaseFingerprint(stateTextMut.editheSession.consolidatedBase);
            assert.notEqual(fpMutated, fpConfirmed);

            const spy1 = createSpiedDependencies();
            const res1 = await executeSummaryStructurePipeline(stateTextMut, spy1.deps);
            assert.equal(res1.outcome, "BLOCKED_FOR_REVIEW");
            assert.ok(res1.evaluation.pendingReasons.includes("BASE_ALTERADA_SEM_CONFIRMACAO"));
            assert.equal(spy1.counters.generateMatriz, 0);
            assert.equal(spy1.counters.nameStructure, 0);

            // Subcaso 2.2: Inversão da ordem de dois objetivos específicos sem reconfirmação
            const stateOrderMut = createConfirmedEditheState();
            const objs = stateOrderMut.editheSession.consolidatedBase.objetivosEspecificos;
            [objs[0], objs[1]] = [objs[1], objs[0]];
            const spy2 = createSpiedDependencies();
            const res2 = await executeSummaryStructurePipeline(stateOrderMut, spy2.deps);
            assert.equal(res2.outcome, "BLOCKED_FOR_REVIEW");
            assert.ok(res2.evaluation.pendingReasons.includes("BASE_ALTERADA_SEM_CONFIRMACAO"));
            assert.equal(spy2.counters.generateMatriz, 0);
            assert.equal(spy2.counters.nameStructure, 0);

            // Subcaso 2.3: Mutação assíncrona ocorrendo imediatamente antes da montagem da matriz
            const stateAsyncMut = createConfirmedEditheState();
            const spy3 = createSpiedDependencies({
                onBeforeSearchReturn: () => {
                    stateAsyncMut.editheSession.consolidatedBase.objetivosEspecificos[2] =
                        "Objetivo alterado assincronamente sem confirmação";
                }
            });
            const res3 = await executeSummaryStructurePipeline(stateAsyncMut, spy3.deps);
            assert.equal(res3.outcome, "BLOCKED_FOR_REVIEW");
            assert.ok(res3.evaluation.pendingReasons.includes("BASE_ALTERADA_SEM_CONFIRMACAO"));
            assert.equal(spy3.counters.generateMatriz, 0);
            assert.equal(spy3.counters.nameStructure, 0);

            return `Mutações de texto, inversão de ordem dos objetivos e mutação assíncrona pré-matriz bloqueadas por divergência de fingerprint (calls=0)`;
        }
    );

    // 8. CENÁRIO 3D + CONDIÇÃO 3 DA AUTORIZAÇÃO: Restauração de rascunhos/biblioteca e dados antigos
    await runCase(
        "CONDICAO-3-E-3D",
        "Condição 3 & Cenário 3d — Restauração não presume confirmação histórica sem correspondência verificável",
        async () => {
            // Subcaso A: Dados antigos (sem editheLink) com baseConfirmedByStudent=true, MAS sem correspondência verificável nos registros
            const legacyUnverifiedState = createConfirmedEditheState();
            delete legacyUnverifiedState.editheLink;
            // Simula dado antigo onde consolidatedBase foi preenchida, porém o registro de problema ainda constava apenas como proposto ou divergente
            legacyUnverifiedState.editheSession.records = [
                {
                    item: "Contexto acadêmico",
                    textoOriginal: "Pedagogia",
                    propostaEdithe: "Pedagogia",
                    confirmadoAluno: "Pedagogia",
                    proposta: "Pedagogia",
                    situacao: "Confirmado pelo aluno"
                },
                {
                    item: "Problema de pesquisa",
                    textoOriginal: "ideia antiga",
                    propostaEdithe: "Proposta sem confirmação verificável",
                    confirmadoAluno: "",
                    proposta: "Proposta sem confirmação verificável",
                    situacao: "Proposto pela EDITHE"
                }
            ];

            legacyUnverifiedState.editheLink = reconcileRestoredEditheState(legacyUnverifiedState);
            const evalLegacyUnverified = evaluateEditheLink(legacyUnverifiedState);
            assert.equal(evalLegacyUnverified.isSynchronized, false);
            assert.equal(evalLegacyUnverified.mode, "EDITHE_REVISAO");
            assert.ok(
                evalLegacyUnverified.pendingReasons.includes("BASE_LEGADO_SEM_CORRESPONDENCIA")
            );

            const spyLegacy1 = createSpiedDependencies();
            const resLegacy1 = await executeSummaryStructurePipeline(
                legacyUnverifiedState,
                spyLegacy1.deps
            );
            assert.equal(resLegacy1.outcome, "BLOCKED_FOR_REVIEW");
            assert.equal(spyLegacy1.counters.generateMatriz, 0);
            assert.equal(spyLegacy1.counters.nameStructure, 0);

            // Subcaso B: Dados antigos (sem editheLink) onde o tema salvo não corresponde a generatedThemes10
            const legacyThemeMismatch = createConfirmedEditheState();
            delete legacyThemeMismatch.editheLink;
            legacyThemeMismatch.theme = VALID_THEME_EDITED;
            legacyThemeMismatch.editheLink = reconcileRestoredEditheState(legacyThemeMismatch);
            const evalLegacyTheme = evaluateEditheLink(legacyThemeMismatch);
            assert.equal(evalLegacyTheme.isSynchronized, false);
            assert.equal(evalLegacyTheme.mode, "EDITHE_REVISAO");
            assert.ok(
                evalLegacyTheme.pendingReasons.includes("TITULO_EDITADO_PENDENTE_CONFIRMACAO")
            );

            // Subcaso C: Dados antigos (sem editheLink) COM correspondência 100% verificável em records, curso e generatedThemes10
            const legacyVerified = createConfirmedEditheState();
            delete legacyVerified.editheLink;
            legacyVerified.editheLink = reconcileRestoredEditheState(legacyVerified);
            const evalLegacyVerified = evaluateEditheLink(legacyVerified);
            assert.equal(evalLegacyVerified.isSynchronized, true);
            assert.equal(evalLegacyVerified.mode, "EDITHE_SINCRONIZADO");

            // Subcaso D: Sessão moderna salva com editheLink íntegro restaurada com sucesso
            const modernSaved = JSON.parse(JSON.stringify(createConfirmedEditheState()));
            modernSaved.editheLink = reconcileRestoredEditheState(modernSaved);
            const spyModern = createSpiedDependencies();
            const resModern = await executeSummaryStructurePipeline(modernSaved, spyModern.deps);
            assert.equal(resModern.outcome, "SUCCESS");
            assert.equal(spyModern.counters.generateMatriz, 0);

            return `Dados antigos sem correspondência verificável encaminhados à revisão (calls=0); correspondência verificável e formato atual preservados`;
        }
    );

    // 9. DIV-001.A (Caso 1): Restauração legada com inversão da ordem dos objetivos específicos
    await runCase(
        "DIV-001.A-1",
        "DIV-001.A (Ordem) — Restauração legada rejeita inversão da ordem dos objetivos e registros sem correspondência ordenada",
        async () => {
            const legacyInverted = createConfirmedEditheState();
            delete legacyInverted.editheLink;
            const objs = legacyInverted.editheSession.consolidatedBase.objetivosEspecificos;
            [objs[0], objs[1]] = [objs[1], objs[0]];

            assert.equal(
                hasVerifiableLegacyBaseCorrespondence(legacyInverted.editheSession),
                false,
                "Inversão da ordem dos objetivos específicos NÃO pode ser aceita na restauração legada"
            );

            legacyInverted.editheLink = reconcileRestoredEditheState(legacyInverted);
            assert.equal(legacyInverted.editheLink.legacyUnverifiedBase, true);
            assert.equal(legacyInverted.editheLink.confirmedBaseFingerprint, null);

            const evalInverted = evaluateEditheLink(legacyInverted);
            assert.equal(evalInverted.isSynchronized, false);
            assert.equal(evalInverted.mode, "EDITHE_REVISAO");
            assert.ok(evalInverted.pendingReasons.includes("BASE_LEGADO_SEM_CORRESPONDENCIA"));

            const spy = createSpiedDependencies();
            const res = await executeSummaryStructurePipeline(legacyInverted, spy.deps);
            assert.equal(res.outcome, "BLOCKED_FOR_REVIEW");
            assert.equal(spy.counters.generateMatriz, 0);
            assert.equal(spy.counters.nameStructure, 0);

            // Também verifica texto corrido sem separador estruturado (impossível comprovar correspondência integral e ordenada)
            const legacyAmbiguous = createConfirmedEditheState();
            delete legacyAmbiguous.editheLink;
            const specRec = legacyAmbiguous.editheSession.records.find(r =>
                r.item.toLowerCase().includes("específicos")
            )!;
            specRec.confirmadoAluno = legacyAmbiguous.editheSession.consolidatedBase.objetivosEspecificos.join(" e ");
            assert.equal(hasVerifiableLegacyBaseCorrespondence(legacyAmbiguous.editheSession), false);

            return `Inversão de ordem e registro sem delimitação ordenada recusados (hasVerifiableLegacyBaseCorrespondence=false, mode=EDITHE_REVISAO, calls=0)`;
        }
    );

    // 10. DIV-001.A (Caso 2): Restauração legada com objetivo reduzido a uma substring do registro confirmado
    await runCase(
        "DIV-001.A-2",
        "DIV-001.A (Substring) — Restauração legada rejeita objetivo reduzido a substring do registro confirmado",
        async () => {
            const legacySubstring = createConfirmedEditheState();
            delete legacySubstring.editheLink;
            // Reduz o 1º objetivo em consolidatedBase a uma substring do texto confirmado em session.records
            legacySubstring.editheSession.consolidatedBase.objetivosEspecificos[0] =
                "Mapear os referenciais teóricos";

            assert.equal(
                hasVerifiableLegacyBaseCorrespondence(legacySubstring.editheSession),
                false,
                "Objetivo reduzido a substring do registro confirmado NÃO pode ser aceito"
            );

            legacySubstring.editheLink = reconcileRestoredEditheState(legacySubstring);
            assert.equal(legacySubstring.editheLink.legacyUnverifiedBase, true);
            assert.equal(legacySubstring.editheLink.confirmedBaseFingerprint, null);

            const evalSubstring = evaluateEditheLink(legacySubstring);
            assert.equal(evalSubstring.isSynchronized, false);
            assert.equal(evalSubstring.mode, "EDITHE_REVISAO");
            assert.ok(evalSubstring.pendingReasons.includes("BASE_LEGADO_SEM_CORRESPONDENCIA"));

            const spy = createSpiedDependencies();
            const res = await executeSummaryStructurePipeline(legacySubstring, spy.deps);
            assert.equal(res.outcome, "BLOCKED_FOR_REVIEW");
            assert.equal(spy.counters.generateMatriz, 0);
            assert.equal(spy.counters.nameStructure, 0);

            return `Objetivo truncado/substring recusado (hasVerifiableLegacyBaseCorrespondence=false, mode=EDITHE_REVISAO, calls=0)`;
        }
    );

    // 11. DIV-001.B (Caso 3): Alteração do objetivo geral durante auditMatriz + guarda de avanço do botão com flags antigas
    await runCase(
        "DIV-001.B",
        "DIV-001.B — Alteração do objetivo geral durante auditMatriz bloqueia liberação da versão anterior e impede avanço do botão com flags antigas",
        async () => {
            // Subparte B.1: Mudança do objetivo geral durante auditMatriz (vínculo passa a EDITHE_REVISAO)
            const stateDuringAudit = createConfirmedEditheState();
            const spyDuringAudit = createSpiedDependencies({
                onDuringAuditMatriz: () => {
                    stateDuringAudit.editheSession.consolidatedBase.objetivoGeral =
                        "Objetivo geral modificado concorrentemente durante auditMatriz";
                }
            });

            const resDuringAudit = await executeSummaryStructurePipeline(
                stateDuringAudit,
                spyDuringAudit.deps
            );

            assert.equal(resDuringAudit.outcome, "BLOCKED_FOR_REVIEW");
            assert.equal(resDuringAudit.mode, "EDITHE_REVISAO");
            assert.ok(
                resDuringAudit.evaluation.pendingReasons.includes("BASE_ALTERADA_SEM_CONFIRMACAO")
            );
            assert.equal(stateDuringAudit.sumarioReady, false);
            assert.equal(stateDuringAudit.structureValidated, false);
            assert.equal(stateDuringAudit.sumario, "");
            assert.equal(spyDuringAudit.counters.generateMatriz, 0);
            assert.equal(spyDuringAudit.counters.auditMatriz, 1);
            assert.equal(spyDuringAudit.counters.nameStructure, 0);
            assert.equal(spyDuringAudit.counters.allocateCitations, 0);
            assert.equal(canAdvanceWithValidatedSummary(stateDuringAudit), false);

            // Subparte B.2: Mudança + nova confirmação V2 durante auditMatriz da V1 (impede liberar V1 como se fosse V2)
            const stateSuperseded = createConfirmedEditheState();
            const spySuperseded = createSpiedDependencies({
                onDuringAuditMatriz: () => {
                    stateSuperseded.editheSession.consolidatedBase.objetivoGeral =
                        "Nova versão V2 já reconfirmada durante execução anterior";
                    stateSuperseded.editheLink = captureBaseConfirmationSnapshot({
                        session: stateSuperseded.editheSession,
                        currentCourse: stateSuperseded.course,
                        previousLink: stateSuperseded.editheLink
                    });
                }
            });
            const resSuperseded = await executeSummaryStructurePipeline(
                stateSuperseded,
                spySuperseded.deps
            );
            assert.equal(resSuperseded.outcome, "STALE_EXECUTION_ABORTED");
            assert.equal(stateSuperseded.sumarioReady, false);
            assert.equal(stateSuperseded.structureValidated, false);
            assert.equal(spySuperseded.counters.nameStructure, 0);

            // Subparte B.3: Guarda do botão contra avanço usando flags (sumarioReady/structureValidated) de execução anterior quando houver revisão pendente
            const statePrevFlags = createConfirmedEditheState();
            const spyInitialOk = createSpiedDependencies();
            const resInitialOk = await executeSummaryStructurePipeline(
                statePrevFlags,
                spyInitialOk.deps
            );
            assert.equal(resInitialOk.outcome, "SUCCESS");
            assert.equal(statePrevFlags.sumarioReady, true);
            assert.equal(statePrevFlags.structureValidated, true);
            assert.equal(canAdvanceWithValidatedSummary(statePrevFlags), true);

            // Agora surge revisão pendente na EDITHE mantendo sumarioReady=true e structureValidated=true da execução anterior
            statePrevFlags.editheSession.consolidatedBase.objetivoGeral =
                "Objetivo geral editado posteriormente gerando revisão pendente";
            assert.equal(evaluateEditheLink(statePrevFlags).mode, "EDITHE_REVISAO");
            assert.equal(
                canAdvanceWithValidatedSummary(statePrevFlags),
                false,
                "Botão NÃO pode avançar usando sumarioReady/structureValidated anteriores quando houver revisão pendente"
            );

            // Ao acionar o pipeline com essas flags antigas pendentes, retém em revisão e limpa as flags antigas
            const spyBlockedAfterFlags = createSpiedDependencies();
            const resBlockedAfterFlags = await executeSummaryStructurePipeline(
                statePrevFlags,
                spyBlockedAfterFlags.deps
            );
            assert.equal(resBlockedAfterFlags.outcome, "BLOCKED_FOR_REVIEW");
            assert.equal(statePrevFlags.sumarioReady, false);
            assert.equal(statePrevFlags.structureValidated, false);
            assert.equal(spyBlockedAfterFlags.counters.generateMatriz, 0);
            assert.equal(spyBlockedAfterFlags.counters.nameStructure, 0);

            return `Mutação em auditMatriz retida (BLOCKED_FOR_REVIEW / STALE_EXECUTION_ABORTED, sumarioReady=false, structureValidated=false, calls(nameStructure)=0) e guarda do botão bloqueou avanço com flags anteriores`;
        }
    );

    const failed = results.filter(r => !r.passed);
    console.log(`\nResumo da Bateria DIV-001: ${results.length - failed.length}/${results.length} aprovados.`);
    if (failed.length > 0) {
        process.exit(1);
    }
}

main().catch(err => {
    console.error("Erro fatal nos testes DIV-001:", err);
    process.exit(1);
});
