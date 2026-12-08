import {
    COMMERCIAL_CONFIG,
    type OfferCountdownState,
} from "./CommercialConfig.ts";
import type { AbntCitationStyle, AbntDocumentProfile } from "../logic/AbntStructureCatalog.ts";

export type WorkExecutionMode = "manual" | "ai" | "consultoria" | "hibrido";
export type TechnicalStandardId = "abnt" | "apa" | "vancouver" | "institucional";
export type ComplexityDepthId = "superficial" | "raso" | "profundo";
export type EducationLevelId =
    | "cursos_livres"
    | "ensino_fundamental"
    | "ensino_medio"
    | "graduacao"
    | "pos_graduacao"
    | "mestrado"
    | "doutorado";
export type PaymentMethodSelection = "normal" | "combo" | "cash_24h" | "installments";
export type LaunchFreeMode = "days_after_signup" | "until_date" | "always" | "disabled";

export interface WorkTypeConfig {
    id: string;
    name: string;
    description: string;
    basePriceBrl: number;
    includedPages: number;
    pricePerExtraPageBrl: number;
    defaultNorma: TechnicalStandardId;
    abntProfile: AbntDocumentProfile;
    active: boolean;
}

export interface ToolCatalogItem {
    id: string;
    name: string;
    category: "editor" | "qualidade" | "ia" | "suplementar";
    description: string;
    active: boolean;
    usesAiTokens: boolean;
    launchFreeMode: LaunchFreeMode;
    launchFreeDays: number;
    launchFreeUntilIso: string;
    monthlyPriceBrl: number;
    unlockBySocialMedia: boolean;
    socialUnlockDays: number;
    requireContract: boolean;
}

export interface ComboPackageConfig {
    id: string;
    name: string;
    badge: string;
    description: string;
    active: boolean;
    workTypeIds: string[];
    allowedModes: WorkExecutionMode[];
    includedStructureItems: string[];
    includedToolIds: string[];
    includedAiQuota: number;
    normalPriceBrl: number;
    comboPriceBrl: number;
    cash24hPriceBrl: number;
    installmentsEnabled: boolean;
    maxInstallments: number;
    installmentTotalBrl: number;
    externalPaymentLink: string;
}

export interface QuestionnaireQuestionSpec {
    id: string;
    label: string;
    options: string[];
    required: boolean;
}

export interface DiscountRulesConfig {
    promo24hEnabled: boolean;
    promo24hDiscountPercent: number;
    installmentsEnabled: boolean;
    defaultMaxInstallments: number;
    installmentInterestPercent: number;
    defaultExternalPaymentLink: string;

    socialDiscountEnabled: boolean;
    socialDiscountBrl: number;
    socialAppliesOnCash24h: boolean;
    socialAppliesOnCombo: boolean;
    socialAppliesOnNormal: boolean;

    voucherEnabled: boolean;
    referralEnabled: boolean;
    referralDiscountPercent: number;
    affiliateEnabled: boolean;
    affiliateDiscountPercent: number;

    questionnaireEnabled: boolean;
    questionnaireDiscountPercent: number;
    questionnaireTitle: string;
    questionnaireQuestions: QuestionnaireQuestionSpec[];

    allowStackSocialWithVoucher: boolean;
    allowStackQuestionnaireWithPromo: boolean;
    allowStackReferralOrAffiliate: boolean;
    maxTotalDiscountPercent: number;
}

export interface ToolUsageContractConfig {
    version: string;
    title: string;
    requireSignatureForFreeLaunch: boolean;
    requireSignatureForComboTools: boolean;
    requireSignatureForMonthlyTools: boolean;
    bodyText: string;
}

export interface PricingProfileConfig {
    id: string;
    name: string;
    workTypes: WorkTypeConfig[];
    structureCostsBrl: Record<string, number>;
    mandatoryStructureItems: string[];
    contentUnitCostsBrl: Record<string, number>;
    complexityMultipliers: Record<ComplexityDepthId, number>;
    educationMultipliers: Record<EducationLevelId, number>;
    urgencyFeePercent: number;
    plagiarismCheckFeeBrl: number;
    tokenCostTable: {
        generationSuperficialPerPage: number;
        generationRasoPerPage: number;
        generationProfundoPerPage: number;
        summaryFixed: number;
        keywordsFixed: number;
        tocFixed: number;
        textReviewPer100Words: number;
    };
}

export interface CommercialSystemConfig {
    schemaVersion: number;
    updatedAt: string;
    activeProfileId: string;
    profiles: PricingProfileConfig[];
    tools: ToolCatalogItem[];
    combos: ComboPackageConfig[];
    discountRules: DiscountRulesConfig;
    contract: ToolUsageContractConfig;
}

export interface ContractAcceptanceRecord {
    id: string;
    userId: string;
    userEmail: string;
    signedFullName: string;
    contractVersion: string;
    grantedVia: "launch_30d" | "combo" | "social_media" | "monthly" | "admin";
    toolIds: string[];
    acceptedAt: string;
}

export interface StudentQuestionnaireResponse {
    answers: Record<string, string>;
    completedAt: string;
    unlockedPercent: number;
}

export interface ToolEffectiveAccessStatus {
    tool: ToolCatalogItem;
    isFreeNow: boolean;
    reasonLabel: string;
    grantSource: "launch_30d" | "combo" | "social_media" | "admin_paid" | "paid_monthly" | "locked";
    daysRemaining: number | null;
    monthlyPriceBrl: number;
    contractSigned: boolean;
}

export interface CommercialQuoteInput {
    profileId?: string;
    workTypeId: string;
    workMode: WorkExecutionMode;
    norma: TechnicalStandardId;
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
    voucherCode?: string;
    referralCode?: string;
    affiliateCode?: string;
    isWithin24h: boolean;
}

export interface CommercialQuoteBreakdown {
    workType: WorkTypeConfig;
    combo: ComboPackageConfig | null;
    workMode: WorkExecutionMode;
    baseWorkPriceBrl: number;
    extraPagesCount: number;
    extraPagesPriceBrl: number;
    structureItemsBreakdown: Array<{ item: string; priceBrl: number; includedLabel?: string }>;
    structureSubtotalBrl: number;
    contentSubtotalBrl: number;
    complexityAdjustmentBrl: number;
    educationAdjustmentBrl: number;
    urgencyAdjustmentBrl: number;
    plagiarismFeeBrl: number;
    normalSubtotalBrl: number;
    toolsMonthlyTotalBrl: number;
    selectedModePriceBeforeDiscountsBrl: number;
    cash24hPriceAvailableBrl: number | null;
    comboPriceAvailableBrl: number | null;
    installmentsSummary: {
        available: boolean;
        count: number;
        totalBrl: number;
        installmentValueBrl: number;
    };
    discountsApplied: Array<{ channel: string; label: string; amountBrl: number }>;
    totalDiscountBrl: number;
    finalPriceBrl: number;
    estimatedAiTokens: number;
    isZeroApiMode: boolean;
    warnings: string[];
}

