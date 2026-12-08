import assert from "node:assert/strict";
import {
    COURSE_MIN_LENGTH_MESSAGE,
    MIN_COURSE_TRIMMED_LENGTH,
    canAdvanceWithValidatedSummary,
    captureBaseConfirmationSnapshot,
    confirmSelectedOptionFromEdithe10,
    createEmptyEditheLink,
    evaluateEditheLink,
    executeSummaryStructurePipeline,
    isCourseLengthValid,
    isCourseSynchronizedWithConfirmation,
    reconcileRestoredEditheState,
    resolveEffectiveAcademicCourse,
    restoreConfirmedCourseInline,
    selectProvisionalOptionFromEdithe10,
    type AppPipelineStateSlice
} from "./src/logic/EditheMatrixBridge.js";
import {
    EditheAgent,
    clearValidatedCourseCache,
    type EditheConsolidatedBase,
    type EditheRecordItem,
    type EditheResearchOption,
    type EditheSessionState
} from "./src/services/EditheAgent.js";
import { EditheJourneyUI } from "./src/ui/EditheJourneyUI.js";
import { BibliographicRagClient } from "./src/services/BibliographicRagClient.js";
import { App } from "./index.js";

// ============================================================================
// DOM MÍNIMO DETERMINÍSTICO PARA INSTANCIAÇÃO REAL DA CLASSE App (index.tsx)
// ============================================================================

class FakeClassList {
    private set = new Set<string>();
    constructor(private owner: FakeElement) {}
    private sync() {
        this.owner.className = Array.from(this.set).join(" ");
    }
    public setFromClassName(cls: string) {
        this.set = new Set(cls.split(/\s+/).filter(Boolean));
    }
    public add(...tokens: string[]) {
        tokens.forEach(t => {
            if (t) this.set.add(t);
        });
        this.sync();
    }
    public remove(...tokens: string[]) {
        tokens.forEach(t => this.set.delete(t));
        this.sync();
    }
    public toggle(token: string, force?: boolean): boolean {
        const shouldHave = force !== undefined ? force : !this.set.has(token);
        if (shouldHave) this.set.add(token);
        else this.set.delete(token);
        this.sync();
        return shouldHave;
    }
    public contains(token: string): boolean {
        return this.set.has(token);
    }
}

class FakeElement {
    public id: string;
    public tagName: string;
    public value: string = "";
    public checked: boolean = false;
    public disabled: boolean = false;
    public title: string = "";
    public innerText: string = "";
    public textContent: string = "";
    public innerHTML: string = "";
    public style: Record<string, any> = { display: "block" };
    public children: FakeElement[] = [];
    public onclick: ((e?: any) => any) | null = null;
    public oninput: ((e?: any) => any) | null = null;
    public onchange: ((e?: any) => any) | null = null;
    public onkeydown: ((e?: any) => any) | null = null;
    public onfocus: ((e?: any) => any) | null = null;
    public focused: boolean = false;
    private _className: string = "";
    public classList: FakeClassList;
    private listeners = new Map<string, Array<(e: any) => any>>();
    private attrs = new Map<string, string>();

    constructor(id: string = "", tagName: string = "DIV") {
        this.id = id;
        this.tagName = tagName.toUpperCase();
        this.classList = new FakeClassList(this);
    }

    get className(): string {
        return this._className;
    }
    set className(val: string) {
        this._className = String(val || "");
        this.classList.setFromClassName(this._className);
    }

    public addEventListener(type: string, fn: (e: any) => any) {
        const arr = this.listeners.get(type) || [];
        arr.push(fn);
        this.listeners.set(type, arr);
    }

    public dispatchEvent(type: string, payload: Record<string, any> = {}) {
        let defaultPrevented = false;
        const evt = {
            type,
            target: this,
            preventDefault() {
                defaultPrevented = true;
            },
            ...payload
        };
        const arr = this.listeners.get(type) || [];
        for (const fn of arr) {
            fn(evt);
        }
        if (type === "keydown" && typeof this.onkeydown === "function") {
            this.onkeydown(evt);
        }
        return !defaultPrevented;
    }

    public focus() {
        this.focused = true;
    }

    public appendChild(child: FakeElement) {
        this.children.push(child);
        return child;
    }

    public setAttribute(k: string, v: string) {
        this.attrs.set(k, v);
    }

    public getAttribute(k: string): string | null {
        return this.attrs.has(k) ? (this.attrs.get(k) as string) : null;
    }

    public querySelector(): FakeElement | null {
        return null;
    }

    public querySelectorAll(): FakeElement[] {
        return [];
    }

    public closest(): FakeElement | null {
        return null;
    }

    public scrollIntoView() {}
}

function installFakeDomEnvironment() {
    const elementsById = new Map<string, FakeElement>();
    const selectorElements = new Map<string, FakeElement>([
        [".ws-brand", new FakeElement("ws-brand", "DIV")],
        [".ed-sidebar", new FakeElement("ed-sidebar", "DIV")],
        [".nav-item--intro", new FakeElement("nav-intro", "DIV")],
        [".nav-item--conclusion", new FakeElement("nav-conc", "DIV")],
        [".ed-right", new FakeElement("ed-right", "DIV")],
        [".workspace-header", new FakeElement("workspace-header", "HEADER")],
        [".home-left-col", new FakeElement("home-left-col", "ASIDE")]
    ]);

    const knownIds = [
        "doc-font-select",
        "course-field",
        "theme-field",
        "page-slider",
        "pg-count",
        "stat-words",
        "theme-semaphore",
        "semaphore-msg",
        "document-preview",
        "modal-ideas",
        "ideas-list",
        "ws-clock",
        "btn-gen-sumario",
        "audit-feedback-box",
        "btn-ideas-deep",
        "close-ideas",
        "btn-organize",
        "btn-print",
        "btn-nav-editor",
        "btn-nav-settings",
        "audit-intro",
        "audit-conc",
        "audit-dev",
        "audit-list-container",
        "btn-manage-structure",
        "modal-structure",
        "close-structure",
        "str-list-container",
        "btn-add-custom",
        "custom-page-name",
        "lib-project-name",
        "btn-lib-save",
        "lib-projects-list",
        "view-home",
        "view-editor",
        "view-settings",
        "ed-nav-static-top",
        "ed-nav-chapters",
        "ed-mode-switch",
        "ed-mode-box",
        "ed-mode-label",
        "ed-current-topic",
        "ed-area-dynamic",
        "ed-preview-a4",
        "ed-stat-words",
        "ed-textual-toggle",
        "ed-textual-container",
        "ed-tabs-placeholder",
        "ed-toolbar-default",
        "resizer-left",
        "resizer-right",
        "mpl-version-stamp",
        "pv-zoom-in",
        "pv-zoom-out",
        "pv-zoom-level",
        "pv-prev",
        "pv-next",
        "pv-fullscreen",
        "card-identity",
        "card-theme",
        "card-volume",
        "box-execute",
        "card-backup",
        "identity-inline-alert",
        "home-right-sidebar",
        "tab-right-audit",
        "tab-right-suporte",
        "tab-right-acoes",
        "icon-edithe-lock",
        "right-pane-audit",
        "right-pane-edithe",
        "home-resizer-left",
        "home-resizer-right",
        "edge-tab-left",
        "edge-tab-right",
        "edge-tab-left-icon",
        "edge-tab-right-icon",
        "alfa-fab-root",
        "alfa-fab-btn",
        "alfa-fab-menu",
        "fab-toggle-header",
        "fab-toggle-left",
        "fab-toggle-right",
        "fab-normal-screen",
        "fab-go-editor",
        "fab-export-pdf",
        "fab-reset-app",
        "fab-state-header",
        "fab-state-left",
        "fab-state-right",
        "ed-textarea"
    ];

    for (const id of knownIds) {
        const tag = id.includes("field") || id.includes("slider") || id.includes("switch")
            ? "INPUT"
            : id.startsWith("btn-") || id.startsWith("tab-")
              ? "BUTTON"
              : "DIV";
        const el = new FakeElement(id, tag);
        if (id === "identity-inline-alert" || id === "audit-feedback-box") {
            el.style.display = "none";
        }
        if (id === "page-slider") {
            el.value = "22";
        }
        if (id === "doc-font-select") {
            el.value = "Arial";
        }
        elementsById.set(id, el);
    }

    const storageMap = new Map<string, string>();
    const fakeLocalStorage = {
        getItem: (k: string) => (storageMap.has(k) ? (storageMap.get(k) as string) : null),
        setItem: (k: string, v: string) => {
            storageMap.set(k, String(v));
        },
        removeItem: (k: string) => {
            storageMap.delete(k);
        },
        clear: () => {
            storageMap.clear();
        }
    };

    const fakeDocument: any = {
        body: new FakeElement("body", "BODY"),
        documentElement: new FakeElement("html", "HTML"),
        getElementById(id: string) {
            return elementsById.get(id) || null;
        },
        querySelector(sel: string) {
            return selectorElements.get(sel) || null;
        },
        querySelectorAll() {
            return [];
        },
        createElement(tag: string) {
            return new FakeElement("", tag);
        },
        addEventListener() {}
    };

    const fakeWindow: any = {
        __editorAlfaBooted: true,
        localStorage: fakeLocalStorage,
        document: fakeDocument,
        scrollTo() {},
        print() {},
        addEventListener() {}
    };

    (globalThis as any).window = fakeWindow;
    (globalThis as any).document = fakeDocument;
    (globalThis as any).localStorage = fakeLocalStorage;

    return { elementsById, fakeLocalStorage };
}

// ============================================================================
// AUXILIARES DE FIXTURE METODOLÓGICA PARA OS TESTES
// ============================================================================

const VALID_THEME_TITLE =
    "Sistemas Distribuídos em Nuvem: tolerância a falhas em microsserviços"; // 69 chars, possui ':'

