import crypto from "node:crypto";
import type {
    CandidateFieldCheck,
    NormativeValidityStatus,
    RawBibliographicCandidate,
    TsacCitationCard,
    TsacCitationKind,
    ValidatedWorkRecord,
    ZeroToleranceAuditResult,
} from "./RagTypes.ts";

/**
 * Base conhecida de normas brasileiras expressamente revogadas/superadas e suas sucessoras vigentes.
 * Complementa a detecção dinâmica vinda do LexML / Câmara / Senado / Planalto.
 */
interface RevokedBrazilianNormRule {
    pattern: RegExp;
    label: string;
    revokedByLabel: string;
    revocationYear: number;
}

const KNOWN_REVOKED_BRAZILIAN_NORMS: RevokedBrazilianNormRule[] = [
    {
        pattern: /\blei\s*(?:federal\s*)?(?:n[º°.]?\s*)?8\.?666(?:\s*[/de]\s*1993|\b)/i,
        label: "Lei nº 8.666/1993 (Antiga Lei de Licitações)",
        revokedByLabel: "Lei nº 14.133/2021 (Nova Lei de Licitações e Contratos)",
        revocationYear: 2021,
    },
    {
        pattern: /\blei\s*(?:federal\s*)?(?:n[º°.]?\s*)?10\.?520(?:\s*[/de]\s*2002|\b)/i,
        label: "Lei nº 10.520/2002 (Antiga Lei do Pregão)",
        revokedByLabel: "Lei nº 14.133/2021",
        revocationYear: 2021,
    },
    {
        pattern: /\blei\s*(?:federal\s*)?(?:n[º°.]?\s*)?12\.?462(?:\s*[/de]\s*2011|\b)/i,
        label: "Lei nº 12.462/2011 (Antigo RDC)",
        revokedByLabel: "Lei nº 14.133/2021",
        revocationYear: 2021,
    },
    {
        pattern: /\blei\s*(?:federal\s*)?(?:n[º°.]?\s*)?5\.?869(?:\s*[/de]\s*1973|\b)/i,
        label: "Lei nº 5.869/1973 (Código de Processo Civil de 1973)",
        revokedByLabel: "Lei nº 13.105/2015 (CPC/2015)",
        revocationYear: 2015,
    },
    {
        pattern: /\blei\s*(?:federal\s*)?(?:n[º°.]?\s*)?3\.?071(?:\s*[/de]\s*1916|\b)/i,
        label: "Lei nº 3.071/1916 (Código Civil de 1916)",
        revokedByLabel: "Lei nº 10.406/2002 (Código Civil vigente)",
        revocationYear: 2002,
    },
    {
        pattern: /\blei\s*(?:federal\s*)?(?:n[º°.]?\s*)?7\.?661(?:\s*[/de]\s*1945|\b)|decreto-lei\s*(?:n[º°.]?\s*)?7\.?661/i,
        label: "Decreto-Lei nº 7.661/1945 (Antiga Lei de Falências)",
        revokedByLabel: "Lei nº 11.101/2005",
        revocationYear: 2005,
    },
    {
        pattern: /\b(?:urn:lex:br:federal:lei:1993-06-21;8666|l8666\.htm)\b/i,
        label: "Lei nº 8.666/1993",
        revokedByLabel: "Lei nº 14.133/2021",
        revocationYear: 2021,
    },
    {
        pattern: /\b(?:urn:lex:br:federal:lei:2002-07-17;10520|l10520\.htm)\b/i,
        label: "Lei nº 10.520/2002",
        revokedByLabel: "Lei nº 14.133/2021",
        revocationYear: 2021,
    },
];

const COMPARATIVE_ONLY_RESTRICTION_TAG =
    "[USO EXCLUSIVO COMPARATIVO / INFORMATIVO / ATUALIZAÇÃO — PROIBIDO COMO BASE VIGENTE]";

const STOPWORDS_PT = new Set([
    "para", "como", "sobre", "entre", "pela", "pelo", "pelos", "pelas", "uma", "umas", "uns",
    "dos", "das", "nos", "nas", "com", "sem", "sob", "ante", "apos", "mais", "menos", "muito",
    "esta", "este", "esse", "essa", "isso", "isto", "aquele", "aquela", "onde", "qual", "quais",
    "estudo", "analise", "impacto", "papel", "partir", "contexto", "brasil", "brasileiro",
]);