export const DEFAULT_STRUCTURE_ITEMS_META: Array<{ name: string; group: "pre" | "text" | "post"; defaultCost: number; defaultMandatory?: boolean }> = [
    { name: "Modelo do Trabalho", group: "pre", defaultCost: 10 },
    { name: "Capa", group: "pre", defaultCost: 15, defaultMandatory: true },
    { name: "Folha de Rosto", group: "pre", defaultCost: 15, defaultMandatory: true },
    { name: "Ficha Catalográfica", group: "pre", defaultCost: 10, defaultMandatory: true },
    { name: "Errata", group: "pre", defaultCost: 10 },
    { name: "Folha de Aprovação", group: "pre", defaultCost: 10, defaultMandatory: true },
    { name: "Dedicatória", group: "pre", defaultCost: 10 },
    { name: "Agradecimentos", group: "pre", defaultCost: 10 },
    { name: "Epígrafe", group: "pre", defaultCost: 10 },
    { name: "Resumo (Vernáculo)", group: "pre", defaultCost: 25, defaultMandatory: true },
    { name: "Abstract (Inglês)", group: "pre", defaultCost: 25, defaultMandatory: true },
    { name: "Lista de Ilustrações", group: "pre", defaultCost: 10 },
    { name: "Lista de Tabelas", group: "pre", defaultCost: 10 },
    { name: "Lista de Abreviaturas e Siglas", group: "pre", defaultCost: 10 },
    { name: "Lista de Símbolos", group: "pre", defaultCost: 10 },
    { name: "Sumário", group: "pre", defaultCost: 30, defaultMandatory: true },
    { name: "Introdução", group: "text", defaultCost: 10, defaultMandatory: true },
    { name: "Desenvolvimento", group: "text", defaultCost: 10, defaultMandatory: true },
    { name: "Metodologia", group: "text", defaultCost: 10 },
    { name: "Resultados", group: "text", defaultCost: 10 },
    { name: "Discussão", group: "text", defaultCost: 10 },
    { name: "Conclusão", group: "text", defaultCost: 10, defaultMandatory: true },
    { name: "Referências", group: "post", defaultCost: 30, defaultMandatory: true },
    { name: "Glossário", group: "post", defaultCost: 10 },
    { name: "Apêndice", group: "post", defaultCost: 10 },
    { name: "Anexo", group: "post", defaultCost: 10 },
    { name: "Índice", group: "post", defaultCost: 10 },
];

export const DEFAULT_CONTENT_ITEMS_META: Array<{ id: string; label: string; group: string; defaultCost: number }> = [
    { id: "imagens_simples", label: "Imagens Simples (unid.)", group: "Ilustrações", defaultCost: 5 },
    { id: "imagens_elaboradas", label: "Imagens Elaboradas (unid.)", group: "Ilustrações", defaultCost: 12 },
    { id: "graficos_basicos", label: "Gráficos Básicos (unid.)", group: "Ilustrações", defaultCost: 8 },
    { id: "graficos_avancados", label: "Gráficos Avançados / Infográficos (unid.)", group: "Ilustrações", defaultCost: 15 },
    { id: "tabelas_simples", label: "Tabelas Simples (unid.)", group: "Tabelas", defaultCost: 5 },
    { id: "tabelas_complexas", label: "Tabelas Complexas (unid.)", group: "Tabelas", defaultCost: 10 },
    { id: "citacoes_longas", label: "Citações Longas > 3 linhas (unid.)", group: "Conteúdo Textual", defaultCost: 2 },
    { id: "nota_rodape", label: "Notas de Rodapé (unid.)", group: "Conteúdo Textual", defaultCost: 2 },
    { id: "formulas_simples", label: "Fórmulas Matemáticas Simples (unid.)", group: "Elementos Matemáticos", defaultCost: 3 },
    { id: "formulas_complexas", label: "Fórmulas Complexas (unid.)", group: "Elementos Matemáticos", defaultCost: 7 },
    { id: "traducao_resumo", label: "Tradução Resumo / Abstract (unid.)", group: "Tradução e Revisão", defaultCost: 25 },
    { id: "revisao_abnt", label: "Revisão ABNT Avulsa (pág.)", group: "Tradução e Revisão", defaultCost: 4 },
    { id: "consultoria_hora", label: "Consultoria Especializada (hora)", group: "Serviços Humanos", defaultCost: 120 },
    { id: "mentoria_hora", label: "Mentoria Acadêmica (hora)", group: "Serviços Humanos", defaultCost: 95 },
    { id: "analise_estatistica", label: "Análise Estatística (hora)", group: "Serviços Humanos", defaultCost: 150 },
    { id: "slides_defesa", label: "Apresentação de Slides para Banca (slide)", group: "Defesa e Extras", defaultCost: 5 },
];

