/**
 * Tipos e Contratos do Motor Integrado das Fases 1 e 2 (Servidor)
 * - RAG Escalável de Gavetas (iniciando com 3 gavetas e expansível para N gavetas)
 * - Checklist de Verificação "Tolerância Zero" (1 falso em N = descarte total)
 * - Controle de Vigência Normativa/Legal (uso comparativo vs. base vigente)
 * - Matriz de Escore Acadêmico (0 a 100) + Alerta ao Aluno em temas raros
 */

export type CoreRagDrawerId = "works_validated" | "tsac_citations" | "themes_vault";
export type RagDrawerId = CoreRagDrawerId | (string & {});

export interface RagDrawerDefinition {
    id: RagDrawerId;
    title: string;
    description: string;
    schemaVersion: number;
    createdAt: string;
    coreDrawer: boolean;
}

export type SourceRegistryName =
    | "OPENALEX"
    | "CROSSREF"
    | "SCIELO"
    | "LEXML_BRASIL"
    | "CONGRESSO_DADOS_ABERTOS"
    | "SERVER_RAG_CACHE";

export type AcademicWorkType =
    | "JOURNAL_ARTICLE"
    | "BOOK_OR_CHAPTER"
    | "THESIS_DISSERTATION"
    | "LEGISLATION_NORM"
    | "CONFERENCE_PAPER";

export type IdentifierKind = "DOI" | "URN_LEX" | "SCIELO_PID" | "ISBN" | "OFFICIAL_GOV_URL";

/**
 * Status de Vigência Normativa:
 * - NOT_APPLICABLE: Obra científica/empírica sem dependência direta de lei específica.
 * - VIGENTE: Lei em vigor ou doutrina ancorada em norma vigente (Ex.: Lei 14.133/2021).
 * - COMPARATIVE_ONLY_OUTDATED: Lei revogada ou obra fundada em lei superada (Ex.: Lei 8.666/1993).
 *   Uso NÃO é proibido, mas é BLOQUEADO como base vigente; permitido apenas para comparação/histórico/erros de atualização.
 */
export type NormativeValidityStatus =
    | "NOT_APPLICABLE"
    | "VIGENTE"
    | "COMPARATIVE_ONLY_OUTDATED";

export interface CandidateFieldCheck {
    fieldName: string;
    valid: boolean;
    reason?: string;
}

export interface ZeroToleranceAuditResult {
    approved: boolean;
    discardedEntireBody: boolean;
    totalFieldsChecked: number;
    falseOrDivergentFieldsCount: number;
    gates: {
        gate1IdentifierResolved: boolean;
        gate2ExactMetadataMatch: boolean;
        gate3NotRetracted: boolean;
        gate4NormativeValidityEvaluated: boolean;
        gate5SemanticTextGrounded: boolean;
    };
    fieldChecks: CandidateFieldCheck[];
    normativeStatus: NormativeValidityStatus;
    usageRestrictionTag: string | null;
    rejectionReason: string | null;
    auditedAt: string;
}

export interface RawBibliographicCandidate {
    sourceApi: Exclude<SourceRegistryName, "SERVER_RAG_CACHE">;
    workType: AcademicWorkType;
    identifierType: IdentifierKind;
    identifierValue: string;
    officialUrl: string;
    title: string;
    authors: string[];
    year: number | null;
    venue: string;
    isPeerReviewed: boolean;
    isRetracted: boolean;
    hasRetractionUpdateNotice?: boolean;
    citationCount: number;
    abstractOrExcerpt: string;
    verbatimQuote?: string;
    verbatimPageLocator?: string;
    explicitRevocationNotice?: string;
    registryConfirmedAllFields: boolean;
}

export interface ValidatedWorkRecord {
    workId: string;
    sourceApi: SourceRegistryName;
    workType: AcademicWorkType;
    identifierType: IdentifierKind;
    identifierValue: string;
    officialUrl: string;
    title: string;
    authors: string[];
    year: number;
    venue: string;
    isPeerReviewed: boolean;
    isRetracted: false;
    citationCount: number;
    isSeminalClassic: boolean;
    normativeStatus: NormativeValidityStatus;
    allowedAsPrimaryBasis: boolean;
    usageRestrictionTag: string | null;
    abstractOrExcerpt: string;
    abntReferenceNbr6023: string;
    normalizedKeywords: string[];
    audit: ZeroToleranceAuditResult;
    storedAt: string;
}