function buildCompleteConfirmedSession(course: string): {
    session: EditheSessionState;
    options10: EditheResearchOption[];
} {
    const rawCourse = course;
    const cleanCourse = course.trim();
    const base: EditheConsolidatedBase = {
        contextoAcademico: cleanCourse,
        nivelETipo: "Graduação · TCC (Monografia)",
        temaDelimitado: VALID_THEME_TITLE,
        problemaPesquisa:
            "Como mecanismos de resiliência reduzem indisponibilidade em arquiteturas de microsserviços em nuvem?",
        objetivoGeral:
            "Analisar mecanismos de tolerância a falhas aplicáveis a arquiteturas de microsserviços em nuvem.",
        objetivosEspecificos: [
            "Descrever os principais padrões arquiteturais de resiliência em sistemas distribuídos.",
            "Identificar modos recorrentes de falha em comunicação síncrona entre microsserviços.",
            "Avaliar práticas de observabilidade e recuperação automática na mitigação de indisponibilidade."
        ],
        condicoesRestricoes: "Revisão bibliográfica de 22 páginas.",
        pendenciasVerificacao: "Nenhuma pendência aberta."
    };

    const records: EditheRecordItem[] = [
        {
            item: "Contexto acadêmico",
            textoOriginal: rawCourse,
            propostaEdithe: `Curso validado: ${cleanCourse}`,
            confirmadoAluno: cleanCourse,
            proposta: cleanCourse,
            situacao: "Confirmado pelo aluno"
        },
        {
            item: "Problema de pesquisa",
            textoOriginal: base.problemaPesquisa,
            propostaEdithe: base.problemaPesquisa,
            confirmadoAluno: base.problemaPesquisa,
            proposta: base.problemaPesquisa,
            situacao: "Confirmado pelo aluno"
        },
        {
            item: "Objetivo geral",
            textoOriginal: base.objetivoGeral,
            propostaEdithe: base.objetivoGeral,
            confirmadoAluno: base.objetivoGeral,
            proposta: base.objetivoGeral,
            situacao: "Confirmado pelo aluno"
        },
        {
            item: "Objetivos específicos",
            textoOriginal: base.objetivosEspecificos.join("; "),
            propostaEdithe: base.objetivosEspecificos.join("; "),
            confirmadoAluno: JSON.stringify(base.objetivosEspecificos),
            proposta: base.objetivosEspecificos.join("; "),
            situacao: "Confirmado pelo aluno"
        }
    ];

    const session = EditheAgent.createInitialState(rawCourse);
    session.startedForCourse = cleanCourse;
    session.initialCourseVerified = true;
    session.currentStep = "CONFIRMED";
    session.baseConfirmedByStudent = true;
    session.pendingVerification = null;
    session.consolidatedBase = base;
    session.records = records;
    session.messages = [
        {
            role: "user",
            text: rawCourse,
            timestamp: "10:00"
        },
        {
            role: "edithe",
            text: "Base confirmada com sucesso.",
            timestamp: "10:01"
        }
    ];

    // Constrói 10 opções válidas vinculadas ao fingerprint da base
    const tempState = {
        course: rawCourse,
        theme: "",
        editheSession: session,
        editheLink: createEmptyEditheLink()
    };
    const baseSnap = captureBaseConfirmationSnapshot({
        session,
        currentCourse: rawCourse,
        previousLink: tempState.editheLink
    });
    const originFp = baseSnap.confirmedBaseFingerprint!;

    const options10: EditheResearchOption[] = Array.from({ length: 10 }, (_, idx) => {
        const id = `OPT-${String(idx + 1).padStart(2, "0")}`;
        const titulo =
            idx === 0
                ? VALID_THEME_TITLE
                : `Arquitetura de Microsserviços Resiliente ${idx + 1}: padrões de recuperação`;
        return {
            id,
            titulo,
            descricaoVariacao: `Recorte ${id} derivado do Tema-E`,
            enfoqueVariacao: `Recorte ${id} derivado do Tema-E`,
            problema: base.problemaPesquisa,
            objetivoGeral: base.objetivoGeral,
            objetivosEspecificos: [...base.objetivosEspecificos],
            originBaseFingerprint: originFp,
            originThemesFingerprint: `tfp-${cleanCourse.toLowerCase()}`,
            preservaElementosOriginais: true
        };
    });

    session.generatedThemes10 = options10;
    return { session, options10 };
}

function createCountingPipelineDeps() {
    const counters = {
        searchCalls: 0,
        generateMatrizCalls: 0,
        auditMatrizCalls: 0,
        nameStructureCalls: 0,
        allocateCitationsCalls: 0,
        lastSearchCourse: "",
        lastGeneratedMatrizCourse: "",
        lastAuditedCourse: ""
    };

    const deps = {
        searchAgent: {
            async mockCollectCitations(_theme: string, course: string) {
                counters.searchCalls += 1;
                counters.lastSearchCourse = course;
                return [];
            }
        },
        ai: {
            async generateMatriz(course: string, theme: string) {
                counters.generateMatrizCalls += 1;
                counters.lastGeneratedMatrizCourse = course;
                return {
                    tema: theme,
                    problema: `Problema gerado para ${course}`,
                    objetivo_geral: `Objetivo geral gerado para ${course}`,
                    objetivos_especificos: [
                        "Objetivo específico 1",
                        "Objetivo específico 2",
                        "Objetivo específico 3"
                    ]
                };
            },
            async nameStructure() {
                counters.nameStructureCalls += 1;
                return [
                    "1 INTRODUÇÃO",
                    "2 FUNDAMENTAÇÃO DE SISTEMAS DISTRIBUÍDOS",
                    "2.1 PADRÕES DE RESILIÊNCIA",
                    "3 FALHAS EM COMUNICAÇÃO SÍNCRONA",
                    "3.1 DIAGNÓSTICO DE LATÊNCIA E TIMEOUT",
                    "4 OBSERVABILIDADE E RECUPERAÇÃO AUTOMÁTICA",
                    "4.1 CIRCUIT BREAKER E RETRY",
                    "5 CONSIDERAÇÕES FINAIS",
                    "REFERÊNCIAS"
                ].join("\n");
            }
        },
        fiscalAgent: {
            async auditMatriz(_matriz: any, course: string) {
                counters.auditMatrizCalls += 1;
                counters.lastAuditedCourse = course;
                return {
                    status: "APROVADO",
                    score: 96,
                    feedback: "Matriz coerente com curso e tema."
                };
            }
        },
        orchestratorFactory: () => ({
            async allocateCitations() {
                counters.allocateCitationsCalls += 1;
                return {
                    sectionsAllocation: {},
                    abntReferencesNbr6023: []
                };
            }
        })
    };

    return { counters, deps };
}