export function createDefaultPricingProfile(): PricingProfileConfig {
    const structureCostsBrl: Record<string, number> = {};
    const mandatoryStructureItems: string[] = [];
    for (const item of DEFAULT_STRUCTURE_ITEMS_META) {
        structureCostsBrl[item.name] = item.defaultCost;
        if (item.defaultMandatory) {
            mandatoryStructureItems.push(item.name);
        }
    }
    const contentUnitCostsBrl: Record<string, number> = {};
    for (const c of DEFAULT_CONTENT_ITEMS_META) {
        contentUnitCostsBrl[c.id] = c.defaultCost;
    }

    return {
        id: "perfil_padrao",
        name: "Padrão (Lançamento Letra Alfa)",
        workTypes: [
            {
                id: "tcc_monografia",
                name: "TCC / Monografia",
                description: "Trabalho de Conclusão de Curso completo conforme ABNT NBR 14724.",
                basePriceBrl: 180,
                includedPages: 25,
                pricePerExtraPageBrl: 5,
                defaultNorma: "abnt",
                abntProfile: "academico_nbr14724",
                active: true,
            },
            {
                id: "tcc_dois_modulos",
                name: "TCC / Monografia em Dois Módulos",
                description: "Estrutura dividida em Projeto/Parte 1 e Monografia Final/Parte 2.",
                basePriceBrl: 240,
                includedPages: 35,
                pricePerExtraPageBrl: 5,
                defaultNorma: "abnt",
                abntProfile: "academico_nbr14724",
                active: true,
            },
            {
                id: "artigo_cientifico",
                name: "Artigo Científico (NBR 6022)",
                description: "Artigo para revista, congresso ou TCC em formato de artigo.",
                basePriceBrl: 120,
                includedPages: 18,
                pricePerExtraPageBrl: 4,
                defaultNorma: "abnt",
                abntProfile: "artigo_nbr6022",
                active: true,
            },
            {
                id: "projeto_pesquisa",
                name: "Projeto de Pesquisa (NBR 15287)",
                description: "Pré-projeto ou projeto de qualificação com problema, objetivos e cronograma.",
                basePriceBrl: 110,
                includedPages: 15,
                pricePerExtraPageBrl: 4,
                defaultNorma: "abnt",
                abntProfile: "projeto_nbr15287",
                active: true,
            },
            {
                id: "dissertacao_mestrado",
                name: "Dissertação de Mestrado",
                description: "Estrutura acadêmica aprofundada para pós-graduação stricto sensu.",
                basePriceBrl: 320,
                includedPages: 60,
                pricePerExtraPageBrl: 6,
                defaultNorma: "abnt",
                abntProfile: "academico_nbr14724",
                active: true,
            },
            {
                id: "tese_doutorado",
                name: "Tese de Doutorado",
                description: "Estrutura científica extensa com rigor metodológico e revisão avançada.",
                basePriceBrl: 480,
                includedPages: 100,
                pricePerExtraPageBrl: 7,
                defaultNorma: "abnt",
                abntProfile: "academico_nbr14724",
                active: true,
            },
            {
                id: "relatorio_tecnico",
                name: "Relatório Técnico / Estágio (NBR 10719)",
                description: "Relatório institucional ou de estágio supervisionado.",
                basePriceBrl: 95,
                includedPages: 15,
                pricePerExtraPageBrl: 4,
                defaultNorma: "abnt",
                abntProfile: "academico_nbr14724",
                active: true,
            },
            {
                id: "estudo_caso",
                name: "Estudo de Caso / Resenha Acadêmica",
                description: "Análise aplicada de caso, fichamento ou resenha crítica normatizada.",
                basePriceBrl: 79,
                includedPages: 10,
                pricePerExtraPageBrl: 3,
                defaultNorma: "abnt",
                abntProfile: "artigo_nbr6022",
                active: true,
            },
        ],
        structureCostsBrl,
        mandatoryStructureItems,
        contentUnitCostsBrl,
        complexityMultipliers: {
            superficial: 1,
            raso: 1.15,
            profundo: 1.35,
        },
        educationMultipliers: {
            cursos_livres: 1,
            ensino_fundamental: 1,
            ensino_medio: 1,
            graduacao: 1,
            pos_graduacao: 1.1,
            mestrado: 1.25,
            doutorado: 1.4,
        },
        urgencyFeePercent: 35,
        plagiarismCheckFeeBrl: 29,
        tokenCostTable: {
            generationSuperficialPerPage: 150,
            generationRasoPerPage: 300,
            generationProfundoPerPage: 500,
            summaryFixed: 350,
            keywordsFixed: 80,
            tocFixed: 400,
            textReviewPer100Words: 50,
        },
    };
}

export function createDefaultToolsCatalog(): ToolCatalogItem[] {
    return [
        {
            id: "tool_editor_abnt",
            name: "Editor Alfa ABNT (Estrutura + PDF/DOCX)",
            category: "editor",
            description: "Estrutura obrigatória e opcional ABNT, pré-visualização A4 ao vivo e exportação PDF/Word (0 tokens).",
            active: true,
            usesAiTokens: false,
            launchFreeMode: "days_after_signup",
            launchFreeDays: 30,
            launchFreeUntilIso: "",
            monthlyPriceBrl: 9.99,
            unlockBySocialMedia: true,
            socialUnlockDays: 30,
            requireContract: true,
        },
        {
            id: "tool_audit_abnt",
            name: "Auditor Normativo & Qualidade ABNT",
            category: "qualidade",
            description: "Verificação determinística das normas NBR 14724, NBR 6022, NBR 10520:2023, NBR 6023 e NBR 6024.",
            active: true,
            usesAiTokens: false,
            launchFreeMode: "days_after_signup",
            launchFreeDays: 30,
            launchFreeUntilIso: "",
            monthlyPriceBrl: 9.99,
            unlockBySocialMedia: true,
            socialUnlockDays: 30,
            requireContract: true,
        },
        {
            id: "tool_references_rag",
            name: "Pesquisa Real & Gerenciador de Referências",
            category: "qualidade",
            description: "Busca de artigos reais (OpenAlex/SciELO) e formatação automática de citações e referências (0 tokens).",
            active: true,
            usesAiTokens: false,
            launchFreeMode: "days_after_signup",
            launchFreeDays: 30,
            launchFreeUntilIso: "",
            monthlyPriceBrl: 9.99,
            unlockBySocialMedia: true,
            socialUnlockDays: 30,
            requireContract: true,
        },
        {
            id: "tool_originality",
            name: "Verificador de Originalidade & Similaridade",
            category: "qualidade",
            description: "Análise local de densidade, repetições e integridade de citações antes da entrega.",
            active: true,
            usesAiTokens: false,
            launchFreeMode: "days_after_signup",
            launchFreeDays: 30,
            launchFreeUntilIso: "",
            monthlyPriceBrl: 9.99,
            unlockBySocialMedia: true,
            socialUnlockDays: 30,
            requireContract: true,
        },
        {
            id: "tool_edithe_ia",
            name: "Assistente Edithe & Redação Guiada IA",
            category: "ia",
            description: "Orientação passo a passo, geração de sumário auditado e apoio à redação com IA (consome cota de tokens).",
            active: true,
            usesAiTokens: true,
            launchFreeMode: "days_after_signup",
            launchFreeDays: 30,
            launchFreeUntilIso: "",
            monthlyPriceBrl: 9.99,
            unlockBySocialMedia: true,
            socialUnlockDays: 30,
            requireContract: true,
        },
        {
            id: "tool_inst_reader",
            name: "Leitor de Modelo Institucional (.docx/.pdf)",
            category: "editor",
            description: "Extrai a estrutura de páginas exigida pelo manual da sua faculdade automaticamente.",
            active: true,
            usesAiTokens: true,
            launchFreeMode: "days_after_signup",
            launchFreeDays: 30,
            launchFreeUntilIso: "",
            monthlyPriceBrl: 9.99,
            unlockBySocialMedia: true,
            socialUnlockDays: 30,
            requireContract: true,
        },
        {
            id: "tool_slides_latex_word",
            name: "Suíte Word ABNT, Planilha, Slides & LaTeX",
            category: "suplementar",
            description: "Ferramentas integradas no SILA para defesa em slides, equações LaTeX e planilhas acadêmicas.",
            active: true,
            usesAiTokens: false,
            launchFreeMode: "days_after_signup",
            launchFreeDays: 30,
            launchFreeUntilIso: "",
            monthlyPriceBrl: 9.99,
            unlockBySocialMedia: true,
            socialUnlockDays: 30,
            requireContract: true,
        },
    ];
}