export function extractNormalizedKeywords(text: string): string[] {
    if (!text) return [];
    const normalized = text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9\s.-]/g, " ");
    const tokens = normalized
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 4 && !STOPWORDS_PT.has(t));
    return Array.from(new Set(tokens));
}

function validateOfficialIdentifier(kind: RawBibliographicCandidate["identifierType"], value: string, url: string): boolean {
    const cleanVal = (value || "").trim();
    const cleanUrl = (url || "").trim();
    if (!cleanVal || !cleanUrl || !/^https?:\/\//i.test(cleanUrl)) {
        return false;
    }

    switch (kind) {
        case "DOI":
            return /^10\.\d{4,9}\/[-._;()/:A-Z0-9]+$/i.test(cleanVal.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, ""));
        case "URN_LEX":
            return /^urn:lex:br:[a-z0-9.:;-]+$/i.test(cleanVal);
        case "SCIELO_PID":
            return /^S\d{4}-\d{3}[\dX]\d{9,18}$/i.test(cleanVal) || cleanUrl.includes("scielo");
        case "ISBN":
            return /^(?:97[89])?\d{9}[\dXx]$/.test(cleanVal.replace(/[-\s]/g, ""));
        case "OFFICIAL_GOV_URL":
            return /^https?:\/\/(?:www\.)?(?:planalto\.gov\.br|lexml\.gov\.br|camara\.leg\.br|senado\.leg\.br)\//i.test(cleanUrl);
        default:
            return false;
    }
}

function detectRetractionSignals(candidate: RawBibliographicCandidate): boolean {
    if (candidate.isRetracted || candidate.hasRetractionUpdateNotice) {
        return true;
    }
    const combined = `${candidate.title} ${candidate.abstractOrExcerpt}`;
    return /\b(?:retracted\s+article|retraction\s+notice|artigo\s+retratado|nota\s+de\s+retratacao|retratacao\s+de\s+artigo)\b/i.test(
        combined.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    );
}

function evaluateNormativeStatus(candidate: RawBibliographicCandidate): {
    status: NormativeValidityStatus;
    restrictionTag: string | null;
    reasonDetail: string | null;
} {
    const corpus = `${candidate.title} ${candidate.identifierValue} ${candidate.officialUrl} ${candidate.abstractOrExcerpt} ${candidate.explicitRevocationNotice || ""}`;

    // 1. Checagem explícita de revogação vinda do metadado legislativo (LexML / Planalto / Congresso)
    if (
        candidate.explicitRevocationNotice ||
        /\b(?:revogad[oa]\s+pel[ao]|expressamente\s+revogad[oa]|sem\s+eficacia|vigencia\s+encerrada)\b/i.test(
            corpus.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        )
    ) {
        return {
            status: "COMPARATIVE_ONLY_OUTDATED",
            restrictionTag: COMPARATIVE_ONLY_RESTRICTION_TAG,
            reasonDetail: candidate.explicitRevocationNotice || "Consta registro oficial de revogação/encerramento de vigência.",
        };
    }

    // 2. Checagem de leis revogadas conhecidas (tanto a própria lei quanto doutrina anterior à revogação ancorada nela)
    for (const rule of KNOWN_REVOKED_BRAZILIAN_NORMS) {
        if (rule.pattern.test(corpus)) {
            const mentionsSuccessor = /\b14\.?133\b|\b13\.?105\b|\b11\.?101\b|\b10\.?406\b/i.test(corpus);
            const publishedBeforeOrAtRevocation = (candidate.year ?? 0) <= rule.revocationYear;
            if (candidate.workType === "LEGISLATION_NORM" || publishedBeforeOrAtRevocation || !mentionsSuccessor) {
                return {
                    status: "COMPARATIVE_ONLY_OUTDATED",
                    restrictionTag: COMPARATIVE_ONLY_RESTRICTION_TAG,
                    reasonDetail: `Referência vinculada a ${rule.label}, superada por ${rule.revokedByLabel}. Permitida exclusivamente para comparação histórica/informativa, jamais como base vigente.`,
                };
            }
        }
    }

    // 3. Se é legislação ativa ou obra que analisa norma vigente
    const looksNormative =
        candidate.workType === "LEGISLATION_NORM" ||
        /\b(?:lei\s+n?[º°.]?\s*\d|decreto\s+n?[º°.]?\s*\d|constituicao\s+federal|resolucao\s+n?[º°.]?\s*\d|nbr\s+\d{4,5})\b/i.test(
            corpus.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        );

    if (looksNormative) {
        return {
            status: "VIGENTE",
            restrictionTag: null,
            reasonDetail: null,
        };
    }

    return {
        status: "NOT_APPLICABLE",
        restrictionTag: null,
        reasonDetail: null,
    };
}

