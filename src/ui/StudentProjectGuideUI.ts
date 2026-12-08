import {
    COMMERCIAL_CONFIG,
    buildWhatsAppUrl,
    formatBrl,
    getOfferCountdown,
} from "../config/CommercialConfig.js";
import {
    DEFAULT_CONTENT_ITEMS_META,
    DEFAULT_STRUCTURE_ITEMS_META,
    calculateCommercialQuote,
    getActivePricingProfile,
    mapNormaToCitationStyle,
    summarizeOfferForWhatsApp,
    type ComplexityDepthId,
    type EducationLevelId,
    type PaymentMethodSelection,
    type TechnicalStandardId,
    type WorkExecutionMode,
} from "../config/CommercialEngine.js";
import {
    ABNT_ALL_KNOWN_SECTIONS,
    getMandatorySectionsForProfile,
    orderStructureByAbnt,
} from "../logic/AbntStructureCatalog.js";
import { AuthClient } from "../services/AuthClient.js";
import { CommercialClient, type StudentProjectGuideDraft } from "../services/CommercialClient.js";

const EDUCATION_LEVEL_LABELS: Array<{ id: EducationLevelId; label: string }> = [
    { id: "graduacao", label: "Graduação / Tecnólogo" },
    { id: "pos_graduacao", label: "Pós-Graduação / MBA" },
    { id: "mestrado", label: "Mestrado" },
    { id: "doutorado", label: "Doutorado" },
    { id: "ensino_medio", label: "Ensino Médio / Técnico" },
    { id: "ensino_fundamental", label: "Ensino Fundamental" },
    { id: "cursos_livres", label: "Cursos Livres / Extensão" },
];