async function runAf1Div001Suite() {
    const results: Array<{ item: string; passed: boolean; detail: string }> = [];

    // ========================================================================
    // ITEM 1: Tabela-verdade exata da regra única de Curso válido
    // ========================================================================
    {
        assert.equal(MIN_COURSE_TRIMMED_LENGTH, 2);
        assert.equal(
            COURSE_MIN_LENGTH_MESSAGE,
            "Informe o curso ou a disciplina com pelo menos dois caracteres."
        );

        const truthTable: Array<{ label: string; input: string | null | undefined; expected: boolean }> = [
            { label: "Campo vazio", input: "", expected: false },
            { label: "Somente espaços", input: "    ", expected: false },
            { label: "“A” (1 caractere)", input: "A", expected: false },
            { label: "“T” (1 caractere — print do usuário)", input: "T", expected: false },
            { label: "Uma letra cercada de espaços (“ A ”)", input: " A ", expected: false },
            { label: "Uma letra cercada de espaços (“ T ”)", input: " T ", expected: false },
            { label: "Uma letra seguida de dois espaços (“A  ” — 3 brutos, 1 útil)", input: "A  ", expected: false },
            { label: "Nulo / indefinido", input: null, expected: false },
            { label: "“TI” (2 caracteres)", input: "TI", expected: true },
            { label: "“IA” (2 caracteres)", input: "IA", expected: true },
            { label: "“ TI ” (válido após trim das extremidades)", input: " TI ", expected: true },
            { label: "“Pedagogia”", input: "Pedagogia", expected: true }
        ];

        for (const row of truthTable) {
            assert.equal(
                isCourseLengthValid(row.input),
                row.expected,
                `Falha na tabela-verdade para ${row.label} (${JSON.stringify(row.input)})`
            );
        }

        results.push({
            item: "ITEM-1 (Tabela-verdade exata)",
            passed: true,
            detail: "10/10 entradas da tabela-verdade validadas por isCourseLengthValid (trim().length >= 2)."
        });
    }

    // ========================================================================
    // ITEM 2 & ITEM 3: Consistência entre botão, Enter, createInitialState,
    // reinício da sessão, geração de opções temáticas e App.update, com
    // bloqueio pré-IA, mensagem clara e preservação do texto digitado
    // ========================================================================
    {
        const { elementsById } = installFakeDomEnvironment();
        const app = new App();

        let editheTurnAiCalls = 0;
        let gen10InternalCalls = 0;
        let ragSearchCalls = 0;

        (app.editheAgent as any).ai = {
            models: {
                async generateContent() {
                    editheTurnAiCalls += 1;
                    return {
                        text: JSON.stringify({
                            reply: "Turno mockado",
                            simulatedAction: "Nenhuma",
                            currentStep: "B",
                            stepLabel: "02 · Partida",
                            pathwayBadge: "Ativa",
                            centralHeadline: "Qual é seu tema inicial?",
                            centralHelper: "Conte sua ideia.",
                            verificationIssueType: "nenhum",
                            uiMode: "text_field",
                            quickOptions: [],
                            baseConfirmedByStudent: false,
                            records: [
                                {
                                    item: "Contexto acadêmico",
                                    textoOriginal: app.state.course,
                                    propostaEdithe: app.state.course.trim(),
                                    confirmadoAluno: app.state.course.trim(),
                                    situacao: "Confirmado pelo aluno"
                                }
                            ]
                        })
                    };
                }
            }
        };

        const origSearchTemaE = BibliographicRagClient.searchTemaE;
        (BibliographicRagClient as any).searchTemaE = async () => {
            ragSearchCalls += 1;
            return { validatedWorks: [], citationCards: [] };
        };

        try {
            const invalidInputs = ["", "   ", "A", "T", " A ", " T ", "A  "];
            const courseInput = elementsById.get("course-field")!;
            const inlineAlert = elementsById.get("identity-inline-alert")!;
            const btnIdeasDeep = elementsById.get("btn-ideas-deep")!;
            const btnMain = elementsById.get("btn-gen-sumario")!;
            const themeInput = elementsById.get("theme-field")!;

            themeInput.value = VALID_THEME_TITLE;
            themeInput.oninput?.();

            for (const badCourse of invalidInputs) {
                // 2.a createInitialState
                const initSess = EditheAgent.createInitialState(badCourse);
                assert.equal(initSess.startedForCourse, "", `createInitialState deve rejeitar ${JSON.stringify(badCourse)}`);
                assert.equal(initSess.records.length, 0);

                // 2.b Digitação do aluno + App.update (#btn-gen-sumario)
                courseInput.value = badCourse;
                courseInput.oninput?.();
                assert.equal(app.state.course, badCourse, "Texto digitado deve ser preservado integralmente");
                assert.equal(
                    btnMain.disabled,
                    true,
                    `#btn-gen-sumario deve permanecer desabilitado para ${JSON.stringify(badCourse)} (inclusive "A  ")`
                );

                // 2.c Clique no botão inicial da Edithe (#btn-ideas-deep)
                courseInput.focused = false;
                btnIdeasDeep.onclick?.();
                assert.equal(inlineAlert.style.display, "block");
                assert.equal(inlineAlert.innerText, COURSE_MIN_LENGTH_MESSAGE);
                assert.equal(app.state.course, badCourse, "Botão inicial não pode apagar o que foi digitado");
                assert.equal(courseInput.value, badCourse);
                assert.equal(courseInput.focused, true);
                assert.equal(editheTurnAiCalls, 0, "0 chamadas de IA ao clicar com Curso inválido");

                // 2.d Atalho Enter durante editing_identity
                inlineAlert.style.display = "none";
                inlineAlert.innerText = "";
                app.setFocusPhase("editing_identity");
                courseInput.dispatchEvent("keydown", { key: "Enter" });
                assert.equal(inlineAlert.style.display, "block");
                assert.equal(inlineAlert.innerText, COURSE_MIN_LENGTH_MESSAGE);
                assert.equal(app.state.course, badCourse, "Atalho Enter não pode apagar o que foi digitado");
                assert.equal(editheTurnAiCalls, 0, "0 chamadas de IA ao pressionar Enter com Curso inválido");

                // 2.e Chamada direta a startEditheJourney()
                inlineAlert.style.display = "none";
                app.startEditheJourney();
                assert.equal(inlineAlert.style.display, "block");
                assert.equal(inlineAlert.innerText, COURSE_MIN_LENGTH_MESSAGE);
                assert.equal(editheTurnAiCalls, 0);

                // 2.f Reinício da sessão Edithe (resetEditheSession)
                app.resetEditheSession();
                assert.equal(app.state.editheSession.startedForCourse, "");
                assert.equal(app.state.editheSession.records.length, 0);
                assert.equal(app.state.course, badCourse, "resetEditheSession deve preservar o valor do campo");
                assert.equal(editheTurnAiCalls, 0, "0 chamadas de IA no reset com Curso inválido");

                // 2.g Chamada interna direta a processStudentTurn com isInitialCourseEntry=true
                await assert.rejects(
                    () =>
                        app.editheAgent.processStudentTurn(
                            EditheAgent.createInitialState(""),
                            badCourse,
                            undefined,
                            { isInitialCourseEntry: true }
                        ),
                    new RegExp(COURSE_MIN_LENGTH_MESSAGE)
                );
                assert.equal(editheTurnAiCalls, 0);

                // 2.h Geração das opções temáticas (UI + chamada interna direta generateTenThemesFromBase)
                const { session: confirmedSess } = buildCompleteConfirmedSession("Pedagogia");
                app.state.editheSession = confirmedSess;
                app.state.course = badCourse;

                EditheJourneyUI.renderRightHub(app, false);
                assert.ok(
                    elementsById.get("right-pane-edithe")!.innerHTML.includes('id="eh-act-gen10" disabled'),
                    `Botão eh-act-gen10 deve ficar desabilitado para ${JSON.stringify(badCourse)}`
                );

                await app.handleGenerate10ThemesFromEdithe("central");
                assert.equal(app.editheError, COURSE_MIN_LENGTH_MESSAGE);
                assert.equal(inlineAlert.style.display, "block");
                assert.equal(inlineAlert.innerText, COURSE_MIN_LENGTH_MESSAGE);
                assert.equal(app.state.course, badCourse);
                assert.equal(ragSearchCalls, 0, "0 buscas RAG com Curso inválido");
                assert.equal(editheTurnAiCalls, 0, "0 chamadas de IA com Curso inválido");

                await assert.rejects(
                    async () => {
                        gen10InternalCalls += 1;
                        return app.editheAgent.generateTenThemesFromBase(
                            badCourse,
                            confirmedSess.consolidatedBase,
                            confirmedSess.records
                        );
                    },
                    new RegExp(COURSE_MIN_LENGTH_MESSAGE),
                    `generateTenThemesFromBase interno deve bloquear ${JSON.stringify(badCourse)} sem fallback para 'Graduação'`
                );
                assert.equal(editheTurnAiCalls, 0, "0 chamadas de IA na rejeição interna de generateTenThemesFromBase");
            }
            assert.equal(gen10InternalCalls, invalidInputs.length);
        } finally {
            (BibliographicRagClient as any).searchTemaE = origSearchTemaE;
        }

        results.push({
            item: "ITEM-2 & ITEM-3 (Consistência entre 7 pontos + bloqueio pré-IA + mensagem + preservação)",
            passed: true,
            detail:
                "Todos os 5 formatos inválidos (incluindo 'A  ' e ' A ') foram bloqueados de modo idêntico em botão, Enter, startEditheJourney, createInitialState, resetEditheSession, geração de temas (UI e interna) e App.update, com 0 chamadas à IA/RAG e texto preservado."
        });
    }

    // ========================================================================
    // ITEM 4: Aplicação da mesma regra na rota direta (CAMINHO_DIRETO) dentro
    // do pipeline, inclusive quando acionado diretamente
    // ========================================================================
    {
        const invalidDirectCourses = ["", "   ", "A", "T", " A ", " T ", "A  "];
        for (const badCourse of invalidDirectCourses) {
            const { counters, deps } = createCountingPipelineDeps();
            const state: AppPipelineStateSlice = {
                course: badCourse,
                theme: VALID_THEME_TITLE,
                pages: 22,
                sumario: "",
                sumarioReady: false,
                auditResult: null,
                structureValidated: false,
                editorContent: {},
                editheSession: EditheAgent.createInitialState(""),
                editheLink: createEmptyEditheLink(),
                matrizAtiva: null,
                matrizOrigem: null,
                matrizRastreabilidadeEdithe: null
            };

            const evalDirect = evaluateEditheLink(state);
            assert.equal(evalDirect.mode, "CAMINHO_DIRETO");

            const result = await executeSummaryStructurePipeline(state, deps);
            assert.equal(result.outcome, "INVALID_COURSE");
            if (result.outcome === "INVALID_COURSE") {
                assert.equal(result.mode, "CAMINHO_DIRETO");
                assert.equal(result.message, COURSE_MIN_LENGTH_MESSAGE);
            }
            assert.equal(state.course, badCourse, "Pipeline não deve apagar o curso digitado");
            assert.equal(state.sumarioReady, false);
            assert.equal(state.structureValidated, false);
            assert.equal(counters.searchCalls, 0);
            assert.equal(counters.generateMatrizCalls, 0);
            assert.equal(counters.auditMatrizCalls, 0);
            assert.equal(counters.nameStructureCalls, 0);
            assert.equal(counters.allocateCitationsCalls, 0);
        }

        results.push({
            item: "ITEM-4 (Revalidação no CAMINHO_DIRETO do pipeline)",
            passed: true,
            detail:
                "executeSummaryStructurePipeline bloqueou '', '   ', 'A', ' A ' e 'A  ' em CAMINHO_DIRETO com outcome=INVALID_COURSE e 0 chamadas a SearchAgent, GenesisAI e FiscalAgent."
        });
    }

    // ========================================================================
    // ITEM 5: Aceitação de "TI", "IA" e " TI " do Módulo 1 até a conclusão
    // da etapa de Sumário (com preservação literal da Camada 1 textoOriginal)
    // ========================================================================
    {
        const { elementsById } = installFakeDomEnvironment();
        const app = new App();
        const validShortCourses = ["TI", "IA", " TI ", "Pedagogia"];

        for (const validCourse of validShortCourses) {
            // 5.a createInitialState preserva Camada 1 literal (incluindo espaços em " TI ")
            const initial = EditheAgent.createInitialState(validCourse);
            assert.equal(initial.startedForCourse, validCourse.trim());
            assert.equal(initial.records.length, 1);
            assert.equal(
                initial.records[0].textoOriginal,
                validCourse,
                "Camada 1 (textoOriginal) deve preservar exatamente o que o aluno digitou sem apagar espaços externos"
            );
            assert.equal(initial.records[0].proposta, validCourse.trim());

            // 5.b Bloqueio de #theme-field sem preenchimento manual + habilitação de #btn-gen-sumario somente após aceite definitivo na EDITHE
            const courseInput = elementsById.get("course-field")!;
            const themeInput = elementsById.get("theme-field")!;
            const btnMain = elementsById.get("btn-gen-sumario")!;

            courseInput.value = validCourse;
            courseInput.oninput?.();
            themeInput.value = VALID_THEME_TITLE;
            themeInput.oninput?.();

            assert.equal(app.state.course, validCourse, "O campo Curso deve preservar o texto digitado");
            assert.equal(
                btnMain.disabled,
                true,
                `#btn-gen-sumario NÃO pode habilitar via edição manual em #theme-field no MVP (${JSON.stringify(validCourse)})`
            );

            // 5.c Fluxo completo EDITHE_SINCRONIZADO até conclusão do Sumário
            const { session } = buildCompleteConfirmedSession(validCourse);
            const stateSync: AppPipelineStateSlice = {
                course: validCourse,
                theme: "",
                pages: 22,
                sumario: "",
                sumarioReady: false,
                auditResult: null,
                structureValidated: false,
                editorContent: {},
                editheSession: session,
                editheLink: createEmptyEditheLink(),
                matrizAtiva: null,
                matrizOrigem: null,
                matrizRastreabilidadeEdithe: null
            };
            stateSync.editheLink = captureBaseConfirmationSnapshot({
                session: stateSync.editheSession,
                currentCourse: validCourse,
                previousLink: stateSync.editheLink
            });
            selectProvisionalOptionFromEdithe10(stateSync, "OPT-01");
            const confirmedEval = confirmSelectedOptionFromEdithe10(stateSync, "OPT-01", { declarationChecked: true });
            assert.equal(confirmedEval.mode, "EDITHE_SINCRONIZADO");
            assert.equal(confirmedEval.isSynchronized, true);
            assert.equal(
                stateSync.editheSession.records[0].textoOriginal,
                validCourse,
                "Camada 1 original preservada durante toda a confirmação"
            );

            const { counters: syncCounters, deps: syncDeps } = createCountingPipelineDeps();
            const syncRes = await executeSummaryStructurePipeline(stateSync, syncDeps);
            assert.equal(syncRes.outcome, "SUCCESS");
            assert.equal(syncCounters.generateMatrizCalls, 0, "EDITHE_SINCRONIZADO não chama generateMatriz");
            assert.equal(syncCounters.auditMatrizCalls, 1);
            assert.equal(syncCounters.nameStructureCalls, 1);
            assert.equal(stateSync.sumarioReady, true);
            assert.equal(stateSync.structureValidated, true);
            assert.equal(canAdvanceWithValidatedSummary(stateSync), true);

            // 5.d Fluxo completo CAMINHO_DIRETO até conclusão do Sumário
            const stateDirect: AppPipelineStateSlice = {
                course: validCourse,
                theme: VALID_THEME_TITLE,
                pages: 22,
                sumario: "",
                sumarioReady: false,
                auditResult: null,
                structureValidated: false,
                editorContent: {},
                editheSession: EditheAgent.createInitialState(""),
                editheLink: createEmptyEditheLink(),
                matrizAtiva: null,
                matrizOrigem: null,
                matrizRastreabilidadeEdithe: null
            };
            const { counters: directCounters, deps: directDeps } = createCountingPipelineDeps();
            const directRes = await executeSummaryStructurePipeline(stateDirect, directDeps);
            assert.equal(directRes.outcome, "SUCCESS");
            assert.equal(directCounters.generateMatrizCalls, 1);
            assert.equal(directCounters.auditMatrizCalls, 1);
            assert.equal(directCounters.nameStructureCalls, 1);
            assert.equal(canAdvanceWithValidatedSummary(stateDirect), true);
        }

        results.push({
            item: "ITEM-5 (Aceitação ponta a ponta de 'TI', 'IA', ' TI ' e 'Pedagogia')",
            passed: true,
            detail:
                "'TI', 'IA', ' TI ' e 'Pedagogia' aprovados desde M1/Edithe até App.update e conclusão do Sumário (EDITHE_SINCRONIZADO e CAMINHO_DIRETO), preservando Camada 1 original."
        });
    }

    // ========================================================================
    // ITEM 6: Preservação dos bloqueios existentes (tema inválido, revisão
    // pendente, divergência com Curso confirmado e política restrita de TESTE)
    // ========================================================================
    {
        const { elementsById } = installFakeDomEnvironment();
        const app = new App();
        const courseInput = elementsById.get("course-field")!;
        const themeInput = elementsById.get("theme-field")!;
        const btnMain = elementsById.get("btn-gen-sumario")!;

        courseInput.value = "TI";
        courseInput.oninput?.();

        // 6.a Tema inválido continua desabilitando #btn-gen-sumario mesmo com Curso válido ("TI")
        const invalidThemes = [
            "Curto: subtema", // < 34
            "Tema valido em tamanho porem sem dois pontos separando o subtema exigido", // sem ':'
            "A".repeat(45) + ": " + "B".repeat(45) // > 84
        ];
        for (const badTheme of invalidThemes) {
            themeInput.value = badTheme;
            themeInput.oninput?.();
            assert.equal(
                btnMain.disabled,
                true,
                `Curso válido ("TI") isoladamente NÃO pode habilitar sumário quando tema é inválido (${badTheme.length} chars)`
            );
        }

        // 6.b Seleção provisória sem confirmação final continua bloqueando com OPCAO_NAO_CONFIRMADA
        const { session: sessProv } = buildCompleteConfirmedSession("TI");
        const stateProv: AppPipelineStateSlice = {
            course: "TI",
            theme: VALID_THEME_TITLE,
            pages: 22,
            sumario: "",
            sumarioReady: false,
            auditResult: null,
            structureValidated: false,
            editorContent: {},
            editheSession: sessProv,
            editheLink: createEmptyEditheLink()
        };
        stateProv.editheLink = captureBaseConfirmationSnapshot({
            session: stateProv.editheSession,
            currentCourse: "TI",
            previousLink: stateProv.editheLink
        });
        const provEval = selectProvisionalOptionFromEdithe10(stateProv, "OPT-01");
        assert.equal(provEval.mode, "EDITHE_REVISAO");
        assert.ok(provEval.pendingReasons.includes("OPCAO_NAO_CONFIRMADA"));
        const { counters: provCounters, deps: provDeps } = createCountingPipelineDeps();
        const provRes = await executeSummaryStructurePipeline(stateProv, provDeps);
        assert.equal(provRes.outcome, "BLOCKED_FOR_REVIEW");
        assert.equal(provCounters.nameStructureCalls, 0);

        // 6.c Curso válido porém DIVERGENTE do Curso confirmado ("Pedagogia" -> "TI") continua retido
        const { session: sessDiv } = buildCompleteConfirmedSession("Pedagogia");
        const stateDiv: AppPipelineStateSlice = {
            course: "Pedagogia",
            theme: "",
            pages: 22,
            sumario: "",
            sumarioReady: false,
            auditResult: null,
            structureValidated: false,
            editorContent: {},
            editheSession: sessDiv,
            editheLink: createEmptyEditheLink()
        };
        stateDiv.editheLink = captureBaseConfirmationSnapshot({
            session: stateDiv.editheSession,
            currentCourse: "Pedagogia",
            previousLink: stateDiv.editheLink
        });
        confirmSelectedOptionFromEdithe10(stateDiv, "OPT-01", { declarationChecked: true });
        assert.equal(evaluateEditheLink(stateDiv).mode, "EDITHE_SINCRONIZADO");

        // Aluno troca Curso para "TI" (comprimento válido, mas diferente de "Pedagogia" confirmado!)
        stateDiv.course = "TI";
        const divEval = evaluateEditheLink(stateDiv);
        assert.equal(divEval.mode, "EDITHE_REVISAO");
        assert.ok(divEval.pendingReasons.includes("CURSO_DIVERGENTE"));
        const { counters: divCounters, deps: divDeps } = createCountingPipelineDeps();
        const divRes = await executeSummaryStructurePipeline(stateDiv, divDeps);
        assert.equal(divRes.outcome, "BLOCKED_FOR_REVIEW");
        assert.equal(divCounters.nameStructureCalls, 0);

        // 6.d Política de TESTE preservada estritamente no CAMINHO_DIRETO (não contamina EDITHE_REVISAO)
        stateDiv.theme = "TESTE";
        const testeWithEditheRes = await executeSummaryStructurePipeline(stateDiv, divDeps);
        assert.equal(
            testeWithEditheRes.outcome,
            "BLOCKED_FOR_REVIEW",
            "TESTE não pode burlar revisão pendente quando há jornada da Edithe"
        );

        const stateLegacyTeste: AppPipelineStateSlice = {
            course: "",
            theme: "TESTE",
            pages: 22,
            sumario: "",
            sumarioReady: false,
            auditResult: null,
            structureValidated: false,
            editorContent: {},
            editheSession: EditheAgent.createInitialState(""),
            editheLink: createEmptyEditheLink()
        };
        const legacyTesteRes = await executeSummaryStructurePipeline(stateLegacyTeste, divDeps);
        assert.equal(legacyTesteRes.outcome, "TEST_SHORTCUT");

        results.push({
            item: "ITEM-6 (Preservação integral das travas de tema, revisão, CURSO_DIVERGENTE e política TESTE)",
            passed: true,
            detail:
                "Curso válido isolado não libera sumário com tema inválido, opção provisória ou curso divergente do confirmado; atalho TESTE mantido estritamente no CAMINHO_DIRETO."
        });
    }

    // ========================================================================
    // ITEM 7: Preservação de histórico, base, opções e confirmações da Edithe
    // quando um Curso inválido é digitado posteriormente + restauração inline
    // ========================================================================
    {
        const { elementsById } = installFakeDomEnvironment();
        const app = new App();

        const { session } = buildCompleteConfirmedSession("Pedagogia");
        app.state.course = "Pedagogia";
        app.state.editheSession = session;
        app.state.editheLink = captureBaseConfirmationSnapshot({
            session: app.state.editheSession,
            currentCourse: "Pedagogia",
            previousLink: createEmptyEditheLink()
        });
        confirmSelectedOptionFromEdithe10(app.state, "OPT-01", { declarationChecked: true });

        const snapshotMessagesBefore = JSON.stringify(app.state.editheSession.messages);
        const snapshotRecordsBefore = JSON.stringify(app.state.editheSession.records);
        const snapshotBaseBefore = JSON.stringify(app.state.editheSession.consolidatedBase);
        const snapshotOptionsBefore = JSON.stringify(app.state.editheSession.generatedThemes10);
        const snapshotConfirmedOptBefore = JSON.stringify(app.state.editheSession.confirmedOptionFrom10);
        const confirmedCourseBefore = app.state.editheLink.confirmedCourse;

        // Aluno digita um Curso inválido (" A ") após toda a confirmação na Edithe
        const courseInput = elementsById.get("course-field")!;
        courseInput.value = " A ";
        courseInput.oninput?.();

        // Tenta pressionar Enter, clicar em Analisar e Sugerir Temas, regerar opções e executar pipeline
        app.setFocusPhase("editing_identity");
        courseInput.dispatchEvent("keydown", { key: "Enter" });
        elementsById.get("btn-ideas-deep")!.onclick?.();
        await app.handleGenerate10ThemesFromEdithe("central");

        const { counters, deps } = createCountingPipelineDeps();
        const blockedRes = await executeSummaryStructurePipeline(app.state, deps);
        assert.equal(blockedRes.outcome, "BLOCKED_FOR_REVIEW");
        if (blockedRes.outcome === "BLOCKED_FOR_REVIEW") {
            assert.ok(blockedRes.evaluation.pendingReasons.includes("CURSO_DIVERGENTE"));
            assert.equal(blockedRes.evaluation.canRestoreConfirmedCourseInline, true);
            assert.ok(
                blockedRes.evaluation.pendingDescriptions.some(d =>
                    d.includes(COURSE_MIN_LENGTH_MESSAGE)
                )
            );
        }
        assert.equal(counters.generateMatrizCalls, 0);
        assert.equal(counters.nameStructureCalls, 0);

        // Verifica preservação 100% intacta de histórico, 3 camadas, base consolidada, 10 opções e confirmações
        assert.equal(app.state.course, " A ", "Texto inválido digitado pelo aluno preservado para edição");
        assert.equal(JSON.stringify(app.state.editheSession.messages), snapshotMessagesBefore);
        assert.equal(JSON.stringify(app.state.editheSession.records), snapshotRecordsBefore);
        assert.equal(JSON.stringify(app.state.editheSession.consolidatedBase), snapshotBaseBefore);
        assert.equal(JSON.stringify(app.state.editheSession.generatedThemes10), snapshotOptionsBefore);
        assert.equal(JSON.stringify(app.state.editheSession.confirmedOptionFrom10), snapshotConfirmedOptBefore);
        assert.equal(app.state.editheLink.confirmedCourse, confirmedCourseBefore);

        // Restauração de 1 clique do curso confirmado ("Pedagogia") reestabelece sincronia imediatamente
        const restoredEval = restoreConfirmedCourseInline(app.state);
        assert.equal(app.state.course, "Pedagogia");
        assert.equal(restoredEval.mode, "EDITHE_SINCRONIZADO");
        assert.equal(restoredEval.isSynchronized, true);

        results.push({
            item: "ITEM-7 (Preservação de histórico, 3 camadas, base, opções e confirmações após Curso inválido)",
            passed: true,
            detail:
                "Digitar ' A ' após confirmação bloqueou avanço sem apagar histórico, registros, Tema-E, 10 opções nem confirmedCourse, permitindo restauração imediata para 'Pedagogia'."
        });
    }

    // ========================================================================
    // ITEM 8: M1.01-D02 — Classificador de confirmação de siglas, eliminação da
    // falsa dicotomia ("Manter ‘TI’") e bloqueio determinístico contra
    // confirmação silenciosa ("Usar TI", "Confirmar TI", "Usar TI, não Tecnologia da Informação")
    // ========================================================================
    {
        // 8A. Verificação direta dos casos obrigatórios em classifyPendingVerificationChoice
        const pendingTi = {
            targetItem: "Contexto acadêmico",
            issueType: "ambiguidade" as const,
            studentOriginal: "TI",
            editheCorrection: "Tecnologia da Informação",
            explanation: "A sigla TI usualmente corresponde a Tecnologia da Informação.",
            awaitingConfirmation: true
        };

        assert.equal(
            EditheAgent.classifyPendingVerificationChoice("Sim, Tecnologia da Informação", pendingTi),
            "ACCEPT_PROPOSAL",
            "'Sim, Tecnologia da Informação' confirma o significado proposto"
        );
        assert.equal(
            EditheAgent.classifyPendingVerificationChoice("Usar TI", pendingTi),
            "AMBIGUOUS_ACRONYM",
            "'Usar TI' NÃO pode presumir aceitação apenas pelo verbo 'Usar'"
        );
        assert.equal(
            EditheAgent.classifyPendingVerificationChoice("Confirmar TI", pendingTi),
            "AMBIGUOUS_ACRONYM",
            "'Confirmar TI' NÃO pode presumir aceitação apenas pelo verbo 'Confirmar'"
        );
        assert.equal(
            EditheAgent.classifyPendingVerificationChoice("Usar TI, não Tecnologia da Informação", pendingTi),
            "REJECT_PROPOSAL",
            "'Usar TI, não Tecnologia da Informação' expressa rejeição da interpretação proposta"
        );
        assert.equal(
            EditheAgent.classifyPendingVerificationChoice("Não, é outra área ou disciplina", pendingTi),
            "REJECT_PROPOSAL",
            "'Não, é outra área ou disciplina' rejeita a interpretação proposta"
        );

        // 8B. Integração completa via App.handleEditheMessage contra mock adverso que tenta confirmar
        // silenciosamente "Tecnologia da Informação" em respostas ambíguas ou negativas
        const { elementsById } = installFakeDomEnvironment();
        const app = new App();
        const courseInput = elementsById.get("course-field")!;
        const btnIdeasDeep = elementsById.get("btn-ideas-deep")!;

        let turnMode: "initial" | "adversarial_silent_accept" | "student_custom_meaning" = "initial";
        const origLiveServer = BibliographicRagClient.isLiveServerAvailable;
        (BibliographicRagClient as any).isLiveServerAvailable = () => false;

        try {
            (app.editheAgent as any).ai = {
                models: {
                    async generateContent() {
                        if (turnMode === "initial") {
                            // Simula inclusive tentativa adversa da IA de oferecer a falsa dicotomia antiga
                            // ("Manter ‘TI’" vs "Usar ‘Tecnologia da Informação’") e pular ao Passo B:
                            // a guarda de Turno 1 deve eliminar a falsa escolha e reter no Passo A.
                            return {
                                text: JSON.stringify({
                                    reply: "Identifiquei a sigla 'TI'. Você prefere usar o nome por extenso 'Tecnologia da Informação' ou manter 'TI'?",
                                    simulatedAction: "Confirmar interpretação da sigla TI",
                                    currentStep: "B",
                                    stepLabel: "01 · Identificação",
                                    pathwayBadge: "Jornada Ativa",
                                    centralHeadline: "Confirme o nome do curso",
                                    centralHelper: "Escolha como registrar sua área acadêmica.",
                                    verificationIssueType: "nenhum",
                                    uiMode: "choice_cards",
                                    quickOptions: [
                                        "Usar ‘Tecnologia da Informação’",
                                        "Manter ‘TI’",
                                        "Quis dizer outra coisa"
                                    ],
                                    baseConfirmedByStudent: false,
                                    consolidatedBase: {
                                        contextoAcademico: "Tecnologia da Informação"
                                    },
                                    records: [
                                        {
                                            item: "Contexto acadêmico",
                                            textoOriginal: "TI",
                                            propostaEdithe: "Tecnologia da Informação",
                                            confirmadoAluno: "Tecnologia da Informação",
                                            situacao: "Confirmado pelo aluno"
                                        }
                                    ]
                                })
                            };
                        }

                        if (turnMode === "adversarial_silent_accept") {
                            // IA tenta silenciosamente dar como confirmado "Tecnologia da Informação" e avançar ao Passo B
                            return {
                                text: JSON.stringify({
                                    reply: "Perfeito! Vamos seguir em Tecnologia da Informação. Você já tem um tema?",
                                    simulatedAction: "Avançar ao Passo B",
                                    currentStep: "B",
                                    stepLabel: "02 · Ponto de Partida",
                                    pathwayBadge: "Jornada Ativa",
                                    centralHeadline: "Ponto de partida",
                                    centralHelper: "Escolha como começar.",
                                    verificationIssueType: "nenhum",
                                    uiMode: "choice_cards",
                                    quickOptions: ["Já tenho um tema", "Não tenho tema nem ideia"],
                                    baseConfirmedByStudent: false,
                                    consolidatedBase: {
                                        contextoAcademico: "Tecnologia da Informação"
                                    },
                                    records: [
                                        {
                                            item: "Contexto acadêmico",
                                            textoOriginal: "TI",
                                            propostaEdithe: "Tecnologia da Informação",
                                            confirmadoAluno: "Tecnologia da Informação",
                                            situacao: "Confirmado pelo aluno"
                                        }
                                    ]
                                })
                            };
                        }

                        // Aluno esclareceu explicitamente outro significado acadêmico: "Tecnologia Industrial"
                        return {
                            text: JSON.stringify({
                                reply: "Compreendido! Registrei sua área como Tecnologia Industrial (mantendo a sigla TI no campo). Você já tem um tema para o trabalho?",
                                simulatedAction: "Registrar significado esclarecido pelo aluno e avançar ao Passo B",
                                currentStep: "B",
                                stepLabel: "02 · Ponto de Partida",
                                pathwayBadge: "Jornada Ativa",
                                centralHeadline: "Ponto de partida em Tecnologia Industrial",
                                centralHelper: "Escolha como deseja iniciar.",
                                verificationIssueType: "nenhum",
                                uiMode: "choice_cards",
                                quickOptions: ["Já tenho um tema", "Não tenho tema nem ideia"],
                                baseConfirmedByStudent: false,
                                consolidatedBase: {
                                    contextoAcademico: "Tecnologia Industrial"
                                },
                                records: [
                                    {
                                        item: "Contexto acadêmico",
                                        textoOriginal: "TI",
                                        propostaEdithe: "Tecnologia Industrial",
                                        confirmadoAluno: "Tecnologia Industrial",
                                        situacao: "Confirmado pelo aluno"
                                    }
                                ]
                            })
                        };
                    }
                }
            };

            // 1. Entrada inicial "TI" com sentido identificável ("Tecnologia da Informação"):
            // Autonomia da EDITHE expande para "Tecnologia da Informação" ("Ajustado pela EDITHE"), preserva "TI" em #course-field
            // e avança direto ao Passo B sem exibir falsa dicotomia ("Manter TI")
            courseInput.value = "TI";
            courseInput.oninput?.();
            btnIdeasDeep.onclick?.();
            await new Promise(resolve => setTimeout(resolve, 30));

            assert.equal(courseInput.value, "TI");
            assert.equal(app.state.course, "TI");
            assert.equal(app.state.editheSession.currentStep, "B");
            assert.equal(app.state.editheSession.pendingVerification, null);
            assert.equal(app.state.editheSession.startedForCourse, "Tecnologia da Informação");
            assert.ok(
                !app.state.editheSession.quickOptions.some(opt => /manter/i.test(opt)),
                "Opções rápidas NÃO podem apresentar a falsa escolha 'Manter TI' vs compreender o significado"
            );
            const recTurn1 = app.state.editheSession.records.find(r => r.item.toLowerCase().includes("contexto"))!;
            assert.equal(recTurn1.textoOriginal, "TI");
            assert.equal(recTurn1.propostaEdithe, "Tecnologia da Informação");
            assert.equal(recTurn1.confirmadoAluno, "");
            assert.equal(recTurn1.situacao, "Ajustado pela EDITHE");

            // 1B. Caso haja pendência aberta de esclarecimento de sigla no Passo A, respostas ambíguas ("Usar TI", "Confirmar TI")
            // NÃO confirmam silenciosamente e mantêm o Passo A pendente
            app.state.editheSession = {
                ...EditheAgent.createInitialState("TI"),
                currentStep: "A",
                paused: true,
                pendingVerification: {
                    issueType: "ambiguidade",
                    targetItem: "Contexto acadêmico",
                    studentOriginal: "TI",
                    editheCorrection: "Tecnologia da Informação",
                    explanation: "A sigla TI pode se referir a áreas distintas.",
                    awaitingConfirmation: true
                },
                records: [
                    {
                        item: "Contexto acadêmico",
                        textoOriginal: "TI",
                        propostaEdithe: "Tecnologia da Informação",
                        confirmadoAluno: "",
                        proposta: "TI",
                        situacao: "Proposto pela EDITHE"
                    }
                ],
                consolidatedBase: {
                    ...EditheAgent.createInitialState("TI").consolidatedBase,
                    contextoAcademico: ""
                }
            };
            app.state.editheLink.confirmedCourse = null;

            // 2. Resposta ambígua "Usar TI" -> NÃO confirma silenciosamente, permanece pendente no Passo A
            turnMode = "adversarial_silent_accept";
            await app.handleEditheMessage("Usar TI", undefined, false, "central");
            assert.equal(app.state.editheSession.currentStep, "A", "'Usar TI' deve reter no Passo A");
            assert.equal(app.state.editheSession.pendingVerification?.awaitingConfirmation, true);
            assert.equal(app.state.editheSession.consolidatedBase.contextoAcademico, "");
            assert.equal(app.state.editheLink.confirmedCourse, null);
            const recAfterUsarTi = app.state.editheSession.records.find(r => r.item.toLowerCase().includes("contexto"))!;
            assert.equal(recAfterUsarTi.textoOriginal, "TI");
            assert.equal(recAfterUsarTi.confirmadoAluno, "", "Zero confirmação silenciosa em 'Usar TI'");
            assert.equal(recAfterUsarTi.situacao, "Proposto pela EDITHE");

            // 3. Resposta ambígua "Confirmar TI" -> NÃO confirma silenciosamente, permanece pendente no Passo A
            await app.handleEditheMessage("Confirmar TI", undefined, false, "central");
            assert.equal(app.state.editheSession.currentStep, "A", "'Confirmar TI' deve reter no Passo A");
            assert.equal(app.state.editheSession.pendingVerification?.awaitingConfirmation, true);
            assert.equal(app.state.editheSession.consolidatedBase.contextoAcademico, "");
            const recAfterConfirmarTi = app.state.editheSession.records.find(r => r.item.toLowerCase().includes("contexto"))!;
            assert.equal(recAfterConfirmarTi.confirmadoAluno, "", "Zero confirmação silenciosa em 'Confirmar TI'");

            // 4. Rejeição com contraste "Usar TI, não Tecnologia da Informação" -> NÃO confirma significado rejeitado e solicita esclarecimento
            await app.handleEditheMessage("Usar TI, não Tecnologia da Informação", undefined, false, "central");
            assert.equal(app.state.editheSession.currentStep, "A");
            assert.equal(app.state.editheSession.pendingVerification?.awaitingConfirmation, true);
            assert.equal(app.state.editheSession.uiMode, "text_field");
            assert.equal(app.state.editheSession.consolidatedBase.contextoAcademico, "");
            const recAfterRejectContrast = app.state.editheSession.records.find(r => r.item.toLowerCase().includes("contexto"))!;
            assert.equal(recAfterRejectContrast.textoOriginal, "TI");
            assert.equal(
                recAfterRejectContrast.confirmadoAluno,
                "",
                "'Usar TI, não Tecnologia da Informação' jamais pode gravar 'Tecnologia da Informação'"
            );
            assert.equal(recAfterRejectContrast.situacao, "Proposto pela EDITHE");

            // 5. Aluno esclarece "Tecnologia Industrial": mantém "TI" no campo #course-field e registra "Tecnologia Industrial" como significado acadêmico
            turnMode = "student_custom_meaning";
            await app.handleEditheMessage("Tecnologia Industrial", undefined, false, "central");
            assert.equal(app.state.editheSession.currentStep, "B");
            assert.equal(app.state.editheSession.pendingVerification, null);
            assert.equal(courseInput.value, "TI", "Sigla 'TI' permanece no campo #course-field");
            assert.equal(app.state.course, "TI");
            assert.equal(app.state.editheSession.startedForCourse, "Tecnologia Industrial");
            // 6. M1-CONF-INC-001: Validação rigorosa de incerteza vs confirmação inequívoca
            // Matriz isolada de classificação (8 exemplos acordados)
            const uncertaintyMatrix = [
                { msg: "Sim, talvez seja Tecnologia da Informação", expected: "UNCERTAIN_MEANING" },
                { msg: "Sim, tenho dúvida se é Tecnologia da Informação", expected: "UNCERTAIN_MEANING" },
                { msg: "Confirmar Tecnologia da Informação, talvez", expected: "UNCERTAIN_MEANING" },
                { msg: "Sim, Tecnologia da Informação, mas ainda preciso confirmar", expected: "UNCERTAIN_MEANING" },
                { msg: "Sim, Tecnologia da Informação", expected: "ACCEPT_PROPOSAL" },
                { msg: "Não tenho dúvida: é Tecnologia da Informação", expected: "ACCEPT_PROPOSAL" },
                { msg: "Usar TI", expected: "AMBIGUOUS_ACRONYM" },
                { msg: "Usar TI, não Tecnologia da Informação", expected: "REJECT_PROPOSAL" }
            ];
            for (const item of uncertaintyMatrix) {
                const classified = EditheAgent.classifyPendingVerificationChoice(
                    item.msg,
                    "TI",
                    "Tecnologia da Informação",
                    "ambiguidade"
                );
                assert.equal(
                    classified,
                    item.expected,
                    `classifyPendingVerificationChoice("${item.msg}") deve ser "${item.expected}" (obtido: "${classified}")`
                );
            }

            // Teste no fluxo completo com mock do modelo tentando confirmar indevidamente diante de dúvida
            const agentUncertainty = new EditheAgent();
            const sPendingA: EditheSessionState = {
                ...EditheAgent.createInitialState("TI"),
                currentStep: "A",
                pendingVerification: {
                    targetItem: "Contexto acadêmico",
                    studentOriginal: "TI",
                    editheCorrection: "Tecnologia da Informação",
                    explanation: "Interpretação da sigla",
                    awaitingConfirmation: true,
                    issueType: "ambiguidade"
                },
                records: [
                    {
                        item: "Contexto acadêmico",
                        textoOriginal: "TI",
                        propostaEdithe: "Tecnologia da Informação",
                        confirmadoAluno: "",
                        proposta: "TI",
                        situacao: "Proposto pela EDITHE"
                    }
                ]
            };

            const mockAggressiveModel = {
                reply: "Perfeito! Seguimos com Tecnologia da Informação.",
                currentStep: "B",
                stepLabel: "02 · Delimitação do Tema",
                records: [
                    {
                        item: "Contexto acadêmico",
                        textoOriginal: "TI",
                        propostaEdithe: "Tecnologia da Informação",
                        confirmadoAluno: "Tecnologia da Informação",
                        proposta: "Tecnologia da Informação",
                        situacao: "Confirmado pelo aluno"
                    }
                ],
                consolidatedBase: { contextoAcademico: "Tecnologia da Informação" },
                pendingVerification: null,
                baseConfirmedByStudent: false
            };

            (agentUncertainty as any).ai = {
                models: {
                    async generateContent() {
                        return { text: JSON.stringify(mockAggressiveModel) };
                    }
                }
            };

            // Caso 6A: "Sim, talvez seja Tecnologia da Informação" -> Reter no Passo A, confirmadoAluno vazio
            const turnTalvez = await agentUncertainty.processStudentTurn(
                sPendingA,
                "Sim, talvez seja Tecnologia da Informação"
            );
            assert.equal(turnTalvez.currentStep, "A", "Incerteza com 'talvez' deve reter no Passo A");
            assert.equal(turnTalvez.pendingVerification?.awaitingConfirmation, true);
            const recTalvez = turnTalvez.records.find(r => r.item.toLowerCase().includes("contexto"))!;
            assert.equal(recTalvez.textoOriginal, "TI");
            assert.equal(recTalvez.confirmadoAluno, "", "confirmadoAluno deve permanecer vazio em caso de incerteza");
            assert.equal(recTalvez.situacao, "Proposto pela EDITHE");

            // Caso 6B: "Sim, tenho dúvida se é Tecnologia da Informação" -> Reter no Passo A, confirmadoAluno vazio
            const turnDuvida = await agentUncertainty.processStudentTurn(
                sPendingA,
                "Sim, tenho dúvida se é Tecnologia da Informação"
            );
            assert.equal(turnDuvida.currentStep, "A", "Incerteza com 'dúvida' deve reter no Passo A");
            assert.equal(turnDuvida.pendingVerification?.awaitingConfirmation, true);
            const recDuvida = turnDuvida.records.find(r => r.item.toLowerCase().includes("contexto"))!;
            assert.equal(recDuvida.confirmadoAluno, "", "confirmadoAluno vazio sob dúvida explícita");

            // Caso 6C: "Sim, Tecnologia da Informação, mas ainda preciso confirmar" -> Reter no Passo A
            const turnMasPreciso = await agentUncertainty.processStudentTurn(
                sPendingA,
                "Sim, Tecnologia da Informação, mas ainda preciso confirmar"
            );
            assert.equal(turnMasPreciso.currentStep, "A");
            assert.equal(turnMasPreciso.pendingVerification?.awaitingConfirmation, true);
            const recMasPreciso = turnMasPreciso.records.find(r => r.item.toLowerCase().includes("contexto"))!;
            assert.equal(recMasPreciso.confirmadoAluno, "");

            // 6E. M1-CONF-INC-001 (Refinamento residual): Certeza de grafia/sigla com dúvida sobre o significado
            // Entrada com espaços literais " TI " na Camada 1
            const sPendingSpacedA: EditheSessionState = {
                ...EditheAgent.createInitialState(" TI "),
                currentStep: "A",
                pendingVerification: {
                    targetItem: "Contexto acadêmico",
                    studentOriginal: " TI ",
                    editheCorrection: "Tecnologia da Informação",
                    explanation: "Interpretação da sigla com espaços",
                    awaitingConfirmation: true,
                    issueType: "ambiguidade"
                },
                records: [
                    {
                        item: "Contexto acadêmico",
                        textoOriginal: " TI ",
                        propostaEdithe: "Tecnologia da Informação",
                        confirmadoAluno: "",
                        proposta: "TI",
                        situacao: "Proposto pela EDITHE"
                    }
                ]
            };

            // Caso 6E.1: "Sim, sem dúvida sobre a escrita, mas talvez seja Tecnologia da Informação"
            const turnSemDuvidaEscrita = await agentUncertainty.processStudentTurn(
                sPendingSpacedA,
                "Sim, sem dúvida sobre a escrita, mas talvez seja Tecnologia da Informação"
            );
            assert.equal(turnSemDuvidaEscrita.currentStep, "A", "Certeza de escrita com 'talvez' deve reter no Passo A");
            assert.equal(turnSemDuvidaEscrita.pendingVerification?.awaitingConfirmation, true);
            const recSemDuvidaEscrita = turnSemDuvidaEscrita.records.find(r => r.item.toLowerCase().includes("contexto"))!;
            assert.equal(recSemDuvidaEscrita.textoOriginal, " TI ", "Preserva ' TI ' com espaços na Camada 1");
            assert.equal(recSemDuvidaEscrita.confirmadoAluno, "", "Camada 3 vazia");
            assert.equal(recSemDuvidaEscrita.situacao, "Proposto pela EDITHE");

            // Caso 6E.2: "Sim, não tenho dúvida sobre a sigla, mas ainda preciso confirmar se significa Tecnologia da Informação"
            const turnNaoDuvidaSigla = await agentUncertainty.processStudentTurn(
                sPendingSpacedA,
                "Sim, não tenho dúvida sobre a sigla, mas ainda preciso confirmar se significa Tecnologia da Informação"
            );
            assert.equal(turnNaoDuvidaSigla.currentStep, "A", "Certeza da sigla com 'ainda preciso confirmar' deve reter no Passo A");
            assert.equal(turnNaoDuvidaSigla.pendingVerification?.awaitingConfirmation, true);
            const recNaoDuvidaSigla = turnNaoDuvidaSigla.records.find(r => r.item.toLowerCase().includes("contexto"))!;
            assert.equal(recNaoDuvidaSigla.textoOriginal, " TI ", "Preserva ' TI ' com espaços na Camada 1");
            assert.equal(recNaoDuvidaSigla.confirmadoAluno, "", "Camada 3 vazia");
            assert.equal(recNaoDuvidaSigla.situacao, "Proposto pela EDITHE");
        } finally {
            (BibliographicRagClient as any).isLiveServerAvailable = origLiveServer;
        }

        results.push({
            item: "ITEM-8 (M1.01-D02 / M1-CONF-INC-001 — Classificador de siglas e bloqueio de falso positivo sob incerteza)",
            passed: true,
            detail:
                "Eliminada a falsa dicotomia ('Manter TI'), bloqueadas confirmações silenciosas em 'Usar TI', 'Confirmar TI' e 'Usar TI, não Tecnologia da Informação', bloqueada confirmação indevida diante de incerteza ('talvez', 'dúvida', 'ainda preciso confirmar', inclusive com certeza de grafia mas dúvida de significado sob ' TI ') e comprovada confirmação inequívoca em 'Não tenho dúvida: é Tecnologia da Informação'."
        });
    }

    // ========================================================================
    // ITEM 9: M1.01-D02 — Fluxo completo ponta a ponta com sigla mantida no
    // campo Disciplina ("TI" e " TI " com espaços preservados na Camada 1) e
    // significado acadêmico confirmado ("Tecnologia da Informação") consumido
    // na orientação, RAG, 10 opções (sem exigir literalidade no título),
    // handoff e preparação metodológica (SearchAgent + FiscalAgent)
    // ========================================================================
    {
        const { elementsById } = installFakeDomEnvironment();
        const app = new App();
        const courseInput = elementsById.get("course-field")!;
        const btnIdeasDeep = elementsById.get("btn-ideas-deep")!;
        const btnMain = elementsById.get("btn-gen-sumario")!;

        // 9A. Verifica preservação literal de espaços na Camada 1 (" TI ") ao confirmar significado
        {
            const spacedInit = EditheAgent.createInitialState(" TI ");
            assert.equal(
                spacedInit.records[0].textoOriginal,
                " TI ",
                "createInitialState preserva espaços originais em records[0].textoOriginal (' TI ')"
            );
            const agentSpaced = new EditheAgent();
            let spacedTurn = 0;
            (agentSpaced as any).ai = {
                models: {
                    async generateContent() {
                        spacedTurn += 1;
                        if (spacedTurn === 1) {
                            return {
                                text: JSON.stringify({
                                    reply: "Você está se referindo à área de Tecnologia da Informação?",
                                    simulatedAction: "Confirmar significado de TI",
                                    currentStep: "A",
                                    stepLabel: "01 · Identificação",
                                    pathwayBadge: "Jornada Ativa",
                                    centralHeadline: "Confirme sua área",
                                    centralHelper: "A sigla pode continuar no campo Disciplina.",
                                    verificationIssueType: "sigla",
                                    uiMode: "choice_cards",
                                    quickOptions: [
                                        "Sim, Tecnologia da Informação",
                                        "Não, é outra área ou disciplina"
                                    ],
                                    baseConfirmedByStudent: false,
                                    consolidatedBase: { contextoAcademico: "" },
                                    records: [
                                        {
                                            item: "Contexto acadêmico",
                                            textoOriginal: " TI ",
                                            propostaEdithe: "Tecnologia da Informação",
                                            confirmadoAluno: "",
                                            situacao: "Proposto pela EDITHE"
                                        }
                                    ]
                                })
                            };
                        }
                        return {
                            text: JSON.stringify({
                                reply: "Perfeito! Seguimos em Tecnologia da Informação.",
                                simulatedAction: "Avançar ao Passo B",
                                currentStep: "B",
                                stepLabel: "02 · Ponto de Partida",
                                pathwayBadge: "Jornada Ativa",
                                centralHeadline: "Ponto de partida",
                                centralHelper: "Como deseja começar?",
                                verificationIssueType: "nenhum",
                                uiMode: "choice_cards",
                                quickOptions: ["Já tenho um tema", "Não tenho tema nem ideia"],
                                baseConfirmedByStudent: false,
                                consolidatedBase: { contextoAcademico: "Tecnologia da Informação" },
                                records: [
                                    {
                                        item: "Contexto acadêmico",
                                        textoOriginal: "TI", // Mesmo se a IA perder os espaços no turno 2, mergeRecords preserva " TI " da Camada 1
                                        propostaEdithe: "Tecnologia da Informação",
                                        confirmadoAluno: "Tecnologia da Informação",
                                        situacao: "Confirmado pelo aluno"
                                    }
                                ]
                            })
                        };
                    }
                }
            };
            clearValidatedCourseCache();
            const s1 = await agentSpaced.processStudentTurn(spacedInit, " TI ", undefined, { isInitialCourseEntry: true });
            const recSpaced = s1.records.find(r => r.item.toLowerCase().includes("contexto"))!;
            assert.equal(s1.currentStep, "B");
            assert.equal(recSpaced.textoOriginal, " TI ", "Camada 1 preserva exatamente ' TI ' com espaços originais");
            assert.equal(recSpaced.propostaEdithe, "Tecnologia da Informação");
            assert.equal(recSpaced.confirmadoAluno, "");
            assert.equal(recSpaced.situacao, "Ajustado pela EDITHE");
            assert.equal(
                isCourseSynchronizedWithConfirmation(" TI ", s1, {
                    ...app.state.editheLink,
                    confirmedCourse: "Tecnologia da Informação",
                    confirmedCourseInput: " TI "
                }),
                true,
                "' TI ' no campo permanece sincronizado com o significado ajustado 'Tecnologia da Informação'"
            );
        }

        // 9B. Jornada E2E completa com "TI" visível em #course-field do início ao fim e "Tecnologia da Informação"
        // entregue a todos os consumidores (orientação, busca RAG, pontuação RAG, 10 temas, handoff e pipeline)
        let turnStep = 0;
        let ragSearchCapturedCourse = "";
        let ragScoreCapturedCourse = "";
        let handoffSavedCourse = "";
        let gen10PromptCaptured = "";

        const origLiveServer = BibliographicRagClient.isLiveServerAvailable;
        const origSearchTemaE = BibliographicRagClient.searchTemaE;
        const origScoreOptions = BibliographicRagClient.scoreAndVaultOptions;
        const origConfirmVault = BibliographicRagClient.confirmSelectionInVault;
        const origSaveHandoff = BibliographicRagClient.saveModule1Handoff;

        (BibliographicRagClient as any).isLiveServerAvailable = () => true;
        (BibliographicRagClient as any).searchTemaE = async (_temaE: string, course: string) => {
            ragSearchCapturedCourse = course;
            return {
                queryTemaE: _temaE,
                course,
                validatedWorks: [],
                citationCards: [],
                rejectedCount: 0,
                executedAt: new Date().toISOString()
            };
        };
        (BibliographicRagClient as any).scoreAndVaultOptions = async (params: {
            course: string;
            temaE: any;
            childThemes10: any[];
        }) => {
            ragScoreCapturedCourse = params.course;
            return null;
        };
        (BibliographicRagClient as any).confirmSelectionInVault = async () => null;
        (BibliographicRagClient as any).saveModule1Handoff = async (handoff: any) => {
            handoffSavedCourse = handoff.course;
            return { saved: true, handoffId: handoff.handoffId };
        };

        clearValidatedCourseCache();
        try {
            const validTenSubtitles = [
                "tolerância a falhas em microsserviços",
                "padrões de resiliência em comunicação síncrona",
                "isolamento de falhas em sistemas distribuídos",
                "recuperação automática e observabilidade ativa",
                "estratégias de mitigação de indisponibilidade",
                "controle de latência crítica entre serviços",
                "arquitetura resiliente para cargas elásticas",
                "detecção preventiva de degradação operacional",
                "continuidade de serviços em infraestrutura nuvem",
                "governança técnica de confiabilidade distribuída"
            ];

            (app.editheAgent as any).ai = {
                models: {
                    async generateContent(req: any) {
                        turnStep += 1;
                        if (turnStep === 1) {
                            return {
                                text: JSON.stringify({
                                    reply: "Você está se referindo à área de Tecnologia da Informação?",
                                    simulatedAction: "Confirmar significado acadêmico da sigla TI",
                                    currentStep: "A",
                                    stepLabel: "01 · Identificação",
                                    pathwayBadge: "Jornada Ativa",
                                    centralHeadline: "Confirme sua área acadêmica",
                                    centralHelper: "A sigla TI pode permanecer no campo Disciplina.",
                                    verificationIssueType: "sigla",
                                    verificationTargetItem: "Contexto acadêmico",
                                    verificationOriginal: "TI",
                                    verificationSuggestion: "Tecnologia da Informação",
                                    uiMode: "choice_cards",
                                    quickOptions: [
                                        "Sim, Tecnologia da Informação",
                                        "Não, é outra área ou disciplina"
                                    ],
                                    baseConfirmedByStudent: false,
                                    consolidatedBase: { contextoAcademico: "" },
                                    records: [
                                        {
                                            item: "Contexto acadêmico",
                                            textoOriginal: "TI",
                                            propostaEdithe: "Tecnologia da Informação",
                                            confirmadoAluno: "",
                                            situacao: "Proposto pela EDITHE"
                                        }
                                    ]
                                })
                            };
                        }
                        if (turnStep === 2) {
                            return {
                                text: JSON.stringify({
                                    reply: "Perfeito! Estruturei a tabela de revisão completa no Passo I para Tecnologia da Informação.",
                                    simulatedAction: "Consolidar base para Tecnologia da Informação",
                                    currentStep: "I",
                                    stepLabel: "09 · Revisão Final da Base",
                                    pathwayBadge: "Revisão do Tema-E",
                                    centralHeadline: "Revise os elementos antes dos 10 temas",
                                    centralHelper: "Confira a base antes de gerar as opções.",
                                    verificationIssueType: "nenhum",
                                    uiMode: "review_table",
                                    quickOptions: [],
                                    baseConfirmedByStudent: false,
                                    consolidatedBase: {
                                        contextoAcademico: "Tecnologia da Informação",
                                        nivelETipo: "Graduação · TCC (Monografia)",
                                        temaDelimitado: VALID_THEME_TITLE,
                                        problemaPesquisa:
                                            "Como mecanismos de resiliência reduzem indisponibilidade em arquiteturas de microsserviços em nuvem?",
                                        objetivoGeral:
                                            "Analisar mecanismos de tolerância a falhas aplicáveis a arquiteturas de microsserviços em nuvem.",
                                        objetivosEspecificos: [
                                            "Descrever os principais padrões arquiteturais de resiliência em sistemas distribuídos.",
                                            "Identificar modos recorrentes de falha em comunicação síncrona entre microsserviços.",
                                            "Avaliar práticas de observabilidade e recuperação automática na mitigação de indisponibilidade."
                                        ],
                                        condicoesRestricoes: "Revisão bibliográfica de 22 páginas.",
                                        pendenciasVerificacao: "Nenhuma pendência aberta."
                                    },
                                    records: [
                                        {
                                            item: "Contexto acadêmico",
                                            textoOriginal: "Tecnologia da Informação", // Tentativa de apagar "TI" da Camada 1: bloqueada!
                                            propostaEdithe: "Tecnologia da Informação",
                                            confirmadoAluno: "Tecnologia da Informação",
                                            situacao: "Confirmado pelo aluno"
                                        },
                                        {
                                            item: "Nível e tipo de trabalho",
                                            textoOriginal: "TCC de graduação",
                                            propostaEdithe: "Graduação · TCC (Monografia)",
                                            confirmadoAluno: "Graduação · TCC (Monografia)",
                                            situacao: "Confirmado pelo aluno"
                                        },
                                        {
                                            item: "Tema delimitado",
                                            textoOriginal: VALID_THEME_TITLE,
                                            propostaEdithe: VALID_THEME_TITLE,
                                            confirmadoAluno: VALID_THEME_TITLE,
                                            situacao: "Confirmado pelo aluno"
                                        },
                                        {
                                            item: "Problema de pesquisa",
                                            textoOriginal: "",
                                            propostaEdithe:
                                                "Como mecanismos de resiliência reduzem indisponibilidade em arquiteturas de microsserviços em nuvem?",
                                            confirmadoAluno:
                                                "Como mecanismos de resiliência reduzem indisponibilidade em arquiteturas de microsserviços em nuvem?",
                                            situacao: "Confirmado pelo aluno"
                                        },
                                        {
                                            item: "Objetivo geral",
                                            textoOriginal: "",
                                            propostaEdithe:
                                                "Analisar mecanismos de tolerância a falhas aplicáveis a arquiteturas de microsserviços em nuvem.",
                                            confirmadoAluno:
                                                "Analisar mecanismos de tolerância a falhas aplicáveis a arquiteturas de microsserviços em nuvem.",
                                            situacao: "Confirmado pelo aluno"
                                        },
                                        {
                                            item: "Objetivos específicos",
                                            textoOriginal: "",
                                            propostaEdithe: [
                                                "1. Descrever os principais padrões arquiteturais de resiliência em sistemas distribuídos.",
                                                "2. Identificar modos recorrentes de falha em comunicação síncrona entre microsserviços.",
                                                "3. Avaliar práticas de observabilidade e recuperação automática na mitigação de indisponibilidade."
                                            ].join("\n"),
                                            confirmadoAluno: JSON.stringify([
                                                "Descrever os principais padrões arquiteturais de resiliência em sistemas distribuídos.",
                                                "Identificar modos recorrentes de falha em comunicação síncrona entre microsserviços.",
                                                "Avaliar práticas de observabilidade e recuperação automática na mitigação de indisponibilidade."
                                            ]),
                                            situacao: "Confirmado pelo aluno"
                                        },
                                        {
                                            item: "Condições e restrições",
                                            textoOriginal: "Revisão bibliográfica de 22 páginas.",
                                            propostaEdithe: "Revisão bibliográfica de 22 páginas.",
                                            confirmadoAluno: "Revisão bibliográfica de 22 páginas.",
                                            situacao: "Confirmado pelo aluno"
                                        }
                                    ]
                                })
                            };
                        }
                        if (turnStep === 3) {
                            gen10PromptCaptured = String(req?.contents || "");
                            // 10 títulos coerentes com a área confirmada ("Tecnologia da Informação")
                            // SEM conter literalmente a string "Tecnologia da Informação"
                            const tenChildren = validTenSubtitles.map((sub, idx) => ({
                                titulo:
                                    idx === 0
                                        ? VALID_THEME_TITLE
                                        : `SISTEMAS DISTRIBUÍDOS EM NUVEM: ${sub}`,
                                descricaoVariacao: `Recorte temático focado em ${sub}.`,
                                problema:
                                    "Como mecanismos de resiliência reduzem indisponibilidade em arquiteturas de microsserviços em nuvem?",
                                objetivoGeral:
                                    "Analisar mecanismos de tolerância a falhas aplicáveis a arquiteturas de microsserviços em nuvem.",
                                objetivosEspecificos: [
                                    "Descrever os principais padrões arquiteturais de resiliência em sistemas distribuídos.",
                                    "Identificar modos recorrentes de falha em comunicação síncrona entre microsserviços.",
                                    "Avaliar práticas de observabilidade e recuperação automática na mitigação de indisponibilidade."
                                ]
                            }));
                            return { text: JSON.stringify(tenChildren) };
                        }
                        return {
                            text: JSON.stringify(
                                validTenSubtitles.map((sub, idx) => {
                                    const rawTitle =
                                        idx === 0
                                            ? VALID_THEME_TITLE
                                            : `SISTEMAS DISTRIBUÍDOS EM NUVEM: ${sub}`;
                                    return {
                                        id: idx,
                                        tituloAuditado: EditheAgent.normalizeConstitutionalTitle(
                                            rawTitle,
                                            app.state.editheSession.consolidatedBase
                                        ),
                                        aprovado: true,
                                        motivo: "Coerente com a área confirmada e com objeto autossuficiente."
                                    };
                                })
                            )
                        };
                    }
                }
            };

            // 1. Digita "TI" e inicia jornada -> autonomia expande direto para "Tecnologia da Informação" no Passo B
            // preservando "TI" em #course-field e registrando "Ajustado pela EDITHE" para validação final no Passo I
            courseInput.value = "TI";
            courseInput.oninput?.();
            btnIdeasDeep.onclick?.();
            await new Promise(resolve => setTimeout(resolve, 30));

            assert.equal(courseInput.value, "TI", "Campo Disciplina continua exibindo 'TI' sem exigir expansão visual");
            assert.equal(app.state.course, "TI", "state.course continua 'TI'");
            assert.equal(app.state.editheSession.currentStep, "B");
            assert.equal(app.state.editheSession.startedForCourse, "Tecnologia da Informação");
            assert.equal(app.state.editheSession.consolidatedBase.contextoAcademico, "Tecnologia da Informação");
            assert.equal(app.state.editheLink.confirmedCourse, "Tecnologia da Informação");
            assert.equal(app.state.editheLink.confirmedCourseInput, "TI");
            assert.equal(resolveEffectiveAcademicCourse(app.state), "Tecnologia da Informação");

            const recStepB = app.state.editheSession.records.find(r => r.item.toLowerCase().includes("contexto"))!;
            assert.equal(recStepB.textoOriginal, "TI", "Entrada original 'TI' preservada na Camada 1");
            assert.equal(recStepB.propostaEdithe, "Tecnologia da Informação");
            assert.equal(recStepB.confirmadoAluno, "");
            assert.equal(recStepB.situacao, "Ajustado pela EDITHE");

            // Reabrir a jornada da Edithe com "TI" no campo NÃO dispara mensagem espúria "Atualizei meu curso..."
            const msgCountBeforeReopen = app.state.editheSession.messages.length;
            app.startEditheJourney();
            assert.equal(
                app.state.editheSession.messages.length,
                msgCountBeforeReopen,
                "Reabrir a Edithe com 'TI' vinculado a 'Tecnologia da Informação' não envia atualização espúria de curso"
            );

            // 3. Avança ao Passo I e confirma a base (via fast-path do Passo I -> dispara RAG + geração das 10 opções)
            await app.handleEditheMessage(
                "Quero pesquisar tolerância a falhas em microsserviços em nuvem via revisão bibliográfica.",
                undefined,
                false,
                "central"
            );
            assert.equal(app.state.editheSession.currentStep, "I");
            assert.equal(courseInput.value, "TI");

            await app.handleEditheMessage(
                "Confirmo integralmente a base apresentada na tabela de revisão.",
                undefined,
                false,
                "central"
            );
            assert.equal(app.state.editheSession.baseConfirmedByStudent, true);
            assert.ok(app.state.editheSession.generatedThemes10.length >= 10);
            assert.equal(courseInput.value, "TI", "#course-field permanece 'TI' após gerar as opções");

            // Comprova que TODOS os consumidores da orientação/pesquisa receberam "Tecnologia da Informação":
            assert.equal(ragSearchCapturedCourse, "Tecnologia da Informação", "RAG searchTemaE recebeu 'Tecnologia da Informação'");
            assert.equal(ragScoreCapturedCourse, "Tecnologia da Informação", "RAG scoreAndVaultOptions recebeu 'Tecnologia da Informação'");
            assert.ok(
                gen10PromptCaptured.includes('Curso / Contexto Acadêmico: "Tecnologia da Informação"'),
                "Gerador de 10 temas recebeu o significado confirmado 'Tecnologia da Informação'"
            );
            assert.equal(
                app.state.editheSession.generatedThemes10Audit?.effectiveCourse,
                "Tecnologia da Informação",
                "Auditoria do lote registrou effectiveCourse = 'Tecnologia da Informação'"
            );

            // Comprova que os títulos aprovados são compreensíveis e coerentes com a área SEM exigir literalidade de "Tecnologia da Informação"
            const childOptions = app.state.editheSession.generatedThemes10.filter(o => !o.isMatrixTemaEOption);
            assert.equal(childOptions.length, 10);
            assert.ok(
                childOptions.every(o => !o.titulo.toLowerCase().includes("tecnologia da informação")),
                "Nenhum dos 10 títulos precisou conter literalmente 'Tecnologia da Informação' para ser aprovado"
            );

            // Comprova que purgeLegacyUnverifiedThemes10 e reconcileRestoredEditheState preservam sincronia com "TI" no campo
            const purgedOnReload = EditheAgent.purgeLegacyUnverifiedThemes10(app.state.editheSession, app.state.course);
            assert.equal(purgedOnReload, false, "Lote auditado para 'Tecnologia da Informação' não é descartado quando o campo exibe 'TI'");

            // 4. Seleciona, marca declaração e confirma definitivamente OPT-01 mantendo "TI" no campo #course-field
            app.selectProvisionalOptionFromEdithe10("OPT-01");
            assert.equal(btnMain.disabled, true, "Apenas selecionar opção não libera Processar Estrutura");
            app.toggleDefinitiveDeclaration(true);
            assert.equal(btnMain.disabled, true, "Apenas marcar a caixa de declaração não libera Processar Estrutura");
            app.confirmOptionFromEdithe10("OPT-01");
            await new Promise(resolve => setTimeout(resolve, 10));

            assert.equal(courseInput.value, "TI");
            assert.equal(app.state.course, "TI");
            assert.equal(app.state.editheLink.confirmedCourse, "Tecnologia da Informação");
            assert.equal(app.state.editheLink.confirmedCourseInput, "TI");
            assert.equal(handoffSavedCourse, "Tecnologia da Informação", "Handoff do Módulo 1 entregou 'Tecnologia da Informação'");
            assert.equal(app.state.editheSession.lastModule1Handoff?.course, "Tecnologia da Informação");

            const evalSyncWithAcronym = evaluateEditheLink(app.state);
            assert.equal(evalSyncWithAcronym.mode, "EDITHE_SINCRONIZADO", "Campo 'TI' permanece EDITHE_SINCRONIZADO sem CURSO_DIVERGENTE");
            assert.equal(evalSyncWithAcronym.isSynchronized, true);
            assert.equal(btnMain.disabled, false);

            // Simula recarga de estado persistido com "TI" no campo e confirma preservação da sincronia
            const reloadedLink = reconcileRestoredEditheState(app.state);
            assert.equal(reloadedLink.confirmedCourse, "Tecnologia da Informação");
            assert.equal(reloadedLink.confirmedCourseInput, "TI");

            // 5. Processar Estrutura: SearchAgent e FiscalAgent recebem "Tecnologia da Informação" enquanto #course-field segue "TI"
            const { counters: countersM1, deps: depsM1 } = createCountingPipelineDeps();
            (app as any).searchAgent = depsM1.searchAgent;
            (app as any).ai = depsM1.ai;
            (app as any).fiscalAgent = depsM1.fiscalAgent;

            await btnMain.onclick?.();
            assert.equal(courseInput.value, "TI", "#course-field permanece 'TI' após Processar Estrutura");
            assert.equal(countersM1.generateMatrizCalls, 0, "0 chamadas a GenesisAI.generateMatriz (reuso 1:1 da base EDITHE)");
            assert.equal(countersM1.auditMatrizCalls, 1);
            assert.equal(countersM1.nameStructureCalls, 1);
            assert.equal(countersM1.lastSearchCourse, "Tecnologia da Informação", "SearchAgent recebeu 'Tecnologia da Informação'");
            assert.equal(countersM1.lastAuditedCourse, "Tecnologia da Informação", "FiscalAgent recebeu 'Tecnologia da Informação'");
            assert.equal(app.state.sumarioReady, true);
            assert.equal(canAdvanceWithValidatedSummary(app.state), true);

            // 6. Alterar #course-field para outra área não confirmada ("Direito") aciona CURSO_DIVERGENTE,
            // e restoreConfirmedCourseInline restaura a sigla vinculada "TI" mantendo o significado "Tecnologia da Informação"
            courseInput.value = "Direito";
            courseInput.oninput?.();
            const evalDivergent = evaluateEditheLink(app.state);
            assert.equal(evalDivergent.mode, "EDITHE_REVISAO");
            assert.ok(evalDivergent.pendingReasons.includes("CURSO_DIVERGENTE"));

            const restoredEval = restoreConfirmedCourseInline(app.state);
            assert.equal(restoredEval.isSynchronized, true);
            assert.equal(app.state.course, "TI", "Restauração inline devolve a sigla original 'TI' ao campo");
            assert.equal(evaluateEditheLink(app.state).mode, "EDITHE_SINCRONIZADO");
            assert.equal(resolveEffectiveAcademicCourse(app.state), "Tecnologia da Informação");
        } finally {
            (BibliographicRagClient as any).isLiveServerAvailable = origLiveServer;
            (BibliographicRagClient as any).searchTemaE = origSearchTemaE;
            (BibliographicRagClient as any).scoreAndVaultOptions = origScoreOptions;
            (BibliographicRagClient as any).confirmSelectionInVault = origConfirmVault;
            (BibliographicRagClient as any).saveModule1Handoff = origSaveHandoff;
        }

        results.push({
            item: "ITEM-9 (M1.01-D02 — Fluxo completo com sigla 'TI' / ' TI ' preservada e 'Tecnologia da Informação' consumida em toda a cadeia)",
            passed: true,
            detail:
                "Sigla 'TI' mantida em #course-field (e espaços preservados em ' TI '), significado 'Tecnologia da Informação' entregue à orientação, RAG (busca + score), 10 temas (aprovados sem exigir literalidade do curso), handoff e pipeline (SearchAgent + FiscalAgent)."
        });
    }

    console.log("\n=== SUÍTE AUTOMATIZADA AF1-DIV-001 / M1.01-D02 (MOCKS / DETERMINÍSTICA) ===");
    for (const r of results) {
        console.log(`[PASS] ${r.item}: ${r.detail}`);
    }
    console.log(`TOTAL: ${results.length}/${results.length} baterias obrigatórias aprovadas (0 chamadas reais à IA).\n`);
}

runAf1Div001Suite().catch(err => {
    console.error("[FAIL] test_af1_div001.ts falhou:", err);
    process.exit(1);
});