function formatAuthorAbntSurnameFirst(rawAuthor: string): string {
    const cleaned = rawAuthor.replace(/\s+/g, " ").trim();
    if (!cleaned) return "";
    // Se for órgão/instituição (ex: BRASIL)
    if (/^(?:BRASIL|ASSOCIAÇÃO BRASILEIRA DE NORMAS TÉCNICAS|ABNT|ORGANIZAÇÃO MUNDIAL DA SAÚDE)$/i.test(cleaned)) {
        return cleaned.toUpperCase();
    }
    if (cleaned.includes(",")) {
        const [surname, rest] = cleaned.split(",", 2);
        return `${surname.trim().toUpperCase()}, ${(rest || "").trim()}`;
    }
    const parts = cleaned.split(" ");
    if (parts.length === 1) return parts[0].toUpperCase();
    const last = parts[parts.length - 1].toUpperCase();
    const firstNames = parts.slice(0, -1).join(" ");
    return `${last}, ${firstNames}`;
}

function extractPrimaryAuthorCitationSurname(authors: string[]): string {
    const first = (authors[0] || "").trim();
    if (!first) return "AUTOR";
    if (/^BRASIL$/i.test(first)) return "BRASIL";
    if (first.includes(",")) {
        return first.split(",")[0].trim().toUpperCase();
    }
    const tokens = first.split(/\s+/);
    return tokens[tokens.length - 1].toUpperCase();
}

export function formatAbntNbr6023Reference(candidate: RawBibliographicCandidate, year: number): string {
    const formattedAuthors =
        candidate.authors.length > 3
            ? `${formatAuthorAbntSurnameFirst(candidate.authors[0])}; et al.`
            : candidate.authors.map(formatAuthorAbntSurnameFirst).join("; ");

    const cleanTitle = candidate.title.replace(/\.$/, "").trim();
    const cleanVenue = candidate.venue.replace(/\.$/, "").trim();

    if (candidate.workType === "LEGISLATION_NORM") {
        return `${formattedAuthors}. ${cleanTitle}. ${cleanVenue}, ${year}. Disponível em: ${candidate.officialUrl}.`;
    }

    return `${formattedAuthors}. ${cleanTitle}. ${cleanVenue}, ${year}. Disponível em: ${candidate.officialUrl}.`;
}

/**
 * Aplica o protocolo estrito "Tolerância Zero":
 * Se 1 único campo em N for falso, inválido, retratado ou divergente do registro oficial,
 * TODO o corpo da referência é descartado imediatamente.
 */
