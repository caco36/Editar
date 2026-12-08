import { AuthClient } from "./AuthClient.js";
import {
    createDefaultCommercialSystemConfig,
    evaluateToolAccessForUser,
    getActivePricingProfile,
    normalizeCommercialSystemConfig,
    type CommercialSystemConfig,
    type ComplexityDepthId,
    type ContractAcceptanceRecord,
    type EducationLevelId,
    type PaymentMethodSelection,
    type StudentQuestionnaireResponse,
    type TechnicalStandardId,
    type ToolEffectiveAccessStatus,
    type WorkExecutionMode,
} from "../config/CommercialEngine.js";

export const PROJECT_GUIDE_DRAFT_KEY = "letra_alfa_project_guide_draft_v1";

export interface StudentProjectGuideDraft {
    step: 1 | 2 | 3 | 4 | 5;
    workMode: WorkExecutionMode;
    workTypeId: string;
    norma: TechnicalStandardId;
    title: string;
    subtitle: string;
    authorName: string;
    authorEmail: string;
    authorWhatsapp: string;
    institution: string;
    city: string;
    course: string;
    theme: string;
    educationLevel: EducationLevelId;
    depth: ComplexityDepthId;
    pages: number;
    selectedStructureItems: string[];
    contentQuantities: Record<string, number>;
    urgentDelivery: boolean;
    includePlagiarismCheck: boolean;
    selectedComboId: string | null;
    selectedExtraToolIds: string[];
    paymentMethod: PaymentMethodSelection;
    applySocialDiscount: boolean;
    applyQuestionnaireDiscount: boolean;
    voucherCode: string;
    referralCode: string;
    affiliateCode: string;
    questionnaireAnswers: Record<string, string>;
}

export interface CommercialCatalogState {
    loaded: boolean;
    config: CommercialSystemConfig;
    toolAccessStatuses: ToolEffectiveAccessStatus[];
    userQuestionnaire: StudentQuestionnaireResponse | null;
    userContracts: ContractAcceptanceRecord[];
}

function buildDefaultToolStatuses(cfg: CommercialSystemConfig): ToolEffectiveAccessStatus[] {
    const auth = AuthClient.getPortalAuthSummary();
    return cfg.tools
        .filter((t) => t.active)
        .map((tool) =>
            evaluateToolAccessForUser({
                tool,
                userCreatedAtIso: new Date().toISOString(),
                userHasPaidCombo: Boolean(auth.paid),
                activeComboToolIds: auth.paid ? cfg.tools.map((x) => x.id) : [],
                hasSocialUnlock: false,
                isAdmin: Boolean(auth.isAdmin),
                signedContractVersion: auth.isAdmin ? cfg.contract.version : null,
                requiredContractVersion: cfg.contract.version,
            })
        );
}

function createInitialDraft(cfg: CommercialSystemConfig): StudentProjectGuideDraft {
    const profile = getActivePricingProfile(cfg);
    const defaultWork = profile.workTypes.find((w) => w.active) || profile.workTypes[0];
    const auth = AuthClient.getPortalAuthSummary();
    return {
        step: 1,
        workMode: "manual",
        workTypeId: defaultWork?.id || "tcc_monografia",
        norma: defaultWork?.defaultNorma || "abnt",
        title: "",
        subtitle: "",
        authorName: auth.loggedIn ? auth.name || "" : "",
        authorEmail: auth.loggedIn ? auth.email || "" : "",
        authorWhatsapp: "",
        institution: "",
        city: "",
        course: "",
        theme: "",
        educationLevel: "graduacao",
        depth: "raso",
        pages: defaultWork?.includedPages || 25,
        selectedStructureItems: [...profile.mandatoryStructureItems],
        contentQuantities: {},
        urgentDelivery: false,
        includePlagiarismCheck: false,
        selectedComboId: null,
        selectedExtraToolIds: [],
        paymentMethod: "cash_24h",
        applySocialDiscount: false,
        applyQuestionnaireDiscount: false,
        voucherCode: "",
        referralCode: "",
        affiliateCode: "",
        questionnaireAnswers: {},
    };
}

class CommercialClientService {
    private catalog: CommercialCatalogState;
    private listeners = new Set<() => void>();
    private inflightPromise: Promise<CommercialCatalogState> | null = null;

    constructor() {
        const defaultCfg = createDefaultCommercialSystemConfig();
        this.catalog = {
            loaded: false,
            config: defaultCfg,
            toolAccessStatuses: buildDefaultToolStatuses(defaultCfg),
            userQuestionnaire: null,
            userContracts: [],
        };
    }