export function createDefaultCombosCatalog(): ComboPackageConfig[] {
    return [
        {
            id: "combo_tcc_manual_abnt",
            name: "Combo TCC ABNT Completo (Manual · 0 Tokens)",
            badge: "Lançamento · Sem Custo IA",
            description: "Estrutura obrigatória prevista na norma ABNT + todas as ferramentas do Editor Alfa incluídas no combo (edição manual sem gastar API; páginas opcionais inseríveis à parte).",
            active: true,
            workTypeIds: ["tcc_monografia", "artigo_cientifico", "projeto_pesquisa", "relatorio_tecnico", "estudo_caso"],
            allowedModes: ["manual"],
            includedStructureItems: [],
            includedToolIds: ["tool_editor_abnt", "tool_audit_abnt", "tool_references_rag", "tool_originality", "tool_slides_latex_word"],
            includedAiQuota: 0,
            normalPriceBrl: 180,
            comboPriceBrl: 120,
            cash24hPriceBrl: 99,
            installmentsEnabled: true,
            maxInstallments: 6,
            installmentTotalBrl: 129,
            externalPaymentLink: "",
        },
        {
            id: "combo_tcc_edithe_ia",
            name: "Combo TCC + Edithe IA + Ferramentas Completas",
            badge: "Mais Vendido",
            description: "Inclui exclusivamente a estrutura obrigatória prevista na norma ABNT, auxílio completo da Edithe IA (300 gerações/mês) e todas as ferramentas liberadas no combo (páginas opcionais inseríveis à parte após a Fase 3).",
            active: true,
            workTypeIds: ["tcc_monografia", "tcc_dois_modulos", "artigo_cientifico", "projeto_pesquisa", "dissertacao_mestrado", "tese_doutorado"],
            allowedModes: ["ai", "manual", "hibrido"],
            includedStructureItems: [],
            includedToolIds: [
                "tool_editor_abnt",
                "tool_audit_abnt",
                "tool_references_rag",
                "tool_originality",
                "tool_edithe_ia",
                "tool_inst_reader",
                "tool_slides_latex_word",
            ],
            includedAiQuota: 300,
            normalPriceBrl: 240,
            comboPriceBrl: 149,
            cash24hPriceBrl: 119,
            installmentsEnabled: true,
            maxInstallments: 10,
            installmentTotalBrl: 159,
            externalPaymentLink: "",
        },
    ];
}

export function createDefaultDiscountRules(): DiscountRulesConfig {
    return {
        promo24hEnabled: true,
        promo24hDiscountPercent: 17.5,
        installmentsEnabled: true,
        defaultMaxInstallments: 6,
        installmentInterestPercent: 8,
        defaultExternalPaymentLink: "",

        socialDiscountEnabled: true,
        socialDiscountBrl: COMMERCIAL_CONFIG.socialBonusDiscountBrl,
        socialAppliesOnCash24h: true,
        socialAppliesOnCombo: true,
        socialAppliesOnNormal: true,

        voucherEnabled: true,
        referralEnabled: true,
        referralDiscountPercent: 10,
        affiliateEnabled: true,
        affiliateDiscountPercent: 10,

        questionnaireEnabled: true,
        questionnaireDiscountPercent: 15,
        questionnaireTitle: "Questionário de Perfil Acadêmico (Desconto Especial)",
        questionnaireQuestions: [
            {
                id: "q_nivel_atual",
                label: "Qual etapa acadêmica você está cursando agora?",
                options: ["Graduação / Tecnólogo", "Pós-Graduação / MBA", "Mestrado / Doutorado", "Ensino Técnico / Outro"],
                required: true,
            },
            {
                id: "q_maior_dificuldade",
                label: "Qual é a sua maior dificuldade hoje no trabalho?",
                options: ["Formatar nas normas ABNT", "Definir tema e sumário", "Encontrar referências científicas reais", "Escrever o desenvolvimento e conclusões"],
                required: true,
            },
            {
                id: "q_prazo_entrega",
                label: "Para quando você precisa entregar esse trabalho?",
                options: ["Nesta semana (urgente)", "Entre 15 e 30 dias", "Entre 1 e 3 meses", "Estou planejando com antecedência"],
                required: true,
            },
            {
                id: "q_como_conheceu",
                label: "Como conheceu o Grupo Letra Alfa / Editor Alfa?",
                options: ["Instagram / TikTok / YouTube", "Indicação de colega ou professor", "Pesquisa no Google", "Parceiro / Afiliado"],
                required: true,
            },
        ],

        allowStackSocialWithVoucher: false,
        allowStackQuestionnaireWithPromo: true,
        allowStackReferralOrAffiliate: false,
        maxTotalDiscountPercent: 35,
    };
}

export function createDefaultToolUsageContract(): ToolUsageContractConfig {
    return {
        version: "v1.0-2026",
        title: "Contrato Digital e Termos de Uso das Ferramentas Letra Alfa",
        requireSignatureForFreeLaunch: true,
        requireSignatureForComboTools: true,
        requireSignatureForMonthlyTools: true,
        bodyText: [
            "TERMOS DE LICENÇA DE USO DAS FERRAMENTAS DO ECOSISTEMA SILA / EDITOR ALFA",
            "",
            "1. OBJETO E MODALIDADES DE LIBERAÇÃO:",
            "O Grupo Letra Alfa concede ao usuário cadastrado licença pessoal, intransferível e não exclusiva de uso das ferramentas selecionadas do Editor Alfa conforme uma das modalidades vigentes configuradas na plataforma: (a) Gratuidade promocional de lançamento pelo prazo definido (padrão 30 dias); (b) Inclusão gratuita vinculada à contratação de um Combo Promocional; (c) Liberação temporária mediante divulgação comprovada nas redes sociais; ou (d) Assinatura mensal avulsa por ferramenta.",
            "",
            "2. RESPONSABILIDADE ACADÊMICA E AUTORAL:",
            "As ferramentas de estruturação ABNT, busca bibliográfica, auditoria normativa e assistência com IA constituem apoio técnico à produção acadêmica. O usuário compromete-se a revisar integralmente o conteúdo final, conferir as referências citadas junto às normas da sua instituição de ensino e responder integralmente pela autoria ética do documento entregue.",
            "",
            "3. PROIBIÇÕES:",
            "É vedada a revenda, compartilhamento de acesso com terceiros, uso automatizado abusivo fora da cota contratada ou tentativa de engenharia reversa da plataforma.",
            "",
            "4. VIGÊNCIA E REVOGAÇÃO:",
            "Encerrado o prazo de gratuidade de lançamento ou da campanha promocional, o acesso às ferramentas pagas dependerá da contratação de Combo, assinatura mensal vigente ou nova liberação autorizada pela Administração.",
        ].join("\n"),
    };
}

