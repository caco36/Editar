
import { AcademicEngine, TEMA_MIN, TEMA_MAX } from "./src/logic/AcademicEngine.js";
import { GenesisAI } from "./src/services/GenesisAI.js";
import { SearchAgent } from "./src/services/SearchAgent.js";
import { FiscalAgent } from "./src/services/FiscalAgent.js";
import { Orchestrator } from "./src/services/Orchestrator.js";
import { StorageService, safeDeepClone } from "./src/services/StorageService.js";
import { AuthClient } from "./src/services/AuthClient.js";
import { CloudProjectsClient } from "./src/services/CloudProjectsClient.js";
import { CommercialClient } from "./src/services/CommercialClient.js";
import { GoogleDriveBackupClient } from "./src/services/GoogleDriveBackupClient.js";
import { Templates } from "./src/ui/Templates.js";
import { AdminSettings } from "./src/ui/AdminSettings.js";
import { SystemConfig } from "./src/config/SystemConfig.js"; // Import SystemConfig para logs
import { EditheAgent, EditheAttachment, EditheSessionState, EditheStepSnapshot, EditheThemeOption, buildStageHelpGuidance, isHelpOrDontKnowRequest } from "./src/services/EditheAgent.js";
import { EditheJourneyUI } from "./src/ui/EditheJourneyUI.js";
import {
    COURSE_MIN_LENGTH_MESSAGE,
    DEFINITIVE_ACCEPTANCE_LOCKED_MESSAGE,
    LATERAL_CHAT_LOCKED_MESSAGE,
    RECHOICE_USED_MESSAGE,
    isCourseLengthValid,
    isCourseAcronymLink,
    isCourseSynchronizedWithConfirmation,
    isDefinitiveAcceptanceCompleted,
    isLateralChatUnlocked,
    isRechoiceUsedInWork,
    normalizeComparableCourse,
    resolveEffectiveAcademicCourse,
    createEmptyEditheLink,
    captureBaseConfirmationSnapshot,
    recordSelectedThemeFromEdithe10,
    selectProvisionalOptionFromEdithe10,
    setDefinitiveDeclarationChecked,
    triggerSingleRechoiceToEdithe,
    confirmSelectedOptionFromEdithe10,
    isCompleteResearchOption,
    confirmEditedTitleSameResearch,
    restoreConfirmedCourseInline,
    prepareEditheSessionForReview,
    reconcileRestoredEditheState,
    hasEditheJourneyTrace,
    isConsolidatedBaseComplete,
    canAdvanceWithValidatedSummary,
    executeSummaryStructurePipeline,
    evaluateEditheLink,
    EditheLinkEvaluation,
    EditheLinkState,
    MatrizMetodologica,
    MatrizOrigem,
    MatrizRastreabilidadeEdithe
} from "./src/logic/EditheMatrixBridge.js";
import { errorManagementService } from "./src/services/ErrorManagementService.js";
import {
    buildDiv002EngineHandoffDemonstration,
    getDiv002PrecisionObservation,
    hydrateStateWithPreservedDiv002V6Batch,
    isSessionUsingPreservedDiv002Batch
} from "./src/config/Div002PreservedV6Fixture.js";
import { BibliographicRagClient } from "./src/services/BibliographicRagClient.js";
import type { EditheModule1HandoffRecord } from "./src/server/rag/RagTypes.js";
import { LetraAlfaPortalUI, DEMO_SAMPLE_STATE, ADMIN_TEST_SAMPLE_STATE, PortalTab } from "./src/ui/LetraAlfaPortalUI.js";
import {
    ABNT_MANDATORY_PRE_TEXTUAL,
    ABNT_OPTIONAL_PRE_TEXTUAL,
    ABNT_OPTIONAL_POST_TEXTUAL,
    ABNT_ALL_KNOWN_SECTIONS,
    INSTITUTION_STRUCTURE_PRESETS,
    getMandatorySectionsForProfile,
    getProfileMetadata,
    normalizeAbntCitationStyle,
    normalizeAbntDocumentProfile,
    isPostTextualSection,
    isMandatoryAbntSection,
    orderStructureByAbnt,
    extractTextFromUploadedTemplateFile,
    analyzeInstitutionTemplate,
    type AbntCitationStyle,
    type AbntDocumentProfile
} from "./src/logic/AbntStructureCatalog.js";
import { exportProjectToPdf, exportProjectToDocx } from "./src/services/DocumentExporter.js";
import { classifyParagraphAbntRole, recordSectionSnapshot, type SectionVersionEntry } from "./src/logic/AbntQualityAudit.js";
import { EditorQualityToolsUI } from "./src/ui/EditorQualityToolsUI.js";

/**
 * MOTOR DE ENGENHARIA ACADÊMICA MPL v1.2 - PROTOCOLO DE SINCRONIA FIOCRUZ
 * REFACTORED FOR MODULARITY, SEARCH AGENT & FISCAL AGENT INTEGRATION
 */

export class App {
    private ai = new GenesisAI();
    private searchAgent = new SearchAgent();
    private fiscalAgent = new FiscalAgent();
    public editheAgent = new EditheAgent();
    public rightTab: 'audit' | 'suporte' | 'acoes' = 'audit';
    public editheUnlocked: boolean = false;
    public focusPhase: 'welcome_focus' | 'normal' | 'edithe_active' | 'edithe_pick_10' | 'post_theme_execute' | 'editing_identity' = 'welcome_focus';
    public peekRecords: boolean = false;
    public centerMode: 'a4' | 'edithe' = 'a4';
    public editheBusy: boolean = false;
    public generating10Themes: boolean = false;
    public openEditheHelpAfterTurn: boolean = false;
    public editheInteractionSource: 'central' | 'edithe_help' | 'chat' = 'central';
    public editheError: string = '';
    public lastFailedEditheTurn: { text: string; attachment?: EditheAttachment; isInitialCourseEntry?: boolean; source?: 'central' | 'edithe_help' | 'chat' } | null = null;
    public lastFailedGen10: boolean = false;
    public techChatBusy: boolean = false;
    public techChatError: string = '';
    public editorRightTab: 'preview' | 'chat' = 'preview';
    public edUngroupTabs: boolean = false;
    public edGroupedTab: 'preview' | 'workspace' | 'chat' = 'preview';
    public edWorkspaceSubtab: 'menu' | 'editor' = 'editor';
    public showMaterialBox: boolean = false;
    public pendingAttachment: EditheAttachment | null = null;
    public savedDraft: any = null;
    public headerHidden: boolean = false;
    public headerManualOverride: boolean | null = null;
    public leftColCollapsed: boolean = false;
    public rightColCollapsed: boolean = false;
    public fabMenuOpen: boolean = false;
    public hubActiveTab: 'alfa' | 'word' | 'planilha' | 'slides' | 'latex' = 'alfa';
    public wordFullscreen: boolean = false;
    public planilhaFullscreen: boolean = false;
    public slidesFullscreen: boolean = false;
    public latexFullscreen: boolean = false;
    public alfaFocusMode: boolean = false;
    public alfaFocusView: 'write' | 'preview' = 'write';
    public wordFocusMode: boolean = false;
    public planilhaFocusMode: boolean = false;
    public slidesFocusMode: boolean = false;
    public latexFocusMode: boolean = false;
    private wordHubBridgeBound: boolean = false;
    private homeLeftUserResized: boolean = false;
    private editorZoomManual: boolean = false;
    private layoutResizeObserver: ResizeObserver | null = null;
    public demoMode: boolean = false;
    public portalTab: PortalTab = 'painel';
    public portalFaqOpen: number = 0;
    private activePartnerCategory: 'affiliate' | 'careers' | 'info' = 'affiliate';
    public fullGenerationBusy: boolean = false;
    private fullGenerationSignal: { aborted: boolean } | null = null;
    private fullGenerationProgressText: string = '';
    private fullGenerationPercent: number = 0;
    private sectionSnapshotTimer: any = null;
    private loginModalMode: 'login' | 'register' | 'change_password' = 'login';
    private googleListenerBound: boolean = false;
    
    public state = { 
        course: "", 
        theme: "", 
        pages: 22, 
        sumario: "", 
        sumarioReady: false,
        auditResult: null as any, // Armazena o resultado da auditoria do FiscalAgent
        structureValidated: false, // GIC-010: Trava de Segurança
        view: 'dashboard',
        currentSection: 'Capa',
        docFont: 'Arial',
        documentProfile: 'academico_nbr14724' as AbntDocumentProfile,
        citationStyle: 'nbr10520_2023' as AbntCitationStyle,
        editorContent: {} as Record<string, string>,
        sectionHistory: {} as Record<string, SectionVersionEntry[]>,
        activeStructure: [...ABNT_MANDATORY_PRE_TEXTUAL],
        previewZoom: 0.8,
        previewFullscreen: false,
        editheSession: EditheAgent.createInitialState('') as EditheSessionState,
        editheLink: createEmptyEditheLink() as EditheLinkState,
        matrizAtiva: null as MatrizMetodologica | null,
        matrizOrigem: null as MatrizOrigem,
        matrizRastreabilidadeEdithe: null as MatrizRastreabilidadeEdithe | null,
        paidFullWorkCompleted: false,
        paidWorkFinalizedSaved: false
    };
    
    private possibleSections = [...ABNT_ALL_KNOWN_SECTIONS];
    private library: any[] = [];
    private els: any = {};

    constructor() {
        this.cacheEls();
        AuthClient.subscribe(() => {
            this.syncWorkspaceChrome();
            void CommercialClient.refreshCatalog();
            if (this.state.view === 'dashboard') {
                LetraAlfaPortalUI.renderDashboard(this);
            }
        });
        CommercialClient.subscribe(() => {
            if (this.state.view === 'dashboard') {
                LetraAlfaPortalUI.renderDashboard(this);
            }
        });
        void AuthClient.refreshServerStatus();
        void AuthClient.restoreSession();
        void CommercialClient.refreshCatalog();
        CloudProjectsClient.bindOnlineReconnectSync(() => this.state);
        this.loadLibrary();
        this.load();
        this.setup();
        this.setupWorkspaceControls();
        if (!this.state.sumario && this.centerMode === 'a4' && !hasEditheJourneyTrace(this.state.editheSession, this.state.editheLink)) {
            this.focusPhase = 'welcome_focus';
            this.leftColCollapsed = false;
            this.rightColCollapsed = false;
        } else {
            this.focusPhase = 'normal';
        }
        this.applyBlurZones();
        this.update();
        this.setupResizers();
        this.setupResponsiveScaleObservers();
        this.syncWorkspaceChrome();
        const clockInterval = setInterval(() => { if(this.els.clock) this.els.clock.innerText = new Date().toLocaleTimeString(); }, 1000);
        (clockInterval as any)?.unref?.();
    }

    private cacheEls() {
        this.els = {
            docFontSelect: document.getElementById('doc-font-select'),
            course: document.getElementById('course-field'),
            theme: document.getElementById('theme-field'),
            slider: document.getElementById('page-slider'),
            pgLabel: document.getElementById('pg-count'),
            wordsLabel: document.getElementById('stat-words'),
            semaphore: document.getElementById('theme-semaphore'),
            semMsg: document.getElementById('semaphore-msg'),
            preview: document.getElementById('document-preview'),
            clock: document.getElementById('ws-clock'),
            btnMain: document.getElementById('btn-gen-sumario'),
            auditFeedback: document.getElementById('audit-feedback-box'), // NOVA REF
            btnIdeasDeep: document.getElementById('btn-ideas-deep'),
            btnReset: document.getElementById('btn-organize'),
            btnPrint: document.getElementById('btn-print'),
            btnExportDocx: document.getElementById('btn-export-docx'),
            btnNavEditor: document.getElementById('btn-nav-editor'),
            btnNavSettings: document.getElementById('btn-nav-settings'),
            brand: document.querySelector('.ws-brand'),
            auditIntro: document.getElementById('audit-intro'),
            auditConc: document.getElementById('audit-conc'),
            auditDev: document.getElementById('audit-dev'),
            auditListContainer: document.getElementById('audit-list-container'),
            btnEdAbntAudit: document.getElementById('btn-ed-abnt-audit'),
            btnEdReferences: document.getElementById('btn-ed-references'),
            btnEdOriginality: document.getElementById('btn-ed-originality'),
            btnManageStructure: document.getElementById('btn-manage-structure'),
            modalStructure: document.getElementById('modal-structure'),
            closeStructure: document.getElementById('close-structure'),
            strListContainer: document.getElementById('str-list-container'),
            btnAddCustom: document.getElementById('btn-add-custom'),
            inpCustom: document.getElementById('custom-page-name'),
            libName: document.getElementById('lib-project-name'),
            libBtnSave: document.getElementById('btn-lib-save'),
            libList: document.getElementById('lib-projects-list'),
            viewHome: document.getElementById('view-home'),
            viewEditor: document.getElementById('view-editor'),
            viewSettings: document.getElementById('view-settings'),
            viewDashboard: document.getElementById('view-dashboard'),
            modalLogin: document.getElementById('modal-login'),
            formLoginModal: document.getElementById('form-login-modal'),
            closeLogin: document.getElementById('close-login'),
            btnSubmitLogin: document.getElementById('btn-submit-login'),
            btnNavDashboard: document.getElementById('btn-nav-dashboard'),
            btnNavLogin: document.getElementById('btn-nav-login'),
            demoModeBanner: document.getElementById('demo-mode-banner'),
            demoBannerLogin: document.getElementById('demo-banner-login'),
            demoBannerExit: document.getElementById('demo-banner-exit'),
            loginName: document.getElementById('login-name'),
            loginEmail: document.getElementById('login-email'),
            loginPass: document.getElementById('login-pass'),
            loginNewPass: document.getElementById('login-new-pass'),
            loginConfirmPass: document.getElementById('login-confirm-pass'),
            loginVoucher: document.getElementById('login-voucher'),
            btnGoogleLogin: document.getElementById('btn-google-login'),
            modalDemoBlocked: document.getElementById('modal-demo-blocked'),
            closeDemoBlocked: document.getElementById('close-demo-blocked'),
            demoBlockedMessage: document.getElementById('demo-blocked-message'),
            demoBlockedLoginBtn: document.getElementById('demo-blocked-login-btn'),
            demoBlockedContinueBtn: document.getElementById('demo-blocked-continue-btn'),
            modalPartnerLead: document.getElementById('modal-partner-lead'),
            closePartnerLead: document.getElementById('close-partner-lead'),
            partnerModalTitle: document.getElementById('partner-modal-title'),
            partnerModalDesc: document.getElementById('partner-modal-desc'),
            formPartnerLead: document.getElementById('form-partner-lead'),
            partnerName: document.getElementById('partner-name'),
            partnerEmail: document.getElementById('partner-email'),
            partnerPhone: document.getElementById('partner-phone'),
            partnerNotes: document.getElementById('partner-notes'),
            partnerSubmitBtn: document.getElementById('partner-submit-btn'),
            partnerLeadFeedback: document.getElementById('partner-lead-feedback'),
            edNavList: document.querySelector('.ed-sidebar'),
            edNavStaticTop: document.getElementById('ed-nav-static-top'), 
            edNavChapters: document.getElementById('ed-nav-chapters'),
            edContextMeta: document.getElementById('ed-context-meta'),
            edProgressCount: document.getElementById('ed-progress-count'),
            edProgressFill: document.getElementById('ed-progress-fill'),
            edBtnBackSummary: document.getElementById('ed-btn-back-summary'),
            edSectionCategory: document.getElementById('ed-section-category'),
            edCurrentTopic: document.getElementById('ed-current-topic'),
            edSectionStatusPill: document.getElementById('ed-section-status-pill'),
            edDynamicArea: document.getElementById('ed-area-dynamic'), 
            edPreviewBox: document.getElementById('ed-preview-box'),
            edPreviewStage: document.getElementById('ed-preview-stage'),
            edPreviewA4: document.getElementById('ed-preview-a4'),
            edStatWords: document.getElementById('ed-stat-words'),
            edStatTokens: document.getElementById('ed-stat-tokens'),
            edTextualToggle: document.getElementById('ed-textual-toggle'),
            edTextualContainer: document.getElementById('ed-textual-container'),
            edTabsPlaceholder: document.getElementById('ed-tabs-placeholder'),
            resizerLeft: document.getElementById('resizer-left'),
            resizerRight: document.getElementById('resizer-right'),
            navItemIntro: document.querySelector('.nav-item--intro'),
            navItemConclusion: document.querySelector('.nav-item--conclusion'),
            navItemRef: document.querySelector('.nav-item--ref'),
            edNavPostOptional: document.getElementById('ed-nav-post-optional'),
            edUngroupTabsInput: document.getElementById('ed-ungroup-tabs'),
            edMainTabPreview: document.getElementById('ed-main-tab-preview'),
            edMainTabWorkspace: document.getElementById('ed-main-tab-workspace'),
            edMainTabChat: document.getElementById('ed-main-tab-chat'),
            edSubtabMenu: document.getElementById('ed-subtab-menu'),
            edSubtabEditor: document.getElementById('ed-subtab-editor'),
            mplStamp: document.getElementById('mpl-version-stamp'),
            
            // Preview Controls
            pvZoomIn: document.getElementById('pv-zoom-in'),
            pvZoomOut: document.getElementById('pv-zoom-out'),
            pvZoomLevel: document.getElementById('pv-zoom-level'),
            pvPrev: document.getElementById('pv-prev'),
            pvNext: document.getElementById('pv-next'),
            pvFullscreen: document.getElementById('pv-fullscreen'),
            edRightCol: document.querySelector('.ed-right'),
            cardIdentity: document.getElementById('card-identity'),
            cardTheme: document.getElementById('card-theme'),
            cardVolume: document.getElementById('card-volume'),
            boxExecute: document.getElementById('box-execute'),
            cardBackup: document.getElementById('card-backup'),
            identityInlineAlert: document.getElementById('identity-inline-alert'),
            homeLeftSidebar: document.getElementById('home-left-sidebar'),
            homeRightSidebar: document.getElementById('home-right-sidebar'),
            tabRightAudit: document.getElementById('tab-right-audit'),
            tabRightSuporte: document.getElementById('tab-right-suporte'),
            tabRightAcoes: document.getElementById('tab-right-acoes'),
            iconEditheLock: document.getElementById('icon-edithe-lock'),
            lateralChatLockBanner: document.getElementById('lateral-chat-lock-banner'),
            rightPaneAudit: document.getElementById('right-pane-audit'),
            rightPaneEdithe: document.getElementById('right-pane-edithe'),
            edTabPreview: document.getElementById('ed-tab-r-preview'),
            edTabChat: document.getElementById('ed-tab-r-chat'),
            edPreviewContainer: document.getElementById('ed-preview-container'),
            edTechChatContainer: document.getElementById('ed-tech-chat-container'),
            homeResizerLeft: document.getElementById('home-resizer-left'),
            homeResizerRight: document.getElementById('home-resizer-right'),
            fabRoot: document.getElementById('alfa-fab-root'),
            fabBtn: document.getElementById('alfa-fab-btn'),
            fabMenu: document.getElementById('alfa-fab-menu'),
            fabToggleHeader: document.getElementById('fab-toggle-header'),
            fabToggleLeft: document.getElementById('fab-toggle-left'),
            fabToggleRight: document.getElementById('fab-toggle-right'),
            fabNormalScreen: document.getElementById('fab-normal-screen'),
            fabGoEditor: document.getElementById('fab-go-editor'),
            fabExportPdf: document.getElementById('fab-export-pdf'),
            fabExportDocx: document.getElementById('fab-export-docx'),
            fabResetApp: document.getElementById('fab-reset-app'),
            fabStateHeader: document.getElementById('fab-state-header'),
            fabStateLeft: document.getElementById('fab-state-left'),
            fabStateRight: document.getElementById('fab-state-right')
        };
    }

    public areAllTextualSectionsFilled(): boolean {
        if (!this.state.sumario || !this.state.sumario.trim()) return false;
        const activeFont = this.state.docFont || 'Arial';
        const orderedTextual = AcademicEngine.getOrderedTextualSections(this.state.sumario || '').all;
        if (orderedTextual.length === 0) return false;
        const activeResumos = ['Resumo (Vernáculo)', 'Abstract (Inglês)'].filter((s) => this.state.activeStructure.includes(s));
        const allQueue = [...orderedTextual, ...activeResumos];
        return allQueue.every((sec) => {
            if (sec === 'Resumo (Vernáculo)' || sec === 'Abstract (Inglês)') {
                const body = String(this.state.editorContent[sec] || '').trim();
                const keys = String(this.state.editorContent[`${sec}_keywords`] || '').trim();
                return body.length >= 450 && /[.!?"”)\]]$/.test(body) && keys.length >= 4;
            }
            const b = AcademicEngine.getSectionMplBudget(sec, this.state.sumario || '', this.state.pages || 22, activeFont);
            return AcademicEngine.isSectionTextSubstantial(this.state.editorContent[sec] || '', b.targetChars);
        });
    }

    public isPaidAutonomousWorkCompleted(): boolean {
        if (this.demoMode) return false;
        return Boolean(this.state.paidFullWorkCompleted);
    }

    public canExportOrPrintPaidWork(): boolean {
        if (this.demoMode) return true;
        return this.isPaidAutonomousWorkCompleted() && Boolean(this.state.paidWorkFinalizedSaved);
    }

    private finalizePaidWorkForPrint() {
        if (this.demoMode) {
            this.save();
            return;
        }
        if (!this.isPaidAutonomousWorkCompleted()) {
            this.showDemoBlockedModal('Aguarde os agentes escritores concluírem 100% do trabalho na Fase 3 antes de salvar para impressão.');
            return;
        }
        this.state.paidWorkFinalizedSaved = true;
        this.save();
        this.syncEditorUI();
        this.syncLateralChatLockState();
        EditheJourneyUI.renderEditorTechnicalChat(this);
        const fb = document.getElementById('ed-ai-feedback') as HTMLElement | null;
        if (fb) {
            fb.innerText = 'Trabalho completo salvo! Impressão e exportação PDF/DOCX liberadas.';
            fb.style.display = 'block';
        }
    }

    private renderEditorWorkflowBanner() {
        const bannerEl = document.getElementById('ed-workflow-banner') as HTMLElement | null;
        if (!bannerEl) return;

        if (this.demoMode) {
            bannerEl.style.display = 'block';
            bannerEl.innerHTML = `
                <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; padding:10px 14px; border-radius:10px; background:#fffbeb; border:1px solid #fcd34d; color:#78350f; font-size:0.78rem; line-height:1.45;">
                    <div style="flex:1; min-width:240px;">
                        <strong style="color:#92400e;"><i class="fas fa-flask"></i> MODO TESTE GRATUITO (0 API) · EDIÇÃO, SALVAMENTO E PDF/DOCX LIBERADOS</strong>
                        <div>Você pode alterar textos, salvar localmente e imprimir/exportar em PDF e DOCX à vontade (o Sumário permanece fixo e a IA real desativada). <strong>Aviso:</strong> este texto é apenas demonstrativo e <u>não possui completude acadêmica, profundidade nem citações reais</u>.</div>
                    </div>
                    <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                        <button type="button" id="btn-demo-save-now" class="ws-btn-ui btn-success" style="height:34px; padding:0 12px; font-size:0.73rem;">
                            <i class="fas fa-floppy-disk"></i> Salvar Teste (Local)
                        </button>
                        <button type="button" id="btn-demo-restore-default" class="ws-btn-ui" style="height:34px; padding:0 10px; font-size:0.72rem; background:#ffffff; color:#78350f; border:1px solid #f59e0b;">
                            <i class="fas fa-rotate-left"></i> Restaurar Modelo
                        </button>
                    </div>
                </div>
            `;
            const btnSave = document.getElementById('btn-demo-save-now');
            if (btnSave) {
                btnSave.onclick = () => {
                    this.save();
                    btnSave.innerHTML = '<i class="fas fa-check"></i> Salvo Localmente';
                    setTimeout(() => {
                        const fresh = document.getElementById('btn-demo-save-now');
                        if (fresh) fresh.innerHTML = '<i class="fas fa-floppy-disk"></i> Salvar Teste (Local)';
                    }, 1800);
                };
            }
            const btnResetDemo = document.getElementById('btn-demo-restore-default');
            if (btnResetDemo) {
                btnResetDemo.onclick = () => {
                    StorageService.clearDemoTest();
                    this.enterDemoExampleMode('step2');
                };
            }
            return;
        }

        if (!this.isPaidAutonomousWorkCompleted()) {
            bannerEl.style.display = 'block';
            bannerEl.innerHTML = `
                <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; padding:10px 14px; border-radius:10px; background:#eff6ff; border:1px solid #93c5fd; color:#1e3a8a; font-size:0.78rem; line-height:1.45;">
                    <div style="flex:1; min-width:240px;">
                        <strong><i class="fas fa-lock"></i> FASE 3 · REDAÇÃO AUTÔNOMA DA IA EM ANDAMENTO / AGUARDANDO CONCLUSÃO</strong>
                        <div>Para garantir coerência integral, edição manual, Edithe e impressão ficam bloqueadas até os agentes escritores concluírem 100% do trabalho completo (o Sumário nunca é alterado).</div>
                    </div>
                    <button type="button" id="btn-workflow-generate-all" class="ws-btn-ui" style="height:36px; padding:0 14px; font-size:0.74rem; background:#1d4ed8; color:#ffffff; white-space:nowrap;">
                        <i class="fas fa-layer-group"></i> Gerar Trabalho Completo (Agentes IA)
                    </button>
                </div>
            `;
            const btnGoAll = document.getElementById('btn-workflow-generate-all');
            if (btnGoAll) {
                btnGoAll.onclick = () => {
                    const existingAll = document.getElementById('btn-ai-generate-all') as HTMLButtonElement | null;
                    if (existingAll) {
                        existingAll.click();
                        return;
                    }
                    const orderedTextual = AcademicEngine.getOrderedTextualSections(this.state.sumario || '').all;
                    this.state.currentSection = orderedTextual[0] || 'Introdução';
                    this.renderEditorSidebar();
                    this.syncEditorUI();
                    setTimeout(() => {
                        const freshAll = document.getElementById('btn-ai-generate-all') as HTMLButtonElement | null;
                        freshAll?.click();
                    }, 30);
                };
            }
            return;
        }

        if (!this.state.paidWorkFinalizedSaved) {
            bannerEl.style.display = 'block';
            bannerEl.innerHTML = `
                <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; padding:10px 14px; border-radius:10px; background:#f0fdfa; border:1px solid #5eead4; color:#134e4a; font-size:0.78rem; line-height:1.45;">
                    <div style="flex:1; min-width:240px;">
                        <strong><i class="fas fa-pen-to-square"></i> TRABALHO COMPLETO ENTREGUE À EDITHE · REVISÃO LIBERADA</strong>
                        <div>Agora você pode fazer pequenos ajustes, inserir páginas extras (<em>Gerenciar Páginas</em>) ou consultar a Edithe (Sumário permanece fixo). <strong>Salve o trabalho completo para liberar a impressão/exportação PDF e DOCX.</strong></div>
                    </div>
                    <button type="button" id="btn-finalize-paid-work" class="ws-btn-ui btn-success" style="height:38px; padding:0 14px; font-size:0.75rem; white-space:nowrap;">
                        <i class="fas fa-floppy-disk"></i> Salvar Trabalho Completo (Liberar Impressão)
                    </button>
                </div>
            `;
            const btnFinalize = document.getElementById('btn-finalize-paid-work');
            if (btnFinalize) {
                btnFinalize.onclick = () => this.finalizePaidWorkForPrint();
            }
            return;
        }

        bannerEl.style.display = 'block';
        bannerEl.innerHTML = `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; padding:10px 14px; border-radius:10px; background:#ecfdf5; border:1px solid #86efac; color:#065f46; font-size:0.78rem; line-height:1.45;">
                <div style="flex:1; min-width:240px;">
                    <strong><i class="fas fa-circle-check"></i> TRABALHO COMPLETO SALVO · IMPRESSÃO PDF E DOCX LIBERADA</strong>
                    <div>O trabalho final foi salvo e as chamadas à Edithe IA foram encerradas para preservar o texto definitivo. Você já pode exportar em PDF ou DOCX acima.</div>
                </div>
            </div>
        `;
    }

    private async handleExportDocument(format: 'pdf' | 'docx', triggerBtn?: HTMLButtonElement | null) {
        if (!this.demoMode && !this.isPaidAutonomousWorkCompleted()) {
            this.showDemoBlockedModal(`No pacote pago, a exportação em ${format.toUpperCase()} só é liberada após os agentes escritores concluírem 100% do trabalho na Fase 3 e você salvar o trabalho completo.`);
            return;
        }
        if (!this.demoMode && !this.state.paidWorkFinalizedSaved) {
            this.showDemoBlockedModal(`Salve primeiro o trabalho completo no botão "Salvar Trabalho Completo (Liberar Impressão)" para liberar a exportação em ${format.toUpperCase()}.`);
            return;
        }
        const originalHtml = triggerBtn ? triggerBtn.innerHTML : '';
        if (triggerBtn) {
            triggerBtn.disabled = true;
            triggerBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> GERANDO ${format.toUpperCase()}...`;
        }
        try {
            if (format === 'docx') {
                await exportProjectToDocx(this.state);
            } else {
                await exportProjectToPdf(this.state);
            }
        } catch (err: any) {
            console.error(`Erro ao exportar ${format.toUpperCase()}:`, err);
            const fb = document.getElementById('ed-ai-feedback') as HTMLElement | null;
            if (fb) {
                fb.innerText = `Erro ao exportar ${format.toUpperCase()}: ${String(err?.message || err || 'falha inesperada')}`;
                fb.style.display = 'block';
            }
        } finally {
            if (triggerBtn) {
                triggerBtn.disabled = false;
                triggerBtn.innerHTML = originalHtml;
            }
        }
    }

    private setupResizers() {
        // Resizers com Alças Laranjas do Editor (Etapa 2: 20% Menu <-> Preview A4 80% e 3 Colunas)
        const setupEditorDrag = (resizer: HTMLElement | null, side: 'left' | 'right') => {
            if (!resizer) return;
            let dragging = false;
            resizer.addEventListener('pointerdown', (e: PointerEvent) => {
                dragging = true;
                resizer.classList.add('is-dragging');
                try { resizer.setPointerCapture(e.pointerId); } catch {}
                document.body.style.cursor = 'col-resize';
                e.preventDefault();
            });
            resizer.addEventListener('pointermove', (e: PointerEvent) => {
                if (!dragging) return;
                const gridEl = this.els.viewEditor as HTMLElement | null;
                const cw = (gridEl && typeof gridEl.getBoundingClientRect === 'function' ? gridEl.getBoundingClientRect().width : 0) || window.innerWidth || 1440;
                const isUngrouped = Boolean(this.edUngroupTabs);
                if (side === 'left') {
                    const rightW = (isUngrouped && !this.rightColCollapsed && this.els.edRightCol && typeof this.els.edRightCol.getBoundingClientRect === 'function')
                        ? this.els.edRightCol.getBoundingClientRect().width
                        : 0;
                    const minCenter = isUngrouped ? Math.min(300, Math.floor(cw * 0.24)) : Math.min(320, Math.floor(cw * 0.35));
                    const maxLeft = Math.max(200, Math.min(540, Math.floor(cw * 0.45), Math.floor(cw - rightW - 24 - minCenter)));
                    const w = Math.max(185, Math.min(maxLeft, e.clientX));
                    document.documentElement.style.setProperty('--ed-left-w', `${w}px`);
                } else {
                    const leftEl = this.els.edNavList as HTMLElement | null;
                    const leftW = (!this.leftColCollapsed && leftEl && typeof leftEl.getBoundingClientRect === 'function')
                        ? leftEl.getBoundingClientRect().width
                        : 0;
                    const minCenter = Math.min(300, Math.floor(cw * 0.24));
                    const maxRight = Math.max(280, Math.min(760, Math.floor(cw * 0.50), Math.floor(cw - leftW - 24 - minCenter)));
                    const w = Math.max(260, Math.min(maxRight, cw - e.clientX));
                    document.documentElement.style.setProperty('--ed-right-w', `${w}px`);
                }
                this.syncPreviewStageScale();
            });
            const finishDrag = (e: PointerEvent) => {
                if (!dragging) return;
                dragging = false;
                resizer.classList.remove('is-dragging');
                document.body.style.cursor = 'default';
                try { resizer.releasePointerCapture(e.pointerId); } catch {}
                this.syncPreviewStageScale();
            };
            resizer.addEventListener('pointerup', finishDrag);
            resizer.addEventListener('pointercancel', finishDrag);
        };
        setupEditorDrag(this.els.resizerLeft, 'left');
        setupEditorDrag(this.els.resizerRight, 'right');

        // Resizers com Alças Laranjas da Home (Coluna Esquerda <-> Centro <-> Edithe/Direita)
        const setupHomeDrag = (resizer: HTMLElement | null, side: 'left' | 'right') => {
            if (!resizer) return;
            let dragging = false;
            resizer.addEventListener('pointerdown', (e: PointerEvent) => {
                dragging = true;
                resizer.classList.add('is-dragging');
                try { resizer.setPointerCapture(e.pointerId); } catch {}
                document.body.style.cursor = 'col-resize';
                e.preventDefault();
            });
            resizer.addEventListener('pointermove', (e: PointerEvent) => {
                if (!dragging) return;
                const gridEl = this.els.viewHome as HTMLElement | null;
                const cw = (gridEl && typeof gridEl.getBoundingClientRect === 'function' ? gridEl.getBoundingClientRect().width : 0) || window.innerWidth || 1440;
                const minCenter = Math.min(340, Math.floor(cw * 0.28));
                if (side === 'left') {
                    this.homeLeftUserResized = true;
                    const rightW = (!this.rightColCollapsed && this.els.homeRightSidebar && typeof this.els.homeRightSidebar.getBoundingClientRect === 'function')
                        ? this.els.homeRightSidebar.getBoundingClientRect().width
                        : 0;
                    const maxLeft = Math.max(220, Math.min(520, Math.floor(cw * 0.40), Math.floor(cw - rightW - 24 - minCenter)));
                    const w = Math.max(210, Math.min(maxLeft, e.clientX));
                    document.documentElement.style.setProperty('--home-left-w', `${w}px`);
                } else {
                    const leftW = (!this.leftColCollapsed && this.els.homeLeftSidebar && typeof this.els.homeLeftSidebar.getBoundingClientRect === 'function')
                        ? this.els.homeLeftSidebar.getBoundingClientRect().width
                        : 0;
                    const maxRight = Math.max(220, Math.min(560, Math.floor(cw * 0.42), Math.floor(cw - leftW - 24 - minCenter)));
                    const w = Math.max(210, Math.min(maxRight, cw - e.clientX));
                    document.documentElement.style.setProperty('--home-right-w', `${w}px`);
                }
                this.syncHomeA4Scale();
            });
            const finishDrag = (e: PointerEvent) => {
                if (!dragging) return;
                dragging = false;
                resizer.classList.remove('is-dragging');
                document.body.style.cursor = 'default';
                try { resizer.releasePointerCapture(e.pointerId); } catch {}
                this.syncHomeA4Scale();
            };
            resizer.addEventListener('pointerup', finishDrag);
            resizer.addEventListener('pointercancel', finishDrag);
        };

        setupHomeDrag(this.els.homeResizerLeft, 'left');
        setupHomeDrag(this.els.homeResizerRight, 'right');
    }

    private setupResponsiveScaleObservers() {
        const resyncScales = () => {
            if (this.state.view === 'home') {
                this.syncHomeA4Scale();
            } else if (this.state.view === 'step2') {
                this.syncPreviewStageScale();
            }
        };
        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            window.addEventListener('resize', resyncScales);
        }
        if (typeof ResizeObserver !== 'undefined') {
            this.layoutResizeObserver = new ResizeObserver(() => resyncScales());
            if (this.els.preview) this.layoutResizeObserver.observe(this.els.preview);
            if (this.els.edPreviewBox) this.layoutResizeObserver.observe(this.els.edPreviewBox);
        }
    }

    private syncHomeA4Scale() {
        const viewport = this.els.preview as HTMLElement | null;
        if (!viewport || typeof document === 'undefined') return;
        const stageEl = document.getElementById('home-a4-stage');
        const scaleEl = document.getElementById('home-a4-scale');
        const a4El = scaleEl?.querySelector('.ws-a4') as HTMLElement | null;
        if (!stageEl || !scaleEl || !a4El) return;

        const naturalW = a4El.offsetWidth || 0;
        const naturalH = a4El.offsetHeight || 0;
        const vpW = viewport.clientWidth || 0;
        if (naturalW <= 0 || vpW <= 60) return;

        let padH = 36;
        if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
            const cs = window.getComputedStyle(viewport);
            const pl = parseFloat(cs.paddingLeft || '18') || 0;
            const pr = parseFloat(cs.paddingRight || '18') || 0;
            padH = pl + pr;
        }
        const availW = Math.max(200, vpW - padH);
        const scale = Math.max(0.3, Math.min(1, availW / naturalW));

        scaleEl.style.transformOrigin = 'top left';
        scaleEl.style.transform = scale < 0.999 ? `scale(${scale.toFixed(4)})` : 'none';
        stageEl.style.width = `${Math.floor(naturalW * scale)}px`;
        if (naturalH > 0) {
            stageEl.style.height = `${Math.ceil(naturalH * scale)}px`;
        }
    }

    private setupWorkspaceControls() {
        // Botão Verde Suspenso e Arrastável (☰) + Menu Flutuante
        const fabRoot = this.els.fabRoot as HTMLElement | null;
        const fabBtn = this.els.fabBtn as HTMLElement | null;
        const fabMenu = this.els.fabMenu as HTMLElement | null;

        if (fabRoot && fabBtn && fabMenu) {
            let isDown = false;
            let hasDragged = false;
            let startX = 0;
            let startY = 0;
            let origLeft = 0;
            let origTop = 0;

            const updateMenuDirection = () => {
                const rect = fabRoot.getBoundingClientRect();
                const spaceAbove = rect.top;
                const spaceBelow = window.innerHeight - rect.bottom;
                fabMenu.classList.toggle('open-down', spaceAbove < 545 && spaceBelow > spaceAbove);
                fabMenu.classList.toggle('open-right', rect.left < 330);
            };

            fabBtn.addEventListener('pointerdown', (e: PointerEvent) => {
                isDown = true;
                hasDragged = false;
                startX = e.clientX;
                startY = e.clientY;
                const rect = fabRoot.getBoundingClientRect();
                origLeft = rect.left;
                origTop = rect.top;
                document.body?.classList?.add('is-fab-dragging');
                fabBtn.setPointerCapture(e.pointerId);
            });

            fabBtn.addEventListener('pointermove', (e: PointerEvent) => {
                if (!isDown) return;
                const dx = e.clientX - startX;
                const dy = e.clientY - startY;
                if (Math.hypot(dx, dy) > 6) {
                    hasDragged = true;
                    const maxX = Math.max(12, window.innerWidth - 64);
                    const maxY = Math.max(12, window.innerHeight - 64);
                    const nextLeft = Math.max(12, Math.min(maxX, origLeft + dx));
                    const nextTop = Math.max(12, Math.min(maxY, origTop + dy));
                    fabRoot.style.left = `${nextLeft}px`;
                    fabRoot.style.top = `${nextTop}px`;
                    fabRoot.style.right = 'auto';
                    fabRoot.style.bottom = 'auto';
                    if (this.fabMenuOpen) updateMenuDirection();
                }
            });

            const endPointer = (e: PointerEvent) => {
                if (!isDown) return;
                isDown = false;
                document.body?.classList?.remove('is-fab-dragging');
                try { fabBtn.releasePointerCapture(e.pointerId); } catch {}
                if (!hasDragged) {
                    this.fabMenuOpen = !this.fabMenuOpen;
                    updateMenuDirection();
                    this.resetFabInactivityTimers();
                    this.syncWorkspaceChrome();
                }
            };

            fabBtn.addEventListener('pointerup', endPointer);
            fabBtn.addEventListener('pointercancel', endPointer);

            document.addEventListener('pointerdown', (e: PointerEvent) => {
                if (!this.fabMenuOpen) return;
                if (!fabRoot.contains(e.target as Node)) {
                    this.fabMenuOpen = false;
                    this.resetFabInactivityTimers();
                    this.syncWorkspaceChrome();
                }
            });

            window.addEventListener('keydown', (e: KeyboardEvent) => {
                if (e.key === 'F11') {
                    const activeEl = document.activeElement as HTMLElement | null;
                    const onWorkspace = this.state.view === 'home' || this.state.view === 'step2';
                    const onToolIframe = this.state.view === 'dashboard' && (this.portalTab === 'word_abnt' || this.portalTab === 'planilha_pro' || this.portalTab === 'slides_abnt' || this.portalTab === 'latex_abnt');
                    if (onWorkspace || onToolIframe || activeEl) {
                        e.preventDefault();
                        this.triggerActiveToolFocus();
                    }
                    return;
                }
                if (e.key === 'Escape') {
                    if (this.alfaFocusMode) this.setAlfaFocus(false);
                    if (this.wordFocusMode) {
                        const f = document.getElementById('word-abnt-iframe') as HTMLIFrameElement | null;
                        try { f?.contentWindow?.postMessage({ source: 'editor-alfa', type: 'WORD_FAB_ACTION', action: 'focus' }, window.location.origin); } catch {}
                        this.wordFocusMode = false;
                    }
                    if (this.planilhaFocusMode) {
                        const f = document.getElementById('planilha-pro-iframe') as HTMLIFrameElement | null;
                        try { f?.contentWindow?.postMessage({ source: 'editor-alfa', type: 'PLANILHA_ACTION', action: 'focus' }, window.location.origin); } catch {}
                        this.planilhaFocusMode = false;
                    }
                    if (this.slidesFocusMode) {
                        const f = document.getElementById('slides-abnt-iframe') as HTMLIFrameElement | null;
                        try { f?.contentWindow?.postMessage({ source: 'editor-alfa', type: 'SLIDES_ACTION', action: 'focus' }, window.location.origin); } catch {}
                        this.slidesFocusMode = false;
                    }
                    if (this.latexFocusMode) {
                        const f = document.getElementById('latex-abnt-iframe') as HTMLIFrameElement | null;
                        try { f?.contentWindow?.postMessage({ source: 'editor-alfa', type: 'LATEX_ACTION', action: 'focus' }, window.location.origin); } catch {}
                        this.latexFocusMode = false;
                    }
                    if (this.wordFullscreen) this.setWordFullscreen(false);
                    if (this.planilhaFullscreen) this.setPlanilhaFullscreen(false);
                    if (this.slidesFullscreen) this.setSlidesFullscreen(false);
                    if (this.latexFullscreen) this.setLatexFullscreen(false);
                    this.syncWorkspaceChrome();
                }
            });

            window.addEventListener('resize', () => {
                if (fabRoot.style.left && fabRoot.style.left !== 'auto') {
                    const rect = fabRoot.getBoundingClientRect();
                    const clampedLeft = Math.max(12, Math.min(window.innerWidth - 64, rect.left));
                    const clampedTop = Math.max(12, Math.min(window.innerHeight - 64, rect.top));
                    fabRoot.style.left = `${clampedLeft}px`;
                    fabRoot.style.top = `${clampedTop}px`;
                }
            });

            const menuActivityEvents = ['pointerenter', 'pointermove', 'pointerdown', 'touchstart', 'click'];
            menuActivityEvents.forEach(evt => {
                fabMenu.addEventListener(evt, () => {
                    this.resetFabInactivityTimers();
                }, { passive: true });
                fabBtn.addEventListener(evt, () => {
                    this.resetFabInactivityTimers();
                }, { passive: true });
            });
            this.resetFabInactivityTimers();
        }

        document.querySelectorAll<HTMLButtonElement>('[data-hub-tab]').forEach((tabBtn) => {
            tabBtn.onclick = () => {
                const target = tabBtn.getAttribute('data-hub-tab') as 'alfa' | 'word' | 'planilha' | 'slides' | 'latex' | null;
                if (!target) return;
                this.setHubTab(target);
                this.resetFabInactivityTimers();
            };
        });

        const fabSwitchAlfa = document.getElementById('fab-switch-alfa');
        if (fabSwitchAlfa) {
            fabSwitchAlfa.onclick = () => {
                this.setWordFullscreen(false);
                this.setPlanilhaFullscreen(false);
                this.setSlidesFullscreen(false);
                this.setLatexFullscreen(false);
                this.fabMenuOpen = false;
                const auth = AuthClient.getPortalAuthSummary();
                if (auth.loggedIn && auth.paid) {
                    this.enterSubscriberWorkspace(this.state.sumario ? 'step2' : 'home');
                } else if (this.demoMode) {
                    this.switchView(this.state.sumario ? 'step2' : 'home');
                } else {
                    this.portalTab = 'editor';
                    this.switchView('dashboard');
                }
                this.resetFabInactivityTimers();
            };
        }

        const fabWordOpen = document.getElementById('fab-word-open');
        if (fabWordOpen) {
            fabWordOpen.onclick = () => {
                this.setPlanilhaFullscreen(false);
                this.setSlidesFullscreen(false);
                this.setLatexFullscreen(false);
                this.portalTab = 'word_abnt';
                this.setHubTab('word');
                this.fabMenuOpen = false;
                this.switchView('dashboard');
                this.resetFabInactivityTimers();
            };
        }

        const fabWordFs = document.getElementById('fab-word-fullscreen');
        if (fabWordFs) {
            fabWordFs.onclick = () => {
                const onWordView = this.state.view === 'dashboard' && this.portalTab === 'word_abnt';
                if (!onWordView) {
                    this.portalTab = 'word_abnt';
                    this.switchView('dashboard');
                    this.setWordFullscreen(true);
                } else {
                    this.setWordFullscreen(!this.wordFullscreen);
                }
                this.setHubTab('word');
                this.fabMenuOpen = false;
                this.resetFabInactivityTimers();
                this.syncWorkspaceChrome();
            };
        }

        const fabWordPush = document.getElementById('fab-word-push');
        if (fabWordPush) {
            fabWordPush.onclick = () => {
                const onWordView = this.state.view === 'dashboard' && this.portalTab === 'word_abnt';
                if (!onWordView) {
                    this.portalTab = 'word_abnt';
                    this.switchView('dashboard');
                    setTimeout(() => {
                        LetraAlfaPortalUI.pushCurrentWorkToWord(this);
                    }, 160);
                } else {
                    LetraAlfaPortalUI.pushCurrentWorkToWord(this);
                }
                this.resetFabInactivityTimers();
            };
        }

        const fabWordPull = document.getElementById('fab-word-pull');
        if (fabWordPull) {
            fabWordPull.onclick = () => {
                LetraAlfaPortalUI.requestAndPullWordChanges(this);
                this.resetFabInactivityTimers();
            };
        }

        const sendWordFpAction = (action: string) => {
            const closeMenuActions = new Set(['focus', 'reset', 'pdf', 'doc', 'restart']);
            if (action === 'reset') {
                this.setWordFullscreen(false);
            }
            if (closeMenuActions.has(action)) {
                this.fabMenuOpen = false;
                this.syncWorkspaceChrome();
            }
            const dispatchToFrame = (frame: HTMLIFrameElement | null) => {
                if (!frame?.contentWindow) return false;
                try {
                    frame.contentWindow.postMessage(
                        { source: 'editor-alfa', type: 'WORD_FAB_ACTION', action },
                        window.location.origin
                    );
                    return true;
                } catch {
                    return false;
                }
            };
            const existingFrame = document.getElementById('word-abnt-iframe') as HTMLIFrameElement | null;
            if (existingFrame && dispatchToFrame(existingFrame)) {
                return;
            }
            this.portalTab = 'word_abnt';
            this.setHubTab('word');
            this.switchView('dashboard');
            setTimeout(() => {
                const mountedFrame = document.getElementById('word-abnt-iframe') as HTMLIFrameElement | null;
                if (!mountedFrame) return;
                mountedFrame.addEventListener('load', () => {
                    dispatchToFrame(mountedFrame);
                }, { once: true });
                setTimeout(() => dispatchToFrame(mountedFrame), 250);
            }, 120);
        };

        document.querySelectorAll<HTMLButtonElement>('[data-word-fp]').forEach((btn) => {
            btn.onclick = () => {
                const action = btn.getAttribute('data-word-fp');
                if (!action) return;
                sendWordFpAction(action);
                this.resetFabInactivityTimers();
            };
        });

        const fabPlanilhaOpen = document.getElementById('fab-planilha-open');
        if (fabPlanilhaOpen) {
            fabPlanilhaOpen.onclick = () => {
                this.setWordFullscreen(false);
                this.setSlidesFullscreen(false);
                this.setLatexFullscreen(false);
                this.portalTab = 'planilha_pro';
                this.setHubTab('planilha');
                this.fabMenuOpen = false;
                this.switchView('dashboard');
                this.resetFabInactivityTimers();
            };
        }

        const fabPlanilhaFs = document.getElementById('fab-planilha-fullscreen');
        if (fabPlanilhaFs) {
            fabPlanilhaFs.onclick = () => {
                this.setWordFullscreen(false);
                this.setSlidesFullscreen(false);
                this.setLatexFullscreen(false);
                const onPlanView = this.state.view === 'dashboard' && this.portalTab === 'planilha_pro';
                if (!onPlanView) {
                    this.portalTab = 'planilha_pro';
                    this.switchView('dashboard');
                    this.setPlanilhaFullscreen(true);
                } else {
                    this.setPlanilhaFullscreen(!this.planilhaFullscreen);
                }
                this.setHubTab('planilha');
                this.fabMenuOpen = false;
                this.resetFabInactivityTimers();
                this.syncWorkspaceChrome();
            };
        }

        const dispatchPlanilhaMessage = (msg: Record<string, any>) => {
            const existingFrame = document.getElementById('planilha-pro-iframe') as HTMLIFrameElement | null;
            if (existingFrame?.contentWindow) {
                try {
                    existingFrame.contentWindow.postMessage({ source: 'editor-alfa', ...msg }, window.location.origin);
                    return;
                } catch {}
            }
            this.setWordFullscreen(false);
            this.setSlidesFullscreen(false);
            this.setLatexFullscreen(false);
            this.portalTab = 'planilha_pro';
            this.setHubTab('planilha');
            this.switchView('dashboard');
            setTimeout(() => {
                const mountedFrame = document.getElementById('planilha-pro-iframe') as HTMLIFrameElement | null;
                if (!mountedFrame) return;
                const fire = () => {
                    try {
                        mountedFrame.contentWindow?.postMessage({ source: 'editor-alfa', ...msg }, window.location.origin);
                    } catch {}
                };
                mountedFrame.addEventListener('load', fire, { once: true });
                setTimeout(fire, 260);
            }, 120);
        };

        document.querySelectorAll<HTMLButtonElement>('[data-planilha-tab]').forEach((btn) => {
            btn.onclick = () => {
                const targetTab = btn.getAttribute('data-planilha-tab');
                if (!targetTab) return;
                dispatchPlanilhaMessage({ type: 'PLANILHA_SWITCH_TAB', tab: targetTab });
                this.fabMenuOpen = false;
                this.syncWorkspaceChrome();
                this.resetFabInactivityTimers();
            };
        });

        document.querySelectorAll<HTMLButtonElement>('[data-planilha-action]').forEach((btn) => {
            btn.onclick = () => {
                const action = btn.getAttribute('data-planilha-action');
                if (!action) return;
                dispatchPlanilhaMessage({ type: 'PLANILHA_ACTION', action });
                if (action === 'focus' || action === 'exp-latex' || action === 'save-block' || action === 'sel-to-table' || action === 'sel-to-chart') {
                    this.fabMenuOpen = false;
                    this.syncWorkspaceChrome();
                }
                this.resetFabInactivityTimers();
            };
        });

        const fabSlidesOpen = document.getElementById('fab-slides-open');
        if (fabSlidesOpen) {
            fabSlidesOpen.onclick = () => {
                this.setWordFullscreen(false);
                this.setPlanilhaFullscreen(false);
                this.setLatexFullscreen(false);
                this.portalTab = 'slides_abnt';
                this.setHubTab('slides');
                this.fabMenuOpen = false;
                this.switchView('dashboard');
                this.resetFabInactivityTimers();
            };
        }

        const fabSlidesFs = document.getElementById('fab-slides-fullscreen');
        if (fabSlidesFs) {
            fabSlidesFs.onclick = () => {
                this.setWordFullscreen(false);
                this.setPlanilhaFullscreen(false);
                const onSlidesView = this.state.view === 'dashboard' && this.portalTab === 'slides_abnt';
                if (!onSlidesView) {
                    this.portalTab = 'slides_abnt';
                    this.switchView('dashboard');
                    this.setSlidesFullscreen(true);
                } else {
                    this.setSlidesFullscreen(!this.slidesFullscreen);
                }
                this.setHubTab('slides');
                this.fabMenuOpen = false;
                this.resetFabInactivityTimers();
                this.syncWorkspaceChrome();
            };
        }

        const fabSlidesPush = document.getElementById('fab-slides-push');
        if (fabSlidesPush) {
            fabSlidesPush.onclick = () => {
                this.setWordFullscreen(false);
                this.setPlanilhaFullscreen(false);
                const onSlidesView = this.state.view === 'dashboard' && this.portalTab === 'slides_abnt';
                if (!onSlidesView) {
                    this.portalTab = 'slides_abnt';
                    this.switchView('dashboard');
                    setTimeout(() => LetraAlfaPortalUI.pushCurrentWorkToSlides(this), 220);
                } else {
                    LetraAlfaPortalUI.pushCurrentWorkToSlides(this);
                }
                this.fabMenuOpen = false;
                this.syncWorkspaceChrome();
                this.resetFabInactivityTimers();
            };
        }

        const dispatchSlidesAction = (action: string) => {
            const existingFrame = document.getElementById('slides-abnt-iframe') as HTMLIFrameElement | null;
            if (existingFrame?.contentWindow) {
                try {
                    existingFrame.contentWindow.postMessage({ source: 'editor-alfa', type: 'SLIDES_ACTION', action }, window.location.origin);
                    return;
                } catch {}
            }
            this.setWordFullscreen(false);
            this.setPlanilhaFullscreen(false);
            this.portalTab = 'slides_abnt';
            this.setHubTab('slides');
            this.switchView('dashboard');
            setTimeout(() => {
                const mountedFrame = document.getElementById('slides-abnt-iframe') as HTMLIFrameElement | null;
                if (!mountedFrame) return;
                const fire = () => {
                    try {
                        mountedFrame.contentWindow?.postMessage({ source: 'editor-alfa', type: 'SLIDES_ACTION', action }, window.location.origin);
                    } catch {}
                };
                mountedFrame.addEventListener('load', fire, { once: true });
                setTimeout(fire, 260);
            }, 120);
        };

        document.querySelectorAll<HTMLButtonElement>('[data-slides-action]').forEach((btn) => {
            btn.onclick = () => {
                const action = btn.getAttribute('data-slides-action');
                if (!action) return;
                dispatchSlidesAction(action);
                if (action === 'focus' || action === 'present' || action === 'pull-planilha') {
                    this.fabMenuOpen = false;
                    this.syncWorkspaceChrome();
                }
                this.resetFabInactivityTimers();
            };
        });

        const fabLatexOpen = document.getElementById('fab-latex-open');
        if (fabLatexOpen) {
            fabLatexOpen.onclick = () => {
                this.setWordFullscreen(false);
                this.setPlanilhaFullscreen(false);
                this.setSlidesFullscreen(false);
                this.portalTab = 'latex_abnt';
                this.setHubTab('latex');
                this.fabMenuOpen = false;
                this.switchView('dashboard');
                this.resetFabInactivityTimers();
            };
        }

        const fabLatexFs = document.getElementById('fab-latex-fullscreen');
        if (fabLatexFs) {
            fabLatexFs.onclick = () => {
                this.setWordFullscreen(false);
                this.setPlanilhaFullscreen(false);
                this.setSlidesFullscreen(false);
                const onLatexView = this.state.view === 'dashboard' && this.portalTab === 'latex_abnt';
                if (!onLatexView) {
                    this.portalTab = 'latex_abnt';
                    this.switchView('dashboard');
                    this.setLatexFullscreen(true);
                } else {
                    this.setLatexFullscreen(!this.latexFullscreen);
                }
                this.setHubTab('latex');
                this.fabMenuOpen = false;
                this.resetFabInactivityTimers();
                this.syncWorkspaceChrome();
            };
        }

        const fabLatexPush = document.getElementById('fab-latex-push');
        if (fabLatexPush) {
            fabLatexPush.onclick = () => {
                this.setWordFullscreen(false);
                this.setPlanilhaFullscreen(false);
                this.setSlidesFullscreen(false);
                const onLatexView = this.state.view === 'dashboard' && this.portalTab === 'latex_abnt';
                if (!onLatexView) {
                    this.portalTab = 'latex_abnt';
                    this.switchView('dashboard');
                    setTimeout(() => LetraAlfaPortalUI.pushCurrentWorkToLatex(this), 220);
                } else {
                    LetraAlfaPortalUI.pushCurrentWorkToLatex(this);
                }
                this.fabMenuOpen = false;
                this.syncWorkspaceChrome();
                this.resetFabInactivityTimers();
            };
        }

        const dispatchLatexMessage = (msg: Record<string, any>) => {
            const existingFrame = document.getElementById('latex-abnt-iframe') as HTMLIFrameElement | null;
            if (existingFrame?.contentWindow) {
                try {
                    existingFrame.contentWindow.postMessage({ source: 'editor-alfa', ...msg }, window.location.origin);
                    return;
                } catch {}
            }
            this.setWordFullscreen(false);
            this.setPlanilhaFullscreen(false);
            this.setSlidesFullscreen(false);
            this.portalTab = 'latex_abnt';
            this.setHubTab('latex');
            this.switchView('dashboard');
            setTimeout(() => {
                const mountedFrame = document.getElementById('latex-abnt-iframe') as HTMLIFrameElement | null;
                if (!mountedFrame) return;
                const fire = () => {
                    try {
                        mountedFrame.contentWindow?.postMessage({ source: 'editor-alfa', ...msg }, window.location.origin);
                    } catch {}
                };
                mountedFrame.addEventListener('load', fire, { once: true });
                setTimeout(fire, 260);
            }, 120);
        };

        document.querySelectorAll<HTMLButtonElement>('[data-latex-tab]').forEach((btn) => {
            btn.onclick = () => {
                const tab = btn.getAttribute('data-latex-tab');
                if (!tab) return;
                dispatchLatexMessage({ type: 'LATEX_SWITCH_TAB', tab });
                this.fabMenuOpen = false;
                this.syncWorkspaceChrome();
                this.resetFabInactivityTimers();
            };
        });

        document.querySelectorAll<HTMLButtonElement>('[data-latex-action]').forEach((btn) => {
            btn.onclick = () => {
                const action = btn.getAttribute('data-latex-action');
                if (!action) return;
                dispatchLatexMessage({ type: 'LATEX_ACTION', action });
                if (action === 'focus' || action === 'pull-table' || action === 'send-word' || action === 'send-slides' || action === 'send-alfa') {
                    this.fabMenuOpen = false;
                    this.syncWorkspaceChrome();
                }
                this.resetFabInactivityTimers();
            };
        });

        if (!this.wordHubBridgeBound && typeof window !== 'undefined') {
            this.wordHubBridgeBound = true;
            window.addEventListener('message', (ev: MessageEvent) => {
                if (ev.origin !== window.location.origin) return;
                const d = ev.data;
                if (!d) return;
                if (d.source === 'word-abnt') {
                    if (d.type === 'WORD_FAB_STATE' && d.states) {
                        const st = d.states as Record<string, boolean>;
                        const updateBadge = (id: string, active: boolean, onTxt: string, offTxt: string) => {
                            const el = document.getElementById(id);
                            if (!el) return;
                            el.textContent = active ? onTxt : offTxt;
                            el.classList.toggle('off', !active);
                        };
                        updateBadge('fab-word-rib', st.ribbon !== false, 'VISÍVEL', 'OCULTA');
                        updateBadge('fab-word-left', st.left !== false, 'ABERTA', 'FECHADA');
                        updateBadge('fab-word-right', st.right !== false, 'ABERTA', 'FECHADA');
                        updateBadge('fab-word-ruler', st.ruler !== false, 'ABERTA', 'FECHADA');
                        updateBadge('fab-word-mancha', st.mancha !== false, 'ATIVO', 'INATIVO');
                        const wordFocused = Boolean(st.focus);
                        if (wordFocused !== this.wordFocusMode) {
                            this.wordFocusMode = wordFocused;
                            if (this.state.view === 'dashboard' && this.portalTab === 'word_abnt') {
                                this.setWordFullscreen(wordFocused);
                                if (wordFocused) this.openHubOnFocusEntered('word');
                                else this.fabMenuOpen = false;
                            }
                            this.syncWorkspaceChrome();
                        }
                    } else if (d.type === 'WORD_OPEN_HUB') {
                        this.setHubTab('word');
                        this.fabMenuOpen = true;
                        this.resetFabInactivityTimers();
                        this.syncWorkspaceChrome();
                    }
                } else if (d.source === 'planilha-pro' && d.type === 'PLANILHA_STATE') {
                    (['planilha', 'tabelas', 'graficos'] as const).forEach((t) => {
                        const b = document.getElementById(`fab-pl-tab-${t}`);
                        if (!b) return;
                        const active = d.tab === t;
                        b.textContent = active ? 'ATIVA' : '—';
                        b.classList.toggle('off', !active);
                    });
                    const plFocused = Boolean(d.focus);
                    if (plFocused !== this.planilhaFocusMode) {
                        this.planilhaFocusMode = plFocused;
                        if (this.state.view === 'dashboard' && this.portalTab === 'planilha_pro') {
                            this.setPlanilhaFullscreen(plFocused);
                            if (plFocused) this.openHubOnFocusEntered('planilha');
                            else this.fabMenuOpen = false;
                        }
                        this.syncWorkspaceChrome();
                    }
                } else if (d.source === 'slides-abnt' && d.type === 'SLIDES_STATE') {
                    const stdEl = document.getElementById('fab-sl-mode-std');
                    const intEl = document.getElementById('fab-sl-mode-int');
                    const stEl = document.getElementById('fab-state-slides');
                    const isInt = d.mode === 'integrated';
                    if (stdEl) {
                        stdEl.textContent = isInt ? '—' : 'ATIVO';
                        stdEl.classList.toggle('off', isInt);
                    }
                    if (intEl) {
                        intEl.textContent = isInt ? 'ATIVO' : '—';
                        intEl.classList.toggle('off', !isInt);
                    }
                    if (stEl && d.count) stEl.textContent = `${d.count} SL.`;
                    const slFocused = Boolean(d.focus);
                    if (slFocused !== this.slidesFocusMode) {
                        this.slidesFocusMode = slFocused;
                        if (this.state.view === 'dashboard' && this.portalTab === 'slides_abnt') {
                            this.setSlidesFullscreen(slFocused);
                            if (slFocused) this.openHubOnFocusEntered('slides');
                            else this.fabMenuOpen = false;
                        }
                        this.syncWorkspaceChrome();
                    }
                } else if (d.source === 'latex-abnt' && d.type === 'LATEX_STATE') {
                    const stdEl = document.getElementById('fab-lx-mode-std');
                    const intEl = document.getElementById('fab-lx-mode-int');
                    const eqEl = document.getElementById('fab-lx-tab-eq');
                    const docEl = document.getElementById('fab-lx-tab-doc');
                    const isInt = d.mode === 'integrated';
                    if (stdEl) { stdEl.textContent = isInt ? '—' : 'ATIVO'; stdEl.classList.toggle('off', isInt); }
                    if (intEl) { intEl.textContent = isInt ? 'ATIVO' : '—'; intEl.classList.toggle('off', !isInt); }
                    if (eqEl) { const on = d.tab !== 'doc'; eqEl.textContent = on ? 'ATIVA' : '—'; eqEl.classList.toggle('off', !on); }
                    if (docEl) { const on = d.tab === 'doc'; docEl.textContent = on ? 'ATIVA' : '—'; docEl.classList.toggle('off', !on); }
                    const lxFocused = Boolean(d.focus);
                    if (lxFocused !== this.latexFocusMode) {
                        this.latexFocusMode = lxFocused;
                        if (this.state.view === 'dashboard' && this.portalTab === 'latex_abnt') {
                            this.setLatexFullscreen(lxFocused);
                            if (lxFocused) this.openHubOnFocusEntered('latex');
                            else this.fabMenuOpen = false;
                        }
                        this.syncWorkspaceChrome();
                    }
                }
            });
        }

        const btnAlfaFocus = document.getElementById('btn-alfa-focus');
        if (btnAlfaFocus) {
            btnAlfaFocus.onclick = () => {
                btnAlfaFocus.blur();
                this.triggerActiveToolFocus();
                this.resetFabInactivityTimers();
            };
        }
        const fabFocusPill = document.getElementById('alfa-fab-focus-pill');
        if (fabFocusPill) {
            fabFocusPill.onclick = () => {
                fabFocusPill.blur();
                this.triggerActiveToolFocus();
                this.fabMenuOpen = false;
                this.syncWorkspaceChrome();
                this.resetFabInactivityTimers();
            };
        }
        const btnAlfaFocusExit = document.getElementById('alfa-focus-exit');
        if (btnAlfaFocusExit) {
            btnAlfaFocusExit.onclick = () => {
                this.setAlfaFocus(false);
                this.resetFabInactivityTimers();
            };
        }
        const fabAlfaFocus = document.getElementById('fab-alfa-focus');
        if (fabAlfaFocus) {
            fabAlfaFocus.onclick = () => {
                const onAlfa = this.state.view === 'home' || this.state.view === 'step2';
                if (!onAlfa) {
                    const auth = AuthClient.getPortalAuthSummary();
                    if (auth.loggedIn && auth.paid) {
                        this.enterSubscriberWorkspace(this.state.sumario ? 'step2' : 'home');
                    } else if (this.demoMode) {
                        this.switchView(this.state.sumario ? 'step2' : 'home');
                    } else {
                        this.switchView(this.state.sumario ? 'step2' : 'home');
                    }
                    this.setAlfaFocus(true);
                } else {
                    this.setAlfaFocus(!this.alfaFocusMode);
                }
                if (!this.alfaFocusMode) {
                    this.fabMenuOpen = false;
                }
                this.syncWorkspaceChrome();
                this.resetFabInactivityTimers();
            };
        }
        const fabAlfaFocusView = document.getElementById('fab-alfa-focus-view');
        if (fabAlfaFocusView) {
            fabAlfaFocusView.onclick = () => {
                const nextView = this.alfaFocusView === 'preview' ? 'write' : 'preview';
                this.setAlfaFocusView(nextView);
                if (this.state.view !== 'home' && this.state.view !== 'step2') {
                    this.switchView(this.state.sumario ? 'step2' : 'home');
                }
                if (!this.alfaFocusMode) {
                    this.setAlfaFocus(true);
                }
                this.resetFabInactivityTimers();
            };
        }

        if (this.els.fabToggleHeader) {
            this.els.fabToggleHeader.onclick = () => {
                this.headerHidden = !this.headerHidden;
                this.headerManualOverride = this.headerHidden;
                this.resetFabInactivityTimers();
                this.syncWorkspaceChrome();
            };
        }
        if (this.els.fabToggleLeft) {
            this.els.fabToggleLeft.onclick = () => {
                this.leftColCollapsed = !this.leftColCollapsed;
                this.resetFabInactivityTimers();
                this.syncWorkspaceChrome();
            };
        }
        if (this.els.fabToggleRight) {
            this.els.fabToggleRight.onclick = () => {
                this.rightColCollapsed = !this.rightColCollapsed;
                this.resetFabInactivityTimers();
                this.syncWorkspaceChrome();
            };
        }
        if (this.els.fabNormalScreen) {
            this.els.fabNormalScreen.onclick = () => {
                this.fabMenuOpen = false;
                this.setWordFullscreen(false);
                this.restoreNormalWorkspace();
            };
        }
        if (this.els.fabGoEditor) {
            this.els.fabGoEditor.onclick = () => {
                this.fabMenuOpen = false;
                this.setWordFullscreen(false);
                this.switchView(this.state.view === 'step2' ? 'home' : 'step2');
                this.syncWorkspaceChrome();
            };
        }
        if (this.els.fabExportPdf) {
            this.els.fabExportPdf.onclick = () => {
                this.fabMenuOpen = false;
                this.syncWorkspaceChrome();
                void this.handleExportDocument('pdf');
            };
        }
        if (this.els.fabExportDocx) {
            this.els.fabExportDocx.onclick = () => {
                this.fabMenuOpen = false;
                this.syncWorkspaceChrome();
                void this.handleExportDocument('docx');
            };
        }
        if (this.els.fabResetApp) {
            this.els.fabResetApp.onclick = () => {
                this.fabMenuOpen = false;
                this.setWordFullscreen(false);
                if (this.demoMode) {
                    this.exitDemoExampleMode('dashboard');
                    return;
                }
                this.resetToCleanWelcome();
            };
        }
    }

    public setHubTab(_tab: 'alfa' | 'word' | 'planilha' | 'slides' | 'latex') {
        const tab = 'alfa' as const;
        this.hubActiveTab = tab;
        document.querySelectorAll<HTMLButtonElement>('[data-hub-tab]').forEach((btn) => {
            const active = btn.getAttribute('data-hub-tab') === tab;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        (['alfa', 'word', 'planilha', 'slides', 'latex'] as const).forEach((k) => {
            const panel = document.getElementById(`hub-panel-${k}`);
            if (panel) panel.classList.toggle('active', k === tab);
        });
    }

    public setWordFullscreen(active: boolean) {
        this.wordFullscreen = Boolean(active);
        document.body?.classList?.toggle('is-word-fullscreen', this.wordFullscreen);
        const label = document.getElementById('fab-word-fs-label');
        const stateEl = document.getElementById('fab-state-word-fs');
        if (label) label.textContent = this.wordFullscreen ? 'Restaurar Tela Normal' : 'Maximizar Tela Inteira';
        if (stateEl) {
            stateEl.textContent = this.wordFullscreen ? 'TELA CHEIA' : 'NORMAL';
            stateEl.classList.toggle('off', this.wordFullscreen);
        }
    }

    public setPlanilhaFullscreen(active: boolean) {
        this.planilhaFullscreen = Boolean(active);
        document.body?.classList?.toggle('is-planilha-fullscreen', this.planilhaFullscreen);
        const label = document.getElementById('fab-planilha-fs-label');
        const stateEl = document.getElementById('fab-state-planilha-fs');
        if (label) label.textContent = this.planilhaFullscreen ? 'Restaurar Tela Normal' : 'Maximizar Tela Inteira';
        if (stateEl) {
            stateEl.textContent = this.planilhaFullscreen ? 'TELA CHEIA' : 'NORMAL';
            stateEl.classList.toggle('off', this.planilhaFullscreen);
        }
    }

    public setSlidesFullscreen(active: boolean) {
        this.slidesFullscreen = Boolean(active);
        document.body?.classList?.toggle('is-slides-fullscreen', this.slidesFullscreen);
        const label = document.getElementById('fab-slides-fs-label');
        const stateEl = document.getElementById('fab-state-slides-fs');
        if (label) label.textContent = this.slidesFullscreen ? 'Restaurar Tela Normal' : 'Maximizar Tela Inteira';
        if (stateEl) {
            stateEl.textContent = this.slidesFullscreen ? 'TELA CHEIA' : 'NORMAL';
            stateEl.classList.toggle('off', this.slidesFullscreen);
        }
    }

    public setLatexFullscreen(active: boolean) {
        this.latexFullscreen = Boolean(active);
        document.body?.classList?.toggle('is-latex-fullscreen', this.latexFullscreen);
        const label = document.getElementById('fab-latex-fs-label');
        const stateEl = document.getElementById('fab-state-latex-fs');
        if (label) label.textContent = this.latexFullscreen ? 'Restaurar Tela Normal' : 'Maximizar Tela Inteira';
        if (stateEl) {
            stateEl.textContent = this.latexFullscreen ? 'TELA CHEIA' : 'NORMAL';
            stateEl.classList.toggle('off', this.latexFullscreen);
        }
    }

    private openHubOnFocusEntered(tab: 'alfa' | 'word' | 'planilha' | 'slides' | 'latex') {
        this.hubActiveTab = tab;
        this.fabMenuOpen = true;
        const fabRoot = document.getElementById('alfa-fab-root');
        const fabMenu = document.getElementById('alfa-fab-menu');
        if (fabRoot && fabMenu) {
            const rect = fabRoot.getBoundingClientRect();
            const spaceAbove = rect.top;
            const spaceBelow = window.innerHeight - rect.bottom;
            fabMenu.classList.toggle('open-down', spaceAbove < 545 && spaceBelow > spaceAbove);
            fabMenu.classList.toggle('open-right', rect.left < 330);
        }
        this.resetFabInactivityTimers();
    }

    public setAlfaFocus(active: boolean) {
        const wasActive = this.alfaFocusMode;
        this.alfaFocusMode = Boolean(active);
        document.body?.classList?.toggle('is-alfa-focus', this.alfaFocusMode);
        document.body?.classList?.toggle('is-alfa-focus-preview', this.alfaFocusMode && this.alfaFocusView === 'preview');
        if (!wasActive && this.alfaFocusMode && (this.state.view === 'home' || this.state.view === 'step2')) {
            this.openHubOnFocusEntered('alfa');
            this.syncWorkspaceChrome();
        } else if (wasActive && !this.alfaFocusMode) {
            this.fabMenuOpen = false;
            this.syncWorkspaceChrome();
        } else {
            this.syncFocusHubUi();
        }
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => {
                if (this.state.view === 'home') this.syncHomeA4Scale();
                else if (this.state.view === 'step2') this.syncPreviewStageScale();
            });
        }
    }

    private syncFocusHubUi() {
        const alfaOn = this.alfaFocusMode && (this.state.view === 'home' || this.state.view === 'step2');
        const wordOn = this.wordFocusMode && this.state.view === 'dashboard' && this.portalTab === 'word_abnt';
        const planOn = this.planilhaFocusMode && this.state.view === 'dashboard' && this.portalTab === 'planilha_pro';
        const slidesOn = this.slidesFocusMode && this.state.view === 'dashboard' && this.portalTab === 'slides_abnt';
        const latexOn = this.latexFocusMode && this.state.view === 'dashboard' && this.portalTab === 'latex_abnt';
        const anyFocus = alfaOn || wordOn || planOn || slidesOn || latexOn;

        const fabRootEl = document.getElementById('alfa-fab-root');
        if (fabRootEl) {
            fabRootEl.classList.toggle('is-focus-active', anyFocus);
        }

        const specs: Array<{
            tab: 'alfa' | 'word' | 'planilha' | 'slides' | 'latex';
            on: boolean;
            panelId: string;
            btnSel: string;
            labelId: string;
            badgeId: string;
        }> = [
            { tab: 'alfa', on: alfaOn, panelId: 'hub-panel-alfa', btnSel: '#fab-alfa-focus', labelId: 'fab-alfa-focus-label', badgeId: 'fab-state-alfa-focus' },
            { tab: 'word', on: wordOn, panelId: 'hub-panel-word', btnSel: '[data-word-fp="focus"]', labelId: 'fab-word-focus-label', badgeId: 'fab-state-word-focus' },
            { tab: 'planilha', on: planOn, panelId: 'hub-panel-planilha', btnSel: '[data-planilha-action="focus"]', labelId: 'fab-planilha-focus-label', badgeId: 'fab-state-planilha-focus' },
            { tab: 'slides', on: slidesOn, panelId: 'hub-panel-slides', btnSel: '[data-slides-action="focus"]', labelId: 'fab-slides-focus-label', badgeId: 'fab-state-slides-focus' },
            { tab: 'latex', on: latexOn, panelId: 'hub-panel-latex', btnSel: '[data-latex-action="focus"]', labelId: 'fab-latex-focus-label', badgeId: 'fab-state-latex-focus' }
        ];

        for (const s of specs) {
            const panel = document.getElementById(s.panelId);
            const btn = document.querySelector(s.btnSel) as HTMLElement | null;
            const label = document.getElementById(s.labelId);
            const badge = document.getElementById(s.badgeId);
            if (panel) panel.classList.toggle('is-panel-focus-active', s.on);
            if (btn) btn.classList.toggle('is-focus-active-btn', s.on);
            if (label) label.textContent = s.on ? 'Desativar Modo Foco' : 'Modo Foco (Focar)';
            if (badge) {
                badge.textContent = s.on ? 'EM FOCO' : 'NORMAL';
                badge.classList.toggle('off', !s.on);
            }
            if (this.fabMenuOpen && s.on && this.hubActiveTab === s.tab && btn) {
                setTimeout(() => {
                    try { btn.focus({ preventScroll: true }); } catch {}
                }, 20);
            }
        }
    }

    public setAlfaFocusView(view: 'write' | 'preview') {
        this.alfaFocusView = view === 'preview' ? 'preview' : 'write';
        document.body?.classList?.toggle('is-alfa-focus-preview', this.alfaFocusMode && this.alfaFocusView === 'preview');
        const badgeEl = document.getElementById('fab-state-alfa-fview');
        if (badgeEl) {
            badgeEl.textContent = this.alfaFocusView === 'preview' ? 'PREVIEW A4' : 'ESCREVER';
        }
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => {
                if (this.state.view === 'step2') this.syncPreviewStageScale();
            });
        }
    }

    public triggerActiveToolFocus() {
        if (this.state.view === 'dashboard') {
            const iframeMap: Record<string, { id: string; type: string }> = {
                word_abnt: { id: 'word-abnt-iframe', type: 'WORD_FAB_ACTION' },
                planilha_pro: { id: 'planilha-pro-iframe', type: 'PLANILHA_ACTION' },
                slides_abnt: { id: 'slides-abnt-iframe', type: 'SLIDES_ACTION' },
                latex_abnt: { id: 'latex-abnt-iframe', type: 'LATEX_ACTION' }
            };
            const target = iframeMap[this.portalTab];
            if (target) {
                const frame = document.getElementById(target.id) as HTMLIFrameElement | null;
                if (frame?.contentWindow) {
                    try {
                        frame.contentWindow.postMessage({ source: 'editor-alfa', type: target.type, action: 'focus' }, window.location.origin);
                        return;
                    } catch {}
                }
            }
            const auth = AuthClient.getPortalAuthSummary();
            if (auth.loggedIn && auth.paid) {
                this.enterSubscriberWorkspace(this.state.sumario ? 'step2' : 'home');
            } else {
                this.switchView(this.state.sumario ? 'step2' : 'home');
            }
            this.setAlfaFocus(true);
            return;
        }
        this.setAlfaFocus(!this.alfaFocusMode);
    }

    public syncWorkspaceChrome() {
        document.body?.classList?.toggle('is-header-hidden', this.headerHidden);
        document.body?.classList?.toggle('is-demo-locked', this.demoMode);
        document.body?.classList?.toggle('is-alfa-focus', this.alfaFocusMode && (this.state.view === 'home' || this.state.view === 'step2'));
        document.body?.classList?.toggle('is-alfa-focus-preview', this.alfaFocusMode && this.alfaFocusView === 'preview' && this.state.view === 'step2');

        if (this.els.viewHome) {
            this.els.viewHome.classList.toggle('is-welcome-focus', this.focusPhase === 'welcome_focus');
            this.els.viewHome.classList.toggle('is-left-collapsed', this.leftColCollapsed);
            this.els.viewHome.classList.toggle('is-right-collapsed', this.rightColCollapsed);
        }
        if (this.els.viewEditor) {
            this.els.viewEditor.classList.toggle('is-left-collapsed', this.leftColCollapsed);
            this.els.viewEditor.classList.toggle('is-right-collapsed', this.rightColCollapsed);
        }

        const isEditor = this.state.view === 'step2';
        document.body?.classList?.toggle('is-editor-view', isEditor);

        if (this.els.btnNavEditor) {
            this.els.btnNavEditor.innerHTML = isEditor
                ? '<i class="fas fa-list-ol"></i> SUMÁRIO'
                : '<i class="fas fa-edit"></i> EDITOR';
        }
        if (this.els.fabGoEditor) {
            this.els.fabGoEditor.innerHTML = isEditor
                ? '<span><i class="fas fa-list-ol" style="width:18px; color:#60a5fa;"></i> Voltar ao Sumário</span>'
                : '<span><i class="fas fa-edit" style="width:18px; color:#60a5fa;"></i> Ir para o Editor</span>';
        }

        if (isEditor) {
            this.syncEditorLayoutMode();
        }
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => {
                if (this.state.view === 'home') this.syncHomeA4Scale();
                else if (this.state.view === 'step2') this.syncPreviewStageScale();
            });
        }

        if (this.els.fabMenu) {
            this.els.fabMenu.classList.toggle('open', this.fabMenuOpen);
        }
        const fabRootEl = document.getElementById('alfa-fab-root');
        if (fabRootEl) {
            fabRootEl.classList.toggle('is-open', this.fabMenuOpen);
            if (this.fabMenuOpen) {
                fabRootEl.classList.remove('is-btn-idle');
            } else {
                fabRootEl.classList.remove('is-inactive');
            }
        }
        const fabIconEl = document.getElementById('fab-icon');
        if (fabIconEl) {
            fabIconEl.className = this.fabMenuOpen ? 'fas fa-times' : 'fas fa-sliders-h';
        }
        this.setHubTab(this.hubActiveTab);
        this.setWordFullscreen(this.wordFullscreen && this.state.view === 'dashboard' && this.portalTab === 'word_abnt');
        this.setPlanilhaFullscreen(this.planilhaFullscreen && this.state.view === 'dashboard' && this.portalTab === 'planilha_pro');
        this.setSlidesFullscreen(this.slidesFullscreen && this.state.view === 'dashboard' && this.portalTab === 'slides_abnt');
        this.setLatexFullscreen(this.latexFullscreen && this.state.view === 'dashboard' && this.portalTab === 'latex_abnt');

        const fabStateWord = document.getElementById('fab-state-word');
        if (fabStateWord) {
            const onWord = this.state.view === 'dashboard' && this.portalTab === 'word_abnt';
            fabStateWord.textContent = onWord ? 'ATIVO' : 'ABRIR';
            fabStateWord.classList.toggle('off', !onWord);
        }
        const fabStatePlan = document.getElementById('fab-state-planilha');
        if (fabStatePlan) {
            const onPlan = this.state.view === 'dashboard' && this.portalTab === 'planilha_pro';
            fabStatePlan.textContent = onPlan ? 'ATIVO' : 'ABRIR';
            fabStatePlan.classList.toggle('off', !onPlan);
        }
        const fabStateAlfa = document.getElementById('fab-state-alfa');
        if (fabStateAlfa) {
            const onAlfa = this.state.view === 'home' || this.state.view === 'step2';
            fabStateAlfa.textContent = onAlfa ? 'ATIVO' : 'ABRIR';
            fabStateAlfa.classList.toggle('off', !onAlfa);
        }
        if (this.els.fabStateHeader) {
            this.els.fabStateHeader.innerText = this.headerHidden ? 'OCULTO' : 'VISÍVEL';
            this.els.fabStateHeader.classList.toggle('off', this.headerHidden);
        }
        if (this.els.fabStateLeft) {
            this.els.fabStateLeft.innerText = this.leftColCollapsed ? 'RECOLHIDA' : 'ABERTA';
            this.els.fabStateLeft.classList.toggle('off', this.leftColCollapsed);
        }
        if (this.els.fabStateRight) {
            this.els.fabStateRight.innerText = this.rightColCollapsed ? 'RECOLHIDA' : 'ABERTA';
            this.els.fabStateRight.classList.toggle('off', this.rightColCollapsed);
        }

        const isAlfaWorkspace = this.state.view === 'home' || this.state.view === 'step2';
        const btnAlfaFocusEl = typeof document !== 'undefined' ? document.getElementById('btn-alfa-focus') : null;
        if (btnAlfaFocusEl) {
            btnAlfaFocusEl.style.display = isAlfaWorkspace ? 'flex' : 'none';
        }
        this.syncFocusHubUi();

        const summaryReady =
            canAdvanceWithValidatedSummary(this.state) ||
            (this.demoMode && Boolean(this.state.sumarioReady && this.state.sumario));
        const showWorkspaceTools = summaryReady && this.state.view !== 'dashboard';
        if (this.els.btnReset) (this.els.btnReset as HTMLElement).style.display = showWorkspaceTools ? 'flex' : 'none';
        if (this.els.btnPrint) (this.els.btnPrint as HTMLElement).style.display = showWorkspaceTools ? 'flex' : 'none';
        if (this.els.btnExportDocx) (this.els.btnExportDocx as HTMLElement).style.display = showWorkspaceTools ? 'flex' : 'none';
        if (this.els.btnNavEditor) (this.els.btnNavEditor as HTMLElement).style.display = showWorkspaceTools ? 'flex' : 'none';
        const sepEl = typeof document !== 'undefined' ? document.getElementById('ws-header-sep') : null;
        if (sepEl) sepEl.style.display = showWorkspaceTools ? 'block' : 'none';

        if (this.els.btnNavSettings) {
            const loggedIn = AuthClient.isLoggedIn();
            const isAdmin = AuthClient.isAdmin();
            (this.els.btnNavSettings as HTMLElement).style.display = loggedIn ? 'flex' : 'none';
            if (loggedIn) {
                (this.els.btnNavSettings as HTMLElement).title = isAdmin
                    ? 'Configurações Administrativas e Auditoria'
                    : 'Minha Conta, Plano e Nuvem';
            }
        }

        if (this.els.btnNavLogin) {
            const auth = AuthClient.getPortalAuthSummary();
            if (auth.loggedIn) {
                const firstName = this.escapeFeedbackHtml((auth.name || 'Assinante').trim().split(/\s+/)[0].toUpperCase());
                const iconColor = auth.isAdmin ? '#f59e0b' : auth.paid ? 'var(--g-success)' : '#94a3b8';
                this.els.btnNavLogin.innerHTML = `<i class="fas fa-user-check" style="color:${iconColor};"></i> ${firstName}`;
            } else {
                this.els.btnNavLogin.innerHTML = '<i class="fas fa-user"></i> ENTRAR';
            }
        }
    }

    public restoreNormalWorkspace() {
        this.setAlfaFocus(false);
        this.focusPhase = 'normal';
        this.homeLeftUserResized = false;
        this.editorZoomManual = false;
        this.headerManualOverride = null;
        this.headerHidden = false;
        this.leftColCollapsed = false;
        this.rightColCollapsed = false;
        document.documentElement?.style?.setProperty?.('--home-left-w', 'clamp(220px, 22%, 360px)');
        document.documentElement?.style?.setProperty?.('--home-right-w', 'clamp(220px, 23%, 360px)');
        document.documentElement?.style?.setProperty?.('--ed-left-w', '20%');
        document.documentElement?.style?.setProperty?.('--ed-right-w', 'clamp(280px, 34%, 560px)');
        this.applyBlurZones();
        this.syncWorkspaceChrome();
        this.render();
    }

    public openIdentityModuleForEdit() {
        if (isDefinitiveAcceptanceCompleted(this.state)) return;
        const sess = this.state.editheSession;
        const journeyActive = hasEditheJourneyTrace(sess, this.state.editheLink);
        const alreadyUsed = Boolean(
            sess?.courseCorrectionUsed || this.state.editheLink?.courseCorrectionUsed
        );
        if (journeyActive && sess) {
            if (sess.baseConfirmedByStudent || sess.currentStep !== 'I' || alreadyUsed) {
                return;
            }
            sess.courseCorrectionUsed = true;
            this.state.editheLink = {
                ...(this.state.editheLink || createEmptyEditheLink()),
                journeyActive: true,
                courseCorrectionUsed: true
            };
            this.save();
        }
        this.setFocusPhase('editing_identity');
        if (this.els.course) {
            setTimeout(() => (this.els.course as HTMLInputElement).focus(), 50);
        }
    }

    private cloneSessionStepSnapshot(
        sess: EditheSessionState,
        currentCourse: string
    ): EditheStepSnapshot {
        const isPreFirstTurnA =
            sess.currentStep === 'A' &&
            (!Array.isArray(sess.messages) || sess.messages.length === 0);
        if (isPreFirstTurnA) {
            const clean = String(currentCourse || '').trim();
            return {
                capturedCourse: String(currentCourse || ''),
                startedForCourse: '',
                initialCourseVerified: false,
                currentStep: 'A',
                stepLabel: '01 · Identidade — Contexto Acadêmico',
                pathwayBadge: 'Refazendo etapa',
                centralHeadline: 'Qual é seu curso, disciplina ou área para este trabalho?',
                centralHelper:
                    'Você voltou 1 etapa para corrigir sua resposta anterior. Informe novamente o curso, disciplina ou área.',
                centralProposal: null,
                pendingVerification: null,
                simulatedAction: 'Permitir refazer a entrada de Curso / Disciplina (Passo A).',
                uiMode: 'text_field',
                activeField: {
                    id: 'contexto_academico',
                    label: 'Curso, disciplina ou área',
                    placeholder: 'Ex: Pedagogia, Direito, Engenharia de Software, Enfermagem...',
                    value: clean
                },
                quickOptions: [],
                messages: [],
                records: safeDeepClone(
                    (sess.records || []).filter(r =>
                        String(r.item || '').toLowerCase().includes('fonte')
                    )
                ),
                consolidatedBase: safeDeepClone(sess.consolidatedBase),
                pendingQuestionBeforePause:
                    'Qual é seu curso, disciplina ou área para este trabalho?'
            };
        }

        return {
            capturedCourse: String(currentCourse || ''),
            startedForCourse: String(sess.startedForCourse || ''),
            initialCourseVerified: Boolean(sess.initialCourseVerified),
            currentStep: sess.currentStep,
            stepLabel: String(sess.stepLabel || ''),
            pathwayBadge: String(sess.pathwayBadge || ''),
            centralHeadline: String(sess.centralHeadline || ''),
            centralHelper: String(sess.centralHelper || ''),
            centralProposal: sess.centralProposal ? safeDeepClone(sess.centralProposal) : null,
            pendingVerification: sess.pendingVerification
                ? safeDeepClone(sess.pendingVerification)
                : null,
            simulatedAction: String(sess.simulatedAction || ''),
            uiMode: sess.uiMode,
            activeField: sess.activeField ? safeDeepClone(sess.activeField) : null,
            quickOptions: Array.isArray(sess.quickOptions) ? [...sess.quickOptions] : [],
            messages: safeDeepClone(sess.messages || []),
            records: safeDeepClone(sess.records || []),
            consolidatedBase: safeDeepClone(sess.consolidatedBase),
            pendingQuestionBeforePause: String(sess.pendingQuestionBeforePause || '')
        };
    }

    public stepBackOneEditheStage() {
        if (this.editheBusy || this.generating10Themes) return;
        if (isDefinitiveAcceptanceCompleted(this.state)) return;
        const sess = this.state.editheSession;
        if (!sess || isSessionUsingPreservedDiv002Batch(sess)) return;
        const stepKey = sess.currentStep;
        const stepMap = safeDeepClone(sess.stepBackUsedMap || this.state.editheLink?.stepBackUsedMap || {});
        if (stepMap[stepKey]) return;
        if (sess.baseConfirmedByStudent || (Array.isArray(sess.generatedThemes10) && sess.generatedThemes10.length > 0)) {
            return;
        }
        const snap = sess.previousStepSnapshot;
        if (!snap) return;

        const preservedCourseCorrectionUsed = Boolean(
            sess.courseCorrectionUsed || this.state.editheLink?.courseCorrectionUsed
        );

        this.state.editheSession = {
            ...sess,
            active: true,
            paused: false,
            startedForCourse: snap.startedForCourse,
            initialCourseVerified: Boolean(snap.initialCourseVerified),
            currentStep: snap.currentStep,
            stepLabel: snap.stepLabel,
            pathwayBadge: snap.pathwayBadge,
            centralHeadline: snap.centralHeadline,
            centralHelper: snap.centralHelper,
            centralProposal: snap.centralProposal ? safeDeepClone(snap.centralProposal) : null,
            pendingVerification: snap.pendingVerification
                ? safeDeepClone(snap.pendingVerification)
                : null,
            simulatedAction: snap.simulatedAction,
            uiMode: snap.uiMode,
            interactionMode: 'card_choice',
            editheGuidance: null,
            activeField: snap.activeField ? safeDeepClone(snap.activeField) : null,
            quickOptions: Array.isArray(snap.quickOptions) ? [...snap.quickOptions] : [],
            messages: safeDeepClone(snap.messages || []),
            records: safeDeepClone(snap.records || []),
            baseConfirmedByStudent: false,
            consolidatedBase: safeDeepClone(snap.consolidatedBase),
            pendingQuestionBeforePause: snap.pendingQuestionBeforePause,
            stepBackUsed: true,
            stepBackUsedMap: { ...stepMap, [stepKey]: true },
            previousStepSnapshot: null,
            courseCorrectionUsed: preservedCourseCorrectionUsed
        };

        this.state.course = snap.capturedCourse;
        if (this.els.course) {
            (this.els.course as HTMLInputElement).value = this.state.course;
        }
        this.pendingAttachment = null;
        this.showMaterialBox = false;
        this.editheError = '';
        this.lastFailedEditheTurn = null;
        this.editheInteractionSource = 'central';
        this.centerMode = 'edithe';
        this.setFocusPhase('edithe_active');

        const prevLink = this.state.editheLink || createEmptyEditheLink();
        this.state.editheLink = {
            ...prevLink,
            version: 1,
            journeyActive: true,
            confirmedBaseFingerprint: null,
            stepBackUsed: true,
            stepBackUsedMap: { ...stepMap, [stepKey]: true },
            courseCorrectionUsed: preservedCourseCorrectionUsed
        };

        this.update();
        this.render();
    }

    private switchView(newView: string) {
        // GIC-010: Removido bloqueio a pedido do usuário
        this.state.view = newView;
        if (newView !== 'dashboard') {
            this.wordFullscreen = false;
        }
        if (newView === 'dashboard' || newView === 'settings') {
            this.setAlfaFocus(false);
        }
        if (newView === 'home' || newView === 'step2') {
            this.hubActiveTab = 'alfa';
        } else if (newView === 'dashboard' && this.portalTab === 'word_abnt') {
            this.hubActiveTab = 'word';
        }
        const views = [this.els.viewHome, this.els.viewEditor, this.els.viewSettings, this.els.viewDashboard];
        views.forEach(v => { if(v) v.style.display = 'none'; });
        if (newView === 'dashboard' && this.els.viewDashboard) {
            this.els.viewDashboard.style.display = 'flex';
            LetraAlfaPortalUI.renderDashboard(this);
        }
        if (newView === 'home' && this.els.viewHome) {
            this.els.viewHome.style.display = 'grid';
            this.update(); 
        }
        if (newView === 'step2' && this.els.viewEditor) {
            this.els.viewEditor.style.display = 'grid';
            this.editorZoomManual = false;
            const zoom = typeof this.state.previewZoom === 'number' && this.state.previewZoom > 0 ? this.state.previewZoom : 0.8;
            this.state.previewZoom = zoom;
            this.syncPreviewStageScale();
            if (this.els.pvZoomLevel) {
                this.els.pvZoomLevel.innerText = `${Math.round(zoom * 100)}%`;
            }
            this.renderEditorSidebar();
            this.syncEditorLayoutMode();
        }
        if (newView === 'settings' && this.els.viewSettings) {
             AdminSettings.render(this);
        }
        this.syncWorkspaceChrome();
        this.syncLateralChatLockState();
        this.render();
        this.save();
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
            window.scrollTo(0, 0);
        }
    }

    // Método auxiliar para gerenciar os estados visuais do botão principal
    private setButtonState(state: 'loading' | 'audit' | 'error' | 'search', msg: string) {
        if(!this.els.btnMain) return;
        this.els.btnMain.disabled = true;

        // Resetar classes para garantir controle via style
        this.els.btnMain.className = 'btn-execute'; 

        if (state === 'loading') {
            this.els.btnMain.innerHTML = `<i class="fas fa-sync fa-spin"></i> ${msg}`;
            // CORREÇÃO: Forçar Verde durante o carregamento inicial (Geração)
            this.els.btnMain.style.background = 'var(--g-success)'; 
            this.els.btnMain.style.color = '#fff';
            this.els.btnMain.style.boxShadow = '0 6px 0 #059669';
        } else if (state === 'audit') {
            this.els.btnMain.innerHTML = `<i class="fas fa-search"></i> ${msg}`;
            this.els.btnMain.style.background = 'var(--g-gold)'; // Amarelo
            this.els.btnMain.style.color = '#000'; // Contraste preto
            this.els.btnMain.style.boxShadow = '0 6px 0 #b45309';
        } else if (state === 'search') {
            this.els.btnMain.innerHTML = `<i class="fas fa-book-open"></i> ${msg}`;
            this.els.btnMain.style.background = 'var(--g-header)'; // Azul para diferenciar do Amarelo
            this.els.btnMain.style.color = '#fff';
            this.els.btnMain.style.boxShadow = '0 6px 0 #020617';
        } else if (state === 'error') {
            this.els.btnMain.innerHTML = `<i class="fas fa-times-circle"></i> ${msg}`;
            this.els.btnMain.style.background = 'var(--g-error)'; // Vermelho
            this.els.btnMain.style.color = '#fff';
            this.els.btnMain.style.boxShadow = '0 6px 0 #b91c1c';
            // Botão permanece desabilitado visualmente, mas estilizado como erro
        }
    }

    private escapeFeedbackHtml(val: string): string {
        return String(val || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    public showCourseValidationAlert(focusField: boolean = true): void {
        if (this.els.identityInlineAlert) {
            this.els.identityInlineAlert.innerText = COURSE_MIN_LENGTH_MESSAGE;
            this.els.identityInlineAlert.style.display = 'block';
        }
        if (focusField && this.els.course) {
            (this.els.course as HTMLInputElement).focus();
        }
    }

    public reopenEditheReviewFromGuard(descriptions: string[]) {
        if (isDefinitiveAcceptanceCompleted(this.state)) {
            this.editheError = DEFINITIVE_ACCEPTANCE_LOCKED_MESSAGE;
            this.render();
            return;
        }
        const prepared = prepareEditheSessionForReview(
            this.state.editheSession,
            this.state.editheLink,
            descriptions
        );
        this.state.editheSession = prepared.session;
        this.state.editheLink = prepared.link;
        this.state.sumarioReady = false;
        this.state.structureValidated = false;
        this.unlockEditheTabs();
        this.editheInteractionSource = 'central';
        this.centerMode = 'edithe';
        if (this.els.auditFeedback) {
            this.els.auditFeedback.style.display = 'none';
            this.els.auditFeedback.innerHTML = '';
        }
        this.setFocusPhase('edithe_active');
        this.setRightTab('audit', false);
        this.syncLateralChatLockState();
        this.update();
        this.render();
    }

    private renderEditheReviewBlockBox(evaluation: EditheLinkEvaluation) {
        if (this.els.btnMain) {
            this.els.btnMain.disabled = false;
            this.els.btnMain.className = 'btn-execute active';
            this.els.btnMain.innerHTML = '<i class="fas fa-clipboard-check"></i> REVISÃO PENDENTE NA EDITHE';
            this.els.btnMain.style.background = 'var(--g-gold)';
            this.els.btnMain.style.color = '#000';
            this.els.btnMain.style.boxShadow = '0 6px 0 #b45309';
        }

        if (!this.els.auditFeedback) return;

        const itemsHtml = evaluation.pendingDescriptions
            .map(desc => `<li style="margin-bottom:4px;">${this.escapeFeedbackHtml(desc)}</li>`)
            .join('');

        const needsOptionConfirmation =
            evaluation.pendingReasons.includes('OPCAO_NAO_CONFIRMADA') ||
            evaluation.pendingReasons.includes('ELEMENTOS_OPCAO_ALTERADOS_SEM_CONFIRMACAO');

        this.els.auditFeedback.style.display = 'block';
        this.els.auditFeedback.style.transition = 'all 0.3s ease';
        this.els.auditFeedback.style.background = 'rgba(245, 158, 11, 0.12)';
        this.els.auditFeedback.style.borderColor = '#d97706';
        this.els.auditFeedback.style.color = '#78350f';
        this.els.auditFeedback.innerHTML = `
            <div style="display:flex; flex-direction:column; gap:10px;">
                <div style="display:flex; align-items:flex-start; gap:10px;">
                    <i class="fas fa-exclamation-circle" style="font-size:1.3rem; color:#b45309; margin-top:2px;"></i>
                    <div style="flex:1;">
                        <div style="font-weight:900; text-transform:uppercase; margin-bottom:4px;">REVISÃO DE VÍNCULO COM A BASE DA EDITHE</div>
                        <div style="font-size:0.82rem; margin-bottom:6px;">Para preservar o problema e os objetivos construídos na orientação sem substituí-los, resolva as pendências abaixo antes de processar:</div>
                        <ul style="margin:0; padding-left:18px; font-size:0.8rem; line-height:1.4;">${itemsHtml}</ul>
                    </div>
                </div>
                <div style="display:flex; flex-wrap:wrap; gap:8px;">
                    ${needsOptionConfirmation ? `
                        <button type="button" id="btn-div002-open-options10" class="ws-btn-ui" style="background:#065f46; color:#fff; font-size:0.74rem; padding:6px 10px;">
                            <i class="fas fa-circle-check"></i> Examinar e confirmar opção das 10 alternativas
                        </button>
                    ` : ''}
                    ${evaluation.canConfirmEditedTitleInline ? `
                        <button type="button" id="btn-div001-confirm-title" class="ws-btn-ui" style="background:#065f46; color:#fff; font-size:0.74rem; padding:6px 10px;">
                            <i class="fas fa-check"></i> Confirmar título (mesma pesquisa)
                        </button>
                    ` : ''}
                    ${evaluation.canRestoreConfirmedCourseInline ? `
                        <button type="button" id="btn-div001-restore-course" class="ws-btn-ui" style="background:#334155; color:#fff; font-size:0.74rem; padding:6px 10px;">
                            <i class="fas fa-undo"></i> Restaurar curso confirmado
                        </button>
                    ` : ''}
                    <button type="button" id="btn-div001-open-review" class="ws-btn-ui" style="background:#0a192f; color:#fff; font-size:0.74rem; padding:6px 10px;">
                        <i class="fas fa-brain" style="color:var(--g-gold);"></i> Revisar Tema-E na EDITHE
                    </button>
                </div>
            </div>
        `;

        const btnOpenOptions10 = document.getElementById('btn-div002-open-options10');
        if (btnOpenOptions10) {
            btnOpenOptions10.onclick = () => {
                this.unlockEditheTabs();
                this.centerMode = 'edithe';
                this.setFocusPhase('edithe_pick_10');
                this.render();
                const card10 = document.getElementById('eh-themes10-card');
                if (card10) {
                    setTimeout(() => card10.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
                }
            };
        }

        const btnConfirmTitle = document.getElementById('btn-div001-confirm-title');
        if (btnConfirmTitle) {
            btnConfirmTitle.onclick = () => {
                const nextEval = confirmEditedTitleSameResearch(this.state);
                this.save();
                if (nextEval.isSynchronized) {
                    this.update();
                    if (this.els.auditFeedback) {
                        this.els.auditFeedback.style.display = 'block';
                        this.els.auditFeedback.style.background = 'rgba(16, 185, 129, 0.1)';
                        this.els.auditFeedback.style.borderColor = 'var(--g-success)';
                        this.els.auditFeedback.style.color = '#065f46';
                        this.els.auditFeedback.innerHTML = `<div style="display:flex; align-items:center; gap:8px;"><i class="fas fa-check-circle"></i> <div><strong>Título confirmado mantendo a mesma pesquisa.</strong> Clique em Processar Estrutura para continuar.</div></div>`;
                    }
                } else {
                    this.renderEditheReviewBlockBox(nextEval);
                }
            };
        }

        const btnRestoreCourse = document.getElementById('btn-div001-restore-course');
        if (btnRestoreCourse) {
            btnRestoreCourse.onclick = () => {
                const nextEval = restoreConfirmedCourseInline(this.state);
                if (this.els.course) {
                    (this.els.course as HTMLInputElement).value = this.state.course;
                }
                this.save();
                if (nextEval.isSynchronized) {
                    this.update();
                    if (this.els.auditFeedback) {
                        this.els.auditFeedback.style.display = 'block';
                        this.els.auditFeedback.style.background = 'rgba(16, 185, 129, 0.1)';
                        this.els.auditFeedback.style.borderColor = 'var(--g-success)';
                        this.els.auditFeedback.style.color = '#065f46';
                        this.els.auditFeedback.innerHTML = `<div style="display:flex; align-items:center; gap:8px;"><i class="fas fa-check-circle"></i> <div><strong>Curso restaurado e base sincronizada.</strong> Clique em Processar Estrutura para continuar.</div></div>`;
                    }
                } else {
                    this.renderEditheReviewBlockBox(nextEval);
                }
            };
        }

        const btnOpenReview = document.getElementById('btn-div001-open-review');
        if (btnOpenReview) {
            btnOpenReview.onclick = () => {
                this.reopenEditheReviewFromGuard(evaluation.pendingDescriptions);
            };
        }
    }

    private setup() {
        // Hidratação visual dos inputs salvos (mantendo o sistema 100% normal no início)
        if (this.els.course && this.state.course) (this.els.course as HTMLInputElement).value = this.state.course;
        if (this.els.theme && this.state.theme) (this.els.theme as HTMLInputElement).value = this.state.theme;
        if (this.els.slider && this.state.pages) (this.els.slider as HTMLInputElement).value = String(this.state.pages);
        if (!this.state.editheSession || !Array.isArray(this.state.editheSession.messages)) {
            this.state.editheSession = EditheAgent.createInitialState('');
        }

        // Abas da Coluna Direita (Auditoria | Suporte | Ações)
        if (this.els.tabRightAudit) {
            this.els.tabRightAudit.onclick = () => this.setRightTab('audit', false);
        }
        if (this.els.tabRightSuporte) {
            this.els.tabRightSuporte.onclick = () => {
                const techUnlocked = isLateralChatUnlocked(this.state);
                if (!this.editheUnlocked && !techUnlocked) return;
                if (techUnlocked) {
                    this.editheInteractionSource = 'chat';
                }
                this.setRightTab('suporte', techUnlocked);
            };
        }
        if (this.els.tabRightAcoes) {
            this.els.tabRightAcoes.onclick = () => {
                if (!this.editheUnlocked && !isLateralChatUnlocked(this.state)) return;
                this.setRightTab('acoes', false);
            };
        }
        if (this.els.edTabPreview) {
            this.els.edTabPreview.onclick = () => this.setEditorRightTab('preview');
        }
        if (this.els.edTabChat) {
            this.els.edTabChat.onclick = () => this.setEditorRightTab('chat');
        }

        if(this.els.course) {
            this.els.course.oninput = () => { 
                if (this.demoMode) {
                    (this.els.course as HTMLInputElement).value = this.state.course || '';
                    return;
                }
                this.state.course = this.els.course.value; 
                if (this.els.identityInlineAlert && isCourseLengthValid(this.state.course)) {
                    this.els.identityInlineAlert.style.display = 'none';
                }
                this.state.sumarioReady = false; 
                this.state.structureValidated = false;
                this.update(); 
            };
            this.els.course.addEventListener('keydown', (e: KeyboardEvent) => {
                if (this.demoMode) return;
                if (e.key === 'Enter' && this.focusPhase === 'editing_identity') {
                    e.preventDefault();
                    if (!isCourseLengthValid(this.state.course)) {
                        this.showCourseValidationAlert(true);
                        return;
                    }
                    if (this.els.identityInlineAlert) this.els.identityInlineAlert.style.display = 'none';
                    this.startEditheJourney();
                }
            });
        }
        if(this.els.theme) this.els.theme.oninput = () => {
            // Bloqueio MVP: tema no Módulo II é preenchido exclusivamente via seleção na EDITHE (sem edição manual).
            (this.els.theme as HTMLInputElement).value = this.state.theme || '';
            this.update();
        };
        if(this.els.slider) this.els.slider.oninput = () => { 
            this.state.pages = parseInt(this.els.slider.value); 
            if (!this.demoMode) {
                this.state.sumarioReady = false; 
                this.state.structureValidated = false;
            }
            this.update();
            if (this.demoMode) this.render();
        };
        if(this.els.docFontSelect) {
            this.els.docFontSelect.value = this.state.docFont || "Arial";
            this.els.docFontSelect.onchange = (e: Event) => {
                const rawFont = (e.target as HTMLSelectElement).value || "Arial";
                const fontLabel = rawFont.includes("Times") ? "Times New Roman" : "Arial";
                this.state.docFont = fontLabel;
                if (
                    !this.demoMode &&
                    this.state.editheSession &&
                    Array.isArray(this.state.editheSession.records) &&
                    !isSessionUsingPreservedDiv002Batch(this.state.editheSession)
                ) {
                    const fontRec = this.state.editheSession.records.find(r =>
                        String(r.item || '').toLowerCase().includes('fonte')
                    );
                    if (fontRec) {
                        fontRec.textoOriginal = fontLabel;
                        fontRec.confirmadoAluno = fontLabel;
                        fontRec.proposta = fontLabel;
                        fontRec.situacao = 'Confirmado pelo aluno';
                    }
                }
                this.update();
                this.render();
                this.save();
            };
        }
        if(this.els.btnMain) this.els.btnMain.onclick = async () => {
            if (this.els.btnMain.disabled) return;

            if (this.demoMode) {
                if (this.state.sumarioReady && this.state.sumario) {
                    this.switchView('step2');
                } else {
                    this.showDemoBlockedModal('O processamento real de estrutura com IA está bloqueado no Modo Explorar Exemplo.');
                }
                return;
            }

            // Se já validado e pronto PARA A PESQUISA ATUAL (sem revisão pendente na EDITHE), avança
            if (canAdvanceWithValidatedSummary(this.state)) {
                this.switchView('step2');
                return;
            }

            this.state.sumarioReady = false;
            this.state.structureValidated = false;

            // Reset Error Feedback e Estado
            if(this.els.auditFeedback) {
                this.els.auditFeedback.style.display = 'none';
                this.els.auditFeedback.innerHTML = '';
            }

            if (isSessionUsingPreservedDiv002Batch(this.state.editheSession)) {
                const demo = buildDiv002EngineHandoffDemonstration(this.state);
                if (!demo || demo.evaluation.mode === 'EDITHE_REVISAO') {
                    if (demo) {
                        this.renderEditheReviewBlockBox(demo.evaluation);
                    }
                    this.save();
                    return;
                }
                if (
                    demo.stage === 'OPCAO_CONFIRMADA_PRONTA_PARA_MOTOR' &&
                    demo.confirmedOption &&
                    demo.matrizEntregueAoMotor &&
                    demo.rastreabilidadeMotor
                ) {
                    this.state.matrizAtiva = demo.matrizEntregueAoMotor;
                    this.state.matrizOrigem = 'EDITHE_CONFIRMADA';
                    this.state.matrizRastreabilidadeEdithe = demo.rastreabilidadeMotor;
                    try {
                        const precObs = getDiv002PrecisionObservation(demo.confirmedOption.id);
                        errorManagementService.recordDiv002OptionConference({
                            optionId: demo.confirmedOption.id,
                            titulo: demo.confirmedOption.titulo,
                            problema: demo.confirmedOption.problema,
                            objetivoGeral: demo.confirmedOption.objetivoGeral,
                            objetivosEspecificos: [...demo.confirmedOption.objetivosEspecificos],
                            confirmedOptionFingerprint: demo.rastreabilidadeMotor.confirmedOptionFingerprint || '',
                            originTemaETitle: demo.rastreabilidadeMotor.originTemaETitle,
                            originTemaEBaseFingerprint: demo.rastreabilidadeMotor.originTemaEBaseFingerprint,
                            temaEPreserved: demo.temaEPreservedIntact,
                            hasPrecisionObservation: Boolean(precObs),
                            precisionObservationSummary: precObs?.summary
                        });
                    } catch (confErr) {
                        console.warn('[DIV-002 conference log warning]:', confErr);
                    }
                    this.centerMode = 'edithe';
                    this.setFocusPhase('normal');
                    this.update();
                    this.render();
                    if (this.rightTab !== 'audit') {
                        EditheJourneyUI.renderRightHub(this, false);
                    }
                    if (this.els.auditFeedback) {
                        this.els.auditFeedback.style.display = 'block';
                        this.els.auditFeedback.style.background = 'rgba(16, 185, 129, 0.1)';
                        this.els.auditFeedback.style.borderColor = 'var(--g-success)';
                        this.els.auditFeedback.style.color = '#065f46';
                        this.els.auditFeedback.innerHTML = `<div style="display:flex; align-items:flex-start; gap:10px;"><i class="fas fa-check-circle" style="font-size:1.3rem; margin-top:2px;"></i> <div><div style="font-weight:900; text-transform:uppercase; margin-bottom:4px;">CONFERÊNCIA DA BASE DO MOTOR (${this.escapeFeedbackHtml(demo.confirmedOption.id)}) · 0 NOVAS CHAMADAS À IA</div>A <strong>MatrizMetodológica</strong> literal (1:1) que segue ao motor foi demonstrada na Coluna Central, com o <strong>Tema-E</strong> original preservado intacto em <code>consolidatedBase</code>, execuções anteriores preservadas e regeneração bloqueada. Conferência registrada em <strong>Gerenciamento de Erros (DIV-002)</strong> mantendo o aceite pendente.</div></div>`;
                    }
                    this.save();
                    const handoffEl = document.getElementById('eh-div002-handoff-demo');
                    if (handoffEl) {
                        setTimeout(() => handoffEl.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
                    }
                }
                return;
            }

            try {
                const result = await executeSummaryStructurePipeline(this.state, {
                    searchAgent: this.searchAgent,
                    ai: this.ai,
                    fiscalAgent: this.fiscalAgent,
                    orchestratorFactory: () => new Orchestrator(),
                    onStageChange: (st, msg) => this.setButtonState(st, msg),
                    onAuditFeedback: (audit, sourceMode) => {
                        if (!this.els.auditFeedback) return;
                        this.els.auditFeedback.style.display = 'block';
                        this.els.auditFeedback.style.transition = 'all 0.3s ease';
                        if (audit.status === 'INDEFERIDO') {
                            this.els.auditFeedback.style.background = 'rgba(239, 68, 68, 0.1)';
                            this.els.auditFeedback.style.borderColor = 'var(--g-error)';
                            this.els.auditFeedback.style.color = '#991b1b';
                            const reviewCtaHtml = sourceMode === 'EDITHE_SINCRONIZADO'
                                ? `<div style="margin-top:8px;"><button type="button" id="btn-div001-audit-review" class="ws-btn-ui" style="background:#0a192f; color:#fff; font-size:0.74rem; padding:6px 10px;"><i class="fas fa-brain" style="color:var(--g-gold);"></i> Ajustar objetivos na EDITHE</button></div>`
                                : '';
                            this.els.auditFeedback.innerHTML = `<div style="display:flex; align-items:flex-start; gap:10px;"><i class="fas fa-exclamation-triangle" style="font-size:1.5rem; margin-top:2px;"></i> <div><div style="font-weight:900; text-transform:uppercase; margin-bottom:4px;">AUDITORIA REPROVADA</div>${this.escapeFeedbackHtml(audit.feedback)}${reviewCtaHtml}</div></div>`;
                            const btnAuditReview = document.getElementById('btn-div001-audit-review');
                            if (btnAuditReview) {
                                btnAuditReview.onclick = () => {
                                    this.reopenEditheReviewFromGuard([audit.feedback]);
                                };
                            }
                        } else {
                            this.els.auditFeedback.style.background = 'rgba(16, 185, 129, 0.1)';
                            this.els.auditFeedback.style.borderColor = 'var(--g-success)';
                            this.els.auditFeedback.style.color = '#065f46';
                            this.els.auditFeedback.innerHTML = `<div style="display:flex; align-items:center; gap:10px;"><i class="fas fa-check-circle" style="font-size:1.5rem;"></i> <div><div style="font-weight:900; text-transform:uppercase; margin-bottom:4px;">AUDITORIA APROVADA (SCORE: ${audit.score})</div>${this.escapeFeedbackHtml(audit.feedback)}</div></div>`;
                        }
                    }
                });

                if (result.outcome === 'TEST_SHORTCUT') {
                    await new Promise(r => setTimeout(r, 800));
                } else if (result.outcome === 'BLOCKED_FOR_REVIEW') {
                    if (!isCourseLengthValid(this.state.course)) {
                        this.showCourseValidationAlert(false);
                    }
                    this.renderEditheReviewBlockBox(result.evaluation);
                    this.save();
                    return;
                } else if (result.outcome === 'INVALID_COURSE') {
                    this.showCourseValidationAlert(true);
                    this.setButtonState('error', 'CURSO INVÁLIDO');
                    if (this.els.auditFeedback) {
                        this.els.auditFeedback.style.display = 'block';
                        this.els.auditFeedback.style.background = 'rgba(245, 158, 11, 0.12)';
                        this.els.auditFeedback.style.borderColor = '#d97706';
                        this.els.auditFeedback.style.color = '#78350f';
                        this.els.auditFeedback.innerHTML = `<div style="display:flex; align-items:flex-start; gap:10px;"><i class="fas fa-exclamation-circle" style="font-size:1.3rem; color:#b45309; margin-top:2px;"></i> <div><div style="font-weight:900; text-transform:uppercase; margin-bottom:4px;">CURSO OU DISCIPLINA INSUFICIENTE</div>${this.escapeFeedbackHtml(result.message)}</div></div>`;
                    }
                    this.save();
                    return;
                } else if (result.outcome === 'STALE_EXECUTION_ABORTED') {
                    this.update();
                    this.save();
                    return;
                } else if (result.outcome === 'AUDIT_REJECTED') {
                    this.rightColCollapsed = false;
                    if (this.els.homeRightSidebar) this.els.homeRightSidebar.classList.remove('is-blurred');
                    this.syncWorkspaceChrome();
                    this.save();
                    return;
                }

                this.centerMode = 'a4';
                this.setRightTab('audit', false);
                this.setFocusPhase('normal');
                this.syncLateralChatLockState();
                this.render();
                this.update(); 
            } catch (e: any) {
                console.error(e);
                const errMsg = e?.message ? String(e.message) : String(e);
                SystemConfig.log('System', 'ERROR', `Exceção no processo principal: ${errMsg}`);
                this.setButtonState('error', "ERRO DE SISTEMA");
                if (this.els.auditFeedback) {
                    this.els.auditFeedback.style.display = 'block';
                    this.els.auditFeedback.style.background = 'rgba(239, 68, 68, 0.1)';
                    this.els.auditFeedback.style.borderColor = 'var(--g-error)';
                    this.els.auditFeedback.style.color = '#991b1b';
                    this.els.auditFeedback.innerHTML = `<div style="display:flex; align-items:flex-start; gap:10px;"><i class="fas fa-exclamation-triangle" style="font-size:1.4rem; margin-top:2px;"></i> <div><div style="font-weight:900; text-transform:uppercase; margin-bottom:4px;">FALHA AO PROCESSAR ESTRUTURA</div>${this.escapeFeedbackHtml(errMsg)}</div></div>`;
                }
            } finally {
                // Se houve sucesso (validado), o update restaura para o botão de "Confirmar"
                // Se houve erro (não validado), o botão permanece no estado de erro visual até o usuário interagir
                if(this.state.structureValidated) {
                    this.update();
                }
            }
        };

        if(this.els.btnNavEditor) this.els.btnNavEditor.onclick = () => this.switchView(this.state.view === 'step2' ? 'home' : 'step2');
        if(this.els.edBtnBackSummary) this.els.edBtnBackSummary.onclick = () => this.switchView('home');
        if(this.els.btnNavSettings) this.els.btnNavSettings.onclick = () => this.switchView('settings');
        if(this.els.brand) this.els.brand.onclick = () => {
            this.portalTab = 'painel';
            this.switchView('dashboard');
        };

        if(this.els.edMainTabPreview) this.els.edMainTabPreview.onclick = () => this.setEditorGroupedTab('preview');
        if(this.els.edMainTabWorkspace) this.els.edMainTabWorkspace.onclick = () => this.setEditorGroupedTab('workspace');
        if(this.els.edMainTabChat) this.els.edMainTabChat.onclick = () => this.setEditorGroupedTab('chat');
        if(this.els.edSubtabMenu) this.els.edSubtabMenu.onclick = () => this.setEditorWorkspaceSubtab('menu');
        if(this.els.edSubtabEditor) this.els.edSubtabEditor.onclick = () => this.setEditorWorkspaceSubtab('editor');
        if(this.els.edUngroupTabsInput) {
            this.els.edUngroupTabsInput.onchange = (e: Event) => {
                this.setEditorUngrouped(Boolean((e.target as HTMLInputElement).checked));
            };
        }

        // GATILHO DA EDITHE + BLUR EM TEMPO REAL (Curso + Fonte + Clique em ANALISAR E SUGERIR TEMAS)
        if(this.els.btnIdeasDeep) this.els.btnIdeasDeep.onclick = () => {
            if (this.demoMode) {
                this.showDemoBlockedModal('A assistente Edithe usa IA real e está disponível apenas para assinantes.');
                return;
            }
            if(!isCourseLengthValid(this.state.course)) {
                this.showCourseValidationAlert(true);
                return;
            }
            if (this.els.identityInlineAlert) this.els.identityInlineAlert.style.display = 'none';
            this.startEditheJourney();
        };

        if(this.els.btnReset) this.els.btnReset.onclick = () => {
            if (this.demoMode) {
                this.exitDemoExampleMode('dashboard');
                return;
            }
            this.resetToCleanWelcome();
        };
        if(this.els.btnPrint) this.els.btnPrint.onclick = () => {
            void this.handleExportDocument('pdf', this.els.btnPrint as HTMLButtonElement);
        };
        if(this.els.btnExportDocx) this.els.btnExportDocx.onclick = () => {
            void this.handleExportDocument('docx', this.els.btnExportDocx as HTMLButtonElement);
        };
        if(this.els.libBtnSave) this.els.libBtnSave.onclick = () => this.saveToLibrary();

        if(this.els.btnEdAbntAudit) this.els.btnEdAbntAudit.onclick = () => EditorQualityToolsUI.openQualityModal(this, 'audit');
        if(this.els.btnEdReferences) this.els.btnEdReferences.onclick = () => EditorQualityToolsUI.openQualityModal(this, 'references');
        if(this.els.btnEdOriginality) this.els.btnEdOriginality.onclick = () => EditorQualityToolsUI.openQualityModal(this, 'originality');
        if(this.els.btnManageStructure) this.els.btnManageStructure.onclick = () => this.openStructureManager();
        if(this.els.closeStructure) this.els.closeStructure.onclick = () => { if(this.els.modalStructure) this.els.modalStructure.style.display = 'none'; };
        if(this.els.btnAddCustom) {
            this.els.btnAddCustom.onclick = () => {
                const name = (this.els.inpCustom as HTMLInputElement).value.trim();
                if(name) {
                    this.toggleStructureSection(name, true);
                    (this.els.inpCustom as HTMLInputElement).value = '';
                    this.openStructureManager();
                }
            };
        }

        if(this.els.edNavList) {
            this.els.edNavList.onclick = (e: MouseEvent) => {
                const target = (e.target as HTMLElement).closest('.nav-item');
                if (target) {
                    const section = target.getAttribute('data-section');
                    if (section) {
                        this.state.currentSection = section;
                        if (!this.edUngroupTabs && this.edGroupedTab === 'workspace' && this.edWorkspaceSubtab === 'menu') {
                            this.edWorkspaceSubtab = 'editor';
                            this.syncEditorLayoutMode();
                        }
                        this.renderEditorSidebar();
                        this.syncEditorUI();
                    }
                }
            };
        }

        if(this.els.edTextualToggle && this.els.edTextualContainer) {
            this.els.edTextualToggle.onclick = () => {
                const isHidden = this.els.edTextualContainer.style.display === 'none';
                this.els.edTextualContainer.style.display = isHidden ? 'flex' : 'none';
                const icon = this.els.edTextualToggle.querySelector('.fa-chevron-down');
                if(icon) icon.style.transform = isHidden ? 'rotate(0deg)' : 'rotate(-90deg)';
            };
        }

        // Preview Controls Logic
        if (this.els.pvZoomIn) this.els.pvZoomIn.onclick = () => this.updatePreviewScale(0.1);
        if (this.els.pvZoomOut) this.els.pvZoomOut.onclick = () => this.updatePreviewScale(-0.1);
        if (this.els.pvFullscreen) this.els.pvFullscreen.onclick = () => this.toggleFullscreen();
        if (this.els.pvPrev) this.els.pvPrev.onclick = () => this.navigateSection(-1);
        if (this.els.pvNext) this.els.pvNext.onclick = () => this.navigateSection(1);

        if (this.els.btnNavDashboard) {
            this.els.btnNavDashboard.onclick = () => {
                if (this.state.view !== 'dashboard') {
                    this.portalTab = 'painel';
                }
                this.switchView('dashboard');
            };
        }
        if (this.els.demoBannerLogin) {
            this.els.demoBannerLogin.onclick = () => this.openLoginModal();
        }
        if (this.els.demoBannerExit) {
            this.els.demoBannerExit.onclick = () => this.exitDemoExampleMode('dashboard');
        }
        if (this.els.btnNavLogin) {
            this.els.btnNavLogin.onclick = () => this.openLoginModal();
        }
        if (this.els.closeLogin && this.els.modalLogin) {
            this.els.closeLogin.onclick = () => {
                (this.els.modalLogin as HTMLElement).style.display = 'none';
            };
            (this.els.modalLogin as HTMLElement).onclick = (e: MouseEvent) => {
                if (e.target === this.els.modalLogin) {
                    (this.els.modalLogin as HTMLElement).style.display = 'none';
                }
            };
        }

        document.querySelectorAll<HTMLButtonElement>('[data-login-mode]').forEach((tabBtn) => {
            tabBtn.onclick = () => {
                const mode = tabBtn.getAttribute('data-login-mode') as 'login' | 'register' | 'change_password';
                if (mode) this.setLoginModalMode(mode);
            };
        });

        [this.els.loginName, this.els.loginEmail, this.els.loginPass, this.els.loginNewPass, this.els.loginConfirmPass, this.els.loginVoucher]
            .forEach((inp) => {
                if (inp) {
                    inp.addEventListener('input', () => {
                        const fbEl = document.getElementById('login-auth-feedback');
                        if (fbEl) fbEl.style.display = 'none';
                    });
                }
            });

        const bindPassToggle = (btnId: string, inputEl: HTMLElement | null) => {
            const btn = document.getElementById(btnId);
            if (btn && inputEl) {
                btn.onclick = () => {
                    const inp = inputEl as HTMLInputElement;
                    const show = inp.type === 'password';
                    inp.type = show ? 'text' : 'password';
                    btn.innerHTML = show ? '<i class="fas fa-eye-slash"></i>' : '<i class="fas fa-eye"></i>';
                };
            }
        };
        bindPassToggle('btn-toggle-login-pass', this.els.loginPass);
        bindPassToggle('btn-toggle-login-new-pass', this.els.loginNewPass);
        bindPassToggle('btn-toggle-login-confirm-pass', this.els.loginConfirmPass);

        if (!this.googleListenerBound && typeof window !== 'undefined') {
            this.googleListenerBound = true;
            window.addEventListener('message', (event: MessageEvent) => {
                const origin = String(event.origin || '');
                const sameOrigin = typeof window !== 'undefined' && origin === window.location.origin;
                let trustedOrigin = sameOrigin;
                if (!trustedOrigin && origin) {
                    try {
                        const parsed = new URL(origin);
                        const host = parsed.hostname.toLowerCase();
                        trustedOrigin =
                            (parsed.protocol === 'https:' && (host.endsWith('.run.app') || host === 'letralfa.com.br' || host.endsWith('.letralfa.com.br'))) ||
                            host === 'localhost' ||
                            host === '127.0.0.1';
                    } catch {
                        trustedOrigin = false;
                    }
                }
                if (!trustedOrigin) {
                    return;
                }
                if (event.data?.type === 'ALFA_GOOGLE_AUTH_SUCCESS' && event.data?.token && event.data?.user) {
                    AuthClient.setSessionInMemory(event.data.token, event.data.user);
                    if (this.els.modalLogin) (this.els.modalLogin as HTMLElement).style.display = 'none';
                    this.landOnPresentationDashboard();
                }
            });
        }

        if (this.els.btnGoogleLogin) {
            this.els.btnGoogleLogin.onclick = async () => {
                const hintEl = document.getElementById('login-google-hint');
                const googleBtn = this.els.btnGoogleLogin as HTMLButtonElement;
                if (hintEl) hintEl.style.display = 'none';
                googleBtn.disabled = true;

                const finishGoogleUser = () => {
                    if (this.els.modalLogin) (this.els.modalLogin as HTMLElement).style.display = 'none';
                    this.landOnPresentationDashboard();
                };

                try {
                    const status = AuthClient.getServerStatus() || (await AuthClient.refreshServerStatus());

                    if (status?.firebaseGoogleAuthEnabled !== false) {
                        try {
                            const { idToken } = await GoogleDriveBackupClient.signInGoogleForLogin();
                            await AuthClient.loginWithFirebaseGoogleIdToken(idToken);
                            finishGoogleUser();
                            return;
                        } catch (fbErr: any) {
                            const code = String(fbErr?.code || '');
                            if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
                                return;
                            }
                            if (code === 'auth/popup-blocked') {
                                if (hintEl) {
                                    hintEl.style.display = 'block';
                                    hintEl.innerText = 'Permita pop-ups no navegador para entrar com sua conta Google.';
                                }
                                return;
                            }
                            if (!status?.googleServerOAuthEnabled) {
                                throw fbErr;
                            }
                        }
                    }

                    const info = await AuthClient.requestGoogleAuthUrl();
                    if (!info.enabled || !info.url) {
                        if (hintEl) {
                            hintEl.style.display = 'block';
                            hintEl.innerText = 'Login Google indisponível neste link no momento. Entre com seu E-mail e Senha abaixo.';
                        }
                        return;
                    }
                    const popup = window.open(info.url, 'alfa_google_oauth', 'width=540,height=680');
                    if (!popup && hintEl) {
                        hintEl.style.display = 'block';
                        hintEl.innerText = 'Permita pop-ups no navegador para concluir a entrada com sua conta Google.';
                    }
                } catch (err: any) {
                    if (hintEl) {
                        hintEl.style.display = 'block';
                        const msg = String(err?.message || err || '');
                        hintEl.innerText = msg.includes('auth/unauthorized-domain')
                            ? 'Login Google indisponível neste link temporário. Entre normalmente com seu E-mail e Senha abaixo.'
                            : msg || 'Não foi possível concluir o login Google. Entre com E-mail e Senha abaixo.';
                    }
                } finally {
                    googleBtn.disabled = false;
                }
            };
        }

        const handleLoginFormSubmit = async (e?: Event) => {
            if (e) e.preventDefault();
            if (!this.els.modalLogin || !this.els.btnSubmitLogin) return;

            const nameVal = (this.els.loginName as HTMLInputElement | null)?.value?.trim() || '';
            const emailVal = (this.els.loginEmail as HTMLInputElement | null)?.value?.trim() || '';
            const passVal = (this.els.loginPass as HTMLInputElement | null)?.value || '';
            const newPassVal = (this.els.loginNewPass as HTMLInputElement | null)?.value || '';
            const confirmPassVal = (this.els.loginConfirmPass as HTMLInputElement | null)?.value || '';
            const voucherVal = (this.els.loginVoucher as HTMLInputElement | null)?.value?.trim() || '';
            const fbEl = document.getElementById('login-auth-feedback');
            const submitBtn = this.els.btnSubmitLogin as HTMLButtonElement;

            const showAuthError = (msg: string) => {
                if (!fbEl) return;
                fbEl.style.display = 'block';
                fbEl.style.background = '#fee2e2';
                fbEl.style.color = '#b91c1c';
                fbEl.innerText = msg;
            };

            const showAuthSuccess = (msg: string) => {
                if (!fbEl) return;
                fbEl.style.display = 'block';
                fbEl.style.background = '#dcfce7';
                fbEl.style.color = '#166534';
                fbEl.innerText = msg;
            };

            if (fbEl) fbEl.style.display = 'none';

            const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailVal);
            if (!(this.loginModalMode === 'change_password' && AuthClient.isLoggedIn()) && !emailOk) {
                showAuthError('Informe um endereço de e-mail válido.');
                return;
            }

            submitBtn.disabled = true;
            try {
                let loggedUser;
                if (this.loginModalMode === 'change_password') {
                    if (!newPassVal || newPassVal.length < 6) {
                        throw new Error('A nova senha deve ter no mínimo 6 caracteres (8 para Administrador).');
                    }
                    if (newPassVal !== confirmPassVal) {
                        throw new Error('A confirmação da nova senha não confere.');
                    }
                    if (AuthClient.isLoggedIn()) {
                        loggedUser = await AuthClient.changePassword(passVal, newPassVal);
                    } else {
                        loggedUser = await AuthClient.changePasswordDirect(emailVal, passVal, newPassVal);
                    }
                    if (this.els.loginPass) (this.els.loginPass as HTMLInputElement).value = '';
                    if (this.els.loginNewPass) (this.els.loginNewPass as HTMLInputElement).value = '';
                    if (this.els.loginConfirmPass) (this.els.loginConfirmPass as HTMLInputElement).value = '';
                    showAuthSuccess('Senha atualizada com sucesso!');
                    setTimeout(() => {
                        if (this.els.modalLogin) (this.els.modalLogin as HTMLElement).style.display = 'none';
                        this.landOnPresentationDashboard();
                    }, 500);
                    return;
                } else if (this.loginModalMode === 'register') {
                    if (nameVal.length < 2) {
                        throw new Error('Informe seu nome completo.');
                    }
                    if (passVal.length < 6) {
                        throw new Error('A senha deve ter no mínimo 6 caracteres.');
                    }
                    loggedUser = await AuthClient.register(emailVal, nameVal, passVal);
                    if (voucherVal) {
                        loggedUser = await AuthClient.redeemVoucher(voucherVal);
                    }
                } else {
                    if (!passVal) {
                        throw new Error('Informe sua senha.');
                    }
                    loggedUser = await AuthClient.login(emailVal, passVal);
                    if (voucherVal && !loggedUser.hasPaidAccess) {
                        loggedUser = await AuthClient.redeemVoucher(voucherVal);
                    }
                }

                if (this.els.loginPass) (this.els.loginPass as HTMLInputElement).value = '';
                (this.els.modalLogin as HTMLElement).style.display = 'none';
                this.landOnPresentationDashboard();
            } catch (err: any) {
                showAuthError(String(err?.message || err || 'Não foi possível entrar.'));
            } finally {
                submitBtn.disabled = false;
            }
        };

        if (this.els.formLoginModal) {
            (this.els.formLoginModal as HTMLFormElement).onsubmit = handleLoginFormSubmit;
        } else if (this.els.btnSubmitLogin) {
            this.els.btnSubmitLogin.onclick = handleLoginFormSubmit;
        }


        if (this.els.closeDemoBlocked && this.els.modalDemoBlocked) {
            this.els.closeDemoBlocked.onclick = () => {
                (this.els.modalDemoBlocked as HTMLElement).style.display = 'none';
            };
        }
        if (this.els.demoBlockedContinueBtn && this.els.modalDemoBlocked) {
            this.els.demoBlockedContinueBtn.onclick = () => {
                (this.els.modalDemoBlocked as HTMLElement).style.display = 'none';
            };
        }
        if (this.els.demoBlockedLoginBtn) {
            this.els.demoBlockedLoginBtn.onclick = () => {
                if (this.els.modalDemoBlocked) (this.els.modalDemoBlocked as HTMLElement).style.display = 'none';
                this.openLoginModal();
            };
        }

        if (this.els.closePartnerLead && this.els.modalPartnerLead) {
            this.els.closePartnerLead.onclick = () => {
                (this.els.modalPartnerLead as HTMLElement).style.display = 'none';
            };
        }
        if (this.els.formPartnerLead) {
            this.els.formPartnerLead.onsubmit = (e: Event) => {
                e.preventDefault();
                const name = (this.els.partnerName as HTMLInputElement | null)?.value?.trim() || '';
                const email = (this.els.partnerEmail as HTMLInputElement | null)?.value?.trim() || '';
                const phone = (this.els.partnerPhone as HTMLInputElement | null)?.value?.trim() || '';
                const notes = (this.els.partnerNotes as HTMLInputElement | null)?.value?.trim() || '';
                if (!name || !email) return;
                const category = this.activePartnerCategory === 'careers' ? 'careers' : 'affiliate';
                LetraAlfaPortalUI.saveMarketingLead({ category, name, email, phone, notes });
                if (this.els.partnerLeadFeedback) {
                    (this.els.partnerLeadFeedback as HTMLElement).style.display = 'block';
                    (this.els.partnerLeadFeedback as HTMLElement).innerHTML =
                        `<i class="fas fa-check-circle"></i> Cadastro recebido para <strong>${this.escapeFeedbackHtml(email)}</strong>! Nossa equipe do Grupo Letra Alfa entrará em contato.`;
                }
                (this.els.formPartnerLead as HTMLFormElement).reset();
            };
        }

        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
            const isInsideInteractiveModal = (target: EventTarget | null): boolean => {
                const el = target as HTMLElement | null;
                return Boolean(el?.closest?.('#modal-login, #modal-partner-lead'));
            };
            document.addEventListener('keydown', (e: KeyboardEvent) => {
                if (isInsideInteractiveModal(e.target)) return;
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                    if (this.state.view === 'step2' || this.state.view === 'home') {
                        e.preventDefault();
                        this.save();
                    }
                    return;
                }
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
                    if (!this.demoMode && !this.canExportOrPrintPaidWork()) {
                        e.preventDefault();
                        this.showDemoBlockedModal(
                            !this.isPaidAutonomousWorkCompleted()
                                ? 'No pacote pago, a impressão só é liberada após os agentes concluírem o trabalho completo e você salvá-lo integralmente.'
                                : 'Clique em "Salvar Trabalho Completo (Liberar Impressão)" antes de imprimir ou exportar.'
                        );
                    }
                }
            });
        }
    }

    private updatePreviewScale(delta: number) {
        this.editorZoomManual = true;
        let newZoom = this.state.previewZoom + delta;
        newZoom = Math.max(0.3, Math.min(1.5, newZoom)); // Limites de Zoom
        this.state.previewZoom = newZoom;
        
        this.syncPreviewStageScale();
        if (this.els.pvZoomLevel) {
            this.els.pvZoomLevel.innerText = `${Math.round(newZoom * 100)}%`;
        }
    }

    private syncPreviewStageScale(sheetCount?: number) {
        const baseZoom = typeof this.state.previewZoom === 'number' && this.state.previewZoom > 0 ? this.state.previewZoom : 0.8;
        const previewEl = this.els.edPreviewA4 as HTMLElement | null;
        const stageEl = this.els.edPreviewStage as HTMLElement | null;
        const boxEl = (this.els.edPreviewBox || previewEl?.closest?.('.ed-preview-box')) as HTMLElement | null;

        const measuredW = previewEl && typeof previewEl.offsetWidth === 'number' && previewEl.offsetWidth > 0 ? previewEl.offsetWidth : 0;
        const measuredH = previewEl && typeof previewEl.offsetHeight === 'number' && previewEl.offsetHeight > 0 ? previewEl.offsetHeight : 0;
        const boxW = boxEl && typeof boxEl.clientWidth === 'number' ? boxEl.clientWidth : 0;

        let zoom = baseZoom;
        if (!this.editorZoomManual && boxW > 60 && measuredW > 0) {
            const availW = Math.max(200, boxW - 36);
            const fitZoom = Math.max(0.3, Math.min(1.0, availW / measuredW));
            zoom = Math.min(baseZoom, fitZoom);
            if (this.els.pvZoomLevel) {
                this.els.pvZoomLevel.innerText = `${Math.round(zoom * 100)}%`;
            }
        }

        if (previewEl && previewEl.style) {
            previewEl.style.transformOrigin = 'top left';
            previewEl.style.transform = `scale(${zoom})`;
        }
        if (stageEl && stageEl.style) {
            const count = typeof sheetCount === 'number' && sheetCount > 0
                ? sheetCount
                : (typeof previewEl?.querySelectorAll === 'function' ? previewEl.querySelectorAll('.ed-a4-sheet-wrap').length : 1) || 1;
            stageEl.style.width = measuredW > 0 ? `${Math.round(measuredW * zoom)}px` : `calc(210mm * ${zoom})`;
            stageEl.style.height = measuredH > 0
                ? `${Math.round(measuredH * zoom)}px`
                : `calc((${count} * 297mm + ${Math.max(0, count - 1)} * 24px + ${count * 22}px) * ${zoom})`;
        }
    }

    private toggleFullscreen() {
        this.state.previewFullscreen = !this.state.previewFullscreen;
        if(this.els.edRightCol) {
            if(this.state.previewFullscreen) {
                this.els.edRightCol.classList.add('fullscreen');
                this.els.pvFullscreen.innerHTML = '<i class="fas fa-compress"></i>';
            } else {
                this.els.edRightCol.classList.remove('fullscreen');
                this.els.pvFullscreen.innerHTML = '<i class="fas fa-expand"></i>';
            }
        }
    }

    private navigateSection(direction: number) {
        const root: Document | Element = (this.els.edNavList as Element) || document;
        const allItems = Array.from(root.querySelectorAll('.nav-item')) as HTMLElement[];
        const activeItem = root.querySelector('.nav-item.active') as HTMLElement | null;
        
        if (allItems.length > 0) {
            const currentIndex = activeItem ? allItems.indexOf(activeItem) : 0;
            let nextIndex = currentIndex + direction;
            
            if (nextIndex < 0) nextIndex = 0;
            if (nextIndex >= allItems.length) nextIndex = allItems.length - 1;

            if (nextIndex !== currentIndex || !activeItem) {
                const targetEl = allItems[nextIndex];
                const sec = targetEl?.getAttribute('data-section');
                if (sec) {
                    this.state.currentSection = sec;
                    this.renderEditorSidebar();
                    this.syncEditorUI();
                } else {
                    targetEl?.click?.();
                }
            }
        }
    }

    private lastTemplatePdfBase64: string = '';
    private lastTemplateFileName: string = '';

    private openStructureManager() {
        if (!this.demoMode && !this.isPaidAutonomousWorkCompleted()) {
            this.showDemoBlockedModal('A inserção de páginas extras e ajustes de estrutura só é liberada após os agentes escritores concluírem 100% do trabalho na Fase 3.');
            return;
        }
        if(!this.els.modalStructure || !this.els.strListContainer) return;

        // 0. Perfis normativos ABNT e Padrão de Citação (NBR 14724 / NBR 6022 / NBR 15287 / NBR 10520:2023)
        const activeProfile = normalizeAbntDocumentProfile(this.state.documentProfile);
        const activeCitationStyle = normalizeAbntCitationStyle(this.state.citationStyle);
        const profileMeta = getProfileMetadata(activeProfile);
        this.state.documentProfile = activeProfile;
        this.state.citationStyle = activeCitationStyle;

        const selProfile = document.getElementById('sel-abnt-profile') as HTMLSelectElement | null;
        const selCitation = document.getElementById('sel-citation-style') as HTMLSelectElement | null;
        if (selProfile) {
            selProfile.value = activeProfile;
            selProfile.onchange = () => {
                const nextProfile = normalizeAbntDocumentProfile(selProfile.value);
                this.state.documentProfile = nextProfile;
                const mandatory = getMandatorySectionsForProfile(nextProfile);
                const extras = this.state.activeStructure.filter(
                    (sec) => ABNT_OPTIONAL_PRE_TEXTUAL.includes(sec) || ABNT_OPTIONAL_POST_TEXTUAL.includes(sec) || !ABNT_ALL_KNOWN_SECTIONS.includes(sec)
                );
                const nextStructure = orderStructureByAbnt([...mandatory, ...extras]);
                this.state.activeStructure = nextStructure;
                if (!nextStructure.includes(this.state.currentSection) && ABNT_ALL_KNOWN_SECTIONS.includes(this.state.currentSection)) {
                    this.state.currentSection = nextStructure[0] || (nextProfile === 'artigo_nbr6022' ? 'Autores' : 'Capa');
                }
                this.save();
                this.renderEditorSidebar();
                this.update();
                this.syncEditorUI();
                this.openStructureManager();
            };
        }
        if (selCitation) {
            selCitation.value = activeCitationStyle;
            selCitation.onchange = () => {
                this.state.citationStyle = normalizeAbntCitationStyle(selCitation.value);
                this.save();
                this.syncEditorUI();
            };
        }

        // 1. Popular presets de instituições
        const selPreset = document.getElementById('sel-inst-preset') as HTMLSelectElement | null;
        const btnPreset = document.getElementById('btn-apply-inst-preset') as HTMLButtonElement | null;
        if (selPreset) {
            selPreset.innerHTML = INSTITUTION_STRUCTURE_PRESETS.map((p) =>
                `<option value="${this.escapeFeedbackHtml(p.id)}">${this.escapeFeedbackHtml(p.name)} — ${this.escapeFeedbackHtml(p.institution)}</option>`
            ).join('');
        }
        if (btnPreset && selPreset) {
            btnPreset.onclick = () => {
                const chosen = INSTITUTION_STRUCTURE_PRESETS.find((p) => p.id === selPreset.value);
                if (!chosen) return;
                if (chosen.profile) {
                    this.state.documentProfile = normalizeAbntDocumentProfile(chosen.profile);
                }
                this.state.activeStructure = orderStructureByAbnt([...chosen.sections]);
                if (!this.state.activeStructure.includes(this.state.currentSection) && ABNT_ALL_KNOWN_SECTIONS.includes(this.state.currentSection)) {
                    this.state.currentSection = this.state.activeStructure[0] || (this.state.documentProfile === 'artigo_nbr6022' ? 'Autores' : 'Capa');
                }
                if (chosen.institution && !this.state.editorContent['meta_institution']) {
                    this.state.editorContent['meta_institution'] = chosen.institution;
                }
                if (chosen.headerText && !this.state.editorContent['meta_header_text']) {
                    this.state.editorContent['meta_header_text'] = chosen.headerText;
                }
                if (chosen.natureTemplate && !this.state.editorContent['meta_nature']) {
                    this.state.editorContent['meta_nature'] = chosen.natureTemplate;
                }
                this.save();
                this.renderEditorSidebar();
                this.update();
                this.syncEditorUI();
                this.openStructureManager();
            };
        }

        // 2. Reconhecimento de modelo institucional anexado (.docx, .pdf, .txt) ou colado
        const fileInp = document.getElementById('inp-inst-template-file') as HTMLInputElement | null;
        const txtInp = document.getElementById('inp-inst-template-text') as HTMLTextAreaElement | null;
        const btnAnalyze = document.getElementById('btn-analyze-inst-template') as HTMLButtonElement | null;
        const recResult = document.getElementById('inst-recognition-result') as HTMLElement | null;

        if (fileInp) {
            fileInp.onchange = async () => {
                const file = fileInp.files?.[0];
                if (!file) return;
                try {
                    const extracted = await extractTextFromUploadedTemplateFile(file);
                    this.lastTemplateFileName = file.name;
                    this.lastTemplatePdfBase64 = extracted.pdfBase64 || '';
                    if (txtInp) txtInp.value = extracted.rawText;
                    if (recResult) {
                        recResult.style.display = 'block';
                        recResult.innerHTML = `<i class="fas fa-file-circle-check"></i> Arquivo <strong>${this.escapeFeedbackHtml(file.name)}</strong> carregado (${extracted.rawText.length.toLocaleString('pt-BR')} caracteres lidos). Clique em <strong>Reconhecer Estrutura do Modelo</strong>.`;
                    }
                } catch (err: any) {
                    if (recResult) {
                        recResult.style.display = 'block';
                        recResult.innerHTML = `<i class="fas fa-triangle-exclamation"></i> Não foi possível ler o arquivo selecionado: ${this.escapeFeedbackHtml(String(err?.message || err))}`;
                    }
                }
            };
        }

        if (btnAnalyze) {
            btnAnalyze.onclick = async () => {
                const rawText = (txtInp?.value || '').trim();
                if (!rawText && !this.lastTemplatePdfBase64) {
                    if (recResult) {
                        recResult.style.display = 'block';
                        recResult.innerText = 'Anexe um modelo (.docx, .pdf, .txt) ou cole a estrutura do manual institucional antes de analisar.';
                    }
                    return;
                }
                const origHtml = btnAnalyze.innerHTML;
                btnAnalyze.disabled = true;
                btnAnalyze.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Analisando modelo...';
                try {
                    const recognized = await analyzeInstitutionTemplate({
                        fileName: this.lastTemplateFileName || undefined,
                        rawText,
                        pdfBase64: this.lastTemplatePdfBase64 || undefined,
                        allowAiFallback: !this.demoMode && rawText.length > 80
                    });
                    this.state.activeStructure = orderStructureByAbnt(recognized.recognizedSections);
                    if (recognized.institutionName && !this.state.editorContent['meta_institution']) {
                        this.state.editorContent['meta_institution'] = recognized.institutionName;
                    }
                    if (recognized.headerText && !this.state.editorContent['meta_header_text']) {
                        this.state.editorContent['meta_header_text'] = recognized.headerText;
                    }
                    if (recognized.natureSuggestion && !this.state.editorContent['meta_nature']) {
                        this.state.editorContent['meta_nature'] = recognized.natureSuggestion;
                    }
                    this.save();
                    this.renderEditorSidebar();
                    this.update();
                    this.openStructureManager();

                    const freshRecResult = document.getElementById('inst-recognition-result');
                    if (freshRecResult) {
                        freshRecResult.style.display = 'block';
                        freshRecResult.innerHTML = `
                            <strong><i class="fas fa-check-circle" style="color:#059669;"></i> ${this.escapeFeedbackHtml(recognized.summaryNote)}</strong><br>
                            <span>Estrutura aplicada: ${recognized.recognizedSections.map((s) => this.escapeFeedbackHtml(s)).join(' · ')}</span>
                        `;
                    }
                } catch (err: any) {
                    if (recResult) {
                        recResult.style.display = 'block';
                        recResult.innerText = `Falha no reconhecimento: ${String(err?.message || err)}`;
                    }
                } finally {
                    btnAnalyze.disabled = false;
                    btnAnalyze.innerHTML = origHtml;
                }
            };
        }

        // 3. Lista categorizada (Obrigatórias ABNT | Opcionais Pré-textuais | Pós-textuais | Personalizadas)
        this.els.strListContainer.innerHTML = '';

        const appendGroup = (title: string, sections: readonly string[]) => {
            const header = document.createElement('div');
            header.className = 'str-group-title';
            header.innerText = title;
            this.els.strListContainer.appendChild(header);

            sections.forEach((sec) => {
                const isChecked = this.state.activeStructure.includes(sec);
                const mandatory = isMandatoryAbntSection(sec, activeProfile);
                const item = document.createElement('div');
                item.className = 'str-option';
                item.innerHTML = `
                    <span class="str-label">${this.escapeFeedbackHtml(sec)}${mandatory ? `<span class="str-badge-mandatory">Obrigatório ${this.escapeFeedbackHtml(profileMeta.shortCode)}</span>` : ''}</span>
                    <input type="checkbox" class="str-check" ${isChecked ? 'checked' : ''}>
                `;
                const chk = item.querySelector('input') as HTMLInputElement;
                chk.onchange = () => this.toggleStructureSection(sec, chk.checked);
                this.els.strListContainer.appendChild(item);
            });
        };

        const profileMandatorySections = getMandatorySectionsForProfile(activeProfile);
        appendGroup(`Elementos Pré-textuais Obrigatórios (ABNT ${profileMeta.shortCode})`, profileMandatorySections);
        appendGroup(
            'Elementos Pré-textuais Opcionais / Condicionais (Fase 4)',
            ABNT_ALL_KNOWN_SECTIONS.filter((s) => !profileMandatorySections.includes(s) && !isPostTextualSection(s))
        );
        appendGroup('Elementos Pós-textuais Opcionais (Após Referências)', ABNT_OPTIONAL_POST_TEXTUAL);

        const customSections = this.state.activeStructure.filter(s => !this.possibleSections.includes(s));
        if (customSections.length > 0) {
            const header = document.createElement('div');
            header.className = 'str-group-title';
            header.innerText = 'Páginas da Instituição / Personalizadas';
            this.els.strListContainer.appendChild(header);
            customSections.forEach(sec => {
                const item = document.createElement('div');
                item.className = 'str-option';
                item.style.borderColor = '#a855f7';
                item.innerHTML = `
                    <span class="str-label" style="color:#7e22ce">${this.escapeFeedbackHtml(sec)} (Institucional / Personalizada)</span>
                    <button class="btn-mini-del" style="font-size:1.1rem;" title="Remover página"><i class="fas fa-trash-alt"></i></button>
                `;
                const btn = item.querySelector('button') as HTMLElement;
                btn.onclick = () => { this.toggleStructureSection(sec, false); this.openStructureManager(); };
                this.els.strListContainer.appendChild(item);
            });
        }
        this.els.modalStructure.style.display = 'flex';
    }

    private toggleStructureSection(section: string, active: boolean) {
        if (active) {
            if (!this.state.activeStructure.includes(section)) {
                this.state.activeStructure = orderStructureByAbnt([...this.state.activeStructure, section]);
            }
        } else {
            this.state.activeStructure = this.state.activeStructure.filter(s => s !== section);
        }
        if (!this.demoMode && this.state.paidWorkFinalizedSaved) {
            this.state.paidWorkFinalizedSaved = false;
        }
        this.save();
        this.renderEditorSidebar();
        this.update();
        this.renderEditorWorkflowBanner();
        if (this.state.view === 'step2') {
            this.syncEditorUI();
        }
    }

    private getTextualStructure() {
        const chapters = this.state.sumario ? AcademicEngine.parseChapters(this.state.sumario) : [];
        const intro = chapters.find(ch => ch.title.toUpperCase().includes('INTRODUÇÃO'));
        const conc = chapters.find(ch => ch.title.toUpperCase().includes('CONCLUSÃO') || ch.title.toUpperCase().includes('CONSIDERAÇÕES FINAIS'));
        const devChapters = chapters.filter(ch => {
            const t = ch.title.toUpperCase();
            return !t.includes('INTRODUÇÃO') && !t.includes('CONCLUSÃO') && !t.includes('REFERÊNCIAS') && !t.includes('CONSIDERAÇÕES FINAIS');
        });
        
        return {
            intro: intro ? `${intro.number} ${intro.title}` : null,
            conc: conc ? `${conc.number} ${conc.title}` : null,
            dev: devChapters.map(ch => `${ch.number} ${ch.title}`)
        };
    }

    public setEditorGroupedTab(tab: 'preview' | 'workspace' | 'chat') {
        this.edUngroupTabs = false;
        this.edGroupedTab = tab;
        if (tab === 'preview' || tab === 'chat') {
            this.editorRightTab = tab;
        }
        this.syncWorkspaceChrome();
    }

    public setEditorWorkspaceSubtab(subtab: 'menu' | 'editor') {
        this.edUngroupTabs = false;
        this.edGroupedTab = 'workspace';
        this.edWorkspaceSubtab = subtab;
        this.syncWorkspaceChrome();
    }

    public setEditorUngrouped(ungrouped: boolean) {
        this.edUngroupTabs = ungrouped;
        this.editorZoomManual = false;
        this.syncWorkspaceChrome();
    }

    public syncEditorLayoutMode() {
        const viewEl = this.els.viewEditor as HTMLElement | null;
        const isUngrouped = Boolean(this.edUngroupTabs);
        const groupedTab = this.edGroupedTab || 'preview';
        const subtab = this.edWorkspaceSubtab || 'editor';

        if (viewEl) {
            viewEl.classList.toggle('is-mode-grouped', !isUngrouped);
            viewEl.classList.toggle('is-mode-ungrouped', isUngrouped);
            viewEl.classList.toggle('is-grouped-preview', !isUngrouped && groupedTab === 'preview');
            viewEl.classList.toggle('is-grouped-workspace', !isUngrouped && groupedTab === 'workspace');
            viewEl.classList.toggle('is-grouped-chat', !isUngrouped && groupedTab === 'chat');
            viewEl.classList.toggle('is-subtab-menu', !isUngrouped && groupedTab === 'workspace' && subtab === 'menu');
            viewEl.classList.toggle('is-subtab-editor', !isUngrouped && groupedTab === 'workspace' && subtab === 'editor');
        }

        if (this.els.edUngroupTabsInput) {
            (this.els.edUngroupTabsInput as HTMLInputElement).checked = isUngrouped;
        }
        if (this.els.edMainTabPreview) {
            this.els.edMainTabPreview.classList.toggle('active', !isUngrouped && groupedTab === 'preview');
        }
        if (this.els.edMainTabWorkspace) {
            this.els.edMainTabWorkspace.classList.toggle('active', !isUngrouped && groupedTab === 'workspace');
        }
        if (this.els.edMainTabChat) {
            this.els.edMainTabChat.classList.toggle('active', !isUngrouped && groupedTab === 'chat');
        }
        if (this.els.edSubtabMenu) {
            this.els.edSubtabMenu.classList.toggle('active', subtab === 'menu');
        }
        if (this.els.edSubtabEditor) {
            this.els.edSubtabEditor.classList.toggle('active', subtab === 'editor');
        }

        const effectiveRightPane: 'preview' | 'chat' = isUngrouped
            ? (this.editorRightTab || 'preview')
            : (groupedTab === 'chat' ? 'chat' : 'preview');
        const showPreviewPane = effectiveRightPane === 'preview';

        if (this.els.edTabPreview) this.els.edTabPreview.classList.toggle('active', showPreviewPane);
        if (this.els.edTabChat) this.els.edTabChat.classList.toggle('active', !showPreviewPane);
        if (this.els.edPreviewContainer) {
            this.els.edPreviewContainer.style.display = showPreviewPane ? 'flex' : 'none';
        }
        if (this.els.edTechChatContainer) {
            this.els.edTechChatContainer.style.display = showPreviewPane ? 'none' : 'flex';
        }
        if (!showPreviewPane) {
            EditheJourneyUI.renderEditorTechnicalChat(this);
        }
    }

    private isSectionFilled(section: string): boolean {
        const ec = this.state.editorContent || {};
        if (section === 'Capa') {
            return Boolean(
                (ec['meta_institution'] || '').trim() ||
                (ec['meta_student'] || '').trim() ||
                (ec['meta_title'] || '').trim() ||
                (ec['meta_city'] || '').trim()
            );
        }
        if (section === 'Folha de Rosto') {
            return Boolean(
                (ec['meta_student'] || '').trim() ||
                (ec['meta_title'] || '').trim() ||
                (ec['meta_city'] || '').trim() ||
                (ec['meta_advisor'] || '').trim() ||
                (ec['meta_nature'] || '').trim()
            );
        }
        if (section === 'Ficha Catalográfica') {
            return Boolean(
                (ec['Ficha Catalográfica'] || '').trim() ||
                (ec['meta_cite_name'] || '').trim() ||
                (ec['meta_ficha_cdu'] || '').trim()
            );
        }
        if (section === 'Folha de Aprovação') {
            return Boolean(
                (ec['meta_approval_date'] || '').trim() ||
                (ec['meta_board_1'] || '').trim() ||
                (ec['meta_board_2'] || '').trim() ||
                (ec['meta_board_3'] || '').trim()
            );
        }
        if (section === 'Autores') {
            return Boolean(
                (ec['meta_student'] || '').trim() ||
                (ec['meta_cite_name'] || '').trim() ||
                (ec['meta_bio'] || '').trim()
            );
        }
        if (section === 'Sumário') {
            return Boolean((ec['Sumário'] || this.state.sumario || '').trim());
        }
        if (section === 'Epígrafe') {
            return Boolean((ec['Epígrafe'] || '').trim() || (ec['Epígrafe_Author'] || '').trim());
        }
        if (section.includes('Resumo') || section.includes('Abstract')) {
            return Boolean((ec[section] || '').trim() || (ec[`${section}_keywords`] || '').trim());
        }
        if (section === 'Referências' || section === 'REFERÊNCIAS') {
            return Boolean((ec['Referências'] || ec['REFERÊNCIAS'] || '').trim());
        }
        return Boolean((ec[section] || '').trim());
    }

    private getSectionCategory(section: string): string {
        if (section === 'Sumário') return 'Estrutura · Sumário Automático';
        if (section === 'Referências' || section === 'REFERÊNCIAS') return 'Pós-textual · NBR 6023';
        if (isPostTextualSection(section)) return 'Pós-textual · Documento ABNT';
        if (this.state.activeStructure.includes(section) || this.possibleSections.includes(section)) {
            return 'Pré-textual · Documento ABNT';
        }
        return 'Texto Principal · Desenvolvimento ABNT';
    }

    private getSectionTextForStats(section: string): string {
        const ec = this.state.editorContent || {};
        if (section === 'Capa') {
            return [ec['meta_header_text'], ec['meta_institution'], ec['meta_student'], ec['meta_title'], ec['meta_subtitle'], ec['meta_city'], ec['meta_year']]
                .filter(Boolean).map(v => String(v).trim()).filter(Boolean).join(' ');
        }
        if (section === 'Folha de Rosto') {
            return [ec['meta_student'], ec['meta_title'], ec['meta_subtitle'], ec['meta_advisor'], ec['meta_nature'], ec['meta_city'], ec['meta_year']]
                .filter(Boolean).map(v => String(v).trim()).filter(Boolean).join(' ');
        }
        if (section === 'Ficha Catalográfica') {
            return [ec['meta_cite_name'], ec['meta_ficha_cdu'], ec['meta_ficha_crb'], ec['Ficha Catalográfica']]
                .filter(Boolean).map(v => String(v).trim()).filter(Boolean).join(' ');
        }
        if (section === 'Folha de Aprovação') {
            return [ec['meta_approval_date'], ec['meta_board_1'], ec['meta_board_2'], ec['meta_board_3']]
                .filter(Boolean).map(v => String(v).trim()).filter(Boolean).join(' ');
        }
        if (section === 'Autores') {
            return [ec['meta_student'], ec['meta_cite_name'], ec['meta_bio']]
                .filter(Boolean).map(v => String(v).trim()).filter(Boolean).join(' ');
        }
        if (section === 'Epígrafe') {
            return [ec['Epígrafe'], ec['Epígrafe_Author']]
                .filter(Boolean).map(v => String(v).trim()).filter(Boolean).join(' ');
        }
        if (section === 'Sumário') {
            return String(ec['Sumário'] || this.state.sumario || '');
        }
        if (section.includes('Resumo') || section.includes('Abstract')) {
            return [ec[section], ec[`${section}_keywords`]]
                .filter(Boolean).map(v => String(v).trim()).filter(Boolean).join(' ');
        }
        if (section === 'Referências' || section === 'REFERÊNCIAS') {
            return String(ec['Referências'] || ec['REFERÊNCIAS'] || '');
        }
        return String(ec[section] || '');
    }

    public syncEditorStats() {
        const section = this.state.currentSection || 'Capa';
        const courseText = resolveEffectiveAcademicCourse(this.state) || this.state.course || 'A definir';
        const themeText = this.state.theme || 'A definir no Sumário';

        if (this.els.edContextMeta) {
            this.els.edContextMeta.innerHTML = `
                <span><strong>Curso:</strong> ${this.escapeFeedbackHtml(courseText)}</span>
                <span><strong>Tema:</strong> ${this.escapeFeedbackHtml(themeText)}</span>
            `;
        }
        if (this.els.edSectionCategory) {
            this.els.edSectionCategory.innerText = this.getSectionCategory(section);
        }
        if (this.els.edCurrentTopic) {
            this.els.edCurrentTopic.innerText = section;
        }

        const isFilled = this.isSectionFilled(section);
        if (this.els.edSectionStatusPill) {
            this.els.edSectionStatusPill.classList.toggle('is-done', isFilled);
            this.els.edSectionStatusPill.innerHTML = isFilled
                ? '<i class="fas fa-check-circle"></i><span>Conteúdo preenchido</span>'
                : '<i class="far fa-clock"></i><span>Aguardando preenchimento</span>';
        }

        const rawText = this.getSectionTextForStats(section);
        const trimmed = rawText.trim();
        const chars = trimmed.length === 0 ? 0 : rawText.length;
        const words = trimmed ? trimmed.split(/\s+/).length : 0;

        if (this.els.edStatWords) {
            this.els.edStatWords.innerText = `${chars.toLocaleString('pt-BR')} caracteres`;
        }
        if (this.els.edStatTokens) {
            this.els.edStatTokens.innerText = `${words.toLocaleString('pt-BR')} palavras`;
        }
    }

    private syncEditorUI() {
        if(!this.els.edDynamicArea) return;
        const section = this.state.currentSection;
        const structure = this.getTextualStructure();
        
        if(this.els.edTabsPlaceholder) this.els.edTabsPlaceholder.innerHTML = '';

        this.renderEditorSidebar();

        if (section === 'Capa' || section === 'Folha de Rosto') Templates.renderFormCapa(this);
        else if (section === 'Ficha Catalográfica') Templates.renderFormFichaCatalografica(this);
        else if (section === 'Folha de Aprovação') Templates.renderFormAprovacao(this);
        else if (section === 'Autores') Templates.renderFormAutores(this);
        else if (section.includes('Resumo') || section.includes('Abstract')) Templates.renderFormResumo(this);
        else if (section === 'Epígrafe') Templates.renderFormEpigrafe(this);
        else if (section === 'Dedicatória' || section === 'Agradecimentos' || section === 'Referências') Templates.renderSimplePage(this, section);
        else if (section === 'Sumário') Templates.renderSumarioView(this); 
        else if (section === structure.intro || section === structure.conc || structure.dev.includes(section) || section === 'Desenvolvimento') {
             this.renderTabbedTextEditor(section, structure);
        } else {
             Templates.renderSimplePage(this, section);
        }
        
        if (!this.demoMode && !this.isPaidAutonomousWorkCompleted() && this.els.edDynamicArea) {
            this.els.edDynamicArea.querySelectorAll('input, textarea, select').forEach((el: Element) => {
                const field = el as HTMLInputElement | HTMLTextAreaElement;
                if ('readOnly' in field) field.readOnly = true;
                field.onbeforeinput = (ev: Event) => {
                    ev.preventDefault();
                    this.showDemoBlockedModal('Na versão completa, aguarde os agentes escritores concluírem 100% do trabalho na Fase 3 antes de alterar o texto.');
                };
                field.onpaste = (ev: Event) => {
                    ev.preventDefault();
                    this.showDemoBlockedModal('Aguarde a conclusão integral do trabalho pela IA na Fase 3 antes de editar.');
                };
            });
            this.els.edDynamicArea.querySelectorAll('button').forEach((btn: Element) => {
                const b = btn as HTMLButtonElement;
                if (b.id === 'btn-ai-generate-all' || b.id === 'btn-ai-stop-all') return;
                b.disabled = true;
                b.title = 'Bloqueado até os agentes concluírem 100% do trabalho na Fase 3';
            });
        }

        if ((this.demoMode || (!this.demoMode && this.state.paidWorkFinalizedSaved)) && this.els.edDynamicArea) {
            ['#btn-ai-generate-all', '#btn-ai-write', '[data-refine-action]', '#btn-resumo-ai-generate', '#btn-epigrafe-edithe', '#btn-optional-edithe-help'].forEach((sel) => {
                this.els.edDynamicArea.querySelectorAll(sel).forEach((btn: Element) => {
                    const b = btn as HTMLButtonElement;
                    b.title = this.demoMode
                        ? 'IA desativada no Modo Teste (0 API)'
                        : 'Edithe IA encerrada após salvamento final para impressão';
                });
            });
        }

        this.renderEditorWorkflowBanner();
        this.syncEditorPreview();
        EditheJourneyUI.renderEditorTechnicalChat(this);
        this.syncLateralChatLockState();
    }

    private renderTabbedTextEditor(currentSection: string, structure: any) {
        const isIntro = currentSection === structure.intro;
        const isConc = currentSection === structure.conc;
        const isDev = structure.dev.includes(currentSection) || currentSection === 'Desenvolvimento';

        if(this.els.edTabsPlaceholder) {
            this.els.edTabsPlaceholder.innerHTML = `
                <div class="ws-hub-tabs">
                    <button type="button" class="ws-hub-tab ${isIntro ? 'active' : ''}" id="tab-intro">
                        <i class="fas fa-flag"></i> Introdução
                    </button>
                    <button type="button" class="ws-hub-tab ${isDev ? 'active' : ''}" id="tab-dev">
                        <i class="fas fa-book-open"></i> Desenvolvimento
                    </button>
                    <button type="button" class="ws-hub-tab ${isConc ? 'active' : ''}" id="tab-conc">
                        <i class="fas fa-check-double"></i> Conclusão
                    </button>
                </div>
            `;
            
            if (isDev) {
                const currentIndex = structure.dev.indexOf(currentSection);
                const displayTitle = currentIndex >= 0 ? structure.dev[currentIndex] : (structure.dev[0] || "2. DESENVOLVIMENTO");
                const hasPrev = currentIndex > 0;
                const hasNext = currentIndex < structure.dev.length - 1;

                const subNav = document.createElement('div');
                subNav.className = 'ed-sub-nav';
                subNav.innerHTML = `
                    <button type="button" class="nav-arrow" id="sub-nav-prev" ${!hasPrev ? 'disabled' : ''} title="Capítulo anterior"><i class="fas fa-chevron-left"></i></button>
                    <div class="ed-sub-title">
                        <span class="orange-bar"></span>
                        <span id="sub-nav-title">${this.escapeFeedbackHtml(displayTitle)}</span>
                    </div>
                    <button type="button" class="nav-arrow" id="sub-nav-next" ${!hasNext ? 'disabled' : ''} title="Próximo capítulo"><i class="fas fa-chevron-right"></i></button>
                `;
                this.els.edTabsPlaceholder.appendChild(subNav);

                const btnPrev = subNav.querySelector('#sub-nav-prev') as HTMLButtonElement;
                const btnNext = subNav.querySelector('#sub-nav-next') as HTMLButtonElement;
                
                if(btnPrev) btnPrev.onclick = () => {
                    if(hasPrev) {
                        this.state.currentSection = structure.dev[currentIndex - 1];
                        this.renderEditorSidebar();
                        this.syncEditorUI();
                    }
                };
                if(btnNext) btnNext.onclick = () => {
                     if(hasNext) {
                        this.state.currentSection = structure.dev[currentIndex + 1];
                        this.renderEditorSidebar();
                        this.syncEditorUI();
                     }
                };
            }

            const tabIntro = document.getElementById('tab-intro');
            const tabDev = document.getElementById('tab-dev');
            const tabConc = document.getElementById('tab-conc');

            if(tabIntro) tabIntro.onclick = () => {
                if(structure.intro) {
                    this.state.currentSection = structure.intro;
                    this.renderEditorSidebar();
                    this.syncEditorUI();
                }
            };
            if(tabDev) tabDev.onclick = () => {
                const target = structure.dev.length > 0 ? structure.dev[0] : 'Desenvolvimento';
                this.state.currentSection = target;
                this.renderEditorSidebar();
                this.syncEditorUI();
            };
            if(tabConc) tabConc.onclick = () => {
                if(structure.conc) {
                    this.state.currentSection = structure.conc;
                    this.renderEditorSidebar();
                    this.syncEditorUI();
                }
            };
        }

        const content = this.state.editorContent[currentSection] || "";
        const activeFont = this.state.docFont || 'Arial';
        const sectionBudget = AcademicEngine.getSectionMplBudget(
            currentSection,
            this.state.sumario || '',
            this.state.pages || 22,
            activeFont
        );
        const sectionTargetPages = sectionBudget.targetPages;
        const sectionTargetChars = sectionBudget.targetChars;
        const activeResumos = ['Resumo (Vernáculo)', 'Abstract (Inglês)'].filter((s) => this.state.activeStructure.includes(s));
        const orderedTextual = AcademicEngine.getOrderedTextualSections(this.state.sumario || '').all;
        const allGenQueue = [...orderedTextual, ...activeResumos];
        const pendingSectionsCount = allGenQueue.filter((sec) => {
            if (sec === 'Resumo (Vernáculo)' || sec === 'Abstract (Inglês)') {
                const body = String(this.state.editorContent[sec] || '').trim();
                const keys = String(this.state.editorContent[`${sec}_keywords`] || '').trim();
                return !(body.length >= 450 && /[.!?"”)\]]$/.test(body) && keys.length >= 4);
            }
            const b = AcademicEngine.getSectionMplBudget(sec, this.state.sumario || '', this.state.pages || 22, activeFont);
            return !AcademicEngine.isSectionTextSubstantial(this.state.editorContent[sec] || '', b.targetChars);
        }).length;

        this.els.edDynamicArea.innerHTML = `
            <div class="ed-paper-card">
                <div class="ed-paper-head">
                    <div class="ed-paper-head-info">
                        <div class="ed-paper-head-title">
                            <i class="fas fa-pen-nib" style="color:var(--g-accent); font-size:0.95rem;"></i>
                            <span>${this.escapeFeedbackHtml(currentSection)}</span>
                        </div>
                        <div class="ed-paper-head-sub">Redação acadêmica assistida · Padrão ABNT · Meta MPL: ${sectionTargetPages} pág(s) (~${sectionTargetChars.toLocaleString('pt-BR')} caracteres)</div>
                    </div>
                    <div class="ed-ai-actions">
                        <button type="button" id="btn-ai-generate-all" class="ed-ai-btn ed-ai-btn-all" ${this.fullGenerationBusy ? 'disabled' : ''}>
                            <i class="fas ${this.fullGenerationBusy ? 'fa-spinner fa-spin' : 'fa-layer-group'}"></i>
                            ${this.fullGenerationBusy ? 'Gerando Parte Textual...' : `Gerar Todo o Texto (1 Ordem${pendingSectionsCount < allGenQueue.length && pendingSectionsCount > 0 ? ` · ${pendingSectionsCount} pendentes` : ''})`}
                        </button>
                        <button type="button" id="btn-ai-write" class="ed-ai-btn ed-ai-btn-sec" ${this.fullGenerationBusy ? 'disabled' : ''}>
                            <i class="fas fa-wand-magic-sparkles"></i> Gerar só esta seção
                        </button>
                        <button type="button" id="btn-ai-stop-all" class="ed-ai-btn ed-ai-btn-stop" style="display:${this.fullGenerationBusy ? 'inline-flex' : 'none'};">
                            <i class="fas fa-stop"></i> Parar
                        </button>
                    </div>
                </div>
                <div id="ed-ai-progress" class="ed-ai-progress-box" style="display:${this.fullGenerationBusy ? 'flex' : 'none'};">
                    <div id="ed-ai-progress-text">${this.escapeFeedbackHtml(this.fullGenerationProgressText || 'Preparando fila automática...')}</div>
                    <div class="ed-ai-progress-track"><div id="ed-ai-progress-bar" class="ed-ai-progress-bar" style="width:${this.fullGenerationPercent}%;"></div></div>
                </div>
                <div id="ed-ai-feedback" class="eh-inline-alert" style="display:none; margin-top:0;"></div>
                ${EditorQualityToolsUI.getInlineToolbarHtml(this, currentSection)}
                <div class="ed-form-box" style="flex:1;">
                    <textarea class="ed-textarea" id="ed-textarea" placeholder="Redija o conteúdo desta seção aqui..." style="font-family:${activeFont};">${this.escapeFeedbackHtml(content)}</textarea>
                </div>
            </div>`;
        const textarea = document.getElementById('ed-textarea') as HTMLTextAreaElement;
        const aiFeedbackEl = document.getElementById('ed-ai-feedback') as HTMLElement | null;
        EditorQualityToolsUI.bindInlineToolbar(this, currentSection, textarea);
        if(textarea) {
            textarea.oninput = (e: any) => {
                const prevText = String(this.state.editorContent[currentSection] || '');
                const nextText = String(e.target.value || '');
                if (prevText.trim() && Math.abs(nextText.length - prevText.length) >= 40) {
                    recordSectionSnapshot(this.state, currentSection, prevText, 'Antes de edição manual extensa');
                }
                this.state.editorContent[currentSection] = nextText;
                if (!this.demoMode && this.state.paidWorkFinalizedSaved) {
                    this.state.paidWorkFinalizedSaved = false;
                    this.renderEditorWorkflowBanner();
                }
                if (this.sectionSnapshotTimer) clearTimeout(this.sectionSnapshotTimer);
                this.sectionSnapshotTimer = setTimeout(() => {
                    if (String(this.state.editorContent[currentSection] || '').trim()) {
                        recordSectionSnapshot(this.state, currentSection, this.state.editorContent[currentSection], 'Checkpoint automático de escrita');
                        this.save();
                    }
                }, 2500);
                (this.sectionSnapshotTimer as any)?.unref?.();
                this.save();
                this.syncEditorPreview();
                this.renderEditorSidebar();
            };
        }

        const btnAiWrite = document.getElementById('btn-ai-write') as HTMLButtonElement | null;
        const btnAiAll = document.getElementById('btn-ai-generate-all') as HTMLButtonElement | null;
        const btnAiStop = document.getElementById('btn-ai-stop-all') as HTMLButtonElement | null;
        const progressBox = document.getElementById('ed-ai-progress') as HTMLElement | null;
        const progressTextEl = document.getElementById('ed-ai-progress-text') as HTMLElement | null;
        const progressBarEl = document.getElementById('ed-ai-progress-bar') as HTMLElement | null;

        const showAiMsg = (msg: string) => {
            if (aiFeedbackEl) {
                aiFeedbackEl.innerText = msg;
                aiFeedbackEl.style.display = 'block';
            }
        };

        if (btnAiStop) {
            btnAiStop.onclick = () => {
                if (this.fullGenerationSignal) {
                    this.fullGenerationSignal.aborted = true;
                    btnAiStop.disabled = true;
                    if (progressTextEl) progressTextEl.innerText = 'Interrompendo após concluir a seção atual (o texto já criado foi salvo)...';
                }
            };
        }

        if (btnAiAll) {
            btnAiAll.onclick = async () => {
                if (this.demoMode) {
                    this.showDemoBlockedModal('A geração integral com IA real usa API e está bloqueada no Modo Teste (0 API). Você pode editar manualmente, salvar e exportar PDF/DOCX normalmente.');
                    return;
                }
                if (this.state.paidWorkFinalizedSaved) {
                    this.showDemoBlockedModal('O trabalho completo já foi salvo para impressão. Novas gerações por IA foram encerradas.');
                    return;
                }
                if (this.fullGenerationBusy) return;
                if (aiFeedbackEl) aiFeedbackEl.style.display = 'none';
                const effectiveCourse = resolveEffectiveAcademicCourse(this.state) || this.state.course;
                if (!effectiveCourse || !effectiveCourse.trim()) {
                    showAiMsg("Defina o curso na etapa de Sumário antes de gerar a parte textual.");
                    return;
                }

                this.fullGenerationBusy = true;
                this.fullGenerationSignal = { aborted: false };
                this.fullGenerationPercent = 0;
                this.fullGenerationProgressText = 'Iniciando geração contínua (Texto Principal + Resumo e Abstract · pulando seções completas)...';

                btnAiAll.disabled = true;
                btnAiAll.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Gerando Parte Textual...';
                if (btnAiWrite) btnAiWrite.disabled = true;
                if (btnAiStop) {
                    btnAiStop.disabled = false;
                    btnAiStop.style.display = 'inline-flex';
                }
                if (progressBox) progressBox.style.display = 'flex';
                if (progressTextEl) progressTextEl.innerText = this.fullGenerationProgressText;
                if (progressBarEl) progressBarEl.style.width = '0%';

                try {
                    const orchestrator = new Orchestrator();
                    const summaryResult = await orchestrator.generateFullTextualBody({
                        course: effectiveCourse,
                        totalPages: this.state.pages || 22,
                        sumario: this.state.sumario || '',
                        theme: this.state.theme,
                        docFont: this.state.docFont,
                        matriz: this.state.matrizAtiva,
                        editorContent: this.state.editorContent,
                        activeStructure: this.state.activeStructure,
                        documentProfile: normalizeAbntDocumentProfile(this.state.documentProfile),
                        citationStyle: normalizeAbntCitationStyle(this.state.citationStyle),
                        includeResumoAndAbstract: true,
                        skipSubstantialExisting: true,
                        signal: this.fullGenerationSignal,
                        onProgress: (ev) => {
                            const pct = Math.min(100, Math.round(((ev.index + (ev.status === 'done' || ev.status === 'skipped' ? 1 : 0.35)) / Math.max(1, ev.total)) * 100));
                            this.fullGenerationPercent = pct;
                            if (ev.status === 'skipped') {
                                this.fullGenerationProgressText = `[${ev.index + 1}/${ev.total}] Pulando "${ev.section}" (já preenchida — usando apenas como contexto · 0 tokens gastos).`;
                            } else if (ev.status === 'generating') {
                                this.fullGenerationProgressText = `[${ev.index + 1}/${ev.total}] Redigindo "${ev.section}" (Meta MPL: ${ev.targetPages} pág · ~${ev.targetChars.toLocaleString('pt-BR')} chars)...`;
                            } else if (ev.status === 'done' && ev.content) {
                                const prevContent = String(this.state.editorContent[ev.section] || '');
                                if (prevContent.trim()) {
                                    recordSectionSnapshot(this.state, ev.section, prevContent, 'Antes de geração integral IA');
                                }
                                this.state.editorContent[ev.section] = ev.content;
                                if (ev.keywords) {
                                    this.state.editorContent[`${ev.section}_keywords`] = ev.keywords;
                                }
                                recordSectionSnapshot(this.state, ev.section, ev.content, 'Gerado pela IA (Parte Textual)');
                                this.save();
                                if (this.state.currentSection === ev.section) {
                                    const activeTa = document.getElementById('ed-textarea') as HTMLTextAreaElement | null;
                                    if (activeTa) activeTa.value = ev.content;
                                    this.syncEditorPreview();
                                }
                                this.renderEditorSidebar();
                                this.fullGenerationProgressText = `[${ev.index + 1}/${ev.total}] Concluído: "${ev.section}" (${ev.content.length.toLocaleString('pt-BR')} caracteres).`;
                            }

                            const liveBox = document.getElementById('ed-ai-progress');
                            const liveTxt = document.getElementById('ed-ai-progress-text');
                            const liveBar = document.getElementById('ed-ai-progress-bar') as HTMLElement | null;
                            if (liveBox) liveBox.style.display = 'flex';
                            if (liveTxt) liveTxt.innerText = this.fullGenerationProgressText;
                            if (liveBar) liveBar.style.width = `${pct}%`;
                        }
                    });

                    let finalSummaryMsg = '';
                    if (summaryResult.errorMessage) {
                        finalSummaryMsg = `Geração interrompida em "${summaryResult.failedSection}": ${summaryResult.errorMessage} (${summaryResult.generated} seção(ões) salva(s)).`;
                    } else if (summaryResult.aborted) {
                        finalSummaryMsg = `Geração pausada pelo usuário. ${summaryResult.generated} seção(ões) gerada(s) e ${summaryResult.skipped} preservada(s).`;
                    } else {
                        this.state.paidFullWorkCompleted = true;
                        this.save();
                        finalSummaryMsg = summaryResult.generated === 0
                            ? `Todas as ${summaryResult.total} seções textuais concluídas e entregues à Edithe! Você já pode ajustar textos/páginas extras e clicar em "Salvar Trabalho Completo" para imprimir.`
                            : `Trabalho completo concluído pela IA! ${summaryResult.generated} seção(ões) gerada(s) e entregue(s) à Edithe. Revise ou insira páginas extras e clique em "Salvar Trabalho Completo" para liberar PDF/DOCX.`;
                    }
                    this.fullGenerationBusy = false;
                    this.fullGenerationSignal = null;
                    this.syncEditorUI();
                    const freshFeedback = document.getElementById('ed-ai-feedback') as HTMLElement | null;
                    if (freshFeedback && finalSummaryMsg) {
                        freshFeedback.innerText = finalSummaryMsg;
                        freshFeedback.style.display = 'block';
                    }
                } catch (e: any) {
                    console.error("Erro na geração integral:", e);
                    this.fullGenerationBusy = false;
                    this.fullGenerationSignal = null;
                    showAiMsg(String(e?.message || e || "Ocorreu um erro durante a geração integral do texto."));
                } finally {
                    this.fullGenerationBusy = false;
                    this.fullGenerationSignal = null;
                    const endBtnAll = document.getElementById('btn-ai-generate-all') as HTMLButtonElement | null;
                    const endBtnOne = document.getElementById('btn-ai-write') as HTMLButtonElement | null;
                    const endBtnStop = document.getElementById('btn-ai-stop-all') as HTMLButtonElement | null;
                    const endProgress = document.getElementById('ed-ai-progress') as HTMLElement | null;
                    if (endBtnAll) {
                        endBtnAll.disabled = false;
                        endBtnAll.innerHTML = '<i class="fas fa-layer-group"></i> Gerar Todo o Texto (1 Ordem)';
                    }
                    if (endBtnOne) endBtnOne.disabled = false;
                    if (endBtnStop) endBtnStop.style.display = 'none';
                    if (endProgress) endProgress.style.display = 'none';
                }
            };
        }

        if (btnAiWrite) {
            btnAiWrite.onclick = async () => {
                if (this.demoMode) {
                    this.showDemoBlockedModal('A geração de capítulos com IA real usa API e está bloqueada no Modo Teste (0 API). Você pode editar manualmente, salvar e exportar PDF/DOCX normalmente.');
                    return;
                }
                if (!this.isPaidAutonomousWorkCompleted()) {
                    this.showDemoBlockedModal('Na versão completa, aguarde a geração integral autônoma em "Gerar Todo o Texto (1 Ordem)" antes de gerar seções individuais.');
                    return;
                }
                if (this.state.paidWorkFinalizedSaved) {
                    this.showDemoBlockedModal('O trabalho completo já foi salvo para impressão. Novas gerações por IA foram encerradas.');
                    return;
                }
                if (aiFeedbackEl) aiFeedbackEl.style.display = 'none';
                const effectiveCourse = resolveEffectiveAcademicCourse(this.state) || this.state.course;
                if (!effectiveCourse || !effectiveCourse.trim()) {
                    showAiMsg("Defina o curso na etapa de Sumário antes de gerar texto com IA.");
                    return;
                }
                const originalHtml = btnAiWrite.innerHTML;
                btnAiWrite.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Escrevendo com IA...';
                btnAiWrite.disabled = true;

                try {
                    const orchestrator = new Orchestrator();
                    const result = await orchestrator.generateSection(
                        currentSection,
                        effectiveCourse,
                        this.state.pages || 22,
                        {
                            theme: this.state.theme,
                            docFont: this.state.docFont,
                            matriz: this.state.matrizAtiva,
                            editorContent: this.state.editorContent,
                            sumario: this.state.sumario,
                            documentProfile: normalizeAbntDocumentProfile(this.state.documentProfile),
                            citationStyle: normalizeAbntCitationStyle(this.state.citationStyle)
                        }
                    );
                    if (result && result.success && result.content) {
                        const existingVal = textarea ? textarea.value : (this.state.editorContent[currentSection] || '');
                        if (existingVal.trim()) {
                            recordSectionSnapshot(this.state, currentSection, existingVal, 'Antes de gerar seção com IA');
                        }
                        const hadCompleteText = AcademicEngine.isSectionTextSubstantial(existingVal, sectionTargetChars);
                        const newContent = hadCompleteText
                            ? existingVal.trim() + '\n\n' + result.content
                            : result.content;
                        if (textarea) textarea.value = newContent;
                        this.state.editorContent[currentSection] = newContent;
                        recordSectionSnapshot(this.state, currentSection, newContent, 'Gerado por seção com IA');
                        this.save();
                        this.syncEditorPreview();
                        this.renderEditorSidebar();
                        EditorQualityToolsUI.bindInlineToolbar(this, currentSection, textarea);
                    } else {
                        showAiMsg("Não foi possível gerar texto para esta seção no momento.");
                    }
                } catch (e: any) {
                    console.error("Erro na geração com IA:", e);
                    showAiMsg(String(e?.message || e || "Ocorreu um erro ao gerar o texto com IA."));
                } finally {
                    btnAiWrite.innerHTML = originalHtml;
                    btnAiWrite.disabled = false;
                }
            };
        }
    }

    private buildA4SheetHtml(params: {
        sheetIndex: number;
        totalSheets: number;
        pageNumber: number | null;
        activeFont: string;
        bodyHtml: string;
        captionRight?: string;
    }): string {
        const rightLabel = params.captionRight
            || (params.pageNumber !== null ? `Pág. ABNT ${params.pageNumber}` : 'Elemento pré-textual');
        return `
            <div class="ed-a4-sheet-wrap" data-sheet-index="${params.sheetIndex}">
                <div class="ed-a4-sheet-caption">
                    <span>Folha ${params.sheetIndex + 1} de ${params.totalSheets}</span>
                    <span>${this.escapeFeedbackHtml(rightLabel)}</span>
                </div>
                <article class="ws-a4 ed-a4-sheet" style="font-family:${params.activeFont};">
                    ${params.pageNumber !== null ? `<div class="ed-a4-page-num" style="font-family:${params.activeFont};">${params.pageNumber}</div>` : ''}
                    <div class="ed-a4-sheet-body" style="font-family:${params.activeFont}; color:#000;">
                        ${params.bodyHtml}
                    </div>
                </article>
            </div>
        `;
    }

    private rebalancePaginatedSheetsInDom(activeFont: string, startPageNumber: number | null, isRef: boolean) {
        const container = this.els.edPreviewA4 as HTMLElement | null;
        if (!container || typeof container.querySelectorAll !== 'function' || typeof document === 'undefined' || typeof document.createElement !== 'function') {
            return;
        }

        const getWraps = () => Array.from(container.querySelectorAll('.ed-a4-sheet-wrap')) as HTMLElement[];
        let guard = 0;
        const MAX_STEPS = 48;

        while (guard < MAX_STEPS) {
            guard++;
            const wraps = getWraps();
            let overflowIdx = -1;
            for (let i = 0; i < wraps.length; i++) {
                const body = wraps[i].querySelector('.ed-a4-sheet-body') as HTMLElement | null;
                if (body && body.clientHeight > 50 && body.scrollHeight > body.clientHeight + 2) {
                    overflowIdx = i;
                    break;
                }
            }
            if (overflowIdx === -1) break;

            const currentWrap = wraps[overflowIdx];
            const currentBody = currentWrap.querySelector('.ed-a4-sheet-body') as HTMLElement | null;
            if (!currentBody) break;

            const paragraphs = Array.from(currentBody.querySelectorAll('.ed-a4-p')) as HTMLElement[];
            if (paragraphs.length === 0) break;

            let nextWrap = wraps[overflowIdx + 1] as HTMLElement | undefined;
            if (!nextWrap) {
                const holder = document.createElement('div');
                holder.innerHTML = this.buildA4SheetHtml({
                    sheetIndex: wraps.length,
                    totalSheets: wraps.length + 1,
                    pageNumber: startPageNumber !== null ? startPageNumber + wraps.length : null,
                    activeFont,
                    bodyHtml: ''
                }).trim();
                const created = holder.firstElementChild as HTMLElement | null;
                if (!created) break;
                container.appendChild(created);
                nextWrap = created;
            }
            const nextBody = nextWrap.querySelector('.ed-a4-sheet-body') as HTMLElement | null;
            if (!nextBody) break;

            const lastP = paragraphs[paragraphs.length - 1];
            const lastClass = lastP.className || 'ed-a4-p';
            const lastStyle = lastP.getAttribute('style') || `font-family:${activeFont};${isRef ? 'text-align:left;line-height:1.3;' : ''}`;
            const lastRole = lastP.getAttribute('data-abnt-role') || 'body';

            if (paragraphs.length > 1) {
                const movedText = lastP.textContent || '';
                lastP.remove();
                if (currentBody.scrollHeight <= currentBody.clientHeight + 2 || paragraphs.length > 1) {
                    const newP = document.createElement('p');
                    newP.className = lastClass;
                    newP.setAttribute('style', lastStyle);
                    newP.setAttribute('data-abnt-role', lastRole);
                    newP.textContent = movedText;
                    nextBody.insertBefore(newP, nextBody.firstChild);
                    continue;
                }
            }

            // Se ainda há apenas 1 parágrafo (ex: parágrafo muito longo na mesma folha), divide por palavras
            const words = (lastP.textContent || '').trim().split(/\s+/).filter(Boolean);
            if (words.length <= 4) {
                if (paragraphs.length === 1) break;
                const movedText = lastP.textContent || '';
                lastP.remove();
                const newP = document.createElement('p');
                newP.className = lastClass;
                newP.setAttribute('style', lastStyle);
                newP.setAttribute('data-abnt-role', lastRole);
                newP.textContent = movedText;
                nextBody.insertBefore(newP, nextBody.firstChild);
                continue;
            }

            let lo = 1;
            let hi = words.length - 1;
            let bestFit = 1;
            while (lo <= hi) {
                const mid = Math.floor((lo + hi) / 2);
                lastP.textContent = words.slice(0, mid).join(' ');
                if (currentBody.scrollHeight <= currentBody.clientHeight + 2) {
                    bestFit = mid;
                    lo = mid + 1;
                } else {
                    hi = mid - 1;
                }
            }
            lastP.textContent = words.slice(0, bestFit).join(' ');
            const overflowWords = words.slice(bestFit).join(' ').trim();
            if (!overflowWords) break;

            const contP = document.createElement('p');
            contP.className = lastClass;
            contP.setAttribute('style', lastStyle);
            contP.setAttribute('data-abnt-role', lastRole);
            contP.textContent = overflowWords;
            nextBody.insertBefore(contP, nextBody.firstChild);
        }

        const finalWraps = getWraps();
        const total = finalWraps.length;
        finalWraps.forEach((wrap, idx) => {
            wrap.setAttribute('data-sheet-index', String(idx));
            const capSpans = wrap.querySelectorAll('.ed-a4-sheet-caption span');
            const pNum = startPageNumber !== null ? startPageNumber + idx : null;
            if (capSpans[0]) capSpans[0].textContent = `Folha ${idx + 1} de ${total}`;
            if (capSpans[1]) capSpans[1].textContent = pNum !== null ? `Pág. ABNT ${pNum}` : 'Elemento pré-textual';
            const numEl = wrap.querySelector('.ed-a4-page-num') as HTMLElement | null;
            if (numEl && pNum !== null) numEl.textContent = String(pNum);
        });
    }

    private syncEditorPreview() {
        this.syncEditorStats();
        if(!this.els.edPreviewA4) return;
        const section = this.state.currentSection;
        const activeFont = this.state.docFont || 'Arial';
        const themeParts = String(this.state.theme || "").split(":");
        const author = this.escapeFeedbackHtml(this.state.editorContent['meta_student'] || "[NOME DO ALUNO]");
        const title = this.escapeFeedbackHtml(this.state.editorContent['meta_title'] || themeParts[0]?.trim() || "TÍTULO DO TRABALHO");
        const sub = this.escapeFeedbackHtml(this.state.editorContent['meta_subtitle'] || (themeParts[1] ? themeParts[1].trim() : ""));

        let currentLevel = 1;
        if (section.includes('.')) {
            const numPart = section.split(' ')[0];
            currentLevel = numPart.split('.').length;
        } else if (this.possibleSections.includes(section)) {
            currentLevel = 0; 
        }

        const hStyle = AcademicEngine.getSectionStyle(currentLevel);

        if (section === 'Capa' || section === 'Folha de Rosto') {
            const inst = this.escapeFeedbackHtml(this.state.editorContent['meta_institution'] || "[NOME DA INSTITUIÇÃO]");
            const headerText = this.escapeFeedbackHtml(this.state.editorContent['meta_header_text'] || "");
            const logoDataUrl = this.state.editorContent['meta_logo_dataurl'] || "";
            const advisor = this.escapeFeedbackHtml(this.state.editorContent['meta_advisor'] || this.state.editorContent['meta_board_1'] || "");
            const nature = this.escapeFeedbackHtml(
                this.state.editorContent['meta_nature'] ||
                `Trabalho de Conclusão de Curso apresentado ao ${this.state.course || 'Curso'} como requisito parcial para obtenção do título acadêmico.`
            );
            const city = this.escapeFeedbackHtml(this.state.editorContent['meta_city'] || "[CIDADE]");
            const year = this.escapeFeedbackHtml(this.state.editorContent['meta_year'] || String(new Date().getFullYear()));
            const bodyHtml = `
                <div style="height:100%; display:flex; flex-direction:column; align-items:center; text-align:center; font-family:${activeFont}; color:black;">
                    ${section === 'Capa' && logoDataUrl ? `<img src="${logoDataUrl.replace(/"/g, '&quot;')}" alt="Logo Institucional" style="max-height:2.2cm; max-width:5cm; object-fit:contain; margin-bottom:0.4cm;">` : ''}
                    ${section === 'Capa' && headerText ? `<div style="font-weight:bold; font-size:10pt; text-transform:uppercase; margin-bottom:0.25cm;">${headerText}</div>` : ''}
                    ${section === 'Capa' ? `<div style="font-weight:bold; font-size:12pt; text-transform:uppercase;">${inst}</div>` : ''}
                    <div style="font-weight:bold; font-size:12pt; text-transform:uppercase; margin-top:${section === 'Capa' ? '2.4cm' : '0'};">${author}</div>
                    <div style="margin-top:auto; margin-bottom:auto;">
                        <div style="font-weight:bold; font-size:12pt; text-transform:uppercase;">${title}</div>
                        ${sub ? `<div style="font-weight:normal; font-size:12pt;">${sub}</div>` : ''}
                        ${section === 'Folha de Rosto' ? `<div style="margin-top:2cm; margin-left:8cm; text-align:justify; font-size:10pt; font-weight:normal; line-height:1.35;">${nature}${advisor ? `<div style="margin-top:10px;">Orientador(a): ${advisor}</div>` : ''}</div>` : ''}
                    </div>
                    <div style="margin-bottom:0;">
                        <div style="font-weight:bold; font-size:12pt; text-transform:uppercase;">${city}</div>
                        <div style="font-weight:bold; font-size:12pt;">${year}</div>
                    </div>
                </div>
            `;
            this.els.edPreviewA4.innerHTML = this.buildA4SheetHtml({
                sheetIndex: 0,
                totalSheets: 1,
                pageNumber: null,
                activeFont,
                bodyHtml
            });
            this.syncPreviewStageScale(1);
            return;
        }
        if (section === 'Ficha Catalográfica') {
            const citeName = this.escapeFeedbackHtml(this.state.editorContent['meta_cite_name'] || "[SOBRENOME, Autor]");
            const cdu = this.escapeFeedbackHtml(this.state.editorContent['meta_ficha_cdu'] || "CDU 001.8");
            const crb = this.escapeFeedbackHtml(this.state.editorContent['meta_ficha_crb'] || "Registro bibliográfico elaborado conforme padrão ABNT");
            const inst = this.escapeFeedbackHtml(this.state.editorContent['meta_institution'] || "[Instituição]");
            const city = this.escapeFeedbackHtml(this.state.editorContent['meta_city'] || "[Cidade]");
            const year = this.escapeFeedbackHtml(this.state.editorContent['meta_year'] || String(new Date().getFullYear()));
            const keys = this.escapeFeedbackHtml(this.state.editorContent['Resumo (Vernáculo)_keywords'] || `${this.state.course || 'Pesquisa Acadêmica'}.`);
            const fichaText = this.state.editorContent['Ficha Catalográfica'] ||
                `${citeName}\n    ${title}${sub ? `: ${sub}` : ''} / ${author}. — ${city}, ${year}.\n    ${this.state.pages || 22} f.\n\n    Trabalho de Conclusão de Curso (${this.state.course || 'Graduação'}) — ${inst}, ${city}, ${year}.\n\n    1. ${keys.replace(/\./g, '  ')}\n    I. Título.   ${cdu}`;
            const bodyHtml = `
                <div style="height:100%; display:flex; flex-direction:column; align-items:center; justify-content:space-between; font-family:${activeFont}; color:#000;">
                    <div style="text-align:center; font-weight:bold; font-size:12pt;">FICHA CATALOGRÁFICA</div>
                    <div style="width:12.5cm; border:1px solid #000; padding:14px 16px; font-size:9.5pt; line-height:1.4; text-align:left; white-space:pre-wrap; margin-bottom:1.5cm;">${this.escapeFeedbackHtml(fichaText)}<div style="margin-top:12px; font-size:8.5pt; text-align:center; border-top:1px dashed #94a3b8; padding-top:6px;">${crb}</div></div>
                </div>
            `;
            this.els.edPreviewA4.innerHTML = this.buildA4SheetHtml({
                sheetIndex: 0,
                totalSheets: 1,
                pageNumber: null,
                activeFont,
                bodyHtml
            });
            this.syncPreviewStageScale(1);
            return;
        }
        if (section === 'Folha de Aprovação') {
             const date = this.escapeFeedbackHtml(this.state.editorContent['meta_approval_date'] || "[DATA DE APROVAÇÃO]");
             const inst = this.escapeFeedbackHtml(this.state.editorContent['meta_institution'] || "[INSTITUIÇÃO DE ENSINO]");
             const courseName = this.escapeFeedbackHtml(this.state.course || "Graduação");
             const profile = normalizeAbntDocumentProfile(this.state.documentProfile);
             const approvalText = profile === 'projeto_nbr15287'
                ? `Este Projeto de Pesquisa foi julgado adequado para qualificação no Curso de ${courseName} da ${inst} e aprovado em sua forma final pela banca examinadora.`
                : `Este Trabalho de Conclusão de Curso foi julgado adequado para a obtenção do título acadêmico no Curso de ${courseName} da ${inst} e aprovado em sua forma final pela banca examinadora.`;
             const board1 = this.escapeFeedbackHtml(this.state.editorContent['meta_board_1'] || this.state.editorContent['meta_advisor'] || "____________________________________");
             const board2 = this.escapeFeedbackHtml(this.state.editorContent['meta_board_2'] || "____________________________________");
             const board3 = this.escapeFeedbackHtml(this.state.editorContent['meta_board_3'] || "____________________________________");
             const bodyHtml = `
                <div style="height:100%; display:flex; flex-direction:column; align-items:center; text-align:center; font-family:${activeFont}; color:black;">
                    <div style="font-weight:bold; font-size:12pt; text-transform:uppercase; margin-top:1cm;">${author}</div>
                    <div style="font-weight:bold; font-size:12pt; text-transform:uppercase; margin-top:1cm;">${title}</div>
                    ${sub ? `<div style="font-weight:normal; font-size:12pt; margin-top:4px;">${sub}</div>` : ''}
                    <div style="margin-top:1.5cm; margin-left:8cm; text-align:justify; font-size:10pt; font-weight:normal; line-height:1.35;">${approvalText}</div>
                    <div style="margin-top:1cm; font-size:10pt; text-align:left; width:100%;">Aprovado em: ${date}</div>
                    <div style="margin-top:auto; width:100%; display:flex; flex-direction:column; gap:1.5cm; align-items:center;">
                         <div style="width:80%; border-top:1px solid #000; padding-top:5px; font-size:10pt;">${board1}<br><span style="font-size:9pt;">Orientador(a)</span></div>
                         <div style="width:80%; border-top:1px solid #000; padding-top:5px; font-size:10pt;">${board2}<br><span style="font-size:9pt;">Membro da Banca</span></div>
                         <div style="width:80%; border-top:1px solid #000; padding-top:5px; font-size:10pt;">${board3}<br><span style="font-size:9pt;">Membro da Banca</span></div>
                    </div>
                </div>
             `;
             this.els.edPreviewA4.innerHTML = this.buildA4SheetHtml({
                sheetIndex: 0,
                totalSheets: 1,
                pageNumber: null,
                activeFont,
                bodyHtml
             });
             this.syncPreviewStageScale(1);
             return;
        }
        if (section === 'Autores') {
            const citeName = this.escapeFeedbackHtml(this.state.editorContent['meta_cite_name'] || "[SOBRENOME, Nome]");
            const bio = this.escapeFeedbackHtml(this.state.editorContent['meta_bio'] || "");
            const isArtigo = normalizeAbntDocumentProfile(this.state.documentProfile) === 'artigo_nbr6022';
            const inst = this.escapeFeedbackHtml(this.state.editorContent['meta_institution'] || "");
            const resumoTxt = this.escapeFeedbackHtml(this.state.editorContent['Resumo (Vernáculo)'] || "");
            const resumoKeys = this.escapeFeedbackHtml(this.state.editorContent['Resumo (Vernáculo)_keywords'] || "");
            const bodyHtml = isArtigo
                ? `
                    <div style="font-family: ${activeFont}; color: #000; height:100%; display:flex; flex-direction:column;">
                        <div style="text-align:center; font-weight:bold; font-size:12pt; text-transform:uppercase; margin-bottom:0.25cm;">${title}</div>
                        ${sub ? `<div style="text-align:center; font-size:12pt; margin-bottom:0.5cm;">${sub}</div>` : '<div style="margin-bottom:0.5cm;"></div>'}
                        <div style="text-align:right; font-size:11pt; font-weight:bold;">${author}</div>
                        ${inst ? `<div style="text-align:right; font-size:10pt; color:#334155;">${inst}</div>` : ''}
                        <div style="text-align:right; font-size:9.5pt; color:#475569; margin-bottom:0.8cm; white-space:pre-wrap;">${bio || citeName}</div>
                        ${resumoTxt ? `<div style="font-weight:bold; font-size:11pt; margin-bottom:0.25cm;">RESUMO</div><div style="text-align:justify; font-size:10.5pt; line-height:1.2; margin-bottom:0.3cm;">${resumoTxt}</div>${resumoKeys ? `<div style="font-size:10.5pt;"><strong>Palavras-chave:</strong> ${resumoKeys}</div>` : ''}` : '<div style="font-size:10pt; color:#64748b; border-top:1px dashed #cbd5e1; padding-top:10px;">ABNT NBR 6022 · Página inicial do artigo científico (Título, Autoria/Filiação, Resumo e Abstract na folha 1).</div>'}
                    </div>
                `
                : `
                    <div style="font-family: ${activeFont}; color: #000; height:100%; display:flex; flex-direction:column;">
                        <div style="text-align:center; font-weight:bold; font-size:12pt; margin-bottom:1.5cm;">AUTORIA</div>
                        <div style="font-weight:bold; font-size:12pt; margin-bottom:0.4cm;">${author}</div>
                        <div style="font-size:11pt; color:#334155; margin-bottom:0.8cm;">Forma de citação: <strong>${citeName}</strong></div>
                        <div style="text-align:justify; font-size:12pt; line-height:1.5; white-space:pre-wrap;">${bio}</div>
                    </div>
                `;
            this.els.edPreviewA4.innerHTML = this.buildA4SheetHtml({
                sheetIndex: 0,
                totalSheets: 1,
                pageNumber: isArtigo ? 1 : null,
                activeFont,
                bodyHtml
            });
            this.syncPreviewStageScale(1);
            return;
        }
        if (section === 'Sumário') {
            const rawContent = this.state.editorContent['Sumário'] || this.state.sumario || "";
            const chapters = AcademicEngine.computeConvertedDocumentPagination({
                activeStructure: this.state.activeStructure,
                editorContent: this.state.editorContent,
                sumarioRaw: rawContent,
                totalPages: this.state.pages || 22,
                docFont: activeFont,
                documentProfile: this.state.documentProfile,
            }).chapters;
            const firstPageSize = 24;
            const contPageSize = 28;
            const chunks: any[][] = [];
            if (chapters.length === 0) {
                chunks.push([]);
            } else {
                chunks.push(chapters.slice(0, firstPageSize));
                for (let idx = firstPageSize; idx < chapters.length; idx += contPageSize) {
                    chunks.push(chapters.slice(idx, idx + contPageSize));
                }
            }
            const totalSheets = chunks.length;
            this.els.edPreviewA4.innerHTML = chunks.map((chunk, sIdx) => {
                const rowsHtml = chunk.map((ch) => {
                    const style = AcademicEngine.getSectionStyle(ch.level === 0 ? 1 : ch.level);
                    const displayTitle = this.escapeFeedbackHtml(AcademicEngine.formatSectionTitleByLevel(ch.title, ch.level));
                    return `
                        <div style="display:grid; grid-template-columns: 48px 1fr 35px; gap:4px; margin-bottom:6px; font-size:12pt; font-family: ${activeFont}, sans-serif; color: #000; line-height: 1.2;">
                            <div style="font-weight:${style.weight}; font-style:${style.style}; align-self:start;">${this.escapeFeedbackHtml(ch.number)}</div>
                            <div style="position:relative; overflow:hidden; font-weight:${style.weight}; text-transform:${style.transform}; font-style:${style.style}; align-self:end; width:100%;">
                                <div style="position:absolute; bottom:4px; width:100%; border-bottom:1px dotted #000; z-index:1;"></div>
                                <span style="background:#fff; position:relative; z-index:2; padding-right:4px; line-height:1.2; display: inline;">
                                    ${displayTitle}
                                </span>
                            </div>
                            <div style="align-self:end; justify-self:end; background:#fff; position:relative; z-index:2; padding-left:2px; font-weight:normal;">${this.escapeFeedbackHtml(ch.page)}</div>
                        </div>
                    `;
                }).join('');
                const bodyHtml = `
                    <div style="font-family: ${activeFont}, sans-serif; color: #000;">
                        ${sIdx === 0 ? `<div style="text-align:center; font-weight:bold; font-size:12pt; margin-bottom:1.5cm; font-family: ${activeFont}, sans-serif; color: #000;">SUMÁRIO</div>` : ''}
                        ${rowsHtml}
                    </div>
                `;
                return this.buildA4SheetHtml({
                    sheetIndex: sIdx,
                    totalSheets,
                    pageNumber: null,
                    activeFont,
                    bodyHtml
                });
            }).join('');
            this.syncPreviewStageScale(totalSheets);
            return;
        }
        
        if (section.includes('Resumo') || section.includes('Abstract')) {
             const isEnglish = section.includes('Abstract');
             const titleText = isEnglish ? 'ABSTRACT' : 'RESUMO';
             const content = this.escapeFeedbackHtml(this.state.editorContent[section] || "");
             const keywords = this.escapeFeedbackHtml(this.state.editorContent[section + '_keywords'] || "");
             const bodyHtml = `
                <div style="font-family: ${activeFont}; color: #000; height:100%; display:flex; flex-direction:column;">
                    <div style="text-align:center; font-weight:bold; font-size:12pt; margin-bottom:1.5cm;">${titleText}</div>
                    <div style="text-align:justify; font-size:12pt; line-height:1.5; margin-bottom:1cm; white-space:pre-wrap;">${content}</div>
                    <div style="font-size:12pt;">
                        <span style="font-weight:bold;">${isEnglish ? 'Keywords' : 'Palavras-chave'}:</span> ${keywords}
                    </div>
                </div>
             `;
             this.els.edPreviewA4.innerHTML = this.buildA4SheetHtml({
                sheetIndex: 0,
                totalSheets: 1,
                pageNumber: null,
                activeFont,
                bodyHtml
             });
             this.syncPreviewStageScale(1);
             return;
        }

        if (section === 'Dedicatória') {
            const content = this.escapeFeedbackHtml(this.state.editorContent[section] || "");
            const bodyHtml = `
                <div style="font-family: ${activeFont}; color: #000; height:100%; display:flex; flex-direction:column; justify-content:flex-end;">
                    <div style="margin-left:8cm; margin-bottom:4cm; font-style:italic; text-align:justify; white-space:pre-wrap;">
                        ${content}
                    </div>
                </div>
            `;
            this.els.edPreviewA4.innerHTML = this.buildA4SheetHtml({
                sheetIndex: 0,
                totalSheets: 1,
                pageNumber: null,
                activeFont,
                bodyHtml
            });
            this.syncPreviewStageScale(1);
            return;
        }

        if (section === 'Epígrafe') {
            const quote = this.escapeFeedbackHtml(this.state.editorContent['Epígrafe'] || "");
            const epAuthor = this.escapeFeedbackHtml(this.state.editorContent['Epígrafe_Author'] || "");
            const bodyHtml = `
                <div style="font-family: ${activeFont}; color: #000; height:100%; display:flex; flex-direction:column; justify-content:flex-end;">
                    <div style="margin-left:8cm; margin-bottom:4cm; text-align:justify;">
                        <div style="font-style:italic;">"${quote}"</div>
                        <div style="text-align:right; margin-top:10px;">(${epAuthor})</div>
                    </div>
                </div>
            `;
            this.els.edPreviewA4.innerHTML = this.buildA4SheetHtml({
                sheetIndex: 0,
                totalSheets: 1,
                pageNumber: null,
                activeFont,
                bodyHtml
            });
            this.syncPreviewStageScale(1);
            return;
        }

        if (section === 'Agradecimentos') {
            const content = this.state.editorContent[section] || "";
            const ackPages = AcademicEngine.paginateSectionText(content, {
                docFont: activeFont,
                hasHeadingOnFirstPage: true,
                startPageNumber: null
            });
            const totalSheets = ackPages.length;
            this.els.edPreviewA4.innerHTML = ackPages.map((pg, idx) => {
                const headingHtml = idx === 0
                    ? `<div style="text-align:center; font-weight:bold; font-size:12pt; margin-bottom:1.5cm; font-family:${activeFont}; color:#000;">AGRADECIMENTOS</div>`
                    : '';
                const parasHtml = pg.paragraphs.map((p) =>
                    `<p class="ed-a4-p" data-abnt-role="body" style="font-family:${activeFont};">${this.escapeFeedbackHtml(p)}</p>`
                ).join('');
                return this.buildA4SheetHtml({
                    sheetIndex: idx,
                    totalSheets,
                    pageNumber: null,
                    activeFont,
                    bodyHtml: headingHtml + parasHtml
                });
            }).join('');
            this.rebalancePaginatedSheetsInDom(activeFont, null, false);
            this.syncPreviewStageScale();
            return;
        }

        const isRef = section === 'Referências' || section === 'REFERÊNCIAS';
        const text = isRef
            ? (this.state.editorContent['Referências'] || this.state.editorContent['REFERÊNCIAS'] || "")
            : (this.state.editorContent[section] || "");

        const sumarioSource = this.state.sumario || this.state.editorContent['Sumário'] || '';
        const isPreTextualGeneric =
            !isRef &&
            !isPostTextualSection(section) &&
            (this.state.activeStructure.includes(section) || this.possibleSections.includes(section));
        const startInfo = isPreTextualGeneric
            ? { pageNumber: null, isNumbered: false }
            : AcademicEngine.getSectionStartPage(section, sumarioSource, this.state.pages || 22, this.state);
        const paginatedPages = AcademicEngine.paginateSectionText(text, {
            docFont: activeFont,
            hasHeadingOnFirstPage: true,
            startPageNumber: startInfo.pageNumber,
            linesPerPage: isRef ? 38 : 35
        });

        const formatTextualHeading = (rawSec: string, level: number) => {
            const numMatch = String(rawSec || '').trim().match(/^([\d.]+)\s+([\s\S]+)$/);
            if (numMatch) {
                return `${numMatch[1]} ${AcademicEngine.formatSectionTitleByLevel(numMatch[2], level)}`;
            }
            return AcademicEngine.formatSectionTitleByLevel(rawSec, level);
        };
        const headingDisplay = this.escapeFeedbackHtml(
            isRef
                ? 'REFERÊNCIAS'
                : isPreTextualGeneric
                ? section.toUpperCase()
                : isPostTextualSection(section)
                ? section.toUpperCase()
                : formatTextualHeading(section, currentLevel)
        );
        const repeatHdr = this.state.editorContent['meta_header_repeat'] === '1';
        const instLogo = this.state.editorContent['meta_logo_dataurl'] || '';
        const instHdrTxt = this.escapeFeedbackHtml(this.state.editorContent['meta_header_text'] || this.state.editorContent['meta_institution'] || '');
        const pageTopHeader = (repeatHdr && startInfo.isNumbered && (instLogo || instHdrTxt))
            ? `<div style="display:flex; align-items:center; gap:8px; margin-bottom:10px; padding-bottom:6px; border-bottom:1px solid #e2e8f0; font-size:8.5pt; color:#475569;">${instLogo ? `<img src="${instLogo.replace(/"/g, '&quot;')}" alt="Logo" style="height:20px; width:auto; object-fit:contain;">` : ''}<span>${instHdrTxt}</span></div>`
            : '';

        const totalSheets = paginatedPages.length;
        this.els.edPreviewA4.innerHTML = paginatedPages.map((pg, idx) => {
            const headingHtml = idx === 0
                ? `<div style="font-family: ${activeFont}; text-align: ${(currentLevel > 0 && !isRef && !isPreTextualGeneric && !isPostTextualSection(section)) ? 'left' : 'center'}; font-weight: ${(isPreTextualGeneric || isPostTextualSection(section)) ? 'bold' : hStyle.weight}; margin-bottom: 1.2cm; text-transform: ${hStyle.transform}; font-style: ${hStyle.style}; color: #000; font-size: ${hStyle.size};">${headingDisplay}</div>`
                : '';
            const parasHtml = pg.paragraphs.map((p) => {
                const cleanP = p.replace(/\*\*(.*?)\*\*/g, '$1').replace(/__(.*?)__/g, '$1');
                if (isRef) {
                    return `<p class="ed-a4-p" data-abnt-role="body" style="font-family:${activeFont};text-align:left;text-indent:0;line-height:1.15;margin:0 0 12pt 0;">${this.escapeFeedbackHtml(cleanP)}</p>`;
                }
                const classified = classifyParagraphAbntRole(cleanP);
                const roleClass =
                    classified.role === 'long_quote'
                        ? 'ed-a4-p ed-a4-p--quote'
                        : classified.role === 'caption'
                        ? 'ed-a4-p ed-a4-p--caption'
                        : classified.role === 'fonte'
                        ? 'ed-a4-p ed-a4-p--fonte'
                        : 'ed-a4-p';
                return `<p class="${roleClass}" data-abnt-role="${classified.role}" style="font-family:${activeFont};">${this.escapeFeedbackHtml(classified.text)}</p>`;
            }).join('');
            return this.buildA4SheetHtml({
                sheetIndex: idx,
                totalSheets,
                pageNumber: pg.pageNumber,
                activeFont,
                bodyHtml: pageTopHeader + headingHtml + parasHtml
            });
        }).join('');

        this.rebalancePaginatedSheetsInDom(activeFont, startInfo.pageNumber, isRef);
        this.syncPreviewStageScale();
    }

    private update() {
        const vol = AcademicEngine.calculateVolume(this.state.pages, this.state.docFont);
        if(this.els.pgLabel) this.els.pgLabel.innerText = this.state.pages;
        if(this.els.wordsLabel) this.els.wordsLabel.innerText = vol.totalChars.toLocaleString(); // UPDATED: totalChars
        
        if(this.els.auditIntro) this.els.auditIntro.innerHTML = `<i class="fas fa-check-circle"></i> INTRODUÇÃO (TEXTUAL ${vol.intervals.intro.start}-${vol.intervals.intro.end})`;
        if(this.els.auditDev) this.els.auditDev.innerHTML = `<i class="fas fa-stream"></i> DESENVOLVIMENTO (TEXTUAL ${vol.intervals.development.start}-${vol.intervals.development.end})`;
        if(this.els.auditConc) this.els.auditConc.innerHTML = `<i class="fas fa-check-circle"></i> CONCLUSÃO (TEXTUAL ${vol.intervals.conclusion.start}-${vol.intervals.conclusion.end})`;
        if(this.els.auditListContainer) {
            this.els.auditListContainer.innerHTML = '';
            this.state.activeStructure.forEach((section: string) => {
                let isOk = false;
                if(section === 'Capa') isOk = !!this.state.editorContent['meta_title'];
                else if(section === 'Folha de Rosto') isOk = !!this.state.editorContent['meta_student'];
                else if(section === 'Folha de Aprovação') isOk = !!this.state.editorContent['meta_approval_date'];
                else if(section === 'Sumário') isOk = !!this.state.sumario;
                else isOk = !!this.state.editorContent[section]; 
                const item = document.createElement('div');
                item.className = isOk ? 'audit-item ok' : 'audit-item';
                item.innerHTML = isOk ? `<i class="fas fa-check-circle"></i> ${section}` : `<i class="far fa-circle"></i> ${section}`;
                this.els.auditListContainer.appendChild(item);
            });
        }
        const isDefAccepted = isDefinitiveAcceptanceCompleted(this.state);
        const hasSelectedOrConfirmedOption = Boolean(
            this.state.editheSession?.provisionalOptionId ||
            this.state.editheSession?.confirmedOptionFrom10 ||
            this.state.editheSession?.selectedThemeFrom10 ||
            this.state.editheLink?.confirmedOptionId ||
            isDefAccepted
        );
        if (this.els.course) {
            (this.els.course as HTMLInputElement).readOnly = this.demoMode;
        }
        if (this.els.theme) {
            const themeEl = this.els.theme as HTMLInputElement;
            themeEl.readOnly = true;
            themeEl.disabled = !hasSelectedOrConfirmedOption && !this.demoMode;
            themeEl.value = this.state.theme || '';
        }
        const themeLockNote = typeof document !== 'undefined' ? document.getElementById('theme-lock-note') : null;
        if (themeLockNote) {
            if (this.demoMode) {
                themeLockNote.innerHTML = '<i class="fas fa-flask"></i> Modo Explorar Exemplo: leitura e navegação liberadas (sem consumo de API).';
                themeLockNote.style.color = '#b45309';
            } else if (isDefAccepted) {
                themeLockNote.innerHTML = '<i class="fas fa-lock"></i> Base confirmada definitivamente (tema fixado sem edição).';
                themeLockNote.style.color = '#059669';
            } else if (hasSelectedOrConfirmedOption) {
                themeLockNote.innerHTML = '<i class="fas fa-eye"></i> Preenchido automaticamente pela seleção (aguardando aceite definitivo).';
                themeLockNote.style.color = '#b45309';
            } else {
                themeLockNote.innerHTML = '<i class="fas fa-lock"></i> Bloqueado até escolher uma opção temática na EDITHE.';
                themeLockNote.style.color = '#64748b';
            }
        }

        const len = this.state.theme.length;
        const hasColon = this.state.theme.includes(':');
        let status = 'none', msg = 'ENGINE EM STANDBY';
        if (this.demoMode) {
            status = 'green';
            msg = 'EXEMPLO DEMO · SEM API';
        } else if (len > 0) {
            if (len < TEMA_MIN) { status = 'yellow'; msg = `TEMA MUITO CURTO (${len})`; }
            else if (len > TEMA_MAX) { status = 'red'; msg = `TEMA MUITO LONGO (${len})`; }
            else if (!hasColon) { status = 'red'; msg = 'FALTA SUBTEMA (:)'; }
            else if (!isDefAccepted) { status = 'yellow'; msg = 'AGUARDANDO ACEITE DEFINITIVO'; }
            else { status = 'green'; msg = 'CONSTITUIÇÃO VALIDADA'; }
        }
        if(this.els.semaphore) this.els.semaphore.className = `semaphore-box sem-${status}`;
        if(this.els.semMsg) this.els.semMsg.innerText = msg;

        const linkEval = evaluateEditheLink(this.state);
        const can = this.demoMode
            ? Boolean(this.state.sumarioReady && this.state.sumario)
            : (
                status === 'green' &&
                isCourseLengthValid(this.state.course) &&
                isDefAccepted &&
                linkEval.isSynchronized
            );
        if(this.els.btnMain) { 
            this.els.btnMain.disabled = !can; 
            
            // RESETAR ESTILOS INLINE (Importante para limpar o Vermelho/Amarelo do Fiscal se o usuário digitou)
            if (can) {
                this.els.btnMain.style.background = '';
                this.els.btnMain.style.color = '';
                this.els.btnMain.style.boxShadow = '';
                
                // ESCONDER CAIXA DE ERRO SE O USUÁRIO COMEÇOU A DIGITAR
                if(this.els.auditFeedback) this.els.auditFeedback.style.display = 'none';
            } else {
                this.els.btnMain.innerHTML = '<i class="fas fa-rocket"></i> PROCESSAR ESTRUTURA';
            }

            this.els.btnMain.classList.toggle('active', can); 
            
            if (this.demoMode && can) {
                this.els.btnMain.innerHTML = '<i class="fas fa-eye"></i> ABRIR EDITOR (EXEMPLO DEMO)';
                this.els.btnMain.style.background = 'var(--g-accent)';
                this.els.btnMain.style.boxShadow = '0 6px 0 #1d4ed8';
            } else if (can && canAdvanceWithValidatedSummary(this.state)) {
                // GIC-010 + DIV-001.B: Só exibe "CONFIRMAR" se estrutura validada corresponder à pesquisa atual e sem revisão pendente
                this.els.btnMain.innerHTML = '<i class="fas fa-check-double"></i> CONFIRMAR E CONTINUAR';
                this.els.btnMain.style.background = 'var(--g-accent)';
                this.els.btnMain.style.boxShadow = '0 6px 0 #1d4ed8';
            } else {
                // Se estiver habilitado (can), volta ao texto padrão
                if (can) {
                    this.els.btnMain.innerHTML = '<i class="fas fa-rocket"></i> PROCESSAR ESTRUTURA';
                }
            }
        }
        this.syncLateralChatLockState();
        this.save();
    }

    private buildSidebarNavItem(sec: string, extraClasses: string = '', indentLevel: number = 0): HTMLElement {
        const item = document.createElement('div');
        const filled = this.isSectionFilled(sec);
        item.className = `nav-item ${extraClasses} ${this.state.currentSection === sec ? 'active' : ''} ${filled ? 'is-filled' : ''}`.trim();
        if (indentLevel > 0) {
            item.style.paddingLeft = `${12 + Math.min(indentLevel, 2) * 10}px`;
        }
        item.title = sec;
        item.setAttribute('data-section', sec);
        item.innerHTML = `
            <span class="nav-item-label">${this.escapeFeedbackHtml(sec)}</span>
            <span class="nav-item-status"><i class="${filled ? 'fas fa-check-circle' : 'far fa-circle'}"></i></span>
        `;
        return item;
    }

    private updateStaticNavItem(el: HTMLElement | null, sectionName: string) {
        if (!el) return;
        const filled = this.isSectionFilled(sectionName);
        el.setAttribute('data-section', sectionName);
        el.title = sectionName;
        el.classList.toggle('active', this.state.currentSection === sectionName);
        el.classList.toggle('is-filled', filled);
        el.innerHTML = `
            <span class="nav-item-label">${this.escapeFeedbackHtml(sectionName)}</span>
            <span class="nav-item-status"><i class="${filled ? 'fas fa-check-circle' : 'far fa-circle'}"></i></span>
        `;
    }

    public renderEditorSidebar() {
        if(!this.els.edNavStaticTop) return;
        this.els.edNavStaticTop.innerHTML = '';
        if (this.els.edNavPostOptional) {
            this.els.edNavPostOptional.innerHTML = '';
        }

        let resumosGroupCreated = false;
        let resumosContainer: HTMLElement | null = null;
        const trackedSections: string[] = [];

        orderStructureByAbnt(this.state.activeStructure).forEach((sec: string) => {
            trackedSections.push(sec);
            if (isPostTextualSection(sec)) {
                if (sec !== 'Referências' && sec !== 'REFERÊNCIAS' && this.els.edNavPostOptional) {
                    const cls = !this.possibleSections.includes(sec) ? 'nav-item--custom' : 'nav-item--static';
                    const item = this.buildSidebarNavItem(sec, cls, 0);
                    this.els.edNavPostOptional.appendChild(item);
                }
                return;
            }
            if (sec === 'Resumo (Vernáculo)' || sec === 'Abstract (Inglês)') {
                if (!resumosGroupCreated) {
                    const groupHeader = document.createElement('div');
                    groupHeader.className = 'nav-group-header';
                    groupHeader.style.cursor = 'pointer';
                    groupHeader.innerHTML = `RESUMOS <i class="fas fa-chevron-down"></i>`;
                    
                    resumosContainer = document.createElement('div');
                    resumosContainer.className = 'nav-group-body ed-nav-sublist';
                    resumosContainer.style.display = 'flex';
                    
                    groupHeader.onclick = () => {
                         const isVisible = resumosContainer!.style.display !== 'none';
                         resumosContainer!.style.display = isVisible ? 'none' : 'flex';
                         const icon = groupHeader.querySelector('.fa-chevron-down') as HTMLElement;
                         if(icon) icon.style.transform = isVisible ? 'rotate(-90deg)' : 'rotate(0deg)';
                    };

                    this.els.edNavStaticTop.appendChild(groupHeader);
                    this.els.edNavStaticTop.appendChild(resumosContainer);
                    resumosGroupCreated = true;
                }

                const item = this.buildSidebarNavItem(sec, 'nav-item--sub', 0);
                if (resumosContainer) resumosContainer.appendChild(item);

            } else {
                const cls = !this.possibleSections.includes(sec) ? 'nav-item--custom' : 'nav-item--static';
                const item = this.buildSidebarNavItem(sec, cls, 0);
                this.els.edNavStaticTop.appendChild(item);
            }
        });

        const chapters = this.state.sumario ? AcademicEngine.parseChapters(this.state.sumario) : [];
        const introCh = chapters.find(ch => ch.title.toUpperCase().includes('INTRODUÇÃO'));
        const introSectionName = introCh ? `${introCh.number} ${introCh.title}` : 'Introdução';
        this.updateStaticNavItem(this.els.navItemIntro, introSectionName);
        trackedSections.push(introSectionName);

        const validChapters = chapters.filter(ch => {
            const titleUpper = ch.title.toUpperCase();
            return !(titleUpper.includes('INTRODUÇÃO') || titleUpper.includes('CONCLUSÃO') || titleUpper.includes('CONSIDERAÇÕES FINAIS') || titleUpper.includes('REFERÊNCIAS'));
        });
        if(this.els.edNavChapters) {
            this.els.edNavChapters.innerHTML = '';
            if (validChapters.length === 0) {
                trackedSections.push('Desenvolvimento');
                const devItem = this.buildSidebarNavItem('Desenvolvimento', 'nav-item--dev', 0);
                this.els.edNavChapters.appendChild(devItem);
            } else {
                validChapters.forEach(ch => {
                    const fullTitle = `${ch.number} ${ch.title}`;
                    trackedSections.push(fullTitle);
                    const dotCount = (ch.number.match(/\./g) || []).length;
                    const item = this.buildSidebarNavItem(fullTitle, 'nav-item--chapter', dotCount);
                    this.els.edNavChapters.appendChild(item);
                });
            }
        }

        const concCh = chapters.find(ch => ch.title.toUpperCase().includes('CONCLUSÃO') || ch.title.toUpperCase().includes('CONSIDERAÇÕES FINAIS'));
        const concSectionName = concCh ? `${concCh.number} ${concCh.title}` : 'Conclusão';
        this.updateStaticNavItem(this.els.navItemConclusion, concSectionName);
        trackedSections.push(concSectionName);

        this.updateStaticNavItem(this.els.navItemRef, 'Referências');
        trackedSections.push('Referências');

        const uniqueSections = Array.from(new Set(trackedSections));
        const total = uniqueSections.length;
        const done = uniqueSections.filter(s => this.isSectionFilled(s)).length;
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;

        if (this.els.edProgressCount) {
            this.els.edProgressCount.innerText = `${done}/${total}`;
        }
        if (this.els.edProgressFill) {
            this.els.edProgressFill.style.width = `${pct}%`;
        }
        this.syncEditorStats();
    }

    public syncLateralChatLockState() {
        const techUnlocked = isLateralChatUnlocked(this.state);
        const canOpenRightTabs = this.editheUnlocked || techUnlocked;

        if (this.els.tabRightSuporte) {
            (this.els.tabRightSuporte as HTMLButtonElement).disabled = !canOpenRightTabs;
            this.els.tabRightSuporte.title = techUnlocked
                ? 'Assistência técnica desbloqueada (pós-sumário e auditoria aprovada)'
                : LATERAL_CHAT_LOCKED_MESSAGE;
        }
        if (this.els.tabRightAcoes) {
            (this.els.tabRightAcoes as HTMLButtonElement).disabled = !canOpenRightTabs;
            this.els.tabRightAcoes.title = 'Ações da Edithe e Comandos de Teste';
        }
        if (this.els.iconEditheLock) {
            this.els.iconEditheLock.className = techUnlocked ? 'fas fa-comments' : 'fas fa-lock';
        }
        if (this.els.lateralChatLockBanner) {
            const showBanner = !techUnlocked && (
                this.editheUnlocked ||
                hasEditheJourneyTrace(this.state.editheSession, this.state.editheLink) ||
                Boolean(this.state.theme && this.state.theme.trim())
            );
            this.els.lateralChatLockBanner.style.display = showBanner ? 'block' : 'none';
            if (showBanner) {
                this.els.lateralChatLockBanner.innerHTML = `<i class="fas fa-lock"></i> <strong>Chat lateral bloqueado:</strong> ${this.escapeFeedbackHtml(LATERAL_CHAT_LOCKED_MESSAGE)} A <strong>Auditoria</strong> segue acessível abaixo.`;
            }
        }
        if (this.els.edTabChat) {
            this.els.edTabChat.innerHTML = techUnlocked
                ? '<i class="fas fa-comments"></i> ASSISTÊNCIA TÉCNICA'
                : '<i class="fas fa-lock"></i> ASSISTÊNCIA TÉCNICA';
            this.els.edTabChat.title = techUnlocked
                ? 'Assistência técnica pós-sumário'
                : LATERAL_CHAT_LOCKED_MESSAGE;
        }
        if (this.els.edMainTabChat) {
            this.els.edMainTabChat.innerHTML = techUnlocked
                ? '<i class="fas fa-comments"></i> Assistência Técnica'
                : '<i class="fas fa-lock"></i> Assistência Técnica';
            this.els.edMainTabChat.title = techUnlocked
                ? 'Assistência técnica pós-sumário'
                : LATERAL_CHAT_LOCKED_MESSAGE;
        }
    }

    public setEditorRightTab(tab: 'preview' | 'chat') {
        this.editorRightTab = tab;
        if (!this.edUngroupTabs && this.edGroupedTab !== 'workspace') {
            this.edGroupedTab = tab === 'chat' ? 'chat' : 'preview';
        }
        this.syncEditorLayoutMode();
    }

    public unlockEditheTabs() {
        this.editheUnlocked = true;
        this.syncLateralChatLockState();
    }

    public setRightTab(tab: 'audit' | 'suporte' | 'acoes', focusChatInput: boolean = false) {
        const techUnlocked = isLateralChatUnlocked(this.state);
        if ((tab === 'suporte' || tab === 'acoes') && !this.editheUnlocked && !techUnlocked) return;
        this.rightTab = tab;

        if (this.els.tabRightAudit) this.els.tabRightAudit.classList.toggle('active', tab === 'audit');
        if (this.els.tabRightSuporte) this.els.tabRightSuporte.classList.toggle('active', tab === 'suporte');
        if (this.els.tabRightAcoes) this.els.tabRightAcoes.classList.toggle('active', tab === 'acoes');

        const isAudit = tab === 'audit';
        if (this.els.rightPaneAudit) this.els.rightPaneAudit.style.display = isAudit ? 'flex' : 'none';
        if (this.els.rightPaneEdithe) this.els.rightPaneEdithe.style.display = isAudit ? 'none' : 'flex';

        this.syncLateralChatLockState();
        if (!isAudit) {
            EditheJourneyUI.renderRightHub(this, techUnlocked && focusChatInput);
        }
    }

    public setFocusPhase(phase: 'welcome_focus' | 'normal' | 'edithe_active' | 'edithe_pick_10' | 'post_theme_execute' | 'editing_identity') {
        this.focusPhase = phase;

        // Orquestração automática de Header + Colunas conforme a fase atual
        if (phase === 'welcome_focus') {
            this.leftColCollapsed = false;
            this.rightColCollapsed = false;
            this.headerManualOverride = null;
            this.headerHidden = false;
        } else if (phase === 'edithe_active' || phase === 'edithe_pick_10') {
            this.leftColCollapsed = true;
            this.rightColCollapsed = true;
            if (this.headerManualOverride === null) {
                this.headerHidden = true;
            }
        } else if (phase === 'editing_identity') {
            this.leftColCollapsed = false;
            this.rightColCollapsed = true;
            if (!this.homeLeftUserResized) {
                document.documentElement?.style?.setProperty?.('--home-left-w', 'calc(20% - 10px)');
            }
        } else if (phase === 'post_theme_execute') {
            // Etapa da Edithe concluída: esquerda 20% + centro 80%, direita segue retraída até o processamento
            this.leftColCollapsed = false;
            this.rightColCollapsed = true;
            if (!this.homeLeftUserResized) {
                document.documentElement?.style?.setProperty?.('--home-left-w', 'calc(20% - 10px)');
            }
            this.headerManualOverride = null;
            this.headerHidden = false;
        } else if (phase === 'normal') {
            this.leftColCollapsed = false;
            this.rightColCollapsed = false;
            if (!this.homeLeftUserResized) {
                document.documentElement?.style?.setProperty?.('--home-left-w', 'clamp(220px, 22%, 360px)');
            }
            document.documentElement?.style?.setProperty?.('--home-right-w', 'clamp(220px, 23%, 360px)');
            this.headerManualOverride = null;
            this.headerHidden = false;
        }

        this.applyBlurZones();
        this.syncWorkspaceChrome();
        this.render();
    }

    public applyBlurZones() {
        const zones = [
            this.els.cardIdentity,
            this.els.cardTheme,
            this.els.cardVolume,
            this.els.boxExecute,
            this.els.cardBackup,
            this.els.preview,
            this.els.homeRightSidebar
        ];
        zones.forEach(z => {
            if (!z) return;
            z.classList.remove('is-blurred', 'is-spotlight', 'is-step-hovered');
        });

        if (this.focusPhase === 'welcome_focus') {
            // Entrada nativa: apenas Boas-Vindas (centro em 82%) visível e em foco; laterais (9%/9%) difusas e bloqueadas
            [this.els.cardIdentity, this.els.cardTheme, this.els.cardVolume, this.els.boxExecute, this.els.cardBackup, this.els.homeRightSidebar].forEach(z => {
                if (z) z.classList.add('is-blurred');
            });
            return;
        }

        if (this.focusPhase === 'normal') {
            return;
        }

        if (this.focusPhase === 'editing_identity') {
            if (this.els.cardIdentity) this.els.cardIdentity.classList.add('is-spotlight');
            [this.els.cardTheme, this.els.cardVolume, this.els.boxExecute, this.els.cardBackup, this.els.preview, this.els.homeRightSidebar].forEach(z => {
                if (z) z.classList.add('is-blurred');
            });
            return;
        }

        if (this.focusPhase === 'edithe_active' || this.focusPhase === 'edithe_pick_10') {
            // Foco exclusivo no centro (Edithe / 10 opções); laterais ficam em blur e direita retraída
            [this.els.cardIdentity, this.els.cardTheme, this.els.cardVolume, this.els.boxExecute, this.els.cardBackup, this.els.homeRightSidebar].forEach(z => {
                if (z) z.classList.add('is-blurred');
            });
            return;
        }

        if (this.focusPhase === 'post_theme_execute') {
            // Tema escolhido: desfoca Centro + Direita + cards sem ação, e ilumina Tema, Volume e Processar Estrutura!
            [this.els.cardIdentity, this.els.cardBackup, this.els.preview, this.els.homeRightSidebar].forEach(z => {
                if (z) z.classList.add('is-blurred');
            });
            [this.els.cardTheme, this.els.cardVolume, this.els.boxExecute].forEach(z => {
                if (z) z.classList.add('is-spotlight');
            });
        }
    }

    public startEditheJourney() {
        if (this.demoMode) {
            this.showDemoBlockedModal('A assistente Edithe usa IA real e está disponível apenas para assinantes.');
            return;
        }
        const rawCourse = String(this.state.course ?? '');
        if (!isCourseLengthValid(rawCourse)) {
            this.showCourseValidationAlert(true);
            return;
        }
        if (this.els.identityInlineAlert) {
            this.els.identityInlineAlert.style.display = 'none';
        }
        const cleanCourse = rawCourse.trim();

        const fontLabel = (this.state.docFont || '').includes('Times') ? 'Times New Roman' : 'Arial';
        this.unlockEditheTabs();

        const sess = this.state.editheSession;
        if (isDefinitiveAcceptanceCompleted(this.state)) {
            this.editheError = DEFINITIVE_ACCEPTANCE_LOCKED_MESSAGE;
            this.centerMode = 'edithe';
            this.setFocusPhase('edithe_pick_10');
            this.setRightTab('audit', false);
            this.render();
            this.save();
            return;
        }
        if (
            isRechoiceUsedInWork(this.state) &&
            !sess?.rechoiceInProgress &&
            Array.isArray(sess?.generatedThemes10) &&
            sess.generatedThemes10.length > 0
        ) {
            this.editheError = '';
            this.centerMode = 'edithe';
            this.setFocusPhase('edithe_pick_10');
            this.setRightTab('audit', false);
            this.render();
            this.save();
            return;
        }
        if (isSessionUsingPreservedDiv002Batch(sess)) {
            this.editheError = '';
            this.centerMode = 'edithe';
            this.setFocusPhase('normal');
            this.setRightTab('audit', false);
            this.render();
            this.save();
            return;
        }
        const needsFreshVerification = !sess || sess.messages.length === 0 || !sess.startedForCourse;

        const syncFontRecordInSession = (targetSess: EditheSessionState | undefined) => {
            if (!targetSess || !Array.isArray(targetSess.records)) return;
            const existingFontRec = targetSess.records.find(r =>
                String(r.item || '').toLowerCase().includes('fonte')
            );
            if (existingFontRec) {
                existingFontRec.textoOriginal = fontLabel;
                existingFontRec.confirmadoAluno = fontLabel;
                existingFontRec.proposta = fontLabel;
                existingFontRec.situacao = 'Confirmado pelo aluno';
            }
        };

        if (needsFreshVerification) {
            const fresh = EditheAgent.createInitialState(rawCourse);
            fresh.records.push({
                item: 'Fonte tipográfica escolhida',
                textoOriginal: fontLabel,
                propostaEdithe: 'Fonte selecionada no módulo de identidade',
                confirmadoAluno: fontLabel,
                proposta: fontLabel,
                situacao: 'Confirmado pelo aluno'
            });
            this.state.editheSession = fresh;
            this.state.editheLink = { ...createEmptyEditheLink(), journeyActive: true };
            this.state.matrizAtiva = null;
            this.state.matrizOrigem = null;
            this.editheInteractionSource = 'central';
            this.centerMode = 'edithe';
            this.setFocusPhase('edithe_active');
            this.setRightTab('audit', false);
            this.save();
            this.handleEditheMessage(rawCourse, undefined, true, 'central');
            return;
        } else if (
            !isCourseSynchronizedWithConfirmation(rawCourse, sess, this.state.editheLink) &&
            sess.startedForCourse.toLowerCase() !== cleanCourse.toLowerCase()
        ) {
            syncFontRecordInSession(sess);
            sess.startedForCourse = cleanCourse;
            const existingStepBackMap = {
                ...(this.state.editheLink?.stepBackUsedMap || {}),
                ...(sess.stepBackUsedMap || {})
            };
            this.state.editheLink = {
                ...(this.state.editheLink || createEmptyEditheLink()),
                journeyActive: true,
                courseCorrectionUsed: Boolean(
                    sess.courseCorrectionUsed || this.state.editheLink?.courseCorrectionUsed
                ),
                stepBackUsed: Boolean(
                    existingStepBackMap[sess.currentStep] || sess.stepBackUsed
                ),
                stepBackUsedMap: existingStepBackMap
            };
            this.editheInteractionSource = 'central';
            this.centerMode = 'edithe';
            this.setFocusPhase('edithe_active');
            this.setRightTab('audit', false);
            this.handleEditheMessage(`Atualizei meu curso/disciplina para "${cleanCourse}" (Fonte: ${fontLabel}).`, undefined, false, 'central');
            return;
        }

        syncFontRecordInSession(this.state.editheSession);
        const currentSessStep = this.state.editheSession?.currentStep || 'A';
        const mergedStepMapOnStart = {
            ...(this.state.editheLink?.stepBackUsedMap || {}),
            ...(this.state.editheSession?.stepBackUsedMap || {})
        };
        this.state.editheLink = {
            ...(this.state.editheLink || createEmptyEditheLink()),
            journeyActive: true,
            courseCorrectionUsed: Boolean(
                this.state.editheSession?.courseCorrectionUsed ||
                    this.state.editheLink?.courseCorrectionUsed
            ),
            stepBackUsed: Boolean(
                mergedStepMapOnStart[currentSessStep] ||
                    this.state.editheSession?.stepBackUsed
            ),
            stepBackUsedMap: mergedStepMapOnStart
        };

        if (this.state.editheSession && Array.isArray(this.state.editheSession.messages)) {
            this.state.editheSession.messages = this.state.editheSession.messages.filter(
                m => !(m.role === 'edithe' && m.text.trim() === 'Poderia me contar um pouco mais para continuarmos?')
            );
        }

        this.editheInteractionSource = 'central';
        this.centerMode = 'edithe';
        this.setFocusPhase('edithe_active');
        this.setRightTab('audit', false);
        if (this.state.editheSession && this.state.editheSession.initialCourseVerified === false) {
            this.handleEditheMessage(rawCourse, undefined, true, 'central');
            return;
        }
        this.save();
    }

    public resetEditheSession() {
        this.editheError = '';
        this.lastFailedEditheTurn = null;
        this.lastFailedGen10 = false;
        this.openEditheHelpAfterTurn = false;
        this.pendingAttachment = null;
        this.showMaterialBox = false;
        this.peekRecords = false;
        this.editheInteractionSource = 'central';
        const rawCourse = String(this.state.course ?? '');
        const hasValidCourse = isCourseLengthValid(rawCourse);
        const fontLabel = (this.state.docFont || '').includes('Times') ? 'Times New Roman' : 'Arial';
        const fresh = EditheAgent.createInitialState(rawCourse);
        if (hasValidCourse) {
            fresh.records.push({
                item: 'Fonte tipográfica escolhida',
                textoOriginal: fontLabel,
                propostaEdithe: 'Fonte selecionada no módulo de identidade',
                confirmadoAluno: fontLabel,
                proposta: fontLabel,
                situacao: 'Confirmado pelo aluno'
            });
            if (this.els.identityInlineAlert) {
                this.els.identityInlineAlert.style.display = 'none';
            }
        } else if (rawCourse.length > 0) {
            this.showCourseValidationAlert(false);
        }
        this.state.editheSession = fresh;
        this.state.editheLink = { ...createEmptyEditheLink(), journeyActive: true };
        this.state.matrizAtiva = null;
        this.state.matrizOrigem = null;
        this.state.matrizRastreabilidadeEdithe = null;
        this.centerMode = 'edithe';
        this.setFocusPhase('edithe_active');
        this.setRightTab('audit', false);
        this.syncLateralChatLockState();
        this.save();
        if (hasValidCourse) {
            this.handleEditheMessage(rawCourse, undefined, true, 'central');
        }
    }

    public openCentralEditheHelp() {
        if (isDefinitiveAcceptanceCompleted(this.state)) return;
        const sess = this.state.editheSession;
        const helpData = buildStageHelpGuidance(
            sess.currentStep,
            this.state.course || sess.startedForCourse || sess.consolidatedBase?.contextoAcademico || ''
        );
        sess.interactionMode = 'edithe_help';
        sess.editheGuidance = {
            mode: 'contextual_help',
            title: `EDITHE · Orientação da Etapa (${sess.currentStep})`,
            message: helpData.message,
            examples: helpData.examples,
            nextActionCue: helpData.nextActionCue,
            stageStep: sess.currentStep
        };
        this.editheInteractionSource = 'edithe_help';
        this.centerMode = 'edithe';
        this.setFocusPhase('edithe_active');
        this.save();
        setTimeout(() => {
            const helpInp = document.getElementById('eh-edithe-help-input') as HTMLInputElement | null;
            if (helpInp && !helpInp.disabled) helpInp.focus({ preventScroll: true });
        }, 45);
    }

    public queueOrOpenCentralEditheHelp() {
        if (isDefinitiveAcceptanceCompleted(this.state)) return;
        const sess = this.state.editheSession;
        if (
            isRechoiceUsedInWork(this.state) &&
            !sess?.rechoiceInProgress &&
            Array.isArray(sess?.generatedThemes10) &&
            sess.generatedThemes10.length > 0
        ) {
            return;
        }
        if (this.editheBusy || this.generating10Themes) {
            this.openEditheHelpAfterTurn = true;
            this.render();
            return;
        }
        this.openEditheHelpAfterTurn = false;
        this.openCentralEditheHelp();
    }

    public openCentralMaterialDrawer() {
        if (isDefinitiveAcceptanceCompleted(this.state)) return;
        const sess = this.state.editheSession;
        sess.interactionMode = 'edithe_help';
        if (!sess.editheGuidance || sess.editheGuidance.stageStep !== sess.currentStep) {
            const helpData = buildStageHelpGuidance(
                sess.currentStep,
                this.state.course || sess.startedForCourse || ''
            );
            sess.editheGuidance = {
                mode: 'material_analysis',
                title: 'EDITHE · Material Complementar (Passo H)',
                message: 'Cole abaixo a citação, orientação do professor ou anexe o arquivo/imagem para incorporar à etapa atual.',
                examples: helpData.examples,
                nextActionCue: 'Envie o material aqui na EDITHE para atualizar a etapa automaticamente.',
                stageStep: sess.currentStep
            };
        }
        this.showMaterialBox = true;
        this.editheInteractionSource = 'edithe_help';
        this.centerMode = 'edithe';
        this.setFocusPhase('edithe_active');
        this.save();
        setTimeout(() => {
            const matArea = document.getElementById('eh-material-text-central') as HTMLTextAreaElement | null;
            if (matArea) matArea.focus({ preventScroll: true });
        }, 45);
    }

    public retryLastEditheTurn(overrideSource?: 'central' | 'edithe_help' | 'chat') {
        if (this.editheBusy || this.generating10Themes) return;
        const targetSource = overrideSource || this.editheInteractionSource || 'central';
        if (this.lastFailedGen10) {
            this.handleGenerate10ThemesFromEdithe(targetSource);
            return;
        }
        if (!this.lastFailedEditheTurn) return;
        const { text, attachment, isInitialCourseEntry, source } = this.lastFailedEditheTurn;
        this.handleEditheMessage(text, attachment, Boolean(isInitialCourseEntry), overrideSource || source || targetSource);
    }

    public async handleEditheMessage(
        userText: string,
        attachment?: EditheAttachment,
        isInitialCourseEntry: boolean = false,
        source: 'central' | 'edithe_help' | 'chat' = 'central'
    ) {
        if (this.editheBusy) return;
        if (source === 'chat') {
            if (isLateralChatUnlocked(this.state)) {
                await this.handleTechnicalChatMessage(userText);
                return;
            }
            this.editheError = LATERAL_CHAT_LOCKED_MESSAGE;
            this.syncLateralChatLockState();
            if (this.rightTab !== 'audit') {
                EditheJourneyUI.renderRightHub(this, false);
            }
            this.render();
            return;
        }
        if (isDefinitiveAcceptanceCompleted(this.state)) {
            this.editheError = DEFINITIVE_ACCEPTANCE_LOCKED_MESSAGE;
            this.centerMode = 'edithe';
            if (this.rightTab !== 'audit') {
                EditheJourneyUI.renderRightHub(this, false);
            }
            this.render();
            return;
        }
        if (
            isRechoiceUsedInWork(this.state) &&
            !this.state.editheSession?.rechoiceInProgress &&
            Array.isArray(this.state.editheSession?.generatedThemes10) &&
            this.state.editheSession.generatedThemes10.length > 0
        ) {
            this.editheError = RECHOICE_USED_MESSAGE;
            this.centerMode = 'edithe';
            if (this.rightTab !== 'audit') {
                EditheJourneyUI.renderRightHub(this, false);
            }
            this.render();
            return;
        }
        if (isSessionUsingPreservedDiv002Batch(this.state.editheSession)) {
            this.editheError = 'Modo de conferência do lote preservado (0 novas chamadas à IA): examine e confirme uma das 10 opções na Coluna Central, ou clique em "Reiniciar Teste" / "Novo Trabalho" para iniciar nova orientação.';
            this.centerMode = 'edithe';
            this.setFocusPhase('normal');
            if (this.rightTab !== 'audit') {
                EditheJourneyUI.renderRightHub(this, false);
            }
            this.render();
            return;
        }
        this.editheInteractionSource = source;
        this.editheBusy = true;
        this.editheError = '';
        this.lastFailedEditheTurn = null;
        this.lastFailedGen10 = false;
        this.centerMode = 'edithe';
        if (this.focusPhase !== 'edithe_active') {
            this.focusPhase = 'edithe_active';
            this.leftColCollapsed = true;
            this.rightColCollapsed = true;
            if (this.headerManualOverride === null) this.headerHidden = true;
            this.applyBlurZones();
            this.syncWorkspaceChrome();
        }
        EditheJourneyUI.renderRightHub(this, false);
        this.render();

        const preTurnSession = this.state.editheSession;
        const preTurnSnapshot = preTurnSession
            ? this.cloneSessionStepSnapshot(preTurnSession, this.state.course)
            : null;
        const preStepBackUsed = Boolean(
            preTurnSession?.stepBackUsed || this.state.editheLink?.stepBackUsed
        );
        const preCourseCorrectionUsed = Boolean(
            preTurnSession?.courseCorrectionUsed || this.state.editheLink?.courseCorrectionUsed
        );
        const preExistingSnapshot = preTurnSession?.previousStepSnapshot || null;
        const effectiveInitialCourseEntry =
            Boolean(isInitialCourseEntry) ||
            (Boolean(
                preTurnSession &&
                    preTurnSession.currentStep === 'A' &&
                    !preTurnSession.initialCourseVerified &&
                    !preTurnSession.pendingVerification
            ) &&
                source === 'central' &&
                !isHelpOrDontKnowRequest(userText, source));

        try {
            const wasConfirmedBefore = Boolean(this.state.editheSession?.baseConfirmedByStudent);
            const wasReviewStepBefore = this.state.editheSession?.currentStep === 'I';

            const updatedSession = await this.editheAgent.processStudentTurn(
                this.state.editheSession,
                userText,
                attachment,
                { isInitialCourseEntry: effectiveInitialCourseEntry, interactionSource: source }
            );
            updatedSession.courseCorrectionUsed = Boolean(
                preCourseCorrectionUsed || updatedSession.courseCorrectionUsed
            );
            const mergedStepMap = {
                ...(preTurnSession?.stepBackUsedMap || this.state.editheLink?.stepBackUsedMap || {}),
                ...(updatedSession.stepBackUsedMap || {})
            };
            updatedSession.stepBackUsedMap = mergedStepMap;
            updatedSession.stepBackUsed = Boolean(mergedStepMap[updatedSession.currentStep]);

            if (
                preTurnSnapshot &&
                preTurnSnapshot.currentStep !== updatedSession.currentStep &&
                updatedSession.currentStep !== 'CONFIRMED'
            ) {
                updatedSession.previousStepSnapshot = preTurnSnapshot;
            } else {
                updatedSession.previousStepSnapshot = preExistingSnapshot;
            }
            this.state.editheSession = updatedSession;
            this.pendingAttachment = null;
            this.showMaterialBox = false;
            this.lastFailedEditheTurn = null;

            // REGRA DE OURO (AF1-DIV-001 / M1.01-D02 + Ajuste Contextual):
            // - Nunca alterar o campo antes da confirmação quando houver dúvida real ou sigla pendente.
            // - Se a entrada original for uma sigla válida (ex.: "TI") e o aluno confirmar seu significado acadêmico
            //   (ex.: "Tecnologia da Informação"), a sigla pode permanecer exibida em #course-field sem exigir expansão visual,
            //   enquanto o significado confirmado é registrado na base e consumido na orientação, pesquisa e preparação.
            // - Quando houver ajuste contextual automático pela EDITHE (ex.: "PEDAGOGIA", "pedagogia", "pedagojia", "pedagolia" -> "Pedagogia")
            //   ou correção confirmada de nome por extenso, atualiza o campo de apresentação sem atribuir confirmação inexistente ao aluno.
            const activeCourseRec = updatedSession.records.find(r => {
                const k = String(r.item || '').toLowerCase();
                if (!(k.includes('contexto') || k.includes('curso'))) return false;
                if (r.situacao === 'Confirmado pelo aluno' && Boolean(r.confirmadoAluno)) return true;
                if (r.situacao === 'Ajustado pela EDITHE' && Boolean(r.propostaEdithe || r.proposta)) return true;
                return false;
            });
            const resolvedActiveCourse = activeCourseRec
                ? (activeCourseRec.situacao === 'Confirmado pelo aluno'
                      ? activeCourseRec.confirmadoAluno
                      : (activeCourseRec.propostaEdithe || activeCourseRec.proposta))
                : '';
            if (activeCourseRec && resolvedActiveCourse) {
                const keepAcronymInField =
                    isCourseLengthValid(this.state.course) &&
                    isCourseAcronymLink(activeCourseRec.textoOriginal, resolvedActiveCourse) &&
                    normalizeComparableCourse(this.state.course) ===
                        normalizeComparableCourse(activeCourseRec.textoOriginal);
                if (!keepAcronymInField) {
                    this.state.course = resolvedActiveCourse;
                    if (this.els.course) (this.els.course as HTMLInputElement).value = this.state.course;
                }
                this.update();
            } else if (updatedSession.startedForCourse && !this.state.course.trim() && !updatedSession.pendingVerification) {
                this.state.course = updatedSession.startedForCourse;
                if (this.els.course) (this.els.course as HTMLInputElement).value = this.state.course;
                this.update();
            }

            // Sincronização do vínculo verificável da base (DIV-001 + M1.01-D02)
            const prevLink = this.state.editheLink || createEmptyEditheLink();
            const pendingCourseVerification =
                Boolean(updatedSession.pendingVerification?.awaitingConfirmation) &&
                (String(updatedSession.pendingVerification?.targetItem || '').toLowerCase().includes('contexto') ||
                    String(updatedSession.pendingVerification?.targetItem || '').toLowerCase().includes('curso'));
            if (!updatedSession.baseConfirmedByStudent || updatedSession.pendingVerification?.awaitingConfirmation) {
                this.state.editheLink = {
                    ...prevLink,
                    version: 1,
                    journeyActive: true,
                    confirmedBaseFingerprint: null,
                    confirmedCourse: pendingCourseVerification
                        ? null
                        : resolvedActiveCourse || prevLink.confirmedCourse || null,
                    confirmedCourseInput: pendingCourseVerification
                        ? null
                        : activeCourseRec && isCourseLengthValid(activeCourseRec.textoOriginal)
                          ? activeCourseRec.textoOriginal
                          : prevLink.confirmedCourseInput ?? null
                };
            } else if (!wasConfirmedBefore || wasReviewStepBefore) {
                this.state.editheLink = captureBaseConfirmationSnapshot({
                    session: updatedSession,
                    currentCourse: this.state.course,
                    previousLink: prevLink
                });
            } else {
                this.state.editheLink = {
                    ...prevLink,
                    version: 1,
                    journeyActive: true
                };
            }

            if (!canAdvanceWithValidatedSummary(this.state)) {
                this.state.sumarioReady = false;
                this.state.structureValidated = false;
                this.update();
            } else {
                this.save();
            }

            if (updatedSession.baseConfirmedByStudent && updatedSession.generatedThemes10.length === 0) {
                this.editheBusy = false;
                EditheJourneyUI.renderRightHub(this, false);
                this.render();
                await this.handleGenerate10ThemesFromEdithe(source);
                return;
            }
        } catch (err: any) {
            console.error('[Edithe Error]:', err);
            SystemConfig.log('EditheAgent', 'ERROR', `Erro no atendimento da Edithe: ${err?.message || err}`);
            this.lastFailedEditheTurn = {
                text: userText,
                attachment,
                isInitialCourseEntry: effectiveInitialCourseEntry,
                source
            };
            if (this.state.editheSession?.activeField && !isInitialCourseEntry) {
                this.state.editheSession.activeField.value = userText;
            }
            this.editheError = err?.message || 'Não foi possível obter resposta da Edithe agora. Clique em "Tentar novamente".';
            if (!this.demoMode) {
                this.save();
            }
        } finally {
            this.editheBusy = false;
            const shouldOpenScheduledHelp =
                this.openEditheHelpAfterTurn &&
                !this.editheError &&
                !this.generating10Themes &&
                !this.state.editheSession?.baseConfirmedByStudent;
            if (shouldOpenScheduledHelp) {
                this.openEditheHelpAfterTurn = false;
                if (this.rightTab !== 'audit') {
                    EditheJourneyUI.renderRightHub(this, false);
                }
                this.openCentralEditheHelp();
                return;
            }
            if (this.rightTab !== 'audit') {
                EditheJourneyUI.renderRightHub(this, false);
            }
            this.render();
            const isHelpFocusedNow = this.state.editheSession?.interactionMode === 'edithe_help';
            setTimeout(() => {
                if (isHelpFocusedNow) {
                    const helpInp = document.getElementById('eh-edithe-help-input') as HTMLInputElement | null;
                    if (helpInp && !helpInp.disabled) {
                        helpInp.focus({ preventScroll: true });
                        return;
                    }
                }
                const centralInp = document.getElementById('eh-central-input') as HTMLInputElement | null;
                if (centralInp && !centralInp.disabled) {
                    centralInp.focus({ preventScroll: true });
                }
            }, 45);
        }
    }

    public async handleTechnicalChatMessage(userText: string) {
        if (this.techChatBusy) return;
        const cleanMsg = String(userText || '').trim();
        if (!cleanMsg) return;

        if (this.demoMode) {
            this.techChatError = 'No Modo Teste (0 API), a Edithe IA fica desativada para não consumir tokens.';
            EditheJourneyUI.renderEditorTechnicalChat(this);
            return;
        }
        if (!this.isPaidAutonomousWorkCompleted()) {
            this.techChatError = 'Aguarde os agentes escritores concluírem 100% do trabalho na Fase 3 para liberar a Edithe.';
            EditheJourneyUI.renderEditorTechnicalChat(this);
            return;
        }
        if (this.state.paidWorkFinalizedSaved) {
            this.techChatError = 'Trabalho completo já salvo para impressão. As chamadas à Edithe IA foram encerradas.';
            EditheJourneyUI.renderEditorTechnicalChat(this);
            return;
        }
        if (!isLateralChatUnlocked(this.state)) {
            this.techChatError = LATERAL_CHAT_LOCKED_MESSAGE;
            this.syncLateralChatLockState();
            if (this.rightTab !== 'audit') {
                EditheJourneyUI.renderRightHub(this, false);
            }
            EditheJourneyUI.renderEditorTechnicalChat(this);
            return;
        }

        const sess = this.state.editheSession;
        if (!Array.isArray(sess.technicalMessages)) {
            sess.technicalMessages = [];
        }
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        sess.technicalMessages.push({
            role: 'user',
            text: cleanMsg,
            timestamp: now
        });

        this.techChatBusy = true;
        this.techChatError = '';
        if (this.rightTab === 'suporte') {
            EditheJourneyUI.renderRightHub(this, false);
        }
        EditheJourneyUI.renderEditorTechnicalChat(this);

        try {
            const res = await this.editheAgent.processTechnicalAssistanceTurn(cleanMsg, {
                course: resolveEffectiveAcademicCourse(this.state) || this.state.course,
                theme: this.state.theme,
                sumario: this.state.sumario,
                problema:
                    this.state.matrizAtiva?.problema ||
                    sess.confirmedOptionFrom10?.problema ||
                    sess.consolidatedBase?.problemaPesquisa,
                objetivoGeral:
                    this.state.matrizAtiva?.objetivo_geral ||
                    sess.confirmedOptionFrom10?.objetivoGeral ||
                    sess.consolidatedBase?.objetivoGeral,
                objetivosEspecificos:
                    this.state.matrizAtiva?.objetivos_especificos ||
                    sess.confirmedOptionFrom10?.objetivosEspecificos ||
                    sess.consolidatedBase?.objetivosEspecificos,
                currentSection: this.state.view === 'step2' ? this.state.currentSection : 'Sumário (Home)'
            });

            sess.technicalMessages.push({
                role: 'edithe',
                text: res.reply,
                timestamp: res.timestamp
            });
            this.save();
        } catch (err: any) {
            console.error('[Tech Chat Error]:', err);
            this.techChatError = err?.message || 'Não foi possível obter resposta técnica agora.';
        } finally {
            this.techChatBusy = false;
            if (this.rightTab === 'suporte') {
                EditheJourneyUI.renderRightHub(this, false);
            }
            EditheJourneyUI.renderEditorTechnicalChat(this);
        }
    }

    public async handleGenerate10ThemesFromEdithe(source: 'central' | 'edithe_help' | 'chat' = 'central') {
        if (this.generating10Themes) return;
        if (isDefinitiveAcceptanceCompleted(this.state)) {
            this.editheError = DEFINITIVE_ACCEPTANCE_LOCKED_MESSAGE;
            this.centerMode = 'edithe';
            if (this.rightTab !== 'audit') {
                EditheJourneyUI.renderRightHub(this, false);
            }
            this.render();
            return;
        }
        if (
            isRechoiceUsedInWork(this.state) &&
            !this.state.editheSession?.rechoiceInProgress &&
            Array.isArray(this.state.editheSession?.generatedThemes10) &&
            this.state.editheSession.generatedThemes10.length > 0
        ) {
            this.editheError = RECHOICE_USED_MESSAGE;
            this.centerMode = 'edithe';
            if (this.rightTab !== 'audit') {
                EditheJourneyUI.renderRightHub(this, false);
            }
            this.render();
            return;
        }
        if (isSessionUsingPreservedDiv002Batch(this.state.editheSession)) {
            this.editheError = '';
            this.centerMode = 'edithe';
            this.render();
            return;
        }
        this.editheInteractionSource = source;
        const sess = this.state.editheSession;
        const effectiveCourse = resolveEffectiveAcademicCourse(this.state);
        if (!isCourseLengthValid(this.state.course)) {
            this.editheError = COURSE_MIN_LENGTH_MESSAGE;
            this.showCourseValidationAlert(false);
            this.setRightTab('audit', false);
            this.render();
            return;
        }
        if (!isCourseLengthValid(effectiveCourse)) {
            this.editheError = COURSE_MIN_LENGTH_MESSAGE;
            this.showCourseValidationAlert(false);
            this.setRightTab('audit', false);
            this.render();
            return;
        }
        if (
            !sess.baseConfirmedByStudent ||
            sess.pendingVerification?.awaitingConfirmation ||
            !isConsolidatedBaseComplete(sess.consolidatedBase)
        ) {
            this.editheError = 'Confirme integralmente o Tema-E na tabela de revisão (Passo I) antes de gerar as 10 opções de pesquisa.';
            this.setRightTab('audit', false);
            this.render();
            return;
        }

        this.generating10Themes = true;
        this.editheError = '';
        this.lastFailedGen10 = false;
        this.centerMode = 'edithe';
        if (this.rightTab !== 'audit') {
            EditheJourneyUI.renderRightHub(this, false);
        }
        this.render();

        try {
            // Etapa 2 & 3 Integrada (0 chamadas de IA): Busca Única pelo Tema-E + Checklist Tolerância Zero no Servidor
            let compactDossier: Array<Record<string, unknown>> | undefined = undefined;
            if (BibliographicRagClient.isLiveServerAvailable()) {
                try {
                    const searchReport = await BibliographicRagClient.searchTemaE(
                        sess.consolidatedBase.temaDelimitado,
                        effectiveCourse
                    );
                    if (searchReport && searchReport.validatedWorks.length > 0) {
                        compactDossier = BibliographicRagClient.buildCompactDossierForEdithe(
                            searchReport.validatedWorks,
                            searchReport.citationCards
                        );
                    }
                } catch (ragSearchErr) {
                    SystemConfig.log('SearchAgent', 'WARN', `Busca prévia RAG indisponível no momento: ${ragSearchErr}`);
                }
            }

            // Etapa 4: EDITHE deriva os 10 temas-filho ancorados na base e no dossiê real validado
            const rawThemes10 = await this.editheAgent.generateTenThemesFromBase(
                effectiveCourse,
                sess.consolidatedBase,
                sess.records,
                compactDossier ? { bibliographicDossier: compactDossier } : undefined
            );

            // Etapa 5: Cálculo do Escore Real (0 a 100) das 11 opções (Tema-E constitucional no topo + 10 filhos) + Cofre RAG (Gaveta 3)
            const matrixTemaETitle = EditheAgent.buildConstitutionalMatrixTemaETitle(
                sess.consolidatedBase.temaDelimitado,
                effectiveCourse,
                sess.consolidatedBase
            );
            const buildTemaEOptionObj = (scorePrefix: string, totalScore?: number): EditheThemeOption => ({
                id: 'TEMA-E',
                titulo: matrixTemaETitle,
                descricaoVariacao: `${scorePrefix}Opção matriz original (Tema-E) usada na busca principal do acervo referencial.`,
                enfoqueVariacao: `${scorePrefix}Opção matriz original (Tema-E) usada na busca principal do acervo referencial.`,
                problema: sess.consolidatedBase.problemaPesquisa,
                objetivoGeral: sess.consolidatedBase.objetivoGeral,
                objetivosEspecificos: [...sess.consolidatedBase.objetivosEspecificos],
                originBaseFingerprint: rawThemes10[0]?.originBaseFingerprint || '',
                originThemesFingerprint: rawThemes10[0]?.originThemesFingerprint || '',
                preservaElementosOriginais: true,
                academicScore: totalScore,
                isMatrixTemaEOption: true
            });

            let finalSelectableOptions: EditheThemeOption[] =
                rawThemes10.length > 0
                    ? [buildTemaEOptionObj('[TEMA-E MATRIZ] '), ...rawThemes10]
                    : [...rawThemes10];
            let ragVaultBatchId: string | null = null;
            let ragStudentAlert: EditheSessionState['ragStudentAlert'] = null;

            if (BibliographicRagClient.isLiveServerAvailable() && rawThemes10.length > 0) {
                try {
                    const vaultBatch = await BibliographicRagClient.scoreAndVaultOptions({
                        course: effectiveCourse,
                        temaE: {
                            optionId: 'TEMA-E',
                            isMatrixTemaE: true,
                            title: matrixTemaETitle,
                            problem: sess.consolidatedBase.problemaPesquisa,
                            generalObjective: sess.consolidatedBase.objetivoGeral,
                            specificObjectives: [...sess.consolidatedBase.objetivosEspecificos]
                        },
                        childThemes10: rawThemes10.map(opt => ({
                            optionId: opt.id,
                            isMatrixTemaE: false,
                            title: opt.titulo,
                            problem: opt.problema,
                            generalObjective: opt.objetivoGeral,
                            specificObjectives: [...opt.objetivosEspecificos]
                        }))
                    });

                    if (vaultBatch) {
                        ragVaultBatchId = vaultBatch.vaultBatchId;
                        ragStudentAlert = vaultBatch.studentAlert;
                        const scoreById = new Map(vaultBatch.options11.map(o => [o.optionId, o.score]));

                        const decoratedChildren = rawThemes10.map(opt => {
                            const sc = scoreById.get(opt.id);
                            const scorePrefix = sc
                                ? `[Escore Bibliográfico: ${sc.totalScore}/100 · ${sc.metrics.matchedPrimaryWorksCount} obra(s) vigente(s)] `
                                : '';
                            return {
                                ...opt,
                                descricaoVariacao: `${scorePrefix}${opt.descricaoVariacao}`,
                                enfoqueVariacao: `${scorePrefix}${opt.enfoqueVariacao}`,
                                academicScore: sc?.totalScore
                            };
                        });

                        const temaEScore = scoreById.get('TEMA-E');
                        const temaEScorePrefix = temaEScore
                            ? `[TEMA-E MATRIZ · Escore Bibliográfico: ${temaEScore.totalScore}/100 · ${temaEScore.metrics.matchedPrimaryWorksCount} obra(s) vigente(s)] `
                            : '[TEMA-E MATRIZ] ';

                        finalSelectableOptions = [
                            buildTemaEOptionObj(temaEScorePrefix, temaEScore?.totalScore),
                            ...decoratedChildren
                        ];
                    }
                } catch (scoreErr) {
                    SystemConfig.log('EditheAgent', 'WARN', `Pontuação RAG não aplicada nesta rodada: ${scoreErr}`);
                }
            }

            const usedRechoiceNow = Boolean(
                this.state.editheSession.rechoiceUsed || this.state.editheLink?.rechoiceUsed
            );
            const alertChatWarning =
                ragStudentAlert?.triggered && ragStudentAlert.studentMessagePtBr
                    ? `\n\n⚠️ ${ragStudentAlert.studentMessagePtBr}`
                    : '';

            this.state.theme = '';
            if (this.els.theme) {
                (this.els.theme as HTMLInputElement).value = '';
            }

            this.state.editheSession = {
                ...this.state.editheSession,
                generatedThemes10: finalSelectableOptions,
                generatedThemes10Audit: this.editheAgent.lastTenThemesTelemetry,
                ragVaultBatchId,
                ragStudentAlert,
                provisionalOptionId: null,
                confirmedOptionFrom10: null,
                selectedThemeFrom10: '',
                rechoiceUsed: usedRechoiceNow,
                rechoiceInProgress: false,
                definitiveAcceptance: {
                    accepted: false,
                    declarationChecked: false,
                    acceptedAt: null,
                    optionId: null
                },
                uiMode: 'themes_10',
                messages: [
                    ...this.state.editheSession.messages,
                    {
                        role: 'edithe',
                        text: usedRechoiceNow
                            ? `${RECHOICE_USED_MESSAGE} Examine as novas alternativas e conclua a revisão integral antes do aceite definitivo.${alertChatWarning}`
                            : `Pronto! Realizei a varredura bibliográfica validada e preparei as opções de pesquisa a partir do nosso Tema-E (com escore real de sustentação acadêmica), em destaque na Coluna Central. Selecione 1 opção para preencher o Módulo II automaticamente, revisar todos os elementos e realizar a confirmação definitiva!${alertChatWarning}`,
                        simulatedAction: 'Apresentar opções de pesquisa com escore bibliográfico real na coluna central para seleção, revisão e aceite definitivo.',
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    }
                ]
            };

            this.state.editheLink = captureBaseConfirmationSnapshot({
                session: this.state.editheSession,
                currentCourse: this.state.course,
                previousLink: this.state.editheLink
            });

            this.state.sumarioReady = false;
            this.state.structureValidated = false;

            this.focusPhase = 'edithe_pick_10';
            this.leftColCollapsed = true;
            this.rightColCollapsed = true;
            if (this.headerManualOverride === null) this.headerHidden = true;
            this.applyBlurZones();
            this.syncWorkspaceChrome();
            this.update();
            this.save();
        } catch (err: any) {
            console.error('[Edithe 10 Themes Error]:', err);
            SystemConfig.log('EditheAgent', 'ERROR', `Falha ao gerar as 10 opções de pesquisa: ${err?.message || err}`);
            this.lastFailedGen10 = true;
            this.editheError = err?.message || 'Erro ao gerar as 10 opções de pesquisa. Clique em "Tentar novamente".';
        } finally {
            this.generating10Themes = false;
            if (this.rightTab !== 'audit') {
                EditheJourneyUI.renderRightHub(this, false);
            }
            this.render();
            const card10 = document.getElementById('eh-themes10-card');
            if (card10) {
                setTimeout(() => card10.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
            }
        }
    }

    public selectProvisionalOptionFromEdithe10(optionId: string) {
        if (isDefinitiveAcceptanceCompleted(this.state)) {
            this.editheError = DEFINITIVE_ACCEPTANCE_LOCKED_MESSAGE;
            this.render();
            return;
        }
        selectProvisionalOptionFromEdithe10(this.state, optionId);
        if (this.els.theme) {
            (this.els.theme as HTMLInputElement).value = this.state.theme || '';
        }
        this.state.sumarioReady = false;
        this.state.structureValidated = false;
        this.centerMode = 'edithe';
        if (isSessionUsingPreservedDiv002Batch(this.state.editheSession)) {
            this.setFocusPhase('normal');
        } else {
            this.focusPhase = 'edithe_pick_10';
            this.applyBlurZones();
        }
        this.update();
        this.render();
        this.save();
        const reviewBox = document.getElementById('eh-definitive-review-box');
        if (reviewBox && typeof reviewBox.scrollIntoView === 'function') {
            setTimeout(() => reviewBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
        }
    }

    public toggleDefinitiveDeclaration(checked: boolean) {
        if (isDefinitiveAcceptanceCompleted(this.state)) return;
        setDefinitiveDeclarationChecked(this.state, checked);
        this.update();
        this.render();
        this.save();
    }

    public useSingleRechoiceToEdithe() {
        const res = triggerSingleRechoiceToEdithe(this.state);
        if (!res.allowed) {
            this.editheError = res.message;
            this.render();
            if (this.rightTab !== 'audit') {
                EditheJourneyUI.renderRightHub(this, false);
            }
            return;
        }
        this.editheError = '';
        this.lastFailedEditheTurn = null;
        this.lastFailedGen10 = false;
        if (this.els.theme) {
            (this.els.theme as HTMLInputElement).value = '';
        }
        this.centerMode = 'edithe';
        this.editheInteractionSource = 'central';
        this.setFocusPhase('edithe_active');
        this.setRightTab('audit', false);
        this.update();
        this.render();
        this.save();
    }

    public confirmOptionFromEdithe10(optionId?: string) {
        if (isDefinitiveAcceptanceCompleted(this.state)) {
            this.editheError = DEFINITIVE_ACCEPTANCE_LOCKED_MESSAGE;
            this.render();
            return;
        }
        const isDeclared = Boolean(this.state.editheSession?.definitiveAcceptance?.declarationChecked);
        if (!isDeclared) {
            this.editheError = 'Marque a declaração de leitura integral antes de confirmar definitivamente.';
            this.render();
            return;
        }
        this.editheError = '';
        const evalResult = confirmSelectedOptionFromEdithe10(this.state, optionId, {
            declarationChecked: true
        });
        if (this.els.theme && this.state.theme) {
            (this.els.theme as HTMLInputElement).value = this.state.theme;
        }
        if (!this.state.course.trim() && this.state.editheSession.startedForCourse) {
            this.state.course = this.state.editheSession.startedForCourse;
            if (this.els.course) (this.els.course as HTMLInputElement).value = this.state.course;
        }
        this.state.sumarioReady = false;
        this.state.structureValidated = false;

        const demo = buildDiv002EngineHandoffDemonstration(this.state);
        if (
            demo &&
            demo.stage === 'OPCAO_CONFIRMADA_PRONTA_PARA_MOTOR' &&
            demo.confirmedOption &&
            demo.matrizEntregueAoMotor &&
            demo.rastreabilidadeMotor
        ) {
            this.state.matrizAtiva = demo.matrizEntregueAoMotor;
            this.state.matrizOrigem = 'EDITHE_CONFIRMADA';
            this.state.matrizRastreabilidadeEdithe = demo.rastreabilidadeMotor;

            if (isSessionUsingPreservedDiv002Batch(this.state.editheSession)) {
                try {
                    const precObs = getDiv002PrecisionObservation(demo.confirmedOption.id);
                    errorManagementService.recordDiv002OptionConference({
                        optionId: demo.confirmedOption.id,
                        titulo: demo.confirmedOption.titulo,
                        problema: demo.confirmedOption.problema,
                        objetivoGeral: demo.confirmedOption.objetivoGeral,
                        objetivosEspecificos: [...demo.confirmedOption.objetivosEspecificos],
                        confirmedOptionFingerprint: demo.rastreabilidadeMotor.confirmedOptionFingerprint || '',
                        originTemaETitle: demo.rastreabilidadeMotor.originTemaETitle,
                        originTemaEBaseFingerprint: demo.rastreabilidadeMotor.originTemaEBaseFingerprint,
                        temaEPreserved: demo.temaEPreservedIntact,
                        hasPrecisionObservation: Boolean(precObs),
                        precisionObservationSummary: precObs?.summary
                    });
                } catch (confErr) {
                    console.warn('[DIV-002 conference log warning]:', confErr);
                }

                this.centerMode = 'edithe';
                this.setFocusPhase('normal');
                this.update();
                this.render();
                if (this.rightTab !== 'audit') {
                    EditheJourneyUI.renderRightHub(this, false);
                }
                if (this.els.auditFeedback) {
                    this.els.auditFeedback.style.display = 'block';
                    this.els.auditFeedback.style.background = 'rgba(16, 185, 129, 0.1)';
                    this.els.auditFeedback.style.borderColor = 'var(--g-success)';
                    this.els.auditFeedback.style.color = '#065f46';
                    this.els.auditFeedback.innerHTML = `<div style="display:flex; align-items:flex-start; gap:10px;"><i class="fas fa-check-circle" style="font-size:1.3rem; margin-top:2px;"></i> <div><div style="font-weight:900; text-transform:uppercase; margin-bottom:4px;">${this.escapeFeedbackHtml(demo.confirmedOption.id)} CONFIRMADA · BASE DO MOTOR DEMONSTRADA (0 CHAMADAS À IA)</div>A <strong>MatrizMetodológica</strong> literal (1:1) que segue ao motor foi demonstrada na Coluna Central ao lado do <strong>Tema-E</strong> original preservado intacto (com regeneração e novas chamadas à IA bloqueadas). Conferência registrada na <strong>DIV-002</strong> mantendo o aceite pendente até sua manifestação.</div></div>`;
                }
                this.save();
                const handoffEl = document.getElementById('eh-div002-handoff-demo');
                if (handoffEl) {
                    setTimeout(() => handoffEl.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
                }
                return;
            }
        }

        // Etapa 6 (Última Alça da EDITHE — Módulo 1):
        // 1) Registra escolha na Gaveta 3 (Cofre de Temas)
        // 2) Salva no Banco do Servidor (Gaveta 4) o Pacote Oficial do Módulo 1 com o número e lista ordenada de Objetivos Específicos (= N capítulos de Desenvolvimento)
        // 3) Entrega o Tema Pronto validado no Módulo 2 pronto para criar o Sumário
        let deliveredHandoff: EditheModule1HandoffRecord | null = null;
        if (!isSessionUsingPreservedDiv002Batch(this.state.editheSession)) {
            const confirmedSnap = this.state.editheSession.confirmedOptionFrom10;
            if (this.state.editheSession.ragVaultBatchId && confirmedSnap?.optionId) {
                void BibliographicRagClient.confirmSelectionInVault(
                    this.state.editheSession.ragVaultBatchId,
                    confirmedSnap.optionId
                );
            }

            if (confirmedSnap && Array.isArray(confirmedSnap.objetivosEspecificos) && confirmedSnap.objetivosEspecificos.length > 0) {
                const nSpec = confirmedSnap.objetivosEspecificos.length;
                const chapterPlan = AcademicEngine.calculateChapterStructurePlan(this.state.pages, nSpec);
                const normalizedFont: "Arial" | "Times New Roman" = String(this.state.docFont || '').includes('Times')
                    ? 'Times New Roman'
                    : 'Arial';
                const matchedOpt = this.state.editheSession.generatedThemes10.find(
                    o => o.id === confirmedSnap.optionId
                );
                const deliveredAtIso = confirmedSnap.confirmedAt || new Date().toISOString();
                deliveredHandoff = {
                    handoffId: `m1_handoff_${Date.now()}_${confirmedSnap.optionId.toLowerCase()}`,
                    status: 'PRONTO_PARA_SUMARIO',
                    course:
                        resolveEffectiveAcademicCourse(this.state) ||
                        this.state.editheSession.startedForCourse ||
                        this.state.editheSession.consolidatedBase.contextoAcademico,
                    docFont: normalizedFont,
                    charsPerPage: AcademicEngine.getCharsPerPage(normalizedFont),
                    selectedOptionId: confirmedSnap.optionId,
                    isMatrixTemaE: confirmedSnap.optionId === 'TEMA-E',
                    readyThemeTitle: this.state.theme,
                    problemaPesquisa: confirmedSnap.problema,
                    objetivoGeral: confirmedSnap.objetivoGeral,
                    objetivosEspecificos: [...confirmedSnap.objetivosEspecificos],
                    specificObjectivesCount: nSpec,
                    requiredDevelopmentChaptersCount: chapterPlan.developmentChaptersCount,
                    chapterNumberingPlan: {
                        introChapter: 1,
                        developmentChapters: chapterPlan.developmentChapterNumbers,
                        conclusionChapter: chapterPlan.conclusionChapterNumber
                    },
                    originTemaETitle: confirmedSnap.originTemaETitle,
                    originTemaEBaseFingerprint: confirmedSnap.originBaseFingerprint,
                    confirmedOptionFingerprint: this.state.editheLink?.confirmedOptionFingerprint || '',
                    ragVaultBatchId: this.state.editheSession.ragVaultBatchId || null,
                    academicScore:
                        typeof matchedOpt?.academicScore === 'number' ? matchedOpt.academicScore : null,
                    deliveredAt: deliveredAtIso
                };
                this.state.editheSession.lastModule1Handoff = deliveredHandoff;
                void BibliographicRagClient.saveModule1Handoff(deliveredHandoff);
            }
        }

        this.update();
        this.render();
        if (deliveredHandoff && this.els.auditFeedback) {
            this.els.auditFeedback.style.display = 'block';
            this.els.auditFeedback.style.background = 'rgba(16, 185, 129, 0.1)';
            this.els.auditFeedback.style.borderColor = 'var(--g-success)';
            this.els.auditFeedback.style.color = '#065f46';
            this.els.auditFeedback.innerHTML = `<div style="display:flex; align-items:flex-start; gap:10px;"><i class="fas fa-check-circle" style="font-size:1.3rem; margin-top:2px;"></i> <div><div style="font-weight:900; text-transform:uppercase; margin-bottom:4px;">ENTREGA OFICIAL DA EDITHE CONCLUÍDA (${this.escapeFeedbackHtml(deliveredHandoff.selectedOptionId)})</div>Tema entregue pronto no <strong>Módulo 2</strong> com <strong>${deliveredHandoff.specificObjectivesCount} Objetivos Específicos</strong> salvos no banco (= <strong>${deliveredHandoff.requiredDevelopmentChaptersCount} capítulos principais de Desenvolvimento</strong>: Cap. ${deliveredHandoff.chapterNumberingPlan.developmentChapters.join(', ')} + Conclusão no Cap. ${deliveredHandoff.chapterNumberingPlan.conclusionChapter}). Ajuste o volume se desejar e clique em <strong>Processar Estrutura</strong> para gerar o Sumário.</div></div>`;
        }
        this.save();
        if (evalResult.isSynchronized || Boolean(this.state.editheSession.confirmedOptionFrom10)) {
            this.setFocusPhase('post_theme_execute');
            if (this.els.boxExecute) {
                setTimeout(() => this.els.boxExecute.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
            }
        }
    }

    public loadPreservedDiv002V6Batch() {
        hydrateStateWithPreservedDiv002V6Batch(this.state);
        this.generating10Themes = false;
        this.editheBusy = false;
        this.editheError = '';
        this.lastFailedGen10 = false;
        this.lastFailedEditheTurn = null;
        this.unlockEditheTabs();
        this.centerMode = 'edithe';

        if (this.state.view !== 'home') {
            this.switchView('home');
        }

        if (this.els.course) (this.els.course as HTMLInputElement).value = this.state.course || '';
        if (this.els.theme) (this.els.theme as HTMLInputElement).value = this.state.theme || '';
        if (this.els.auditFeedback) {
            this.els.auditFeedback.style.display = 'none';
            this.els.auditFeedback.innerHTML = '';
        }

        this.setFocusPhase('normal');
        this.setRightTab('acoes', false);
        this.update();
        this.render();
        this.save();

        const card10 = document.getElementById('eh-themes10-card');
        if (card10) {
            setTimeout(() => card10.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
        }
    }

    public clearConfirmedOptionInPreservedConference() {
        if (!this.state.editheSession) return;
        if (isDefinitiveAcceptanceCompleted(this.state)) {
            this.editheError = DEFINITIVE_ACCEPTANCE_LOCKED_MESSAGE;
            this.render();
            return;
        }
        this.state.editheSession.provisionalOptionId = null;
        this.state.editheSession.confirmedOptionFrom10 = null;
        this.state.editheSession.selectedThemeFrom10 = '';
        this.state.editheSession.definitiveAcceptance = {
            accepted: false,
            declarationChecked: false,
            acceptedAt: null,
            optionId: null
        };
        this.state.theme = '';
        this.state.sumarioReady = false;
        this.state.structureValidated = false;
        this.state.matrizAtiva = null;
        this.state.matrizOrigem = null;
        this.state.matrizRastreabilidadeEdithe = null;
        this.state.editheLink = captureBaseConfirmationSnapshot({
            session: this.state.editheSession,
            currentCourse: this.state.course,
            previousLink: this.state.editheLink
        });
        if (this.els.theme) (this.els.theme as HTMLInputElement).value = '';
        if (this.els.auditFeedback) {
            this.els.auditFeedback.style.display = 'none';
            this.els.auditFeedback.innerHTML = '';
        }
        this.centerMode = 'edithe';
        this.setFocusPhase('normal');
        this.update();
        this.render();
        if (this.rightTab !== 'audit') {
            EditheJourneyUI.renderRightHub(this, false);
        }
        this.save();
    }

    public openDiv002ErrorManagement() {
        AdminSettings.focusErrorRecord('DIV-002');
        this.switchView('settings');
    }

    public selectThemeFromEdithe10(picked: EditheThemeOption) {
        if (isDefinitiveAcceptanceCompleted(this.state)) {
            this.editheError = DEFINITIVE_ACCEPTANCE_LOCKED_MESSAGE;
            this.render();
            return;
        }
        if (isCompleteResearchOption(picked)) {
            this.selectProvisionalOptionFromEdithe10(picked.id);
            return;
        }
        this.state.theme = picked.titulo;
        this.state.editheSession.selectedThemeFrom10 = picked.titulo;
        this.state.editheLink = recordSelectedThemeFromEdithe10(this.state.editheLink, picked.titulo);
        if (this.els.theme) {
            (this.els.theme as HTMLInputElement).value = picked.titulo;
        }
        if (!this.state.course.trim() && this.state.editheSession.startedForCourse) {
            this.state.course = this.state.editheSession.startedForCourse;
            if (this.els.course) (this.els.course as HTMLInputElement).value = this.state.course;
        }
        this.state.sumarioReady = false;
        this.state.structureValidated = false;
        this.update();
    }

    public highlightStepModule(step: number | null) {
        const targets = [
            this.els.cardIdentity,
            this.els.cardTheme,
            this.els.cardVolume,
            this.els.boxExecute
        ];
        targets.forEach(el => {
            if (el) el.classList.remove('is-step-hovered');
        });

        if (step === 1 && this.els.cardIdentity) {
            this.els.cardIdentity.classList.add('is-step-hovered');
        } else if (step === 2 && this.els.cardTheme) {
            this.els.cardTheme.classList.add('is-step-hovered');
        } else if (step === 3) {
            if (this.els.cardVolume) this.els.cardVolume.classList.add('is-step-hovered');
            if (this.els.boxExecute) this.els.boxExecute.classList.add('is-step-hovered');
        }
    }

    public focusModuleStep(step: 1 | 2 | 3) {
        if (this.focusPhase === 'welcome_focus' || step === 1 || !isCourseLengthValid(this.state.course)) {
            const targetPhase = (step !== 1 && isCourseLengthValid(this.state.course) && this.state.theme.trim())
                ? 'post_theme_execute'
                : 'editing_identity';
            this.setFocusPhase(targetPhase);
        } else {
            this.leftColCollapsed = false;
            this.applyBlurZones();
            this.syncWorkspaceChrome();
        }

        const pulseInput = (el: HTMLElement | null) => {
            if (!el) return;
            el.classList.remove('input-guided-focus');
            void el.offsetWidth;
            el.classList.add('input-guided-focus');
            el.focus();
            setTimeout(() => {
                el.classList.remove('input-guided-focus');
            }, 2400);
        };

        if (this.focusPhase === 'editing_identity' || step === 1) {
            if (this.els.cardIdentity) this.els.cardIdentity.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            pulseInput(this.els.course as HTMLElement);
        } else if (step === 2) {
            if (this.els.cardTheme) this.els.cardTheme.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            pulseInput(this.els.theme as HTMLElement);
        } else if (step === 3) {
            if (this.els.cardVolume) this.els.cardVolume.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            if (this.els.slider) (this.els.slider as HTMLInputElement).focus();
            this.highlightStepModule(3);
            setTimeout(() => this.highlightStepModule(null), 1800);
        }
    }

    public startFirstStepFocus() {
        this.focusModuleStep(1);
    }

    public restoreSavedDraft() {
        if (!this.savedDraft) return;
        const draft = this.savedDraft;
        this.state = {
            ...this.state,
            ...draft,
            view: 'home',
            editheSession: draft?.editheSession || EditheAgent.createInitialState(draft?.course || '')
        };
        this.state.paidFullWorkCompleted = typeof draft?.paidFullWorkCompleted === 'boolean'
            ? draft.paidFullWorkCompleted
            : this.areAllTextualSectionsFilled();
        this.state.paidWorkFinalizedSaved = Boolean(draft?.paidWorkFinalizedSaved);
        if (this.state.editorContent?.['REFERÊNCIAS'] && !this.state.editorContent['Referências']) {
            this.state.editorContent['Referências'] = this.state.editorContent['REFERÊNCIAS'];
        }
        this.state.editheLink = reconcileRestoredEditheState(this.state);
        EditheAgent.purgeLegacyUnverifiedThemes10(this.state.editheSession, this.state.course);
        if (!canAdvanceWithValidatedSummary(this.state)) {
            this.state.sumarioReady = false;
            this.state.structureValidated = false;
        }
        if (this.els.course) (this.els.course as HTMLInputElement).value = this.state.course || '';
        if (this.els.theme) (this.els.theme as HTMLInputElement).value = this.state.theme || '';
        if (this.els.slider && this.state.pages) (this.els.slider as HTMLInputElement).value = String(this.state.pages);
        if (this.els.docFontSelect) (this.els.docFontSelect as HTMLSelectElement).value = this.state.docFont || 'Arial';

        if (hasEditheJourneyTrace(this.state.editheSession, this.state.editheLink)) {
            this.unlockEditheTabs();
        }
        const shouldResumeEditheCenter =
            !this.state.sumario &&
            hasEditheJourneyTrace(this.state.editheSession, this.state.editheLink) &&
            (Boolean(this.state.editheSession.rechoiceInProgress) ||
                (Array.isArray(this.state.editheSession.generatedThemes10) &&
                    this.state.editheSession.generatedThemes10.length > 0));
        this.centerMode = shouldResumeEditheCenter ? 'edithe' : 'a4';
        this.editorRightTab = 'preview';
        this.edUngroupTabs = false;
        this.edGroupedTab = 'preview';
        this.edWorkspaceSubtab = 'editor';
        this.setFocusPhase('normal');
        this.syncLateralChatLockState();
        this.update();
    }

    public resetToCleanWelcome(targetView: 'home' | 'dashboard' = 'home') {
        const wasDemo = this.demoMode;
        this.demoMode = false;
        // Guarda o rascunho atual antes de limpar somente se não estiver em Modo Demo
        if (!wasDemo && ((this.state.course && this.state.course.trim()) || (this.state.theme && this.state.theme.trim()) || (this.state.sumario && this.state.sumario.trim()))) {
            this.savedDraft = { ...this.state };
        }
        this.state.course = '';
        this.state.theme = '';
        this.state.pages = 22;
        this.state.sumario = '';
        this.state.sumarioReady = false;
        this.state.structureValidated = false;
        this.state.auditResult = null;
        this.state.editorContent = {};
        this.state.currentSection = 'Capa';
        this.state.documentProfile = 'academico_nbr14724';
        this.state.citationStyle = 'nbr10520_2023';
        this.state.activeStructure = [...ABNT_MANDATORY_PRE_TEXTUAL];
        this.state.view = targetView;
        this.state.editheSession = EditheAgent.createInitialState('');
        this.state.editheLink = createEmptyEditheLink();
        this.state.matrizAtiva = null;
        this.state.matrizOrigem = null;
        this.state.matrizRastreabilidadeEdithe = null;
        this.state.paidFullWorkCompleted = false;
        this.state.paidWorkFinalizedSaved = false;

        this.centerMode = 'a4';
        this.focusPhase = 'welcome_focus';
        this.homeLeftUserResized = false;
        this.headerManualOverride = null;
        this.headerHidden = false;
        this.leftColCollapsed = false;
        this.rightColCollapsed = false;
        this.fabMenuOpen = false;
        this.rightTab = 'audit';
        this.editheUnlocked = false;
        this.editheError = '';
        this.techChatBusy = false;
        this.techChatError = '';
        this.editorRightTab = 'preview';
        this.edUngroupTabs = false;
        this.edGroupedTab = 'preview';
        this.edWorkspaceSubtab = 'editor';
        this.pendingAttachment = null;
        this.showMaterialBox = false;
        this.peekRecords = false;

        if (this.els.course) (this.els.course as HTMLInputElement).value = '';
        if (this.els.theme) (this.els.theme as HTMLInputElement).value = '';
        if (this.els.slider) (this.els.slider as HTMLInputElement).value = '22';
        if (this.els.auditFeedback) {
            this.els.auditFeedback.style.display = 'none';
            this.els.auditFeedback.innerHTML = '';
        }
        if (this.els.tabRightSuporte) (this.els.tabRightSuporte as HTMLButtonElement).disabled = true;
        if (this.els.tabRightAcoes) (this.els.tabRightAcoes as HTMLButtonElement).disabled = true;
        if (this.els.iconEditheLock) this.els.iconEditheLock.className = 'fas fa-lock';
        this.highlightStepModule(null);
        this.setRightTab('audit', false);
        this.syncLateralChatLockState();
        this.applyBlurZones();
        this.switchView(targetView);
    }

    private renderWelcomeCenter() {
        if (!this.els.preview) return;
        const hasSavedDraft = Boolean(
            this.savedDraft && (
                (this.savedDraft.course && String(this.savedDraft.course).trim()) ||
                (this.savedDraft.theme && String(this.savedDraft.theme).trim()) ||
                (this.savedDraft.sumario && String(this.savedDraft.sumario).trim())
            )
        );
        const rawDraftCourse = hasSavedDraft && this.savedDraft.course
            ? String(this.savedDraft.course).trim()
            : '';
        const clippedCourse = rawDraftCourse
            ? `${rawDraftCourse.slice(0, 28)}${rawDraftCourse.length > 28 ? '…' : ''}`
            : '';
        const safeDraftCourseLabel = clippedCourse
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');

        this.els.preview.innerHTML = `
            <div class="alfa-welcome-wrap">
                <section class="alfa-welcome-panel" aria-labelledby="alfa-welcome-heading">
                    <div class="alfa-welcome-kicker">
                        <span>Editor Alfa</span>
                        <span aria-hidden="true">·</span>
                        <span>Fase 1 — Criação do Sumário</span>
                        <span aria-hidden="true">·</span>
                        <span>Padrão ABNT</span>
                    </div>

                    <h1 id="alfa-welcome-heading" class="alfa-welcome-title">BEM-VINDO AO EDITOR ALFA: CONECTOR DE MUNDOS</h1>

                    <div class="alfa-welcome-cards-grid">
                        <div class="alfa-welcome-text-card">
                            <p class="alfa-welcome-lead" style="margin:0;">
                                Este é o seu espaço de estruturação acadêmica assistida. Antes de redigir os capítulos, vamos organizar a identidade e o esqueleto lógico do seu trabalho com clareza e segurança metodológica.
                            </p>
                        </div>
                        <div class="alfa-welcome-text-card">
                            <div style="display:flex; align-items:flex-start; gap:12px;">
                                <i class="fas fa-compass" style="color:#d97706; font-size:1.2rem; margin-top:2px; flex-shrink:0;"></i>
                                <div>
                                    <strong style="color:#0a192f; display:block; margin-bottom:4px;">Você não precisa ter um tema pronto nem dominar metodologia para começar.</strong>
                                    <span style="color:#334155; font-size:0.92rem; line-height:1.5;">Mesmo que tenha apenas o nome do curso ou uma ideia vaga, nossa orientação ajuda a transformar isso em uma proposta delimitada.</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="alfa-welcome-divider"></div>

                    <h2 class="alfa-welcome-section-heading">Como dar os primeiros passos</h2>

                    <div class="alfa-welcome-steps">
                        <div class="alfa-step-card" role="button" tabindex="0" data-step-target="1" aria-label="Passo 1: Preencha o Módulo de Identidade à esquerda">
                            <span class="alfa-step-seal alfa-step-seal--lg" aria-hidden="true">1</span>
                            <div>
                                <div class="alfa-step-title">Preencha o Módulo de Identidade à esquerda</div>
                                <div class="alfa-step-desc">
                                    Escolha a fonte tipográfica do documento (<em>Arial</em> ou <em>Times New Roman</em>) e informe seu <strong>Curso, Graduação ou Disciplina</strong>.
                                </div>
                            </div>
                            <span class="alfa-step-cue"><i class="fas fa-arrow-left"></i> Módulo 1</span>
                        </div>

                        <div class="alfa-step-card" role="button" tabindex="0" data-step-target="2" aria-label="Passo 2: Construa e selecione seu tema com a Edithe para preencher o Módulo 2">
                            <span class="alfa-step-seal alfa-step-seal--lg" aria-hidden="true">2</span>
                            <div>
                                <div class="alfa-step-title">Construa e confirme sua escolha com a Edithe</div>
                                <div class="alfa-step-desc">
                                    Clique em <strong>Analisar e Sugerir Temas</strong> para ativar a orientação passo a passo, gerar opções fundamentadas, revisar a base integral no quadro único e preencher o <strong>Módulo de Delimitação</strong> automaticamente após sua escolha.
                                </div>
                            </div>
                            <span class="alfa-step-cue"><i class="fas fa-arrow-left"></i> Módulo 2</span>
                        </div>

                        <div class="alfa-step-card" role="button" tabindex="0" data-step-target="3" aria-label="Passo 3: Defina o volume e processe a estrutura no Módulo 3">
                            <span class="alfa-step-seal alfa-step-seal--lg" aria-hidden="true">3</span>
                            <div>
                                <div class="alfa-step-title">Defina o volume e processe a estrutura</div>
                                <div class="alfa-step-desc">
                                    Ajuste o número de páginas estimado e clique em <strong>Processar Estrutura</strong> para gerar seu Sumário ABNT auditado aqui nesta coluna central.
                                </div>
                            </div>
                            <span class="alfa-step-cue"><i class="fas fa-arrow-left"></i> Módulo 3</span>
                        </div>
                    </div>

                    <div class="alfa-welcome-actions" style="flex-wrap:wrap;">
                        <button type="button" id="btn-welcome-start" class="alfa-btn-primary">
                            <i class="fas fa-arrow-left"></i> Iniciar Primeiro Passo
                        </button>
                        <button type="button" id="btn-welcome-div002-v6" class="alfa-btn-ghost" style="border-color:#0f172a; color:#0f172a; background:#f8fafc; font-weight:800;" title="Abrir as 10 opções reais preservadas da DIV-002 v6 para exame, seleção e confirmação (0 chamadas à IA)">
                            <i class="fas fa-clipboard-check" style="color:#d97706;"></i> Conferir Lote Real Preservado · DIV-002 (10 Opções, 0 chamadas IA)
                        </button>
                        ${hasSavedDraft ? `
                            <button type="button" id="btn-welcome-restore" class="alfa-btn-ghost" title="Restaurar o último rascunho salvo no navegador">
                                <i class="fas fa-clock-rotate-left"></i> Retomar último rascunho${safeDraftCourseLabel ? ` (${safeDraftCourseLabel})` : ''}
                            </button>
                        ` : ''}
                    </div>
                </section>
            </div>
        `;

        const stepCards = this.els.preview.querySelectorAll('.alfa-step-card');
        stepCards.forEach((cardEl: Element) => {
            const el = cardEl as HTMLElement;
            const stepNum = Number(el.getAttribute('data-step-target')) as 1 | 2 | 3;
            el.addEventListener('mouseenter', () => this.highlightStepModule(stepNum));
            el.addEventListener('mouseleave', () => this.highlightStepModule(null));
            el.addEventListener('focus', () => this.highlightStepModule(stepNum));
            el.addEventListener('blur', () => this.highlightStepModule(null));
            el.addEventListener('click', () => this.focusModuleStep(stepNum));
            el.addEventListener('keydown', (ev: KeyboardEvent) => {
                if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    this.focusModuleStep(stepNum);
                }
            });
        });

        const btnStart = document.getElementById('btn-welcome-start');
        if (btnStart) {
            btnStart.onclick = () => this.startFirstStepFocus();
        }
        const btnDiv002V6 = document.getElementById('btn-welcome-div002-v6');
        if (btnDiv002V6) {
            btnDiv002V6.onclick = () => this.loadPreservedDiv002V6Batch();
        }
        const btnRestore = document.getElementById('btn-welcome-restore');
        if (btnRestore) {
            btnRestore.onclick = () => this.restoreSavedDraft();
        }
        this.triggerWelcomeAutoScroll();
    }

    private welcomeScrollTimer: any = null;

    public triggerWelcomeAutoScroll() {
        if (this.focusPhase !== 'welcome_focus' || this.state.sumario) return;
        if (this.welcomeScrollTimer) {
            clearTimeout(this.welcomeScrollTimer);
            this.welcomeScrollTimer = null;
        }

        this.welcomeScrollTimer = setTimeout(() => {
            if (this.focusPhase !== 'welcome_focus' || this.state.sumario) return;
            if (typeof window === 'undefined' || typeof window.scrollBy !== 'function') return;

            let scrolled = 0;
            const totalToScroll = 120; // px
            const duration = 2600; // ms (bem lento)
            const startTime = performance.now();

            const cancelHandler = () => {
                window.removeEventListener('wheel', cancelHandler);
                window.removeEventListener('touchstart', cancelHandler);
                window.removeEventListener('pointerdown', cancelHandler);
                window.removeEventListener('keydown', cancelHandler);
                if (animFrameId) cancelAnimationFrame(animFrameId);
            };

            window.addEventListener('wheel', cancelHandler, { passive: true });
            window.addEventListener('touchstart', cancelHandler, { passive: true });
            window.addEventListener('pointerdown', cancelHandler, { passive: true });
            window.addEventListener('keydown', cancelHandler, { passive: true });

            let animFrameId: number;
            const step = (currentTime: number) => {
                const elapsed = currentTime - startTime;
                const progress = Math.min(elapsed / duration, 1);
                const ease = progress * (2 - progress);
                const targetScroll = ease * totalToScroll;
                const delta = targetScroll - scrolled;
                scrolled = targetScroll;

                window.scrollBy({ top: delta, behavior: 'auto' });

                if (progress < 1 && this.focusPhase === 'welcome_focus') {
                    animFrameId = requestAnimationFrame(step);
                } else {
                    cancelHandler();
                }
            };

            animFrameId = requestAnimationFrame(step);
        }, 800);
    }

    public render() {
        if(!this.els.preview) return;
        this.els.preview.classList.toggle('is-edithe-mode', this.state.view === 'home' && this.centerMode === 'edithe');
        if (this.state.view === 'home') {
            if (this.centerMode === 'edithe') {
                EditheJourneyUI.renderCentralJourney(this);
            } else if (this.state.sumario) {
                this.els.preview.innerHTML = `
                    <div class="ws-home-a4-topbar">
                        <button type="button" id="btn-new-work-center" class="ws-btn-ui" style="background:#ffffff; color:#334155; border:1px solid #cbd5e1;">
                            <i class="fas fa-file-circle-plus"></i> NOVO TRABALHO / BOAS-VINDAS
                        </button>
                        ${this.editheUnlocked ? `
                            <button type="button" id="btn-back-to-edithe" class="ws-btn-ui" style="background:#0a192f; color:#fff;">
                                <i class="fas fa-brain" style="color:var(--g-gold);"></i> REVER JORNADA EDITHE / 10 TEMAS
                            </button>
                        ` : '<span></span>'}
                    </div>
                    <div style="margin:8px 16px 4px; padding:10px 14px; border-radius:10px; background:#eff6ff; border:1px solid #bfdbfe; color:#1e3a8a; font-size:0.78rem; line-height:1.45;">
                        <strong><i class="fas fa-info-circle"></i> Numeração Provisória da Fase 1 (Apenas Páginas Textuais):</strong>
                        Este Sumário inicial conta exclusivamente as <strong>${Number(this.state.pages) || 22} páginas textuais</strong> (partindo da Introdução na pág. 1).
                        <strong>O Sumário Final terá numeração distinta:</strong> após a conclusão do trabalho, ele será convertido automaticamente somando as folhas pré-textuais obrigatórias pela ABNT NBR 14724 (iniciando na Folha de Rosto, sem contar Capa nem Ficha Catalográfica) e eventuais páginas opcionais inseridas na Fase 4.
                    </div>
                    <div class="ws-a4-stage" id="home-a4-stage">
                        <div class="ws-a4-scale" id="home-a4-scale">
                            <div class="ws-a4" style="font-family:${this.state.docFont || 'Arial'};">${AcademicEngine.renderTOC(this.state.sumario, this.state.pages, this.state.docFont || 'Arial')}</div>
                        </div>
                    </div>
                `;
                this.syncHomeA4Scale();
                if (typeof requestAnimationFrame === 'function') {
                    requestAnimationFrame(() => this.syncHomeA4Scale());
                }
                const btnNewWork = document.getElementById('btn-new-work-center');
                if (btnNewWork) {
                    btnNewWork.onclick = () => {
                        if (this.demoMode) this.exitDemoExampleMode('dashboard');
                        else this.resetToCleanWelcome();
                    };
                }
                const btnBack = document.getElementById('btn-back-to-edithe');
                if (btnBack) {
                    btnBack.onclick = () => {
                        this.centerMode = 'edithe';
                        this.setFocusPhase(this.state.editheSession.generatedThemes10.length > 0 ? 'edithe_pick_10' : 'edithe_active');
                    };
                }
            } else {
                this.renderWelcomeCenter();
            }
        }
        if(this.state.view === 'step2') this.syncEditorUI();
    }

    private fabInactivityTimer: any = null;
    private fabAutoCloseTimer: any = null;
    private fabBtnIdleTimer: any = null;

    public resetFabInactivityTimers() {
        const fabRootEl = document.getElementById('alfa-fab-root');
        if (fabRootEl) {
            fabRootEl.classList.remove('is-inactive');
            fabRootEl.classList.remove('is-btn-idle');
        }
        if (this.fabInactivityTimer) {
            clearTimeout(this.fabInactivityTimer);
            this.fabInactivityTimer = null;
        }
        if (this.fabAutoCloseTimer) {
            clearTimeout(this.fabAutoCloseTimer);
            this.fabAutoCloseTimer = null;
        }
        if (this.fabBtnIdleTimer) {
            clearTimeout(this.fabBtnIdleTimer);
            this.fabBtnIdleTimer = null;
        }

        if (this.fabMenuOpen) {
            this.fabInactivityTimer = setTimeout(() => {
                const root = document.getElementById('alfa-fab-root');
                if (root && this.fabMenuOpen) {
                    root.classList.add('is-inactive');
                }
            }, 15000); // 15 segundos sem atividade -> menu e botão ficam meio transparentes tipo vidro
            (this.fabInactivityTimer as any)?.unref?.();

            this.fabAutoCloseTimer = setTimeout(() => {
                if (this.fabMenuOpen) {
                    this.fabMenuOpen = false;
                    this.resetFabInactivityTimers();
                    this.syncWorkspaceChrome();
                }
            }, 60000); // 60 segundos com menu aberto sem interação -> fecha sozinho
            (this.fabAutoCloseTimer as any)?.unref?.();
        } else {
            this.fabBtnIdleTimer = setTimeout(() => {
                const root = document.getElementById('alfa-fab-root');
                if (root && !this.fabMenuOpen) {
                    root.classList.add('is-btn-idle');
                }
            }, 8000); // 8 segundos sem interação -> botão quadrado fica meio transparente para não interferir na leitura
            (this.fabBtnIdleTimer as any)?.unref?.();
        }
    }

    public enterDemoExampleMode(targetView: 'home' | 'step2' = 'home') {
        const baseSample = safeDeepClone(DEMO_SAMPLE_STATE);
        const savedDemo = StorageService.loadDemoTest();
        const sample = savedDemo
            ? {
                  ...baseSample,
                  ...savedDemo,
                  editorContent: {
                      ...baseSample.editorContent,
                      ...(savedDemo.editorContent || {})
                  },
                  activeStructure:
                      Array.isArray(savedDemo.activeStructure) && savedDemo.activeStructure.length > 0
                          ? savedDemo.activeStructure
                          : baseSample.activeStructure
              }
            : baseSample;

        if (!this.demoMode && ((this.state.course && this.state.course.trim()) || (this.state.theme && this.state.theme.trim()) || (this.state.sumario && this.state.sumario.trim()))) {
            this.savedDraft = safeDeepClone(this.state);
        }
        this.demoMode = true;
        this.editheUnlocked = false;
        this.editheError = '';
        this.centerMode = 'a4';
        this.focusPhase = 'normal';
        this.leftColCollapsed = false;
        this.rightColCollapsed = false;
        this.headerHidden = false;
        this.rightTab = 'audit';
        this.state = {
            ...this.state,
            course: sample.course,
            theme: sample.theme,
            pages: sample.pages,
            docFont: sample.docFont,
            sumario: sample.sumario,
            sumarioReady: true,
            structureValidated: true,
            auditResult: baseSample.auditResult,
            currentSection: sample.currentSection || baseSample.currentSection,
            documentProfile: sample.documentProfile || 'academico_nbr14724',
            citationStyle: sample.citationStyle || 'nbr10520_2023',
            editorContent: sample.editorContent,
            activeStructure: Array.isArray(sample.activeStructure) && sample.activeStructure.length > 0
                ? [...sample.activeStructure]
                : [...baseSample.activeStructure],
            editheSession: EditheAgent.createInitialState(sample.course),
            editheLink: createEmptyEditheLink(),
            matrizAtiva: null,
            matrizOrigem: null,
            matrizRastreabilidadeEdithe: null,
            paidFullWorkCompleted: false,
            paidWorkFinalizedSaved: false
        };
        if (this.els.course) (this.els.course as HTMLInputElement).value = this.state.course;
        if (this.els.theme) (this.els.theme as HTMLInputElement).value = this.state.theme;
        if (this.els.slider) (this.els.slider as HTMLInputElement).value = String(this.state.pages);
        if (this.els.docFontSelect) (this.els.docFontSelect as HTMLSelectElement).value = this.state.docFont;
        this.applyBlurZones();
        this.switchView(targetView);
    }

    public exitDemoExampleMode(targetView: 'dashboard' | 'home' = 'dashboard') {
        this.portalTab = 'painel';
        this.resetToCleanWelcome(targetView);
    }

    private landOnPresentationDashboard() {
        if (this.demoMode) {
            this.resetToCleanWelcome('dashboard');
            return;
        }
        this.demoMode = false;
        this.portalTab = 'painel';
        this.switchView('dashboard');
    }

    public enterSubscriberWorkspace(targetView: 'home' | 'step2' = 'home') {
        if (this.demoMode) {
            this.resetToCleanWelcome('home');
        }
        this.demoMode = false;
        this.portalTab = 'painel';
        if (targetView === 'step2' && !this.state.sumario) {
            this.switchView('home');
            return;
        }
        this.switchView(targetView);
    }

    public loadAdminEditableTestProject(targetView: 'home' | 'step2' = 'step2') {
        if (!AuthClient.isAdmin()) {
            this.showDemoBlockedModal('Acesso exclusivo da conta Administradora.');
            return;
        }
        const sample = safeDeepClone(ADMIN_TEST_SAMPLE_STATE);
        if (!this.demoMode && ((this.state.course && this.state.course.trim()) || (this.state.theme && this.state.theme.trim()) || (this.state.sumario && this.state.sumario.trim()))) {
            this.savedDraft = safeDeepClone(this.state);
        }

        const nowIso = new Date().toISOString();
        const optId = 'OPT-01';
        const session = EditheAgent.createInitialState(sample.course);
        session.active = true;
        session.startedForCourse = sample.course;
        session.initialCourseVerified = true;
        session.currentStep = 'CONFIRMED';
        session.baseConfirmedByStudent = true;
        session.provisionalOptionId = optId;
        session.selectedThemeFrom10 = sample.theme;
        session.confirmedOptionFrom10 = {
            optionId: optId,
            titulo: sample.theme,
            descricaoVariacao: 'Variação acadêmica padrão ABNT (projeto de teste integral sem consumo de API)',
            problema: sample.matrizAtiva.problema,
            objetivoGeral: sample.matrizAtiva.objetivo_geral,
            objetivosEspecificos: [...sample.matrizAtiva.objetivos_especificos],
            originTemaETitle: sample.theme,
            originBaseFingerprint: 'admin_test_fp_v1',
            originThemesFingerprint: 'admin_test_themes_v1',
            preservaElementosOriginais: true,
            confirmedAt: nowIso
        };
        session.definitiveAcceptance = {
            accepted: true,
            declarationChecked: true,
            acceptedAt: nowIso,
            optionId: optId
        };

        const editheLink: EditheLinkState = {
            ...createEmptyEditheLink(),
            journeyActive: true,
            confirmedCourse: sample.course,
            confirmedCourseInput: sample.course,
            confirmedTheme: sample.theme,
            confirmedBaseFingerprint: 'admin_test_fp_v1',
            confirmedAt: nowIso,
            originTemaETitle: sample.theme,
            originTemaEBaseFingerprint: 'admin_test_fp_v1',
            provisionalOptionId: optId,
            confirmedOptionId: optId,
            confirmedOptionBase: {
                descricaoVariacao: 'Variação acadêmica padrão ABNT (projeto de teste integral sem consumo de API)',
                problemaPesquisa: sample.matrizAtiva.problema,
                objetivoGeral: sample.matrizAtiva.objetivo_geral,
                objetivosEspecificos: [...sample.matrizAtiva.objetivos_especificos],
                preservaElementosOriginais: true
            },
            definitiveAccepted: true,
            definitiveDeclarationChecked: true,
            definitiveAcceptedAt: nowIso
        };

        this.demoMode = false;
        this.editheUnlocked = true;
        this.editheError = '';
        this.portalTab = 'painel';
        this.centerMode = 'a4';
        this.focusPhase = 'normal';
        this.leftColCollapsed = false;
        this.rightColCollapsed = false;
        this.headerHidden = false;
        this.rightTab = 'audit';

        this.state = {
            ...this.state,
            course: sample.course,
            theme: sample.theme,
            pages: sample.pages,
            docFont: sample.docFont,
            documentProfile: sample.documentProfile,
            citationStyle: sample.citationStyle,
            sumario: sample.sumario,
            sumarioReady: true,
            structureValidated: true,
            auditResult: sample.auditResult,
            currentSection: sample.currentSection,
            activeStructure: [...sample.activeStructure],
            editorContent: sample.editorContent,
            matrizAtiva: sample.matrizAtiva,
            matrizOrigem: null,
            matrizRastreabilidadeEdithe: null,
            editheSession: session,
            editheLink,
            paidFullWorkCompleted: true,
            paidWorkFinalizedSaved: true
        };

        if (this.els.course) (this.els.course as HTMLInputElement).value = this.state.course;
        if (this.els.theme) (this.els.theme as HTMLInputElement).value = this.state.theme;
        if (this.els.slider) (this.els.slider as HTMLInputElement).value = String(this.state.pages);
        if (this.els.docFontSelect) (this.els.docFontSelect as HTMLSelectElement).value = this.state.docFont;

        this.applyBlurZones();
        this.update();
        this.save();
        this.switchView(targetView);
    }

    private setLoginModalMode(mode: 'login' | 'register' | 'change_password') {
        this.loginModalMode = mode;
        const nameWrap = document.getElementById('login-name-wrap');
        const emailWrap = document.getElementById('login-email-wrap');
        const passLabel = document.getElementById('login-pass-label');
        const newPassWrap = document.getElementById('login-new-pass-wrap');
        const confirmPassWrap = document.getElementById('login-confirm-pass-wrap');
        const voucherWrap = document.getElementById('login-voucher-wrap');
        const banner = document.getElementById('login-mode-banner');
        const fb = document.getElementById('login-auth-feedback');
        const submitBtn = this.els.btnSubmitLogin as HTMLButtonElement | null;
        if (fb) fb.style.display = 'none';

        document.querySelectorAll<HTMLButtonElement>('[data-login-mode]').forEach((b) => {
            const isAct = b.getAttribute('data-login-mode') === mode;
            b.style.background = isAct ? '#0a192f' : '#f1f5f9';
            b.style.color = isAct ? '#fff' : '#334155';
        });

        const isLoggedIn = AuthClient.isLoggedIn();
        if (nameWrap) nameWrap.style.display = mode === 'register' ? 'block' : 'none';
        if (emailWrap) emailWrap.style.display = mode === 'change_password' && isLoggedIn ? 'none' : 'block';
        if (newPassWrap) newPassWrap.style.display = mode === 'change_password' ? 'block' : 'none';
        if (confirmPassWrap) confirmPassWrap.style.display = mode === 'change_password' ? 'block' : 'none';
        if (voucherWrap) voucherWrap.style.display = mode === 'register' ? 'block' : 'none';
        if (passLabel) {
            passLabel.textContent = mode === 'change_password' ? 'SENHA ATUAL' : 'SENHA';
        }

        if (banner) {
            banner.innerText =
                mode === 'change_password'
                    ? isLoggedIn
                        ? 'Altere sua senha abaixo. A nova senha passa a valer imediatamente.'
                        : 'Informe seu e-mail, a senha atual e escolha uma nova senha.'
                    : mode === 'register'
                    ? 'Crie sua conta com nome, e-mail e senha.'
                    : 'Entre com seu e-mail e senha para acessar sua conta e seus projetos.';
        }
        if (submitBtn) {
            submitBtn.innerHTML =
                mode === 'change_password'
                    ? '<i class="fas fa-key"></i> SALVAR NOVA SENHA'
                    : mode === 'register'
                    ? '<i class="fas fa-user-plus"></i> CRIAR CONTA E ENTRAR'
                    : '<i class="fas fa-sign-in-alt"></i> ENTRAR NO SISTEMA';
        }
    }

    public openLoginModal(initialMode: 'login' | 'register' | 'change_password' = 'login') {
        const modal = this.els.modalLogin as HTMLElement | null;
        if (!modal) return;
        const auth = AuthClient.getPortalAuthSummary();
        if (this.els.loginName && auth.name) (this.els.loginName as HTMLInputElement).value = auth.name;
        if (this.els.loginEmail && auth.email) (this.els.loginEmail as HTMLInputElement).value = auth.email;
        const resetPassInput = (el: HTMLElement | null, btnId: string) => {
            if (!el) return;
            (el as HTMLInputElement).type = 'password';
            const btn = document.getElementById(btnId);
            if (btn) btn.innerHTML = '<i class="fas fa-eye"></i>';
        };
        resetPassInput(this.els.loginPass, 'btn-toggle-login-pass');
        resetPassInput(this.els.loginNewPass, 'btn-toggle-login-new-pass');
        resetPassInput(this.els.loginConfirmPass, 'btn-toggle-login-confirm-pass');
        if (this.els.loginPass) (this.els.loginPass as HTMLInputElement).value = '';
        if (this.els.loginNewPass) (this.els.loginNewPass as HTMLInputElement).value = '';
        if (this.els.loginConfirmPass) (this.els.loginConfirmPass as HTMLInputElement).value = '';
        const hintEl = document.getElementById('login-google-hint');
        if (hintEl) hintEl.style.display = 'none';

        this.setLoginModalMode(initialMode);
        modal.style.display = 'flex';
        void AuthClient.refreshServerStatus();

        setTimeout(() => {
            const emailInp = this.els.loginEmail as HTMLInputElement | null;
            const passInp = this.els.loginPass as HTMLInputElement | null;
            if (emailInp && !emailInp.value.trim()) {
                emailInp.focus();
            } else if (passInp) {
                passInp.focus();
            }
        }, 40);
    }

    public logoutMockUser() {
        LetraAlfaPortalUI.clearMockAuth();
        CloudProjectsClient.setActiveCloudProjectId(null);
        this.portalTab = 'painel';
        this.resetToCleanWelcome('dashboard');
    }

    public showDemoBlockedModal(message?: string) {
        const modal = this.els.modalDemoBlocked as HTMLElement | null;
        if (!modal) return;
        if (this.els.demoBlockedMessage && message) {
            (this.els.demoBlockedMessage as HTMLElement).innerText = message;
        }
        modal.style.display = 'flex';
    }

    public openPortalInfoModal(title: string, description: string) {
        this.activePartnerCategory = 'info';
        if (this.els.partnerModalTitle) (this.els.partnerModalTitle as HTMLElement).innerText = title;
        if (this.els.partnerModalDesc) (this.els.partnerModalDesc as HTMLElement).innerText = description;
        if (this.els.partnerNotes) (this.els.partnerNotes as HTMLInputElement).placeholder = 'Mensagem ou interesse no Grupo Letra Alfa';
        if (this.els.partnerLeadFeedback) (this.els.partnerLeadFeedback as HTMLElement).style.display = 'none';
        if (this.els.modalPartnerLead) (this.els.modalPartnerLead as HTMLElement).style.display = 'flex';
    }

    public openPartnerLeadModal(category: 'affiliate' | 'careers') {
        this.activePartnerCategory = category;
        if (this.els.partnerModalTitle) {
            (this.els.partnerModalTitle as HTMLElement).innerText =
                category === 'affiliate' ? 'PROGRAMA DE AFILIADOS · LETRA ALFA' : 'TRABALHE CONOSCO · LETRA ALFA';
        }
        if (this.els.partnerModalDesc) {
            (this.els.partnerModalDesc as HTMLElement).innerText =
                category === 'affiliate'
                    ? 'Preencha seus dados para receber acesso ao programa de afiliados, comissões recorrentes e links de divulgação.'
                    : 'Cadastre seu perfil para atuar como especialista acadêmico, revisor ou desenvolvedor no Grupo Letra Alfa.';
        }
        if (this.els.partnerNotes) {
            (this.els.partnerNotes as HTMLInputElement).placeholder =
                category === 'affiliate' ? 'Canal / Rede social / Público' : 'Área acadêmica / Portfólio / Experiência';
        }
        if (this.els.partnerLeadFeedback) (this.els.partnerLeadFeedback as HTMLElement).style.display = 'none';
        if (this.els.modalPartnerLead) (this.els.modalPartnerLead as HTMLElement).style.display = 'flex';
    }

    private save() {
        if (this.demoMode) {
            StorageService.saveDemoTest(this.state);
            return;
        }
        StorageService.save(this.state);
        CloudProjectsClient.scheduleDebouncedSync(this.state);
    }
    private load() { StorageService.load(this); }
    private loadLibrary() { StorageService.loadLibrary(this); }
    private saveToLibrary() { StorageService.saveToLibrary(this); }
    private deleteFromLibrary(id: number) { StorageService.deleteFromLibrary(this, id); }
    
    // Método público para ser acessado pelo StorageService ao renderizar o botão de carregar
    public loadFromLibrary(project: any) {
        const clonedData = safeDeepClone(project?.data || {});
        this.state = {
            ...this.state,
            ...clonedData,
            view: 'home',
            editheSession: clonedData.editheSession || EditheAgent.createInitialState(clonedData.course || '')
        };
        this.state.paidFullWorkCompleted = typeof clonedData.paidFullWorkCompleted === 'boolean'
            ? clonedData.paidFullWorkCompleted
            : this.areAllTextualSectionsFilled();
        this.state.paidWorkFinalizedSaved = Boolean(clonedData.paidWorkFinalizedSaved);
        this.state.editheLink = reconcileRestoredEditheState(this.state);
        EditheAgent.purgeLegacyUnverifiedThemes10(this.state.editheSession, this.state.course);
        if (!canAdvanceWithValidatedSummary(this.state)) {
            this.state.sumarioReady = false;
            this.state.structureValidated = false;
        }
        if (hasEditheJourneyTrace(this.state.editheSession, this.state.editheLink)) {
            this.unlockEditheTabs();
        }
        if(this.els.course) (this.els.course as HTMLInputElement).value = this.state.course || '';
        if(this.els.theme) (this.els.theme as HTMLInputElement).value = this.state.theme || '';
        if(this.els.slider && this.state.pages) (this.els.slider as HTMLInputElement).value = this.state.pages.toString();
        if(this.els.docFontSelect) (this.els.docFontSelect as HTMLSelectElement).value = this.state.docFont || 'Arial';
        const shouldResumeEditheCenter =
            !this.state.sumario &&
            hasEditheJourneyTrace(this.state.editheSession, this.state.editheLink) &&
            (Boolean(this.state.editheSession.rechoiceInProgress) ||
                (Array.isArray(this.state.editheSession.generatedThemes10) &&
                    this.state.editheSession.generatedThemes10.length > 0));
        this.centerMode = shouldResumeEditheCenter ? 'edithe' : 'a4';
        this.editorRightTab = 'preview';
        this.edUngroupTabs = false;
        this.edGroupedTab = 'preview';
        this.edWorkspaceSubtab = 'editor';
        this.setFocusPhase('normal');
        this.syncLateralChatLockState();
        this.update();
    }
}

export { AuthClient };

if (typeof window !== 'undefined' && typeof document !== 'undefined' && !(window as any).__editorAlfaBooted) {
    (window as any).__editorAlfaBooted = true;
    new App();
}