export type TsacCitationKind =
    | "DIRETA_CURTA"
    | "DIRETA_LONGA"
    | "INDIRETA"
    | "COMPARATIVA_HISTORICA_NORMATIVA";

export interface TsacCitationCard {
    citationId: string;
    workId: string;
    citationKind: TsacCitationKind;
    nbr10520Parenthetical: string;
    nbr10520Narrative: string;
    supportingContentForTsacS: string;
    pageLocator: string | null;
    allowedInTsacSAsPrimaryBasis: boolean;
    usageGuidance: string;
    keywords: string[];
    year: number;
    isSeminalClassic: boolean;
    normativeStatus: NormativeValidityStatus;
    createdAt: string;
}

export interface ThemeOptionCandidateInput {
    optionId: string;
    isMatrixTemaE: boolean;
    title: string;
    problem: string;
    generalObjective: string;
    specificObjectives: string[];
}

export interface ThemeAcademicScoreBreakdown {
    optionId: string;
    isMatrixTemaE: boolean;
    title: string;
    totalScore: number; // 0..100
    dimensions: {
        normativeComplianceScore: number; // max 20
        tsacObjectiveReadinessScore: number; // max 30
        smartTemporalityScore: number; // max 20
        venueAuthorityScore: number; // max 15
        coverageDensityScore: number; // max 15
    };
    metrics: {
        matchedPrimaryWorksCount: number;
        matchedComparativeOnlyWorksCount: number;
        coveredObjectivesCount: number;
        totalObjectivesCount: number;
        recentWorksCount: number;
        seminalClassicWorksCount: number;
    };
    matchedWorkIds: string[];
    matchedCitationIds: string[];
    comparativeOnlyWorkIds: string[];
    normativeWarning: string | null;
}

export interface LowCoverageStudentAlert {
    triggered: boolean;
    severity: "NONE" | "WARNING" | "CRITICAL_INSUFFICIENT_LITERATURE";
    minimumRequiredPrimaryWorks: number;
    foundPrimaryWorks: number;
    studentMessagePtBr: string | null;
    suggestedActionPtBr: string | null;
}

export interface ThemesVaultOptionEntry {
    optionId: string;
    isMatrixTemaE: boolean;
    title: string;
    problem: string;
    generalObjective: string;
    specificObjectives: string[];
    score: ThemeAcademicScoreBreakdown;
    selectionStatus: "PENDING" | "SELECTED_BY_STUDENT" | "SAVED_FOR_FUTURE_WORKS";
    linkedWorkIds: string[];
    linkedCitationIds: string[];
}

export interface ThemesVaultBatchRecord {
    vaultBatchId: string;
    course: string;
    temaE: ThemeOptionCandidateInput;
    options11: ThemesVaultOptionEntry[];
    selectedOptionId: string | null;
    studentAlert: LowCoverageStudentAlert;
    createdAt: string;
    updatedAt: string;
}

export interface EditheModule1HandoffRecord {
    handoffId: string;
    status: "PRONTO_PARA_SUMARIO";
    course: string;
    docFont: "Arial" | "Times New Roman";
    charsPerPage: number;
    selectedOptionId: string;
    isMatrixTemaE: boolean;
    readyThemeTitle: string;
    problemaPesquisa: string;
    objetivoGeral: string;
    objetivosEspecificos: string[];
    specificObjectivesCount: number;
    requiredDevelopmentChaptersCount: number;
    chapterNumberingPlan: {
        introChapter: 1;
        developmentChapters: number[];
        conclusionChapter: number;
    };
    originTemaETitle: string;
    originTemaEBaseFingerprint: string;
    confirmedOptionFingerprint: string;
    ragVaultBatchId: string | null;
    academicScore: number | null;
    deliveredAt: string;
}

export interface ScalableRagSnapshot {
    engineVersion: string;
    updatedAt: string;
    registeredDrawers: Record<string, RagDrawerDefinition>;
    drawersData: {
        works_validated: Record<string, ValidatedWorkRecord>;
        tsac_citations: Record<string, TsacCitationCard>;
        themes_vault: Record<string, ThemesVaultBatchRecord>;
        [futureDrawerId: string]: Record<string, unknown>;
    };
}

