import { AcademicEngine } from "./AcademicEngine.js";
import {
    ABNT_MANDATORY_PRE_TEXTUAL,
    getProfileMetadata,
    normalizeAbntCitationStyle,
    normalizeAbntDocumentProfile,
    type AbntCitationStyle,
    type AbntDocumentProfile,
} from "./AbntStructureCatalog.js";

export type AuditSeverity = "ok" | "warning" | "critical";

export interface AbntAuditCheckItem {
    id: string;
    category:
        | "NBR 14724"
        | "NBR 6022"
        | "NBR 15287"
        | "NBR 10520"
        | "NBR 6023"
        | "NBR 6024"
        | "NBR 6027"
        | "NBR 6028"
        | "IBGE";
    title: string;
    detail: string;
    severity: AuditSeverity;
    sectionTarget?: string;
}

export interface DetectedTextCitation {
    raw: string;
    author: string;
    year: string;
    section: string;
    isLongDirectQuoteCandidate?: boolean;
    parenStyle?: "upper" | "title";
}

export interface AbntRigorousAuditReport {
    documentProfile: AbntDocumentProfile;
    citationStyle: AbntCitationStyle;
    resumoMinWords: number;
    resumoMaxWords: number;
    appliedStandards: string[];
    score: number;
    totalChecks: number;
    passedChecks: number;
    criticalCount: number;
    warningCount: number;
    resumoWordCount: number;
    abstractWordCount: number;
    citationCrossCheck: {
        totalCitationsDetected: number;
        totalReferencesListed: number;
        citationsMissingInReferences: DetectedTextCitation[];
        referencesUncitedInText: string[];
        longDirectQuotes: Array<{ section: string; length: number; preview: string }>;
    };
    items: AbntAuditCheckItem[];
}

export interface Nbr6023ManualInput {
    kind: "livro" | "artigo" | "site" | "legislacao";
    author: string;
    title: string;
    year: string;
    city?: string;
    publisherOrJournal?: string;
    volumeOrEdition?: string;
    pages?: string;
    url?: string;
    accessDate?: string;
}

export interface SectionVersionEntry {
    id: string;
    timestamp: string;
    reason: string;
    content: string;
    charCount: number;
    wordCount: number;
}

export interface OriginalityDuplicateFinding {
    shingleSample: string;
    sections: string[];
    occurrences: number;
    wordSpan: number;
}

export interface OriginalityUnattributedFinding {
    section: string;
    paragraphIndex: number;
    wordCount: number;
    preview: string;
    reason: string;
}

export interface InternalOriginalityReport {
    originalityScore: number;
    similarityRatePercent: number;
    totalWordsAnalyzed: number;
    duplicatePassages: OriginalityDuplicateFinding[];
    unattributedParagraphs: OriginalityUnattributedFinding[];
    summary: string;
}