export function createDefaultCommercialSystemConfig(): CommercialSystemConfig {
    const defaultProfile = createDefaultPricingProfile();
    return {
        schemaVersion: 2,
        updatedAt: new Date().toISOString(),
        activeProfileId: defaultProfile.id,
        profiles: [defaultProfile],
        tools: createDefaultToolsCatalog(),
        combos: createDefaultCombosCatalog(),
        discountRules: createDefaultDiscountRules(),
        contract: createDefaultToolUsageContract(),
    };
}

export function normalizeCommercialSystemConfig(raw: any): CommercialSystemConfig {
    const fallback = createDefaultCommercialSystemConfig();
    if (!raw || typeof raw !== "object") return fallback;

    const profiles: PricingProfileConfig[] = Array.isArray(raw.profiles) && raw.profiles.length > 0
        ? raw.profiles.map((p: any, idx: number) => {
              const baseProf = fallback.profiles[0];
              return {
                  id: String(p?.id || `perfil_${idx + 1}`).trim() || `perfil_${idx + 1}`,
                  name: String(p?.name || `Perfil ${idx + 1}`).trim(),
                  workTypes: Array.isArray(p?.workTypes) && p.workTypes.length > 0
                      ? p.workTypes.map((w: any, wIdx: number) => ({
                            id: String(w?.id || `work_${wIdx + 1}`).trim(),
                            name: String(w?.name || "Trabalho Acadêmico").trim(),
                            description: String(w?.description || "").trim(),
                            basePriceBrl: Math.max(0, Number(w?.basePriceBrl ?? 120) || 0),
                            includedPages: Math.max(1, Number(w?.includedPages ?? 20) || 20),
                            pricePerExtraPageBrl: Math.max(0, Number(w?.pricePerExtraPageBrl ?? 4) || 0),
                            defaultNorma: (["abnt", "apa", "vancouver", "institucional"].includes(w?.defaultNorma) ? w.defaultNorma : "abnt") as TechnicalStandardId,
                            abntProfile: (["academico_nbr14724", "artigo_nbr6022", "projeto_nbr15287"].includes(w?.abntProfile) ? w.abntProfile : "academico_nbr14724") as AbntDocumentProfile,
                            active: w?.active !== false,
                        }))
                      : baseProf.workTypes,
                  structureCostsBrl: { ...baseProf.structureCostsBrl, ...(p?.structureCostsBrl && typeof p.structureCostsBrl === "object" ? p.structureCostsBrl : {}) },
                  mandatoryStructureItems: Array.isArray(p?.mandatoryStructureItems) ? p.mandatoryStructureItems.map(String) : baseProf.mandatoryStructureItems,
                  contentUnitCostsBrl: { ...baseProf.contentUnitCostsBrl, ...(p?.contentUnitCostsBrl && typeof p.contentUnitCostsBrl === "object" ? p.contentUnitCostsBrl : {}) },
                  complexityMultipliers: { ...baseProf.complexityMultipliers, ...(p?.complexityMultipliers || {}) },
                  educationMultipliers: { ...baseProf.educationMultipliers, ...(p?.educationMultipliers || {}) },
                  urgencyFeePercent: Math.max(0, Number(p?.urgencyFeePercent ?? baseProf.urgencyFeePercent) || 0),
                  plagiarismCheckFeeBrl: Math.max(0, Number(p?.plagiarismCheckFeeBrl ?? baseProf.plagiarismCheckFeeBrl) || 0),
                  tokenCostTable: { ...baseProf.tokenCostTable, ...(p?.tokenCostTable || {}) },
              };
          })
        : fallback.profiles;

    const activeProfileId = profiles.some((p) => p.id === raw.activeProfileId) ? String(raw.activeProfileId) : profiles[0].id;

    const tools: ToolCatalogItem[] = Array.isArray(raw.tools) && raw.tools.length > 0
        ? raw.tools.map((t: any, idx: number) => ({
              id: String(t?.id || `tool_${idx + 1}`).trim(),
              name: String(t?.name || `Ferramenta ${idx + 1}`).trim(),
              category: (["editor", "qualidade", "ia", "suplementar"].includes(t?.category) ? t.category : "editor") as ToolCatalogItem["category"],
              description: String(t?.description || "").trim(),
              active: t?.active !== false,
              usesAiTokens: Boolean(t?.usesAiTokens),
              launchFreeMode: (["days_after_signup", "until_date", "always", "disabled"].includes(t?.launchFreeMode) ? t.launchFreeMode : "days_after_signup") as LaunchFreeMode,
              launchFreeDays: Math.max(0, Number(t?.launchFreeDays ?? 30) || 0),
              launchFreeUntilIso: String(t?.launchFreeUntilIso || "").trim(),
              monthlyPriceBrl: Math.max(0, Number(t?.monthlyPriceBrl ?? 9.99) || 0),
              unlockBySocialMedia: t?.unlockBySocialMedia !== false,
              socialUnlockDays: Math.max(1, Number(t?.socialUnlockDays ?? 30) || 30),
              requireContract: t?.requireContract !== false,
          }))
        : fallback.tools;

    const combos: ComboPackageConfig[] = Array.isArray(raw.combos) && raw.combos.length > 0
        ? raw.combos.map((c: any, idx: number) => ({
              id: String(c?.id || `combo_${idx + 1}`).trim(),
              name: String(c?.name || `Combo ${idx + 1}`).trim(),
              badge: String(c?.badge || "Combo").trim(),
              description: String(c?.description || "").trim(),
              active: c?.active !== false,
              workTypeIds: Array.isArray(c?.workTypeIds) ? c.workTypeIds.map(String) : ["tcc_monografia"],
              allowedModes: Array.isArray(c?.allowedModes) && c.allowedModes.length > 0 ? c.allowedModes : ["manual", "ai"],
              includedStructureItems: Array.isArray(c?.includedStructureItems) ? c.includedStructureItems.map(String) : [],
              includedToolIds: Array.isArray(c?.includedToolIds) ? c.includedToolIds.map(String) : [],
              includedAiQuota: Math.max(0, Number(c?.includedAiQuota ?? 0) || 0),
              normalPriceBrl: Math.max(0, Number(c?.normalPriceBrl ?? 180) || 0),
              comboPriceBrl: Math.max(0, Number(c?.comboPriceBrl ?? 120) || 0),
              cash24hPriceBrl: Math.max(0, Number(c?.cash24hPriceBrl ?? 99) || 0),
              installmentsEnabled: c?.installmentsEnabled !== false,
              maxInstallments: Math.max(1, Math.min(24, Number(c?.maxInstallments ?? 6) || 6)),
              installmentTotalBrl: Math.max(0, Number(c?.installmentTotalBrl ?? c?.comboPriceBrl ?? 129) || 0),
              externalPaymentLink: String(c?.externalPaymentLink || "").trim(),
          }))
        : fallback.combos;

    const discountRules: DiscountRulesConfig = {
        ...fallback.discountRules,
        ...(raw.discountRules && typeof raw.discountRules === "object" ? raw.discountRules : {}),
        questionnaireQuestions:
            Array.isArray(raw?.discountRules?.questionnaireQuestions) && raw.discountRules.questionnaireQuestions.length > 0
                ? raw.discountRules.questionnaireQuestions
                : fallback.discountRules.questionnaireQuestions,
    };

    const contract: ToolUsageContractConfig = {
        ...fallback.contract,
        ...(raw.contract && typeof raw.contract === "object" ? raw.contract : {}),
    };

    return {
        schemaVersion: 2,
        updatedAt: String(raw.updatedAt || fallback.updatedAt),
        activeProfileId,
        profiles,
        tools,
        combos,
        discountRules,
        contract,
    };
}