    public subscribe(listener: () => void): () => void {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    private emit() {
        this.listeners.forEach((fn) => {
            try {
                fn();
            } catch {}
        });
    }

    public getCatalog(): CommercialCatalogState {
        return this.catalog;
    }

    public getConfig(): CommercialSystemConfig {
        return this.catalog.config;
    }

    public hasSignedCurrentContract(): boolean {
        const reqVer = this.catalog.config.contract.version;
        const auth = AuthClient.getPortalAuthSummary();
        if (auth.isAdmin) return true;
        return this.catalog.userContracts.some((c) => c.contractVersion === reqVer);
    }

    public async refreshCatalog(): Promise<CommercialCatalogState> {
        if (this.inflightPromise) return this.inflightPromise;
        this.inflightPromise = (async () => {
            try {
                const res = await AuthClient.authFetch("/api/commercial/catalog");
                const json = await res.json().catch(() => null);
                if (res.ok && json?.ok && json.config) {
                    const config = normalizeCommercialSystemConfig(json.config);
                    const toolAccessStatuses = Array.isArray(json.toolAccessStatuses)
                        ? json.toolAccessStatuses
                        : buildDefaultToolStatuses(config);
                    this.catalog = {
                        loaded: true,
                        config,
                        toolAccessStatuses,
                        userQuestionnaire: json.userQuestionnaire || null,
                        userContracts: Array.isArray(json.userContracts) ? json.userContracts : [],
                    };
                    if (this.catalog.userQuestionnaire && this.catalog.userQuestionnaire.unlockedPercent > 0) {
                        const draft = this.loadDraft();
                        if (!draft.applyQuestionnaireDiscount) {
                            this.saveDraft({
                                applyQuestionnaireDiscount: true,
                                questionnaireAnswers: this.catalog.userQuestionnaire.answers || {},
                            });
                        }
                    }
                    this.emit();
                }
            } catch {
                // Mantém fallback local silenciosamente
            } finally {
                this.inflightPromise = null;
            }
            return this.catalog;
        })();
        return this.inflightPromise;
    }

    public async submitQuestionnaire(
        answers: Record<string, string>
    ): Promise<{ questionnaire: StudentQuestionnaireResponse; catalog: CommercialCatalogState }> {
        const res = await AuthClient.authFetch("/api/commercial/questionnaire", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ answers }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.ok) {
            throw new Error(String(json?.error || "Não foi possível salvar o questionário."));
        }
        this.saveDraft({
            questionnaireAnswers: answers,
            applyQuestionnaireDiscount: true,
        });
        const catalog = await this.refreshCatalog();
        return { questionnaire: json.questionnaire, catalog };
    }

    public async acceptToolContract(params: {
        signedFullName: string;
        grantedVia: ContractAcceptanceRecord["grantedVia"];
        toolIds: string[];
    }): Promise<{ acceptance: ContractAcceptanceRecord; catalog: CommercialCatalogState }> {
        const res = await AuthClient.authFetch("/api/commercial/contract/accept", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(params),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.ok) {
            throw new Error(String(json?.error || "Não foi possível registrar a assinatura do contrato."));
        }
        const catalog = await this.refreshCatalog();
        return { acceptance: json.acceptance, catalog };
    }

    public async loadAdminConfig(): Promise<CommercialSystemConfig> {
        const res = await AuthClient.authFetch("/api/admin/commercial/config");
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.ok) {
            throw new Error(String(json?.error || "Falha ao carregar configuração comercial."));
        }
        const config = normalizeCommercialSystemConfig(json.config);
        this.catalog = {
            ...this.catalog,
            loaded: true,
            config,
            toolAccessStatuses: buildDefaultToolStatuses(config),
        };
        this.emit();
        return config;
    }

    public async saveAdminConfig(configInput: CommercialSystemConfig): Promise<CommercialSystemConfig> {
        const res = await AuthClient.authFetch("/api/admin/commercial/config", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ config: configInput }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.ok) {
            throw new Error(String(json?.error || "Falha ao salvar configuração comercial."));
        }
        const saved = normalizeCommercialSystemConfig(json.config);
        this.catalog = {
            ...this.catalog,
            loaded: true,
            config: saved,
            toolAccessStatuses: buildDefaultToolStatuses(saved),
        };
        this.emit();
        return saved;
    }

    public async loadAdminContracts(): Promise<ContractAcceptanceRecord[]> {
        const res = await AuthClient.authFetch("/api/admin/commercial/contracts");
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.ok) {
            throw new Error(String(json?.error || "Falha ao carregar contratos assinados."));
        }
        return Array.isArray(json.contracts) ? json.contracts : [];
    }

    public loadDraft(): StudentProjectGuideDraft {
        const fallback = createInitialDraft(this.catalog.config);
        try {
            const raw = localStorage.getItem(PROJECT_GUIDE_DRAFT_KEY);
            if (!raw) return fallback;
            const parsed = JSON.parse(raw);
            return {
                ...fallback,
                ...(parsed && typeof parsed === "object" ? parsed : {}),
                step: [1, 2, 3, 4, 5].includes(parsed?.step) ? parsed.step : 1,
                selectedStructureItems: Array.isArray(parsed?.selectedStructureItems)
                    ? parsed.selectedStructureItems
                    : fallback.selectedStructureItems,
                selectedExtraToolIds: Array.isArray(parsed?.selectedExtraToolIds)
                    ? parsed.selectedExtraToolIds
                    : [],
                contentQuantities:
                    parsed?.contentQuantities && typeof parsed.contentQuantities === "object"
                        ? parsed.contentQuantities
                        : {},
                questionnaireAnswers:
                    parsed?.questionnaireAnswers && typeof parsed.questionnaireAnswers === "object"
                        ? parsed.questionnaireAnswers
                        : {},
            };
        } catch {
            return fallback;
        }
    }

    public saveDraft(patch: Partial<StudentProjectGuideDraft>): StudentProjectGuideDraft {
        const next = {
            ...this.loadDraft(),
            ...patch,
        };
        try {
            localStorage.setItem(PROJECT_GUIDE_DRAFT_KEY, JSON.stringify(next));
        } catch {}
        return next;
    }

    public resetDraft(): StudentProjectGuideDraft {
        const fresh = createInitialDraft(this.catalog.config);
        try {
            localStorage.setItem(PROJECT_GUIDE_DRAFT_KEY, JSON.stringify(fresh));
        } catch {}
        return fresh;
    }
}

export const CommercialClient = new CommercialClientService();