function stripAccentsUpper(input: string): string {
    return String(input || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .replace(/\s+/g, " ")
        .trim();
}

function stripAccentsLower(input: string): string {
    return String(input || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
}

export function countWords(text: string): number {
    const clean = String(text || "").trim();
    if (!clean) return 0;
    return clean.split(/\s+/).filter(Boolean).length;
}

export function parseAbntReferencesList(rawRefText: string): string[] {
    const raw = String(rawRefText || "").replace(/\r\n/g, "\n").trim();
    if (!raw) return [];

    // Primeiro tenta separar por blocos com linha em branco
    const blocks = raw
        .split(/\n{2,}/)
        .map((b) => b.replace(/\n+/g, " ").replace(/\s+/g, " ").trim())
        .filter((b) => b.length >= 10 && !/^REFER[ÊE]NCIAS$/i.test(b));

    if (blocks.length > 1) return blocks;

    // Se vier uma referência por linha (sem linha dupla entre elas), separa linha a linha
    return raw
        .split(/\n+/)
        .map((l) => l.trim())
        .filter((l) => l.length >= 10 && !/^REFER[ÊE]NCIAS$/i.test(l));
}

export function sortAbntReferencesAlphabetically(rawRefText: string): string {
    const entries = parseAbntReferencesList(rawRefText);
    const unique = Array.from(new Set(entries));
    unique.sort((a, b) => a.localeCompare(b, "pt-BR", { sensitivity: "base" }));
    return unique.join("\n\n");
}

export type ParagraphAbntRole = "body" | "long_quote" | "caption" | "fonte";

export interface ClassifiedAbntParagraph {
    role: ParagraphAbntRole;
    text: string;
    raw: string;
}

/**
 * Classifica um parágrafo textual conforme normas ABNT:
 * - Citação direta longa (> 3 linhas / > 210 chars ou prefixada com `> ` / `[4CM]`) -> recuo 4 cm, fonte 10 pt, simples, sem aspas
 * - Legenda superior de ilustração/tabela (`Figura N`, `Quadro N`, `Tabela N`, `Gráfico N`)
 * - Fonte inferior (`Fonte: ...`) -> fonte 10 pt, simples
 */
export function classifyParagraphAbntRole(rawParagraph: string): ClassifiedAbntParagraph {
    const trimmed = String(rawParagraph || "").trim();
    if (!trimmed) {
        return { role: "body", text: "", raw: trimmed };
    }

    // 1. Marcador explícito `> texto` ou `[4CM] texto`
    if (/^(?:>\s+|\[4CM\]\s*|\[CITACAO\]\s*)/i.test(trimmed)) {
        const cleaned = trimmed
            .replace(/^(?:>\s+|\[4CM\]\s*|\[CITACAO\]\s*)/i, "")
            .replace(/^(["“])([\s\S]+)(["”])(\s*\([^)]+\)\.?)?$/, (_m, _q1, inner, _q2, tail) => `${inner.trim()}${tail || ""}`)
            .trim();
        return { role: "long_quote", text: cleaned, raw: trimmed };
    }

    // 2. Parágrafo isolado formado por citação direta longa entre aspas (> 210 caracteres ~ > 3 linhas)
    const quotedMatch = trimmed.match(/^(["“])([\s\S]{210,})(["”])(\s*\([^()\n]{4,80}\)\.?)?$/);
    if (quotedMatch) {
        const inner = quotedMatch[2].trim();
        const trailingCall = (quotedMatch[4] || "").trim();
        const cleaned = trailingCall ? `${inner} ${trailingCall}` : inner;
        return { role: "long_quote", text: cleaned, raw: trimmed };
    }

    // 3. Fonte de ilustração / tabela (NBR 14724 / IBGE)
    if (/^Fonte\s*:/i.test(trimmed)) {
        return { role: "fonte", text: trimmed, raw: trimmed };
    }

    // 4. Legenda / título superior de Figura, Tabela, Quadro ou Gráfico
    if (/^(?:Figura|Quadro|Tabela|Gr[aá]fico|Mapa|Organograma|Fluxograma)\s+\d+(?:[.\-–—:]|\s+[-–—:])/i.test(trimmed) && trimmed.length <= 240) {
        return { role: "caption", text: trimmed, raw: trimmed };
    }

    return { role: "body", text: trimmed, raw: trimmed };
}

export function buildNbr10520Calls(
    authorInput: string,
    yearInput: string,
    page?: string,
    citationStyle: AbntCitationStyle = "caixa_alta"
): { parenthetical: string; narrative: string } {
    const rawAuthor = String(authorInput || "AUTOR").trim();
    const firstPart = rawAuthor.split(";")[0].trim();
    const commaIdx = firstPart.indexOf(",");
    const surnameRaw = commaIdx >= 0 ? firstPart.slice(0, commaIdx).trim() : firstPart.split(/\s+/).slice(-1)[0] || firstPart;
    const surnameUpper = surnameRaw.toUpperCase();
    const isShortAcronym = commaIdx < 0 && !/[a-zà-ü]/.test(firstPart) && /^[A-Z]{2,5}$/.test(surnameRaw.trim());
    const surnameTitle = isShortAcronym
        ? surnameUpper
        : surnameUpper.length > 1
        ? surnameUpper.charAt(0) + surnameUpper.slice(1).toLowerCase()
        : surnameUpper;
    const cleanYear = String(yearInput || new Date().getFullYear()).trim();
    const cleanPage = String(page || "").trim().replace(/^p\.?\s*/i, "");
    const pageSuffix = cleanPage ? `, p. ${cleanPage}` : "";
    const parenAuthor = citationStyle === "nbr10520_2023" ? surnameTitle : surnameUpper;

    return {
        parenthetical: `(${parenAuthor}, ${cleanYear}${pageSuffix})`,
        narrative: `${surnameTitle} (${cleanYear}${pageSuffix})`,
    };
}

export function formatNbr6023Reference(
    input: Nbr6023ManualInput,
    citationStyle: AbntCitationStyle = "caixa_alta"
): {
    reference: string;
    parentheticalCall: string;
    narrativeCall: string;
} {
    const author = String(input.author || "").trim() || "AUTOR DESCONHECIDO";
    const title = String(input.title || "").trim().replace(/\.+$/, "") || "Título da obra";
    const year = String(input.year || "").trim() || String(new Date().getFullYear());
    const city = String(input.city || "").trim();
    const pub = String(input.publisherOrJournal || "").trim();
    const vol = String(input.volumeOrEdition || "").trim();
    const pages = String(input.pages || "").trim();
    const url = String(input.url || "").trim();
    const accessDate = String(input.accessDate || "").trim() || "20 nov. 2026";

    // Garante sobrenome em caixa alta quando usuário digitar "João Silva" em vez de "SILVA, João"
    let formattedAuthor = author;
    if (!author.includes(",") && !/^[A-ZÀ-Ü0-9\s.-]+$/.test(author)) {
        const parts = author.split(/\s+/).filter(Boolean);
        if (parts.length >= 2) {
            const last = parts.pop()!.toUpperCase();
            formattedAuthor = `${last}, ${parts.join(" ")}`;
        } else {
            formattedAuthor = author.toUpperCase();
        }
    } else if (/^[a-z]/.test(author)) {
        const idx = author.indexOf(",");
        if (idx > 0) {
            formattedAuthor = `${author.slice(0, idx).toUpperCase()}${author.slice(idx)}`;
        }
    }

    let reference = "";
    if (input.kind === "livro") {
        const edPart = vol ? ` ${vol.replace(/\.+$/, "")}.` : "";
        const locPart = city || "[S. l.]";
        const edPub = pub ? `: ${pub}` : "";
        reference = `${formattedAuthor}. ${title}.${edPart} ${locPart}${edPub}, ${year}.`;
    } else if (input.kind === "artigo") {
        const journalPart = pub ? ` ${pub},` : "";
        const cityPart = city ? ` ${city},` : "";
        const volPart = vol ? ` ${vol},` : "";
        const pagePart = pages ? ` p. ${pages.replace(/^p\.?\s*/i, "")},` : "";
        const urlPart = url ? ` Disponível em: ${url}. Acesso em: ${accessDate}.` : "";
        reference = `${formattedAuthor}. ${title}.${journalPart}${cityPart}${volPart}${pagePart} ${year}.${urlPart}`;
    } else if (input.kind === "legislacao") {
        const orgUpper = formattedAuthor.toUpperCase().replace(/\.$/, "");
        const loc = city ? ` ${city},` : "";
        const urlPart = url ? ` Disponível em: ${url}. Acesso em: ${accessDate}.` : "";
        reference = `${orgUpper}. ${title}.${loc} ${year}.${urlPart}`;
    } else {
        const siteLabel = pub ? ` ${pub},` : "";
        const urlPart = url ? ` Disponível em: ${url}.` : "";
        reference = `${formattedAuthor}. ${title}.${siteLabel} ${year}.${urlPart} Acesso em: ${accessDate}.`;
    }

    reference = reference.replace(/\s{2,}/g, " ").replace(/\.\./g, ".").trim();
    const calls = buildNbr10520Calls(formattedAuthor, year, undefined, citationStyle);
    return {
        reference,
        parentheticalCall: calls.parenthetical,
        narrativeCall: calls.narrative,
    };
}

export function appendReferenceToContent(
    currentRefText: string,
    newReference: string,
    autoSort: boolean = true
): string {
    const cleanNew = String(newReference || "").trim();
    if (!cleanNew) return String(currentRefText || "");
    const existing = parseAbntReferencesList(currentRefText);
    const normNew = stripAccentsLower(cleanNew);
    const alreadyExists = existing.some((item) => stripAccentsLower(item) === normNew);
    const nextList = alreadyExists ? existing : [...existing, cleanNew];
    if (autoSort) {
        nextList.sort((a, b) => a.localeCompare(b, "pt-BR", { sensitivity: "base" }));
    }
    return nextList.join("\n\n");
}

const STOPWORDS_NOT_AUTHORS = new Set([
    "A", "O", "AS", "OS", "DE", "DA", "DO", "DAS", "DOS", "EM", "NO", "NA", "POR", "PARA",
    "ART", "ARTIGO", "FIGURA", "TABELA", "QUADRO", "GRAFICO", "PAGINA", "CAPITULO",
    "SECAO", "ITEM", "ANO", "ANOS", "MES", "MESES", "DIA", "DIAS", "EXEMPLO", "EX",
    "NBR", "ISO", "APUD", "ET", "LEI", "DECRETO", "PORTARIA", "RESOLUCAO",
    "COMO", "SEGUNDO", "CONFORME", "ENTRE", "SOBRE", "DESDE", "APOS", "ATE",
    "JANEIRO", "FEVEREIRO", "MARCO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO",
    "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO", "VER", "CF", "APUD"
]);

export function detectTextCitations(
    section: string,
    text: string
): DetectedTextCitation[] {
    const src = String(text || "");
    if (!src.trim()) return [];
    const results: DetectedTextCitation[] = [];
    const seenKeys = new Set<string>();

    // Padrão parentético compatível com NBR 10520 tradicional (SILVA, 2024) e NBR 10520:2023 (Silva, 2024)
    const parenRegex = /\(([A-ZÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ][A-ZÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇa-záàâãéèêíìîóòôõúùûç\s.;&-]{1,55}),\s*(\d{4}[a-z]?)(?:,\s*p\.?\s*\d+(?:-\d+)?)?\)/g;
    let m: RegExpExecArray | null;
    while ((m = parenRegex.exec(src)) !== null) {
        const authorsPart = m[1].trim();
        const year = m[2].trim();
        const raw = m[0];
        const alphaOnly = authorsPart.replace(/[^A-Za-zÀ-ÿ]/g, "");
        const hasLowercase = /[a-záàâãéèêíìîóòôõúùûç]/.test(authorsPart.replace(/\bet\s+al\.?/gi, ""));
        const parenStyle: "upper" | "title" = alphaOnly && !hasLowercase ? "upper" : "title";

        const individualAuthors = authorsPart
            .split(/;|\s+&\s+|\s+e\s+/i)
            .map((a) => a.replace(/\bet\s+al\.?/gi, "").trim())
            .filter(Boolean);

        for (const auth of individualAuthors) {
            const firstWord = stripAccentsUpper(auth).split(/[\s,]+/)[0] || "";
            if (!firstWord || firstWord.length < 2 || STOPWORDS_NOT_AUTHORS.has(firstWord)) continue;
            const key = `${section}::${firstWord}::${year}`;
            if (!seenKeys.has(key)) {
                seenKeys.add(key);
                results.push({ raw, author: stripAccentsUpper(auth), year, section, parenStyle });
            }
        }
    }

    // Padrão narrativo: Silva (2020) ou Ausubel (2003, p. 15) ou Brasil (1988)
    const narrRegex = /\b([A-ZÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ][a-záàâãéèêíìîóòôõúùûçA-ZÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ-]{2,30})(?:\s+e\s+([A-ZÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ][a-záàâãéèêíìîóòôõúùûçA-ZÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ-]{2,30}))?\s*\((\d{4}[a-z]?)(?:,\s*p\.?\s*\d+(?:-\d+)?)?\)/g;
    while ((m = narrRegex.exec(src)) !== null) {
        const candidates = [m[1], m[2]].filter(Boolean) as string[];
        const year = m[3].trim();
        const raw = m[0];
        for (const cand of candidates) {
            const upper = stripAccentsUpper(cand);
            if (STOPWORDS_NOT_AUTHORS.has(upper) || upper.length < 3) continue;
            const key = `${section}::${upper}::${year}`;
            if (!seenKeys.has(key)) {
                seenKeys.add(key);
                results.push({ raw, author: upper, year, section });
            }
        }
    }

    return results;
}

function doesReferenceMatchCitation(refEntry: string, authorUpper: string, year: string): boolean {
    const normRef = stripAccentsUpper(refEntry);
    const primaryAuthorToken = authorUpper.split(/[\s,]+/)[0] || authorUpper;
    const hasAuthor =
        normRef.includes(authorUpper) ||
        (primaryAuthorToken.length >= 3 && new RegExp(`\\b${primaryAuthorToken}\\b`).test(normRef));
    if (!hasAuthor) return false;
    if (!year) return true;
    const cleanYear = year.replace(/[a-z]$/i, "");
    return normRef.includes(cleanYear);
}

export function runRigorousAbntChecklist(state: any): AbntRigorousAuditReport {
    const ec: Record<string, string> = (state && state.editorContent) || {};
    const documentProfile = normalizeAbntDocumentProfile(state?.documentProfile);
    const citationStyle = normalizeAbntCitationStyle(state?.citationStyle);
    const profileMeta = getProfileMetadata(documentProfile);
    const items: AbntAuditCheckItem[] = [];
    const activeStructure: string[] = Array.isArray(state?.activeStructure)
        ? state.activeStructure
        : [...ABNT_MANDATORY_PRE_TEXTUAL];

    // 1. Elementos Estruturais conforme Norma do Documento (NBR 14724 / NBR 6022 / NBR 15287)
    if (documentProfile === "artigo_nbr6022") {
        const artigoTitleOk = Boolean(ec["meta_title"]?.trim() || state?.theme?.trim());
        const artigoAuthorOk = Boolean(ec["meta_student"]?.trim() && (ec["meta_bio"]?.trim() || ec["meta_institution"]?.trim()));
        items.push({
            id: "nbr6022-abertura",
            category: "NBR 6022",
            title: "Cabeçalho do Artigo (Título, Autor e Filiação/Minicurrículo)",
            detail:
                artigoTitleOk && artigoAuthorOk
                    ? "Título, autoria e vínculo institucional configurados na página de abertura NBR 6022."
                    : "Preencha Título, Nome do(s) Autor(es) e Filiação/Minicurrículo na seção Autores.",
            severity: !artigoTitleOk || !ec["meta_student"]?.trim() ? "critical" : artigoAuthorOk ? "ok" : "warning",
            sectionTarget: "Autores",
        });
    } else if (documentProfile === "projeto_nbr15287") {
        const projIdentOk = Boolean(
            ec["meta_student"]?.trim() &&
            (ec["meta_title"]?.trim() || state?.theme?.trim()) &&
            ec["meta_city"]?.trim() &&
            ec["meta_year"]?.trim() &&
            ec["meta_institution"]?.trim()
        );
        items.push({
            id: "nbr15287-identificacao",
            category: "NBR 15287",
            title: "Capa e Folha de Rosto do Projeto (NBR 15287)",
            detail: projIdentOk
                ? "Identificação institucional, autoria, título, cidade e ano preenchidos conforme NBR 15287."
                : "Preencha Instituição, Autor, Título, Cidade e Ano na Capa / Folha de Rosto.",
            severity: projIdentOk ? "ok" : "critical",
            sectionTarget: "Capa",
        });

        const naturezaOk = Boolean(ec["meta_nature"]?.trim());
        items.push({
            id: "nbr15287-natureza",
            category: "NBR 15287",
            title: "Nota de Natureza e Orientação (Folha de Rosto)",
            detail: naturezaOk
                ? "Natureza do projeto de pesquisa preenchida."
                : "Informe o tipo de projeto e orientação na Folha de Rosto (NBR 15287).",
            severity: naturezaOk ? "ok" : "warning",
            sectionTarget: "Folha de Rosto",
        });
    } else {
        const capaOk = Boolean(
            ec["meta_institution"]?.trim() &&
            ec["meta_student"]?.trim() &&
            (ec["meta_title"]?.trim() || state?.theme?.trim()) &&
            ec["meta_city"]?.trim() &&
            ec["meta_year"]?.trim()
        );
        items.push({
            id: "nbr14724-capa",
            category: "NBR 14724",
            title: "Capa (Instituição, Autor, Título, Cidade e Ano)",
            detail: capaOk
                ? "Todos os dados obrigatórios da Capa estão preenchidos."
                : "Preencha Instituição, Autor, Título, Cidade e Ano na seção Capa.",
            severity: capaOk ? "ok" : "critical",
            sectionTarget: "Capa",
        });

        const folhaRostoOk = Boolean(
            ec["meta_student"]?.trim() &&
            (ec["meta_advisor"]?.trim() || ec["meta_board_1"]?.trim()) &&
            ec["meta_nature"]?.trim()
        );
        items.push({
            id: "nbr14724-folha-rosto",
            category: "NBR 14724",
            title: "Folha de Rosto (Orientador e Nota de Apresentação)",
            detail: folhaRostoOk
                ? "Orientador e nota de natureza/objetivo preenchidos conforme NBR 14724."
                : "Informe Orientador(a) e Nota de Apresentação na Folha de Rosto.",
            severity: folhaRostoOk ? "ok" : "warning",
            sectionTarget: "Folha de Rosto",
        });

        const fichaOk = Boolean(ec["meta_cite_name"]?.trim() || ec["Ficha Catalográfica"]?.trim());
        items.push({
            id: "nbr14724-ficha",
            category: "NBR 14724",
            title: "Ficha Catalográfica (Verso da Folha de Rosto)",
            detail: fichaOk
                ? "Ficha Catalográfica / entrada de autor configurada."
                : "Gere ou preencha a Ficha Catalográfica (ou entrada de autor).",
            severity: fichaOk ? "ok" : "warning",
            sectionTarget: "Ficha Catalográfica",
        });

        const aprovOk = Boolean(ec["meta_approval_date"]?.trim() && ec["meta_board_1"]?.trim());
        items.push({
            id: "nbr14724-aprovacao",
            category: "NBR 14724",
            title: "Folha de Aprovação (Banca e Data)",
            detail: aprovOk
                ? "Dados da Folha de Aprovação registrados."
                : "Informe data prevista e membros da banca na Folha de Aprovação.",
            severity: aprovOk ? "ok" : "warning",
            sectionTarget: "Folha de Aprovação",
        });
    }

    // 2. Resumo & Abstract (NBR 6028:2021 — faixa adaptada: 100-250 Artigo | 150-500 Trabalho Acadêmico)
    const minResumo = profileMeta.resumoMinWords;
    const maxResumo = profileMeta.resumoMaxWords;
    const resumoText = String(ec["Resumo (Vernáculo)"] || "").trim();
    const resumoWords = countWords(resumoText);
    const resumoKeys = String(ec["Resumo (Vernáculo)_keywords"] || "").trim();
    const resumoParagraphs = resumoText ? resumoText.split(/\n{2,}/).filter((p) => p.trim()).length : 0;
    const resumoRequired = documentProfile !== "projeto_nbr15287" || activeStructure.includes("Resumo (Vernáculo)");

    if (resumoRequired) {
        const resumoCitations = detectTextCitations("Resumo (Vernáculo)", resumoText);
        if (!resumoText) {
            items.push({
                id: "nbr6028-resumo",
                category: "NBR 6028",
                title: `Resumo em Português (${minResumo} a ${maxResumo} palavras)`,
                detail: "Resumo ainda não redigido.",
                severity: "critical",
                sectionTarget: "Resumo (Vernáculo)",
            });
        } else if (resumoWords < minResumo || resumoWords > maxResumo) {
            items.push({
                id: "nbr6028-resumo",
                category: "NBR 6028",
                title: `Extensão do Resumo (${resumoWords} palavras)`,
                detail: `A NBR 6028 exige entre ${minResumo} e ${maxResumo} palavras em parágrafo único para ${profileMeta.shortCode} (atual: ${resumoWords}).`,
                severity: "warning",
                sectionTarget: "Resumo (Vernáculo)",
            });
        } else if (resumoParagraphs > 1) {
            items.push({
                id: "nbr6028-resumo",
                category: "NBR 6028",
                title: "Resumo em Parágrafo Único",
                detail: `O Resumo está dividido em ${resumoParagraphs} blocos; a NBR 6028:2021 exige parágrafo único contínuo.`,
                severity: "warning",
                sectionTarget: "Resumo (Vernáculo)",
            });
        } else if (resumoCitations.length > 0) {
            items.push({
                id: "nbr6028-resumo",
                category: "NBR 6028",
                title: "Resumo sem Citações Bibliográficas (NBR 6028)",
                detail: `Evite citações bibliográficas no Resumo (${resumoCitations[0].raw}); a NBR 6028 proíbe citações e fórmulas no resumo.`,
                severity: "warning",
                sectionTarget: "Resumo (Vernáculo)",
            });
        } else {
            items.push({
                id: "nbr6028-resumo",
                category: "NBR 6028",
                title: `Resumo NBR 6028 (${resumoWords} palavras)`,
                detail: resumoKeys
                    ? `Resumo dentro da faixa de ${minResumo}–${maxResumo} palavras com palavras-chave.`
                    : "Resumo adequado, porém faltam as Palavras-chave (NBR 6028:2021 recomenda separação por ponto e vírgula ou ponto).",
                severity: resumoKeys ? "ok" : "warning",
                sectionTarget: "Resumo (Vernáculo)",
            });
        }
    }

    const abstractText = String(ec["Abstract (Inglês)"] || "").trim();
    const abstractWords = countWords(abstractText);
    const abstractKeys = String(ec["Abstract (Inglês)_keywords"] || "").trim();
    if (activeStructure.includes("Abstract (Inglês)") || documentProfile === "artigo_nbr6022") {
        const absMin = documentProfile === "artigo_nbr6022" ? 80 : 100;
        const absOk = abstractWords >= absMin && abstractWords <= maxResumo && Boolean(abstractKeys);
        items.push({
            id: "nbr6028-abstract",
            category: "NBR 6028",
            title: `Abstract em Língua Estrangeira (${abstractWords} palavras)`,
            detail: !abstractText
                ? "Abstract obrigatório ainda não preenchido."
                : absOk
                ? "Abstract e keywords preenchidos conforme NBR 6028."
                : `Verifique a extensão do Abstract (${minResumo}–${maxResumo} palavras recomendado) e o preenchimento das Keywords.`,
            severity: !abstractText ? "critical" : absOk ? "ok" : "warning",
            sectionTarget: "Abstract (Inglês)",
        });
    }

    // 3. Sumário (NBR 6027) — obrigatório em Trabalho Acadêmico (NBR 14724) e Projeto (NBR 15287); dispensado em Artigo (NBR 6022)
    const rawSumario = String(state?.sumario || "").trim();
    const hasSumario = Boolean(rawSumario);
    if (profileMeta.usesSumario) {
        const sumarioLines = rawSumario.split(/\n+/).map((l) => l.trim()).filter(Boolean);
        const leakedPre = sumarioLines.find((line) =>
            /^(?:\d+\s+)?(?:CAPA|FOLHA\s+DE\s+ROSTO|FICHA\s+CATALOGR[ÁA]FICA|FOLHA\s+DE\s+APROVA[ÇC][ÃA]O|DEDICAT[ÓO]RIA|AGRADECIMENTOS|EP[ÍI]GRAFE|RESUMO|ABSTRACT|SUM[ÁA]RIO)\b/i.test(line)
        );
        items.push({
            id: "nbr6027-sumario",
            category: "NBR 6027",
            title: "Sumário Estruturado (NBR 6027)",
            detail: !hasSumario
                ? "Gere e valide o Sumário antes da exportação."
                : leakedPre
                ? `A NBR 6027 proíbe incluir elementos pré-textuais no Sumário (detectado: "${leakedPre}").`
                : "Sumário gerado e restrito às divisões textuais e pós-textuais (NBR 6027).",
            severity: !hasSumario ? "critical" : leakedPre ? "warning" : "ok",
            sectionTarget: "Sumário",
        });
    }

    // 4. Numeração Progressiva das Seções (NBR 6024) e Parte Textual
    const parsedChapters = hasSumario ? AcademicEngine.parseChapters(rawSumario) : [];
    const rawLines = rawSumario.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    const trailingDotHeading = rawLines.find((l) => /^\d+(?:\.\d+)*\.\s+/.test(l));
    const overFiveLevels = parsedChapters.find((ch) => (ch.number || "").split(".").filter(Boolean).length > 5);
    let skippedLevel: string | null = null;
    for (let idx = 1; idx < parsedChapters.length; idx++) {
        const prev = parsedChapters[idx - 1].level || 1;
        const curr = parsedChapters[idx].level || 1;
        if (curr > prev + 1) {
            skippedLevel = `${parsedChapters[idx].number} ${parsedChapters[idx].title}`;
            break;
        }
    }

    if (hasSumario) {
        const nbr6024Issue = trailingDotHeading
            ? `A NBR 6024 não usa ponto após o indicativo numérico antes do título (ex.: "${trailingDotHeading.slice(0, 40)}").`
            : overFiveLevels
            ? `A seção "${overFiveLevels.number} ${overFiveLevels.title}" excede a limitação de 5 níveis (seção quinária) da NBR 6024.`
            : skippedLevel
            ? `Salto de hierarquia na numeração progressiva em "${skippedLevel}" (NBR 6024).`
            : "";
        items.push({
            id: "nbr6024-numeracao",
            category: "NBR 6024",
            title: "Numeração Progressiva das Seções (NBR 6024)",
            detail: nbr6024Issue || "Indicativos numéricos progressivos (até 5 níveis, sem ponto final após o número) válidos.",
            severity: nbr6024Issue ? "warning" : "ok",
            sectionTarget: "Sumário",
        });
    }

    const orderedTextual = AcademicEngine.getOrderedTextualSections(rawSumario).all;
    const emptyTextualSections = orderedTextual.filter((sec) => !String(ec[sec] || "").trim());
    items.push({
        id: "nbr14724-textual",
        category: documentProfile === "artigo_nbr6022" ? "NBR 6022" : documentProfile === "projeto_nbr15287" ? "NBR 15287" : "NBR 14724",
        title: `Seções Textuais (${orderedTextual.length - emptyTextualSections.length}/${orderedTextual.length} preenchidas)`,
        detail:
            emptyTextualSections.length === 0
                ? "Introdução, seções de Desenvolvimento e Conclusão/Considerações Finais possuem conteúdo."
                : `Seções ainda vazias: ${emptyTextualSections.slice(0, 4).join(", ")}${emptyTextualSections.length > 4 ? "..." : ""}.`,
        severity: emptyTextualSections.length === 0 ? "ok" : "critical",
        sectionTarget: emptyTextualSections[0] || orderedTextual[0],
    });

    if (documentProfile === "projeto_nbr15287") {
        const joinedHeadings = orderedTextual.join(" ").toUpperCase();
        const hasMethodOrSchedule = /METODOLOG|CRONOGRAMA|OBJETIV|JUSTIFICAT/.test(joinedHeadings);
        items.push({
            id: "nbr15287-elementos",
            category: "NBR 15287",
            title: "Estrutura Metodológica de Projeto (Objetivos / Metodologia / Cronograma)",
            detail: hasMethodOrSchedule
                ? "Elementos estruturantes de Projeto de Pesquisa contemplados na parte textual."
                : "Inclua no Sumário/texto as seções esperadas pela NBR 15287 (Objetivos, Justificativa, Metodologia e Cronograma).",
            severity: hasMethodOrSchedule ? "ok" : "warning",
            sectionTarget: orderedTextual[0],
        });
    }

    // 5. Cruzamento Citações (NBR 10520:2023) x Referências (NBR 6023)
    const rawRefs = String(ec["Referências"] || ec["REFERÊNCIAS"] || "").trim();
    const refEntries = parseAbntReferencesList(rawRefs);
    const allTextCitations: DetectedTextCitation[] = [];
    const longDirectQuotes: Array<{ section: string; length: number; preview: string }> = [];
    const endingPunctuationIssues: string[] = [];
    let ibgeMissingSourceSection: string | null = null;

    for (const sec of orderedTextual) {
        const body = String(ec[sec] || "");
        if (!body.trim()) continue;
        allTextCitations.push(...detectTextCitations(sec, body));

        // Citações diretas longas (> 3 linhas ~ > 210 caracteres entre aspas ainda não marcadas com `> `)
        const quoteMatches = body.match(/(?:"([^"\n]{210,})"|“([^”\n]{210,})”)/g) || [];
        for (const qm of quoteMatches) {
            longDirectQuotes.push({
                section: sec,
                length: qm.length,
                preview: qm.slice(0, 120).trim() + "...",
            });
        }

        // Pontuação antes da chamada parentética no final de frase: ." (Silva, 2020)
        if (/[.]["”]\s*\([A-ZÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ][A-Za-zÀ-ÿ\s.;&-]{1,50},\s*\d{4}/.test(body)) {
            endingPunctuationIssues.push(sec);
        }

        // Verificação NBR 14724 / IBGE para legendas e fontes de Ilustrações / Tabelas
        const paras = body.split(/\n+/).map((p) => p.trim()).filter(Boolean);
        const hasExplicitCaption = paras.some((p) => classifyParagraphAbntRole(p).role === "caption");
        const hasFonte = paras.some((p) => classifyParagraphAbntRole(p).role === "fonte");
        if (hasExplicitCaption && !hasFonte && !ibgeMissingSourceSection) {
            ibgeMissingSourceSection = sec;
        }
    }

    const citationsMissingInReferences = allTextCitations.filter(
        (cit) => !refEntries.some((ref) => doesReferenceMatchCitation(ref, cit.author, cit.year))
    );

    const referencesUncitedInText = refEntries.filter(
        (ref) => !allTextCitations.some((cit) => doesReferenceMatchCitation(ref, cit.author, cit.year))
    );

    items.push({
        id: "nbr6023-presence",
        category: "NBR 6023",
        title: `Lista de Referências (${refEntries.length} obra(s))`,
        detail:
            refEntries.length > 0
                ? "Referências bibliográficas cadastradas no documento."
                : "Nenhuma referência bibliográfica cadastrada em Referências.",
        severity: refEntries.length > 0 ? "ok" : "critical",
        sectionTarget: "Referências",
    });

    if (allTextCitations.length > 0 || refEntries.length > 0) {
        if (citationsMissingInReferences.length > 0) {
            const sample = citationsMissingInReferences
                .slice(0, 4)
                .map((c) => `${c.author} (${c.year})`)
                .join(", ");
            items.push({
                id: "nbr10520-cross-missing-ref",
                category: "NBR 10520",
                title: `Citações sem referência na lista (${citationsMissingInReferences.length})`,
                detail: `Obras citadas no texto e ausentes em Referências: ${sample}. Inclua na lista NBR 6023.`,
                severity: "critical",
                sectionTarget: citationsMissingInReferences[0]?.section || "Referências",
            });
        } else {
            items.push({
                id: "nbr10520-cross-missing-ref",
                category: "NBR 10520",
                title: "Cruzamento Texto × Referências (100% pareado)",
                detail:
                    allTextCitations.length > 0
                        ? `Todas as ${allTextCitations.length} citação(ões) detectada(s) possuem correspondência em Referências.`
                        : "Nenhuma citação órfã sem referência detectada.",
                severity: "ok",
                sectionTarget: "Referências",
            });
        }

        if (referencesUncitedInText.length > 0) {
            items.push({
                id: "nbr6023-uncited-ref",
                category: "NBR 6023",
                title: `Referências ainda não citadas no texto (${referencesUncitedInText.length})`,
                detail: `A NBR 6023 exige que constem em Referências apenas fontes efetivamente citadas no texto (${referencesUncitedInText.length} não localizada(s)).`,
                severity: "warning",
                sectionTarget: "Referências",
            });
        }
    }

    // Padronização de caixa em chamadas parentéticas (NBR 10520:2023 vs Caixa Alta tradicional)
    const upperCalls = allTextCitations.filter((c) => c.parenStyle === "upper");
    const titleCalls = allTextCitations.filter((c) => c.parenStyle === "title");
    if (upperCalls.length > 0 && titleCalls.length > 0) {
        items.push({
            id: "nbr10520-case-consistency",
            category: "NBR 10520",
            title: "Padronização de Caixa nas Citações (NBR 10520:2023)",
            detail: `O texto mistura citações em caixa alta (${upperCalls[0].raw}) e maiúscula/minúscula (${titleCalls[0].raw}). A NBR 10520:2023 recomenda uniformidade em todo o trabalho.`,
            severity: "warning",
            sectionTarget: titleCalls[0]?.section || upperCalls[0]?.section,
        });
    } else if (upperCalls.length > 0 && citationStyle === "nbr10520_2023") {
        items.push({
            id: "nbr10520-case-consistency",
            category: "NBR 10520",
            title: "Estilo de Citação Parentética (NBR 10520:2023)",
            detail: `Seu projeto está configurado para NBR 10520:2023 (Autor, ano), mas há chamada em caixa alta (${upperCalls[0].raw}). Padronize ou alterne para Caixa Alta na Estrutura.`,
            severity: "warning",
            sectionTarget: upperCalls[0]?.section,
        });
    } else if (titleCalls.length > 0 && citationStyle === "caixa_alta") {
        items.push({
            id: "nbr10520-case-consistency",
            category: "NBR 10520",
            title: "Estilo de Citação Parentética (Tradicional Caixa Alta)",
            detail: `Seu projeto está configurado para Caixa Alta (AUTOR, ano), mas há chamada em minúsculas (${titleCalls[0].raw}). Padronize ou adote a NBR 10520:2023 na Estrutura.`,
            severity: "warning",
            sectionTarget: titleCalls[0]?.section,
        });
    } else {
        items.push({
            id: "nbr10520-case-consistency",
            category: "NBR 10520",
            title: citationStyle === "nbr10520_2023" ? "Uniformidade das Citações (NBR 10520:2023)" : "Uniformidade das Citações (Caixa Alta)",
            detail: "Chamadas autor-data uniformes em todo o documento conforme o padrão normativo selecionado.",
            severity: "ok",
        });
    }

    if (endingPunctuationIssues.length > 0) {
        items.push({
            id: "nbr10520-punctuation",
            category: "NBR 10520",
            title: "Pontuação Final Após Citação Direta",
            detail: `Na seção "${endingPunctuationIssues[0]}", o ponto final aparece dentro das aspas antes de (Autor, ano). Pela NBR 10520, encerre a frase com ponto após os parênteses.`,
            severity: "warning",
            sectionTarget: endingPunctuationIssues[0],
        });
    }

    // Ordenação alfabética das Referências e completude de links (NBR 6023)
    if (refEntries.length >= 2) {
        const sorted = [...refEntries].sort((a, b) => a.localeCompare(b, "pt-BR", { sensitivity: "base" }));
        const outOfOrder = refEntries.some((entry, idx) => entry !== sorted[idx]);
        items.push({
            id: "nbr6023-alpha-order",
            category: "NBR 6023",
            title: "Ordem alfabética das Referências",
            detail: outOfOrder
                ? "As Referências não estão em ordem alfabética rigorosa (use 'Ordenar A–Z' no painel de Referências)."
                : "Lista de Referências ordenada alfabeticamente (NBR 6023).",
            severity: outOfOrder ? "warning" : "ok",
            sectionTarget: "Referências",
        });
    }

    const incompleteUrlRef = refEntries.find((ref) => {
        const hasUrl = /https?:\/\//i.test(ref);
        if (!hasUrl) return false;
        const hasDisp = /dispon[ií]vel\s+em\s*:/i.test(ref);
        const hasAcesso = /acesso\s+em\s*:/i.test(ref);
        return !hasDisp || !hasAcesso;
    });
    if (refEntries.some((ref) => /https?:\/\//i.test(ref))) {
        items.push({
            id: "nbr6023-url-acesso",
            category: "NBR 6023",
            title: "Fontes Eletrônicas ('Disponível em:' e 'Acesso em:')",
            detail: incompleteUrlRef
                ? `Referência com link sem 'Disponível em:' ou 'Acesso em:': ${incompleteUrlRef.slice(0, 70)}...`
                : "Todas as referências com URL informam 'Disponível em:' e 'Acesso em:' conforme NBR 6023.",
            severity: incompleteUrlRef ? "warning" : "ok",
            sectionTarget: "Referências",
        });
    }

    // Alerta de citações diretas > 3 linhas (NBR 10520)
    if (longDirectQuotes.length > 0) {
        items.push({
            id: "nbr10520-long-quotes",
            category: "NBR 10520",
            title: `Citações diretas com +3 linhas (${longDirectQuotes.length})`,
            detail: `Foram detectadas ${longDirectQuotes.length} citação(ões) entre aspas longas (> 210 caracteres). Pela NBR 10520, o exportador aplica recuo de 4 cm, fonte 10 pt e sem aspas quando em bloco próprio (ou use prefixo "> ").`,
            severity: "warning",
            sectionTarget: longDirectQuotes[0]?.section,
        });
    } else {
        items.push({
            id: "nbr10520-long-quotes",
            category: "NBR 10520",
            title: "Verificação de citações diretas > 3 linhas",
            detail: "Nenhuma citação direta longa entre aspas corridas fora do padrão detectada.",
            severity: "ok",
        });
    }

    // 6. Ilustrações & Tabelas (NBR 14724 / IBGE)
    if (ibgeMissingSourceSection) {
        items.push({
            id: "ibge-ilustracoes",
            category: "IBGE",
            title: "Legenda e Fonte de Ilustrações/Tabelas (NBR 14724 / IBGE)",
            detail: `Na seção "${ibgeMissingSourceSection}", há legenda de Figura/Tabela/Quadro sem linha "Fonte: ..." abaixo. Pela NBR 14724 e IBGE, informe título no topo e Fonte na base.`,
            severity: "warning",
            sectionTarget: ibgeMissingSourceSection,
        });
    } else {
        items.push({
            id: "ibge-ilustracoes",
            category: "IBGE",
            title: "Ilustrações, Quadros e Tabelas (NBR 14724 / IBGE)",
            detail: "Regras de legenda superior e atribuição 'Fonte:' na base em conformidade (tabelas IBGE sem bordas laterais).",
            severity: "ok",
        });
    }

    const totalChecks = items.length;
    const criticalCount = items.filter((i) => i.severity === "critical").length;
    const warningCount = items.filter((i) => i.severity === "warning").length;
    const passedChecks = items.filter((i) => i.severity === "ok").length;

    const rawScore = Math.round(
        100 - (criticalCount * 14 + warningCount * 5)
    );
    const score = Math.max(0, Math.min(100, rawScore));

    const appliedStandards = Array.from(
        new Set([
            profileMeta.shortCode,
            "NBR 10520:2023",
            "NBR 6023",
            "NBR 6024",
            ...(profileMeta.usesSumario ? ["NBR 6027"] : []),
            "NBR 6028:2021",
            "IBGE",
        ])
    );

    return {
        documentProfile,
        citationStyle,
        resumoMinWords: minResumo,
        resumoMaxWords: maxResumo,
        appliedStandards,
        score,
        totalChecks,
        passedChecks,
        criticalCount,
        warningCount,
        resumoWordCount: resumoWords,
        abstractWordCount: abstractWords,
        citationCrossCheck: {
            totalCitationsDetected: allTextCitations.length,
            totalReferencesListed: refEntries.length,
            citationsMissingInReferences,
            referencesUncitedInText,
            longDirectQuotes,
        },
        items,
    };
}

// =========================================================================
// ITEM 1.4 — HISTÓRICO AUTOMÁTICO DE VERSÕES POR SEÇÃO
// =========================================================================

const MAX_SNAPSHOTS_PER_SECTION = 15;

export function getSectionHistoryList(state: any, section: string): SectionVersionEntry[] {
    const map = state?.sectionHistory;
    if (!map || typeof map !== "object") return [];
    const list = map[section];
    return Array.isArray(list) ? list : [];
}

export function recordSectionSnapshot(
    state: any,
    section: string,
    content: string,
    reason: string
): SectionVersionEntry | null {
    if (!state || !section) return null;
    const normalized = String(content || "");
    if (!normalized.trim()) return null;

    if (!state.sectionHistory || typeof state.sectionHistory !== "object") {
        state.sectionHistory = {};
    }
    const existing: SectionVersionEntry[] = Array.isArray(state.sectionHistory[section])
        ? state.sectionHistory[section]
        : [];

    if (existing.length > 0 && existing[0].content === normalized) {
        return existing[0];
    }

    const entry: SectionVersionEntry = {
        id: `ver_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toLocaleTimeString("pt-BR", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
        }) + " · " + new Date().toLocaleDateString("pt-BR"),
        reason: String(reason || "Edição salva").trim(),
        content: normalized,
        charCount: normalized.length,
        wordCount: countWords(normalized),
    };

    state.sectionHistory[section] = [entry, ...existing].slice(0, MAX_SNAPSHOTS_PER_SECTION);
    return entry;
}

export function restoreSectionSnapshot(
    state: any,
    section: string,
    versionId: string
): { restored: boolean; content: string; entry?: SectionVersionEntry } {
    const list = getSectionHistoryList(state, section);
    const target = list.find((v) => v.id === versionId);
    if (!target) return { restored: false, content: "" };

    const currentContent = String(state?.editorContent?.[section] || "");
    if (currentContent.trim() && currentContent !== target.content) {
        recordSectionSnapshot(state, section, currentContent, "Backup automático antes de restaurar");
    }

    if (!state.editorContent || typeof state.editorContent !== "object") {
        state.editorContent = {};
    }
    state.editorContent[section] = target.content;
    return { restored: true, content: target.content, entry: target };
}

// =========================================================================
// ITEM 1.5 — CHECAGEM DE ORIGINALIDADE / SIMILARIDADE INTERNA (0 TOKENS)
// =========================================================================

function tokenizeNormalizedWords(text: string): string[] {
    return stripAccentsLower(text)
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 2);
}

const CITATION_PRESENCE_REGEX =
    /(\([A-ZÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ][A-ZÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇa-záàâãéèêíìîóòôõúùûç\s.;&-]{1,45},\s*\d{4}[a-z]?|\b[A-ZÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ][a-záàâãéèêíìîóòôõúùûç-]{2,30}\s*\(\d{4}[a-z]?)/;

const FACTUAL_CLAIM_CUE_REGEX =
    /(\b\d+(?:[.,]\d+)?\s*%|\bsegundo\b|\bconforme\b|\bde acordo com\b|\bpesquisa[s]?\b|\bestudo[s]?\b|\bdados\b|\bestat[ií]stica[s]?\b|\blei\s*n|\bconstitui[cç][aã]o\b|\bnormativa\b)/i;

export function analyzeInternalOriginality(state: any): InternalOriginalityReport {
    const ec: Record<string, string> = (state && state.editorContent) || {};
    const orderedTextual = AcademicEngine.getOrderedTextualSections(state?.sumario || "").all;
    const extraKeys = ["Resumo (Vernáculo)", "Abstract (Inglês)"];
    const targetSections = Array.from(new Set([...orderedTextual, ...extraKeys])).filter((sec) =>
        Boolean(String(ec[sec] || "").trim())
    );

    const SHINGLE_SIZE = 7;
    const shingleMap = new Map<string, Array<{ section: string; pos: number }>>();
    let totalWords = 0;

    for (const sec of targetSections) {
        const words = tokenizeNormalizedWords(ec[sec] || "");
        totalWords += words.length;
        if (words.length < SHINGLE_SIZE) continue;

        for (let i = 0; i <= words.length - SHINGLE_SIZE; i++) {
            const shingle = words.slice(i, i + SHINGLE_SIZE).join(" ");
            const arr = shingleMap.get(shingle) || [];
            // Evita contabilizar sobreposição imediata dentro da própria janela deslizante
            const last = arr[arr.length - 1];
            if (last && last.section === sec && i - last.pos < SHINGLE_SIZE) {
                continue;
            }
            arr.push({ section: sec, pos: i });
            shingleMap.set(shingle, arr);
        }
    }

    const duplicatePassages: OriginalityDuplicateFinding[] = [];
    const seenSamplePrefixes = new Set<string>();
    let repeatedTokenInstances = 0;

    for (const [shingle, locs] of shingleMap.entries()) {
        if (locs.length < 2) continue;
        repeatedTokenInstances += (locs.length - 1) * SHINGLE_SIZE;
        const prefix = shingle.split(" ").slice(0, 4).join(" ");
        if (seenSamplePrefixes.has(prefix)) continue;
        seenSamplePrefixes.add(prefix);

        duplicatePassages.push({
            shingleSample: shingle,
            sections: Array.from(new Set(locs.map((l) => l.section))),
            occurrences: locs.length,
            wordSpan: SHINGLE_SIZE,
        });
    }

    duplicatePassages.sort((a, b) => b.occurrences - a.occurrences);

    // Verifica blocos densos no desenvolvimento com pistas factuais/teóricas sem atribuição de fonte
    const unattributedParagraphs: OriginalityUnattributedFinding[] = [];
    const devSections = AcademicEngine.getOrderedTextualSections(state?.sumario || "").dev;

    for (const sec of devSections) {
        const raw = String(ec[sec] || "").trim();
        if (!raw) continue;
        const paragraphs = raw.split(/\n+/).map((p) => p.trim()).filter(Boolean);
        paragraphs.forEach((p, idx) => {
            const wc = countWords(p);
            if (wc < 40) return;
            const hasCitation = CITATION_PRESENCE_REGEX.test(p);
            const hasFactualCue = FACTUAL_CLAIM_CUE_REGEX.test(p);
            if (!hasCitation && (hasFactualCue || wc >= 85)) {
                unattributedParagraphs.push({
                    section: sec,
                    paragraphIndex: idx + 1,
                    wordCount: wc,
                    preview: p.slice(0, 150) + (p.length > 150 ? "..." : ""),
                    reason: hasFactualCue
                        ? "Parágrafo cita dados, normas ou estudos sem chamada (AUTOR, ano) explícita."
                        : "Parágrafo extenso no Desenvolvimento sem citação de apoio vinculada.",
                });
            }
        });
    }

    const similarityRatePercent =
        totalWords > 0
            ? Math.min(100, Math.round((repeatedTokenInstances / totalWords) * 1000) / 10)
            : 0;

    const penaltyFromDup = Math.min(60, Math.round(similarityRatePercent * 1.4));
    const penaltyFromUnattrib = Math.min(25, unattributedParagraphs.length * 4);
    const originalityScore =
        totalWords === 0 ? 100 : Math.max(0, Math.min(100, 100 - penaltyFromDup - penaltyFromUnattrib));

    const summary =
        totalWords === 0
            ? "Adicione conteúdo textual para executar a análise de similaridade interna."
            : duplicatePassages.length === 0 && unattributedParagraphs.length === 0
            ? `Excelente: ${totalWords.toLocaleString("pt-BR")} palavras analisadas com ${originalityScore}% de originalidade interna e nenhuma repetição estrutural detectada.`
            : `${duplicatePassages.length} trecho(s) repetido(s) internamente e ${unattributedParagraphs.length} bloco(s) recomendado(s) para atribuição de fonte.`;

    return {
        originalityScore,
        similarityRatePercent,
        totalWordsAnalyzed: totalWords,
        duplicatePassages: duplicatePassages.slice(0, 20),
        unattributedParagraphs: unattributedParagraphs.slice(0, 20),
        summary,
    };
}