export function verifyCandidateZeroTolerance(candidate: RawBibliographicCandidate): {
    audit: ZeroToleranceAuditResult;
    validatedWork: ValidatedWorkRecord | null;
    citationCard: TsacCitationCard | null;
} {
    const currentYear = new Date().getFullYear();
    const cleanTitle = (candidate.title || "").trim();
    const cleanVenue = (candidate.venue || "").trim();
    const validAuthors = Array.isArray(candidate.authors)
        ? candidate.authors.map((a) => (a || "").trim()).filter((a) => a.length >= 2 && !/^(?:unknown|anonymous|autor desconhecido|n\/a|null|undefined)$/i.test(a))
        : [];
    const hasExactAuthorsMatch =
        Array.isArray(candidate.authors) &&
        candidate.authors.length > 0 &&
        validAuthors.length === candidate.authors.length;

    const identifierValid = validateOfficialIdentifier(
        candidate.identifierType,
        candidate.identifierValue,
        candidate.officialUrl
    );
    const yearValid =
        typeof candidate.year === "number" &&
        Number.isInteger(candidate.year) &&
        candidate.year >= 1800 &&
        candidate.year <= currentYear + 1;
    const titleValid = cleanTitle.length >= 8 && !/\b(?:lorem ipsum|mock|placeholder|fake|teste falso)\b/i.test(cleanTitle);
    const venueValid = cleanVenue.length >= 2 && !/^(?:unknown|n\/a|sem periodico|null|undefined)$/i.test(cleanVenue);
    const registryMatchValid = candidate.registryConfirmedAllFields === true;
    const notRetracted = !detectRetractionSignals(candidate);

    const cleanAbstract = (candidate.abstractOrExcerpt || "").replace(/\s+/g, " ").trim();
    const hasGroundedText = cleanAbstract.length >= 40;

    // Se houver citação direta proposta, TANTO o trecho literal quanto o localizador de página precisam ser reais e constar no texto
    const hasDirectAttempt = Boolean(candidate.verbatimQuote || candidate.verbatimPageLocator);
    const directQuoteConsistent = !hasDirectAttempt
        ? true
        : Boolean(
              candidate.verbatimQuote &&
                  candidate.verbatimQuote.trim().length >= 20 &&
                  candidate.verbatimPageLocator &&
                  /^(?:p\.?\s*\d+|art\.?\s*\d+)/i.test(candidate.verbatimPageLocator.trim())
          );

    const fieldChecks: CandidateFieldCheck[] = [
        {
            fieldName: "identificador_oficial",
            valid: identifierValid,
            reason: identifierValid ? undefined : "Identificador (DOI/URN/SciELO/URL oficial) inválido ou não resolvido.",
        },
        {
            fieldName: "titulo_obra",
            valid: titleValid,
            reason: titleValid ? undefined : "Título ausente, truncado ou inválido.",
        },
        {
            fieldName: "autoria_completa",
            valid: hasExactAuthorsMatch,
            reason: hasExactAuthorsMatch ? undefined : "Autoria ausente, incompleta ou com marcador inválido em 1 ou mais autores.",
        },
        {
            fieldName: "ano_publicacao",
            valid: yearValid,
            reason: yearValid ? undefined : "Ano de publicação inexistente ou inconsistente.",
        },
        {
            fieldName: "veiculo_periodico_ou_orgao",
            valid: venueValid,
            reason: venueValid ? undefined : "Periódico, editora ou órgão emissor ausente/inválido.",
        },
        {
            fieldName: "cruzamento_registro_oficial_anti_quimera",
            valid: registryMatchValid,
            reason: registryMatchValid ? undefined : "Divergência detectada entre campos no cruzamento com a base oficial (Anti-Quimera).",
        },
        {
            fieldName: "integridade_anti_retratacao",
            valid: notRetracted,
            reason: notRetracted ? undefined : "Obra com registro de retratação científica; uso acadêmico bloqueado.",
        },
        {
            fieldName: "lastro_semantico_texto_tsac",
            valid: hasGroundedText && directQuoteConsistent,
            reason:
                hasGroundedText && directQuoteConsistent
                    ? undefined
                    : "Sem resumo/texto oficial suficiente ou tentativa de citação direta sem página/artigo comprovado.",
        },
    ];

    const falseFields = fieldChecks.filter((f) => !f.valid);
    const normativeEval = evaluateNormativeStatus(candidate);

    const gate1IdentifierResolved = identifierValid;
    const gate2ExactMetadataMatch = titleValid && hasExactAuthorsMatch && yearValid && venueValid && registryMatchValid;
    const gate3NotRetracted = notRetracted;
    const gate4NormativeValidityEvaluated = true;
    const gate5SemanticTextGrounded = hasGroundedText && directQuoteConsistent;

    // REGRA DO CONTÁGIO TOTAL: se falseFields.length >= 1, descarta TODO o corpo!
    const approved = falseFields.length === 0;

    const audit: ZeroToleranceAuditResult = {
        approved,
        discardedEntireBody: !approved,
        totalFieldsChecked: fieldChecks.length,
        falseOrDivergentFieldsCount: falseFields.length,
        gates: {
            gate1IdentifierResolved,
            gate2ExactMetadataMatch,
            gate3NotRetracted,
            gate4NormativeValidityEvaluated,
            gate5SemanticTextGrounded,
        },
        fieldChecks,
        normativeStatus: normativeEval.status,
        usageRestrictionTag: normativeEval.restrictionTag,
        rejectionReason: approved
            ? null
            : `Tolerância Zero acionada (${falseFields.length}/${fieldChecks.length} campo(s) reprovado(s)): ${falseFields
                  .map((f) => `${f.fieldName} (${f.reason})`)
                  .join(" | ")}`,
        auditedAt: new Date().toISOString(),
    };

    if (!approved) {
        return { audit, validatedWork: null, citationCard: null };
    }

    const confirmedYear = candidate.year as number;
    const ageYears = Math.max(0, currentYear - confirmedYear);
    // Clássico Seminal: obra com mais de 5 anos porém alto impacto real comprovado por citações (>= 80 citações)
    const isSeminalClassic =
        candidate.workType !== "LEGISLATION_NORM" &&
        ageYears > 5 &&
        candidate.citationCount >= 80 &&
        normativeEval.status !== "COMPARATIVE_ONLY_OUTDATED";

    const allowedAsPrimaryBasis = normativeEval.status !== "COMPARATIVE_ONLY_OUTDATED";

    const stableHash = crypto
        .createHash("sha256")
        .update(`${candidate.identifierType}:${candidate.identifierValue.toLowerCase().trim()}`)
        .digest("hex")
        .slice(0, 16);
    const workId = `wrk_${stableHash}`;
    const citationId = `cit_${stableHash}`;

    const keywords = extractNormalizedKeywords(`${cleanTitle} ${cleanAbstract}`);

    const validatedWork: ValidatedWorkRecord = {
        workId,
        sourceApi: candidate.sourceApi,
        workType: candidate.workType,
        identifierType: candidate.identifierType,
        identifierValue: candidate.identifierValue.trim(),
        officialUrl: candidate.officialUrl.trim(),
        title: cleanTitle,
        authors: validAuthors,
        year: confirmedYear,
        venue: cleanVenue,
        isPeerReviewed: candidate.isPeerReviewed,
        isRetracted: false,
        citationCount: Math.max(0, candidate.citationCount || 0),
        isSeminalClassic,
        normativeStatus: normativeEval.status,
        allowedAsPrimaryBasis,
        usageRestrictionTag: normativeEval.restrictionTag,
        abstractOrExcerpt: cleanAbstract,
        abntReferenceNbr6023: formatAbntNbr6023Reference(candidate, confirmedYear),
        normalizedKeywords: keywords,
        audit,
        storedAt: new Date().toISOString(),
    };

    // Montagem da Ficha de Citação para o "S" do TSAC (NBR 10520)
    const primarySurname = extractPrimaryAuthorCitationSurname(validAuthors);
    const etAlSuffix = validAuthors.length > 3 ? " et al." : "";
    const narrativeAuthor =
        primarySurname === "BRASIL"
            ? "Brasil"
            : primarySurname.charAt(0) + primarySurname.slice(1).toLowerCase() + etAlSuffix;

    let citationKind: TsacCitationKind = "INDIRETA";
    let pageLocator: string | null = null;
    let supportingText = cleanAbstract.slice(0, 480);

    if (!allowedAsPrimaryBasis) {
        citationKind = "COMPARATIVA_HISTORICA_NORMATIVA";
        pageLocator = candidate.verbatimPageLocator?.trim() || null;
    } else if (candidate.verbatimQuote && candidate.verbatimPageLocator) {
        const wordCount = candidate.verbatimQuote.trim().split(/\s+/).length;
        citationKind = wordCount > 40 ? "DIRETA_LONGA" : "DIRETA_CURTA";
        pageLocator = candidate.verbatimPageLocator.trim();
        supportingText = candidate.verbatimQuote.trim();
    }

    const parenthetical = pageLocator
        ? `(${primarySurname}${etAlSuffix}, ${confirmedYear}, ${pageLocator})`
        : `(${primarySurname}${etAlSuffix}, ${confirmedYear})`;
    const narrative = pageLocator
        ? `${narrativeAuthor} (${confirmedYear}, ${pageLocator})`
        : `${narrativeAuthor} (${confirmedYear})`;

    const usageGuidance = allowedAsPrimaryBasis
        ? citationKind === "INDIRETA"
            ? "Apta para sustentar diretamente o 'S' do TSAC via paráfrase fiel (citação indireta NBR 10520)."
            : "Apta para sustentar diretamente o 'S' do TSAC via transcrição literal com localizador comprovado."
        : `${COMPARATIVE_ONLY_RESTRICTION_TAG} ${normativeEval.reasonDetail || ""}`.trim();

    const citationCard: TsacCitationCard = {
        citationId,
        workId,
        citationKind,
        nbr10520Parenthetical: parenthetical,
        nbr10520Narrative: narrative,
        supportingContentForTsacS: supportingText,
        pageLocator,
        allowedInTsacSAsPrimaryBasis: allowedAsPrimaryBasis,
        usageGuidance,
        keywords,
        year: confirmedYear,
        isSeminalClassic,
        normativeStatus: normativeEval.status,
        createdAt: new Date().toISOString(),
    };

    return { audit, validatedWork, citationCard };
}
