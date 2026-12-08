import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
    LATERAL_CHAT_LOCKED_MESSAGE,
    LATERAL_CHAT_TECH_SUPPORT_NOTICE,
    computeBaseFingerprint,
    confirmSelectedOptionFromEdithe10,
    createEmptyEditheLink,
    isLateralChatUnlocked,
    selectProvisionalOptionFromEdithe10,
    setDefinitiveDeclarationChecked
} from "./src/logic/EditheMatrixBridge.js";
import {
    EditheAgent,
    clearValidatedCourseCache,
    isHelpOrDontKnowRequest,
    stripDuplicatedCardQuestion
} from "./src/services/EditheAgent.js";
import { EditheJourneyUI, formatStructuredListHtml } from "./src/ui/EditheJourneyUI.js";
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
        [".nav-item--ref", new FakeElement("nav-ref", "DIV")],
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
        "ed-context-meta",
        "ed-progress-count",
        "ed-progress-fill",
        "ed-btn-back-summary",
        "ed-section-category",
        "ed-current-topic",
        "ed-section-status-pill",
        "ed-area-dynamic",
        "ed-preview-a4",
        "ed-stat-words",
        "ed-stat-tokens",
        "ed-textual-toggle",
        "ed-textual-container",
        "ed-tabs-placeholder",
        "ed-ungroup-tabs",
        "ed-main-tab-preview",
        "ed-main-tab-workspace",
        "ed-main-tab-chat",
        "ed-workspace-subtabs",
        "ed-subtab-menu",
        "ed-subtab-editor",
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
        "lateral-chat-lock-banner",
        "right-pane-audit",
        "right-pane-edithe",
        "ed-tab-r-preview",
        "ed-tab-r-chat",
        "ed-preview-container",
        "ed-tech-chat-container",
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
        "theme-lock-note",
        "eh-btn-step-back",
        "eh-btn-change-course",
        "eh-btn-ask-help",
        "btn-welcome-start"
    ];
    for (const id of knownIds) {
        const tag = id.includes("field") || id.includes("slider") || id.includes("switch") || id === "ed-ungroup-tabs" ? "INPUT" : "DIV";
        elementsById.set(id, new FakeElement(id, tag));
    }
    elementsById.get("pv-zoom-level")!.innerText = "80%";

    const storage = new Map<string, string>();
    const cssVars = new Map<string, string>();
    const bodyEl = new FakeElement("body", "BODY");

    (globalThis as any).localStorage = {
        getItem(k: string) {
            return storage.has(k) ? storage.get(k)! : null;
        },
        setItem(k: string, v: string) {
            storage.set(k, String(v));
        },
        removeItem(k: string) {
            storage.delete(k);
        },
        clear() {
            storage.clear();
        }
    };
    (globalThis as any).document = {
        body: bodyEl,
        documentElement: {
            style: {
                setProperty(k: string, v: string) {
                    cssVars.set(k, v);
                }
            }
        },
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
    (globalThis as any).window = {
        __editorAlfaBooted: true,
        innerWidth: 1440,
        innerHeight: 900,
        addEventListener() {},
        scrollTo() {},
        print() {}
    };

    return { elementsById, cssVars };
}

