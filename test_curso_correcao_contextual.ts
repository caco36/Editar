import assert from "node:assert/strict";
import {
    confirmSelectedOptionFromEdithe10,
    evaluateEditheLink,
    resolveEffectiveAcademicCourse,
    selectProvisionalOptionFromEdithe10,
    setDefinitiveDeclarationChecked
} from "./src/logic/EditheMatrixBridge.js";
import { EditheAgent, clearValidatedCourseCache } from "./src/services/EditheAgent.js";
import { EditheJourneyUI } from "./src/ui/EditheJourneyUI.js";
import { BibliographicRagClient } from "./src/services/BibliographicRagClient.js";
import { App } from "./index.js";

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
        const evt = { type, target: this, preventDefault() {}, ...payload };
        for (const fn of this.listeners.get(type) || []) fn(evt);
        if (type === "keydown" && typeof this.onkeydown === "function") this.onkeydown(evt);
        return true;
    }
    public focus() {}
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
        if (id === "identity-inline-alert" || id === "audit-feedback-box") el.style.display = "none";
        if (id === "page-slider") el.value = "22";
        if (id === "doc-font-select") el.value = "Arial";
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

    return { elementsById };
}

async function runContextualCourseTests() {
    const origLiveServer = BibliographicRagClient.isLiveServerAvailable;
    (BibliographicRagClient as any).isLiveServerAvailable = () => false;

    const results: string[] = [];

    try {
        // ====================================================================
        // 1. Casos obrigatórios: "PEDAGOGIA", "pedagogia", "pedagojia", "pedagolia"
        // ====================================================================
        const clearVariants: Array<{
            input: string;
            mockMode: "contextual_direct" | "overcautious_model";
        }> = [
            { input: "PEDAGOGIA", mockMode: "contextual_direct" },
            { input: "pedagogia", mockMode: "contextual_direct" },
            { input: "pedagojia", mockMode: "contextual_direct" },
            { input: "pedagolia", mockMode: "contextual_direct" },
            // Também valida guarda determinística mesmo se a IA tentar parar com escrita_gramatica
            { input: "pedagojia", mockMode: "overcautious_model" },
            { input: "PEDAGOGIA", mockMode: "overcautious_model" }
        ];

        for (const variant of clearVariants) {
            const { elementsById } = installFakeDomEnvironment();
            const app = new App();
            const courseField = elementsById.get("course-field")!;
            const btnIdeasDeep = elementsById.get("btn-ideas-deep")!;

            (app.editheAgent as any).ai = {
                models: {
                    async generateContent() {
                        if (variant.mockMode === "overcautious_model") {
                            return {
                                text: JSON.stringify({
                                    reply: `Você escreveu "${variant.input}". Confirma a correção para "Pedagogia"?`,
                                    simulatedAction: "Pedir confirmação de escrita",
                                    currentStep: "A",
                                    stepLabel: "01 · Identidade",
                                    pathwayBadge: "Revisão",
                                    centralHeadline: "Confirme a correção",
                                    centralHelper: "Verifique a grafia.",
                                    verificationIssueType: "escrita_gramatica",
                                    verificationTargetItem: "Contexto acadêmico",
                                    verificationOriginal: variant.input,
                                    verificationSuggestion: "Pedagogia",
                                    uiMode: "choice_cards",
                                    quickOptions: ["Confirmar correção", "Manter como escrevi"],
                                    baseConfirmedByStudent: false,
                                    consolidatedBase: { contextoAcademico: "" },
                                    records: [
                                        {
                                            item: "Contexto acadêmico",
                                            textoOriginal: variant.input,
                                            propostaEdithe: "Pedagogia",
                                            confirmadoAluno: "",
                                            situacao: "Proposto pela EDITHE"
                                        }
                                    ]
                                })
                            };
                        }

                        return {
                            text: JSON.stringify({
                                reply: "Registrei seu curso como Pedagogia.\n\nVocê já tem um tema para o trabalho ou quer ajuda para encontrar um?",
                                simulatedAction: "Registrar curso Pedagogia ajustado pela EDITHE e avançar ao Passo B",
                                currentStep: "B",
                                stepLabel: "02 · Ponto de Partida",
                                pathwayBadge: "Jornada Ativa",
                                centralHeadline: "Você já tem um tema para o trabalho?",
                                centralHelper: "Escolha uma das opções abaixo para continuarmos.",
                                verificationIssueType: "nenhum",
                                uiMode: "choice_cards",
                                quickOptions: [
                                    "Já tenho um tema",
                                    "Tenho somente uma ideia",
                                    "Não tenho tema nem ideia",
                                    "Meu tema foi rejeitado pelo orientador"
                                ],
                                baseConfirmedByStudent: false,
                                consolidatedBase: { contextoAcademico: "Pedagogia" },
                                records: [
                                    {
                                        item: "Contexto acadêmico",
                                        textoOriginal: variant.input,
                                        propostaEdithe: "Pedagogia",
                                        confirmadoAluno: "",
                                        situacao: "Ajustado pela EDITHE"
                                    }
                                ]
                            })
                        };
                    }
                }
            };

            courseField.value = variant.input;
            courseField.oninput?.();
            btnIdeasDeep.onclick?.();
            await new Promise(resolve => setTimeout(resolve, 25));

            const session = app.state.editheSession;
            assert.equal(
                session.currentStep,
                "B",
                `"${variant.input}" (${variant.mockMode}) deve avançar diretamente para o Passo B sem etapa de confirmação`
            );
            assert.equal(
                session.pendingVerification,
                null,
                `"${variant.input}" (${variant.mockMode}) não pode abrir card de verificação`
            );
            assert.equal(courseField.value, "Pedagogia", `#course-field deve apresentar "Pedagogia"`);
            assert.equal(app.state.course, "Pedagogia");
            assert.equal(session.startedForCourse, "Pedagogia");
            assert.equal(session.consolidatedBase.contextoAcademico, "Pedagogia");
            assert.equal(app.state.editheLink?.confirmedCourse, "Pedagogia");
            assert.equal(app.state.editheLink?.confirmedCourseInput, variant.input);
            assert.equal(resolveEffectiveAcademicCourse(app.state), "Pedagogia");

            const lastEditheMsg = [...session.messages].reverse().find(m => m.role === "edithe");
            assert.ok(lastEditheMsg, "Deve haver resposta da EDITHE");
            assert.ok(
                lastEditheMsg!.text.includes("Registrei seu curso como Pedagogia."),
                `EDITHE deve comunicar "Registrei seu curso como Pedagogia." (obtido: ${lastEditheMsg!.text})`
            );
            assert.ok(
                !lastEditheMsg!.verificationBox,
                "Não deve anexar caixa de confirmação de erro evidente"
            );

            assert.ok(
                session.quickOptions.includes("Já tenho um tema"),
                "Deve exibir diretamente as opções de ponto de partida do tema"
            );

            const courseRec = session.records.find(r =>
                r.item.toLowerCase().includes("contexto")
            )!;
            assert.equal(
                courseRec.textoOriginal,
                variant.input,
                `Registro deve preservar texto original literal "${variant.input}"`
            );
            assert.equal(courseRec.propostaEdithe, "Pedagogia");
            assert.equal(
                courseRec.confirmadoAluno,
                "",
                "NÃO atribuir ao aluno uma correção feita automaticamente pelo sistema"
            );
            assert.equal(courseRec.situacao, "Ajustado pela EDITHE");

            EditheJourneyUI.renderCentralJourney(app);
            const html = elementsById.get("document-preview")!.innerHTML;
            assert.ok(html.includes(variant.input), "Tabela deve preservar o texto original");
            assert.ok(html.includes("Ajustado pela EDITHE"), "Tabela deve identificar o ajuste da EDITHE");
            assert.ok(
                !html.includes("Confirmado pelo aluno</td>") &&
                    html.includes("Ajustado pela EDITHE (sem confirmação manual atribuída ao aluno)"),
                "Não atribuir confirmação manual inexistente na UI"
            );

            results.push(`PASS: "${variant.input}" (${variant.mockMode}) -> Pedagogia direto ao Passo B`);
        }

        // ====================================================================
        // 2. Preservação integral ao longo da jornada até revisão final e aceite definitivo
        // ====================================================================
        {
            const { elementsById } = installFakeDomEnvironment();
            const app = new App();
            const courseField = elementsById.get("course-field")!;
            const btnIdeasDeep = elementsById.get("btn-ideas-deep")!;
            let stepNum = 0;

            const validSubtitles = [
                "estratégias de leitura nos anos iniciais",
                "práticas mediadoras de compreensão leitora",
                "intervenções pedagógicas na fluência inicial",
                "formação leitora no ciclo de alfabetização",
                "recursos didáticos para decodificação textual",
                "acompanhamento docente nas etapas de escrita",
                "dinâmicas dialógicas em turmas alfabetizadoras",
                "avaliação formativa da leitura nos anos iniciais",
                "letramento escolar com apoio docente contínuo",
                "superação gradual de entraves na leitura inicial"
            ];

            (app.editheAgent as any).ai = {
                models: {
                    async generateContent() {
                        stepNum += 1;
                        if (stepNum === 1) {
                            return {
                                text: JSON.stringify({
                                    reply: "Registrei seu curso como Pedagogia.\n\nVocê já tem um tema para o trabalho?",
                                    simulatedAction: "Avançar ao Passo B",
                                    currentStep: "B",
                                    stepLabel: "02 · Ponto de Partida",
                                    pathwayBadge: "Jornada Ativa",
                                    centralHeadline: "Você já tem um tema?",
                                    centralHelper: "Escolha como deseja iniciar.",
                                    verificationIssueType: "nenhum",
                                    uiMode: "choice_cards",
                                    quickOptions: ["Já tenho um tema", "Não tenho tema nem ideia"],
                                    baseConfirmedByStudent: false,
                                    consolidatedBase: { contextoAcademico: "Pedagogia" },
                                    records: [
                                        {
                                            item: "Contexto acadêmico",
                                            textoOriginal: "pedagojia",
                                            propostaEdithe: "Pedagogia",
                                            confirmadoAluno: "",
                                            situacao: "Ajustado pela EDITHE"
                                        }
                                    ]
                                })
                            };
                        }
                        if (stepNum === 2) {
                            return {
                                text: JSON.stringify({
                                    reply: "Consolidado para revisão no Passo I.",
                                    simulatedAction: "Apresentar revisão do Passo I",
                                    currentStep: "I",
                                    stepLabel: "09 · Revisão Final da Base",
                                    pathwayBadge: "Revisão",
                                    centralHeadline: "Revise sua base",
                                    centralHelper: "Confira antes de gerar os temas.",
                                    verificationIssueType: "nenhum",
                                    uiMode: "review_table",
                                    quickOptions: [],
                                    baseConfirmedByStudent: false,
                                    consolidatedBase: {
                                        contextoAcademico: "Pedagogia",
                                        nivelETipo: "Graduação · TCC (Monografia)",
                                        temaDelimitado:
                                            "MEDIAÇÃO DOCENTE NA ALFABETIZAÇÃO: estratégias para leitura nos anos iniciais",
                                        problemaPesquisa:
                                            "Como a mediação docente favorece a compreensão leitora nos anos iniciais do Ensino Fundamental?",
                                        objetivoGeral:
                                            "Analisar estratégias de mediação docente voltadas à superação de dificuldades de leitura nos anos iniciais.",
                                        objetivosEspecificos: [
                                            "Caracterizar o processo de alfabetização e compreensão leitora nos anos iniciais.",
                                            "Identificar estratégias de mediação docente aplicadas às dificuldades iniciais de leitura.",
                                            "Avaliar contribuições pedagógicas de práticas mediadoras descritas na literatura recente."
                                        ],
                                        condicoesRestricoes: "Revisão bibliográfica de 22 páginas.",
                                        pendenciasVerificacao: "Nenhuma pendência aberta."
                                    },
                                    records: [
                                        {
                                            item: "Contexto acadêmico",
                                            textoOriginal: "Pedagogia", // Simula modelo tentando apagar "pedagojia" e atribuir ao aluno
                                            propostaEdithe: "Pedagogia",
                                            confirmadoAluno: "Pedagogia",
                                            situacao: "Confirmado pelo aluno"
                                        },
                                        {
                                            item: "Problema de pesquisa",
                                            textoOriginal: "",
                                            propostaEdithe:
                                                "Como a mediação docente favorece a compreensão leitora nos anos iniciais do Ensino Fundamental?",
                                            confirmadoAluno:
                                                "Como a mediação docente favorece a compreensão leitora nos anos iniciais do Ensino Fundamental?",
                                            situacao: "Confirmado pelo aluno"
                                        },
                                        {
                                            item: "Objetivo geral",
                                            textoOriginal: "",
                                            propostaEdithe:
                                                "Analisar estratégias de mediação docente voltadas à superação de dificuldades de leitura nos anos iniciais.",
                                            confirmadoAluno:
                                                "Analisar estratégias de mediação docente voltadas à superação de dificuldades de leitura nos anos iniciais.",
                                            situacao: "Confirmado pelo aluno"
                                        },
                                        {
                                            item: "Objetivos específicos",
                                            textoOriginal: "",
                                            propostaEdithe: "1; 2; 3",
                                            confirmadoAluno: JSON.stringify([
                                                "Caracterizar o processo de alfabetização e compreensão leitora nos anos iniciais.",
                                                "Identificar estratégias de mediação docente aplicadas às dificuldades iniciais de leitura.",
                                                "Avaliar contribuições pedagógicas de práticas mediadoras descritas na literatura recente."
                                            ]),
                                            situacao: "Confirmado pelo aluno"
                                        }
                                    ]
                                })
                            };
                        }
                        if (stepNum === 3) {
                            return {
                                text: JSON.stringify(
                                    validSubtitles.map(sub => ({
                                        titulo: `MEDIAÇÃO DOCENTE NA ALFABETIZAÇÃO: ${sub}`,
                                        descricaoVariacao: `Recorte temático sobre ${sub}.`,
                                        problema:
                                            "Como a mediação docente favorece a compreensão leitora nos anos iniciais do Ensino Fundamental?",
                                        objetivoGeral:
                                            "Analisar estratégias de mediação docente voltadas à superação de dificuldades de leitura nos anos iniciais.",
                                        objetivosEspecificos: [
                                            "Caracterizar o processo de alfabetização e compreensão leitora nos anos iniciais.",
                                            "Identificar estratégias de mediação docente aplicadas às dificuldades iniciais de leitura.",
                                            "Avaliar contribuições pedagógicas de práticas mediadoras descritas na literatura recente."
                                        ]
                                    }))
                                )
                            };
                        }
                        return {
                            text: JSON.stringify(
                                validSubtitles.map((sub, idx) => ({
                                    id: idx,
                                    tituloAuditado: EditheAgent.normalizeConstitutionalTitle(
                                        `MEDIAÇÃO DOCENTE NA ALFABETIZAÇÃO: ${sub}`,
                                        app.state.editheSession.consolidatedBase
                                    ),
                                    aprovado: true,
                                    motivo: "Coerente com a área de Pedagogia e com a base."
                                }))
                            )
                        };
                    }
                }
            };

            courseField.value = "pedagojia";
            courseField.oninput?.();
            btnIdeasDeep.onclick?.();
            await new Promise(resolve => setTimeout(resolve, 25));

            await app.handleEditheMessage(
                "Quero estudar mediação docente na leitura nos anos iniciais.",
                undefined,
                false,
                "central"
            );
            const recPassoI = app.state.editheSession.records.find(r =>
                r.item.toLowerCase().includes("contexto")
            )!;
            assert.equal(recPassoI.textoOriginal, "pedagojia");
            assert.equal(recPassoI.confirmadoAluno, "");
            assert.equal(recPassoI.situacao, "Ajustado pela EDITHE");

            await app.handleEditheMessage(
                "Confirmo integralmente a base apresentada na tabela de revisão.",
                undefined,
                false,
                "central"
            );
            assert.equal(app.state.editheSession.currentStep, "CONFIRMED");
            assert.equal(app.state.editheSession.baseConfirmedByStudent, true);
            assert.equal(app.state.editheSession.consolidatedBase.contextoAcademico, "Pedagogia");
            const recConfirmed = app.state.editheSession.records.find(r =>
                r.item.toLowerCase().includes("contexto")
            )!;
            assert.equal(recConfirmed.textoOriginal, "pedagojia", "Original preservado mesmo após CONFIRMED");
            assert.equal(recConfirmed.confirmadoAluno, "", "Sistema não atribui confirmação ao aluno após CONFIRMED");
            assert.equal(recConfirmed.situacao, "Ajustado pela EDITHE");

            assert.ok(app.state.editheSession.generatedThemes10.length >= 10, "Lote gerado com sucesso para Pedagogia");
            selectProvisionalOptionFromEdithe10(app.state, "OPT-01");
            const beforeAcceptEval = evaluateEditheLink(app.state);
            assert.equal(beforeAcceptEval.isSynchronized, false);
            assert.equal(beforeAcceptEval.pendingReasons.includes("OPCAO_NAO_CONFIRMADA"), true);
            const blockedWithoutCheckbox = confirmSelectedOptionFromEdithe10(app.state, "OPT-01");
            assert.equal(blockedWithoutCheckbox.isSynchronized, false);
            setDefinitiveDeclarationChecked(app.state, true);
            const finalEval = confirmSelectedOptionFromEdithe10(app.state, "OPT-01");
            assert.equal(finalEval.isSynchronized, true);
            assert.equal(finalEval.mode, "EDITHE_SINCRONIZADO");
            assert.equal(app.state.editheLink?.confirmedCourse, "Pedagogia");

            results.push("PASS: Atribuição 'pedagojia' preservada até aceite definitivo sem atribuir ao aluno");
        }

        // ====================================================================
        // 3. Autonomia em sigla identificável ("TI") vs Ambiguidade real ("XPT") e dúvida expressa ("Acho que...", "talvez...", "Pedagogia?")
        // ====================================================================
        {
            clearValidatedCourseCache();
            const { elementsById } = installFakeDomEnvironment();
            const appAutoTi = new App();
            const courseFieldAuto = elementsById.get("course-field")!;
            const btnIdeasDeepAuto = elementsById.get("btn-ideas-deep")!;
            (appAutoTi.editheAgent as any).ai = {
                models: {
                    async generateContent() {
                        return {
                            text: JSON.stringify({
                                reply: "Registrei sua área como Tecnologia da Informação.",
                                currentStep: "B",
                                stepLabel: "02 · Ponto de Partida",
                                pathwayBadge: "Jornada Ativa",
                                centralHeadline: "Ponto de partida em Tecnologia da Informação",
                                centralHelper: "Escolha como começar.",
                                verificationIssueType: "nenhum",
                                uiMode: "choice_cards",
                                quickOptions: ["Já tenho um tema", "Tenho somente uma ideia"],
                                baseConfirmedByStudent: false,
                                consolidatedBase: { contextoAcademico: "Tecnologia da Informação" },
                                records: [
                                    {
                                        item: "Contexto acadêmico",
                                        textoOriginal: "TI",
                                        propostaEdithe: "Tecnologia da Informação",
                                        confirmadoAluno: "",
                                        situacao: "Ajustado pela EDITHE"
                                    }
                                ]
                            })
                        };
                    }
                }
            };
            courseFieldAuto.value = "TI";
            courseFieldAuto.oninput?.();
            btnIdeasDeepAuto.onclick?.();
            await new Promise(resolve => setTimeout(resolve, 25));
            const tiSession = appAutoTi.state.editheSession;
            assert.equal(tiSession.currentStep, "B", "TI com sentido claro avança com autonomia ao Passo B");
            assert.equal(tiSession.consolidatedBase.contextoAcademico, "Tecnologia da Informação");
            assert.equal(courseFieldAuto.value, "TI", "Campo Disciplina preserva a sigla original 'TI'");
            const tiRec = tiSession.records.find(r => r.item.toLowerCase().includes("contexto"))!;
            assert.equal(tiRec.textoOriginal, "TI");
            assert.equal(tiRec.propostaEdithe, "Tecnologia da Informação");
            assert.equal(tiRec.confirmadoAluno, "");
            assert.equal(tiRec.situacao, "Ajustado pela EDITHE");
            results.push("PASS: sigla contextualmente clara 'TI' -> autoajustada para 'Tecnologia da Informação' no Passo B");
        }

        {
            const ambiguityInputs = [
                {
                    input: "XPT",
                    label: "sigla desconhecida XPT sem expansão clara",
                    modelPayload: {
                        reply: "A qual área ou disciplina XPT se refere?",
                        currentStep: "A",
                        stepLabel: "01 · Identidade",
                        pathwayBadge: "Esclarecimento",
                        centralHeadline: "Confirme a área",
                        centralHelper: "A sigla pode permanecer no campo.",
                        verificationIssueType: "ambiguidade",
                        verificationTargetItem: "Contexto acadêmico",
                        verificationOriginal: "XPT",
                        verificationSuggestion: "",
                        uiMode: "text_field",
                        quickOptions: [],
                        baseConfirmedByStudent: false,
                        consolidatedBase: { contextoAcademico: "" },
                        records: [
                            {
                                item: "Contexto acadêmico",
                                textoOriginal: "XPT",
                                propostaEdithe: "Aguardando esclarecimento da área/disciplina pelo aluno",
                                confirmadoAluno: "",
                                situacao: "Proposto pela EDITHE"
                            }
                        ]
                    }
                },
                {
                    input: "Acho que é Pedagogia",
                    label: "dúvida expressa 'Acho que é Pedagogia' mesmo sob mock agressivo",
                    modelPayload: {
                        reply: "Registrei seu curso como Pedagogia. Vamos ao tema?",
                        currentStep: "B",
                        stepLabel: "02 · Ponto de Partida",
                        pathwayBadge: "Jornada Ativa",
                        centralHeadline: "Ponto de partida",
                        centralHelper: "Escolha.",
                        verificationIssueType: "nenhum",
                        uiMode: "choice_cards",
                        quickOptions: ["Já tenho um tema", "Não tenho tema nem ideia"],
                        baseConfirmedByStudent: false,
                        consolidatedBase: { contextoAcademico: "Pedagogia" },
                        records: [
                            {
                                item: "Contexto acadêmico",
                                textoOriginal: "Acho que é Pedagogia",
                                propostaEdithe: "Pedagogia",
                                confirmadoAluno: "Pedagogia",
                                situacao: "Confirmado pelo aluno"
                            }
                        ]
                    }
                },
                {
                    input: "talvez Tecnologia Industrial",
                    label: "dúvida expressa 'talvez Tecnologia Industrial'",
                    modelPayload: {
                        reply: "Ótimo! Registrei Tecnologia Industrial.",
                        currentStep: "B",
                        stepLabel: "02 · Ponto de Partida",
                        pathwayBadge: "Jornada Ativa",
                        centralHeadline: "Ponto de partida",
                        centralHelper: "Escolha.",
                        verificationIssueType: "nenhum",
                        uiMode: "choice_cards",
                        quickOptions: ["Já tenho um tema", "Não tenho tema nem ideia"],
                        baseConfirmedByStudent: false,
                        consolidatedBase: { contextoAcademico: "Tecnologia Industrial" },
                        records: [
                            {
                                item: "Contexto acadêmico",
                                textoOriginal: "talvez Tecnologia Industrial",
                                propostaEdithe: "Tecnologia Industrial",
                                confirmadoAluno: "",
                                situacao: "Ajustado pela EDITHE"
                            }
                        ]
                    }
                },
                {
                    input: "Pedagogia?",
                    label: "dúvida com interrogação 'Pedagogia?'",
                    modelPayload: {
                        reply: "Registrei Pedagogia.",
                        currentStep: "B",
                        stepLabel: "02 · Ponto de Partida",
                        pathwayBadge: "Jornada Ativa",
                        centralHeadline: "Ponto de partida",
                        centralHelper: "Escolha.",
                        verificationIssueType: "nenhum",
                        uiMode: "choice_cards",
                        quickOptions: ["Já tenho um tema", "Não tenho tema nem ideia"],
                        baseConfirmedByStudent: false,
                        consolidatedBase: { contextoAcademico: "Pedagogia" },
                        records: []
                    }
                }
            ];

            for (const testCase of ambiguityInputs) {
                const { elementsById } = installFakeDomEnvironment();
                const app = new App();
                const courseField = elementsById.get("course-field")!;
                const btnIdeasDeep = elementsById.get("btn-ideas-deep")!;

                (app.editheAgent as any).ai = {
                    models: {
                        async generateContent() {
                            return { text: JSON.stringify(testCase.modelPayload) };
                        }
                    }
                };

                courseField.value = testCase.input;
                courseField.oninput?.();
                btnIdeasDeep.onclick?.();
                await new Promise(resolve => setTimeout(resolve, 25));

                const session = app.state.editheSession;
                assert.equal(
                    session.currentStep,
                    "A",
                    `${testCase.label}: deve permanecer no Passo A solicitando esclarecimento`
                );
                assert.equal(
                    session.pendingVerification?.awaitingConfirmation,
                    true,
                    `${testCase.label}: deve exibir card existente aguardando esclarecimento`
                );
                assert.equal(
                    session.consolidatedBase.contextoAcademico,
                    "",
                    `${testCase.label}: não pode gravar contexto confirmado sem esclarecimento`
                );
                assert.equal(
                    courseField.value,
                    testCase.input,
                    `${testCase.label}: campo não deve ser reescrito automaticamente diante de dúvida/ambiguidade`
                );
                const rec = session.records.find(r => r.item.toLowerCase().includes("contexto"))!;
                assert.equal(rec.textoOriginal, testCase.input);
                assert.equal(rec.confirmadoAluno, "");
                assert.equal(rec.situacao, "Proposto pela EDITHE");

                EditheJourneyUI.renderCentralJourney(app);
                const html = elementsById.get("document-preview")!.innerHTML;
                assert.ok(
                    html.includes("eh-proposal-spotlight"),
                    `${testCase.label}: deve renderizar o card existente de esclarecimento`
                );

                results.push(`PASS: ${testCase.label} -> retido no Passo A com card existente`);
            }
        }
    } finally {
        clearValidatedCourseCache();
        (BibliographicRagClient as any).isLiveServerAvailable = origLiveServer;
    }

    console.log("\n=== SUÍTE DE TRATAMENTO CONTEXTUAL E CONFIRMAÇÃO DO CURSO ===");
    for (const line of results) console.log(line);
    console.log(`TOTAL: ${results.length}/${results.length} cenários aprovados.\n`);
}

runContextualCourseTests().catch(err => {
    console.error("[FAIL] test_curso_correcao_contextual.ts falhou:", err);
    process.exit(1);
});
