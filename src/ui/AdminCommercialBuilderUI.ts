import {
    COMMERCIAL_CONFIG,
    SOCIAL_MISSIONS,
    formatBrl,
} from "../config/CommercialConfig.js";
import {
    DEFAULT_CONTENT_ITEMS_META,
    DEFAULT_STRUCTURE_ITEMS_META,
    createDefaultCommercialSystemConfig,
    createDefaultPricingProfile,
    getActivePricingProfile,
    normalizeCommercialSystemConfig,
    type ComboPackageConfig,
    type CommercialSystemConfig,
    type ContractAcceptanceRecord,
    type LaunchFreeMode,
    type TechnicalStandardId,
    type ToolCatalogItem,
    type WorkExecutionMode,
} from "../config/CommercialEngine.js";
import { CommercialClient } from "../services/CommercialClient.js";

type PricingSubtab = "perfis" | "produtos" | "precificacao" | "ferramentas" | "combos" | "tokens";
type PartnerSubtab = "descontos" | "questionario" | "contrato" | "assinaturas";

export const AdminCommercialBuilderUI = {
    draftConfig: null as CommercialSystemConfig | null,
    contracts: [] as ContractAcceptanceRecord[],
    loadedFromServer: false,
    loading: false,
    saving: false,
    dirty: false,
    activePricingSubtab: "perfis" as PricingSubtab,
    activePartnerSubtab: "descontos" as PartnerSubtab,
    profileActionMode: null as "create" | "rename" | null,
    profileNameInput: "",
    statusMsg: null as { kind: "ok" | "err"; text: string } | null,

    esc(val: unknown): string {
        return String(val ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },

    ensureDraft(): CommercialSystemConfig {
        if (!this.draftConfig) {
            this.draftConfig = normalizeCommercialSystemConfig(
                JSON.parse(JSON.stringify(CommercialClient.getConfig()))
            );
        }
        return this.draftConfig;
    },

    async ensureLoaded(rerender: () => void, includeContracts = false) {
        if (this.loading) return;
        if (this.loadedFromServer && (!includeContracts || this.contracts.length > 0)) return;
        this.loading = true;
        try {
            if (!this.loadedFromServer) {
                const serverCfg = await CommercialClient.loadAdminConfig();
                if (!this.dirty) {
                    this.draftConfig = normalizeCommercialSystemConfig(JSON.parse(JSON.stringify(serverCfg)));
                }
                this.loadedFromServer = true;
            }
            if (includeContracts) {
                this.contracts = await CommercialClient.loadAdminContracts();
            }
        } catch (err: any) {
            this.statusMsg = {
                kind: "err",
                text: String(err?.message || "Erro ao carregar regras comerciais do servidor."),
            };
        } finally {
            this.loading = false;
            rerender();
        }
    },

    renderPricingView(): string {
        const cfg = this.ensureDraft();
        const profile = getActivePricingProfile(cfg);
        const subtabs: Array<{ id: PricingSubtab; label: string; icon: string }> = [
            { id: "perfis", label: "Perfis", icon: "fa-layer-group" },
            { id: "produtos", label: "Tipos de Trabalho", icon: "fa-book" },
            { id: "precificacao", label: "Precificação", icon: "fa-sliders" },
            { id: "ferramentas", label: "Ferramentas (30d / R$ 9,99)", icon: "fa-toolbox" },
            { id: "combos", label: "Combos & Parcelamento", icon: "fa-boxes-stacked" },
            { id: "tokens", label: "Tokens IA", icon: "fa-coins" },
        ];

        return `
            <div id="adm-commercial-pricing-root" style="display:flex; flex-direction:column; gap:16px; max-width:1120px;">
                <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:16px 18px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
                    <div>
                        <div style="font-size:1.05rem; font-weight:900; color:#f8fafc;">
                            <i class="fas fa-tags" style="color:#60a5fa; margin-right:6px;"></i> Configurador Comercial Dinâmico · Combos, Ferramentas &amp; Preços
                        </div>
                        <div style="font-size:0.75rem; color:#94a3b8; margin-top:3px;">
                            Perfil ativo: <strong style="color:#e2e8f0;">${this.esc(profile.name)}</strong> · ${cfg.combos.filter((c) => c.active).length} combo(s) ativo(s) · ${cfg.tools.filter((t) => t.active).length} ferramenta(s)
                            ${this.dirty ? '<span style="margin-left:8px; color:#fbbf24; font-weight:800;">● Alterações não salvas</span>' : ""}
                        </div>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" id="adm-com-load-defaults" style="padding:8px 13px; background:#b45309; border:1px solid #f59e0b; color:#fff; border-radius:7px; cursor:pointer; font-family:inherit; font-size:0.74rem; font-weight:800;">
                            <i class="fas fa-wand-magic-sparkles"></i> Exemplos Padrão
                        </button>
                        <button type="button" id="adm-com-discard" style="padding:8px 13px; background:#334155; border:1px solid #475569; color:#e2e8f0; border-radius:7px; cursor:pointer; font-family:inherit; font-size:0.74rem; font-weight:800;">
                            Descartar
                        </button>
                        <button type="button" id="adm-com-save" ${this.saving ? "disabled" : ""} style="padding:8px 16px; background:#2563eb; border:1px solid #3b82f6; color:#fff; border-radius:7px; cursor:pointer; font-family:inherit; font-size:0.74rem; font-weight:800;">
                            <i class="fas fa-save"></i> ${this.saving ? "Salvando..." : "Salvar Alterações"}
                        </button>
                    </div>
                </div>

                ${this.renderStatusBanner()}

                <div style="display:flex; gap:6px; flex-wrap:wrap; border-bottom:1px solid #334155; padding-bottom:8px;">
                    ${subtabs
                        .map((t) => {
                            const active = this.activePricingSubtab === t.id;
                            return `
                                <button type="button" class="adm-com-subtab" data-subtab="${t.id}" style="padding:8px 14px; border-radius:7px; border:1px solid ${active ? "#3b82f6" : "#334155"}; background:${active ? "#1d4ed8" : "#0f172a"}; color:${active ? "#ffffff" : "#cbd5e1"}; cursor:pointer; font-family:inherit; font-size:0.75rem; font-weight:800; display:inline-flex; align-items:center; gap:6px;">
                                    <i class="fas ${t.icon}"></i> ${t.label}
                                </button>
                            `;
                        })
                        .join("")}
                </div>

                <div>
                    ${
                        this.activePricingSubtab === "perfis"
                            ? this.renderProfilesSubtab(cfg, profile)
                            : this.activePricingSubtab === "produtos"
                            ? this.renderProductsSubtab(profile)
                            : this.activePricingSubtab === "precificacao"
                            ? this.renderPricingRulesSubtab(profile)
                            : this.activePricingSubtab === "ferramentas"
                            ? this.renderToolsSubtab(cfg)
                            : this.activePricingSubtab === "combos"
                            ? this.renderCombosSubtab(cfg, profile)
                            : this.renderTokensSubtab(profile)
                    }
                </div>
            </div>
        `;
    },

    renderPartnershipsView(): string {
        const cfg = this.ensureDraft();
        const subtabs: Array<{ id: PartnerSubtab; label: string; icon: string }> = [
            { id: "descontos", label: "Canais de Desconto Separados", icon: "fa-percent" },
            { id: "questionario", label: "Questionário de Perfil", icon: "fa-clipboard-question" },
            { id: "contrato", label: "Contrato Digital de Uso", icon: "fa-file-signature" },
            { id: "assinaturas", label: `Contratos Assinados (${this.contracts.length})`, icon: "fa-users-viewfinder" },
        ];

        return `
            <div id="adm-commercial-partners-root" style="display:flex; flex-direction:column; gap:16px; max-width:1120px;">
                <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:16px 18px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
                    <div>
                        <div style="font-size:1.05rem; font-weight:900; color:#f8fafc;">
                            <i class="fas fa-handshake" style="color:#60a5fa; margin-right:6px;"></i> Descontos Separados, Questionários &amp; Contratos Digitais
                        </div>
                        <div style="font-size:0.75rem; color:#94a3b8; margin-top:3px;">
                            Cada canal (24h, Divulgação, Voucher, Indicação, Afiliação e Questionário) possui regra independente sem misturar valores.
                            ${this.dirty ? '<span style="margin-left:8px; color:#fbbf24; font-weight:800;">● Alterações não salvas</span>' : ""}
                        </div>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" id="adm-com-discard" style="padding:8px 13px; background:#334155; border:1px solid #475569; color:#e2e8f0; border-radius:7px; cursor:pointer; font-family:inherit; font-size:0.74rem; font-weight:800;">
                            Descartar
                        </button>
                        <button type="button" id="adm-com-save" ${this.saving ? "disabled" : ""} style="padding:8px 16px; background:#2563eb; border:1px solid #3b82f6; color:#fff; border-radius:7px; cursor:pointer; font-family:inherit; font-size:0.74rem; font-weight:800;">
                            <i class="fas fa-save"></i> ${this.saving ? "Salvando..." : "Salvar Alterações"}
                        </button>
                    </div>
                </div>

                ${this.renderStatusBanner()}

                <div style="display:flex; gap:6px; flex-wrap:wrap; border-bottom:1px solid #334155; padding-bottom:8px;">
                    ${subtabs
                        .map((t) => {
                            const active = this.activePartnerSubtab === t.id;
                            return `
                                <button type="button" class="adm-partner-subtab" data-subtab="${t.id}" style="padding:8px 14px; border-radius:7px; border:1px solid ${active ? "#3b82f6" : "#334155"}; background:${active ? "#1d4ed8" : "#0f172a"}; color:${active ? "#ffffff" : "#cbd5e1"}; cursor:pointer; font-family:inherit; font-size:0.75rem; font-weight:800; display:inline-flex; align-items:center; gap:6px;">
                                    <i class="fas ${t.icon}"></i> ${t.label}
                                </button>
                            `;
                        })
                        .join("")}
                </div>

                <div>
                    ${
                        this.activePartnerSubtab === "descontos"
                            ? this.renderDiscountsSubtab(cfg)
                            : this.activePartnerSubtab === "questionario"
                            ? this.renderQuestionnaireSubtab(cfg)
                            : this.activePartnerSubtab === "contrato"
                            ? this.renderContractEditorSubtab(cfg)
                            : this.renderContractsListSubtab()
                    }
                </div>
            </div>
        `;
    },

    renderStatusBanner(): string {
        if (!this.statusMsg) return "";
        const isErr = this.statusMsg.kind === "err";
        return `
            <div style="padding:11px 14px; border-radius:8px; border:1px solid ${isErr ? "#ef4444" : "#10b981"}; background:${isErr ? "rgba(239,68,68,0.14)" : "rgba(16,185,129,0.14)"}; color:#f8fafc; font-size:0.78rem; font-weight:700;">
                ${this.esc(this.statusMsg.text)}
            </div>
        `;
    },

    renderProfilesSubtab(cfg: CommercialSystemConfig, activeProfile: ReturnType<typeof getActivePricingProfile>): string {
        const mainCombo = cfg.combos.find((c) => c.active) || cfg.combos[0];
        return `
            <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:18px; display:flex; flex-direction:column; gap:14px;">
                <div style="font-size:0.9rem; font-weight:900; color:#f8fafc;">Gerenciador de Perfis de Precificação</div>
                <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:flex-end;">
                    <div style="flex:1; min-width:240px;">
                        <label style="display:block; font-size:0.72rem; font-weight:700; color:#94a3b8; margin-bottom:5px;">Perfil Ativo no Sistema</label>
                        <select id="adm-com-profile-select" style="width:100%; height:40px; padding:0 12px; background:#0f172a; border:1px solid #475569; border-radius:7px; color:#f8fafc; font-family:inherit; font-size:0.82rem; font-weight:700;">
                            ${cfg.profiles
                                .map(
                                    (p) =>
                                        `<option value="${this.esc(p.id)}" ${p.id === activeProfile.id ? "selected" : ""}>${this.esc(p.name)}</option>`
                                )
                                .join("")}
                        </select>
                    </div>
                    <button type="button" id="adm-com-prof-new-btn" style="height:40px; padding:0 14px; background:#16a34a; border:none; border-radius:7px; color:#fff; font-weight:800; font-size:0.76rem; cursor:pointer; font-family:inherit;">Criar Novo</button>
                    <button type="button" id="adm-com-prof-rename-btn" style="height:40px; padding:0 14px; background:#2563eb; border:none; border-radius:7px; color:#fff; font-weight:800; font-size:0.76rem; cursor:pointer; font-family:inherit;">Renomear</button>
                    <button type="button" id="adm-com-prof-del-btn" ${cfg.profiles.length <= 1 ? "disabled" : ""} style="height:40px; padding:0 14px; background:#dc2626; border:none; border-radius:7px; color:#fff; font-weight:800; font-size:0.76rem; cursor:pointer; font-family:inherit; opacity:${cfg.profiles.length <= 1 ? "0.45" : "1"};">Excluir</button>
                </div>

                ${
                    this.profileActionMode
                        ? `
                            <div style="background:#0f172a; border:1px solid #3b82f6; border-radius:8px; padding:12px; display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                                <input type="text" id="adm-com-prof-name-input" value="${this.esc(this.profileNameInput)}" placeholder="${this.profileActionMode === "create" ? "Nome do novo perfil..." : "Novo nome para o perfil..."}" style="flex:1; min-width:220px; height:36px; padding:0 10px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-family:inherit; font-size:0.8rem;" />
                                <button type="button" id="adm-com-prof-confirm" style="height:36px; padding:0 14px; background:#16a34a; border:none; border-radius:6px; color:#fff; font-weight:800; font-size:0.74rem; cursor:pointer; font-family:inherit;">Confirmar</button>
                                <button type="button" id="adm-com-prof-cancel" style="height:36px; padding:0 12px; background:#334155; border:none; border-radius:6px; color:#cbd5e1; font-weight:700; font-size:0.74rem; cursor:pointer; font-family:inherit;">Cancelar</button>
                            </div>
                        `
                        : ""
                }

                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:12px; margin-top:6px;">
                    <div style="background:#0f172a; border:1px solid #334155; border-radius:8px; padding:12px;">
                        <div style="font-size:0.68rem; color:#94a3b8; font-weight:800;">TIPOS DE TRABALHO</div>
                        <div style="font-size:1.3rem; font-weight:900; color:#f8fafc; margin-top:4px;">${activeProfile.workTypes.filter((w) => w.active).length} ativos</div>
                    </div>
                    <div style="background:#0f172a; border:1px solid #334155; border-radius:8px; padding:12px;">
                        <div style="font-size:0.68rem; color:#94a3b8; font-weight:800;">COMBO PRINCIPAL</div>
                        <div style="font-size:1.3rem; font-weight:900; color:#60a5fa; margin-top:4px;">${formatBrl(mainCombo?.comboPriceBrl ?? 120)}</div>
                        <div style="font-size:0.7rem; color:#94a3b8;">Normal ${formatBrl(mainCombo?.normalPriceBrl ?? 180)} · 24h ${formatBrl(mainCombo?.cash24hPriceBrl ?? 99)}</div>
                    </div>
                    <div style="background:#0f172a; border:1px solid #334155; border-radius:8px; padding:12px;">
                        <div style="font-size:0.68rem; color:#94a3b8; font-weight:800;">FERRAMENTAS LANÇAMENTO</div>
                        <div style="font-size:1.3rem; font-weight:900; color:#34d399; margin-top:4px;">${cfg.tools.filter((t) => t.launchFreeMode !== "disabled").length} grátis (30d)</div>
                        <div style="font-size:0.7rem; color:#94a3b8;">Avulsa padrão: ${formatBrl(cfg.tools[0]?.monthlyPriceBrl ?? 9.99)}/mês</div>
                    </div>
                </div>
            </div>
        `;
    },

    renderProductsSubtab(profile: ReturnType<typeof getActivePricingProfile>): string {
        return `
            <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:18px; display:flex; flex-direction:column; gap:14px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                    <div>
                        <div style="font-size:0.9rem; font-weight:900; color:#f8fafc;">Tipos de Trabalhos Acadêmicos (Exibidos na Etapa 1 e no Orçamento)</div>
                        <div style="font-size:0.73rem; color:#94a3b8;">Configure preço normal base, páginas já inclusas na base, valor por página extra e norma padrão.</div>
                    </div>
                    <button type="button" id="adm-com-add-work" style="padding:8px 14px; background:#16a34a; border:none; border-radius:7px; color:#fff; font-weight:800; font-size:0.75rem; cursor:pointer; font-family:inherit;">
                        <i class="fas fa-plus"></i> Adicionar Tipo de Trabalho
                    </button>
                </div>

                <div style="display:flex; flex-direction:column; gap:10px;">
                    ${profile.workTypes
                        .map(
                            (w, idx) => `
                        <div style="background:#0f172a; border:1px solid #334155; border-radius:8px; padding:12px; display:grid; grid-template-columns:2fr 2fr 100px 95px 105px 120px auto; gap:10px; align-items:end;">
                            <div>
                                <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Nome</label>
                                <input type="text" class="adm-work-field" data-idx="${idx}" data-key="name" value="${this.esc(w.name)}" style="width:100%; height:34px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.78rem; font-family:inherit;" />
                            </div>
                            <div>
                                <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Descrição Curta</label>
                                <input type="text" class="adm-work-field" data-idx="${idx}" data-key="description" value="${this.esc(w.description)}" style="width:100%; height:34px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.78rem; font-family:inherit;" />
                            </div>
                            <div>
                                <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Base (R$)</label>
                                <input type="number" step="0.01" class="adm-work-field" data-idx="${idx}" data-key="basePriceBrl" value="${w.basePriceBrl}" style="width:100%; height:34px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.78rem; font-family:inherit;" />
                            </div>
                            <div>
                                <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Págs. Base</label>
                                <input type="number" min="1" class="adm-work-field" data-idx="${idx}" data-key="includedPages" value="${w.includedPages}" style="width:100%; height:34px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.78rem; font-family:inherit;" />
                            </div>
                            <div>
                                <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">R$/Pág. Extra</label>
                                <input type="number" step="0.5" class="adm-work-field" data-idx="${idx}" data-key="pricePerExtraPageBrl" value="${w.pricePerExtraPageBrl}" style="width:100%; height:34px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.78rem; font-family:inherit;" />
                            </div>
                            <div>
                                <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Norma Padrão</label>
                                <select class="adm-work-field" data-idx="${idx}" data-key="defaultNorma" style="width:100%; height:34px; padding:0 6px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.76rem; font-family:inherit;">
                                    <option value="abnt" ${w.defaultNorma === "abnt" ? "selected" : ""}>ABNT</option>
                                    <option value="apa" ${w.defaultNorma === "apa" ? "selected" : ""}>APA</option>
                                    <option value="vancouver" ${w.defaultNorma === "vancouver" ? "selected" : ""}>Vancouver</option>
                                    <option value="institucional" ${w.defaultNorma === "institucional" ? "selected" : ""}>Institucional</option>
                                </select>
                            </div>
                            <div style="display:flex; gap:6px; align-items:center; height:34px;">
                                <label style="display:inline-flex; align-items:center; gap:4px; font-size:0.72rem; color:#cbd5e1; cursor:pointer;">
                                    <input type="checkbox" class="adm-work-active" data-idx="${idx}" ${w.active ? "checked" : ""} /> Ativo
                                </label>
                                <button type="button" class="adm-work-del" data-idx="${idx}" ${profile.workTypes.length <= 1 ? "disabled" : ""} style="padding:6px 8px; background:#7f1d1d; border:none; border-radius:5px; color:#fecaca; cursor:pointer; font-size:0.72rem;"><i class="fas fa-trash"></i></button>
                            </div>
                        </div>
                    `
                        )
                        .join("")}
                </div>
            </div>
        `;
    },

    renderPricingRulesSubtab(profile: ReturnType<typeof getActivePricingProfile>): string {
        return `
            <div style="display:flex; flex-direction:column; gap:14px;">
                <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:16px;">
                    <div style="font-size:0.88rem; font-weight:900; color:#f8fafc; margin-bottom:10px;">
                        1. Estrutura do Trabalho (Itens Obrigatórios * vs Páginas Opcionais Extras)
                    </div>
                    <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(235px, 1fr)); gap:8px;">
                        ${DEFAULT_STRUCTURE_ITEMS_META.map((item) => {
                            const isMand = profile.mandatoryStructureItems.includes(item.name);
                            const cost = profile.structureCostsBrl[item.name] ?? item.defaultCost;
                            return `
                                <div style="background:#0f172a; border:1px solid ${isMand ? "#3b82f6" : "#334155"}; border-radius:7px; padding:9px 10px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                    <label style="display:flex; align-items:center; gap:6px; font-size:0.73rem; color:#e2e8f0; cursor:pointer; flex:1;">
                                        <input type="checkbox" class="adm-struct-mand" data-item="${this.esc(item.name)}" ${isMand ? "checked" : ""} />
                                        <span>${this.esc(item.name)}${isMand ? " *" : ""}</span>
                                    </label>
                                    <input type="number" step="1" class="adm-struct-cost" data-item="${this.esc(item.name)}" value="${cost}" title="Valor se opcional (R$)" style="width:66px; height:28px; padding:0 6px; background:#1e293b; border:1px solid #475569; border-radius:5px; color:#f8fafc; font-size:0.74rem; text-align:right; font-family:inherit;" />
                                </div>
                            `;
                        }).join("")}
                    </div>
                </div>

                <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:16px;">
                    <div style="font-size:0.88rem; font-weight:900; color:#f8fafc; margin-bottom:10px;">
                        2. Elementos de Conteúdo e Serviços Adicionais (R$ por unidade/hora)
                    </div>
                    <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(260px, 1fr)); gap:8px;">
                        ${DEFAULT_CONTENT_ITEMS_META.map((c) => {
                            const cost = profile.contentUnitCostsBrl[c.id] ?? c.defaultCost;
                            return `
                                <div style="background:#0f172a; border:1px solid #334155; border-radius:7px; padding:8px 10px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                    <span style="font-size:0.73rem; color:#cbd5e1;">${this.esc(c.label)}</span>
                                    <input type="number" step="1" class="adm-content-cost" data-id="${this.esc(c.id)}" value="${cost}" style="width:72px; height:28px; padding:0 6px; background:#1e293b; border:1px solid #475569; border-radius:5px; color:#f8fafc; font-size:0.74rem; text-align:right; font-family:inherit;" />
                                </div>
                            `;
                        }).join("")}
                    </div>
                </div>

                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:14px;">
                    <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:16px;">
                        <div style="font-size:0.85rem; font-weight:900; color:#f8fafc; margin-bottom:10px;">3. Multiplicadores de Profundidade</div>
                        ${(["superficial", "raso", "profundo"] as const)
                            .map(
                                (k) => `
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                                <span style="font-size:0.75rem; color:#cbd5e1; text-transform:capitalize;">${k}</span>
                                <input type="number" step="0.05" class="adm-comp-mult" data-key="${k}" value="${profile.complexityMultipliers[k]}" style="width:88px; height:30px; padding:0 8px; background:#0f172a; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.78rem; text-align:right; font-family:inherit;" />
                            </div>
                        `
                            )
                            .join("")}
                    </div>
                    <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:16px;">
                        <div style="font-size:0.85rem; font-weight:900; color:#f8fafc; margin-bottom:10px;">4. Multiplicadores por Nível de Ensino</div>
                        ${(Object.keys(profile.educationMultipliers) as Array<keyof typeof profile.educationMultipliers>)
                            .map(
                                (k) => `
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                                <span style="font-size:0.74rem; color:#cbd5e1;">${k.replace(/_/g, " ")}</span>
                                <input type="number" step="0.05" class="adm-edu-mult" data-key="${k}" value="${profile.educationMultipliers[k]}" style="width:88px; height:28px; padding:0 8px; background:#0f172a; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.76rem; text-align:right; font-family:inherit;" />
                            </div>
                        `
                            )
                            .join("")}
                    </div>
                    <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:16px;">
                        <div style="font-size:0.85rem; font-weight:900; color:#f8fafc; margin-bottom:10px;">5. Taxas Adicionais</div>
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                            <span style="font-size:0.75rem; color:#cbd5e1;">Taxa de Urgência (%)</span>
                            <input type="number" step="1" id="adm-com-urgency-fee" value="${profile.urgencyFeePercent}" style="width:88px; height:32px; padding:0 8px; background:#0f172a; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.78rem; text-align:right; font-family:inherit;" />
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-size:0.75rem; color:#cbd5e1;">Relatório Plágio Avulso (R$)</span>
                            <input type="number" step="1" id="adm-com-plag-fee" value="${profile.plagiarismCheckFeeBrl}" style="width:88px; height:32px; padding:0 8px; background:#0f172a; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.78rem; text-align:right; font-family:inherit;" />
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    renderToolsSubtab(cfg: CommercialSystemConfig): string {
        return `
            <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:18px; display:flex; flex-direction:column; gap:14px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                    <div>
                        <div style="font-size:0.9rem; font-weight:900; color:#f8fafc;">Controle de Gratuidade no Lançamento, Assinatura Mensal (R$ 9,99) &amp; Divulgação</div>
                        <div style="font-size:0.74rem; color:#94a3b8; margin-top:2px;">
                            Por padrão todas as ferramentas iniciam grátis por 30 dias no lançamento (mediante assinatura do contrato digital). Fora do combo ou após o prazo, liberam por R$ 9,99/mês ou por divulgação nas redes sociais.
                        </div>
                    </div>
                    <button type="button" id="adm-com-add-tool" style="padding:8px 14px; background:#16a34a; border:none; border-radius:7px; color:#fff; font-weight:800; font-size:0.75rem; cursor:pointer; font-family:inherit;">
                        <i class="fas fa-plus"></i> Nova Ferramenta
                    </button>
                </div>

                <div style="display:flex; flex-direction:column; gap:10px;">
                    ${cfg.tools
                        .map(
                            (t, idx) => `
                        <div style="background:#0f172a; border:1px solid #334155; border-left:3px solid ${t.launchFreeMode === "disabled" ? "#f59e0b" : "#10b981"}; border-radius:8px; padding:12px; display:flex; flex-direction:column; gap:10px;">
                            <div style="display:grid; grid-template-columns:2fr 2fr 130px auto; gap:10px; align-items:end;">
                                <div>
                                    <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Nome da Ferramenta</label>
                                    <input type="text" class="adm-tool-field" data-idx="${idx}" data-key="name" value="${this.esc(t.name)}" style="width:100%; height:34px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.78rem; font-family:inherit;" />
                                </div>
                                <div>
                                    <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Descrição</label>
                                    <input type="text" class="adm-tool-field" data-idx="${idx}" data-key="description" value="${this.esc(t.description)}" style="width:100%; height:34px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.76rem; font-family:inherit;" />
                                </div>
                                <div>
                                    <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Categoria</label>
                                    <select class="adm-tool-field" data-idx="${idx}" data-key="category" style="width:100%; height:34px; padding:0 6px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.75rem; font-family:inherit;">
                                        <option value="editor" ${t.category === "editor" ? "selected" : ""}>Editor</option>
                                        <option value="qualidade" ${t.category === "qualidade" ? "selected" : ""}>Qualidade</option>
                                        <option value="ia" ${t.category === "ia" ? "selected" : ""}>IA / Edithe</option>
                                        <option value="suplementar" ${t.category === "suplementar" ? "selected" : ""}>Suplementar</option>
                                    </select>
                                </div>
                                <div style="display:flex; gap:10px; align-items:center; height:34px;">
                                    <label style="display:inline-flex; align-items:center; gap:4px; font-size:0.72rem; color:#cbd5e1;"><input type="checkbox" class="adm-tool-bool" data-idx="${idx}" data-key="active" ${t.active ? "checked" : ""} /> Ativa</label>
                                    <label style="display:inline-flex; align-items:center; gap:4px; font-size:0.72rem; color:#cbd5e1;"><input type="checkbox" class="adm-tool-bool" data-idx="${idx}" data-key="usesAiTokens" ${t.usesAiTokens ? "checked" : ""} /> Usa IA</label>
                                </div>
                            </div>

                            <div style="display:grid; grid-template-columns:190px 100px 135px 110px auto; gap:10px; align-items:end;">
                                <div>
                                    <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Regra de Gratuidade</label>
                                    <select class="adm-tool-field" data-idx="${idx}" data-key="launchFreeMode" style="width:100%; height:32px; padding:0 6px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.74rem; font-family:inherit;">
                                        <option value="days_after_signup" ${t.launchFreeMode === "days_after_signup" ? "selected" : ""}>Dias após cadastro (30d)</option>
                                        <option value="until_date" ${t.launchFreeMode === "until_date" ? "selected" : ""}>Até data limite</option>
                                        <option value="always" ${t.launchFreeMode === "always" ? "selected" : ""}>Sempre grátis</option>
                                        <option value="disabled" ${t.launchFreeMode === "disabled" ? "selected" : ""}>Somente Pago/Combo/Social</option>
                                    </select>
                                </div>
                                <div>
                                    <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Dias Grátis</label>
                                    <input type="number" min="0" class="adm-tool-num" data-idx="${idx}" data-key="launchFreeDays" value="${t.launchFreeDays}" style="width:100%; height:32px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.76rem; font-family:inherit;" />
                                </div>
                                <div>
                                    <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Data Limite (opcional)</label>
                                    <input type="date" class="adm-tool-field" data-idx="${idx}" data-key="launchFreeUntilIso" value="${this.esc(t.launchFreeUntilIso)}" style="width:100%; height:32px; padding:0 6px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.74rem; font-family:inherit;" />
                                </div>
                                <div>
                                    <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Mensalidade (R$)</label>
                                    <input type="number" step="0.01" class="adm-tool-num" data-idx="${idx}" data-key="monthlyPriceBrl" value="${t.monthlyPriceBrl}" style="width:100%; height:32px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.76rem; font-family:inherit;" />
                                </div>
                                <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap; height:32px;">
                                    <label style="display:inline-flex; align-items:center; gap:4px; font-size:0.72rem; color:#93c5fd;"><input type="checkbox" class="adm-tool-bool" data-idx="${idx}" data-key="unlockBySocialMedia" ${t.unlockBySocialMedia ? "checked" : ""} /> Libera por Divulgação</label>
                                    <label style="display:inline-flex; align-items:center; gap:4px; font-size:0.72rem; color:#fcd34d;"><input type="checkbox" class="adm-tool-bool" data-idx="${idx}" data-key="requireContract" ${t.requireContract ? "checked" : ""} /> Exige Contrato</label>
                                </div>
                            </div>
                        </div>
                    `
                        )
                        .join("")}
                </div>
            </div>
        `;
    },

    renderCombosSubtab(cfg: CommercialSystemConfig, profile: ReturnType<typeof getActivePricingProfile>): string {
        const allModes: Array<{ id: WorkExecutionMode; label: string }> = [
            { id: "manual", label: "Editor Manual (0 Tokens)" },
            { id: "ai", label: "Assistente Edithe IA" },
            { id: "consultoria", label: "Consultoria Humana" },
            { id: "hibrido", label: "Híbrido (IA + Consultor)" },
        ];
        return `
            <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:18px; display:flex; flex-direction:column; gap:16px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                    <div>
                        <div style="font-size:0.9rem; font-weight:900; color:#f8fafc;">Construtor Flexível de Combos, Modalidades &amp; Parcelamento</div>
                        <div style="font-size:0.74rem; color:#94a3b8; margin-top:2px;">
                            Monte combinações livres de trabalhos, ferramentas grátis no combo, páginas bônus, preço normal vs combo vs 24h à vista vs parcelado e link externo de pagamento.
                        </div>
                    </div>
                    <button type="button" id="adm-com-add-combo" style="padding:8px 14px; background:#16a34a; border:none; border-radius:7px; color:#fff; font-weight:800; font-size:0.75rem; cursor:pointer; font-family:inherit;">
                        <i class="fas fa-plus"></i> Criar Novo Combo
                    </button>
                </div>

                <div style="display:flex; flex-direction:column; gap:14px;">
                    ${cfg.combos
                        .map(
                            (c, idx) => `
                        <div style="background:#0f172a; border:1px solid #334155; border-left:4px solid #3b82f6; border-radius:9px; padding:14px; display:flex; flex-direction:column; gap:12px;">
                            <div style="display:grid; grid-template-columns:2fr 140px 2fr auto; gap:10px; align-items:end;">
                                <div>
                                    <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Nome do Combo</label>
                                    <input type="text" class="adm-combo-field" data-idx="${idx}" data-key="name" value="${this.esc(c.name)}" style="width:100%; height:34px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.78rem; font-family:inherit;" />
                                </div>
                                <div>
                                    <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Selo (Badge)</label>
                                    <input type="text" class="adm-combo-field" data-idx="${idx}" data-key="badge" value="${this.esc(c.badge)}" style="width:100%; height:34px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.76rem; font-family:inherit;" />
                                </div>
                                <div>
                                    <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Descrição para o Aluno</label>
                                    <input type="text" class="adm-combo-field" data-idx="${idx}" data-key="description" value="${this.esc(c.description)}" style="width:100%; height:34px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.76rem; font-family:inherit;" />
                                </div>
                                <div style="display:flex; gap:8px; align-items:center; height:34px;">
                                    <label style="font-size:0.72rem; color:#cbd5e1; display:inline-flex; gap:4px; align-items:center;"><input type="checkbox" class="adm-combo-active" data-idx="${idx}" ${c.active ? "checked" : ""} /> Ativo</label>
                                    <button type="button" class="adm-combo-del" data-idx="${idx}" style="padding:6px 8px; background:#7f1d1d; border:none; border-radius:5px; color:#fecaca; cursor:pointer; font-size:0.72rem;"><i class="fas fa-trash"></i></button>
                                </div>
                            </div>

                            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(130px, 1fr)); gap:10px;">
                                <div>
                                    <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Preço Normal (R$)</label>
                                    <input type="number" step="0.01" class="adm-combo-num" data-idx="${idx}" data-key="normalPriceBrl" value="${c.normalPriceBrl}" style="width:100%; height:32px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.78rem; font-family:inherit;" />
                                </div>
                                <div>
                                    <label style="display:block; font-size:0.68rem; color:#93c5fd; font-weight:700;">Preço Combo (R$)</label>
                                    <input type="number" step="0.01" class="adm-combo-num" data-idx="${idx}" data-key="comboPriceBrl" value="${c.comboPriceBrl}" style="width:100%; height:32px; padding:0 8px; background:#1e293b; border:1px solid #3b82f6; border-radius:6px; color:#f8fafc; font-size:0.78rem; font-family:inherit;" />
                                </div>
                                <div>
                                    <label style="display:block; font-size:0.68rem; color:#34d399; font-weight:700;">À Vista 24h PIX (R$)</label>
                                    <input type="number" step="0.01" class="adm-combo-num" data-idx="${idx}" data-key="cash24hPriceBrl" value="${c.cash24hPriceBrl}" style="width:100%; height:32px; padding:0 8px; background:#1e293b; border:1px solid #10b981; border-radius:6px; color:#f8fafc; font-size:0.78rem; font-family:inherit;" />
                                </div>
                                <div>
                                    <label style="display:block; font-size:0.68rem; color:#fcd34d; font-weight:700;">Total Parcelado (R$)</label>
                                    <input type="number" step="0.01" class="adm-combo-num" data-idx="${idx}" data-key="installmentTotalBrl" value="${c.installmentTotalBrl}" style="width:100%; height:32px; padding:0 8px; background:#1e293b; border:1px solid #f59e0b; border-radius:6px; color:#f8fafc; font-size:0.78rem; font-family:inherit;" />
                                </div>
                                <div>
                                    <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Máx. Parcelas</label>
                                    <input type="number" min="1" max="24" class="adm-combo-num" data-idx="${idx}" data-key="maxInstallments" value="${c.maxInstallments}" style="width:100%; height:32px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.78rem; font-family:inherit;" />
                                </div>
                                <div>
                                    <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Cota IA/mês (0=Manual)</label>
                                    <input type="number" min="0" class="adm-combo-num" data-idx="${idx}" data-key="includedAiQuota" value="${c.includedAiQuota}" style="width:100%; height:32px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.78rem; font-family:inherit;" />
                                </div>
                            </div>

                            <div>
                                <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Link Externo de Pagamento / Checkout Cartão (Opcional — senão direciona para WhatsApp Oficial)</label>
                                <input type="url" class="adm-combo-field" data-idx="${idx}" data-key="externalPaymentLink" value="${this.esc(c.externalPaymentLink)}" placeholder="https://pay.seucheckout.com/..." style="width:100%; height:32px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.76rem; font-family:inherit;" />
                            </div>

                            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:10px; border-top:1px solid #1e293b; padding-top:10px;">
                                <div>
                                    <div style="font-size:0.7rem; font-weight:800; color:#94a3b8; margin-bottom:6px;">Modos Aceitos neste Combo</div>
                                    <div style="display:flex; flex-direction:column; gap:4px;">
                                        ${allModes
                                            .map(
                                                (m) => `
                                            <label style="font-size:0.72rem; color:#cbd5e1; display:flex; align-items:center; gap:6px; cursor:pointer;">
                                                <input type="checkbox" class="adm-combo-mode" data-idx="${idx}" data-mode="${m.id}" ${c.allowedModes.includes(m.id) ? "checked" : ""} /> ${m.label}
                                            </label>
                                        `
                                            )
                                            .join("")}
                                    </div>
                                </div>
                                <div>
                                    <div style="font-size:0.7rem; font-weight:800; color:#94a3b8; margin-bottom:6px;">Trabalhos Compatíveis</div>
                                    <div style="display:flex; flex-direction:column; gap:4px; max-height:130px; overflow-y:auto;">
                                        ${profile.workTypes
                                            .map(
                                                (w) => `
                                            <label style="font-size:0.72rem; color:#cbd5e1; display:flex; align-items:center; gap:6px; cursor:pointer;">
                                                <input type="checkbox" class="adm-combo-work" data-idx="${idx}" data-work="${this.esc(w.id)}" ${c.workTypeIds.includes(w.id) ? "checked" : ""} /> ${this.esc(w.name)}
                                            </label>
                                        `
                                            )
                                            .join("")}
                                    </div>
                                </div>
                                <div>
                                    <div style="font-size:0.7rem; font-weight:800; color:#34d399; margin-bottom:6px;">Ferramentas Grátis neste Combo</div>
                                    <div style="display:flex; flex-direction:column; gap:4px; max-height:130px; overflow-y:auto;">
                                        ${cfg.tools
                                            .map(
                                                (t) => `
                                            <label style="font-size:0.72rem; color:#cbd5e1; display:flex; align-items:center; gap:6px; cursor:pointer;">
                                                <input type="checkbox" class="adm-combo-tool" data-idx="${idx}" data-tool="${this.esc(t.id)}" ${c.includedToolIds.includes(t.id) ? "checked" : ""} /> ${this.esc(t.name)}
                                            </label>
                                        `
                                            )
                                            .join("")}
                                    </div>
                                </div>
                            </div>
                        </div>
                    `
                        )
                        .join("")}
                </div>
            </div>
        `;
    },

    renderTokensSubtab(profile: ReturnType<typeof getActivePricingProfile>): string {
        const t = profile.tokenCostTable;
        const rows: Array<{ key: keyof typeof t; label: string; help: string }> = [
            { key: "generationSuperficialPerPage", label: "Geração IA Superficial (tokens/pág.)", help: "Usado apenas no modo Assistente IA / Híbrido." },
            { key: "generationRasoPerPage", label: "Geração IA Intermediária (tokens/pág.)", help: "Modo padrão Edithe IA." },
            { key: "generationProfundoPerPage", label: "Geração IA Profunda (tokens/pág.)", help: "Pesquisa densa com múltiplas subseções." },
            { key: "summaryFixed", label: "Resumo Acadêmico (tokens fixos)", help: "Aplicado quando gerado por IA." },
            { key: "keywordsFixed", label: "Palavras-Chave (tokens fixos)", help: "Extração automática de descritores." },
            { key: "tocFixed", label: "Sumário Estruturado (tokens fixos)", help: "Modo Manual usa 0 tokens." },
            { key: "textReviewPer100Words", label: "Revisão Textual (tokens / 100 palavras)", help: "Auditor normativo local continua 0 tokens." },
        ];
        return `
            <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:18px; display:flex; flex-direction:column; gap:12px;">
                <div style="font-size:0.9rem; font-weight:900; color:#f8fafc;">Tabela de Estimativa de Tokens IA (Editor Manual = 0 Tokens)</div>
                <div style="font-size:0.74rem; color:#94a3b8;">
                    O aluno enxerga na calculadora quando uma operação consome tokens de API (Assistente Edithe IA) e quando custa 0 tokens (Editor Manual + Ferramentas locais).
                </div>
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:10px;">
                    ${rows
                        .map(
                            (r) => `
                        <div style="background:#0f172a; border:1px solid #334155; border-radius:8px; padding:12px; display:flex; justify-content:space-between; align-items:center; gap:10px;">
                            <div>
                                <div style="font-size:0.76rem; font-weight:800; color:#f8fafc;">${r.label}</div>
                                <div style="font-size:0.68rem; color:#94a3b8; margin-top:2px;">${r.help}</div>
                            </div>
                            <input type="number" min="0" class="adm-token-cost" data-key="${r.key}" value="${t[r.key]}" style="width:86px; height:32px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#60a5fa; font-weight:800; font-size:0.8rem; text-align:right; font-family:inherit;" />
                        </div>
                    `
                        )
                        .join("")}
                </div>
            </div>
        `;
    },

    renderDiscountsSubtab(cfg: CommercialSystemConfig): string {
        const d = cfg.discountRules;
        return `
            <div style="display:flex; flex-direction:column; gap:14px;">
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(290px, 1fr)); gap:14px;">
                    <div style="background:#1e293b; border:1px solid #334155; border-left:3px solid #10b981; border-radius:10px; padding:15px; display:flex; flex-direction:column; gap:10px;">
                        <div style="font-size:0.84rem; font-weight:900; color:#f8fafc;">Pagamento À Vista 24h &amp; Parcelamento</div>
                        <label style="font-size:0.74rem; color:#cbd5e1; display:flex; gap:6px; align-items:center;"><input type="checkbox" class="adm-disc-bool" data-key="promo24hEnabled" ${d.promo24hEnabled ? "checked" : ""} /> Ativar oferta à vista em até 24h</label>
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-size:0.73rem; color:#94a3b8;">Desconto 24h avulso (%)</span>
                            <input type="number" step="0.5" class="adm-disc-num" data-key="promo24hDiscountPercent" value="${d.promo24hDiscountPercent}" style="width:80px; height:30px; padding:0 8px; background:#0f172a; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.76rem; text-align:right;" />
                        </div>
                        <label style="font-size:0.74rem; color:#cbd5e1; display:flex; gap:6px; align-items:center;"><input type="checkbox" class="adm-disc-bool" data-key="installmentsEnabled" ${d.installmentsEnabled ? "checked" : ""} /> Permitir Pagamento Parcelado</label>
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-size:0.73rem; color:#94a3b8;">Máximo de parcelas padrão</span>
                            <input type="number" min="1" max="24" class="adm-disc-num" data-key="defaultMaxInstallments" value="${d.defaultMaxInstallments}" style="width:80px; height:30px; padding:0 8px; background:#0f172a; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.76rem; text-align:right;" />
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-size:0.73rem; color:#94a3b8;">Acréscimo parcelamento avulso (%)</span>
                            <input type="number" step="0.5" class="adm-disc-num" data-key="installmentInterestPercent" value="${d.installmentInterestPercent}" style="width:80px; height:30px; padding:0 8px; background:#0f172a; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.76rem; text-align:right;" />
                        </div>
                    </div>

                    <div style="background:#1e293b; border:1px solid #334155; border-left:3px solid #f59e0b; border-radius:10px; padding:15px; display:flex; flex-direction:column; gap:8px;">
                        <div style="font-size:0.84rem; font-weight:900; color:#f8fafc;">Desconto por Divulgação nas Mídias Sociais</div>
                        <label style="font-size:0.74rem; color:#cbd5e1; display:flex; gap:6px; align-items:center;"><input type="checkbox" class="adm-disc-bool" data-key="socialDiscountEnabled" ${d.socialDiscountEnabled ? "checked" : ""} /> Ativar campanha das 6 Redes Sociais</label>
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-size:0.73rem; color:#94a3b8;">Desconto em Reais (R$)</span>
                            <input type="number" step="1" class="adm-disc-num" data-key="socialDiscountBrl" value="${d.socialDiscountBrl}" style="width:80px; height:30px; padding:0 8px; background:#0f172a; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.76rem; text-align:right;" />
                        </div>
                        <label style="font-size:0.72rem; color:#cbd5e1; display:flex; gap:6px; align-items:center;"><input type="checkbox" class="adm-disc-bool" data-key="socialAppliesOnCash24h" ${d.socialAppliesOnCash24h ? "checked" : ""} /> Válido no PIX 24h</label>
                        <label style="font-size:0.72rem; color:#cbd5e1; display:flex; gap:6px; align-items:center;"><input type="checkbox" class="adm-disc-bool" data-key="socialAppliesOnCombo" ${d.socialAppliesOnCombo ? "checked" : ""} /> Válido em Combos</label>
                        <label style="font-size:0.72rem; color:#cbd5e1; display:flex; gap:6px; align-items:center;"><input type="checkbox" class="adm-disc-bool" data-key="socialAppliesOnNormal" ${d.socialAppliesOnNormal ? "checked" : ""} /> Válido no Preço Normal/Parcelado</label>
                    </div>

                    <div style="background:#1e293b; border:1px solid #334155; border-left:3px solid #3b82f6; border-radius:10px; padding:15px; display:flex; flex-direction:column; gap:8px;">
                        <div style="font-size:0.84rem; font-weight:900; color:#f8fafc;">Voucher, Indicação, Afiliação &amp; Teto de Acúmulo</div>
                        <label style="font-size:0.72rem; color:#cbd5e1; display:flex; gap:6px; align-items:center;"><input type="checkbox" class="adm-disc-bool" data-key="voucherEnabled" ${d.voucherEnabled ? "checked" : ""} /> Aceitar Voucher / Cupom (-10%)</label>
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <label style="font-size:0.72rem; color:#cbd5e1; display:flex; gap:6px; align-items:center;"><input type="checkbox" class="adm-disc-bool" data-key="referralEnabled" ${d.referralEnabled ? "checked" : ""} /> Indicação de Aluno (%)</label>
                            <input type="number" step="1" class="adm-disc-num" data-key="referralDiscountPercent" value="${d.referralDiscountPercent}" style="width:72px; height:28px; padding:0 8px; background:#0f172a; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.75rem; text-align:right;" />
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <label style="font-size:0.72rem; color:#cbd5e1; display:flex; gap:6px; align-items:center;"><input type="checkbox" class="adm-disc-bool" data-key="affiliateEnabled" ${d.affiliateEnabled ? "checked" : ""} /> Cupom de Afiliado (%)</label>
                            <input type="number" step="1" class="adm-disc-num" data-key="affiliateDiscountPercent" value="${d.affiliateDiscountPercent}" style="width:72px; height:28px; padding:0 8px; background:#0f172a; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.75rem; text-align:right;" />
                        </div>
                        <div style="border-top:1px solid #334155; padding-top:8px; margin-top:2px; display:flex; flex-direction:column; gap:5px;">
                            <label style="font-size:0.71rem; color:#cbd5e1; display:flex; gap:6px; align-items:center;"><input type="checkbox" class="adm-disc-bool" data-key="allowStackSocialWithVoucher" ${d.allowStackSocialWithVoucher ? "checked" : ""} /> Acumular Divulgação + Voucher</label>
                            <label style="font-size:0.71rem; color:#cbd5e1; display:flex; gap:6px; align-items:center;"><input type="checkbox" class="adm-disc-bool" data-key="allowStackQuestionnaireWithPromo" ${d.allowStackQuestionnaireWithPromo ? "checked" : ""} /> Acumular Questionário + Combo/24h</label>
                            <label style="font-size:0.71rem; color:#cbd5e1; display:flex; gap:6px; align-items:center;"><input type="checkbox" class="adm-disc-bool" data-key="allowStackReferralOrAffiliate" ${d.allowStackReferralOrAffiliate ? "checked" : ""} /> Acumular Indicação/Afiliado com outros</label>
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:4px;">
                                <span style="font-size:0.73rem; color:#fbbf24; font-weight:800;">Teto Máximo de Desconto (%)</span>
                                <input type="number" min="5" max="90" class="adm-disc-num" data-key="maxTotalDiscountPercent" value="${d.maxTotalDiscountPercent}" style="width:72px; height:28px; padding:0 8px; background:#0f172a; border:1px solid #f59e0b; border-radius:6px; color:#fbbf24; font-weight:800; font-size:0.76rem; text-align:right;" />
                            </div>
                        </div>
                    </div>
                </div>

                <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:16px;">
                    <div style="font-size:0.84rem; font-weight:900; color:#f8fafc; margin-bottom:10px;">
                        <i class="fas fa-share-nodes" style="color:#60a5fa; margin-right:6px;"></i> 6 Redes Sociais Configuradas (-${formatBrl(d.socialDiscountBrl)} / Liberação de Ferramentas) · PIX WhatsApp ${this.esc(COMMERCIAL_CONFIG.whatsappDisplay)}
                    </div>
                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:8px;">
                        ${SOCIAL_MISSIONS.map(
                            (m) => `
                            <div style="background:#0f172a; border:1px solid #334155; border-radius:7px; padding:10px;">
                                <div style="font-size:0.78rem; font-weight:800; color:#f8fafc; display:flex; align-items:center; gap:6px;">
                                    <i class="${this.esc(m.icon)}" style="color:#60a5fa;"></i> ${this.esc(m.name)}
                                </div>
                                <div style="font-size:0.71rem; color:#94a3b8; margin-top:4px;">${this.esc(m.hint)}</div>
                            </div>
                        `
                        ).join("")}
                    </div>
                </div>
            </div>
        `;
    },

    renderQuestionnaireSubtab(cfg: CommercialSystemConfig): string {
        const d = cfg.discountRules;
        return `
            <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:18px; display:flex; flex-direction:column; gap:14px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                    <div>
                        <div style="font-size:0.9rem; font-weight:900; color:#f8fafc;">Questionário de Perfil do Aluno ("Quero Descontos!")</div>
                        <div style="font-size:0.74rem; color:#94a3b8;">Exibido na Etapa 2 da jornada guiada do aluno e salvo no banco de dados sem travamentos.</div>
                    </div>
                    <button type="button" id="adm-com-add-question" style="padding:8px 14px; background:#16a34a; border:none; border-radius:7px; color:#fff; font-weight:800; font-size:0.75rem; cursor:pointer; font-family:inherit;">
                        <i class="fas fa-plus"></i> Adicionar Pergunta
                    </button>
                </div>

                <div style="display:grid; grid-template-columns:2fr 150px auto; gap:12px; align-items:end;">
                    <div>
                        <label style="display:block; font-size:0.7rem; color:#94a3b8; font-weight:700;">Título do Questionário</label>
                        <input type="text" id="adm-com-q-title" value="${this.esc(d.questionnaireTitle)}" style="width:100%; height:34px; padding:0 10px; background:#0f172a; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.78rem; font-family:inherit;" />
                    </div>
                    <div>
                        <label style="display:block; font-size:0.7rem; color:#94a3b8; font-weight:700;">Desconto Liberado (%)</label>
                        <input type="number" min="0" max="50" id="adm-com-q-pct" value="${d.questionnaireDiscountPercent}" style="width:100%; height:34px; padding:0 10px; background:#0f172a; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.78rem; font-family:inherit;" />
                    </div>
                    <label style="font-size:0.75rem; color:#cbd5e1; display:inline-flex; align-items:center; gap:6px; height:34px;">
                        <input type="checkbox" class="adm-disc-bool" data-key="questionnaireEnabled" ${d.questionnaireEnabled ? "checked" : ""} /> Questionário Ativo
                    </label>
                </div>

                <div style="display:flex; flex-direction:column; gap:10px;">
                    ${d.questionnaireQuestions
                        .map(
                            (q, idx) => `
                        <div style="background:#0f172a; border:1px solid #334155; border-radius:8px; padding:12px; display:grid; grid-template-columns:1.4fr 1.6fr auto; gap:10px; align-items:end;">
                            <div>
                                <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Pergunta ${idx + 1}</label>
                                <input type="text" class="adm-q-label" data-idx="${idx}" value="${this.esc(q.label)}" style="width:100%; height:34px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.78rem; font-family:inherit;" />
                            </div>
                            <div>
                                <label style="display:block; font-size:0.68rem; color:#94a3b8; font-weight:700;">Opções (separadas por ponto-e-vírgula ;)</label>
                                <input type="text" class="adm-q-options" data-idx="${idx}" value="${this.esc(q.options.join("; "))}" style="width:100%; height:34px; padding:0 8px; background:#1e293b; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.76rem; font-family:inherit;" />
                            </div>
                            <div style="display:flex; gap:8px; align-items:center; height:34px;">
                                <label style="font-size:0.72rem; color:#cbd5e1; display:inline-flex; gap:4px; align-items:center;"><input type="checkbox" class="adm-q-req" data-idx="${idx}" ${q.required ? "checked" : ""} /> Obrig.</label>
                                <button type="button" class="adm-q-del" data-idx="${idx}" ${d.questionnaireQuestions.length <= 1 ? "disabled" : ""} style="padding:6px 8px; background:#7f1d1d; border:none; border-radius:5px; color:#fecaca; cursor:pointer; font-size:0.72rem;"><i class="fas fa-trash"></i></button>
                            </div>
                        </div>
                    `
                        )
                        .join("")}
                </div>
            </div>
        `;
    },

    renderContractEditorSubtab(cfg: CommercialSystemConfig): string {
        const c = cfg.contract;
        return `
            <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:18px; display:flex; flex-direction:column; gap:14px;">
                <div style="font-size:0.9rem; font-weight:900; color:#f8fafc;">Contrato Digital Obrigatório para Uso das Ferramentas</div>
                <div style="font-size:0.74rem; color:#94a3b8;">
                    Ao alterar a versão (ex.: v1.1-2026), novos aceites serão registrados com a nova versão no histórico de contratos assinados.
                </div>
                <div style="display:grid; grid-template-columns:160px 1fr; gap:12px;">
                    <div>
                        <label style="display:block; font-size:0.7rem; color:#94a3b8; font-weight:700;">Versão do Contrato</label>
                        <input type="text" id="adm-com-contract-ver" value="${this.esc(c.version)}" style="width:100%; height:34px; padding:0 10px; background:#0f172a; border:1px solid #475569; border-radius:6px; color:#60a5fa; font-weight:800; font-size:0.8rem; font-family:inherit;" />
                    </div>
                    <div>
                        <label style="display:block; font-size:0.7rem; color:#94a3b8; font-weight:700;">Título do Documento</label>
                        <input type="text" id="adm-com-contract-title" value="${this.esc(c.title)}" style="width:100%; height:34px; padding:0 10px; background:#0f172a; border:1px solid #475569; border-radius:6px; color:#f8fafc; font-size:0.8rem; font-family:inherit;" />
                    </div>
                </div>

                <div style="display:flex; gap:16px; flex-wrap:wrap;">
                    <label style="font-size:0.74rem; color:#cbd5e1; display:inline-flex; gap:6px; align-items:center;"><input type="checkbox" class="adm-contract-bool" data-key="requireSignatureForFreeLaunch" ${c.requireSignatureForFreeLaunch ? "checked" : ""} /> Exigir assinatura na gratuidade 30d</label>
                    <label style="font-size:0.74rem; color:#cbd5e1; display:inline-flex; gap:6px; align-items:center;"><input type="checkbox" class="adm-contract-bool" data-key="requireSignatureForComboTools" ${c.requireSignatureForComboTools ? "checked" : ""} /> Exigir assinatura em Combos</label>
                    <label style="font-size:0.74rem; color:#cbd5e1; display:inline-flex; gap:6px; align-items:center;"><input type="checkbox" class="adm-contract-bool" data-key="requireSignatureForMonthlyTools" ${c.requireSignatureForMonthlyTools ? "checked" : ""} /> Exigir assinatura em Avulsas (R$ 9,99/mês)</label>
                </div>

                <div>
                    <label style="display:block; font-size:0.7rem; color:#94a3b8; font-weight:700; margin-bottom:5px;">Cláusulas do Contrato Digital</label>
                    <textarea id="adm-com-contract-body" rows="12" style="width:100%; padding:12px; background:#0f172a; border:1px solid #475569; border-radius:8px; color:#e2e8f0; font-family:inherit; font-size:0.78rem; line-height:1.5;">${this.esc(c.bodyText)}</textarea>
                </div>
            </div>
        `;
    },

    renderContractsListSubtab(): string {
        return `
            <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:18px; display:flex; flex-direction:column; gap:12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                    <div style="font-size:0.9rem; font-weight:900; color:#f8fafc;">Histórico de Contratos Digitais Assinados pelos Alunos</div>
                    <button type="button" id="adm-com-refresh-contracts" style="padding:7px 13px; background:#0f172a; border:1px solid #475569; color:#e2e8f0; border-radius:7px; cursor:pointer; font-family:inherit; font-size:0.74rem; font-weight:700;">
                        <i class="fas fa-rotate"></i> Atualizar Lista
                    </button>
                </div>
                ${
                    this.contracts.length === 0
                        ? `<div style="padding:18px; background:#0f172a; border-radius:8px; color:#94a3b8; font-size:0.78rem;">Nenhuma assinatura registrada ainda. Quando um aluno assinar o termo na jornada do Meu Projeto ou Orçamento, aparecerá aqui.</div>`
                        : `
                            <div style="overflow-x:auto;">
                                <table style="width:100%; border-collapse:collapse; font-size:0.76rem; color:#e2e8f0;">
                                    <thead>
                                        <tr style="background:#0f172a; text-align:left; color:#94a3b8;">
                                            <th style="padding:8px 10px;">Data / Hora</th>
                                            <th style="padding:8px 10px;">Nome Assinado</th>
                                            <th style="padding:8px 10px;">E-mail</th>
                                            <th style="padding:8px 10px;">Versão</th>
                                            <th style="padding:8px 10px;">Origem</th>
                                            <th style="padding:8px 10px;">Ferramentas</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${this.contracts
                                            .map(
                                                (c) => `
                                            <tr style="border-top:1px solid #334155;">
                                                <td style="padding:8px 10px; white-space:nowrap;">${this.esc(new Date(c.acceptedAt).toLocaleString("pt-BR"))}</td>
                                                <td style="padding:8px 10px; font-weight:700;">${this.esc(c.signedFullName)}</td>
                                                <td style="padding:8px 10px;">${this.esc(c.userEmail)}</td>
                                                <td style="padding:8px 10px; color:#60a5fa; font-weight:700;">${this.esc(c.contractVersion)}</td>
                                                <td style="padding:8px 10px;">${this.esc(c.grantedVia)}</td>
                                                <td style="padding:8px 10px;">${c.toolIds.length} ferramenta(s)</td>
                                            </tr>
                                        `
                                            )
                                            .join("")}
                                    </tbody>
                                </table>
                            </div>
                        `
                }
            </div>
        `;
    },

    attachEvents(rerender: () => void, mode: "pricing" | "partners") {
        void this.ensureLoaded(rerender, mode === "partners");

        const cfg = this.ensureDraft();
        const profile = getActivePricingProfile(cfg);

        document.querySelectorAll<HTMLElement>(".adm-com-subtab").forEach((el) => {
            el.onclick = () => {
                this.activePricingSubtab = (el.getAttribute("data-subtab") as PricingSubtab) || "perfis";
                rerender();
            };
        });

        document.querySelectorAll<HTMLElement>(".adm-partner-subtab").forEach((el) => {
            el.onclick = () => {
                const target = (el.getAttribute("data-subtab") as PartnerSubtab) || "descontos";
                this.activePartnerSubtab = target;
                if (target === "assinaturas") {
                    this.loadedFromServer = false;
                }
                rerender();
            };
        });

        const btnSave = document.getElementById("adm-com-save");
        if (btnSave) {
            btnSave.onclick = async () => {
                this.saving = true;
                rerender();
                try {
                    const saved = await CommercialClient.saveAdminConfig(cfg);
                    this.draftConfig = normalizeCommercialSystemConfig(JSON.parse(JSON.stringify(saved)));
                    this.dirty = false;
                    this.statusMsg = {
                        kind: "ok",
                        text: "Configuração comercial salva no servidor e aplicada imediatamente em todo o sistema!",
                    };
                } catch (err: any) {
                    this.statusMsg = {
                        kind: "err",
                        text: String(err?.message || "Erro ao salvar configuração comercial."),
                    };
                } finally {
                    this.saving = false;
                    rerender();
                }
            };
        }

        const btnDiscard = document.getElementById("adm-com-discard");
        if (btnDiscard) {
            btnDiscard.onclick = () => {
                this.draftConfig = normalizeCommercialSystemConfig(
                    JSON.parse(JSON.stringify(CommercialClient.getConfig()))
                );
                this.dirty = false;
                this.statusMsg = { kind: "ok", text: "Alterações não salvas foram descartadas." };
                rerender();
            };
        }

        const btnDefaults = document.getElementById("adm-com-load-defaults");
        if (btnDefaults) {
            btnDefaults.onclick = () => {
                this.draftConfig = createDefaultCommercialSystemConfig();
                this.dirty = true;
                this.statusMsg = {
                    kind: "ok",
                    text: "Modelos padrão carregados na prévia. Clique em 'Salvar Alterações' para gravar no banco.",
                };
                rerender();
            };
        }

        const btnRefreshContracts = document.getElementById("adm-com-refresh-contracts");
        if (btnRefreshContracts) {
            btnRefreshContracts.onclick = async () => {
                try {
                    this.contracts = await CommercialClient.loadAdminContracts();
                    rerender();
                } catch (err: any) {
                    this.statusMsg = { kind: "err", text: String(err?.message || err) };
                    rerender();
                }
            };
        }

        // Perfil controls
        const selProf = document.getElementById("adm-com-profile-select") as HTMLSelectElement | null;
        if (selProf) {
            selProf.onchange = () => {
                cfg.activeProfileId = selProf.value;
                this.dirty = true;
                rerender();
            };
        }
        const btnProfNew = document.getElementById("adm-com-prof-new-btn");
        if (btnProfNew) {
            btnProfNew.onclick = () => {
                this.profileActionMode = "create";
                this.profileNameInput = "";
                rerender();
            };
        }
        const btnProfRename = document.getElementById("adm-com-prof-rename-btn");
        if (btnProfRename) {
            btnProfRename.onclick = () => {
                this.profileActionMode = "rename";
                this.profileNameInput = profile.name;
                rerender();
            };
        }
        const btnProfDel = document.getElementById("adm-com-prof-del-btn");
        if (btnProfDel) {
            btnProfDel.onclick = () => {
                if (cfg.profiles.length <= 1) return;
                cfg.profiles = cfg.profiles.filter((p) => p.id !== profile.id);
                cfg.activeProfileId = cfg.profiles[0].id;
                this.dirty = true;
                rerender();
            };
        }
        const btnProfCancel = document.getElementById("adm-com-prof-cancel");
        if (btnProfCancel) {
            btnProfCancel.onclick = () => {
                this.profileActionMode = null;
                rerender();
            };
        }
        const btnProfConfirm = document.getElementById("adm-com-prof-confirm");
        if (btnProfConfirm) {
            btnProfConfirm.onclick = () => {
                const inp = document.getElementById("adm-com-prof-name-input") as HTMLInputElement | null;
                const cleanName = (inp?.value || "").trim();
                if (!cleanName) return;
                if (this.profileActionMode === "create") {
                    const cloned = JSON.parse(JSON.stringify(createDefaultPricingProfile()));
                    cloned.id = `perfil_${Date.now()}`;
                    cloned.name = cleanName;
                    cfg.profiles.push(cloned);
                    cfg.activeProfileId = cloned.id;
                } else if (this.profileActionMode === "rename") {
                    profile.name = cleanName;
                }
                this.profileActionMode = null;
                this.dirty = true;
                rerender();
            };
        }

        // Produtos / Tipos de Trabalho
        const btnAddWork = document.getElementById("adm-com-add-work");
        if (btnAddWork) {
            btnAddWork.onclick = () => {
                profile.workTypes.push({
                    id: `trabalho_${Date.now()}`,
                    name: "Novo Tipo de Trabalho",
                    description: "Descrição personalizada",
                    basePriceBrl: 120,
                    includedPages: 20,
                    pricePerExtraPageBrl: 4,
                    defaultNorma: "abnt",
                    abntProfile: "academico_nbr14724",
                    active: true,
                });
                this.dirty = true;
                rerender();
            };
        }

        document.querySelectorAll<HTMLInputElement | HTMLSelectElement>(".adm-work-field").forEach((el) => {
            el.oninput = () => {
                const idx = Number(el.getAttribute("data-idx"));
                const key = el.getAttribute("data-key") || "";
                const target = profile.workTypes[idx];
                if (!target) return;
                if (key === "basePriceBrl" || key === "includedPages" || key === "pricePerExtraPageBrl") {
                    (target as any)[key] = Math.max(0, Number(el.value) || 0);
                } else if (key === "defaultNorma") {
                    target.defaultNorma = el.value as TechnicalStandardId;
                } else {
                    (target as any)[key] = el.value;
                }
                this.dirty = true;
            };
        });
        document.querySelectorAll<HTMLInputElement>(".adm-work-active").forEach((el) => {
            el.onchange = () => {
                const idx = Number(el.getAttribute("data-idx"));
                if (profile.workTypes[idx]) {
                    profile.workTypes[idx].active = el.checked;
                    this.dirty = true;
                }
            };
        });
        document.querySelectorAll<HTMLElement>(".adm-work-del").forEach((el) => {
            el.onclick = () => {
                if (profile.workTypes.length <= 1) return;
                const idx = Number(el.getAttribute("data-idx"));
                profile.workTypes.splice(idx, 1);
                this.dirty = true;
                rerender();
            };
        });

        // Precificação
        document.querySelectorAll<HTMLInputElement>(".adm-struct-mand").forEach((el) => {
            el.onchange = () => {
                const item = el.getAttribute("data-item") || "";
                if (!item) return;
                if (el.checked && !profile.mandatoryStructureItems.includes(item)) {
                    profile.mandatoryStructureItems.push(item);
                } else if (!el.checked) {
                    profile.mandatoryStructureItems = profile.mandatoryStructureItems.filter((x) => x !== item);
                }
                this.dirty = true;
                rerender();
            };
        });
        document.querySelectorAll<HTMLInputElement>(".adm-struct-cost").forEach((el) => {
            el.oninput = () => {
                const item = el.getAttribute("data-item") || "";
                if (!item) return;
                profile.structureCostsBrl[item] = Math.max(0, Number(el.value) || 0);
                this.dirty = true;
            };
        });
        document.querySelectorAll<HTMLInputElement>(".adm-content-cost").forEach((el) => {
            el.oninput = () => {
                const id = el.getAttribute("data-id") || "";
                if (!id) return;
                profile.contentUnitCostsBrl[id] = Math.max(0, Number(el.value) || 0);
                this.dirty = true;
            };
        });
        document.querySelectorAll<HTMLInputElement>(".adm-comp-mult").forEach((el) => {
            el.oninput = () => {
                const k = el.getAttribute("data-key") as keyof typeof profile.complexityMultipliers;
                if (k) {
                    profile.complexityMultipliers[k] = Math.max(1, Number(el.value) || 1);
                    this.dirty = true;
                }
            };
        });
        document.querySelectorAll<HTMLInputElement>(".adm-edu-mult").forEach((el) => {
            el.oninput = () => {
                const k = el.getAttribute("data-key") as keyof typeof profile.educationMultipliers;
                if (k) {
                    profile.educationMultipliers[k] = Math.max(1, Number(el.value) || 1);
                    this.dirty = true;
                }
            };
        });
        const inpUrg = document.getElementById("adm-com-urgency-fee") as HTMLInputElement | null;
        if (inpUrg) {
            inpUrg.oninput = () => {
                profile.urgencyFeePercent = Math.max(0, Number(inpUrg.value) || 0);
                this.dirty = true;
            };
        }
        const inpPlag = document.getElementById("adm-com-plag-fee") as HTMLInputElement | null;
        if (inpPlag) {
            inpPlag.oninput = () => {
                profile.plagiarismCheckFeeBrl = Math.max(0, Number(inpPlag.value) || 0);
                this.dirty = true;
            };
        }

        // Ferramentas
        const btnAddTool = document.getElementById("adm-com-add-tool");
        if (btnAddTool) {
            btnAddTool.onclick = () => {
                cfg.tools.push({
                    id: `tool_${Date.now()}`,
                    name: "Nova Ferramenta Alfa",
                    category: "editor",
                    description: "Descrição da ferramenta acadêmica.",
                    active: true,
                    usesAiTokens: false,
                    launchFreeMode: "days_after_signup",
                    launchFreeDays: 30,
                    launchFreeUntilIso: "",
                    monthlyPriceBrl: 9.99,
                    unlockBySocialMedia: true,
                    socialUnlockDays: 30,
                    requireContract: true,
                });
                this.dirty = true;
                rerender();
            };
        }
        document.querySelectorAll<HTMLInputElement | HTMLSelectElement>(".adm-tool-field").forEach((el) => {
            el.oninput = () => {
                const idx = Number(el.getAttribute("data-idx"));
                const key = el.getAttribute("data-key") || "";
                const target = cfg.tools[idx];
                if (!target) return;
                if (key === "launchFreeMode") target.launchFreeMode = el.value as LaunchFreeMode;
                else if (key === "category") target.category = el.value as ToolCatalogItem["category"];
                else (target as any)[key] = el.value;
                this.dirty = true;
            };
        });
        document.querySelectorAll<HTMLInputElement>(".adm-tool-num").forEach((el) => {
            el.oninput = () => {
                const idx = Number(el.getAttribute("data-idx"));
                const key = el.getAttribute("data-key") || "";
                const target = cfg.tools[idx];
                if (!target) return;
                (target as any)[key] = Math.max(0, Number(el.value) || 0);
                this.dirty = true;
            };
        });
        document.querySelectorAll<HTMLInputElement>(".adm-tool-bool").forEach((el) => {
            el.onchange = () => {
                const idx = Number(el.getAttribute("data-idx"));
                const key = el.getAttribute("data-key") || "";
                const target = cfg.tools[idx];
                if (!target) return;
                (target as any)[key] = el.checked;
                this.dirty = true;
            };
        });

        // Combos
        const btnAddCombo = document.getElementById("adm-com-add-combo");
        if (btnAddCombo) {
            btnAddCombo.onclick = () => {
                const newCombo: ComboPackageConfig = {
                    id: `combo_${Date.now()}`,
                    name: "Novo Combo Promocional",
                    badge: "Oferta Especial",
                    description: "Combo configurável com ferramentas e estrutura incluídas.",
                    active: true,
                    workTypeIds: [profile.workTypes[0]?.id || "tcc_monografia"],
                    allowedModes: ["manual", "ai"],
                    includedStructureItems: ["Dedicatória", "Agradecimentos"],
                    includedToolIds: cfg.tools.map((t) => t.id),
                    includedAiQuota: 300,
                    normalPriceBrl: 180,
                    comboPriceBrl: 120,
                    cash24hPriceBrl: 99,
                    installmentsEnabled: true,
                    maxInstallments: 6,
                    installmentTotalBrl: 129,
                    externalPaymentLink: "",
                };
                cfg.combos.push(newCombo);
                this.dirty = true;
                rerender();
            };
        }
        document.querySelectorAll<HTMLInputElement>(".adm-combo-field").forEach((el) => {
            el.oninput = () => {
                const idx = Number(el.getAttribute("data-idx"));
                const key = el.getAttribute("data-key") || "";
                if (cfg.combos[idx]) {
                    (cfg.combos[idx] as any)[key] = el.value;
                    this.dirty = true;
                }
            };
        });
        document.querySelectorAll<HTMLInputElement>(".adm-combo-num").forEach((el) => {
            el.oninput = () => {
                const idx = Number(el.getAttribute("data-idx"));
                const key = el.getAttribute("data-key") || "";
                if (cfg.combos[idx]) {
                    (cfg.combos[idx] as any)[key] = Math.max(0, Number(el.value) || 0);
                    this.dirty = true;
                }
            };
        });
        document.querySelectorAll<HTMLInputElement>(".adm-combo-active").forEach((el) => {
            el.onchange = () => {
                const idx = Number(el.getAttribute("data-idx"));
                if (cfg.combos[idx]) {
                    cfg.combos[idx].active = el.checked;
                    this.dirty = true;
                }
            };
        });
        document.querySelectorAll<HTMLElement>(".adm-combo-del").forEach((el) => {
            el.onclick = () => {
                const idx = Number(el.getAttribute("data-idx"));
                cfg.combos.splice(idx, 1);
                this.dirty = true;
                rerender();
            };
        });
        document.querySelectorAll<HTMLInputElement>(".adm-combo-mode").forEach((el) => {
            el.onchange = () => {
                const idx = Number(el.getAttribute("data-idx"));
                const m = el.getAttribute("data-mode") as WorkExecutionMode;
                const c = cfg.combos[idx];
                if (!c || !m) return;
                if (el.checked && !c.allowedModes.includes(m)) c.allowedModes.push(m);
                if (!el.checked) c.allowedModes = c.allowedModes.filter((x) => x !== m);
                this.dirty = true;
            };
        });
        document.querySelectorAll<HTMLInputElement>(".adm-combo-work").forEach((el) => {
            el.onchange = () => {
                const idx = Number(el.getAttribute("data-idx"));
                const w = el.getAttribute("data-work") || "";
                const c = cfg.combos[idx];
                if (!c || !w) return;
                if (el.checked && !c.workTypeIds.includes(w)) c.workTypeIds.push(w);
                if (!el.checked) c.workTypeIds = c.workTypeIds.filter((x) => x !== w);
                this.dirty = true;
            };
        });
        document.querySelectorAll<HTMLInputElement>(".adm-combo-tool").forEach((el) => {
            el.onchange = () => {
                const idx = Number(el.getAttribute("data-idx"));
                const t = el.getAttribute("data-tool") || "";
                const c = cfg.combos[idx];
                if (!c || !t) return;
                if (el.checked && !c.includedToolIds.includes(t)) c.includedToolIds.push(t);
                if (!el.checked) c.includedToolIds = c.includedToolIds.filter((x) => x !== t);
                this.dirty = true;
            };
        });

        // Tokens IA
        document.querySelectorAll<HTMLInputElement>(".adm-token-cost").forEach((el) => {
            el.oninput = () => {
                const k = el.getAttribute("data-key") as keyof typeof profile.tokenCostTable;
                if (k) {
                    profile.tokenCostTable[k] = Math.max(0, Number(el.value) || 0);
                    this.dirty = true;
                }
            };
        });

        // Descontos & Parcerias
        document.querySelectorAll<HTMLInputElement>(".adm-disc-bool").forEach((el) => {
            el.onchange = () => {
                const k = el.getAttribute("data-key") as keyof typeof cfg.discountRules;
                if (k) {
                    (cfg.discountRules as any)[k] = el.checked;
                    this.dirty = true;
                }
            };
        });
        document.querySelectorAll<HTMLInputElement>(".adm-disc-num").forEach((el) => {
            el.oninput = () => {
                const k = el.getAttribute("data-key") as keyof typeof cfg.discountRules;
                if (k) {
                    (cfg.discountRules as any)[k] = Math.max(0, Number(el.value) || 0);
                    this.dirty = true;
                }
            };
        });

        // Questionário
        const inpQTitle = document.getElementById("adm-com-q-title") as HTMLInputElement | null;
        if (inpQTitle) {
            inpQTitle.oninput = () => {
                cfg.discountRules.questionnaireTitle = inpQTitle.value;
                this.dirty = true;
            };
        }
        const inpQPct = document.getElementById("adm-com-q-pct") as HTMLInputElement | null;
        if (inpQPct) {
            inpQPct.oninput = () => {
                cfg.discountRules.questionnaireDiscountPercent = Math.max(0, Number(inpQPct.value) || 0);
                this.dirty = true;
            };
        }
        const btnAddQ = document.getElementById("adm-com-add-question");
        if (btnAddQ) {
            btnAddQ.onclick = () => {
                cfg.discountRules.questionnaireQuestions.push({
                    id: `q_${Date.now()}`,
                    label: "Nova pergunta para perfil do aluno?",
                    options: ["Opção 1", "Opção 2", "Opção 3"],
                    required: true,
                });
                this.dirty = true;
                rerender();
            };
        }
        document.querySelectorAll<HTMLInputElement>(".adm-q-label").forEach((el) => {
            el.oninput = () => {
                const idx = Number(el.getAttribute("data-idx"));
                if (cfg.discountRules.questionnaireQuestions[idx]) {
                    cfg.discountRules.questionnaireQuestions[idx].label = el.value;
                    this.dirty = true;
                }
            };
        });
        document.querySelectorAll<HTMLInputElement>(".adm-q-options").forEach((el) => {
            el.oninput = () => {
                const idx = Number(el.getAttribute("data-idx"));
                if (cfg.discountRules.questionnaireQuestions[idx]) {
                    cfg.discountRules.questionnaireQuestions[idx].options = el.value
                        .split(";")
                        .map((s) => s.trim())
                        .filter(Boolean);
                    this.dirty = true;
                }
            };
        });
        document.querySelectorAll<HTMLInputElement>(".adm-q-req").forEach((el) => {
            el.onchange = () => {
                const idx = Number(el.getAttribute("data-idx"));
                if (cfg.discountRules.questionnaireQuestions[idx]) {
                    cfg.discountRules.questionnaireQuestions[idx].required = el.checked;
                    this.dirty = true;
                }
            };
        });
        document.querySelectorAll<HTMLElement>(".adm-q-del").forEach((el) => {
            el.onclick = () => {
                if (cfg.discountRules.questionnaireQuestions.length <= 1) return;
                const idx = Number(el.getAttribute("data-idx"));
                cfg.discountRules.questionnaireQuestions.splice(idx, 1);
                this.dirty = true;
                rerender();
            };
        });

        // Contrato Digital
        const inpCVer = document.getElementById("adm-com-contract-ver") as HTMLInputElement | null;
        if (inpCVer) {
            inpCVer.oninput = () => {
                cfg.contract.version = inpCVer.value.trim() || "v1.0-2026";
                this.dirty = true;
            };
        }
        const inpCTitle = document.getElementById("adm-com-contract-title") as HTMLInputElement | null;
        if (inpCTitle) {
            inpCTitle.oninput = () => {
                cfg.contract.title = inpCTitle.value;
                this.dirty = true;
            };
        }
        const inpCBody = document.getElementById("adm-com-contract-body") as HTMLTextAreaElement | null;
        if (inpCBody) {
            inpCBody.oninput = () => {
                cfg.contract.bodyText = inpCBody.value;
                this.dirty = true;
            };
        }
        document.querySelectorAll<HTMLInputElement>(".adm-contract-bool").forEach((el) => {
            el.onchange = () => {
                const k = el.getAttribute("data-key") as keyof typeof cfg.contract;
                if (k) {
                    (cfg.contract as any)[k] = el.checked;
                    this.dirty = true;
                }
            };
        });
    },
};
