import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
    DEFINITIVE_ACCEPTANCE_LOCKED_MESSAGE,
    DEFINITIVE_CONFIRM_BUTTON_LABEL,
    DEFINITIVE_DECLARATION_CHECKBOX_LABEL,
    DEFINITIVE_WARNING_HEADING,
    RECHOICE_AVAILABLE_MESSAGE,
    RECHOICE_TRIGGERED_MESSAGE,
    RECHOICE_USED_MESSAGE,
    captureBaseConfirmationSnapshot,
    computeBaseFingerprint,
    computeResearchOptionFingerprint,
    confirmEditedTitleSameResearch,
    evaluateEditheLink,
    isDefinitiveAcceptanceCompleted,
    isRechoiceUsedInWork,
    prepareEditheSessionForReview,
    triggerSingleRechoiceToEdithe
} from "./src/logic/EditheMatrixBridge.js";
import {
    EditheAgent,
    type EditheConsolidatedBase,
    type EditheRecordItem,
    type EditheResearchOption,
    type EditheSessionState
} from "./src/services/EditheAgent.js";
import { StorageService } from "./src/services/StorageService.js";
import { EditheJourneyUI } from "./src/ui/EditheJourneyUI.js";
import { App } from "./index.js";

// ============================================================================
// DOM MÍNIMO DETERMINÍSTICO PARA TESTAR O FLUXO COMPLETO NA CLASSE App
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
    public readOnly: boolean = false;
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
        return new FakeElement("", "DIV");
    }

    public querySelectorAll(): FakeElement[] {
        return [];
    }

    public closest(): FakeElement | null {
        return null;
    }

    public scrollIntoView() {}
}

function installFakeDomEnvironment(sharedStorage?: Map<string, string>) {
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
        "theme-lock-note",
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
        const tag =
            id.includes("field") || id.includes("slider") || id.includes("switch")
                ? "INPUT"
                : id === "doc-font-select"
                  ? "SELECT"
                  : id.startsWith("btn-") || id.startsWith("tab-")
                    ? "BUTTON"
                    : "DIV";
        const el = new FakeElement(id, tag);
        if (id === "identity-inline-alert" || id === "audit-feedback-box") {
            el.style.display = "none";
        }
        if (id === "page-slider") el.value = "22";
        if (id === "doc-font-select") el.value = "Arial";
        if (id === "theme-field") {
            el.readOnly = true;
            el.disabled = true;
        }
        elementsById.set(id, el);
    }

    const storageMap = sharedStorage || new Map<string, string>();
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

    return { elementsById, fakeLocalStorage, storageMap };
}