export const StudentProjectGuideUI = {
    workSearchQuery: "",
    questionnaireOpen: false,
    questionnaireMsg: null as { kind: "ok" | "err"; text: string } | null,
    contractMsg: null as { kind: "ok" | "err"; text: string } | null,
    contractExpanded: false,
    contractChecked: false,
    contractSignedName: "",
    catalogRequested: false,

    esc(val: unknown): string {
        return String(val ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },

    buildQuoteForDraft(draft: StudentProjectGuideDraft) {
        const cfg = CommercialClient.getConfig();
        const offer = getOfferCountdown();
        return {
            cfg,
            offer,
            quote: calculateCommercialQuote(cfg, {
                workTypeId: draft.workTypeId,
                workMode: draft.workMode,
                norma: draft.norma,
                educationLevel: draft.educationLevel,
                depth: draft.depth,
                pages: draft.pages,
                selectedStructureItems: draft.selectedStructureItems,
                contentQuantities: draft.contentQuantities,
                urgentDelivery: draft.urgentDelivery,
                includePlagiarismCheck: draft.includePlagiarismCheck,
                selectedComboId: draft.selectedComboId,
                selectedExtraToolIds: draft.selectedExtraToolIds,
                paymentMethod: draft.paymentMethod,
                applySocialDiscount: draft.applySocialDiscount,
                applyQuestionnaireDiscount: draft.applyQuestionnaireDiscount,
                voucherCode: draft.voucherCode,
                referralCode: draft.referralCode,
                affiliateCode: draft.affiliateCode,
                isWithin24h: offer.isWithin24h,
            }),
        };
    },

    ensureSync(app: any, rerender: () => void) {
        if (!this.catalogRequested) {
            this.catalogRequested = true;
            void CommercialClient.refreshCatalog().then(() => rerender());
        }
        const draft = CommercialClient.loadDraft();
        const auth = AuthClient.getPortalAuthSummary();
        if (auth.loggedIn && !draft.authorEmail) {
            CommercialClient.saveDraft({
                authorName: draft.authorName || auth.name || "",
                authorEmail: auth.email || "",
            });
        }
        if (!this.contractSignedName && (draft.authorName || auth.name)) {
            this.contractSignedName = draft.authorName || auth.name || "";
        }
    },

    renderProjectGuideTab(app: any): string {
        const draft = CommercialClient.loadDraft();
        const catalog = CommercialClient.getCatalog();
        const cfg = catalog.config;
        const profile = getActivePricingProfile(cfg);
        const { quote, offer } = this.buildQuoteForDraft(draft);

        const stepsMeta: Array<{ num: 1 | 2 | 3 | 4 | 5; title: string; sub: string }> = [
            { num: 1, title: "Seleção", sub: "Modo, tipo e norma." },
            { num: 2, title: "Seus Dados", sub: "Identificação e questionário." },
            { num: 3, title: "Contexto Acadêmico", sub: "Curso, tema, páginas e combo." },
            { num: 4, title: "Detalhes e Orçamento", sub: "Escopo, ferramentas e contrato." },
            { num: 5, title: "Editor e Finalização", sub: "Abrir Editor ou finalizar." },
        ];

        return `
            <div id="student-project-guide-root" style="display:flex; flex-direction:column; gap:20px;">
                <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:14px; padding:16px 20px;">
                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:12px;">
                        ${stepsMeta
                            .map((s) => {
                                const isCurrent = draft.step === s.num;
                                const isDone = draft.step > s.num;
                                const barColor = isCurrent ? "#d97706" : isDone ? "#10b981" : "#e2e8f0";
                                return `
                                    <button type="button" class="guide-step-jump" data-step="${s.num}" style="text-align:left; background:transparent; border:none; border-top:3px solid ${barColor}; padding:10px 4px 2px 4px; cursor:pointer; font-family:inherit;">
                                        <div style="font-size:0.82rem; font-weight:800; color:${isCurrent ? "#b45309" : isDone ? "#059669" : "#334155"};">${s.num}. ${s.title}</div>
                                        <div style="font-size:0.72rem; color:#64748b; margin-top:2px;">${s.sub}</div>
                                    </button>
                                `;
                            })
                            .join("")}
                    </div>
                </div>

                ${
                    draft.step === 1
                        ? this.renderStep1(draft, profile)
                        : draft.step === 2
                        ? this.renderStep2(draft, cfg)
                        : draft.step === 3
                        ? this.renderStep3(draft, cfg, profile, offer.isWithin24h)
                        : draft.step === 4
                        ? this.renderStep4AndBudget(draft, cfg, profile, quote, offer, false)
                        : this.renderStep5(app, draft, cfg, quote, offer)
                }
            </div>
        `;
    },

    renderOrcamentoTab(app: any): string {
        const draft = CommercialClient.loadDraft();
        const cfg = CommercialClient.getConfig();
        const profile = getActivePricingProfile(cfg);
        const { quote, offer } = this.buildQuoteForDraft(draft);

        return `
            <div id="student-budget-standalone-root" style="display:flex; flex-direction:column; gap:18px;">
                <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:14px; padding:20px 24px; display:flex; justify-content:space-between; align-items:center; gap:14px; flex-wrap:wrap;">
                    <div>
                        <h2 style="font-size:1.5rem; font-weight:900; color:#0a192f; margin:0;">Calculadora de Preços Acadêmicos &amp; Combos</h2>
                        <p style="font-size:0.84rem; color:#64748b; margin:4px 0 0 0;">
                            Simule Preço Normal, Oferta de Combo, À Vista em 24h (PIX), Parcelado, Descontos Separados e Acesso às Ferramentas (30 dias grátis no lançamento / R$ 9,99/mês).
                        </p>
                    </div>
                    <button type="button" data-go-tab="meu_projeto" class="ws-btn-ui dash-btn-navy" style="height:40px; padding:0 16px;">
                        <i class="fas fa-route"></i> Abrir Guia Passo a Passo (5 Etapas)
                    </button>
                </div>

                ${this.renderStep4AndBudget(draft, cfg, profile, quote, offer, true)}
            </div>
        `;
    },

    renderStep1(draft: StudentProjectGuideDraft, profile: ReturnType<typeof getActivePricingProfile>): string {
        const modes: Array<{ id: WorkExecutionMode; icon: string; title: string; badge: string; desc: string }> = [
            {
                id: "manual",
                icon: "fa-pen-ruler",
                title: "Editor Manual",
                badge: "0 Tokens · Sem API",
                desc: "Você no controle total. Use todas as ferramentas de formatação ABNT e inserção manual de páginas sem gastar tokens.",
            },
            {
                id: "ai",
                icon: "fa-brain",
                title: "Assistente IA (Edithe)",
                badge: "Usa Cota IA",
                desc: "Colabore com a Edithe para gerar rascunhos, delimitar tema, montar sumário auditado e organizar citações.",
            },
            {
                id: "consultoria",
                icon: "fa-user-tie",
                title: "Consultoria Humana",
                badge: "Especialistas",
                desc: "Suporte de professores orientadores e revisores para acompanhamento e revisão aprofundada.",
            },
            {
                id: "hibrido",
                icon: "fa-layer-group",
                title: "Híbrido (IA + Consultor)",
                badge: "Completo",
                desc: "O melhor dos dois mundos: velocidade da Edithe IA para a base e refinamento estratégico humano.",
            },
        ];

        const q = this.workSearchQuery.trim().toLowerCase();
        const activeWorks = profile.workTypes.filter((w) => w.active);
        const filteredWorks = q
            ? activeWorks.filter(
                  (w) => w.name.toLowerCase().includes(q) || w.description.toLowerCase().includes(q)
              )
            : activeWorks;

        return `
            <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:16px; padding:24px; display:flex; flex-direction:column; gap:22px;">
                <div>
                    <h3 style="text-align:center; color:#0a192f; font-size:1.15rem; font-weight:800; margin-bottom:14px;">Como você prefere trabalhar?</h3>
                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:12px;">
                        ${modes
                            .map((m) => {
                                const selected = draft.workMode === m.id;
                                return `
                                    <button type="button" class="guide-mode-card" data-mode="${m.id}" style="text-align:center; padding:18px 14px; border-radius:12px; border:2px solid ${selected ? "#d97706" : "#e2e8f0"}; background:${selected ? "#fffbeb" : "#ffffff"}; cursor:pointer; display:flex; flex-direction:column; align-items:center; gap:8px; font-family:inherit; box-shadow:${selected ? "0 6px 16px rgba(217,119,6,0.12)" : "none"};">
                                        <i class="fas ${m.icon}" style="font-size:1.4rem; color:#0a192f;"></i>
                                        <div style="font-size:0.92rem; font-weight:800; color:#0a192f;">${m.title}</div>
                                        <span style="font-size:0.68rem; font-weight:800; padding:2px 8px; border-radius:6px; background:${m.id === "manual" ? "#dcfce7" : "#eff6ff"}; color:${m.id === "manual" ? "#166534" : "#1d4ed8"};">${m.badge}</span>
                                        <div style="font-size:0.75rem; color:#64748b; line-height:1.45;">${m.desc}</div>
                                    </button>
                                `;
                            })
                            .join("")}
                    </div>
                </div>

                <div style="border-top:1px solid #e2e8f0; padding-top:18px; display:flex; flex-direction:column; gap:14px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
                        <h4 style="color:#0a192f; font-size:1rem; font-weight:800; margin:0;">Qual tipo de trabalho acadêmico você precisa? (${activeWorks.length} opções disponíveis)</h4>
                        <input type="search" id="guide-work-search" value="${this.esc(this.workSearchQuery)}" placeholder="Pesquisar tipo de trabalho..." style="min-width:250px; height:38px; padding:0 12px; border:1px solid #cbd5e1; border-radius:8px; font-family:inherit; font-size:0.82rem; color:#0f172a;" />
                    </div>
                    <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(230px, 1fr)); gap:12px;">
                        ${filteredWorks
                            .map((w) => {
                                const selected = draft.workTypeId === w.id;
                                return `
                                    <button type="button" class="guide-work-card" data-work-id="${this.esc(w.id)}" style="text-align:left; padding:16px; border-radius:12px; border:2px solid ${selected ? "#d97706" : "#e2e8f0"}; background:${selected ? "#fffbeb" : "#f8fafc"}; cursor:pointer; display:flex; flex-direction:column; gap:6px; font-family:inherit;">
                                        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                                            <i class="fas fa-file-lines" style="color:${selected ? "#d97706" : "#1d4ed8"};"></i>
                                            <span style="font-size:0.72rem; font-weight:800; color:#0f172a;">Base ${formatBrl(w.basePriceBrl)}</span>
                                        </div>
                                        <div style="font-size:0.9rem; font-weight:800; color:#0a192f;">${this.esc(w.name)}</div>
                                        <div style="font-size:0.74rem; color:#64748b; line-height:1.4;">${this.esc(w.description)}</div>
                                        <div style="font-size:0.7rem; color:#475569; margin-top:auto; padding-top:4px;">Inclui ${w.includedPages} págs. · Extra ${formatBrl(w.pricePerExtraPageBrl)}/pág.</div>
                                    </button>
                                `;
                            })
                            .join("")}
                    </div>
                </div>

                <div style="border:1px solid #e2e8f0; border-radius:12px; padding:18px; background:#f8fafc; display:flex; flex-direction:column; align-items:center; gap:12px;">
                    <div style="font-size:0.92rem; font-weight:800; color:#0a192f;">Selecione a Norma Técnica</div>
                    <select id="guide-norma-select" style="width:100%; max-width:440px; height:40px; padding:0 12px; border:1px solid #cbd5e1; border-radius:8px; background:#ffffff; color:#0f172a; font-family:inherit; font-size:0.85rem; font-weight:700;">
                        <option value="abnt" ${draft.norma === "abnt" ? "selected" : ""}>ABNT (Associação Brasileira de Normas Técnicas)</option>
                        <option value="apa" ${draft.norma === "apa" ? "selected" : ""}>APA (American Psychological Association)</option>
                        <option value="vancouver" ${draft.norma === "vancouver" ? "selected" : ""}>Vancouver</option>
                        <option value="institucional" ${draft.norma === "institucional" ? "selected" : ""}>Outra / Específica da Instituição</option>
                    </select>
                    <div style="display:flex; gap:10px; flex-wrap:wrap;">
                        <button type="button" id="guide-clear-step1" class="ws-btn-ui" style="height:40px; padding:0 16px; background:#64748b; color:#fff;">Limpar Seleção</button>
                        <button type="button" id="guide-next-step" class="ws-btn-ui" style="height:40px; padding:0 22px; background:#16a34a; color:#fff;">Confirmar e Continuar →</button>
                    </div>
                </div>
            </div>
        `;
    },

    renderStep2(draft: StudentProjectGuideDraft, cfg: ReturnType<typeof CommercialClient.getConfig>): string {
        const d = cfg.discountRules;
        const catalog = CommercialClient.getCatalog();
        const completedRemote = catalog.userQuestionnaire;
        const unlockedPct = draft.applyQuestionnaireDiscount || Boolean(completedRemote) ? d.questionnaireDiscountPercent : 0;

        return `
            <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:16px; padding:24px; display:flex; flex-direction:column; gap:18px;">
                <div>
                    <h3 style="color:#0a192f; font-size:1.15rem; font-weight:800; margin:0;">2. Seus Dados &amp; Canal de Desconto por Questionário</h3>
                    <p style="font-size:0.8rem; color:#64748b; margin-top:4px;">
                        Nenhum campo aqui bloqueia seu orçamento — preencha o essencial e, se quiser, desbloqueie o desconto do Questionário de Perfil abaixo.
                    </p>
                </div>

                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(230px, 1fr)); gap:12px;">
                    <div>
                        <label style="display:block; font-size:0.74rem; font-weight:700; color:#334155; margin-bottom:4px;">Seu Nome Completo</label>
                        <input type="text" id="guide-author-name" value="${this.esc(draft.authorName)}" placeholder="Nome completo para capa e contrato" style="width:100%; height:40px; padding:0 12px; border:1px solid #cbd5e1; border-radius:8px; font-family:inherit; font-size:0.84rem;" />
                    </div>
                    <div>
                        <label style="display:block; font-size:0.74rem; font-weight:700; color:#334155; margin-bottom:4px;">E-mail</label>
                        <input type="email" id="guide-author-email" value="${this.esc(draft.authorEmail)}" placeholder="seuemail@exemplo.com" style="width:100%; height:40px; padding:0 12px; border:1px solid #cbd5e1; border-radius:8px; font-family:inherit; font-size:0.84rem;" />
                    </div>
                    <div>
                        <label style="display:block; font-size:0.74rem; font-weight:700; color:#334155; margin-bottom:4px;">WhatsApp (opcional)</label>
                        <input type="text" id="guide-author-wa" value="${this.esc(draft.authorWhatsapp)}" placeholder="(DDD) 99999-9999" style="width:100%; height:40px; padding:0 12px; border:1px solid #cbd5e1; border-radius:8px; font-family:inherit; font-size:0.84rem;" />
                    </div>
                    <div>
                        <label style="display:block; font-size:0.74rem; font-weight:700; color:#334155; margin-bottom:4px;">Título Provisório do Trabalho</label>
                        <input type="text" id="guide-title" value="${this.esc(draft.title)}" placeholder="Ex.: Educação Digital no Ensino Superior" style="width:100%; height:40px; padding:0 12px; border:1px solid #cbd5e1; border-radius:8px; font-family:inherit; font-size:0.84rem;" />
                    </div>
                    <div>
                        <label style="display:block; font-size:0.74rem; font-weight:700; color:#334155; margin-bottom:4px;">Subtítulo (opcional)</label>
                        <input type="text" id="guide-subtitle" value="${this.esc(draft.subtitle)}" placeholder="Subtítulo" style="width:100%; height:40px; padding:0 12px; border:1px solid #cbd5e1; border-radius:8px; font-family:inherit; font-size:0.84rem;" />
                    </div>
                    <div>
                        <label style="display:block; font-size:0.74rem; font-weight:700; color:#334155; margin-bottom:4px;">Instituição / Cidade</label>
                        <div style="display:grid; grid-template-columns:1.3fr 1fr; gap:8px;">
                            <input type="text" id="guide-institution" value="${this.esc(draft.institution)}" placeholder="Faculdade / Universidade" style="width:100%; height:40px; padding:0 10px; border:1px solid #cbd5e1; border-radius:8px; font-family:inherit; font-size:0.82rem;" />
                            <input type="text" id="guide-city" value="${this.esc(draft.city)}" placeholder="Cidade" style="width:100%; height:40px; padding:0 10px; border:1px solid #cbd5e1; border-radius:8px; font-family:inherit; font-size:0.82rem;" />
                        </div>
                    </div>
                </div>

                <!-- Questionário de Desconto Funcional (Corrigido do zero) -->
                ${
                    d.questionnaireEnabled
                        ? `
                    <div id="guide-questionnaire-box" style="background:#fffbeb; border:1px solid #f59e0b; border-radius:12px; padding:18px; display:flex; flex-direction:column; gap:12px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                            <div>
                                <div style="font-size:0.95rem; font-weight:800; color:#92400e;">
                                    <i class="fas fa-gift"></i> ${this.esc(d.questionnaireTitle)} (-${d.questionnaireDiscountPercent}%)
                                </div>
                                <div style="font-size:0.76rem; color:#78350f;">
                                    ${
                                        unlockedPct > 0
                                            ? `Desconto de -${unlockedPct}% já liberado e pronto para aplicar no seu orçamento!`
                                            : "Responda rápido (4 perguntas objetivas) para liberar seu desconto exclusivo de perfil."
                                    }
                                </div>
                            </div>
                            <button type="button" id="guide-toggle-questionnaire" class="ws-btn-ui dash-btn-navy" style="height:38px; padding:0 16px;">
                                <i class="fas ${this.questionnaireOpen ? "fa-chevron-up" : "fa-bolt"}"></i>
                                ${this.questionnaireOpen ? "Recolher Perguntas" : unlockedPct > 0 ? "Editar Respostas (-" + unlockedPct + "% Ativo)" : "Quero Descontos!"}
                            </button>
                        </div>

                        ${
                            this.questionnaireMsg
                                ? `<div style="padding:10px 12px; border-radius:8px; background:${this.questionnaireMsg.kind === "err" ? "#fee2e2" : "#dcfce7"}; color:${this.questionnaireMsg.kind === "err" ? "#991b1b" : "#166534"}; font-size:0.78rem; font-weight:700;">${this.esc(this.questionnaireMsg.text)}</div>`
                                : ""
                        }

                        ${
                            this.questionnaireOpen
                                ? `
                            <div style="display:flex; flex-direction:column; gap:12px; border-top:1px solid #fde68a; padding-top:12px;">
                                ${d.questionnaireQuestions
                                    .map((q, qIdx) => {
                                        const currentVal = draft.questionnaireAnswers[q.id] || "";
                                        return `
                                            <div style="background:#ffffff; border:1px solid #fde68a; border-radius:8px; padding:12px;">
                                                <div style="font-size:0.8rem; font-weight:800; color:#0f172a; margin-bottom:8px;">
                                                    ${qIdx + 1}. ${this.esc(q.label)} ${q.required ? '<span style="color:#dc2626;">*</span>' : ""}
                                                </div>
                                                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:6px;">
                                                    ${q.options
                                                        .map((opt) => {
                                                            const checked = currentVal === opt;
                                                            return `
                                                                <label style="display:flex; align-items:center; gap:7px; padding:7px 10px; border-radius:6px; border:1px solid ${checked ? "#d97706" : "#e2e8f0"}; background:${checked ? "#fffbeb" : "#f8fafc"}; font-size:0.76rem; color:#1e293b; cursor:pointer;">
                                                                    <input type="radio" class="guide-q-radio" name="gq_${this.esc(q.id)}" data-qid="${this.esc(q.id)}" value="${this.esc(opt)}" ${checked ? "checked" : ""} />
                                                                    <span>${this.esc(opt)}</span>
                                                                </label>
                                                            `;
                                                        })
                                                        .join("")}
                                                </div>
                                            </div>
                                        `;
                                    })
                                    .join("")}
                                <div style="display:flex; justify-content:flex-end;">
                                    <button type="button" id="guide-submit-questionnaire" class="ws-btn-ui btn-success" style="height:40px; padding:0 18px;">
                                        <i class="fas fa-check"></i> Salvar Questionário e Liberar -${d.questionnaireDiscountPercent}%
                                    </button>
                                </div>
                            </div>
                        `
                                : ""
                        }
                    </div>
                `
                        : ""
                }

                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; border-top:1px solid #e2e8f0; padding-top:14px;">
                    <button type="button" id="guide-prev-step" class="ws-btn-ui" style="height:40px; padding:0 18px; background:#e2e8f0; color:#1e293b;">← Etapa Anterior</button>
                    <button type="button" id="guide-next-step" class="ws-btn-ui dash-btn-navy" style="height:40px; padding:0 22px;">Continuar para Contexto Acadêmico →</button>
                </div>
            </div>
        `;
    },

    renderStep3(
        draft: StudentProjectGuideDraft,
        cfg: ReturnType<typeof CommercialClient.getConfig>,
        profile: ReturnType<typeof getActivePricingProfile>,
        isWithin24h: boolean
    ): string {
        const compatibleCombos = cfg.combos.filter(
            (c) => c.active && (c.workTypeIds.length === 0 || c.workTypeIds.includes(draft.workTypeId))
        );
        const work = profile.workTypes.find((w) => w.id === draft.workTypeId) || profile.workTypes[0];

        return `
            <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:16px; padding:24px; display:flex; flex-direction:column; gap:18px;">
                <div>
                    <h3 style="color:#0a192f; font-size:1.15rem; font-weight:800; margin:0;">3. Contexto Acadêmico &amp; Escolha de Combo ou Contratação Avulsa</h3>
                    <p style="font-size:0.8rem; color:#64748b; margin-top:4px;">
                        Informe curso, tema e quantidade de páginas. Se escolher um Combo Promocional, as ferramentas incluídas nele saem grátis!
                    </p>
                </div>

                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:12px;">
                    <div>
                        <label style="display:block; font-size:0.74rem; font-weight:700; color:#334155; margin-bottom:4px;">Curso</label>
                        <input type="text" id="guide-course" value="${this.esc(draft.course)}" placeholder="Ex.: Administração, Direito, Pedagogia..." style="width:100%; height:40px; padding:0 12px; border:1px solid #cbd5e1; border-radius:8px; font-family:inherit; font-size:0.84rem;" />
                    </div>
                    <div>
                        <label style="display:block; font-size:0.74rem; font-weight:700; color:#334155; margin-bottom:4px;">Tema / Delimitação</label>
                        <input type="text" id="guide-theme" value="${this.esc(draft.theme)}" placeholder="Tema principal do trabalho" style="width:100%; height:40px; padding:0 12px; border:1px solid #cbd5e1; border-radius:8px; font-family:inherit; font-size:0.84rem;" />
                    </div>
                    <div>
                        <label style="display:block; font-size:0.74rem; font-weight:700; color:#334155; margin-bottom:4px;">Nível de Ensino</label>
                        <select id="guide-edu-level" style="width:100%; height:40px; padding:0 10px; border:1px solid #cbd5e1; border-radius:8px; background:#fff; font-family:inherit; font-size:0.82rem;">
                            ${EDUCATION_LEVEL_LABELS.map(
                                (e) => `<option value="${e.id}" ${draft.educationLevel === e.id ? "selected" : ""}>${e.label}</option>`
                            ).join("")}
                        </select>
                    </div>
                    <div>
                        <label style="display:block; font-size:0.74rem; font-weight:700; color:#334155; margin-bottom:4px;">Profundidade</label>
                        <select id="guide-depth" style="width:100%; height:40px; padding:0 10px; border:1px solid #cbd5e1; border-radius:8px; background:#fff; font-family:inherit; font-size:0.82rem;">
                            <option value="superficial" ${draft.depth === "superficial" ? "selected" : ""}>Essencial / Superficial (1.0x)</option>
                            <option value="raso" ${draft.depth === "raso" ? "selected" : ""}>Intermediária (1.15x)</option>
                            <option value="profundo" ${draft.depth === "profundo" ? "selected" : ""}>Aprofundada / Rigor Máximo (1.35x)</option>
                        </select>
                    </div>
                </div>

                <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:14px; display:flex; align-items:center; justify-content:space-between; gap:14px; flex-wrap:wrap;">
                    <div>
                        <div style="font-size:0.82rem; font-weight:800; color:#0f172a;">Quantidade Estimada de Páginas Textuais</div>
                        <div style="font-size:0.72rem; color:#64748b;">O tipo "${this.esc(work.name)}" já inclui ${work.includedPages} págs. na base (${formatBrl(work.pricePerExtraPageBrl)}/pág. excedente).</div>
                    </div>
                    <div style="display:flex; align-items:center; gap:10px;">
                        <input type="range" id="guide-pages-range" min="5" max="150" value="${draft.pages}" style="width:180px; accent-color:#0a192f;" />
                        <input type="number" id="guide-pages-num" min="5" max="300" value="${draft.pages}" style="width:74px; height:36px; padding:0 8px; border:1px solid #cbd5e1; border-radius:7px; text-align:center; font-weight:800; font-family:inherit;" />
                    </div>
                </div>

                <!-- Seleção Clara: Combo Promocional vs Preço Normal Avulso -->
                <div style="border-top:1px solid #e2e8f0; padding-top:16px;">
                    <h4 style="color:#0a192f; font-size:0.95rem; font-weight:800; margin-bottom:10px;">Modalidade de Contratação: Escolha um Combo ou Monte Avulso</h4>
                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:12px;">
                        <button type="button" class="guide-combo-pick" data-combo-id="" style="text-align:left; padding:15px; border-radius:12px; border:2px solid ${!draft.selectedComboId ? "#0a192f" : "#e2e8f0"}; background:${!draft.selectedComboId ? "#eff6ff" : "#ffffff"}; cursor:pointer; font-family:inherit; display:flex; flex-direction:column; gap:6px;">
                            <div style="font-size:0.7rem; font-weight:800; color:#1d4ed8;">CONTRATAÇÃO AVULSA</div>
                            <div style="font-size:0.92rem; font-weight:800; color:#0a192f;">Preço Normal de Tabela (${formatBrl(work.basePriceBrl)})</div>
                            <div style="font-size:0.74rem; color:#64748b;">Pague apenas pela estrutura obrigatória + opcionais e escolha ferramentas separadamente (30 dias grátis no lançamento).</div>
                        </button>

                        ${compatibleCombos
                            .map((c) => {
                                const selected = draft.selectedComboId === c.id;
                                return `
                                    <button type="button" class="guide-combo-pick" data-combo-id="${this.esc(c.id)}" style="text-align:left; padding:15px; border-radius:12px; border:2px solid ${selected ? "#d97706" : "#e2e8f0"}; background:${selected ? "#fffbeb" : "#ffffff"}; cursor:pointer; font-family:inherit; display:flex; flex-direction:column; gap:6px;">
                                        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                                            <span style="font-size:0.68rem; font-weight:800; padding:2px 8px; border-radius:6px; background:#fef3c7; color:#92400e;">${this.esc(c.badge)}</span>
                                            <span style="font-size:0.7rem; font-weight:800; color:#059669;">${c.includedToolIds.length} ferramentas grátis</span>
                                        </div>
                                        <div style="font-size:0.92rem; font-weight:800; color:#0a192f;">${this.esc(c.name)}</div>
                                        <div style="font-size:0.73rem; color:#475569; line-height:1.4;">${this.esc(c.description)}</div>
                                        <div style="font-size:0.76rem; color:#0f172a; margin-top:auto; padding-top:4px; font-weight:800;">
                                            Normal ${formatBrl(c.normalPriceBrl)} · Combo ${formatBrl(c.comboPriceBrl)}
                                            ${isWithin24h ? ` · <span style="color:#059669;">24h PIX ${formatBrl(c.cash24hPriceBrl)}</span>` : ""}
                                        </div>
                                    </button>
                                `;
                            })
                            .join("")}
                    </div>
                </div>

                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; border-top:1px solid #e2e8f0; padding-top:14px;">
                    <button type="button" id="guide-prev-step" class="ws-btn-ui" style="height:40px; padding:0 18px; background:#e2e8f0; color:#1e293b;">← Etapa Anterior</button>
                    <button type="button" id="guide-next-step" class="ws-btn-ui dash-btn-navy" style="height:40px; padding:0 22px;">Ir para Detalhes e Orçamento →</button>
                </div>
            </div>
        `;
    },

    renderStep4AndBudget(
        draft: StudentProjectGuideDraft,
        cfg: ReturnType<typeof CommercialClient.getConfig>,
        profile: ReturnType<typeof getActivePricingProfile>,
        quote: ReturnType<typeof calculateCommercialQuote>,
        offer: ReturnType<typeof getOfferCountdown>,
        standaloneMode: boolean
    ): string {
        const catalog = CommercialClient.getCatalog();
        const auth = AuthClient.getPortalAuthSummary();
        const contractSigned = CommercialClient.hasSignedCurrentContract();
        const signedRecord = catalog.userContracts.find((c) => c.contractVersion === cfg.contract.version);
        const combo = quote.combo;

        const externalPayLink =
            combo?.externalPaymentLink || cfg.discountRules.defaultExternalPaymentLink || "";

        return `
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(330px, 1fr)); gap:18px; align-items:start;">
                <!-- Coluna Esquerda: Estrutura, Conteúdo, Ferramentas e Canais de Desconto -->
                <div style="display:flex; flex-direction:column; gap:16px;">
                    <!-- 1. Estrutura do Trabalho -->
                    <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:14px; padding:18px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
                            <h4 style="color:#0a192f; font-size:0.98rem; font-weight:800; margin:0;">1. Estrutura de Páginas (Obrigatórias * e Opcionais)</h4>
                            <span style="font-size:0.7rem; font-weight:700; color:${draft.workMode === "manual" ? "#166534" : "#1d4ed8"};">
                                ${draft.workMode === "manual" ? "Páginas extras inseridas manualmente (0 Tokens)" : "Com apoio opcional da Edithe IA"}
                            </span>
                        </div>
                        <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(205px, 1fr)); gap:7px;">
                            ${DEFAULT_STRUCTURE_ITEMS_META.map((item) => {
                                const isMand = profile.mandatoryStructureItems.includes(item.name);
                                const isInCombo = Boolean(combo?.includedStructureItems.includes(item.name));
                                const checked = isMand || draft.selectedStructureItems.includes(item.name) || isInCombo;
                                const cost = profile.structureCostsBrl[item.name] ?? item.defaultCost;
                                return `
                                    <label style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:7px 9px; border-radius:7px; border:1px solid ${checked ? "#3b82f6" : "#e2e8f0"}; background:${isMand || isInCombo ? "#f0fdf4" : checked ? "#eff6ff" : "#f8fafc"}; font-size:0.74rem; color:#0f172a; cursor:${isMand ? "default" : "pointer"};">
                                        <span style="display:flex; align-items:center; gap:6px;">
                                            <input type="checkbox" class="guide-struct-chk" data-item="${this.esc(item.name)}" ${checked ? "checked" : ""} ${isMand ? "disabled" : ""} />
                                            <span>${this.esc(item.name)}${isMand ? " *" : ""}</span>
                                        </span>
                                        <span style="font-size:0.68rem; font-weight:800; color:${isMand || isInCombo ? "#059669" : "#475569"};">
                                            ${isMand ? "Base" : isInCombo ? "Combo" : formatBrl(cost)}
                                        </span>
                                    </label>
                                `;
                            }).join("")}
                        </div>
                    </div>

                    <!-- 2. Elementos Adicionais e Serviços -->
                    <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:14px; padding:18px;">
                        <h4 style="color:#0a192f; font-size:0.98rem; font-weight:800; margin:0 0 10px 0;">2. Elementos de Conteúdo &amp; Serviços Opcionais</h4>
                        <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(230px, 1fr)); gap:8px;">
                            ${DEFAULT_CONTENT_ITEMS_META.map((c) => {
                                const qty = Math.max(0, Number(draft.contentQuantities[c.id] || 0));
                                const unit = profile.contentUnitCostsBrl[c.id] ?? c.defaultCost;
                                return `
                                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; border:1px solid #e2e8f0; border-radius:8px; background:#f8fafc;">
                                        <div>
                                            <div style="font-size:0.74rem; font-weight:700; color:#0f172a;">${this.esc(c.label)}</div>
                                            <div style="font-size:0.68rem; color:#64748b;">${formatBrl(unit)} / unid.</div>
                                        </div>
                                        <input type="number" min="0" max="200" class="guide-content-qty" data-cid="${this.esc(c.id)}" value="${qty}" style="width:58px; height:30px; padding:0 6px; border:1px solid #cbd5e1; border-radius:6px; text-align:center; font-weight:700; font-family:inherit; font-size:0.78rem;" />
                                    </div>
                                `;
                            }).join("")}
                        </div>
                        <div style="display:flex; gap:16px; flex-wrap:wrap; margin-top:12px; padding-top:10px; border-top:1px solid #e2e8f0;">
                            <label style="font-size:0.78rem; font-weight:700; color:#0f172a; display:inline-flex; gap:6px; align-items:center; cursor:pointer;">
                                <input type="checkbox" id="guide-urgent-chk" ${draft.urgentDelivery ? "checked" : ""} /> Entrega Urgente (+${profile.urgencyFeePercent}%)
                            </label>
                            <label style="font-size:0.78rem; font-weight:700; color:#0f172a; display:inline-flex; gap:6px; align-items:center; cursor:pointer;">
                                <input type="checkbox" id="guide-plag-chk" ${draft.includePlagiarismCheck ? "checked" : ""} /> Laudo Completo de Plágio (+${formatBrl(profile.plagiarismCheckFeeBrl)})
                            </label>
                        </div>
                    </div>

                    <!-- 3. Ferramentas Editor Alfa (30d Lançamento / Combo / Social / R$ 9,99/mês) -->
                    <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:14px; padding:18px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
                            <h4 style="color:#0a192f; font-size:0.98rem; font-weight:800; margin:0;">3. Ferramentas do Editor Alfa</h4>
                            <span style="font-size:0.7rem; font-weight:800; color:#059669; background:#dcfce7; padding:3px 9px; border-radius:6px;">
                                Controle de Lançamento 30d / Combo / Divulgação / R$ 9,99
                            </span>
                        </div>
                        <div style="display:flex; flex-direction:column; gap:8px;">
                            ${catalog.toolAccessStatuses
                                .map((st) => {
                                    const inSelectedCombo = Boolean(combo?.includedToolIds.includes(st.tool.id));
                                    const checkedExtra = draft.selectedExtraToolIds.includes(st.tool.id);
                                    const badgeText = inSelectedCombo
                                        ? "Grátis no Combo Selecionado"
                                        : st.reasonLabel;
                                    const isGreen = inSelectedCombo || st.isFreeNow;
                                    return `
                                        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:10px 12px; border:1px solid ${isGreen ? "#86efac" : "#e2e8f0"}; background:${isGreen ? "#f0fdf4" : "#f8fafc"}; border-radius:8px;">
                                            <div style="flex:1;">
                                                <div style="font-size:0.8rem; font-weight:800; color:#0f172a;">
                                                    ${this.esc(st.tool.name)}
                                                    <span style="margin-left:6px; font-size:0.66rem; font-weight:800; padding:2px 6px; border-radius:4px; background:${st.tool.usesAiTokens ? "#dbeafe" : "#e2e8f0"}; color:${st.tool.usesAiTokens ? "#1e40af" : "#334155"};">${st.tool.usesAiTokens ? "Usa Tokens IA" : "0 Tokens"}</span>
                                                </div>
                                                <div style="font-size:0.72rem; color:#475569; margin-top:2px;">${this.esc(st.tool.description)}</div>
                                                <div style="font-size:0.71rem; font-weight:800; color:${isGreen ? "#047857" : "#b45309"}; margin-top:3px;">${this.esc(badgeText)}</div>
                                            </div>
                                            ${
                                                !inSelectedCombo && !st.isFreeNow
                                                    ? `<label style="font-size:0.72rem; font-weight:700; color:#0f172a; white-space:nowrap; cursor:pointer; display:inline-flex; gap:5px; align-items:center;">
                                                        <input type="checkbox" class="guide-tool-extra-chk" data-tid="${this.esc(st.tool.id)}" ${checkedExtra ? "checked" : ""} /> Incluir (${formatBrl(st.tool.monthlyPriceBrl)}/mês)
                                                       </label>`
                                                    : `<span style="font-size:0.72rem; font-weight:800; color:#059669; white-space:nowrap;"><i class="fas fa-check-circle"></i> Liberada</span>`
                                            }
                                        </div>
                                    `;
                                })
                                .join("")}
                        </div>
                    </div>

                    <!-- 4. Canais de Desconto Separados -->
                    <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:14px; padding:18px; display:flex; flex-direction:column; gap:10px;">
                        <h4 style="color:#0a192f; font-size:0.98rem; font-weight:800; margin:0;">4. Descontos por Canal (Regras Independentes)</h4>
                        ${
                            cfg.discountRules.socialDiscountEnabled
                                ? `<label style="font-size:0.78rem; font-weight:700; color:#0f172a; display:flex; align-items:center; gap:7px; cursor:pointer;">
                                    <input type="checkbox" id="guide-social-chk" ${draft.applySocialDiscount ? "checked" : ""} />
                                    Divulgação nas Redes Sociais (-${formatBrl(cfg.discountRules.socialDiscountBrl)} após envio do print no WhatsApp)
                                   </label>`
                                : ""
                        }
                        ${
                            cfg.discountRules.questionnaireEnabled
                                ? `<label style="font-size:0.78rem; font-weight:700; color:#0f172a; display:flex; align-items:center; gap:7px; cursor:pointer;">
                                    <input type="checkbox" id="guide-quest-disc-chk" ${draft.applyQuestionnaireDiscount ? "checked" : ""} />
                                    Desconto do Questionário de Perfil (-${cfg.discountRules.questionnaireDiscountPercent}%)
                                    ${!draft.applyQuestionnaireDiscount ? `<button type="button" id="guide-open-quest-from-step4" style="margin-left:6px; padding:2px 8px; border-radius:5px; border:1px solid #d97706; background:#fffbeb; color:#92400e; font-size:0.7rem; font-weight:800; cursor:pointer;">Responder</button>` : ""}
                                   </label>`
                                : ""
                        }
                        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:8px;">
                            ${
                                cfg.discountRules.voucherEnabled
                                    ? `<div>
                                        <label style="display:block; font-size:0.7rem; font-weight:700; color:#475569;">Cupom / Voucher</label>
                                        <input type="text" id="guide-voucher-code" value="${this.esc(draft.voucherCode)}" placeholder="Ex.: ALFA2026" style="width:100%; height:34px; padding:0 10px; border:1px solid #cbd5e1; border-radius:7px; font-family:inherit; font-size:0.78rem; text-transform:uppercase;" />
                                       </div>`
                                    : ""
                            }
                            ${
                                cfg.discountRules.referralEnabled
                                    ? `<div>
                                        <label style="display:block; font-size:0.7rem; font-weight:700; color:#475569;">Código Indicação (-${cfg.discountRules.referralDiscountPercent}%)</label>
                                        <input type="text" id="guide-referral-code" value="${this.esc(draft.referralCode)}" placeholder="Nome/Código colega" style="width:100%; height:34px; padding:0 10px; border:1px solid #cbd5e1; border-radius:7px; font-family:inherit; font-size:0.78rem; text-transform:uppercase;" />
                                       </div>`
                                    : ""
                            }
                            ${
                                cfg.discountRules.affiliateEnabled
                                    ? `<div>
                                        <label style="display:block; font-size:0.7rem; font-weight:700; color:#475569;">Código Afiliado (-${cfg.discountRules.affiliateDiscountPercent}%)</label>
                                        <input type="text" id="guide-affiliate-code" value="${this.esc(draft.affiliateCode)}" placeholder="Cupom parceiro" style="width:100%; height:34px; padding:0 10px; border:1px solid #cbd5e1; border-radius:7px; font-family:inherit; font-size:0.78rem; text-transform:uppercase;" />
                                       </div>`
                                    : ""
                            }
                        </div>
                    </div>
                </div>

                <!-- Coluna Direita: Resumo Financeiro Sem Contradições + Contrato Digital -->
                <div style="display:flex; flex-direction:column; gap:16px;">
                    <div style="background:#ffffff; border:2px solid #0a192f; border-radius:14px; padding:20px; display:flex; flex-direction:column; gap:12px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; border-bottom:1px solid #e2e8f0; padding-bottom:10px;">
                            <div>
                                <div style="font-size:0.72rem; font-weight:800; color:#2563eb;">RESUMO DO ORÇAMENTO</div>
                                <h4 style="color:#0a192f; font-size:1.08rem; font-weight:900; margin:2px 0 0 0;">${this.esc(quote.workType.name)}</h4>
                            </div>
                            <span style="font-size:0.72rem; font-weight:800; padding:4px 9px; border-radius:6px; background:${quote.isZeroApiMode ? "#dcfce7" : "#eff6ff"}; color:${quote.isZeroApiMode ? "#166534" : "#1d4ed8"};">
                                ${quote.isZeroApiMode ? "0 Tokens IA (Manual)" : `~${quote.estimatedAiTokens.toLocaleString("pt-BR")} tokens IA`}
                            </span>
                        </div>

                        <div style="display:flex; flex-direction:column; gap:5px; font-size:0.8rem; color:#334155;">
                            <div style="display:flex; justify-content:space-between;"><span>Base do Trabalho (${quote.workType.includedPages} págs.):</span><strong>${formatBrl(quote.baseWorkPriceBrl)}</strong></div>
                            ${quote.extraPagesCount > 0 ? `<div style="display:flex; justify-content:space-between;"><span>Páginas Extras (${quote.extraPagesCount} págs.):</span><strong>${formatBrl(quote.extraPagesPriceBrl)}</strong></div>` : ""}
                            ${quote.structureSubtotalBrl > 0 ? `<div style="display:flex; justify-content:space-between;"><span>Páginas Opcionais Extras:</span><strong>${formatBrl(quote.structureSubtotalBrl)}</strong></div>` : ""}
                            ${quote.contentSubtotalBrl > 0 ? `<div style="display:flex; justify-content:space-between;"><span>Elementos &amp; Serviços Extras:</span><strong>${formatBrl(quote.contentSubtotalBrl)}</strong></div>` : ""}
                            ${quote.complexityAdjustmentBrl + quote.educationAdjustmentBrl > 0 ? `<div style="display:flex; justify-content:space-between;"><span>Ajuste Nível/Profundidade:</span><strong>${formatBrl(quote.complexityAdjustmentBrl + quote.educationAdjustmentBrl)}</strong></div>` : ""}
                            ${quote.urgencyAdjustmentBrl > 0 ? `<div style="display:flex; justify-content:space-between;"><span>Urgência:</span><strong>${formatBrl(quote.urgencyAdjustmentBrl)}</strong></div>` : ""}
                            ${quote.plagiarismFeeBrl > 0 ? `<div style="display:flex; justify-content:space-between;"><span>Relatório de Plágio:</span><strong>${formatBrl(quote.plagiarismFeeBrl)}</strong></div>` : ""}
                            ${quote.toolsMonthlyTotalBrl > 0 ? `<div style="display:flex; justify-content:space-between;"><span>Ferramentas Avulsas:</span><strong>${formatBrl(quote.toolsMonthlyTotalBrl)}/mês</strong></div>` : ""}
                        </div>

                        <!-- Separação Estrita das 4 Formas de Pagamento -->
                        <div style="border-top:1px solid #e2e8f0; padding-top:10px;">
                            <div style="font-size:0.75rem; font-weight:800; color:#0f172a; margin-bottom:6px;">Escolha a Forma de Pagamento:</div>
                            <div style="display:flex; flex-direction:column; gap:6px;">
                                <label style="display:flex; justify-content:space-between; align-items:center; padding:8px 10px; border-radius:8px; border:1px solid ${draft.paymentMethod === "normal" ? "#0a192f" : "#e2e8f0"}; background:${draft.paymentMethod === "normal" ? "#f8fafc" : "#fff"}; font-size:0.77rem; cursor:pointer;">
                                    <span><input type="radio" class="guide-pay-radio" name="guide-pay-mode" value="normal" ${draft.paymentMethod === "normal" ? "checked" : ""} /> Preço Normal do Produto</span>
                                    <strong>${formatBrl(quote.normalSubtotalBrl + quote.toolsMonthlyTotalBrl)}</strong>
                                </label>
                                ${
                                    quote.comboPriceAvailableBrl !== null
                                        ? `<label style="display:flex; justify-content:space-between; align-items:center; padding:8px 10px; border-radius:8px; border:1px solid ${draft.paymentMethod === "combo" ? "#2563eb" : "#e2e8f0"}; background:${draft.paymentMethod === "combo" ? "#eff6ff" : "#fff"}; font-size:0.77rem; cursor:pointer;">
                                            <span><input type="radio" class="guide-pay-radio" name="guide-pay-mode" value="combo" ${draft.paymentMethod === "combo" ? "checked" : ""} /> Oferta do Combo</span>
                                            <strong style="color:#1d4ed8;">${formatBrl(quote.comboPriceAvailableBrl)}</strong>
                                           </label>`
                                        : ""
                                }
                                ${
                                    quote.cash24hPriceAvailableBrl !== null
                                        ? `<label style="display:flex; justify-content:space-between; align-items:center; padding:8px 10px; border-radius:8px; border:1px solid ${draft.paymentMethod === "cash_24h" ? "#059669" : "#e2e8f0"}; background:${draft.paymentMethod === "cash_24h" ? "#ecfdf5" : "#fff"}; font-size:0.77rem; cursor:pointer;">
                                            <span><input type="radio" class="guide-pay-radio" name="guide-pay-mode" value="cash_24h" ${draft.paymentMethod === "cash_24h" ? "checked" : ""} /> À Vista em até 24h (PIX · ${offer.formattedHms})</span>
                                            <strong style="color:#047857;">${formatBrl(quote.cash24hPriceAvailableBrl)}</strong>
                                           </label>`
                                        : `<div style="padding:7px 10px; border-radius:8px; background:#fff7ed; border:1px solid #fed7aa; font-size:0.72rem; color:#9a3412;">
                                            Janela promocional 24h encerrada — escolha Preço Normal, Combo ou Parcelado.
                                           </div>`
                                }
                                ${
                                    quote.installmentsSummary.available
                                        ? `<label style="display:flex; justify-content:space-between; align-items:center; padding:8px 10px; border-radius:8px; border:1px solid ${draft.paymentMethod === "installments" ? "#d97706" : "#e2e8f0"}; background:${draft.paymentMethod === "installments" ? "#fffbeb" : "#fff"}; font-size:0.77rem; cursor:pointer;">
                                            <span><input type="radio" class="guide-pay-radio" name="guide-pay-mode" value="installments" ${draft.paymentMethod === "installments" ? "checked" : ""} /> Pagamento Parcelado (até ${quote.installmentsSummary.count}x de ${formatBrl(quote.installmentsSummary.installmentValueBrl)})</span>
                                            <strong>${formatBrl(quote.installmentsSummary.totalBrl)}</strong>
                                           </label>`
                                        : ""
                                }
                            </div>
                        </div>

                        ${
                            quote.discountsApplied.length > 0
                                ? `<div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:8px; padding:10px; font-size:0.75rem; color:#166534;">
                                    <div style="font-weight:800; margin-bottom:4px;">Descontos Aplicados (${formatBrl(quote.totalDiscountBrl)} OFF):</div>
                                    ${quote.discountsApplied
                                        .map((d) => `<div style="display:flex; justify-content:space-between;"><span>• ${this.esc(d.label)}</span><strong>-${formatBrl(d.amountBrl)}</strong></div>`)
                                        .join("")}
                                   </div>`
                                : ""
                        }

                        ${
                            quote.warnings.length > 0
                                ? `<div style="background:#fefce8; border:1px solid #fde047; border-radius:8px; padding:8px 10px; font-size:0.72rem; color:#854d0e;">
                                    ${quote.warnings.map((w) => `<div>• ${this.esc(w)}</div>`).join("")}
                                   </div>`
                                : ""
                        }

                        <div style="background:#0a192f; color:#ffffff; border-radius:10px; padding:14px; display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-size:0.86rem; font-weight:700;">Total Estimado:</span>
                            <strong style="font-size:1.5rem; font-weight:900; color:#fbbf24;">${formatBrl(quote.finalPriceBrl)}</strong>
                        </div>
                    </div>

                    <!-- Contrato Digital Obrigatório -->
                    <div style="background:#ffffff; border:1px solid ${contractSigned ? "#10b981" : "#f59e0b"}; border-radius:14px; padding:18px; display:flex; flex-direction:column; gap:10px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                            <div style="font-size:0.88rem; font-weight:800; color:#0a192f;">
                                <i class="fas fa-file-signature" style="color:${contractSigned ? "#059669" : "#d97706"};"></i> ${this.esc(cfg.contract.title)} (${this.esc(cfg.contract.version)})
                            </div>
                            <button type="button" id="guide-toggle-contract-text" style="border:1px solid #cbd5e1; background:#f8fafc; color:#334155; padding:4px 10px; border-radius:6px; font-size:0.7rem; font-weight:700; cursor:pointer; font-family:inherit;">
                                ${this.contractExpanded ? "Ocultar Termo" : "Ler Cláusulas"}
                            </button>
                        </div>

                        ${
                            this.contractExpanded
                                ? `<pre style="white-space:pre-wrap; font-family:inherit; font-size:0.73rem; line-height:1.5; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px; max-height:210px; overflow-y:auto; color:#1e293b; margin:0;">${this.esc(cfg.contract.bodyText)}</pre>`
                                : ""
                        }

                        ${
                            this.contractMsg
                                ? `<div style="padding:9px 12px; border-radius:7px; background:${this.contractMsg.kind === "err" ? "#fee2e2" : "#dcfce7"}; color:${this.contractMsg.kind === "err" ? "#991b1b" : "#166534"}; font-size:0.75rem; font-weight:700;">${this.esc(this.contractMsg.text)}</div>`
                                : ""
                        }

                        ${
                            contractSigned
                                ? `<div style="padding:10px 12px; border-radius:8px; background:#ecfdf5; border:1px solid #86efac; color:#065f46; font-size:0.76rem; font-weight:700;">
                                    <i class="fas fa-circle-check"></i> Termo ${this.esc(cfg.contract.version)} assinado digitalmente${signedRecord ? ` por ${this.esc(signedRecord.signedFullName)} em ${this.esc(new Date(signedRecord.acceptedAt).toLocaleString("pt-BR"))}` : ""}.
                                   </div>`
                                : `<div style="display:flex; flex-direction:column; gap:8px;">
                                    <label style="font-size:0.75rem; color:#1e293b; display:flex; align-items:flex-start; gap:7px; cursor:pointer;">
                                        <input type="checkbox" id="guide-contract-chk" ${this.contractChecked ? "checked" : ""} style="margin-top:2px;" />
                                        <span>Li e aceito os Termos de Uso das Ferramentas (gratuidade 30d / Combo / Divulgação / R$ 9,99/mês).</span>
                                    </label>
                                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                                        <input type="text" id="guide-contract-fullname" value="${this.esc(this.contractSignedName)}" placeholder="Seu nome completo para assinatura" style="flex:1; min-width:190px; height:36px; padding:0 10px; border:1px solid #cbd5e1; border-radius:7px; font-family:inherit; font-size:0.78rem;" />
                                        <button type="button" id="guide-sign-contract-btn" class="ws-btn-ui btn-success" style="height:36px; padding:0 14px; font-size:0.75rem;">
                                            <i class="fas fa-signature"></i> ${auth.loggedIn ? "Assinar Contrato" : "Entrar e Assinar"}
                                        </button>
                                    </div>
                                   </div>`
                        }
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                        ${
                            standaloneMode
                                ? `<button type="button" data-go-tab="meu_projeto" class="ws-btn-ui" style="height:42px; padding:0 16px; background:#e2e8f0; color:#1e293b;">← Editar em Etapas</button>`
                                : `<button type="button" id="guide-prev-step" class="ws-btn-ui" style="height:42px; padding:0 16px; background:#e2e8f0; color:#1e293b;">← Etapa Anterior</button>`
                        }
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            ${
                                externalPayLink
                                    ? `<a href="${this.esc(externalPayLink)}" target="_blank" rel="noopener noreferrer" class="ws-btn-ui dash-btn-gold" style="height:42px; padding:0 16px; text-decoration:none;"><i class="fas fa-credit-card"></i> Pagar Agora</a>`
                                    : ""
                            }
                            <button type="button" id="${standaloneMode ? "guide-confirm-editor-now" : "guide-next-step"}" class="ws-btn-ui dash-btn-navy" style="height:42px; padding:0 20px;">
                                ${standaloneMode ? "Confirmar e Ir para o Editor →" : "Ir para Finalização →"}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    renderStep5(
        _app: any,
        draft: StudentProjectGuideDraft,
        cfg: ReturnType<typeof CommercialClient.getConfig>,
        quote: ReturnType<typeof calculateCommercialQuote>,
        offer: ReturnType<typeof getOfferCountdown>
    ): string {
        const auth = AuthClient.getPortalAuthSummary();
        const waMsg = summarizeOfferForWhatsApp({
            quote,
            offer,
            userEmail: draft.authorEmail || auth.email,
            userName: draft.authorName || auth.name,
        });
        const waUrl = buildWhatsAppUrl(waMsg);
        const externalPayLink =
            quote.combo?.externalPaymentLink || cfg.discountRules.defaultExternalPaymentLink || "";

        return `
            <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:16px; padding:26px; display:flex; flex-direction:column; gap:18px; max-width:860px; margin:0 auto;">
                <div style="text-align:center;">
                    <span class="dash-badge" style="font-size:0.74rem;">ETAPA 5 · PRONTO PARA INICIAR</span>
                    <h3 style="color:#0a192f; font-size:1.35rem; font-weight:900; margin:10px 0 6px 0;">Seu Projeto e Orçamento Estão Configurados</h3>
                    <p style="font-size:0.84rem; color:#64748b;">
                        Transfira agora mesmo o tipo de trabalho, norma (${draft.norma.toUpperCase()}), curso, tema e estrutura de páginas diretamente para o Editor Alfa.
                    </p>
                </div>

                <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:12px; padding:16px; display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:12px; font-size:0.8rem;">
                    <div><span style="color:#64748b;">Trabalho:</span><br><strong>${this.esc(quote.workType.name)}</strong></div>
                    <div><span style="color:#64748b;">Modo:</span><br><strong>${quote.isZeroApiMode ? "Editor Manual (0 Tokens)" : "Assistido por Edithe IA"}</strong></div>
                    <div><span style="color:#64748b;">Curso / Tema:</span><br><strong>${this.esc(draft.course || "A definir")} · ${this.esc(draft.theme || "A definir")}</strong></div>
                    <div><span style="color:#64748b;">Páginas / Total Estimado:</span><br><strong>${draft.pages} págs. · ${formatBrl(quote.finalPriceBrl)}</strong></div>
                </div>

                <div style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap;">
                    <button type="button" id="guide-confirm-editor-now" class="ws-btn-ui dash-btn-gold" style="height:48px; padding:0 24px; font-size:0.9rem;">
                        <i class="fas fa-pen-to-square"></i> Confirmar e Ir para o Editor Alfa
                    </button>
                    <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="ws-btn-ui btn-success" style="height:48px; padding:0 20px; text-decoration:none; font-size:0.86rem;">
                        <i class="fab fa-whatsapp"></i> Enviar Resumo / Pedir PIX (${COMMERCIAL_CONFIG.whatsappDisplay})
                    </a>
                    ${
                        externalPayLink
                            ? `<a href="${this.esc(externalPayLink)}" target="_blank" rel="noopener noreferrer" class="ws-btn-ui dash-btn-navy" style="height:48px; padding:0 20px; text-decoration:none; font-size:0.86rem;">
                                <i class="fas fa-credit-card"></i> Pagar Online / Parcelar
                               </a>`
                            : ""
                    }
                </div>

                <div style="display:flex; justify-content:flex-start;">
                    <button type="button" id="guide-prev-step" class="ws-btn-ui" style="height:38px; padding:0 16px; background:#e2e8f0; color:#1e293b;">← Voltar para Detalhes e Orçamento</button>
                </div>
            </div>
        `;
    },

    applyProjectToEditorAndOpen(app: any) {
        const draft = CommercialClient.loadDraft();
        const cfg = CommercialClient.getConfig();
        const profile = getActivePricingProfile(cfg);
        const work = profile.workTypes.find((w) => w.id === draft.workTypeId) || profile.workTypes[0];

        const knownSet = new Set(ABNT_ALL_KNOWN_SECTIONS);
        const mandatoryForProfile = getMandatorySectionsForProfile(work.abntProfile);
        const nextStructure = orderStructureByAbnt(
            Array.from(
                new Set([
                    ...mandatoryForProfile,
                    ...draft.selectedStructureItems,
                ])
            ).filter((item) => knownSet.has(item))
        );

        if (app?.state) {
            if (draft.course.trim()) app.state.course = draft.course.trim();
            if (draft.theme.trim()) app.state.theme = draft.theme.trim();
            if (draft.pages > 0) app.state.pages = draft.pages;
            app.state.documentProfile = work.abntProfile;
            app.state.citationStyle = mapNormaToCitationStyle(draft.norma);
            if (nextStructure.length > 0) {
                app.state.activeStructure = nextStructure;
            }
            app.state.editorContent = {
                ...(app.state.editorContent || {}),
                ...(draft.title.trim() ? { meta_title: draft.title.trim() } : {}),
                ...(draft.subtitle.trim() ? { meta_subtitle: draft.subtitle.trim() } : {}),
                ...(draft.authorName.trim() ? { meta_student: draft.authorName.trim() } : {}),
                ...(draft.institution.trim() ? { meta_institution: draft.institution.trim() } : {}),
                ...(draft.city.trim() ? { meta_city: draft.city.trim() } : {}),
            };
        }

        const auth = AuthClient.getPortalAuthSummary();
        const isSubscriber = auth.loggedIn && auth.paid;
        if (isSubscriber) {
            app.enterSubscriberWorkspace(app.state?.sumario ? "step2" : "home");
            app.update?.();
        } else if (draft.workMode === "manual") {
            app.enterDemoExampleMode?.();
        } else if (auth.loggedIn) {
            app.portalTab = "painel";
            app.renderDashboard?.();
        } else {
            app.openLoginModal?.("register");
        }
    },

    bindEvents(app: any, root: HTMLElement, rerender: () => void) {
        this.ensureSync(app, rerender);
        const draft = CommercialClient.loadDraft();
        const cfg = CommercialClient.getConfig();
        const profile = getActivePricingProfile(cfg);

        root.querySelectorAll<HTMLElement>(".guide-step-jump").forEach((el) => {
            el.onclick = () => {
                const s = Number(el.getAttribute("data-step")) as 1 | 2 | 3 | 4 | 5;
                if ([1, 2, 3, 4, 5].includes(s)) {
                    CommercialClient.saveDraft({ step: s });
                    rerender();
                }
            };
        });

        const btnNext = document.getElementById("guide-next-step");
        if (btnNext) {
            btnNext.onclick = () => {
                const next = Math.min(5, draft.step + 1) as 1 | 2 | 3 | 4 | 5;
                CommercialClient.saveDraft({ step: next });
                rerender();
                window.scrollTo?.({ top: 0, behavior: "smooth" });
            };
        }
        const btnPrev = document.getElementById("guide-prev-step");
        if (btnPrev) {
            btnPrev.onclick = () => {
                const prev = Math.max(1, draft.step - 1) as 1 | 2 | 3 | 4 | 5;
                CommercialClient.saveDraft({ step: prev });
                rerender();
                window.scrollTo?.({ top: 0, behavior: "smooth" });
            };
        }

        // Step 1 events
        root.querySelectorAll<HTMLElement>(".guide-mode-card").forEach((el) => {
            el.onclick = () => {
                const mode = el.getAttribute("data-mode") as WorkExecutionMode;
                if (mode) {
                    CommercialClient.saveDraft({ workMode: mode });
                    rerender();
                }
            };
        });
        const inpWorkSearch = document.getElementById("guide-work-search") as HTMLInputElement | null;
        if (inpWorkSearch) {
            inpWorkSearch.oninput = () => {
                this.workSearchQuery = inpWorkSearch.value;
                rerender();
                const elAfter = document.getElementById("guide-work-search") as HTMLInputElement | null;
                if (elAfter) {
                    elAfter.focus();
                    const len = elAfter.value.length;
                    elAfter.setSelectionRange?.(len, len);
                }
            };
        }
        root.querySelectorAll<HTMLElement>(".guide-work-card").forEach((el) => {
            el.onclick = () => {
                const wid = el.getAttribute("data-work-id") || "";
                const found = profile.workTypes.find((w) => w.id === wid);
                if (found) {
                    CommercialClient.saveDraft({
                        workTypeId: found.id,
                        norma: found.defaultNorma,
                        pages: found.includedPages,
                    });
                    rerender();
                }
            };
        });
        const selNorma = document.getElementById("guide-norma-select") as HTMLSelectElement | null;
        if (selNorma) {
            selNorma.onchange = () => {
                CommercialClient.saveDraft({ norma: selNorma.value as TechnicalStandardId });
            };
        }
        const btnClear1 = document.getElementById("guide-clear-step1");
        if (btnClear1) {
            btnClear1.onclick = () => {
                this.workSearchQuery = "";
                CommercialClient.resetDraft();
                rerender();
            };
        }

        // Step 2 events
        const bindField = (id: string, key: keyof StudentProjectGuideDraft) => {
            const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
            if (!el) return;
            el.oninput = () => {
                CommercialClient.saveDraft({ [key]: el.value } as Partial<StudentProjectGuideDraft>);
            };
        };
        bindField("guide-author-name", "authorName");
        bindField("guide-author-email", "authorEmail");
        bindField("guide-author-wa", "authorWhatsapp");
        bindField("guide-title", "title");
        bindField("guide-subtitle", "subtitle");
        bindField("guide-institution", "institution");
        bindField("guide-city", "city");
        bindField("guide-course", "course");
        bindField("guide-theme", "theme");

        const btnToggleQ = document.getElementById("guide-toggle-questionnaire");
        if (btnToggleQ) {
            btnToggleQ.onclick = () => {
                this.questionnaireOpen = !this.questionnaireOpen;
                this.questionnaireMsg = null;
                rerender();
            };
        }
        root.querySelectorAll<HTMLInputElement>(".guide-q-radio").forEach((el) => {
            el.onchange = () => {
                const qid = el.getAttribute("data-qid") || "";
                if (!qid) return;
                const current = CommercialClient.loadDraft();
                CommercialClient.saveDraft({
                    questionnaireAnswers: { ...current.questionnaireAnswers, [qid]: el.value },
                });
                rerender();
            };
        });
        const btnSubmitQ = document.getElementById("guide-submit-questionnaire");
        if (btnSubmitQ) {
            btnSubmitQ.onclick = async () => {
                const current = CommercialClient.loadDraft();
                const missing = cfg.discountRules.questionnaireQuestions.find(
                    (q) => q.required && !String(current.questionnaireAnswers[q.id] || "").trim()
                );
                if (missing) {
                    this.questionnaireMsg = {
                        kind: "err",
                        text: `Selecione uma opção na pergunta: "${missing.label}".`,
                    };
                    rerender();
                    return;
                }
                if (AuthClient.isLoggedIn()) {
                    try {
                        await CommercialClient.submitQuestionnaire(current.questionnaireAnswers);
                        this.questionnaireMsg = {
                            kind: "ok",
                            text: `Questionário salvo na sua conta! Desconto de -${cfg.discountRules.questionnaireDiscountPercent}% aplicado no orçamento.`,
                        };
                        this.questionnaireOpen = false;
                    } catch (err: any) {
                        this.questionnaireMsg = {
                            kind: "err",
                            text: String(err?.message || "Erro ao salvar questionário."),
                        };
                    }
                } else {
                    CommercialClient.saveDraft({ applyQuestionnaireDiscount: true });
                    this.questionnaireMsg = {
                        kind: "ok",
                        text: `Respostas registradas! Desconto de -${cfg.discountRules.questionnaireDiscountPercent}% já simulado no seu orçamento.`,
                    };
                    this.questionnaireOpen = false;
                }
                rerender();
            };
        }

        // Step 3 events
        const selEdu = document.getElementById("guide-edu-level") as HTMLSelectElement | null;
        if (selEdu) {
            selEdu.onchange = () => {
                CommercialClient.saveDraft({ educationLevel: selEdu.value as EducationLevelId });
            };
        }
        const selDepth = document.getElementById("guide-depth") as HTMLSelectElement | null;
        if (selDepth) {
            selDepth.onchange = () => {
                CommercialClient.saveDraft({ depth: selDepth.value as ComplexityDepthId });
            };
        }
        const pagesRange = document.getElementById("guide-pages-range") as HTMLInputElement | null;
        const pagesNum = document.getElementById("guide-pages-num") as HTMLInputElement | null;
        if (pagesRange && pagesNum) {
            pagesRange.oninput = () => {
                const v = Math.max(5, Number(pagesRange.value) || 20);
                pagesNum.value = String(v);
                CommercialClient.saveDraft({ pages: v });
            };
            pagesNum.oninput = () => {
                const v = Math.max(5, Math.min(300, Number(pagesNum.value) || 20));
                pagesRange.value = String(Math.min(150, v));
                CommercialClient.saveDraft({ pages: v });
            };
        }
        root.querySelectorAll<HTMLElement>(".guide-combo-pick").forEach((el) => {
            el.onclick = () => {
                const cid = el.getAttribute("data-combo-id") || null;
                CommercialClient.saveDraft({
                    selectedComboId: cid,
                    paymentMethod: cid ? "combo" : "normal",
                });
                rerender();
            };
        });

        // Step 4 & Budget events
        root.querySelectorAll<HTMLInputElement>(".guide-struct-chk").forEach((el) => {
            el.onchange = () => {
                const item = el.getAttribute("data-item") || "";
                if (!item) return;
                const current = CommercialClient.loadDraft();
                const list = el.checked
                    ? Array.from(new Set([...current.selectedStructureItems, item]))
                    : current.selectedStructureItems.filter((x) => x !== item);
                CommercialClient.saveDraft({ selectedStructureItems: list });
                rerender();
            };
        });
        root.querySelectorAll<HTMLInputElement>(".guide-content-qty").forEach((el) => {
            el.onchange = () => {
                const cid = el.getAttribute("data-cid") || "";
                if (!cid) return;
                const current = CommercialClient.loadDraft();
                CommercialClient.saveDraft({
                    contentQuantities: {
                        ...current.contentQuantities,
                        [cid]: Math.max(0, Number(el.value) || 0),
                    },
                });
                rerender();
            };
        });
        const chkUrg = document.getElementById("guide-urgent-chk") as HTMLInputElement | null;
        if (chkUrg) {
            chkUrg.onchange = () => {
                CommercialClient.saveDraft({ urgentDelivery: chkUrg.checked });
                rerender();
            };
        }
        const chkPlag = document.getElementById("guide-plag-chk") as HTMLInputElement | null;
        if (chkPlag) {
            chkPlag.onchange = () => {
                CommercialClient.saveDraft({ includePlagiarismCheck: chkPlag.checked });
                rerender();
            };
        }
        root.querySelectorAll<HTMLInputElement>(".guide-tool-extra-chk").forEach((el) => {
            el.onchange = () => {
                const tid = el.getAttribute("data-tid") || "";
                if (!tid) return;
                const current = CommercialClient.loadDraft();
                const list = el.checked
                    ? Array.from(new Set([...current.selectedExtraToolIds, tid]))
                    : current.selectedExtraToolIds.filter((x) => x !== tid);
                CommercialClient.saveDraft({ selectedExtraToolIds: list });
                rerender();
            };
        });
        const chkSoc = document.getElementById("guide-social-chk") as HTMLInputElement | null;
        if (chkSoc) {
            chkSoc.onchange = () => {
                CommercialClient.saveDraft({ applySocialDiscount: chkSoc.checked });
                rerender();
            };
        }
        const chkQDisc = document.getElementById("guide-quest-disc-chk") as HTMLInputElement | null;
        if (chkQDisc) {
            chkQDisc.onchange = () => {
                CommercialClient.saveDraft({ applyQuestionnaireDiscount: chkQDisc.checked });
                rerender();
            };
        }
        const btnOpenQStep4 = document.getElementById("guide-open-quest-from-step4");
        if (btnOpenQStep4) {
            btnOpenQStep4.onclick = () => {
                this.questionnaireOpen = true;
                CommercialClient.saveDraft({ step: 2 });
                app.portalTab = "meu_projeto";
                rerender();
            };
        }

        const bindCodeInput = (id: string, key: "voucherCode" | "referralCode" | "affiliateCode") => {
            const el = document.getElementById(id) as HTMLInputElement | null;
            if (el) {
                el.onchange = () => {
                    CommercialClient.saveDraft({ [key]: el.value.trim().toUpperCase() });
                    rerender();
                };
            }
        };
        bindCodeInput("guide-voucher-code", "voucherCode");
        bindCodeInput("guide-referral-code", "referralCode");
        bindCodeInput("guide-affiliate-code", "affiliateCode");

        root.querySelectorAll<HTMLInputElement>(".guide-pay-radio").forEach((el) => {
            el.onchange = () => {
                CommercialClient.saveDraft({ paymentMethod: el.value as PaymentMethodSelection });
                rerender();
            };
        });

        // Contract events
        const btnToggleContract = document.getElementById("guide-toggle-contract-text");
        if (btnToggleContract) {
            btnToggleContract.onclick = () => {
                this.contractExpanded = !this.contractExpanded;
                rerender();
            };
        }
        const chkContract = document.getElementById("guide-contract-chk") as HTMLInputElement | null;
        if (chkContract) {
            chkContract.onchange = () => {
                this.contractChecked = chkContract.checked;
            };
        }
        const inpContractName = document.getElementById("guide-contract-fullname") as HTMLInputElement | null;
        if (inpContractName) {
            inpContractName.oninput = () => {
                this.contractSignedName = inpContractName.value;
            };
        }
        const btnSignContract = document.getElementById("guide-sign-contract-btn");
        if (btnSignContract) {
            btnSignContract.onclick = async () => {
                if (!AuthClient.isLoggedIn()) {
                    app.openLoginModal?.("register");
                    return;
                }
                const fullName = this.contractSignedName.trim();
                if (!this.contractChecked) {
                    this.contractMsg = { kind: "err", text: "Marque a caixa de concordância antes de assinar o contrato." };
                    rerender();
                    return;
                }
                if (fullName.length < 3) {
                    this.contractMsg = { kind: "err", text: "Digite seu nome completo para registrar a assinatura digital." };
                    rerender();
                    return;
                }
                try {
                    const grantedVia = draft.selectedComboId
                        ? "combo"
                        : draft.applySocialDiscount
                        ? "social_media"
                        : "launch_30d";
                    await CommercialClient.acceptToolContract({
                        signedFullName: fullName,
                        grantedVia,
                        toolIds: cfg.tools.filter((t) => t.active).map((t) => t.id),
                    });
                    this.contractMsg = {
                        kind: "ok",
                        text: `Contrato ${cfg.contract.version} assinado com sucesso e registrado no servidor!`,
                    };
                } catch (err: any) {
                    this.contractMsg = {
                        kind: "err",
                        text: String(err?.message || "Erro ao registrar assinatura do contrato."),
                    };
                }
                rerender();
            };
        }

        // Step 5 / Confirm to Editor
        const btnConfirmEditor = document.getElementById("guide-confirm-editor-now");
        if (btnConfirmEditor) {
            btnConfirmEditor.onclick = () => this.applyProjectToEditorAndOpen(app);
        }
    },
};
