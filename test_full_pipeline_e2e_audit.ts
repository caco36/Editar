import assert from "node:assert/strict";
import { AcademicEngine } from "./src/logic/AcademicEngine.js";
import {
    captureBaseConfirmationSnapshot,
    confirmSelectedOptionFromEdithe10,
    createEmptyEditheLink,
    evaluateEditheLink,
    executeSummaryStructurePipeline,
    reconcileRestoredEditheState,
    selectProvisionalOptionFromEdithe10,
    setDefinitiveDeclarationChecked
} from "./src/logic/EditheMatrixBridge.js";
import { EditheAgent } from "./src/services/EditheAgent.js";
import { FiscalAgent } from "./src/services/FiscalAgent.js";
import { GeminiBrowserClient } from "./src/services/GeminiClient.js";
import { Orchestrator } from "./src/services/Orchestrator.js";
import { StorageService } from "./src/services/StorageService.js";
import { EditheJourneyUI } from "./src/ui/EditheJourneyUI.js";
import { Templates } from "./src/ui/Templates.js";

function installMemoryStorage() {
    const store = new Map<string, string>();
    (globalThis as any).localStorage = {
        getItem(k: string) {
            return store.has(k) ? store.get(k)! : null;
        },
        setItem(k: string, v: string) {
            store.set(k, String(v));
        },
        removeItem(k: string) {
            store.delete(k);
        },
        clear() {
            store.clear();
        }
    };
}

