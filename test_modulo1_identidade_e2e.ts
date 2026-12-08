import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

import { AcademicEngine, TEMA_MIN, TEMA_MAX } from "./src/logic/AcademicEngine.js";
import { EditheAgent, EditheConsolidatedBase, EditheRecordItem, EditheThemeOption } from "./src/services/EditheAgent.js";
import {
    captureBaseConfirmationSnapshot,
    confirmSelectedOptionFromEdithe10,
    createEmptyEditheLink,
    evaluateEditheLink,
    executeSummaryStructurePipeline,
    isConsolidatedBaseComplete,
    selectProvisionalOptionFromEdithe10,
} from "./src/logic/EditheMatrixBridge.js";
import { GenesisAI } from "./src/services/GenesisAI.js";
import { ScalableRagStore } from "./src/server/rag/ScalableRagStore.js";
import type { EditheModule1HandoffRecord } from "./src/server/rag/RagTypes.js";

async function runModule1E2ETests() {
    console.log("=================================================================");
    console.log("TESTE E2E COMPLETO — MÓDULO 1 (IDENTIDADE) ATÉ A ÚLTIMA ALÇA DA EDITHE");
    console.log("=================================================================");

    // 1. Fonte tipográfica e rendimento por página (Arial = 2300 vs Times New Roman = 2500)
    {
        const volDefault = AcademicEngine.calculateVolume(20);
        const volArial = AcademicEngine.calculateVolume(20, "Arial");
        const volTimes = AcademicEngine.calculateVolume(20, "Times New Roman");

        assert.equal(volDefault.totalChars, 20 * 2300);
        assert.equal(volArial.totalChars, 20 * 2300);
        assert.equal(volTimes.totalChars, 20 * 2500);

        const tocTimes = AcademicEngine.renderTOC(
            "1 INTRODUÇÃO\n2 MARCO TEÓRICO: bases conceituais\n3 CONCLUSÃO\nREFERÊNCIAS",
            20,
            "Times New Roman"
        );
        assert.equal(tocTimes.includes("Times New Roman"), true);
        console.log("[PASS] 1/5: Fonte tipográfica integrada (Arial=2300 / Times New Roman=2500 chars/pág + TOC).");
    }

    // 2. Passo I Fast-Path: sincronização determinística de consolidatedBase a partir de records confirmados
    const session = EditheAgent.createInitialState("Direito");
    session.currentStep = "I";
    session.uiMode = "review_table";
    session.records = [
        {
            item: "Fonte tipográfica escolhida",
            textoOriginal: "Times New Roman",
            propostaEdithe: "Fonte selecionada no módulo de identidade",
            confirmadoAluno: "Times New Roman",
            proposta: "Times New Roman",
            situacao: "Confirmado pelo aluno",
        },
        {
            item: "Contexto acadêmico",
            textoOriginal: "direito",
            propostaEdithe: "Direito",
            confirmadoAluno: "Direito",
            proposta: "Direito",
            situacao: "Confirmado pelo aluno",
        },
        {
            item: "Nível e tipo de trabalho",
            textoOriginal: "TCC de graduação",
            propostaEdithe: "TCC de Graduação (monografia jurídica)",
            confirmadoAluno: "",
            proposta: "TCC de Graduação (monografia jurídica)",
            situacao: "Proposto pela EDITHE",
        },
        {
            item: "Tema delimitado",
            textoOriginal: "protecao de dados pessoais na saude publica brasileira",
            propostaEdithe:
                "A proteção de dados pessoais sensíveis de pacientes no âmbito do SUS à luz da LGPD no Brasil",
            confirmadoAluno: "",
            proposta:
                "A proteção de dados pessoais sensíveis de pacientes no âmbito do SUS à luz da LGPD no Brasil",
            situacao: "Proposto pela EDITHE",
        },
        {
            item: "Problema de pesquisa",
            textoOriginal: "",
            propostaEdithe:
                "Quais são os limites e deveres jurídicos na proteção de dados sensíveis de pacientes no SUS sob a vigência da LGPD?",
            confirmadoAluno: "",
            proposta:
                "Quais são os limites e deveres jurídicos na proteção de dados sensíveis de pacientes no SUS sob a vigência da LGPD?",
            situacao: "Proposto pela EDITHE",
        },
        {
            item: "Objetivo geral",
            textoOriginal: "",
            propostaEdithe:
                "Analisar os deveres jurídicos e salvaguardas aplicáveis ao tratamento de dados sensíveis de saúde no SUS à luz da LGPD.",
            confirmadoAluno: "",
            proposta:
                "Analisar os deveres jurídicos e salvaguardas aplicáveis ao tratamento de dados sensíveis de saúde no SUS à luz da LGPD.",
            situacao: "Proposto pela EDITHE",
        },
        {
            item: "Objetivos específicos",
            textoOriginal: "",
            propostaEdithe:
                "1. Examinar o regime jurídico dos dados pessoais sensíveis na Lei Geral de Proteção de Dados\n2. Identificar as hipóteses legais de tratamento de dados de saúde pela administração pública no SUS\n3. Avaliar os mecanismos de governança e segurança da informação exigidos dos entes públicos de saúde\n4. Discutir a responsabilização administrativa e civil por incidentes de vazamento de prontuários no SUS",
            confirmadoAluno: "",
            proposta: "",
            situacao: "Proposto pela EDITHE",
        },
        {
            item: "Condições e restrições",
            textoOriginal: "Revisão bibliográfica e documental sem pesquisa de campo",
            propostaEdithe: "Pesquisa bibliográfica e documental em legislação vigente e doutrina jurídica",
            confirmadoAluno: "Pesquisa bibliográfica e documental em legislação vigente e doutrina jurídica",
            proposta: "Pesquisa bibliográfica e documental em legislação vigente e doutrina jurídica",
            situacao: "Confirmado pelo aluno",
        },
    ];
    // Simula cenário crítico onde a IA preencheu records até o Passo I, mas deixou consolidatedBase vazia!
    session.consolidatedBase = {
        contextoAcademico: "",
        nivelETipo: "",
        temaDelimitado: "",
        problemaPesquisa: "",
        objetivoGeral: "",
        objetivosEspecificos: [],
        condicoesRestricoes: "",
        pendenciasVerificacao: "",
    };

    const editheAgent = new EditheAgent();
    const confirmedSession = await editheAgent.processStudentTurn(
        session,
        "Confirmo integralmente a base apresentada na tabela de revisão."
    );

    assert.equal(confirmedSession.currentStep, "CONFIRMED");
    assert.equal(confirmedSession.baseConfirmedByStudent, true);
    assert.equal(isConsolidatedBaseComplete(confirmedSession.consolidatedBase), true);
    assert.equal(confirmedSession.consolidatedBase.contextoAcademico, "Direito");
    assert.equal(confirmedSession.consolidatedBase.objetivosEspecificos.length, 4);
    console.log(
        "[PASS] 2/5: Passo I Fast-Path sincroniza consolidatedBase integralmente (4 objetivos específicos em ordem)."
    );

    // 3. Formatação constitucional do Tema-E + lista de 1 + 10 = 11 opções + preservação em purgeLegacyUnverifiedThemes10
    const rawTemaEBefore = confirmedSession.consolidatedBase.temaDelimitado;
    const matrixTemaETitle = EditheAgent.buildConstitutionalMatrixTemaETitle(
        rawTemaEBefore,
        "Direito",
        confirmedSession.consolidatedBase
    );
    assert.equal(
        confirmedSession.consolidatedBase.temaDelimitado,
        rawTemaEBefore,
        "Tema-E original em consolidatedBase jamais pode ser mutado."
    );
    assert.equal(matrixTemaETitle.includes(":"), true);
    assert.equal(
        matrixTemaETitle.length >= TEMA_MIN && matrixTemaETitle.length <= TEMA_MAX,
        true,
        `Título constitucional do Tema-E fora de 34..84: "${matrixTemaETitle}" (${matrixTemaETitle.length})`
    );
    assert.equal(EditheAgent.validateSanitizedThemeTitle(matrixTemaETitle).valid, true);

    const tenMockChildren = Array.from({ length: 10 }, (_, idx) => {
        const slot = idx + 1;
        const suffixes = [
            "regime jurídico de dados sensíveis no SUS",
            "hipóteses legais de tratamento na saúde pública",
            "deveres de segurança de prontuários eletrônicos",
            "governança de dados clínicos na rede pública",
            "responsabilidade civil por vazamentos no SUS",
            "atuação da ANPD perante órgãos públicos de saúde",
            "autodeterminação informativa do paciente no SUS",
            "compartilhamento administrativo de dados médicos",
            "tutela constitucional do sigilo em saúde digital",
            "prevenção de incidentes informacionais hospitalares",
        ];
        return {
            titulo: `PROTEÇÃO DE DADOS NA SAÚDE: ${suffixes[idx]}`,
            descricaoVariacao: `Recorte #${slot} focado em ${suffixes[idx]}.`,
            problema:
                slot === 1
                    ? confirmedSession.consolidatedBase.problemaPesquisa
                    : `Como se estrutura juridicamente o ${suffixes[idx]} sob a égide da LGPD no Brasil?`,
            objetivoGeral:
                slot === 1
                    ? confirmedSession.consolidatedBase.objetivoGeral
                    : `Investigar juridicamente o ${suffixes[idx]} à luz da LGPD e da Constituição Federal.`,
            objetivosEspecificos:
                slot === 1
                    ? [...confirmedSession.consolidatedBase.objetivosEspecificos]
                    : slot % 2 === 0
                    ? [
                          `Examinar os fundamentos normativos de ${suffixes[idx]}`,
                          `Identificar os limites administrativos aplicáveis na rede pública`,
                          `Avaliar os instrumentos de conformidade exigidos pela LGPD`,
                      ]
                    : [
                          `Delimitar o conceito jurídico associado a ${suffixes[idx]}`,
                          `Analisar o regime legal aplicável aos órgãos públicos de saúde`,
                          `Verificar as diretrizes administrativas de mitigação de riscos`,
                          `Sistematizar os critérios de responsabilização jurídica cabíveis`,
                          `Comparar as garantias de proteção ao titular de dados sensíveis`,
                      ],
        };
    });

    let aiCalls = 0;
    (editheAgent as any).ai = {
        models: {
            generateContent: async () => {
                aiCalls++;
                if (aiCalls === 1) {
                    return { text: JSON.stringify(tenMockChildren) };
                }
                return {
                    text: JSON.stringify(
                        tenMockChildren.map((c, i) => ({
                            id: i,
                            tituloAuditado: EditheAgent.normalizeConstitutionalTitle(
                                c.titulo,
                                confirmedSession.consolidatedBase
                            ),
                            aprovado: true,
                            motivo: "Coerente com o Tema-E e restrições bibliográficas.",
                        }))
                    ),
                };
            },
        },
    };

    const generated10 = await editheAgent.generateTenThemesFromBase(
        "Direito",
        confirmedSession.consolidatedBase,
        confirmedSession.records
    );
    assert.equal(generated10.length, 10);

    const temaEOption: EditheThemeOption = {
        id: "TEMA-E",
        titulo: matrixTemaETitle,
        descricaoVariacao:
            "[TEMA-E MATRIZ · Escore Bibliográfico: 92/100 · 8 obra(s) vigente(s)] Opção matriz original (Tema-E) usada na busca principal do acervo referencial.",
        enfoqueVariacao:
            "[TEMA-E MATRIZ · Escore Bibliográfico: 92/100 · 8 obra(s) vigente(s)] Opção matriz original (Tema-E) usada na busca principal do acervo referencial.",
        problema: confirmedSession.consolidatedBase.problemaPesquisa,
        objetivoGeral: confirmedSession.consolidatedBase.objetivoGeral,
        objetivosEspecificos: [...confirmedSession.consolidatedBase.objetivosEspecificos],
        originBaseFingerprint: generated10[0].originBaseFingerprint,
        originThemesFingerprint: generated10[0].originThemesFingerprint,
        preservaElementosOriginais: true,
        academicScore: 92,
        isMatrixTemaEOption: true,
    };

    confirmedSession.generatedThemes10 = [temaEOption, ...generated10];
    confirmedSession.generatedThemes10Audit = editheAgent.lastTenThemesTelemetry;
    confirmedSession.uiMode = "themes_10";

    assert.equal(confirmedSession.generatedThemes10.length, 11);
    const purged = EditheAgent.purgeLegacyUnverifiedThemes10(confirmedSession, "Direito");
    assert.equal(purged, false, "As 11 opções válidas (TEMA-E + 10 filhos) jamais devem ser purgadas!");
    assert.equal(confirmedSession.generatedThemes10.length, 11);
    console.log(
        "[PASS] 3/5: Opção matriz TEMA-E formatada (34..84 chars + ':') + 10 opções-filho = 11 opções íntegras após reload."
    );

    // 4. Última Alça da EDITHE: Confirmação da opção + Entrega do Tema Pronto ao Módulo 2 + Persistência no BD (Gaveta 4)
    const tmpStorePath = path.join(os.tmpdir(), `test_m1_handoff_${Date.now()}.json`);
    const ragStore = new ScalableRagStore(tmpStorePath);
    assert.equal(
        ragStore.getStatusSummary().totalDrawersRegistered,
        3,
        "Store inicial mantém 3 gavetas base até registrar entrega do Módulo 1."
    );

    const appState = {
        course: "Direito",
        theme: "",
        pages: 22,
        sumario: "",
        sumarioReady: false,
        structureValidated: false,
        auditResult: null as any,
        editorContent: {} as Record<string, string>,
        editheSession: confirmedSession,
        editheLink: createEmptyEditheLink(),
        matrizAtiva: null as any,
        matrizOrigem: null as any,
        matrizRastreabilidadeEdithe: null as any,
    };

    appState.editheLink = captureBaseConfirmationSnapshot({
        session: appState.editheSession,
        currentCourse: appState.course,
        previousLink: appState.editheLink,
    });

    // Aluno examina, declara leitura e confirma definitivamente OPT-03 (que possui 5 objetivos específicos!)
    selectProvisionalOptionFromEdithe10(appState, "OPT-03");
    const evalAfterConfirm = confirmSelectedOptionFromEdithe10(appState, "OPT-03", { declarationChecked: true });

    assert.equal(evalAfterConfirm.mode, "EDITHE_SINCRONIZADO");
    assert.equal(evalAfterConfirm.isSynchronized, true);
    assert.equal(appState.theme, generated10[2].titulo);
    assert.equal(appState.theme.includes(":"), true);
    assert.equal(appState.theme.length >= TEMA_MIN && appState.theme.length <= TEMA_MAX, true);

    const confirmedSnap = appState.editheSession.confirmedOptionFrom10!;
    assert.equal(confirmedSnap.optionId, "OPT-03");
    assert.equal(confirmedSnap.objetivosEspecificos.length, 5);

    const planFor5 = AcademicEngine.calculateChapterStructurePlan(
        appState.pages,
        confirmedSnap.objetivosEspecificos.length
    );
    assert.equal(planFor5.specificObjectivesCount, 5);
    assert.equal(planFor5.developmentChaptersCount, 5);
    assert.deepEqual(planFor5.developmentChapterNumbers, [2, 3, 4, 5, 6]);
    assert.equal(planFor5.conclusionChapterNumber, 7);

    const handoffRecord: EditheModule1HandoffRecord = {
        handoffId: "m1_handoff_test_opt03",
        status: "PRONTO_PARA_SUMARIO",
        course: appState.course,
        docFont: "Times New Roman",
        charsPerPage: AcademicEngine.getCharsPerPage("Times New Roman"),
        selectedOptionId: confirmedSnap.optionId,
        isMatrixTemaE: false,
        readyThemeTitle: appState.theme,
        problemaPesquisa: confirmedSnap.problema,
        objetivoGeral: confirmedSnap.objetivoGeral,
        objetivosEspecificos: [...confirmedSnap.objetivosEspecificos],
        specificObjectivesCount: confirmedSnap.objetivosEspecificos.length,
        requiredDevelopmentChaptersCount: planFor5.developmentChaptersCount,
        chapterNumberingPlan: {
            introChapter: planFor5.introChapterNumber,
            developmentChapters: planFor5.developmentChapterNumbers,
            conclusionChapter: planFor5.conclusionChapterNumber,
        },
        originTemaETitle: confirmedSnap.originTemaETitle,
        originTemaEBaseFingerprint: confirmedSnap.originBaseFingerprint,
        confirmedOptionFingerprint: appState.editheLink.confirmedOptionFingerprint || "",
        ragVaultBatchId: "vault_test_01",
        academicScore: 88,
        deliveredAt: confirmedSnap.confirmedAt,
    };

    ragStore.saveEditheModule1Handoff(handoffRecord);
    const loadedLatest = ragStore.getLatestEditheModule1Handoff("Direito");
    const loadedById = ragStore.getEditheModule1HandoffById("m1_handoff_test_opt03");

    assert.ok(loadedLatest);
    assert.deepEqual(loadedLatest, handoffRecord);
    assert.deepEqual(loadedById, handoffRecord);
    assert.equal(loadedLatest.specificObjectivesCount, 5);
    assert.equal(loadedLatest.requiredDevelopmentChaptersCount, 5);
    assert.equal(loadedLatest.charsPerPage, 2500);
    console.log(
        "[PASS] 4/5: Última Alça da EDITHE entrega Tema pronto no Módulo 2 + grava no BD os 5 Objetivos Específicos (= 5 Capítulos de Desenvolvimento)."
    );

    // 5. Consumo pelo Motor do Sumário: 0 chamadas a generateMatriz + trava estrita de N capítulos em GenesisAI.nameStructure
    let generateMatrizCalls = 0;
    let capturedStructurePrompt = "";
    const genesis = new GenesisAI();
    (genesis as any).ai = {
        models: {
            generateContent: async (req: any) => {
                capturedStructurePrompt = req.contents;
                return {
                    text: [
                        "1 INTRODUÇÃO",
                        "2 CONCEITO JURÍDICO DE PRONTUÁRIO ELETRÔNICO: proteção constitucional",
                        "2.1 SIGILO MÉDICO E PRIVACIDADE: evolução normativa",
                        "3 REGIME LEGAL DA SAÚDE PÚBLICA: diretrizes administrativas",
                        "3.1 TRATAMENTO PELO PODER PÚBLICO: bases legais",
                        "4 GOVERNANÇA E MITIGAÇÃO DE RISCOS: segurança hospitalar",
                        "4.1 CONTROLES DE ACESSO: protocolos técnicos",
                        "5 RESPONSABILIZAÇÃO JURÍDICA: sanções cabíveis",
                        "5.1 RESPONSABILIDADE OBJETIVA DO ESTADO: jurisprudência",
                        "6 GARANTIAS DO PACIENTE TITULAR: autodeterminação informativa",
                        "6.1 DIREITOS DO TITULAR: mecanismos de tutela",
                        "7 CONCLUSÃO",
                        "REFERÊNCIAS",
                    ].join("\n"),
                };
            },
        },
    };

    const pipelineResult = await executeSummaryStructurePipeline(appState, {
        searchAgent: {
            mockCollectCitations: async () => [],
        },
        ai: {
            generateMatriz: async () => {
                generateMatrizCalls++;
                return {};
            },
            nameStructure: (matriz: any, numSub: number) => genesis.nameStructure(matriz, numSub),
        },
        fiscalAgent: {
            auditMatriz: async () => ({
                status: "APROVADO",
                score: 96,
                feedback: "Matriz 100% aderente aos 5 objetivos específicos entregues pela EDITHE.",
            }),
        },
        orchestratorFactory: () => ({
            allocateCitations: async () => ({}),
        }),
    });

    assert.equal(pipelineResult.outcome, "SUCCESS");
    assert.equal(generateMatrizCalls, 0, "generateMatriz jamais deve ser chamado quando vem da EDITHE.");
    assert.equal(appState.matrizAtiva?.objetivos_especificos.length, 5);
    assert.equal(
        capturedStructurePrompt.includes(
            "A Matriz contém EXATAMENTE 5 objetivos específicos. Portanto, crie ESTRITAMENTE 5 capítulos principais de Nível 1 no Desenvolvimento (numerados de 2 até 6)"
        ),
        true
    );
    assert.equal(capturedStructurePrompt.includes("Capítulo 7"), true);

    const parsedChapters = AcademicEngine.parseChapters(appState.sumario);
    const level1DevChapters = parsedChapters.filter(
        c =>
            c.level === 1 &&
            !c.title.includes("INTRODUÇÃO") &&
            !c.title.includes("CONCLUSÃO") &&
            !c.title.includes("REFERÊNCIAS")
    );
    assert.equal(
        level1DevChapters.length,
        loadedLatest.requiredDevelopmentChaptersCount,
        "Número de capítulos principais do Desenvolvimento deve bater 1:1 com requiredDevelopmentChaptersCount salvo no BD!"
    );

    if (fs.existsSync(tmpStorePath)) {
        fs.unlinkSync(tmpStorePath);
    }

    console.log(
        "[PASS] 5/5: Motor do Sumário consome os N objetivos específicos da EDITHE e gera estritamente N capítulos de Desenvolvimento (Cap. 2..6 + Conclusão Cap. 7)."
    );
    console.log("=================================================================");
    console.log("TODOS OS TESTES E2E DO MÓDULO 1 PASSARAM COM 100% DE SUCESSO!");
    console.log("=================================================================");
}

runModule1E2ETests().catch(err => {
    console.error("[FALHA NO TESTE E2E MÓDULO 1]:", err);
    process.exit(1);
});