async function runTests() {
    const { elementsById, cssVars } = installFakeDomEnvironment();
    (BibliographicRagClient as any).isLiveServerAvailable = () => false;

    const app = new App();
    let aiTurnCalls = 0;
    let techAiCalls = 0;

    // 1. Verificar helper de não duplicação e detecção de pedido de ajuda (saudações não abrem painel)
    assert.equal(isHelpOrDontKnowRequest("Ainda não sei"), true);
    assert.equal(isHelpOrDontKnowRequest("Estou em dúvida, pode dar exemplos?"), true);
    assert.equal(isHelpOrDontKnowRequest("Quero escolher meu próprio tema"), false);
    assert.equal(isHelpOrDontKnowRequest("Olá"), false);
    assert.equal(isHelpOrDontKnowRequest("Bom dia", "edithe_help"), false);
    assert.equal(isHelpOrDontKnowRequest("Oi, tudo bem?", "edithe_help"), false);

    const stripped = stripDuplicatedCardQuestion(
        "Registrei seu curso como Pedagogia. Como você prefere começar?",
        "Como você prefere começar?"
    );
    assert.equal(stripped.includes("Registrei seu curso como Pedagogia."), true);
    assert.equal(stripped.includes("Como você prefere começar?"), false);

    // 2. Verificar CSS de layout dinâmico (1 painel no fluxo normal; 2 painéis com foco verde em ajuda/esclarecimento)
    const htmlRaw = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf8");
    assert.equal(htmlRaw.includes(".eh-split-grid--single"), true);
    assert.equal(htmlRaw.includes(".eh-split-grid--split"), true);
    assert.equal(htmlRaw.includes("background: #ecfdf5;"), true);
    assert.equal(htmlRaw.includes("@media (max-width: 1080px)"), true);
    assert.equal(htmlRaw.includes("id=\"ed-tech-chat-container\""), true);
    assert.equal(htmlRaw.includes("id=\"lateral-chat-lock-banner\""), true);

    // 3. Mock do GeminiClient interno da EditheAgent
    (app.editheAgent as any).ai = {
        async models_generateContent(req: any) {
            const sys = String(req?.config?.systemInstruction || "");
            if (sys.includes("assistente técnica de redação acadêmica")) {
                techAiCalls++;
                return {
                    text: "Na NBR 14724, a introdução apresenta a contextualização, o problema, os objetivos e a estrutura dos capítulos sem alterar a base confirmada."
                };
            }
            aiTurnCalls++;
            const contents = String(req?.contents || "");
            if (
                contents.includes('AO ABRIR A EDITHE:\n"pedagojia"') ||
                contents.includes('AO ABRIR A EDITHE:\n"Pedagogia"')
            ) {
                return {
                    text: JSON.stringify({
                        reply: "Registrei seu curso como Pedagogia. Como você prefere iniciar a delimitação?",
                        currentStep: "B",
                        stepLabel: "02 · Ponto de Partida",
                        pathwayBadge: "Jornada Ativa",
                        centralHeadline: "Como você prefere iniciar a delimitação?",
                        centralHelper: "Escolha uma das opções do card abaixo.",
                        simulatedAction: "Oferecer caminhos iniciais no card.",
                        verificationIssueType: "nenhum",
                        uiMode: "choice_cards",
                        fieldLabel: "Resposta",
                        fieldPlaceholder: "Escreva aqui...",
                        quickOptions: [
                            "Já tenho uma ideia ou tema em mente",
                            "Quero partir de uma disciplina ou área do curso",
                            "Ainda não sei"
                        ],
                        records: [
                            {
                                item: "Contexto Acadêmico",
                                textoOriginal: "pedagojia",
                                propostaEdithe: "Pedagogia",
                                confirmadoAluno: "",
                                situacao: "Ajustado pela EDITHE"
                            }
                        ],
                        baseConfirmedByStudent: false,
                        consolidatedBase: {
                            contextoAcademico: "Pedagogia",
                            nivelETipo: "",
                            temaDelimitado: "",
                            problemaPesquisa: "",
                            objetivoGeral: "",
                            objetivosEspecificos: [],
                            condicoesRestricoes: "",
                            pendenciasVerificacao: ""
                        }
                    })
                };
            }
            if (contents.includes('AO ABRIR A EDITHE:\n"TI"')) {
                return {
                    text: JSON.stringify({
                        reply: 'Você informou "TI". Você está se referindo à área de Tecnologia da Informação?',
                        currentStep: "A",
                        stepLabel: "01 · Identidade",
                        pathwayBadge: "Esclarecimento",
                        centralHeadline: "Você está se referindo à área de Tecnologia da Informação?",
                        centralHelper: "Confirme o significado para orientarmos sua pesquisa.",
                        simulatedAction: "Solicitar esclarecimento de sigla.",
                        verificationIssueType: "ambiguidade",
                        verificationTargetItem: "Contexto Acadêmico",
                        verificationOriginal: "TI",
                        verificationSuggestion: "Tecnologia da Informação",
                        verificationExplanation: "A sigla TI pode se referir a áreas distintas.",
                        uiMode: "choice_cards",
                        quickOptions: ["Sim, Tecnologia da Informação", "Não, é outra área ou disciplina"],
                        records: [
                            {
                                item: "Contexto Acadêmico",
                                textoOriginal: "TI",
                                propostaEdithe: "Tecnologia da Informação",
                                confirmadoAluno: "",
                                situacao: "Proposto pela EDITHE"
                            }
                        ],
                        baseConfirmedByStudent: false,
                        consolidatedBase: {
                            contextoAcademico: "",
                            nivelETipo: "",
                            temaDelimitado: "",
                            problemaPesquisa: "",
                            objetivoGeral: "",
                            objetivosEspecificos: [],
                            condicoesRestricoes: "",
                            pendenciasVerificacao: ""
                        }
                    })
                };
            }
            if (contents.includes('NOVA MENSAGEM DO ALUNO:\n"jogos com ia para crianças"')) {
                return {
                    text: JSON.stringify({
                        reply: "Entendi sua ideia!",
                        currentStep: "B",
                        stepLabel: "02 · Ponto de Partida",
                        pathwayBadge: "Tem uma ideia",
                        centralHeadline: "Confirmação de termo",
                        centralHelper: "Para que o sistema entenda perfeitamente sua proposta, confirme o significado da sigla abaixo.",
                        simulatedAction: "Confirmar sigla no card.",
                        verificationIssueType: "ambiguidade",
                        verificationTargetItem: "Contexto Acadêmico",
                        verificationOriginal: "jogos com ia para crianças",
                        verificationSuggestion: "Jogos com Inteligência Artificial para crianças",
                        uiMode: "choice_cards",
                        fieldLabel: "Sua resposta ou observação",
                        fieldPlaceholder: "Escreva com suas palavras...",
                        quickOptions: ["Sim, Inteligência Artificial", "Não, é outro sentido"],
                        records: [
                            {
                                item: "Contexto Acadêmico",
                                textoOriginal: "Pedagogia",
                                propostaEdithe: "Pedagogia",
                                confirmadoAluno: "Pedagogia",
                                situacao: "Confirmado pelo aluno"
                            }
                        ],
                        baseConfirmedByStudent: false,
                        consolidatedBase: {
                            contextoAcademico: "Pedagogia",
                            nivelETipo: "",
                            temaDelimitado: "",
                            problemaPesquisa: "",
                            objetivoGeral: "",
                            objetivosEspecificos: [],
                            condicoesRestricoes: "",
                            pendenciasVerificacao: ""
                        }
                    })
                };
            }
            if (contents.includes('NOVA MENSAGEM DO ALUNO:\n"Sim, Tecnologia da Informação"')) {
                return {
                    text: JSON.stringify({
                        reply: "Perfeito! Significado confirmado.",
                        currentStep: "B",
                        stepLabel: "02 · Ponto de Partida",
                        pathwayBadge: "Jornada Ativa",
                        centralHeadline: "Você já tem um tema para o trabalho em Tecnologia da Informação?",
                        centralHelper: "Escolha uma das opções abaixo.",
                        simulatedAction: "Avançar para Passo B após esclarecimento.",
                        verificationIssueType: "nenhum",
                        uiMode: "choice_cards",
                        quickOptions: ["Já tenho um tema", "Tenho somente uma ideia", "Não tenho tema nem ideia", "Ainda não sei"],
                        records: [
                            {
                                item: "Contexto Acadêmico",
                                textoOriginal: "TI",
                                propostaEdithe: "Tecnologia da Informação",
                                confirmadoAluno: "Tecnologia da Informação",
                                situacao: "Confirmado pelo aluno"
                            }
                        ],
                        baseConfirmedByStudent: false,
                        consolidatedBase: {
                            contextoAcademico: "Tecnologia da Informação",
                            nivelETipo: "",
                            temaDelimitado: "",
                            problemaPesquisa: "",
                            objetivoGeral: "",
                            objetivosEspecificos: [],
                            condicoesRestricoes: "",
                            pendenciasVerificacao: ""
                        }
                    })
                };
            }
            if (contents.includes('NOVA MENSAGEM DO ALUNO:\n"Olá"')) {
                return {
                    text: JSON.stringify({
                        reply: "Olá! Seguimos exatamente na etapa atual.",
                        currentStep: "B",
                        stepLabel: "02 · Ponto de Partida",
                        pathwayBadge: "Jornada Ativa",
                        centralHeadline: "Como você prefere iniciar a delimitação?",
                        centralHelper: "Escolha uma das opções do card abaixo.",
                        simulatedAction: "Responder saudação no fluxo normal.",
                        verificationIssueType: "nenhum",
                        uiMode: "choice_cards",
                        quickOptions: [
                            "Já tenho uma ideia ou tema em mente",
                            "Quero partir de uma disciplina ou área do curso",
                            "Ainda não sei"
                        ],
                        records: [
                            {
                                item: "Contexto Acadêmico",
                                textoOriginal: "pedagojia",
                                propostaEdithe: "Pedagogia",
                                confirmadoAluno: "",
                                situacao: "Ajustado pela EDITHE"
                            }
                        ],
                        baseConfirmedByStudent: false,
                        consolidatedBase: {
                            contextoAcademico: "Pedagogia",
                            nivelETipo: "",
                            temaDelimitado: "",
                            problemaPesquisa: "",
                            objetivoGeral: "",
                            objetivosEspecificos: [],
                            condicoesRestricoes: "",
                            pendenciasVerificacao: ""
                        }
                    })
                };
            }
            if (contents.includes('NOVA MENSAGEM DO ALUNO:\n"Quero partir de uma disciplina')) {
                return {
                    text: JSON.stringify({
                        reply: "Perfeito! Em qual disciplina ou eixo da Pedagogia você prefere focar?",
                        currentStep: "C",
                        stepLabel: "03 · Área ou Disciplina de Foco",
                        pathwayBadge: "Jornada Ativa",
                        centralHeadline: "Em qual disciplina ou eixo da Pedagogia você prefere focar?",
                        centralHelper: "Escolha ou informe um recorte inicial.",
                        simulatedAction: "Avançar para escolha de foco disciplinar.",
                        verificationIssueType: "nenhum",
                        uiMode: "text_field",
                        fieldLabel: "Disciplina ou eixo desejado",
                        fieldPlaceholder: "Ex.: Alfabetização, Educação Inclusiva...",
                        quickOptions: [
                            "Alfabetização e Letramento",
                            "Educação Inclusiva e AEE",
                            "Ainda não sei"
                        ],
                        records: [
                            {
                                item: "Contexto Acadêmico",
                                textoOriginal: "Pedagogia",
                                propostaEdithe: "Pedagogia",
                                confirmadoAluno: "Pedagogia",
                                situacao: "Confirmado pelo aluno"
                            },
                            {
                                item: "Ponto de partida",
                                textoOriginal: "Quero partir de uma disciplina ou área do curso",
                                propostaEdithe: "Partir de uma disciplina do curso",
                                confirmadoAluno: "Partir de uma disciplina do curso",
                                situacao: "Confirmado pelo aluno"
                            }
                        ],
                        baseConfirmedByStudent: false,
                        consolidatedBase: {
                            contextoAcademico: "Pedagogia",
                            nivelETipo: "",
                            temaDelimitado: "",
                            problemaPesquisa: "",
                            objetivoGeral: "",
                            objetivosEspecificos: [],
                            condicoesRestricoes: "",
                            pendenciasVerificacao: ""
                        }
                    })
                };
            }
            if (contents.includes('NOVA MENSAGEM DO ALUNO:\n"Ainda não sei"')) {
                return {
                    text: JSON.stringify({
                        reply: "Sem problema! Vamos escolher um eixo concreto na Pedagogia.",
                        editheGuidanceMessage: "Posso ajudar! Na Pedagogia, começar por uma situação real da sala de aula facilita delimitar o tema.",
                        editheGuidanceExamples: [
                            "Dificuldades de alfabetização nos anos iniciais",
                            "Inclusão escolar no Ensino Fundamental"
                        ],
                        currentStep: "C",
                        stepLabel: "03 · Área ou Disciplina de Foco",
                        pathwayBadge: "Jornada Ativa",
                        centralHeadline: "Em qual disciplina ou eixo da Pedagogia você prefere focar?",
                        centralHelper: "Use a orientação da EDITHE ao lado ou escolha um eixo.",
                        simulatedAction: "Ativar orientação com exemplos na área central.",
                        verificationIssueType: "nenhum",
                        uiMode: "choice_cards",
                        fieldLabel: "Disciplina ou eixo desejado",
                        fieldPlaceholder: "Ex.: Alfabetização...",
                        quickOptions: [
                            "Alfabetização e Letramento",
                            "Educação Inclusiva e AEE"
                        ],
                        records: [
                            {
                                item: "Contexto Acadêmico",
                                textoOriginal: "Pedagogia",
                                propostaEdithe: "Pedagogia",
                                confirmadoAluno: "Pedagogia",
                                situacao: "Confirmado pelo aluno"
                            }
                        ],
                        baseConfirmedByStudent: false,
                        consolidatedBase: {
                            contextoAcademico: "Pedagogia",
                            nivelETipo: "",
                            temaDelimitado: "",
                            problemaPesquisa: "",
                            objetivoGeral: "",
                            objetivosEspecificos: [],
                            condicoesRestricoes: "",
                            pendenciasVerificacao: ""
                        }
                    })
                };
            }
            if (contents.includes('NOVA MENSAGEM DO ALUNO:\n"Avançar para card D"')) {
                return {
                    text: JSON.stringify({
                        reply: "Ótimo, vamos definir o enfoque dentro da área escolhida.",
                        currentStep: "D",
                        stepLabel: "04 · Delimitação Inicial",
                        pathwayBadge: "Jornada Ativa",
                        centralHeadline: "Qual enfoque específico você quer priorizar?",
                        centralHelper: "Escolha ou escreva o foco inicial.",
                        simulatedAction: "Avançar para o Card D.",
                        verificationIssueType: "nenhum",
                        uiMode: "choice_cards",
                        fieldLabel: "Enfoque da pesquisa",
                        fieldPlaceholder: "Ex.: Mediação docente...",
                        quickOptions: ["Mediação docente", "Estratégias inclusivas"],
                        records: [
                            {
                                item: "Contexto Acadêmico",
                                textoOriginal: "Pedagogia",
                                propostaEdithe: "Pedagogia",
                                confirmadoAluno: "Pedagogia",
                                situacao: "Confirmado pelo aluno"
                            },
                            {
                                item: "Disciplina de Foco",
                                textoOriginal: "Alfabetização",
                                propostaEdithe: "Alfabetização nos Anos Iniciais",
                                confirmadoAluno: "Alfabetização nos Anos Iniciais",
                                situacao: "Confirmado pelo aluno"
                            }
                        ],
                        baseConfirmedByStudent: false,
                        consolidatedBase: {
                            contextoAcademico: "Pedagogia",
                            nivelETipo: "",
                            temaDelimitado: "Alfabetização nos Anos Iniciais",
                            problemaPesquisa: "",
                            objetivoGeral: "",
                            objetivosEspecificos: [],
                            condicoesRestricoes: "",
                            pendenciasVerificacao: ""
                        }
                    })
                };
            }
            if (contents.includes('NOVA MENSAGEM DO ALUNO:\n"Ir para revisão final"')) {
                return {
                    text: JSON.stringify({
                        reply: "Base pronta para conferência final antes de gerar as 10 opções.",
                        currentStep: "I",
                        stepLabel: "07 · Revisão Final da Base",
                        pathwayBadge: "Revisão do Tema-E",
                        centralHeadline: "Revise os dados registrados antes de gerar as 10 opções",
                        centralHelper: "Se tudo estiver correto, confirme o Tema-E e gere as opções.",
                        simulatedAction: "Apresentar tabela de revisão final (Passo I).",
                        verificationIssueType: "nenhum",
                        uiMode: "review_table",
                        fieldLabel: "Observação ou ajuste",
                        fieldPlaceholder: "Se quiser ajustar algum item, escreva aqui...",
                        quickOptions: [],
                        records: [
                            {
                                item: "Contexto Acadêmico",
                                textoOriginal: "Pedagogia",
                                propostaEdithe: "Pedagogia",
                                confirmadoAluno: "Pedagogia",
                                situacao: "Confirmado pelo aluno"
                            }
                        ],
                        baseConfirmedByStudent: false,
                        consolidatedBase: {
                            contextoAcademico: "Pedagogia",
                            nivelETipo: "TCC",
                            temaDelimitado: "Alfabetização nos Anos Iniciais: mediação docente na escola pública",
                            problemaPesquisa: "Como a mediação docente favorece a alfabetização nos anos iniciais?",
                            objetivoGeral: "Analisar a mediação docente na alfabetização dos anos iniciais.",
                            objetivosEspecificos: [
                                "Identificar práticas de mediação docente",
                                "Descrever desafios na leitura inicial",
                                "Avaliar estratégias pedagógicas inclusivas"
                            ],
                            condicoesRestricoes: "Pesquisa bibliográfica",
                            pendenciasVerificacao: ""
                        }
                    })
                };
            }
            if (contents.includes('NOVA MENSAGEM DO ALUNO:\n"Atualizei meu curso/disciplina')) {
                return {
                    text: JSON.stringify({
                        reply: "Curso atualizado na revisão final.",
                        currentStep: "I",
                        stepLabel: "07 · Revisão Final da Base",
                        pathwayBadge: "Revisão do Tema-E",
                        centralHeadline: "Revise os dados registrados após a correção única do curso",
                        centralHelper: "Confirme o Tema-E para gerar as 10 opções.",
                        simulatedAction: "Manter Passo I após correção única.",
                        verificationIssueType: "nenhum",
                        uiMode: "review_table",
                        fieldLabel: "Observação ou ajuste",
                        fieldPlaceholder: "Escreva aqui...",
                        quickOptions: [],
                        records: [
                            {
                                item: "Contexto Acadêmico",
                                textoOriginal: "História",
                                propostaEdithe: "História",
                                confirmadoAluno: "História",
                                situacao: "Confirmado pelo aluno"
                            }
                        ],
                        baseConfirmedByStudent: false,
                        consolidatedBase: {
                            contextoAcademico: "História",
                            nivelETipo: "TCC",
                            temaDelimitado: "Ensino de História nos Anos Iniciais: fontes e mediação docente",
                            problemaPesquisa: "Como o uso de fontes históricas favorece a aprendizagem nos anos iniciais?",
                            objetivoGeral: "Analisar o uso de fontes históricas no ensino dos anos iniciais.",
                            objetivosEspecificos: [
                                "Identificar práticas de mediação docente em História",
                                "Descrever desafios no uso de fontes",
                                "Avaliar estratégias pedagógicas"
                            ],
                            condicoesRestricoes: "Pesquisa bibliográfica",
                            pendenciasVerificacao: ""
                        }
                    })
                };
            }
            // Esclarecimento após ajuda -> aproveita resposta e devolve foco ao card
            return {
                text: JSON.stringify({
                    reply: "Excelente escolha! Qual público ou contexto escolar você deseja delimitar para Alfabetização?",
                    editheGuidanceMessage: "Recorte aplicado ao fluxo! Qual público ou contexto escolar você deseja delimitar para Alfabetização?",
                    currentStep: "D",
                    stepLabel: "04 · Recorte da Pesquisa",
                    pathwayBadge: "Jornada Ativa",
                    centralHeadline: "Qual público ou contexto escolar você deseja delimitar para Alfabetização?",
                    centralHelper: "Selecione uma opção no card abaixo.",
                    simulatedAction: "Aproveitar decisão do aluno e devolver foco ao card.",
                    verificationIssueType: "nenhum",
                    uiMode: "choice_cards",
                    fieldLabel: "Contexto escolar",
                    fieldPlaceholder: "Ex.: Escola pública...",
                    quickOptions: [
                        "Anos iniciais em escola pública",
                        "Educação Infantil"
                    ],
                    records: [
                        {
                            item: "Contexto Acadêmico",
                            textoOriginal: "Pedagogia",
                            propostaEdithe: "Pedagogia",
                            confirmadoAluno: "Pedagogia",
                            situacao: "Confirmado pelo aluno"
                        },
                        {
                            item: "Recorte temático",
                            textoOriginal: "Dificuldades de alfabetização nos anos iniciais",
                            propostaEdithe: "Dificuldades de alfabetização nos anos iniciais",
                            confirmadoAluno: "Dificuldades de alfabetização nos anos iniciais",
                            situacao: "Confirmado pelo aluno"
                        }
                    ],
                    baseConfirmedByStudent: false,
                    consolidatedBase: {
                        contextoAcademico: "Pedagogia",
                        nivelETipo: "TCC",
                        temaDelimitado: "Alfabetização nos Anos Iniciais: mediação docente na escola pública",
                        problemaPesquisa: "",
                        objetivoGeral: "",
                        objetivosEspecificos: [],
                        condicoesRestricoes: "",
                        pendenciasVerificacao: ""
                    }
                })
            };
        }
    };
    (app.editheAgent as any).ai.models = {
        generateContent: (req: any) => (app.editheAgent as any).ai.models_generateContent(req)
    };

    // 4. ESTADO 1 (Fluxo Normal): Correção automática ("pedagojia" -> "Pedagogia") NÃO abre painel da EDITHE
    const courseField = elementsById.get("course-field")!;
    const btnIdeasDeep = elementsById.get("btn-ideas-deep")!;
    courseField.value = "pedagojia";
    courseField.oninput?.();
    btnIdeasDeep.onclick?.();
    await new Promise(resolve => setTimeout(resolve, 30));

    const previewHtml1 = elementsById.get("document-preview")!.innerHTML;
    assert.equal(app.state.editheSession.currentStep, "B");
    assert.equal(app.state.editheSession.interactionMode, "card_choice");
    assert.equal(previewHtml1.includes("id=\"eh-split-workspace-card\""), true);
    assert.equal(previewHtml1.includes("id=\"eh-stage-card-pane\""), true);
    assert.equal(previewHtml1.includes("eh-split-grid eh-split-grid--single"), true);
    assert.equal(previewHtml1.includes("eh-split-pane eh-split-pane--card is-pane-solo"), true);
    assert.equal(previewHtml1.includes("id=\"eh-edithe-guidance-pane\""), false, "Correção automática não deve abrir o painel da EDITHE");
    assert.equal(previewHtml1.includes("id=\"eh-btn-ask-help\""), true, "Botão 'Pedir ajuda à EDITHE' deve ser preservado");
    assert.equal(previewHtml1.includes("id=\"eh-btn-change-course\""), false, "Botão 'Corrigir curso / fonte' NÃO deve existir durante o fluxo intermediário (Passo B)");
    assert.equal(previewHtml1.includes("id=\"eh-btn-step-back\""), true, "Botão 'Voltar 1 etapa (1 vez)' deve estar disponível após concluir etapa A -> B");
    // Banner de bloqueio do chat lateral presente e chat bloqueado durante criação do sumário
    assert.equal(isLateralChatUnlocked(app.state), false);
    assert.equal(elementsById.get("lateral-chat-lock-banner")!.style.display, "block");
    assert.equal(elementsById.get("lateral-chat-lock-banner")!.innerHTML.includes(LATERAL_CHAT_LOCKED_MESSAGE), true);

    // Saudação no fluxo normal também NÃO abre o painel da EDITHE
    await app.handleEditheMessage("Olá", undefined, false, "central");
    const previewHtmlGreeting = elementsById.get("document-preview")!.innerHTML;
    assert.equal(app.state.editheSession.interactionMode, "card_choice");
    assert.equal(previewHtmlGreeting.includes("id=\"eh-edithe-guidance-pane\""), false, "Saudação não deve abrir o painel da EDITHE");

    // Tentativa direta de envio pelo chat lateral deve ser bloqueada sem chamar IA
    const callsBeforeBlockedChat = aiTurnCalls;
    await app.handleEditheMessage("Olá no chat lateral", undefined, false, "chat");
    assert.equal(aiTurnCalls, callsBeforeBlockedChat);
    assert.equal(app.editheError, LATERAL_CHAT_LOCKED_MESSAGE);

    // Aba suporte mostra aviso explicativo e inputs desabilitados enquanto bloqueada
    app.setRightTab("suporte", false);
    const rightHtmlLocked = elementsById.get("right-pane-edithe")!.innerHTML;
    assert.equal(rightHtmlLocked.includes("id=\"eh-lateral-chat-locked-notice\""), true);
    assert.equal(rightHtmlLocked.includes("id=\"edithe-chat-input\""), true);
    assert.equal(rightHtmlLocked.includes("disabled"), true);

    // 5. Processamento normal pelo card avança mantendo painel da EDITHE oculto e sem duplicar pergunta
    await app.handleEditheMessage("Quero partir de uma disciplina ou área do curso", undefined, false, "central");
    assert.equal(app.state.editheSession.currentStep, "C");
    assert.equal(app.state.editheSession.interactionMode, "card_choice");
    const previewHtmlStepC = elementsById.get("document-preview")!.innerHTML;
    assert.equal(previewHtmlStepC.includes("id=\"eh-edithe-guidance-pane\""), false);
    assert.equal(previewHtmlStepC.includes("eh-split-grid eh-split-grid--single"), true);
    assert.equal(previewHtmlStepC.includes("id=\"eh-btn-change-course\""), false, "Botão 'Corrigir curso / fonte' NÃO deve existir no Passo C");
    assert.equal(previewHtmlStepC.includes("id=\"eh-btn-step-back\""), true, "Botão 'Voltar 1 etapa (1 vez)' deve aparecer no Passo C após concluir B");

    // Botão "Pedir ajuda à EDITHE" abre painel ao lado com foco em verde + card como contexto, e botão fechar oculta
    app.openCentralEditheHelp();
    const previewHtmlBtnHelp = elementsById.get("document-preview")!.innerHTML;
    assert.equal(previewHtmlBtnHelp.includes("eh-split-grid eh-split-grid--split"), true);
    assert.equal(previewHtmlBtnHelp.includes("id=\"eh-edithe-guidance-pane\""), true);
    assert.equal(previewHtmlBtnHelp.includes("eh-split-pane eh-split-pane--edithe is-pane-active"), true);
    assert.equal(previewHtmlBtnHelp.includes("eh-split-pane eh-split-pane--card is-pane-standby"), true);

    // 6. ESTADO 2 (Ajuda solicitada): Resposta "Ainda não sei" abre/mantém EDITHE com foco em verde + exemplos concretos
    await app.handleEditheMessage("Ainda não sei", undefined, false, "central");
    assert.equal(app.state.editheSession.interactionMode, "edithe_help");
    assert.ok((app.state.editheSession.editheGuidance?.examples || []).length >= 2);
    const previewHtmlHelp = elementsById.get("document-preview")!.innerHTML;
    assert.equal(previewHtmlHelp.includes("eh-split-grid eh-split-grid--split"), true);
    assert.equal(previewHtmlHelp.includes("id=\"eh-edithe-guidance-pane\""), true);
    assert.equal(previewHtmlHelp.includes("eh-split-pane eh-split-pane--edithe is-pane-active"), true);
    assert.equal(previewHtmlHelp.includes("eh-split-pane eh-split-pane--card is-pane-standby"), true);
    assert.equal(previewHtmlHelp.includes("eh-example-chip"), true);

    // 7. ESTADO 3 (Esclarecimento concluído): aproveita resposta, oculta painel da EDITHE e continua sem repetir perguntas
    await app.handleEditheMessage("Dificuldades de alfabetização nos anos iniciais", undefined, false, "edithe_help");
    assert.equal(app.state.editheSession.currentStep, "D");
    assert.equal(app.state.editheSession.interactionMode, "card_choice");
    assert.equal(app.state.editheSession.editheGuidance?.mode, "clarification_resolved");
    const previewHtmlReturned = elementsById.get("document-preview")!.innerHTML;
    assert.equal(previewHtmlReturned.includes("id=\"eh-edithe-guidance-pane\""), false, "Esclarecimento concluído deve ocultar painel da EDITHE");
    assert.equal(previewHtmlReturned.includes("eh-split-grid eh-split-grid--single"), true);
    assert.equal(previewHtmlReturned.includes("eh-split-pane eh-split-pane--card is-pane-solo"), true);
    assert.equal(previewHtmlReturned.includes("Qual público ou contexto escolar você deseja delimitar para Alfabetização?"), true);
    assert.equal(
        app.state.editheSession.editheGuidance?.message.includes("Qual público ou contexto escolar"),
        false
    );

    // 7B. Pendências resolvíveis pelo próprio card ("Confirmação de termo" IA e sigla "TI") NÃO abrem EDITHE automaticamente
    const appPendingCard = new App();
    (appPendingCard.editheAgent as any).ai = (app.editheAgent as any).ai;
    const prevPreview = elementsById.get("document-preview")!;

    // Caso concreto do print: "jogos com ia para crianças" -> somente card "Confirmação de termo" visível
    await appPendingCard.handleEditheMessage("jogos com ia para crianças", undefined, false, "central");
    const iaCardHtml = prevPreview.innerHTML;
    assert.equal(Boolean(appPendingCard.state.editheSession.pendingVerification?.awaitingConfirmation), true);
    assert.equal(appPendingCard.state.editheSession.interactionMode, "card_choice");
    assert.equal(iaCardHtml.includes("Confirmação de termo"), true);
    assert.equal(iaCardHtml.includes("Sim, Inteligência Artificial"), true);
    assert.equal(iaCardHtml.includes("Não, é outro sentido"), true);
    assert.equal(iaCardHtml.includes("id=\"eh-central-input\""), true);
    assert.equal(iaCardHtml.includes("id=\"eh-edithe-guidance-pane\""), false, "Card 'Confirmação de termo' já resolve: EDITHE deve permanecer oculta");
    assert.equal(iaCardHtml.includes("eh-split-grid eh-split-grid--single"), true);

    // Se o aluno pedir ajuda explicitamente sobre a pendência, EDITHE abre com foco verde; ao confirmar no card, oculta novamente
    appPendingCard.openCentralEditheHelp();
    const iaHelpOpenHtml = prevPreview.innerHTML;
    assert.equal(iaHelpOpenHtml.includes("id=\"eh-edithe-guidance-pane\""), true);
    assert.equal(iaHelpOpenHtml.includes("eh-split-grid eh-split-grid--split"), true);

    // Autonomia: Sigla "TI" com sentido identificável ("Tecnologia da Informação") ajusta e avança direto ao Passo B
    // mantendo EDITHE oculta e preservando "TI" em textoOriginal para conferência final no Passo I
    const appAmbig = new App();
    (appAmbig.editheAgent as any).ai = (app.editheAgent as any).ai;
    courseField.value = "TI";
    courseField.oninput?.();
    await appAmbig.handleEditheMessage("TI", undefined, true, "central");
    const tiAutoHtml = prevPreview.innerHTML;
    assert.equal(appAmbig.state.editheSession.currentStep, "B");
    assert.equal(appAmbig.state.editheSession.pendingVerification, null);
    assert.equal(appAmbig.state.editheSession.startedForCourse, "Tecnologia da Informação");
    assert.equal(appAmbig.state.editheSession.consolidatedBase.contextoAcademico, "Tecnologia da Informação");
    const tiRec = appAmbig.state.editheSession.records.find(r => r.item.toLowerCase().includes("contexto"))!;
    assert.equal(tiRec.textoOriginal, "TI");
    assert.equal(tiRec.propostaEdithe, "Tecnologia da Informação");
    assert.equal(tiRec.confirmadoAluno, "");
    assert.equal(tiRec.situacao, "Ajustado pela EDITHE");
    assert.equal(appAmbig.state.editheSession.interactionMode, "card_choice");
    assert.equal(tiAutoHtml.includes("id=\"eh-edithe-guidance-pane\""), false);
    assert.equal(tiAutoHtml.includes("eh-split-grid eh-split-grid--single"), true);

    // Restaura renderização do app principal antes de testar Passo H
    app.render();

    // 8. Passo H: abertura do drawer de material complementar abre painel da EDITHE com foco verde
    app.openCentralMaterialDrawer();
    assert.equal(app.showMaterialBox, true);
    assert.equal(app.state.editheSession.interactionMode, "edithe_help");
    const previewHtmlMat = elementsById.get("document-preview")!.innerHTML;
    assert.equal(previewHtmlMat.includes("id=\"eh-central-material-drawer\""), true);
    assert.equal(previewHtmlMat.includes("id=\"eh-material-text-central\""), true);
    assert.equal(previewHtmlMat.includes("id=\"eh-edithe-guidance-pane\""), true);

    // 9. Chat lateral continua bloqueado se sumário existir mas auditoria NÃO estiver DEFERIDA
    app.state.editheSession.generatedThemes10 = [
        {
            id: "OPT-01",
            titulo: "Alfabetização nos Anos Iniciais: mediação docente inclusiva",
            descricaoVariacao: "Enfoque original",
            enfoqueVariacao: "Enfoque original",
            problema: "Como a mediação docente favorece a alfabetização nos anos iniciais?",
            objetivoGeral: "Analisar a mediação docente na alfabetização dos anos iniciais.",
            objetivosEspecificos: [
                "Identificar práticas de mediação docente",
                "Descrever desafios de aprendizagem na leitura",
                "Avaliar estratégias pedagógicas inclusivas"
            ],
            originBaseFingerprint: "fp-base",
            originThemesFingerprint: "fp-themes",
            preservaElementosOriginais: true
        }
    ];
    selectProvisionalOptionFromEdithe10(app.state, "OPT-01");
    setDefinitiveDeclarationChecked(app.state, true);
    confirmSelectedOptionFromEdithe10(app.state, "OPT-01", { declarationChecked: true });

    app.state.sumario = "1 INTRODUÇÃO\n2 MEDIAÇÃO DOCENTE\n3 CONCLUSÃO\nREFERÊNCIAS";
    app.state.sumarioReady = true;
    app.state.structureValidated = true;
    app.state.auditResult = { status: "INDEFERIDO", score: 45, feedback: "Ajustar coerência" };
    assert.equal(isLateralChatUnlocked(app.state), false);

    // 10. Desbloqueio somente após sumário gerado E auditoria DEFERIDA (Home + Editor)
    app.state.auditResult = { status: "DEFERIDO", score: 95, feedback: "Aprovado" };
    assert.equal(isLateralChatUnlocked(app.state), true);
    app.syncLateralChatLockState();
    assert.equal(elementsById.get("lateral-chat-lock-banner")!.style.display, "none");

    app.setRightTab("suporte", false);
    const rightHtmlUnlocked = elementsById.get("right-pane-edithe")!.innerHTML;
    assert.equal(rightHtmlUnlocked.includes(LATERAL_CHAT_TECH_SUPPORT_NOTICE), true);
    assert.equal(rightHtmlUnlocked.includes("id=\"eh-lateral-chat-locked-notice\""), false);

    // Verifica no Editor
    app.setEditorRightTab("chat");
    const edTechHtml = elementsById.get("ed-tech-chat-container")!.innerHTML;
    assert.equal(edTechHtml.includes("id=\"ed-tech-chat-input\""), true);
    assert.equal(edTechHtml.includes("id=\"ed-tech-chat-locked-notice\""), false);

    // 11. Assistência técnica respeita base definitivamente aceita (recusa alteração e preserva estado)
    const themeBeforeTech = app.state.theme;
    const sumarioBeforeTech = app.state.sumario;
    await app.handleTechnicalChatMessage("Quero trocar o tema para Gestão Escolar");
    const lastTechReply = app.state.editheSession.technicalMessages!.slice(-1)[0];
    assert.equal(techAiCalls, 0, "Tentativa de alterar base aceita deve ser recusada deterministicamente");
    assert.equal(lastTechReply.text.includes("Não é possível alterá-la por este chat"), true);
    assert.equal(app.state.theme, themeBeforeTech);
    assert.equal(app.state.sumario, sumarioBeforeTech);

    await app.handleTechnicalChatMessage("Como estruturo a introdução segundo a NBR 14724?");
    assert.equal(techAiCalls, 1);
    const techReply2 = app.state.editheSession.technicalMessages!.slice(-1)[0];
    assert.equal(techReply2.text.includes("NBR 14724"), true);
    assert.equal(app.state.theme, themeBeforeTech);
    assert.equal(app.state.sumario, sumarioBeforeTech);

    // 12. Voltar 1 etapa (1 vez somente) + Corrigir curso/fonte (1 vez somente no final - Passo I)
    const appLimits = new App();
    (appLimits.editheAgent as any).ai = (app.editheAgent as any).ai;
    courseField.value = "pedagojia";
    courseField.oninput?.();
    btnIdeasDeep.onclick?.();
    await new Promise(resolve => setTimeout(resolve, 30));
    assert.equal(appLimits.state.editheSession.currentStep, "B");
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-change-course\""), false);
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-step-back\""), true);

    // Avança B -> C e volta 1 etapa para B (única vez)
    await appLimits.handleEditheMessage("Quero partir de uma disciplina ou área do curso", undefined, false, "central");
    assert.equal(appLimits.state.editheSession.currentStep, "C");
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-step-back\""), true);
    const btnStepBack = elementsById.get("eh-btn-step-back");
    assert.ok(btnStepBack, "Botão #eh-btn-step-back deve estar montado no Passo C");
    btnStepBack!.onclick?.();
    assert.equal(appLimits.state.editheSession.currentStep, "B", "Deve voltar exatamente 1 etapa (C -> B)");
    assert.equal(appLimits.state.editheSession.stepBackUsed, true);
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-step-back\""), false, "Após usar 1 vez, botão de voltar 1 etapa deve desaparecer");

    // Refaz etapa B -> C: C continua com a volta consumida, e avança até o Passo I
    await appLimits.handleEditheMessage("Quero partir de uma disciplina ou área do curso", undefined, false, "central");
    assert.equal(appLimits.state.editheSession.currentStep, "C");
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-step-back\""), false, "Card C revisitado continua com a volta já consumida");

    await appLimits.handleEditheMessage("Ir para revisão final", undefined, false, "central");
    assert.equal(appLimits.state.editheSession.currentStep, "I");

    // Tentativa de chamar openIdentityModuleForEdit em etapa intermediária (ex. appAmbig no Passo B) é bloqueada
    assert.equal(appAmbig.state.editheSession.currentStep, "B");
    appAmbig.openIdentityModuleForEdit();
    assert.notEqual(appAmbig.focusPhase, "editing_identity", "Não pode abrir edição de curso fora do Passo I durante a jornada");

    // Usa a correção única de curso no Passo I e retorna ao Passo I -> botão é escondido definitivamente!
    const btnChangeCourseEnd = elementsById.get("eh-btn-change-course");
    assert.ok(btnChangeCourseEnd);
    btnChangeCourseEnd!.onclick?.();
    assert.equal(appLimits.state.editheSession.courseCorrectionUsed, true);
    assert.equal(appLimits.focusPhase, "editing_identity");
    courseField.value = "História";
    courseField.oninput?.();
    btnIdeasDeep.onclick?.();
    await new Promise(resolve => setTimeout(resolve, 30));
    assert.equal(appLimits.state.editheSession.currentStep, "I");
    assert.equal(appLimits.state.editheSession.courseCorrectionUsed, true);
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-change-course\""), false, "Depois de usado 1 vez no final, botão Corrigir curso / fonte deve ser escondido");
    appLimits.openIdentityModuleForEdit();
    assert.notEqual(appLimits.focusPhase, "editing_identity", "Segunda tentativa de corrigir curso deve permanecer bloqueada");

    // 12B. Volta de B -> A (refazer curso 1 única vez após entrada inicial)
    const appBackToA = new App();
    (appBackToA.editheAgent as any).ai = (app.editheAgent as any).ai;
    courseField.value = "pedagojia";
    courseField.oninput?.();
    btnIdeasDeep.onclick?.();
    await new Promise(resolve => setTimeout(resolve, 30));
    assert.equal(appBackToA.state.editheSession.currentStep, "B");
    appBackToA.stepBackOneEditheStage();
    assert.equal(appBackToA.state.editheSession.currentStep, "A");
    assert.equal(appBackToA.state.editheSession.stepBackUsed, true);
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-step-back\""), false);
    await appBackToA.handleEditheMessage("pedagojia", undefined, false, "central");
    assert.equal(appBackToA.state.editheSession.currentStep, "B");
    assert.equal(appBackToA.state.course, "Pedagogia");
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-step-back\""), false, "Não pode reexibir Voltar 1 etapa após voltar de B para A");

    // 13A. Lista de correções automáticas da EDITHE exibida no Passo I para conferência e validação do aluno
    await appAmbig.handleEditheMessage("Ir para revisão final", undefined, false, "central");
    assert.equal(appAmbig.state.editheSession.currentStep, "I");
    const passoIAutoListHtml = prevPreview.innerHTML;
    assert.equal(
        passoIAutoListHtml.includes("id=\"eh-edithe-autocorrections-list\""),
        true,
        "Passo I deve exibir a lista de correções automáticas feitas pela EDITHE para conferência"
    );
    assert.equal(passoIAutoListHtml.includes("TI"), true);
    assert.equal(passoIAutoListHtml.includes("Tecnologia da Informação"), true);

    // 13B. Agendar "Falar com a EDITHE" enquanto a API está processando SEM abortar o turno atual
    clearValidatedCourseCache();
    let releaseDeferredTurn!: (val: { text: string }) => void;
    const appQueue = new App();
    (appQueue.editheAgent as any).ai = {
        models: {
            generateContent() {
                return new Promise<{ text: string }>(resolve => {
                    releaseDeferredTurn = resolve;
                });
            }
        }
    };
    const inFlightPromise = appQueue.handleEditheMessage("Direito Digital", undefined, true, "central");
    assert.equal(appQueue.editheBusy, true);
    const loadingHtml = prevPreview.innerHTML;
    assert.equal(loadingHtml.includes("ANALISANDO..."), true);
    assert.equal(loadingHtml.includes("Falar com a EDITHE (após concluir)"), true);
    const btnHelpDuringLoading = elementsById.get("eh-btn-ask-help")!;
    assert.equal(btnHelpDuringLoading.disabled, false, "Botão de falar com a EDITHE deve seguir clicável durante loading");
    btnHelpDuringLoading.onclick?.();
    assert.equal(appQueue.openEditheHelpAfterTurn, true, "Deve agendar abertura da EDITHE sem abortar o turno em andamento");
    assert.equal(prevPreview.innerHTML.includes("Conversa agendada p/ próximo passo"), true);
    releaseDeferredTurn({
        text: JSON.stringify({
            reply: "Registrei seu curso como Direito Digital.",
            currentStep: "B",
            stepLabel: "02 · Ponto de Partida",
            pathwayBadge: "Jornada Ativa",
            centralHeadline: "Como você prefere iniciar em Direito Digital?",
            centralHelper: "Escolha uma opção.",
            verificationIssueType: "nenhum",
            uiMode: "choice_cards",
            quickOptions: ["Já tenho um tema", "Tenho somente uma ideia", "Não tenho tema nem ideia", "Meu tema foi rejeitado pelo orientador"],
            records: [
                {
                    item: "Contexto Acadêmico",
                    textoOriginal: "Direito Digital",
                    propostaEdithe: "Direito Digital",
                    confirmadoAluno: "Direito Digital",
                    situacao: "Confirmado pelo aluno"
                }
            ],
            baseConfirmedByStudent: false,
            consolidatedBase: { contextoAcademico: "Direito Digital" }
        })
    });
    await inFlightPromise;
    assert.equal(appQueue.openEditheHelpAfterTurn, false, "Após abrir a EDITHE no próximo passo, flag de agendamento deve limpar");
    assert.equal(appQueue.state.editheSession.currentStep, "B", "Processamento em andamento concluiu normalmente sem abortar");
    assert.equal(appQueue.state.editheSession.interactionMode, "edithe_help", "EDITHE abriu automaticamente ao concluir o turno");
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-edithe-guidance-pane\""), true);

    // 13C. Modo Híbrido (BD Local + API sob necessidade): curso já validado no BD e opções fixas do Passo B/C = 0 chamadas IA
    let hybridAiCalls = 0;
    const appHybrid = new App();
    (appHybrid.editheAgent as any).ai = {
        models: {
            async generateContent() {
                hybridAiCalls += 1;
                throw new Error("Modo híbrido não deve acionar API para curso em BD ou escolhas fixas de Passo B/C");
            }
        }
    };
    courseField.value = "Direito Digital"; // Já validado e salvo em BD no passo 13B!
    courseField.oninput?.();
    appHybrid.state.editheSession = EditheAgent.createInitialState("Direito Digital");
    appHybrid.state.editheLink = { ...createEmptyEditheLink(), journeyActive: true };
    await appHybrid.handleEditheMessage("Direito Digital", undefined, true, "central");
    assert.equal(hybridAiCalls, 0, "Curso já validado no BD avança direto ao Passo B com 0 chamadas à API");
    assert.equal(appHybrid.state.editheSession.currentStep, "B");

    await appHybrid.handleEditheMessage("Tenho somente uma ideia", undefined, false, "central");
    assert.equal(hybridAiCalls, 0, "Opção fixa 'Tenho somente uma ideia' avança ao Passo C com 0 chamadas à API");
    assert.equal(appHybrid.state.editheSession.currentStep, "C");

    // Também testa "Não tenho tema nem ideia" -> modalidade fixa no Passo C -> Passo D (0 chamadas à API)
    const appHybridC = new App();
    (appHybridC.editheAgent as any).ai = (appHybrid.editheAgent as any).ai;
    appHybridC.state.editheSession = EditheAgent.createInitialState("Direito Digital");
    appHybridC.state.editheLink = { ...createEmptyEditheLink(), journeyActive: true };
    await appHybridC.handleEditheMessage("Direito Digital", undefined, true, "central");
    await appHybridC.handleEditheMessage("Não tenho tema nem ideia", undefined, false, "central");
    assert.equal(appHybridC.state.editheSession.currentStep, "C");
    await appHybridC.handleEditheMessage("TCC de graduação · Pesquisa bibliográfica", undefined, false, "central");
    assert.equal(hybridAiCalls, 0, "Modalidade fixa do Passo C avança ao Passo D com 0 chamadas à API");
    assert.equal(appHybridC.state.editheSession.currentStep, "D");

    clearValidatedCourseCache();

    // 13D. Organização vertical obrigatória de listas numeradas/bullets (Card Passo G, Registros, Bullets, Arrays JSON e proteção contra falsos positivos)
    const objetivosCorridos =
        "1. Discorrer sobre o processo de alfabetização e a importância do lúdico no Ensino Fundamental; " +
        "2. Apresentar o conceito de Inteligência Artificial e suas aplicações na criação de recursos educacionais digitais; " +
        "3. Discutir as possibilidades pedagógicas e os limites do uso de jogos baseados em IA na alfabetização.";

    const htmlObjetivos = formatStructuredListHtml(objetivosCorridos, { quoteSingle: true });
    assert.equal(htmlObjetivos.includes("<ol"), true, "Objetivos específicos inline devem virar lista ordenada <ol>");
    assert.equal((htmlObjetivos.match(/<li>/g) || []).length, 3, "Devem existir exatamente 3 itens <li> empilhados");
    assert.equal(htmlObjetivos.includes("Discorrer sobre o processo de alfabetização e a importância do lúdico no Ensino Fundamental</li>"), true);
    assert.equal(htmlObjetivos.includes("Apresentar o conceito de Inteligência Artificial e suas aplicações na criação de recursos educacionais digitais</li>"), true);
    assert.equal(htmlObjetivos.includes("Discutir as possibilidades pedagógicas e os limites do uso de jogos baseados em IA na alfabetização.</li>"), true);

    const htmlBullets = formatStructuredListHtml("• Primeiro ponto pedagógico • Segundo ponto metodológico • Terceiro ponto analítico");
    assert.equal(htmlBullets.includes("<ul"), true, "Bullets inline devem virar lista <ul>");
    assert.equal((htmlBullets.match(/<li>/g) || []).length, 3, "Bullets inline devem renderizar 3 <li>");

    const htmlJsonArray = formatStructuredListHtml(JSON.stringify([
        "Mapear ferramentas digitais",
        "Avaliar impacto na alfabetização",
        "Propor diretrizes de uso"
    ]));
    assert.equal(htmlJsonArray.includes("<ol"), true, "Arrays JSON em registros devem renderizar como lista vertical");
    assert.equal((htmlJsonArray.match(/<li>/g) || []).length, 3, "Array JSON com 3 itens deve renderizar 3 <li>");

    const htmlDecimalSafe = formatStructuredListHtml("Revisão bibliográfica de 1.5 páginas segundo NBR 14724.", { quoteSingle: true });
    assert.equal(htmlDecimalSafe.includes("<ol"), false, "Decimais/normas como 1.5 e NBR 14724 não podem ser quebrados em lista");
    assert.equal(htmlDecimalSafe.startsWith("“Revisão bibliográfica de 1.5 páginas segundo NBR 14724.”"), true);

    const appPassoG = new App();
    const sessionPassoG = EditheAgent.createInitialState("Pedagogia");
    sessionPassoG.currentStep = "G";
    sessionPassoG.interactionMode = "card_choice";
    sessionPassoG.centralProposal = {
        label: "Objetivos específicos propostos",
        text: objetivosCorridos
    };
    sessionPassoG.records.push({
        item: "Objetivos específicos",
        textoOriginal: objetivosCorridos,
        propostaEdithe: "",
        confirmadoAluno: objetivosCorridos,
        proposta: objetivosCorridos,
        situacao: "Confirmado pelo aluno"
    });
    appPassoG.state.editheSession = sessionPassoG;
    appPassoG.state.editheLink = { ...createEmptyEditheLink(), journeyActive: true };
    EditheJourneyUI.renderCentralJourney(appPassoG);
    const renderedPassoGHtml = prevPreview.innerHTML;
    assert.equal(renderedPassoGHtml.includes("<ol"), true, "Card do Passo G e tabela de registros devem exibir objetivos específicos um abaixo do outro (<ol>)");
    assert.equal(renderedPassoGHtml.includes("“1. Discorrer"), false, "Card do Passo G não pode manter os objetivos numerados em texto corrido");
    assert.equal((renderedPassoGHtml.match(/<li>Discorrer sobre o processo de alfabetização/g) || []).length >= 2, true, "Tanto o card quanto a tabela de registros devem empilhar os 3 itens verticalmente");

    // 13E. Padronização e Arquitetura do Editor (20% Menu + 80% Preview nativos, Menu & Editor com sub-abas exclusivas, Desagrupar Abas, resizers pointer e progresso)
    const viewEditorIdx = htmlRaw.indexOf('id="view-editor"');
    const viewSettingsIdx = htmlRaw.indexOf('id="view-settings"');
    const viewEditorHtml = htmlRaw.slice(viewEditorIdx, viewSettingsIdx);
    assert.equal(htmlRaw.includes("--ed-left-w: 20%;"), true, "Proporção nativa do Menu no Editor deve ser 20%");
    assert.equal(htmlRaw.includes('title="Clique aqui para visualizar as três abas ao mesmo tempo"'), true, "Checkbox Desagrupar Abas deve ter o tooltip exato");
    assert.equal(viewEditorHtml.includes("ed-mode-switch"), false, "Botão Modo Edição (ON/OFF) deve ter sido removido do Editor");
    assert.equal(viewEditorHtml.includes("Configurações"), false, "Botão Configurações da barra lateral deve ter sido removido do Editor");
    assert.equal(viewEditorHtml.includes("ed-toolbar-default"), false, "Toolbar morta não deve existir no Editor");
    assert.equal(htmlRaw.includes("@media (max-width: 960px)"), true, "Breakpoint responsivo do Editor ajustado para manter arraste em notebooks");

    const appEditor = new App();
    appEditor.state.course = "Pedagogia";
    appEditor.state.theme = "Jogos Digitais na Alfabetização: revisão crítica";
    appEditor.state.sumario = "1 INTRODUÇÃO\n2 FUNDAMENTAÇÃO TEÓRICA\n3 CONCLUSÃO\nREFERÊNCIAS";
    appEditor.state.currentSection = "Capa";
    appEditor.state.editorContent["meta_student"] = "Antonio Silva";
    appEditor.state.editorContent["meta_title"] = "Jogos Digitais na Alfabetização";

    elementsById.get("btn-nav-editor")!.onclick?.();
    assert.equal(appEditor.state.view, "step2");
    const viewEditorEl = elementsById.get("view-editor")!;
    assert.equal(viewEditorEl.classList.contains("is-mode-grouped"), true, "Editor deve abrir nativamente em modo agrupado");
    assert.equal(viewEditorEl.classList.contains("is-grouped-preview"), true, "Aba nativa ao abrir Editor deve ser Preview A4 (20% Menu + 80% Preview)");
    assert.equal(viewEditorEl.classList.contains("is-mode-ungrouped"), false);
    assert.equal(elementsById.get("ed-main-tab-preview")!.classList.contains("active"), true);
    assert.equal(elementsById.get("ed-preview-container")!.style.display, "flex");
    assert.equal(elementsById.get("ed-tech-chat-container")!.style.display, "none");
    assert.equal(elementsById.get("pv-zoom-level")!.innerText, "80%");

    // Alternar para Menu & Editor e testar sub-abas exclusivas (só aparece um por vez)
    elementsById.get("ed-main-tab-workspace")!.onclick?.();
    assert.equal(viewEditorEl.classList.contains("is-grouped-workspace"), true);
    assert.equal(viewEditorEl.classList.contains("is-subtab-editor"), true);
    assert.equal(viewEditorEl.classList.contains("is-subtab-menu"), false);

    elementsById.get("ed-subtab-menu")!.onclick?.();
    assert.equal(viewEditorEl.classList.contains("is-subtab-menu"), true);
    assert.equal(viewEditorEl.classList.contains("is-subtab-editor"), false);

    // Marcar "Desagrupar Abas" mostra as 3 colunas simultaneamente
    const ungroupChk = elementsById.get("ed-ungroup-tabs")!;
    ungroupChk.checked = true;
    ungroupChk.onchange?.({ target: ungroupChk });
    assert.equal(appEditor.edUngroupTabs, true);
    assert.equal(viewEditorEl.classList.contains("is-mode-ungrouped"), true);
    assert.equal(viewEditorEl.classList.contains("is-mode-grouped"), false);

    // Testar arraste das alças laranjas (#resizer-left e #resizer-right) via pointer events
    const resLeft = elementsById.get("resizer-left")!;
    resLeft.dispatchEvent("pointerdown", { pointerId: 1, clientX: 288 });
    resLeft.dispatchEvent("pointermove", { pointerId: 1, clientX: 340 });
    resLeft.dispatchEvent("pointerup", { pointerId: 1 });
    assert.equal(cssVars.get("--ed-left-w"), "340px", "Arraste na alça esquerda do Editor deve atualizar --ed-left-w");

    const resRight = elementsById.get("resizer-right")!;
    resRight.dispatchEvent("pointerdown", { pointerId: 2, clientX: 980 });
    resRight.dispatchEvent("pointermove", { pointerId: 2, clientX: 900 });
    resRight.dispatchEvent("pointerup", { pointerId: 2 });
    assert.equal(cssVars.get("--ed-right-w"), "540px", "Arraste na alça direita do Editor deve atualizar --ed-right-w");

    // Testar recolhimento lateral da coluna esquerda no Editor pelo botão suspenso
    elementsById.get("fab-toggle-left")!.onclick?.();
    assert.equal(appEditor.leftColCollapsed, true);
    assert.equal(viewEditorEl.classList.contains("is-left-collapsed"), true);

    // Testar contexto, progresso, estatísticas e ausência de toolbar morta em Introdução
    assert.equal(elementsById.get("ed-context-meta")!.innerHTML.includes("Pedagogia"), true);
    assert.equal(elementsById.get("ed-context-meta")!.innerHTML.includes("Jogos Digitais na Alfabetização: revisão crítica"), true);
    assert.equal(elementsById.get("ed-current-topic")!.innerText, "Capa");
    assert.equal(elementsById.get("ed-section-status-pill")!.classList.contains("is-done"), true);
    assert.equal(elementsById.get("ed-stat-words")!.innerText !== "0 caracteres", true);
    assert.equal(elementsById.get("ed-progress-count")!.innerText, "3/11");

    appEditor.state.currentSection = "1 INTRODUÇÃO";
    appEditor.state.editorContent["1 INTRODUÇÃO"] = "Texto inicial da introdução acadêmica.";
    appEditor.render();
    assert.equal(elementsById.get("ed-progress-count")!.innerText, "4/11");
    const introEditorHtml = elementsById.get("ed-area-dynamic")!.innerHTML;
    assert.equal(introEditorHtml.includes("ed-ai-btn"), true);
    assert.equal(elementsById.get("ed-tabs-placeholder")!.innerHTML.includes("ed-toolbar-modern"), false);
    assert.equal(elementsById.get("ed-tabs-placeholder")!.innerHTML.includes("ws-hub-tabs"), true);

    // Voltar ao Sumário pelo botão da barra lateral do Editor
    elementsById.get("ed-btn-back-summary")!.onclick?.();
    assert.equal(appEditor.state.view, "home");

    // 13F. Nivelamento das 3 colunas do Sumário, remoção total das etiquetas/botões de expandir/retrair e concentração no botão suspenso
    assert.equal(htmlRaw.includes('id="edge-tab-left"'), false, "Etiqueta/botão de expandir/retrair esquerdo deve ter sido excluído");
    assert.equal(htmlRaw.includes('id="edge-tab-right"'), false, "Etiqueta/botão de expandir/retrair direito deve ter sido excluído");
    assert.equal(htmlRaw.includes("ws-header-panel-btn"), false, "Estilos de botões de painel no header devem ter sido removidos");
    assert.equal(htmlRaw.includes("alfa-edge-tab"), false, "Etiquetas laranjas laterais devem ter sido totalmente removidas");
    assert.equal(htmlRaw.includes('id="modal-ideas"'), false, "Resquício #modal-ideas deve ter sido removido");
    assert.equal("editMode" in (appEditor.state as any), false, "Flag morta editMode deve ter sido removida do estado");
    assert.equal(htmlRaw.includes(".ws-viewport { padding: 24px 24px 40px 24px;"), true, "Coluna central do Sumário deve iniciar nivelada em 24px como as laterais");
    assert.equal(htmlRaw.includes("margin: 0 auto 32px auto;"), true, "Wrapper de boas-vindas não deve empurrar o centro para baixo");

    // No Sumário, expandir/retrair colunas concentrado exclusivamente no botão suspenso (#alfa-fab-root)
    const viewHomeEl = elementsById.get("view-home")!;
    appEditor.restoreNormalWorkspace();
    assert.equal(viewHomeEl.classList.contains("is-left-collapsed"), false);
    assert.equal(viewHomeEl.classList.contains("is-right-collapsed"), false);
    elementsById.get("fab-toggle-left")!.onclick?.();
    elementsById.get("fab-toggle-right")!.onclick?.();
    assert.equal(viewHomeEl.classList.contains("is-left-collapsed"), true);
    assert.equal(viewHomeEl.classList.contains("is-right-collapsed"), true);
    assert.equal(elementsById.get("fab-state-left")!.innerText, "RECOLHIDA");
    assert.equal(elementsById.get("fab-state-right")!.innerText, "RECOLHIDA");
    elementsById.get("fab-toggle-left")!.onclick?.();
    elementsById.get("fab-toggle-right")!.onclick?.();
    assert.equal(viewHomeEl.classList.contains("is-left-collapsed"), false);
    assert.equal(viewHomeEl.classList.contains("is-right-collapsed"), false);
    assert.equal(elementsById.get("fab-state-left")!.innerText, "ABERTA");
    assert.equal(elementsById.get("fab-state-right")!.innerText, "ABERTA");

    // Identidade visual atualizada do cabeçalho e rodapé (cubo laranja sem contorno branco, arestas Y brancas 1px, EDITOR ALFA laranja e 'Conectando mundos' branco)
    assert.equal(htmlRaw.includes("EDITOR ALFA V10"), false, "Rótulo antigo EDITOR ALFA V10 deve ter sido removido");
    assert.equal(htmlRaw.includes("V10.5.0"), false, "Rótulo antigo V10.5.0 do rodapé deve ter sido removido");
    assert.equal(htmlRaw.includes("fa-shield-heart"), false, "Ícone antigo shield-heart deve ter sido substituído pelo cubo SVG");
    assert.equal(htmlRaw.includes('fill="#f59e0b"/>'), true, "Cubo laranja sem borda externa branca deve estar presente");
    assert.equal(htmlRaw.includes('clip-path="url(#ws-cube-clip-header)"'), true, "ClipPath deve impedir qualquer ponta das arestas de sair fora do cubo");
    assert.equal(htmlRaw.includes('d="M4 9.5 L16 16 L28 9.5 M16 16 L16 29.5" fill="none" stroke="#ffffff" stroke-width="1" stroke-linecap="butt"'), true, "Somente as arestas internas em Y devem ter linhas brancas finas de 1px sem ponta saliente");
    assert.equal(htmlRaw.includes('.ws-brand-title { font-size: 0.98rem; font-weight: 900; letter-spacing: 2px; color: var(--g-gold); }'), true, "Título EDITOR ALFA deve estar em laranja");
    assert.equal(htmlRaw.includes('.ws-brand-mpl { font-size: 0.68rem; font-weight: 700; color: #ffffff;'), true, "Subtítulo deve estar em branco");
    assert.equal(htmlRaw.includes('>Conectando mundos<'), true, "Frase 'Conectando mundos' deve constar na marca");
    assert.equal(elementsById.get("mpl-version-stamp")!.innerText, "", "Runtime não deve sobrescrever o texto estático #mpl-version-stamp");

    // 13G. Sistema nativo de entrada: Boas-Vindas em 9%/82%/9% com laterais difusas/bloqueadas -> Iniciar Primeiro Passo em 20%/80% com direita retraída
    assert.equal(htmlRaw.includes("grid-template-columns: calc(9% - 10px) 10px 82% 10px calc(9% - 10px);"), true, "Boas-Vindas deve usar proporção 9% / 82% / 9%");
    const appNative = new App();
    assert.equal(appNative.focusPhase, "welcome_focus", "App deve iniciar nativamente em welcome_focus quando sem sumário");
    assert.equal(viewHomeEl.classList.contains("is-welcome-focus"), true, "#view-home deve ter classe is-welcome-focus na entrada");
    assert.equal(elementsById.get("card-identity")!.classList.contains("is-blurred"), true, "Módulo 1 deve iniciar difuso/bloqueado em Boas-Vindas");
    assert.equal(elementsById.get("card-theme")!.classList.contains("is-blurred"), true);
    assert.equal(elementsById.get("card-volume")!.classList.contains("is-blurred"), true);
    assert.equal(elementsById.get("box-execute")!.classList.contains("is-blurred"), true);
    assert.equal(elementsById.get("card-backup")!.classList.contains("is-blurred"), true);
    assert.equal(elementsById.get("home-right-sidebar")!.classList.contains("is-blurred"), true, "Coluna direita deve iniciar difusa/bloqueada em Boas-Vindas");
    assert.equal(elementsById.get("document-preview")!.classList.contains("is-blurred"), false, "Tela central de Boas-Vindas deve permanecer nítida em foco");

    // Clicar em Iniciar Primeiro Passo -> 20% esquerda / 80% centro, apenas Módulo 1 em foco, demais difusos, direita retraída e bloqueada
    const btnWelcomeStart = elementsById.get("btn-welcome-start");
    assert.ok(btnWelcomeStart, "Botão #btn-welcome-start deve estar montado em Boas-Vindas");
    btnWelcomeStart!.onclick?.();
    assert.equal(appNative.focusPhase, "editing_identity");
    assert.equal(viewHomeEl.classList.contains("is-welcome-focus"), false);
    assert.equal(cssVars.get("--home-left-w"), "calc(20% - 10px)", "Coluna esquerda deve ajustar para 20% com 80% no centro");
    assert.equal(appNative.rightColCollapsed, true, "Coluna direita deve ficar retraída nativamente");
    assert.equal(viewHomeEl.classList.contains("is-right-collapsed"), true);
    assert.equal(elementsById.get("card-identity")!.classList.contains("is-spotlight"), true, "Apenas Módulo 1 deve estar em spotlight");
    assert.equal(elementsById.get("card-identity")!.classList.contains("is-blurred"), false);
    assert.equal(elementsById.get("card-theme")!.classList.contains("is-blurred"), true);
    assert.equal(elementsById.get("card-volume")!.classList.contains("is-blurred"), true);
    assert.equal(elementsById.get("box-execute")!.classList.contains("is-blurred"), true);
    assert.equal(elementsById.get("card-backup")!.classList.contains("is-blurred"), true);
    assert.equal(elementsById.get("document-preview")!.classList.contains("is-blurred"), true);
    assert.equal(elementsById.get("home-right-sidebar")!.classList.contains("is-blurred"), true);

    // Recomeçar retorna ao modo nativo welcome_focus (9/82/9)
    appNative.resetToCleanWelcome();
    assert.equal(appNative.focusPhase, "welcome_focus");
    assert.equal(viewHomeEl.classList.contains("is-welcome-focus"), true);

    // 14. RETORNO POR CARD (A -> B -> C -> D): validação completa dos 4 cenários
    clearValidatedCourseCache();
    // Cenário 1: C -> B (mesma resposta) -> C (volta de C consumida) -> D (D oferece sua própria volta para C)
    const appCardReturn1 = new App();
    (appCardReturn1.editheAgent as any).ai = (app.editheAgent as any).ai;
    courseField.value = "pedagojia";
    courseField.oninput?.();
    btnIdeasDeep.onclick?.();
    await new Promise(resolve => setTimeout(resolve, 30));
    assert.equal(appCardReturn1.state.editheSession.currentStep, "B");

    await appCardReturn1.handleEditheMessage("Quero partir de uma disciplina ou área do curso", undefined, false, "central");
    assert.equal(appCardReturn1.state.editheSession.currentStep, "C");
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-step-back\""), true, "Cenário 1: Card C deve oferecer volta inicial ao B");

    // Voltar C -> B
    appCardReturn1.stepBackOneEditheStage();
    assert.equal(appCardReturn1.state.editheSession.currentStep, "B");
    assert.equal(Boolean(appCardReturn1.state.editheSession.stepBackUsedMap?.C), true);

    // Enviar a mesma resposta no B e avançar novamente para C
    await appCardReturn1.handleEditheMessage("Quero partir de uma disciplina ou área do curso", undefined, false, "central");
    assert.equal(appCardReturn1.state.editheSession.currentStep, "C");
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-step-back\""), false, "Cenário 1: C revisitado continua com sua volta consumida");
    appCardReturn1.stepBackOneEditheStage();
    assert.equal(appCardReturn1.state.editheSession.currentStep, "C", "Cenário 1: C não pode voltar ao B uma segunda vez");

    // Avançar C -> D: D deve oferecer sua própria volta ao C!
    await appCardReturn1.handleEditheMessage("Avançar para card D", undefined, false, "central");
    assert.equal(appCardReturn1.state.editheSession.currentStep, "D");
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-step-back\""), true, "Cenário 1: Card D deve oferecer sua própria volta para o C mesmo após C ter voltado ao B");

    // Cenário 3A: Reabrir no D após ter consumido C->B preserva C consumida e mantém D com sua volta disponível
    const savedAtD = {
        id: 777001,
        name: "Backup D com C consumida",
        date: "16/11/2026",
        data: JSON.parse(JSON.stringify(appCardReturn1.state))
    };
    const appReopenedAtD = new App();
    (appReopenedAtD.editheAgent as any).ai = (app.editheAgent as any).ai;
    appReopenedAtD.loadFromLibrary(savedAtD);
    appReopenedAtD.centerMode = "edithe";
    appReopenedAtD.render();
    assert.equal(appReopenedAtD.state.editheSession.currentStep, "D");
    assert.equal(Boolean(appReopenedAtD.state.editheSession.stepBackUsedMap?.C), true, "Cenário 3: Reabertura no D preserva C consumida");
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-step-back\""), true, "Cenário 3: Reabertura no D mantém botão de volta própria do D");

    // Cenário 2: Voltar do D ao C SEM ter usado a volta do C e tentar voltar ao B (bloqueio de voltas em sequência)
    const appCardReturn2 = new App();
    (appCardReturn2.editheAgent as any).ai = (app.editheAgent as any).ai;
    courseField.value = "pedagojia";
    courseField.oninput?.();
    btnIdeasDeep.onclick?.();
    await new Promise(resolve => setTimeout(resolve, 30));
    await appCardReturn2.handleEditheMessage("Quero partir de uma disciplina ou área do curso", undefined, false, "central");
    assert.equal(appCardReturn2.state.editheSession.currentStep, "C");
    await appCardReturn2.handleEditheMessage("Avançar para card D", undefined, false, "central");
    assert.equal(appCardReturn2.state.editheSession.currentStep, "D");
    assert.equal(Boolean(appCardReturn2.state.editheSession.stepBackUsedMap?.C), false, "Cenário 2: Volta do C não foi usada");
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-step-back\""), true);

    // Usar volta do D -> C
    appCardReturn2.stepBackOneEditheStage();
    assert.equal(appCardReturn2.state.editheSession.currentStep, "C", "Cenário 2: Deve voltar do D para o C");
    assert.equal(Boolean(appCardReturn2.state.editheSession.stepBackUsedMap?.D), true, "Cenário 2: Volta do D marcada como consumida");
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-step-back\""), false, "Cenário 2: No C (via volta do D), botão de voltar para B NÃO pode aparecer");
    appCardReturn2.stepBackOneEditheStage();
    assert.equal(appCardReturn2.state.editheSession.currentStep, "C", "Cenário 2: Chamada direta no C (durante correção do D->C) NÃO pode retroceder para o B");

    // Cenário 3B: Reabrir o trabalho no C logo após voltar do D -> C mantém o bloqueio de volta em sequência para o B
    const savedAtCAfterDBack = {
        id: 777002,
        name: "Backup C após volta D->C",
        date: "16/11/2026",
        data: JSON.parse(JSON.stringify(appCardReturn2.state))
    };
    const appReopenedAtCAfterD = new App();
    (appReopenedAtCAfterD.editheAgent as any).ai = (app.editheAgent as any).ai;
    appReopenedAtCAfterD.loadFromLibrary(savedAtCAfterDBack);
    appReopenedAtCAfterD.centerMode = "edithe";
    appReopenedAtCAfterD.render();
    assert.equal(appReopenedAtCAfterD.state.editheSession.currentStep, "C");
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-step-back\""), false, "Cenário 3: Reabrir no C após D->C mantém volta para B bloqueada");
    appReopenedAtCAfterD.stepBackOneEditheStage();
    assert.equal(appReopenedAtCAfterD.state.editheSession.currentStep, "C");

    // Avançar C -> D novamente: volta de D continua consumida e persiste após reabertura
    await appCardReturn2.handleEditheMessage("Avançar para card D", undefined, false, "central");
    assert.equal(appCardReturn2.state.editheSession.currentStep, "D");
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-step-back\""), false, "Cenário 2: Volta de D continua consumida ao retornar ao D");

    const savedAtDConsumed = {
        id: 777003,
        name: "Backup D volta consumida",
        date: "16/11/2026",
        data: JSON.parse(JSON.stringify(appCardReturn2.state))
    };
    const appReopenedDConsumed = new App();
    (appReopenedDConsumed.editheAgent as any).ai = (app.editheAgent as any).ai;
    appReopenedDConsumed.loadFromLibrary(savedAtDConsumed);
    appReopenedDConsumed.centerMode = "edithe";
    appReopenedDConsumed.render();
    assert.equal(appReopenedDConsumed.state.editheSession.currentStep, "D");
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-step-back\""), false, "Cenário 3: Reabrir trabalho confirma que a volta usada em D continua consumida");
    appReopenedDConsumed.stepBackOneEditheStage();
    assert.equal(appReopenedDConsumed.state.editheSession.currentStep, "D");

    // Cenário 4: Aceite definitivo com uma volta ainda disponível bloqueia qualquer retorno (inclusive após reabrir)
    const appDefLock = new App();
    (appDefLock.editheAgent as any).ai = (app.editheAgent as any).ai;
    courseField.value = "pedagojia";
    courseField.oninput?.();
    btnIdeasDeep.onclick?.();
    await new Promise(resolve => setTimeout(resolve, 30));
    await appDefLock.handleEditheMessage("Ir para revisão final", undefined, false, "central");
    assert.equal(appDefLock.state.editheSession.currentStep, "I");
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-step-back\""), true, "Cenário 4: Antes do aceite definitivo, há volta ainda disponível no Passo I");

    const defBaseFp = computeBaseFingerprint(appDefLock.state.editheSession.consolidatedBase);
    appDefLock.state.editheSession.baseConfirmedByStudent = true;
    appDefLock.state.editheSession.currentStep = "CONFIRMED";
    appDefLock.state.editheSession.generatedThemes10 = [
        {
            id: "OPT-LOCK-01",
            titulo: "Alfabetização nos Anos Iniciais: mediação docente na escola pública",
            descricaoVariacao: "Enfoque validado para aceite definitivo",
            enfoqueVariacao: "Mediação docente",
            problema: "Como a mediação docente favorece a alfabetização nos anos iniciais?",
            objetivoGeral: "Analisar a mediação docente na alfabetização dos anos iniciais.",
            objetivosEspecificos: [
                "Identificar práticas de mediação docente",
                "Descrever desafios na leitura inicial",
                "Avaliar estratégias pedagógicas inclusivas"
            ],
            originBaseFingerprint: defBaseFp,
            originThemesFingerprint: "fp-themes-lock",
            preservaElementosOriginais: true
        }
    ];
    appDefLock.selectProvisionalOptionFromEdithe10("OPT-LOCK-01");
    appDefLock.toggleDefinitiveDeclaration(true);
    appDefLock.confirmOptionFromEdithe10("OPT-LOCK-01");
    assert.equal(Boolean(appDefLock.state.editheSession.definitiveAcceptance?.accepted), true, "Cenário 4: Aceite definitivo concluído");
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-step-back\""), false, "Cenário 4: Botão de retorno não pode aparecer após aceite definitivo");
    const stepAfterDef = appDefLock.state.editheSession.currentStep;
    appDefLock.stepBackOneEditheStage();
    assert.equal(appDefLock.state.editheSession.currentStep, stepAfterDef, "Cenário 4: Retorno bloqueado após aceite definitivo mesmo com volta disponível antes");

    const savedAtDef = {
        id: 777004,
        name: "Backup Pós-Aceite Definitivo",
        date: "16/11/2026",
        data: JSON.parse(JSON.stringify(appDefLock.state))
    };
    const appReopenedDef = new App();
    (appReopenedDef.editheAgent as any).ai = (app.editheAgent as any).ai;
    appReopenedDef.loadFromLibrary(savedAtDef);
    appReopenedDef.centerMode = "edithe";
    appReopenedDef.render();
    assert.equal(prevPreview.innerHTML.includes("id=\"eh-btn-step-back\""), false, "Cenário 4: Reabrir após aceite definitivo mantém botão de retorno oculto");
    appReopenedDef.stepBackOneEditheStage();
    assert.equal(appReopenedDef.state.editheSession.currentStep, stepAfterDef, "Cenário 4: Retorno segue bloqueado após reabrir trabalho com aceite definitivo");

    console.log("PASS: test_continuidade_cards_edithe.ts (all 21 sections/assertions verified).");
}

runTests().catch(err => {
    console.error("FAIL test_continuidade_cards_edithe:", err);
    process.exit(1);
});