export function getActivePricingProfile(cfg: CommercialSystemConfig, profileId?: string): PricingProfileConfig {
    if (profileId) {
        const found = cfg.profiles.find((p) => p.id === profileId);
        if (found) return found;
    }
    return cfg.profiles.find((p) => p.id === cfg.activeProfileId) || cfg.profiles[0] || createDefaultPricingProfile();
}

export function evaluateToolAccessForUser(params: {
    tool: ToolCatalogItem;
    userCreatedAtIso?: string | null;
    userHasPaidCombo?: boolean;
    activeComboToolIds?: string[];
    hasSocialUnlock?: boolean;
    isAdmin?: boolean;
    signedContractVersion?: string | null;
    requiredContractVersion: string;
    nowMs?: number;
}): ToolEffectiveAccessStatus {
    const now = params.nowMs ?? Date.now();
    const { tool } = params;
    const contractSigned = !tool.requireContract || params.signedContractVersion === params.requiredContractVersion;

    if (params.isAdmin) {
        return {
            tool,
            isFreeNow: true,
            reasonLabel: "Administrador (Acesso Total)",
            grantSource: "admin_paid",
            daysRemaining: null,
            monthlyPriceBrl: tool.monthlyPriceBrl,
            contractSigned: true,
        };
    }

    if (params.userHasPaidCombo && params.activeComboToolIds?.includes(tool.id)) {
        return {
            tool,
            isFreeNow: true,
            reasonLabel: "Grátis no Combo contratado",
            grantSource: "combo",
            daysRemaining: null,
            monthlyPriceBrl: tool.monthlyPriceBrl,
            contractSigned,
        };
    }

    if (tool.launchFreeMode === "always") {
        return {
            tool,
            isFreeNow: true,
            reasonLabel: "Grátis no Lançamento",
            grantSource: "launch_30d",
            daysRemaining: null,
            monthlyPriceBrl: tool.monthlyPriceBrl,
            contractSigned,
        };
    }

    if (tool.launchFreeMode === "until_date" && tool.launchFreeUntilIso) {
        const untilMs = Date.parse(`${tool.launchFreeUntilIso}T23:59:59Z`);
        if (Number.isFinite(untilMs) && now <= untilMs) {
            const daysLeft = Math.max(1, Math.ceil((untilMs - now) / (24 * 60 * 60 * 1000)));
            return {
                tool,
                isFreeNow: true,
                reasonLabel: `Grátis no Lançamento (${daysLeft} dia(s) restante(s))`,
                grantSource: "launch_30d",
                daysRemaining: daysLeft,
                monthlyPriceBrl: tool.monthlyPriceBrl,
                contractSigned,
            };
        }
    }

    if (tool.launchFreeMode === "days_after_signup" && tool.launchFreeDays > 0) {
        const baseTs = params.userCreatedAtIso ? Date.parse(params.userCreatedAtIso) : now;
        const startTs = Number.isFinite(baseTs) ? baseTs : now;
        const expiresAt = startTs + tool.launchFreeDays * 24 * 60 * 60 * 1000;
        if (now <= expiresAt) {
            const daysLeft = Math.max(1, Math.ceil((expiresAt - now) / (24 * 60 * 60 * 1000)));
            return {
                tool,
                isFreeNow: true,
                reasonLabel: `Grátis no Lançamento (${daysLeft} de ${tool.launchFreeDays} dias)`,
                grantSource: "launch_30d",
                daysRemaining: daysLeft,
                monthlyPriceBrl: tool.monthlyPriceBrl,
                contractSigned,
            };
        }
    }

    if (params.hasSocialUnlock && tool.unlockBySocialMedia) {
        return {
            tool,
            isFreeNow: true,
            reasonLabel: `Liberada por Divulgação (${tool.socialUnlockDays} dias)`,
            grantSource: "social_media",
            daysRemaining: tool.socialUnlockDays,
            monthlyPriceBrl: tool.monthlyPriceBrl,
            contractSigned,
        };
    }

    return {
        tool,
        isFreeNow: false,
        reasonLabel: tool.unlockBySocialMedia
            ? `R$ ${tool.monthlyPriceBrl.toFixed(2).replace(".", ",")}/mês (ou grátis no Combo / Divulgação)`
            : `R$ ${tool.monthlyPriceBrl.toFixed(2).replace(".", ",")}/mês (ou grátis no Combo)`,
        grantSource: "locked",
        daysRemaining: 0,
        monthlyPriceBrl: tool.monthlyPriceBrl,
        contractSigned,
    };
}

export function roundBrl(val: number): number {
    return Math.round(Math.max(0, val) * 100) / 100;
}