async function runAuditSuite() {
    installMemoryStorage();
    console.log("=== AUDITORIA EXAUSTIVA END-TO-END (FASE 1 -> FASE 3) ===");

    // -------------------------------------------------------------------------
    // CENÁRIO 1: Normalização de Objetivos Específicos empacotados (Bug image_b7d5ac25)
    // -------------------------------------------------------------------------
    {
        assert.deepEqual(
            AcademicEngine.normalizeObjetivosEspecificos([
                "Analisar a legislação educacional; Identificar barreiras inclusivas; Propor estratégias lúdicas"
            ]),
            [
                "Analisar a legislação educacional",
                "Identificar barreiras inclusivas",
                "Propor estratégias lúdicas"
            ]
        );
        assert.deepEqual(
            AcademicEngine.normalizeObjetivosEspecificos([
                "1. Mapear jogos pedagógicos 2. Avaliar engajamento infantil 3. Investigar mediação docente 4. Sintetizar evidências"
            ]),
            [
                "Mapear jogos pedagógicos",
                "Avaliar engajamento infantil",
                "Investigar mediação docente",
                "Sintetizar evidências"
            ]
        );

        const agent = new EditheAgent();
        const session = EditheAgent.createInitialState("Pedagogia");
        session.currentStep = "G";
        session.startedForCourse = "Pedagogia";

        // Mock Gemini retornando objetivos empacotados em 1 string + confirmando Passo I
        (agent as any).ai = {
            models: {
                generateContent: async () => ({
                    text: JSON.stringify({
                        reply: "Perfeito! Base confirmada na tabela de revisão.",
                        currentStep: "CONFIRMED",
                        stepLabel: "08 · Base Confirmada",
                        centralHeadline: "Base confirmada!",
                        centralHelper: "Gerando opções.",
                        verificationIssueType: "nenhum",
                        uiMode: "review_table",
                        quickOptions: [],
                        baseConfirmedByStudent: true,
                        records: [
                            {
                                item: "Contexto acadêmico",
                                textoOriginal: "Pedagogia",
                                propostaEdithe: "Pedagogia",
                                confirmadoAluno: "Pedagogia",
                                situacao: "Confirmado pelo aluno"
                            },
                            {
                                item: "Tema delimitado",
                                textoOriginal: "Jogos educativos na educação infantil",
                                propostaEdithe: "JOGOS EDUCATIVOS NA EDUCAÇÃO INFANTIL: aprendizagem e desenvolvimento",
                                confirmadoAluno: "JOGOS EDUCATIVOS NA EDUCAÇÃO INFANTIL: aprendizagem e desenvolvimento",
                                situacao: "Confirmado pelo aluno"
                            },
                            {
                                item: "Problema de pesquisa",
                                textoOriginal: "De que maneira os jogos educativos contribuem para a aprendizagem infantil?",
                                propostaEdithe: "De que maneira os jogos educativos contribuem para a aprendizagem infantil?",
                                confirmadoAluno: "De que maneira os jogos educativos contribuem para a aprendizagem infantil?",
                                situacao: "Confirmado pelo aluno"
                            },
                            {
                                item: "Objetivo geral",
                                textoOriginal: "Analisar a contribuição dos jogos educativos para a aprendizagem na educação infantil.",
                                propostaEdithe: "Analisar a contribuição dos jogos educativos para a aprendizagem na educação infantil.",
                                confirmadoAluno: "Analisar a contribuição dos jogos educativos para a aprendizagem na educação infantil.",
                                situacao: "Confirmado pelo aluno"
                            },
                            {
                                item: "Objetivos específicos",
                                textoOriginal: "1. Identificar tipos de jogos 2. Analisar o papel docente 3. Avaliar resultados lúdicos",
                                propostaEdithe: "1. Identificar tipos de jogos 2. Analisar o papel docente 3. Avaliar resultados lúdicos",
                                confirmadoAluno: "1. Identificar tipos de jogos 2. Analisar o papel docente 3. Avaliar resultados lúdicos",
                                situacao: "Confirmado pelo aluno"
                            }
                        ],
                        consolidatedBase: {
                            contextoAcademico: "Pedagogia",
                            nivelETipo: "TCC de Graduação",
                            temaDelimitado: "JOGOS EDUCATIVOS NA EDUCAÇÃO INFANTIL: aprendizagem e desenvolvimento",
                            problemaPesquisa: "De que maneira os jogos educativos contribuem para a aprendizagem infantil?",
                            objetivoGeral: "Analisar a contribuição dos jogos educativos para a aprendizagem na educação infantil.",
                            objetivosEspecificos: [
                                "Identificar tipos de jogos educativos; Analisar o papel da mediação docente; Avaliar resultados lúdicos"
                            ],
                            condicoesRestricoes: "Pesquisa bibliográfica",
                            pendenciasVerificacao: ""
                        }
                    })
                })
            }
        };

        const confirmed = await agent.processStudentTurn(session, "Confirmo os 3 objetivos e toda a base.");
        assert.equal(confirmed.currentStep, "CONFIRMED");
        assert.equal(confirmed.baseConfirmedByStudent, true);
        assert.equal(confirmed.consolidatedBase.objetivosEspecificos.length, 3);

        // Trava pré-CONFIRMED: se houver só 2 objetivos irredutíveis, impede confirmar e volta ao Passo G
        const sessionIncomplete = EditheAgent.createInitialState("Pedagogia");
        sessionIncomplete.currentStep = "I";
        sessionIncomplete.startedForCourse = "Pedagogia";
        (agent as any).ai = {
            models: {
                generateContent: async () => ({
                    text: JSON.stringify({
                        reply: "Base confirmada.",
                        currentStep: "CONFIRMED",
                        stepLabel: "08 · Base Confirmada",
                        centralHeadline: "Confirmado",
                        centralHelper: "Pronto",
                        verificationIssueType: "nenhum",
                        uiMode: "review_table",
                        quickOptions: [],
                        baseConfirmedByStudent: true,
                        records: [],
                        consolidatedBase: {
                            contextoAcademico: "Pedagogia",
                            nivelETipo: "TCC de Graduação",
                            temaDelimitado: "JOGOS EDUCATIVOS NA EDUCAÇÃO INFANTIL: aprendizagem e desenvolvimento",
                            problemaPesquisa: "De que maneira os jogos educativos contribuem para a aprendizagem infantil?",
                            objetivoGeral: "Analisar a contribuição dos jogos educativos para a aprendizagem na educação infantil.",
                            objetivosEspecificos: ["Apenas um objetivo isolado suficiente", "Apenas segundo objetivo isolado"],
                            condicoesRestricoes: "Pesquisa bibliográfica",
                            pendenciasVerificacao: ""
                        }
                    })
                })
            }
        };
        const blockedConf = await agent.processStudentTurn(sessionIncomplete, "Confirmo a base.");
        assert.equal(blockedConf.currentStep, "G");
        assert.equal(blockedConf.baseConfirmedByStudent, false);

        console.log("[PASS] Audit-01: Normalização automática de objetivos empacotados (;/1./JSON) e trava pré-CONFIRMED (<3 objetivos) validadas.");
    }

    // -------------------------------------------------------------------------
    // CENÁRIO 2: Passo E sem quickOptions da IA + renderização do botão Sim, aceitar (Bug image_d41b3152)
    // -------------------------------------------------------------------------
    {
        const agent = new EditheAgent();
        const sess = EditheAgent.createInitialState("Pedagogia");
        sess.currentStep = "D";
        sess.startedForCourse = "Pedagogia";

        (agent as any).ai = {
            models: {
                generateContent: async () => ({
                    text: JSON.stringify({
                        reply: "Com base no tema delimitado, formulei esta pergunta central de pesquisa. Deseja utilizá-la?",
                        currentStep: "E",
                        stepLabel: "05 · Problema de Pesquisa",
                        centralHeadline: "Qual é a pergunta central que sua pesquisa pretende responder?",
                        centralHelper: "Aceite a proposta abaixo ou envie sua própria pergunta.",
                        centralProposalLabel: "Proposta de Problema de Pesquisa",
                        centralProposalText: "De que maneira os jogos educativos podem contribuir para o processo de aprendizagem na educação infantil?",
                        verificationIssueType: "nenhum",
                        uiMode: "text_field",
                        quickOptions: [], // IA omitiu botões Sim/Não (bug real reportado!)
                        records: [
                            {
                                item: "Problema de pesquisa",
                                textoOriginal: "",
                                propostaEdithe: "De que maneira os jogos educativos podem contribuir para o processo de aprendizagem na educação infantil?",
                                confirmadoAluno: "",
                                situacao: "Proposto pela EDITHE"
                            }
                        ],
                        baseConfirmedByStudent: false
                    })
                })
            }
        };

        const stepE = await agent.processStudentTurn(sess, "Sim, aceito esse tema delimitado");
        assert.equal(stepE.currentStep, "E");
        assert.ok(stepE.centralProposal, "Proposta do Passo E deve estar visível");
        assert.equal(stepE.quickOptions.length, 2, "Card do Passo E DEVE oferecer botões Sim/Não mesmo quando a IA omitir quickOptions");
        assert.match(stepE.quickOptions[0], /^Sim,/i);
        assert.match(stepE.quickOptions[1], /^Não,/i);

        // Valida renderização do spotlight button #eh-btn-accept-proposal + botões quickOptions via EditheJourneyUI
        const fakeHost: any = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [] };
        (globalThis as any).document = { getElementById: () => null, querySelectorAll: () => [], querySelector: () => null };
        const fakeApp: any = {
            els: { preview: fakeHost },
            state: {
                course: "Pedagogia",
                theme: "",
                pages: 35,
                docFont: "Arial",
                editheSession: stepE,
                editheLink: createEmptyEditheLink(),
                matrizAtiva: null
            },
            editheBusy: false,
            generating10Themes: false,
            editheError: "",
            lastFailedEditheTurn: null,
            lastFailedGen10: false,
            editheUnlocked: true,
            demoMode: false,
            update: () => {}
        };
        EditheJourneyUI.renderCentralJourney(fakeApp);
        assert.ok(fakeHost.innerHTML.includes('id="eh-btn-accept-proposal"'), "Botão 'Sim, aceitar' deve existir no card de proposta");
        assert.ok(fakeHost.innerHTML.includes("Sim, aceito esta proposta"), "QuickOption Sim deve estar renderizado");
        assert.ok(fakeHost.innerHTML.includes("Não, quero ajustar esta proposta"), "QuickOption Não deve estar renderizado");

        console.log("[PASS] Audit-02: Passo E (e D/F/G) sempre exibe botões Sim/Não e 'Sim, aceitar' mesmo se a IA omitir quickOptions.");
    }

    // -------------------------------------------------------------------------
    // CENÁRIO 3: Retry automático no GeminiClient (HTTP 200 HTML/não-JSON) & parser safe JSON no EditheAgent
    // -------------------------------------------------------------------------
    {
        const origFetch = globalThis.fetch;
        let fetchCalls = 0;
        globalThis.fetch = (async () => {
            fetchCalls++;
            if (fetchCalls === 1) {
                return new Response("<html><body>502 Bad Gateway</body></html>", {
                    status: 200,
                    headers: { "Content-Type": "text/html" }
                });
            }
            return new Response(
                JSON.stringify({
                    text: "Resposta recuperada com sucesso na tentativa 2",
                    meta: { requestedModel: "gemini-3-flash-preview", effectiveModel: "gemini-3-flash-preview", fromServerCache: false, internalAttempts: [{ attempt: 1, model: "gemini-3-flash-preview", status: "success", durationMs: 25 }] }
                }),
                { status: 200, headers: { "Content-Type": "application/json" } }
            );
        }) as typeof fetch;

        try {
            const client = new GeminiBrowserClient();
            const res = await client.models.generateContent({ model: "gemini-3-flash-preview", contents: "ping" });
            assert.equal(fetchCalls, 2);
            assert.equal(res.text, "Resposta recuperada com sucesso na tentativa 2");
        } finally {
            globalThis.fetch = origFetch;
        }

        // EditheAgent: Tentativa 1 devolve JSON truncado dentro de { ... } -> parseModelJson não explode e aciona Tentativa 2!
        const agent = new EditheAgent();
        const sess = EditheAgent.createInitialState("Pedagogia");
        sess.currentStep = "D";
        let aiCalls = 0;
        (agent as any).ai = {
            models: {
                generateContent: async () => {
                    aiCalls++;
                    if (aiCalls === 1) {
                        return { text: 'Aqui vai: {"reply": "incompleto", broken: ]' };
                    }
                    return {
                        text: JSON.stringify({
                            reply: "Recuperado na tentativa 2!",
                            currentStep: "D",
                            stepLabel: "04 · Assunto",
                            centralHeadline: "Qual assunto?",
                            centralHelper: "Descreva.",
                            verificationIssueType: "nenhum",
                            uiMode: "text_field",
                            quickOptions: [],
                            baseConfirmedByStudent: false,
                            records: []
                        })
                    };
                }
            }
        };
        const recoveredTurn = await agent.processStudentTurn(sess, "Jogos educativos");
        assert.equal(aiCalls, 2);
        assert.equal(recoveredTurn.currentStep, "D");

        console.log("[PASS] Audit-03: Recuperação automática contra HTML/não-JSON no GeminiClient e JSON corrompido na Tentativa 1 do EditheAgent.");
    }

    // -------------------------------------------------------------------------
    // CENÁRIO 4: 35 páginas (Intro 3p ~6900 chars), Persistência em Reload & Alinhamento Referências Fase 2/3
    // -------------------------------------------------------------------------
    {
        const vol35 = AcademicEngine.calculateVolume(35, "Arial");
        assert.equal(vol35.intro, 3, "Para 35 páginas, MPL Introdução deve ser 3 páginas");
        assert.equal(vol35.charsPerPage, 2300);

        const base = {
            contextoAcademico: "Pedagogia",
            nivelETipo: "TCC de Graduação",
            temaDelimitado: "JOGOS EDUCATIVOS NA EDUCAÇÃO INFANTIL: aprendizagem e desenvolvimento lúdico",
            problemaPesquisa: "De que maneira os jogos educativos contribuem para a aprendizagem na educação infantil?",
            objetivoGeral: "Analisar as contribuições dos jogos educativos no desenvolvimento cognitivo e social infantil.",
            objetivosEspecificos: [
                "Identificar fundamentos teóricos dos jogos educativos na infância",
                "Analisar estratégias de mediação docente com recursos lúdicos",
                "Avaliar impactos pedagógicos dos jogos na alfabetização inicial"
            ],
            condicoesRestricoes: "Pesquisa bibliográfica conforme normas ABNT",
            pendenciasVerificacao: ""
        };
        const session = EditheAgent.createInitialState("Pedagogia");
        session.currentStep = "CONFIRMED";
        session.baseConfirmedByStudent = true;
        session.consolidatedBase = { ...base };
        session.records = [
            { item: "Contexto acadêmico", textoOriginal: "Pedagogia", propostaEdithe: "Pedagogia", confirmadoAluno: "Pedagogia", proposta: "Pedagogia", situacao: "Confirmado pelo aluno" },
            { item: "Objetivos específicos", textoOriginal: base.objetivosEspecificos.join("; "), propostaEdithe: base.objetivosEspecificos.join("\n"), confirmadoAluno: JSON.stringify(base.objetivosEspecificos), proposta: base.objetivosEspecificos.join("\n"), situacao: "Confirmado pelo aluno" }
        ];
        const snapLink = captureBaseConfirmationSnapshot({ session, currentCourse: "Pedagogia" });
        const opt1 = {
            id: "OPT-01",
            titulo: "JOGOS EDUCATIVOS NA EDUCAÇÃO INFANTIL: aprendizagem e mediação lúdica",
            descricaoVariacao: "Enfoque lúdico-pedagógico",
            enfoqueVariacao: "Enfoque lúdico-pedagógico",
            problema: base.problemaPesquisa,
            objetivoGeral: base.objetivoGeral,
            objetivosEspecificos: [...base.objetivosEspecificos],
            originBaseFingerprint: snapLink.confirmedBaseFingerprint!,
            originThemesFingerprint: "fp-test-35p"
        };
        session.generatedThemes10 = [opt1];
        const appState: any = {
            course: "Pedagogia",
            theme: opt1.titulo,
            pages: 35,
            docFont: "Arial",
            sumario: "",
            sumarioReady: false,
            structureValidated: false,
            editorContent: {},
            matrizAtiva: null,
            matrizOrigem: null,
            matrizRastreabilidadeEdithe: null,
            editheSession: session,
            editheLink: snapLink
        };
        selectProvisionalOptionFromEdithe10(appState, "OPT-01");
        setDefinitiveDeclarationChecked(appState, true);
        confirmSelectedOptionFromEdithe10(appState, "OPT-01");

        const bridgeResult = await executeSummaryStructurePipeline(appState, {
            ai: {
                generateMatriz: async () => { throw new Error("NÃO DEVE CHAMAR generateMatriz"); },
                nameStructure: async (matriz: any, numSub: number) => [
                    "1 INTRODUÇÃO",
                    "2 FUNDAMENTOS TEÓRICOS DOS JOGOS EDUCATIVOS NA INFÂNCIA",
                    "2.1 ORIGENS DO LÚDICO NA EDUCAÇÃO: abordagem conceitual",
                    "3 ESTRATÉGIAS DE MEDIAÇÃO DOCENTE COM RECURSOS LÚDICOS",
                    "3.1 PAPEL DO PROFESSOR MEDIADOR: práticas cotidianas",
                    "4 IMPACTOS PEDAGÓGICOS DOS JOGOS NA ALFABETIZAÇÃO INICIAL",
                    "4.1 EVIDÊNCIAS NO DESENVOLVIMENTO INFANTIL: síntese analítica",
                    "5 CONCLUSÃO",
                    "REFERÊNCIAS"
                ].join("\n")
            } as any,
            fiscalAgent: new FiscalAgent(),
            searchAgent: {
                mockCollectCitations: async () => [
                    {
                        id: "CIT-01",
                        type: "livro",
                        title: "Pedagogia da ludicidade",
                        text: "O jogo educativo media o desenvolvimento cognitivo infantil quando intencionalmente planejado.",
                        author: "KISHIMOTO",
                        year: 2017,
                        keywords: ["jogos", "educacao", "infantil", "ludico"],
                        abntReferenceNbr6023: "KISHIMOTO, Tizuko Morchida. Jogo, brinquedo, brincadeira e a educação. 14. ed. São Paulo: Cortez, 2017.",
                        nbr10520Narrative: "Kishimoto (2017)",
                        nbr10520Parenthetical: "(KISHIMOTO, 2017)",
                        allowedInTsacSAsPrimaryBasis: true,
                        officialUrl: "https://scholar.example.org/kishimoto"
                    }
                ]
            } as any,
            orchestratorFactory: () => new Orchestrator()
        });

        assert.equal(bridgeResult.outcome, "SUCCESS");
        assert.ok(appState.editorContent["__tsac_allocation_json__"], "Alocação TSAC deve ser persistida em editorContent");
        assert.ok(appState.editorContent["Referências"]?.includes("KISHIMOTO"), "Referências deve ser preenchido na chave 'Referências' exibida pelo Editor");

        // Simula Reload completo (zera lastAllocation em memória e restaura estado via StorageService)
        StorageService.save(appState);
        const restoredState = JSON.parse(globalThis.localStorage.getItem("genesis_master_final_v11")!);
        (Orchestrator as any).lastAllocation = null;
        assert.equal(evaluateEditheLink(restoredState).mode, "EDITHE_SINCRONIZADO");
        const reconciled = reconcileRestoredEditheState(restoredState);
        assert.equal(reconciled.confirmedCourse, "Pedagogia");

        // Espiona o prompt enviado pelo WritingAgent ao gerar "1 INTRODUÇÃO" (35 págs) após reload!
        let capturedPrompt = "";
        let capturedConfig: any = null;
        const orchReloaded = new Orchestrator();
        (orchReloaded as any).writingAgent.ai = {
            models: {
                generateContent: async (params: any) => {
                    capturedPrompt = String(params.contents || "");
                    capturedConfig = params.config || {};
                    return { text: "Parágrafo 1 sobre a importância dos jogos educativos...\n\nParágrafo 2 aprofundado..." };
                }
            }
        };

        const genIntro = await orchReloaded.generateSection("1 INTRODUÇÃO", "Pedagogia", 35, {
            theme: restoredState.theme,
            docFont: restoredState.docFont,
            matriz: restoredState.matrizAtiva,
            editorContent: restoredState.editorContent,
            sumario: restoredState.sumario
        });

        assert.equal(genIntro.targetPages, 3, "Introdução de 35p deve receber meta de 3 páginas");
        assert.equal(genIntro.targetChars, 6900, "Introdução de 35p (Arial) deve exigir ~6.900 caracteres");
        assert.ok(capturedPrompt.includes("6.900"), "Prompt deve instruir explicitamente 6.900 caracteres");
        assert.ok(capturedPrompt.includes(base.problemaPesquisa), "Prompt deve incluir o Problema de Pesquisa real da Matriz");
        assert.ok(capturedPrompt.includes(base.objetivoGeral), "Prompt deve incluir o Objetivo Geral real da Matriz");
        assert.ok(capturedPrompt.includes(base.objetivosEspecificos[0]), "Prompt deve incluir Objetivos Específicos da Matriz");
        assert.ok(capturedPrompt.includes("Kishimoto (2017)") || capturedPrompt.includes("KISHIMOTO"), "Prompt da Intro pós-reload deve recuperar citações reais persistidas");
        assert.ok(capturedConfig.maxOutputTokens >= 4000, `maxOutputTokens deve comportar 3 páginas completas (obtido: ${capturedConfig.maxOutputTokens})`);

        // Testa geração de capítulo do Desenvolvimento após reload (2 -> Objetivo Específico 1 + TSAC + slot restaurado)
        let capturedDevPrompt = "";
        (orchReloaded as any).writingAgent.ai = {
            models: {
                generateContent: async (params: any) => {
                    capturedDevPrompt = String(params.contents || "");
                    return { text: "Texto TSAC do capítulo 2..." };
                }
            }
        };
        await orchReloaded.generateSection("2 FUNDAMENTOS TEÓRICOS DOS JOGOS EDUCATIVOS NA INFÂNCIA", "Pedagogia", 35, {
            theme: restoredState.theme,
            docFont: restoredState.docFont,
            matriz: restoredState.matrizAtiva,
            editorContent: restoredState.editorContent,
            sumario: restoredState.sumario
        });
        assert.ok(capturedDevPrompt.includes(base.objetivosEspecificos[0]), "Capítulo 2 deve receber seu Objetivo Específico específico");
        assert.ok(capturedDevPrompt.includes("T (15%)") && capturedDevPrompt.includes("S (37%)"), "Capítulo 2 deve aplicar fórmula TSAC de SystemConfig");
        assert.ok(capturedDevPrompt.includes("Kishimoto (2017)") || capturedDevPrompt.includes("KISHIMOTO"), "Capítulo 2 pós-reload deve recuperar sua ficha de citação via __tsac_allocation_json__");

        // Testa Templates.renderSimplePage exibindo 'Referências' povoada do bridge
        const mockArea: any = { innerHTML: "" };
        (globalThis as any).document = { getElementById: () => null };
        Templates.renderSimplePage(
            { els: { edDynamicArea: mockArea }, state: restoredState, save: () => {}, syncEditorPreview: () => {} },
            "Referências"
        );
        assert.ok(mockArea.innerHTML.includes("KISHIMOTO, Tizuko Morchida"), "Aba Referências no Editor deve exibir a lista NBR 6023 gerada na Fase 1/2");

        console.log("[PASS] Audit-04: Orçamento MPL 35p (Intro 3p / 6.900 chars), Matriz+TSAC no WritingAgent, persistência pós-reload e Referências no Editor validados.");
    }

    // -------------------------------------------------------------------------
    // AUDIT-05: Paginação A4 ABNT no Preview do Editor (fim do bloco único)
    // -------------------------------------------------------------------------
    {
        const samplePara =
            "A educação infantil constitui a base fundamental sobre a qual se constrói todo o percurso formativo do ser humano, " +
            "exigindo dos profissionais da pedagogia um olhar atento, sensível e fundamentado cientificamente sobre as múltiplas dimensões " +
            "do desenvolvimento infantil, integrando ludicidade, mediação docente e inclusão escolar no cotidiano educativo. ";
        const intro11Paras = Array.from({ length: 11 }, (_, i) => `${samplePara}${samplePara}Parágrafo ${i + 1}.`).join('\n\n');
        assert.ok(intro11Paras.length >= 6800, `Texto de amostra deve ter >= 6.800 chars (obtido: ${intro11Paras.length})`);

        const introStart = AcademicEngine.getSectionStartPage(
            "1 INTRODUÇÃO: contexto e relevância da pesquisa",
            "1 INTRODUÇÃO: contexto e relevância da pesquisa\n2 FUNDAMENTOS TEÓRICOS\n3 CONCLUSÃO\nREFERÊNCIAS",
            39
        );
        assert.equal(introStart.isNumbered, true);
        assert.equal(introStart.pageNumber, 1);

        const pages = AcademicEngine.paginateSectionText(intro11Paras, {
            docFont: 'Arial',
            hasHeadingOnFirstPage: true,
            startPageNumber: introStart.pageNumber
        });
        assert.ok(pages.length >= 3 && pages.length <= 5, `Introdução ~7.2k chars deve gerar entre 3 e 5 folhas A4 (gerou ${pages.length})`);
        pages.forEach((pg, idx) => {
            assert.equal(pg.pageIndex, idx);
            assert.equal(pg.pageNumber, idx + 1, `Folha ${idx + 1} deve receber numeração ABNT sequencial`);
            assert.ok(pg.paragraphs.length >= 1, `Folha ${idx + 1} não pode ficar vazia`);
        });
        const rebuilt = pages.map((p) => p.paragraphs.join(' ')).join(' ').replace(/\s+/g, ' ').trim();
        const originalNorm = intro11Paras.replace(/\s+/g, ' ').trim();
        assert.equal(rebuilt, originalNorm, "Paginação A4 não pode perder nem truncar nenhuma palavra do texto original");

        // Bloco gigante sem quebras de linha também deve fatiar em múltiplas folhas
        const singleGiantPara = Array.from({ length: 10 }, (_, i) => `${samplePara}Trecho ${i + 1}.`).join(' ');
        const giantPages = AcademicEngine.paginateSectionText(singleGiantPara, {
            docFont: 'Arial',
            hasHeadingOnFirstPage: true,
            startPageNumber: 1
        });
        assert.ok(giantPages.length >= 2, `Parágrafo único gigante também deve fatiar em múltiplas folhas (gerou ${giantPages.length})`);

        // Pré-textuais não imprimem número ABNT; Referências imprime P+1
        const capaStart = AcademicEngine.getSectionStartPage('Capa', '', 39);
        assert.equal(capaStart.isNumbered, false);
        assert.equal(capaStart.pageNumber, null);
        const refStart = AcademicEngine.getSectionStartPage('Referências', '', 39);
        assert.equal(refStart.isNumbered, true);
        assert.equal(refStart.pageNumber, 40);

        console.log(`[PASS] Audit-05: Paginação A4 ABNT validada (${pages.length} folhas sequenciais, 0 palavras perdidas, numeração pré/textual e Referências corretas).`);
    }

    console.log("FULL_PIPELINE_E2E_AUDIT_OK");
}

runAuditSuite().catch((err) => {
    console.error("[FAIL] Audit Suite:", err);
    process.exit(1);
});