function buildResearchFixtureBatch(
    course: string,
    batchLabel: string = "LOTE-1"
): {
    base: EditheConsolidatedBase;
    records: EditheRecordItem[];
    options: EditheResearchOption[];
} {
    const cleanCourse = course.trim();
    const base: EditheConsolidatedBase = {
        contextoAcademico: cleanCourse,
        nivelETipo: "Graduação · TCC (Monografia)",
        temaDelimitado: `Formação Docente no Ensino Fundamental (${batchLabel}): mediação pedagógica inclusiva`,
        problemaPesquisa: `Como estratégias de mediação pedagógica qualificam a aprendizagem inclusiva na base ${batchLabel}?`,
        objetivoGeral: `Analisar estratégias de mediação pedagógica inclusiva aplicáveis ao contexto ${batchLabel}.`,
        objetivosEspecificos: [
            `Identificar fundamentos conceituais da mediação inclusiva no ciclo ${batchLabel}.`,
            `Descrever práticas didáticas adaptativas voltadas à participação discente em ${batchLabel}.`,
            `Avaliar limites e possibilidades institucionais da formação docente contínua no eixo ${batchLabel}.`
        ],
        condicoesRestricoes: "Revisão bibliográfica sistemática em língua portuguesa.",
        pendenciasVerificacao: "Nenhuma pendência aberta."
    };

    const originFp = computeBaseFingerprint(base);
    const records: EditheRecordItem[] = [
        {
            item: "Contexto acadêmico",
            textoOriginal: cleanCourse,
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

    const options: EditheResearchOption[] = [
        {
            id: "OPT-01",
            titulo: `Mediação Pedagógica Inclusiva (${batchLabel}): práticas docentes nos anos iniciais`,
            descricaoVariacao: "Enfoque prático em estratégias de sala de aula",
            enfoqueVariacao: "Enfoque prático em estratégias de sala de aula",
            problema: `De que forma práticas de mediação pedagógica fortalecem a inclusão escolar no recorte ${batchLabel}?`,
            objetivoGeral: `Investigar práticas docentes de mediação inclusiva nos anos iniciais (${batchLabel}).`,
            objetivosEspecificos: [
                `Mapear barreiras didáticas enfrentadas nos anos iniciais (${batchLabel}).`,
                `Examinar recursos pedagógicos adaptativos documentados na literatura (${batchLabel}).`,
                `Sistematizar diretrizes de acompanhamento pedagógico inclusivo (${batchLabel}).`
            ],
            originBaseFingerprint: originFp,
            originThemesFingerprint: `tfp-${batchLabel.toLowerCase()}`,
            preservaElementosOriginais: false
        },
        {
            id: "OPT-02",
            titulo: `Formação Continuada Docente (${batchLabel}): impactos na inclusão escolar efetiva`,
            descricaoVariacao: "Enfoque na capacitação institucional dos professores",
            enfoqueVariacao: "Enfoque na capacitação institucional dos professores",
            problema: `Em que medida a formação continuada docente amplia a inclusão escolar no eixo ${batchLabel}?`,
            objetivoGeral: `Avaliar os efeitos da formação continuada docente para a inclusão escolar (${batchLabel}).`,
            objetivosEspecificos: [
                `Caracterizar modelos recentes de formação continuada em educação inclusiva (${batchLabel}).`,
                `Relacionar competências formativas docentes ao atendimento educacional especializado (${batchLabel}).`,
                `Discutir desafios de política escolar para implementação formativa (${batchLabel}).`
            ],
            originBaseFingerprint: originFp,
            originThemesFingerprint: `tfp-${batchLabel.toLowerCase()}`,
            preservaElementosOriginais: false
        },
        {
            id: "OPT-03",
            titulo: `Currículo Adaptado e Inclusão (${batchLabel}): articulação entre teoria e escola`,
            descricaoVariacao: "Enfoque curricular mantendo base metodológica original",
            enfoqueVariacao: "Enfoque curricular mantendo base metodológica original",
            problema: base.problemaPesquisa,
            objetivoGeral: base.objetivoGeral,
            objetivosEspecificos: [...base.objetivosEspecificos],
            originBaseFingerprint: originFp,
            originThemesFingerprint: `tfp-${batchLabel.toLowerCase()}`,
            preservaElementosOriginais: true
        }
    ];

    return { base, records, options };
}

function hydrateSessionWithConfirmedBaseAndBatch(
    app: App,
    course: string,
    batchLabel: string = "LOTE-1"
) {
    const fixture = buildResearchFixtureBatch(course, batchLabel);
    const session = EditheAgent.createInitialState(course);
    session.active = true;
    session.paused = false;
    session.startedForCourse = course.trim();
    session.initialCourseVerified = true;
    session.currentStep = "CONFIRMED";
    session.baseConfirmedByStudent = true;
    session.pendingVerification = null;
    session.consolidatedBase = fixture.base;
    session.records = fixture.records;
    session.generatedThemes10 = fixture.options;
    session.uiMode = "themes_10";
    session.provisionalOptionId = null;
    session.confirmedOptionFrom10 = null;
    session.selectedThemeFrom10 = "";
    session.rechoiceUsed = false;
    session.rechoiceInProgress = false;
    session.definitiveAcceptance = {
        accepted: false,
        declarationChecked: false,
        acceptedAt: null,
        optionId: null
    };
    session.messages = [
        { role: "user", text: course, timestamp: "10:00" },
        { role: "edithe", text: `Opções geradas (${batchLabel}).`, timestamp: "10:01" }
    ];

    app.state.course = course;
    app.state.theme = "";
    app.state.editheSession = session;
    app.state.editheLink = captureBaseConfirmationSnapshot({
        session,
        currentCourse: course,
        previousLink: app.state.editheLink
    });
    (app as any).centerMode = "edithe";
    (app as any).editheUnlocked = true;

    const courseEl = document.getElementById("course-field") as HTMLInputElement | null;
    const themeEl = document.getElementById("theme-field") as HTMLInputElement | null;
    if (courseEl) courseEl.value = course;
    if (themeEl) themeEl.value = "";

    (app as any).update();
    app.render();
    return fixture;
}

async function runTests() {
    console.log("=== TESTE E2E DETERMINÍSTICO: ESCOLHA, REESCOLHA ÚNICA (1x) E ACEITE DEFINITIVO ===");

    // ------------------------------------------------------------------------
    // 1. HTML + CONDUÇÃO OBRIGATÓRIA + AUSÊNCIA DE ATALHO MANUAL / TESTE
    // ------------------------------------------------------------------------
    {
        const indexHtml = fs.readFileSync(path.resolve("index.html"), "utf8");
        assert.ok(
            /<input[^>]*id="theme-field"[^>]*readonly[^>]*disabled/i.test(indexHtml),
            "index.html deve manter #theme-field bloqueado com readonly e disabled na carga inicial."
        );
        assert.ok(
            indexHtml.includes("id=\"theme-lock-note\""),
            "index.html deve exibir aviso #theme-lock-note de preenchimento automático via EDITHE."
        );

        const { elementsById } = installFakeDomEnvironment();
        const app = new App();
        app.render();

        const previewHtml = elementsById.get("document-preview")!.innerHTML;
        assert.ok(
            !previewHtml.includes("preencha o Módulo 2 ao lado"),
            "Boas-vindas não deve instruir preenchimento manual do Módulo 2."
        );
        assert.ok(
            previewHtml.includes("Construa e confirme sua escolha com a Edithe"),
            "Boas-vindas deve orientar a jornada obrigatória pela EDITHE."
        );

        const courseInput = elementsById.get("course-field")!;
        const themeInput = elementsById.get("theme-field")!;
        const btnMain = elementsById.get("btn-gen-sumario")!;

        courseInput.value = "Pedagogia";
        courseInput.oninput?.();

        assert.equal(themeInput.readOnly, true, "#theme-field deve permanecer readOnly sem escolha na EDITHE.");
        assert.equal(themeInput.disabled, true, "#theme-field deve permanecer disabled sem escolha na EDITHE.");

        // Tentativa de injeção manual e atalho TESTE na UI
        themeInput.value = "TESTE";
        themeInput.oninput?.();
        assert.equal(app.state.theme, "", "oninput manual não deve alterar app.state.theme.");
        assert.equal(btnMain.disabled, true, "Atalho manual 'TESTE' não pode liberar #btn-gen-sumario na UI.");

        themeInput.value = "Tema Digitado Manualmente: tentativa de burlar Edithe";
        themeInput.oninput?.();
        assert.equal(app.state.theme, "", "Digitação manual no Módulo II não deve preencher app.state.theme.");
        assert.equal(btnMain.disabled, true, "#btn-gen-sumario deve permanecer bloqueado sem aceite definitivo na EDITHE.");
        console.log("[PASS] 1. Condução obrigatória via EDITHE validada: #theme-field bloqueado e sem atalho manual.");
    }

    // ------------------------------------------------------------------------
    // 2. OPÇÕES GERADAS, MAS NENHUMA ESCOLHIDA -> MÓDULO II BLOQUEADO
    // ------------------------------------------------------------------------
    {
        const { elementsById } = installFakeDomEnvironment();
        const app = new App();
        hydrateSessionWithConfirmedBaseAndBatch(app, "Pedagogia", "LOTE-1");

        const themeInput = elementsById.get("theme-field")!;
        const btnMain = elementsById.get("btn-gen-sumario")!;
        const previewHtml = elementsById.get("document-preview")!.innerHTML;

        assert.equal(app.state.theme, "", "Nenhuma opção escolhida -> state.theme vazio.");
        assert.equal(themeInput.value, "", "Nenhuma opção escolhida -> #theme-field vazio.");
        assert.equal(themeInput.disabled, true, "Nenhuma opção escolhida -> #theme-field disabled.");
        assert.equal(themeInput.readOnly, true, "#theme-field permanece readOnly.");
        assert.equal(btnMain.disabled, true, "#btn-gen-sumario bloqueado enquanto nenhuma opção foi escolhida.");

        assert.ok(previewHtml.includes(RECHOICE_AVAILABLE_MESSAGE), "Deve exibir aviso de 1 oportunidade de reescolha disponível.");
        assert.ok(previewHtml.includes("eh-definitive-review-pending-notice"), "Deve exibir aviso solicitando seleção para revisar no quadro único.");
        assert.ok(!previewHtml.includes("id=\"eh-definitive-review-box\""), "Quadro de revisão definitiva só aparece após escolha.");

        const evalRes = evaluateEditheLink(app.state);
        assert.equal(evalRes.mode, "EDITHE_REVISAO");
        assert.ok(evalRes.pendingReasons.includes("OPCAO_NAO_CONFIRMADA"));
        console.log("[PASS] 2. Opções geradas sem escolha: Módulo II permanece bloqueado e banner de reescolha visível.");
    }

    // ------------------------------------------------------------------------
    // 3. ESCOLHA PROVISÓRIA + TROCA NO MESMO LOTE + QUADRO ÚNICO + MARCAÇÃO DA CAIXA
    // ------------------------------------------------------------------------
    {
        const { elementsById } = installFakeDomEnvironment();
        const app = new App();
        const fixture = hydrateSessionWithConfirmedBaseAndBatch(app, "Pedagogia", "LOTE-1");
        const opt1 = fixture.options[0];
        const opt2 = fixture.options[1];

        app.selectProvisionalOptionFromEdithe10("OPT-01");

        const themeInput = elementsById.get("theme-field")!;
        const btnMain = elementsById.get("btn-gen-sumario")!;
        let previewHtml = elementsById.get("document-preview")!.innerHTML;

        assert.equal(app.state.theme, opt1.titulo, "Seleção deve preencher automaticamente o tema no Módulo II.");
        assert.equal(themeInput.value, opt1.titulo, "#theme-field deve refletir o título da opção escolhida.");
        assert.equal(themeInput.readOnly, true, "Após escolha, #theme-field continua sem edição manual (readOnly=true).");
        assert.equal(themeInput.disabled, false, "#theme-field fica habilitado apenas para exibição somente-leitura.");
        assert.equal(btnMain.disabled, true, "Apenas selecionar opção não libera Processar Estrutura.");

        // Verifica presença dos 4 elementos + aviso obrigatório + checkbox desmarcada + botão bloqueado
        assert.ok(previewHtml.includes("id=\"eh-definitive-review-box\""), "Deve renderizar o quadro único de revisão.");
        assert.ok(previewHtml.includes(opt1.titulo), "Quadro deve mostrar o tema completo.");
        assert.ok(previewHtml.includes(opt1.problema), "Quadro deve mostrar o problema de pesquisa completo.");
        assert.ok(previewHtml.includes(opt1.objetivoGeral), "Quadro deve mostrar o objetivo geral completo.");
        for (const obj of opt1.objetivosEspecificos) {
            assert.ok(previewHtml.includes(obj), `Quadro deve exibir todos os objetivos específicos (${obj}).`);
        }
        assert.ok(previewHtml.includes(DEFINITIVE_WARNING_HEADING), "Deve conter título exato ATENÇÃO — CONFIRMAÇÃO DEFINITIVA.");
        assert.ok(previewHtml.includes(DEFINITIVE_DECLARATION_CHECKBOX_LABEL), "Deve conter texto exato da declaração.");
        assert.ok(previewHtml.includes(DEFINITIVE_CONFIRM_BUTTON_LABEL), "Deve conter botão 'Confirmar definitivamente e prosseguir'.");
        assert.ok(
            /<button[^>]*id="eh-btn-definitive-confirm"[^>]*disabled/i.test(previewHtml),
            "Botão 'Confirmar definitivamente e prosseguir' deve iniciar desabilitado com caixa desmarcada."
        );
        assert.ok(
            !previewHtml.includes("CONFIRMAR ESTA OPÇÃO PARA O SUMÁRIO"),
            "Não deve existir atalho antigo de confirmação sem passar pelo quadro definitivo."
        );

        // Marca a caixa de declaração -> habilita botão definitivo, MAS mantém Processar Estrutura bloqueado!
        app.toggleDefinitiveDeclaration(true);
        previewHtml = elementsById.get("document-preview")!.innerHTML;
        assert.equal(app.state.editheSession.definitiveAcceptance?.declarationChecked, true);
        assert.ok(
            !/<button[^>]*id="eh-btn-definitive-confirm"[^>]*disabled/i.test(previewHtml),
            "Após marcar a caixa, 'Confirmar definitivamente e prosseguir' deve ser habilitado."
        );
        assert.equal(
            btnMain.disabled,
            true,
            "Marcar a caixa SEM clicar em 'Confirmar definitivamente e prosseguir' deve manter Processar Estrutura bloqueado."
        );

        // Troca para OPT-02 no MESMO lote antes do aceite definitivo -> não consome reescolha e reseta caixa
        app.selectProvisionalOptionFromEdithe10("OPT-02");
        previewHtml = elementsById.get("document-preview")!.innerHTML;

        assert.equal(app.state.theme, opt2.titulo, "Troca no mesmo lote deve atualizar o tema no Módulo II.");
        assert.equal(isRechoiceUsedInWork(app.state), false, "Troca entre opções do mesmo lote NÃO consome a oportunidade de reescolha.");
        assert.equal(app.state.editheSession.definitiveAcceptance?.declarationChecked, false, "Trocar de opção deve resetar a caixa de leitura.");
        assert.ok(previewHtml.includes(opt2.problema), "Quadro de revisão deve atualizar para o problema da OPT-02.");
        assert.ok(previewHtml.includes(opt2.objetivoGeral), "Quadro de revisão deve atualizar para o objetivo geral da OPT-02.");
        assert.ok(
            /<button[^>]*id="eh-btn-definitive-confirm"[^>]*disabled/i.test(previewHtml),
            "Após trocar de opção no lote, o botão definitivo volta a ficar desabilitado até nova marcação."
        );
        assert.equal(btnMain.disabled, true);
        console.log("[PASS] 3. Escolha, quadro integral, bloqueio com caixa marcada e troca no mesmo lote sem consumir reescolha validados.");
    }

    // ------------------------------------------------------------------------
    // 4. USO DA REESCOLHA ÚNICA (1x), RECRIAÇÃO E BLOQUEIO DE SEGUNDO RETORNO
    // ------------------------------------------------------------------------
    {
        const { elementsById } = installFakeDomEnvironment();
        const app = new App();
        hydrateSessionWithConfirmedBaseAndBatch(app, "Pedagogia", "LOTE-1");
        app.selectProvisionalOptionFromEdithe10("OPT-01");

        // Consome a única oportunidade de reescolha
        app.useSingleRechoiceToEdithe();

        assert.equal(app.state.editheSession.rechoiceUsed, true, "rechoiceUsed deve passar para true.");
        assert.equal(app.state.editheSession.rechoiceInProgress, true, "rechoiceInProgress deve iniciar como true.");
        assert.equal(app.state.editheLink?.rechoiceUsed, true);
        assert.equal(app.state.theme, "", "Ao usar reescolha, o tema do Módulo II deve ser limpo.");
        assert.equal(elementsById.get("theme-field")!.disabled, true, "#theme-field volta a ficar bloqueado.");
        assert.equal(elementsById.get("btn-gen-sumario")!.disabled, true);
        assert.ok(
            app.state.editheSession.messages.some(m => m.text.includes(RECHOICE_TRIGGERED_MESSAGE)),
            "Deve registrar mensagem exata informando o acionamento da única oportunidade de reescolha."
        );

        // Simula recriação do segundo lote (com 0 chamadas externas à rede via mock do agente)
        const batch2 = buildResearchFixtureBatch("Pedagogia", "LOTE-2");
        app.state.editheSession.consolidatedBase = batch2.base;
        app.state.editheSession.records = batch2.records;
        app.state.editheSession.baseConfirmedByStudent = true;
        app.state.editheSession.pendingVerification = null;

        let aiThemeCalls = 0;
        (app as any).editheAgent.generateTenThemesFromBase = async () => {
            aiThemeCalls += 1;
            return batch2.options;
        };

        await app.handleGenerate10ThemesFromEdithe();

        assert.equal(aiThemeCalls, 1, "Deve gerar novo lote na recriação após reescolha.");
        assert.equal(app.state.editheSession.rechoiceUsed, true, "rechoiceUsed continua true após gerar novo lote.");
        assert.equal(app.state.editheSession.rechoiceInProgress, false, "rechoiceInProgress conclui após gerar novo lote.");
        assert.equal(app.state.theme, "", "Novo lote gerado não preenche tema automaticamente sem nova seleção.");
        assert.equal(elementsById.get("btn-gen-sumario")!.disabled, true);

        const previewHtml = elementsById.get("document-preview")!.innerHTML;
        assert.ok(previewHtml.includes(RECHOICE_USED_MESSAGE), "Deve exibir mensagem exata pós-uso da reescolha.");
        assert.ok(
            /<button[^>]*id="eh-back-to-chat-from-10"[^>]*disabled/i.test(previewHtml),
            "Botão de retorno à EDITHE deve permanecer desabilitado após uso da reescolha."
        );

        // Tentativa de segundo retorno deve ser impedida
        app.useSingleRechoiceToEdithe();
        assert.equal(app.state.editheSession.rechoiceInProgress, false, "Segundo retorno não deve reabrir ajuste na EDITHE.");
        assert.ok((app as any).editheError.includes(RECHOICE_USED_MESSAGE));

        const directRetry = triggerSingleRechoiceToEdithe(app.state);
        assert.equal(directRetry.allowed, false);
        assert.equal(directRetry.reason, "RECHOICE_ALREADY_USED");

        // Novo lote também exige seleção + caixa marcada antes de confirmar
        app.selectProvisionalOptionFromEdithe10("OPT-02");
        app.confirmOptionFromEdithe10("OPT-02"); // caixa ainda desmarcada
        assert.equal(isDefinitiveAcceptanceCompleted(app.state), false, "Sem marcar caixa, aceite definitivo no lote 2 falha.");
        assert.equal(elementsById.get("btn-gen-sumario")!.disabled, true);

        console.log("[PASS] 4. Uso da única oportunidade de reescolha, recriação e bloqueio de segundo retorno validados.");
    }

    // ------------------------------------------------------------------------
    // 5. ACEITE DEFINITIVO FIXA BASE E BLOQUEIA ALTERAÇÕES (COM E SEM REESCOLHA USADA)
    // ------------------------------------------------------------------------
    {
        // Subcaso 5A: aceite definitivo SEM nunca ter usado a oportunidade de reescolha
        const { elementsById } = installFakeDomEnvironment();
        const app = new App();
        const fixture = hydrateSessionWithConfirmedBaseAndBatch(app, "Pedagogia", "LOTE-DIRETO");

        assert.equal(isRechoiceUsedInWork(app.state), false);
        app.selectProvisionalOptionFromEdithe10("OPT-01");
        app.toggleDefinitiveDeclaration(true);
        app.confirmOptionFromEdithe10("OPT-01");

        assert.equal(isDefinitiveAcceptanceCompleted(app.state), true, "Aceite definitivo deve concluir com caixa marcada e clique.");
        assert.equal(elementsById.get("btn-gen-sumario")!.disabled, false, "Somente após aceite definitivo #btn-gen-sumario é liberado.");
        assert.equal(app.state.theme, fixture.options[0].titulo);

        const previewHtml = elementsById.get("document-preview")!.innerHTML;
        assert.ok(previewHtml.includes(DEFINITIVE_ACCEPTANCE_LOCKED_MESSAGE), "Deve exibir banner de base confirmada definitivamente.");
        assert.ok(
            /<button[^>]*id="eh-back-to-chat-from-10"[^>]*disabled/i.test(previewHtml),
            "Retorno bloqueado após aceite definitivo mesmo sem ter usado a reescolha."
        );

        // Tentativas de violação após aceite definitivo (mesmo com rechoiceUsed === false)
        app.useSingleRechoiceToEdithe();
        assert.equal(app.state.editheSession.rechoiceUsed, false, "Não deve permitir acionar reescolha após aceite definitivo.");
        assert.equal(app.state.editheSession.rechoiceInProgress, false);

        app.selectProvisionalOptionFromEdithe10("OPT-02");
        assert.equal(app.state.theme, fixture.options[0].titulo, "Não deve permitir trocar opção após aceite definitivo.");
        assert.equal(app.state.editheSession.confirmedOptionFrom10?.optionId, "OPT-01");

        let chatTurnCalls = 0;
        let gen10Calls = 0;
        (app as any).editheAgent.processStudentTurn = async () => {
            chatTurnCalls += 1;
            throw new Error("Não deveria chamar EDITHE após aceite definitivo");
        };
        (app as any).editheAgent.generateTenThemesFromBase = async () => {
            gen10Calls += 1;
            throw new Error("Não deveria gerar temas após aceite definitivo");
        };

        await app.handleEditheMessage("Quero mudar o tema depois do aceite");
        await app.handleGenerate10ThemesFromEdithe();
        assert.equal(chatTurnCalls, 0, "handleEditheMessage deve estar bloqueado após aceite definitivo.");
        assert.equal(gen10Calls, 0, "handleGenerate10ThemesFromEdithe deve estar bloqueado após aceite definitivo.");

        app.clearConfirmedOptionInPreservedConference();
        assert.equal(isDefinitiveAcceptanceCompleted(app.state), true, "Limpeza de conferência deve estar bloqueada pós-aceite.");

        confirmEditedTitleSameResearch({ ...app.state, theme: "Outro Título Qualquer: tentativa indevida" });
        assert.equal(app.state.editheLink?.confirmedTheme, fixture.options[0].titulo, "Edição de título pós-aceite deve ser ignorada.");

        const reviewRes = prepareEditheSessionForReview(app.state.editheSession, app.state.editheLink, ["Teste"]);
        assert.equal(reviewRes.session.definitiveAcceptance?.accepted, true, "prepareEditheSessionForReview não pode desfazer aceite definitivo.");

        // Fonte (fora do escopo de bloqueio) continua funcionando normalmente
        const fontSelect = elementsById.get("doc-font-select")!;
        fontSelect.value = "'Times New Roman', Times, serif";
        fontSelect.onchange?.({ target: fontSelect });
        assert.equal(app.state.docFont, "Times New Roman", "Configuração de fonte não deve sofrer bloqueio indevido.");

        console.log("[PASS] 5. Aceite definitivo fixa a base e bloqueia retorno/troca/edição inclusive com reescolha não usada.");
    }

    // ------------------------------------------------------------------------
    // 6. PERSISTÊNCIA AO RECARREGAR PÁGINA E AO REABRIR BACKUP DA BIBLIOTECA
    // ------------------------------------------------------------------------
    {
        // 6A. Persistência da reescolha já utilizada (antes do aceite) após reload e backup
        const storageMapA = new Map<string, string>();
        installFakeDomEnvironment(storageMapA);
        const app1 = new App();
        hydrateSessionWithConfirmedBaseAndBatch(app1, "Pedagogia", "LOTE-P1");
        app1.useSingleRechoiceToEdithe();

        // Gera novo lote com rechoiceUsed = true usando a cadeia real de EditheAgent (ai mockado -> telemetria div002-v6 íntegra)
        const batchP2 = buildResearchFixtureBatch("Pedagogia", "LOTE-P2");
        app1.state.editheSession.consolidatedBase = batchP2.base;
        app1.state.editheSession.records = batchP2.records;
        app1.state.editheSession.baseConfirmedByStudent = true;
        app1.state.editheSession.pendingVerification = null;

        const tenMockChildrenP2 = Array.from({ length: 10 }, (_, idx) => {
            const slot = idx + 1;
            const suffixes = [
                "práticas docentes nos anos iniciais",
                "formação continuada na escola pública",
                "currículo adaptado e inclusão escolar",
                "avaliação formativa na mediação inclusiva",
                "recursos didáticos acessíveis em aula",
                "colaboração entre sala comum e AEE",
                "letramento inclusivo no ciclo inicial",
                "planejamento pedagógico diferenciado",
                "gestão escolar voltada à inclusão",
                "acompanhamento pedagógico da aprendizagem"
            ];
            return {
                titulo: `MEDIAÇÃO INCLUSIVA NA ESCOLA: ${suffixes[idx]}`,
                descricaoVariacao: `Recorte #${slot} focado em ${suffixes[idx]}.`,
                problema: `Como ${suffixes[idx]} qualifica a aprendizagem inclusiva na escola?`,
                objetivoGeral: `Analisar como ${suffixes[idx]} favorece a inclusão escolar.`,
                objetivosEspecificos: [
                    `Identificar fundamentos de ${suffixes[idx]}.`,
                    `Examinar estratégias aplicadas a ${suffixes[idx]}.`,
                    `Avaliar impactos pedagógicos de ${suffixes[idx]}.`
                ]
            };
        });
        let p2Calls = 0;
        (app1 as any).editheAgent.ai = {
            models: {
                generateContent: async () => {
                    p2Calls++;
                    if (p2Calls === 1) {
                        return { text: JSON.stringify(tenMockChildrenP2) };
                    }
                    return {
                        text: JSON.stringify(
                            tenMockChildrenP2.map((c, i) => ({
                                id: i,
                                tituloAuditado: EditheAgent.normalizeConstitutionalTitle(c.titulo, batchP2.base),
                                aprovado: true,
                                motivo: "Coerente com a base."
                            }))
                        )
                    };
                }
            }
        };
        await app1.handleGenerate10ThemesFromEdithe();

        // Salva backup na biblioteca
        const libNameEl = document.getElementById("lib-project-name") as HTMLInputElement;
        libNameEl.value = "Backup Com Reescolha Usada";
        StorageService.saveToLibrary(app1 as any);
        const savedBackupA = (app1 as any).library[0];

        // Recarrega o sistema (nova instância App compartilhando mesmo localStorage)
        installFakeDomEnvironment(storageMapA);
        const appReloaded = new App();
        assert.ok(appReloaded.savedDraft, "StorageService.load deve detectar rascunho ativo mesmo antes do preenchimento de #theme-field.");
        appReloaded.restoreSavedDraft();

        assert.equal((appReloaded as any).centerMode, "edithe", "Ao retomar trabalho com opções geradas e sem sumário, abre na tela da EDITHE.");
        assert.equal(isRechoiceUsedInWork(appReloaded.state), true, "Recarregar página NÃO pode restaurar oportunidade de reescolha consumida.");
        const retryReload = triggerSingleRechoiceToEdithe(appReloaded.state);
        assert.equal(retryReload.allowed, false);
        assert.equal(retryReload.reason, "RECHOICE_ALREADY_USED");

        // Reabre mesmo trabalho pela biblioteca
        appReloaded.loadFromLibrary(savedBackupA);
        assert.equal(isRechoiceUsedInWork(appReloaded.state), true, "Reabrir backup NÃO pode restaurar oportunidade de reescolha consumida.");
        assert.equal(isDefinitiveAcceptanceCompleted(appReloaded.state), false);

        // 6B. Persistência do aceite definitivo após reload e backup
        appReloaded.selectProvisionalOptionFromEdithe10("OPT-02");
        appReloaded.toggleDefinitiveDeclaration(true);
        appReloaded.confirmOptionFromEdithe10("OPT-02");
        assert.equal(isDefinitiveAcceptanceCompleted(appReloaded.state), true);

        const libNameEl2 = document.getElementById("lib-project-name") as HTMLInputElement;
        libNameEl2.value = "Backup Aceite Definitivo";
        StorageService.saveToLibrary(appReloaded as any);
        const savedBackupB = (appReloaded as any).library[0];

        const { elementsById: elsFinal } = installFakeDomEnvironment(storageMapA);
        const appFinal = new App();
        appFinal.restoreSavedDraft();
        assert.equal(isDefinitiveAcceptanceCompleted(appFinal.state), true, "Aceite definitivo deve persistir ao recarregar a página.");
        assert.equal(elsFinal.get("btn-gen-sumario")!.disabled, false, "Após aceite persistido, botão Processar Estrutura permanece liberado.");
        assert.equal(triggerSingleRechoiceToEdithe(appFinal.state).allowed, false, "Retorno permanece bloqueado após recarregar.");

        appFinal.loadFromLibrary(savedBackupB);
        assert.equal(isDefinitiveAcceptanceCompleted(appFinal.state), true, "Aceite definitivo deve persistir ao reabrir backup da biblioteca.");
        assert.equal(triggerSingleRechoiceToEdithe(appFinal.state).allowed, false);

        console.log("[PASS] 6. Persistência de reescolha consumida e aceite definitivo após reload e backup comprovada.");
    }

    console.log("TODOS OS CENÁRIOS DE ESCOLHA, REESCOLHA ÚNICA E ACEITE DEFINITIVO PASSARAM!");
}

runTests().catch(err => {
    console.error("[FAIL] test_fluxo_escolha_reescolha_aceite:", err);
    process.exit(1);
});