export function calculateCommercialQuote(
    cfg: CommercialSystemConfig,
    input: CommercialQuoteInput
): CommercialQuoteBreakdown {
    const profile = getActivePricingProfile(cfg, input.profileId);
    const workType =
        profile.workTypes.find((w) => w.id === input.workTypeId) ||
        profile.workTypes[0] ||
        createDefaultPricingProfile().workTypes[0];
    const combo = input.selectedComboId
        ? cfg.combos.find((c) => c.id === input.selectedComboId && c.active) || null
        : null;
    const rules = cfg.discountRules;
    const warnings: string[] = [];

    const pages = Math.max(1, Math.round(Number(input.pages) || workType.includedPages || 20));
    const extraPagesCount = Math.max(0, pages - workType.includedPages);
    const extraPagesPriceBrl = roundBrl(extraPagesCount * workType.pricePerExtraPageBrl);
    const baseWorkPriceBrl = roundBrl(workType.basePriceBrl);

    const uniqueStructure = Array.from(new Set([...profile.mandatoryStructureItems, ...input.selectedStructureItems]));
    const structureItemsBreakdown: Array<{ item: string; priceBrl: number; includedLabel?: string }> = [];
    let structureSubtotalBrl = 0;

    for (const item of uniqueStructure) {
        const isMandatory = profile.mandatoryStructureItems.includes(item);
        const isInCombo = Boolean(combo?.includedStructureItems.includes(item));
        const unitCost = Number(profile.structureCostsBrl[item] ?? 10) || 0;
        if (isMandatory) {
            structureItemsBreakdown.push({ item, priceBrl: 0, includedLabel: "Incluído na base *" });
        } else if (isInCombo) {
            structureItemsBreakdown.push({ item, priceBrl: 0, includedLabel: "Grátis no Combo" });
        } else {
            structureItemsBreakdown.push({ item, priceBrl: roundBrl(unitCost) });
            structureSubtotalBrl += unitCost;
        }
    }
    structureSubtotalBrl = roundBrl(structureSubtotalBrl);

    let contentSubtotalBrl = 0;
    for (const [key, qtyRaw] of Object.entries(input.contentQuantities || {})) {
        const qty = Math.max(0, Number(qtyRaw) || 0);
        if (qty <= 0) continue;
        const unit = Number(profile.contentUnitCostsBrl[key] ?? 0) || 0;
        contentSubtotalBrl += qty * unit;
    }
    contentSubtotalBrl = roundBrl(contentSubtotalBrl);

    const rawBase = baseWorkPriceBrl + extraPagesPriceBrl + structureSubtotalBrl + contentSubtotalBrl;
    const compMult = Number(profile.complexityMultipliers[input.depth] ?? 1) || 1;
    const eduMult = Number(profile.educationMultipliers[input.educationLevel] ?? 1) || 1;
    const complexityAdjustmentBrl = roundBrl(rawBase * Math.max(0, compMult - 1));
    const educationAdjustmentBrl = roundBrl(rawBase * Math.max(0, eduMult - 1));
    const afterMults = rawBase + complexityAdjustmentBrl + educationAdjustmentBrl;

    const urgencyAdjustmentBrl = input.urgentDelivery
        ? roundBrl(afterMults * (profile.urgencyFeePercent / 100))
        : 0;
    const plagiarismFeeBrl = input.includePlagiarismCheck ? roundBrl(profile.plagiarismCheckFeeBrl) : 0;

    // Se modo for Manual, não soma custo de geração IA no valor do produto
    const modeFactor = input.workMode === "consultoria" ? 1.25 : input.workMode === "hibrido" ? 1.15 : 1;
    const normalSubtotalBrl = roundBrl((afterMults + urgencyAdjustmentBrl + plagiarismFeeBrl) * modeFactor);

    // Ferramentas selecionadas avulsas (que NÃO estão incluídas grátis no Combo)
    let toolsMonthlyTotalBrl = 0;
    for (const toolId of input.selectedExtraToolIds || []) {
        const tool = cfg.tools.find((t) => t.id === toolId && t.active);
        if (!tool) continue;
        if (combo?.includedToolIds.includes(tool.id)) continue;
        toolsMonthlyTotalBrl += tool.monthlyPriceBrl;
    }
    toolsMonthlyTotalBrl = roundBrl(toolsMonthlyTotalBrl);

    const comboPriceAvailableBrl = combo
        ? roundBrl(
              combo.comboPriceBrl +
                  extraPagesPriceBrl +
                  structureSubtotalBrl +
                  contentSubtotalBrl +
                  urgencyAdjustmentBrl +
                  toolsMonthlyTotalBrl
          )
        : null;

    const cash24hBase = combo
        ? roundBrl(
              combo.cash24hPriceBrl +
                  extraPagesPriceBrl +
                  structureSubtotalBrl +
                  contentSubtotalBrl +
                  urgencyAdjustmentBrl +
                  toolsMonthlyTotalBrl
          )
        : roundBrl((normalSubtotalBrl + toolsMonthlyTotalBrl) * (1 - rules.promo24hDiscountPercent / 100));

    const cash24hPriceAvailableBrl = rules.promo24hEnabled && input.isWithin24h ? cash24hBase : null;

    const installmentsCount = combo ? combo.maxInstallments : rules.defaultMaxInstallments;
    const installmentsAvailable = combo ? combo.installmentsEnabled : rules.installmentsEnabled;
    const baseForInstallments = combo
        ? roundBrl(
              (combo.installmentTotalBrl || combo.comboPriceBrl) +
                  extraPagesPriceBrl +
                  structureSubtotalBrl +
                  contentSubtotalBrl +
                  urgencyAdjustmentBrl +
                  toolsMonthlyTotalBrl
          )
        : roundBrl((normalSubtotalBrl + toolsMonthlyTotalBrl) * (1 + rules.installmentInterestPercent / 100));

    let effectivePayment: PaymentMethodSelection = input.paymentMethod;
    if (effectivePayment === "cash_24h" && cash24hPriceAvailableBrl === null) {
        warnings.push("O prazo à vista de 24h encerrou neste navegador; aplicando valor vigente da modalidade selecionada.");
        effectivePayment = combo ? "combo" : "normal";
    }
    if (effectivePayment === "combo" && comboPriceAvailableBrl === null) {
        effectivePayment = "normal";
    }

    const selectedModePriceBeforeDiscountsBrl =
        effectivePayment === "cash_24h" && cash24hPriceAvailableBrl !== null
            ? cash24hPriceAvailableBrl
            : effectivePayment === "combo" && comboPriceAvailableBrl !== null
            ? comboPriceAvailableBrl
            : effectivePayment === "installments"
            ? baseForInstallments
            : roundBrl(normalSubtotalBrl + toolsMonthlyTotalBrl);

    // Canais de desconto ESTRITAMENTE SEPARADOS com política de acúmulo e teto
    const discountsApplied: Array<{ channel: string; label: string; amountBrl: number }> = [];
    const maxCapBrl = roundBrl(selectedModePriceBeforeDiscountsBrl * (rules.maxTotalDiscountPercent / 100));
    let runningDiscount = 0;

    const tryPushDiscount = (channel: string, label: string, rawAmount: number) => {
        if (rawAmount <= 0) return;
        const allowed = Math.max(0, roundBrl(Math.min(rawAmount, maxCapBrl - runningDiscount)));
        if (allowed > 0) {
            discountsApplied.push({ channel, label, amountBrl: allowed });
            runningDiscount = roundBrl(runningDiscount + allowed);
        } else {
            warnings.push(`Teto máximo de desconto (${rules.maxTotalDiscountPercent}%) atingido.`);
        }
    };

    const socialAllowedHere =
        rules.socialDiscountEnabled &&
        input.applySocialDiscount &&
        ((effectivePayment === "cash_24h" && rules.socialAppliesOnCash24h) ||
            (effectivePayment === "combo" && rules.socialAppliesOnCombo) ||
            ((effectivePayment === "normal" || effectivePayment === "installments") && rules.socialAppliesOnNormal));

    if (socialAllowedHere) {
        tryPushDiscount("divulgacao", "Divulgação nas Redes Sociais", rules.socialDiscountBrl);
    }

    if (rules.questionnaireEnabled && input.applyQuestionnaireDiscount) {
        const canWithPromo = effectivePayment === "normal" || rules.allowStackQuestionnaireWithPromo;
        if (canWithPromo) {
            tryPushDiscount(
                "questionario",
                `Questionário de Perfil (-${rules.questionnaireDiscountPercent}%)`,
                roundBrl(selectedModePriceBeforeDiscountsBrl * (rules.questionnaireDiscountPercent / 100))
            );
        } else {
            warnings.push("Desconto de questionário não acumula com esta oferta promocional.");
        }
    }

    const hasVoucher = Boolean(rules.voucherEnabled && input.voucherCode && input.voucherCode.trim().length >= 4);
    const hasReferral = Boolean(rules.referralEnabled && input.referralCode && input.referralCode.trim().length >= 3);
    const hasAffiliate = Boolean(rules.affiliateEnabled && input.affiliateCode && input.affiliateCode.trim().length >= 3);

    if (hasVoucher) {
        if (!socialAllowedHere || rules.allowStackSocialWithVoucher) {
            tryPushDiscount("voucher", `Voucher (${input.voucherCode!.trim().toUpperCase()})`, roundBrl(selectedModePriceBeforeDiscountsBrl * 0.1));
        } else {
            warnings.push("Voucher e Divulgação Social não acumulam segundo regra do Administrador.");
        }
    }

    if (hasAffiliate) {
        if (rules.allowStackReferralOrAffiliate || discountsApplied.length === 0) {
            tryPushDiscount(
                "afiliacao",
                `Afiliação (${input.affiliateCode!.trim().toUpperCase()} -${rules.affiliateDiscountPercent}%)`,
                roundBrl(selectedModePriceBeforeDiscountsBrl * (rules.affiliateDiscountPercent / 100))
            );
        } else {
            warnings.push("Código de afiliação não acumula com outro desconto ativo.");
        }
    } else if (hasReferral) {
        if (rules.allowStackReferralOrAffiliate || discountsApplied.length === 0) {
            tryPushDiscount(
                "indicacao",
                `Indicação de Aluno (-${rules.referralDiscountPercent}%)`,
                roundBrl(selectedModePriceBeforeDiscountsBrl * (rules.referralDiscountPercent / 100))
            );
        } else {
            warnings.push("Desconto de indicação não acumula com outro desconto ativo.");
        }
    }

    const finalPriceBrl = roundBrl(Math.max(0, selectedModePriceBeforeDiscountsBrl - runningDiscount));

    // Estimativa de Tokens IA (0 tokens se Manual / Consultoria pura)
    const isZeroApiMode = input.workMode === "manual" || input.workMode === "consultoria";
    let estimatedAiTokens = 0;
    if (!isZeroApiMode) {
        const perPage =
            input.depth === "profundo"
                ? profile.tokenCostTable.generationProfundoPerPage
                : input.depth === "raso"
                ? profile.tokenCostTable.generationRasoPerPage
                : profile.tokenCostTable.generationSuperficialPerPage;
        estimatedAiTokens =
            pages * perPage +
            profile.tokenCostTable.summaryFixed +
            profile.tokenCostTable.tocFixed +
            profile.tokenCostTable.keywordsFixed;
    }

    return {
        workType,
        combo,
        workMode: input.workMode,
        baseWorkPriceBrl,
        extraPagesCount,
        extraPagesPriceBrl,
        structureItemsBreakdown,
        structureSubtotalBrl,
        contentSubtotalBrl,
        complexityAdjustmentBrl,
        educationAdjustmentBrl,
        urgencyAdjustmentBrl,
        plagiarismFeeBrl,
        normalSubtotalBrl,
        toolsMonthlyTotalBrl,
        selectedModePriceBeforeDiscountsBrl,
        cash24hPriceAvailableBrl,
        comboPriceAvailableBrl,
        installmentsSummary: {
            available: installmentsAvailable,
            count: installmentsCount,
            totalBrl: baseForInstallments,
            installmentValueBrl: roundBrl(baseForInstallments / Math.max(1, installmentsCount)),
        },
        discountsApplied,
        totalDiscountBrl: runningDiscount,
        finalPriceBrl,
        estimatedAiTokens,
        isZeroApiMode,
        warnings,
    };
}

export function mapNormaToCitationStyle(norma: TechnicalStandardId): AbntCitationStyle {
    if (norma === "institucional") return "nbr10520_2023";
    return "nbr10520_2023";
}

export function summarizeOfferForWhatsApp(params: {
    quote: CommercialQuoteBreakdown;
    offer: OfferCountdownState;
    userEmail?: string;
    userName?: string;
}): string {
    const { quote } = params;
    const lines = [
        "Olá! Montei meu pedido no Editor Alfa (Grupo Letra Alfa):",
        `• Trabalho: ${quote.workType.name}`,
        `• Modalidade: ${
            quote.workMode === "manual"
                ? "Editor Manual (0 Tokens IA)"
                : quote.workMode === "ai"
                ? "Assistente Edithe IA"
                : quote.workMode === "consultoria"
                ? "Consultoria Humana"
                : "Híbrido (IA + Consultor)"
        }`,
        quote.combo ? `• Combo: ${quote.combo.name}` : "• Contratação Avulsa",
        `• Valor antes de descontos: R$ ${quote.selectedModePriceBeforeDiscountsBrl.toFixed(2).replace(".", ",")}`,
    ];
    if (quote.discountsApplied.length > 0) {
        lines.push(
            `• Descontos aplicados: ${quote.discountsApplied
                .map((d) => `${d.label} (-R$ ${d.amountBrl.toFixed(2).replace(".", ",")})`)
                .join(", ")}`
        );
    }
    lines.push(`• Total Final: R$ ${quote.finalPriceBrl.toFixed(2).replace(".", ",")}`);
    if (params.userEmail) {
        lines.push(`• Conta: ${params.userName || "Aluno"} (${params.userEmail})`);
    }
    return lines.join("\n");
}
