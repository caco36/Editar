import type {
    RawBibliographicCandidate,
    TsacCitationCard,
    ValidatedWorkRecord,
    ZeroToleranceAuditResult,
} from "./RagTypes.ts";
import { ScalableRagStore } from "./ScalableRagStore.ts";
import { extractNormalizedKeywords, verifyCandidateZeroTolerance } from "./ZeroToleranceVerifier.ts";

export interface UnifiedSearchExecutionReport {
    temaE: string;
    course: string;
    normalizedSearchQuery: string;
    reusedFromServerRagCount: number;
    fetchedRawCandidatesCount: number;
    approvedNewWorksCount: number;
    discardedZeroToleranceCount: number;
    validatedWorks: ValidatedWorkRecord[];
    citationCards: TsacCitationCard[];
    discardedAudits: Array<{
        sourceApi: string;
        rawTitle: string;
        audit: ZeroToleranceAuditResult;
    }>;
    executedAt: string;
}

/**
 * Converte o título formal do Tema-E (com dois-pontos e subtítulo) em uma consulta limpa de alta densidade
 * para APIs científicas abertas, sem perder números de leis ou siglas essenciais.
 */
export function buildCleanAcademicSearchQuery(temaE: string, course: string): string {
    const cleaned = `${temaE}`
        .replace(/[:;()"“”'’?!]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    const keywords = extractNormalizedKeywords(cleaned);
    if (keywords.length >= 3) {
        return keywords.slice(0, 7).join(" ");
    }
    return `${cleaned} ${course}`.trim();
}

function reconstructOpenAlexAbstract(invertedIndex: Record<string, number[]> | null | undefined): string {
    if (!invertedIndex || typeof invertedIndex !== "object") return "";
    const positionedWords: Array<[number, string]> = [];
    for (const [word, positions] of Object.entries(invertedIndex)) {
        if (!Array.isArray(positions)) continue;
        for (const pos of positions) {
            if (typeof pos === "number" && pos >= 0 && pos < 5000) {
                positionedWords.push([pos, word]);
            }
        }
    }
    if (positionedWords.length === 0) return "";
    positionedWords.sort((a, b) => a[0] - b[0]);
    return positionedWords.map(([, w]) => w).join(" ").replace(/\s+/g, " ").trim();
}

function stripXmlTags(input: string): string {
    return (input || "")
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
        .replace(/<[^>]+>/g, " ")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/\s+/g, " ")
        .trim();
}

async function fetchWithTimeout(url: string, timeoutMs = 7000): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, {
            signal: controller.signal,
            headers: {
                Accept: "application/json, application/xml, text/xml;q=0.9, */*;q=0.8",
                "User-Agent": "EditorAlfa-AcademicVerifier/1.0 (mailto:auditoria@editoralfa.edu.br)",
            },
        });
    } finally {
        clearTimeout(timer);
    }
}

async function queryOpenAlex(cleanQuery: string, maxResults = 12): Promise<RawBibliographicCandidate[]> {
    try {
        const encoded = encodeURIComponent(cleanQuery);
        const url = `https://api.openalex.org/works?search=${encoded}&filter=has_abstract:true,is_retracted:false&per_page=${maxResults}`;
        const res = await fetchWithTimeout(url);
        if (!res.ok) return [];
        const data = (await res.json()) as any;
        const results = Array.isArray(data?.results) ? data.results : [];

        return results.map((item: any): RawBibliographicCandidate => {
            const rawDoi =
                typeof item?.doi === "string"
                    ? item.doi.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "").trim()
                    : "";
            const authors = Array.isArray(item?.authorships)
                ? item.authorships
                      .map((a: any) => String(a?.author?.display_name || "").trim())
                      .filter(Boolean)
                : [];
            const venue = String(
                item?.primary_location?.source?.display_name ||
                    item?.host_venue?.display_name ||
                    ""
            ).trim();
            const abstractText = reconstructOpenAlexAbstract(item?.abstract_inverted_index);
            const year = typeof item?.publication_year === "number" ? item.publication_year : null;
            const officialUrl = rawDoi ? `https://doi.org/${rawDoi}` : String(item?.id || "");
            const sourceType = String(item?.primary_location?.source?.type || "").toLowerCase();

            return {
                sourceApi: "OPENALEX",
                workType:
                    item?.type === "book" || item?.type === "book-chapter"
                        ? "BOOK_OR_CHAPTER"
                        : "JOURNAL_ARTICLE",
                identifierType: "DOI",
                identifierValue: rawDoi,
                officialUrl,
                title: String(item?.title || item?.display_name || "").trim(),
                authors,
                year,
                venue,
                isPeerReviewed:
                    sourceType === "journal" || Boolean(item?.primary_location?.source?.is_in_doaj),
                isRetracted: Boolean(item?.is_retracted),
                citationCount: typeof item?.cited_by_count === "number" ? item.cited_by_count : 0,
                abstractOrExcerpt: abstractText,
                registryConfirmedAllFields: Boolean(rawDoi && authors.length > 0 && year && venue),
            };
        });
    } catch {
        return [];
    }
}

async function queryCrossref(cleanQuery: string, maxResults = 12): Promise<RawBibliographicCandidate[]> {
    try {
        const encoded = encodeURIComponent(cleanQuery);
        const url = `https://api.crossref.org/works?query=${encoded}&filter=has-abstract:true&rows=${maxResults}`;
        const res = await fetchWithTimeout(url);
        if (!res.ok) return [];
        const data = (await res.json()) as any;
        const items = Array.isArray(data?.message?.items) ? data.message.items : [];

        return items.map((item: any): RawBibliographicCandidate => {
            const rawDoi = String(item?.DOI || "").trim();
            const title = Array.isArray(item?.title) ? String(item.title[0] || "").trim() : "";
            const venue = Array.isArray(item?.["container-title"]) && item["container-title"].length > 0
                ? String(item["container-title"][0] || item?.publisher || "").trim()
                : String(item?.publisher || "").trim();
            const authors = Array.isArray(item?.author)
                ? item.author
                      .map((a: any) => {
                          const family = String(a?.family || "").trim();
                          const given = String(a?.given || "").trim();
                          if (family && given) return `${family}, ${given}`;
                          return family || given || String(a?.name || "").trim();
                      })
                      .filter(Boolean)
                : [];
            const dateParts =
                item?.published?.["date-parts"]?.[0] ||
                item?.["published-print"]?.["date-parts"]?.[0] ||
                item?.["published-online"]?.["date-parts"]?.[0];
            const year = Array.isArray(dateParts) && typeof dateParts[0] === "number" ? dateParts[0] : null;
            const rawAbstract = stripXmlTags(String(item?.abstract || ""));
            const updateTo = Array.isArray(item?.["update-to"]) ? item["update-to"] : [];
            const hasRetractionNotice = updateTo.some((u: any) =>
                /retract/i.test(String(u?.type || u?.label || ""))
            );

            return {
                sourceApi: "CROSSREF",
                workType:
                    item?.type === "book" || item?.type === "book-chapter"
                        ? "BOOK_OR_CHAPTER"
                        : "JOURNAL_ARTICLE",
                identifierType: "DOI",
                identifierValue: rawDoi,
                officialUrl: rawDoi ? `https://doi.org/${rawDoi}` : "",
                title,
                authors,
                year,
                venue,
                isPeerReviewed:
                    item?.type === "journal-article" &&
                    Array.isArray(item?.ISSN) &&
                    item.ISSN.length > 0,
                isRetracted: hasRetractionNotice,
                hasRetractionUpdateNotice: hasRetractionNotice,
                citationCount:
                    typeof item?.["is-referenced-by-count"] === "number"
                        ? item["is-referenced-by-count"]
                        : 0,
                abstractOrExcerpt: rawAbstract,
                registryConfirmedAllFields: Boolean(
                    rawDoi && title && authors.length > 0 && year && venue
                ),
            };
        });
    } catch {
        return [];
    }
}

function shouldQueryBrazilianLegislation(temaE: string, course: string): boolean {
    const combined = `${temaE} ${course}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return /\b(?:direito|juridic|lei|decreto|licitac|contrato|administracao publica|constituicao|codigo|tribut|penal|civil|trabalhist|14\.?133|8\.?666)\b/i.test(
        combined
    );
}

/**
 * Extrai menções explícitas a leis federais (ex.: "Lei 14.133/2021", "Lei 8.666/1993")
 * e consulta diretamente a API Oficial de Dados Abertos da Legislação Federal (Senado Federal),
 * verificando ementa oficial e situação de vigência/revogação.
 */
async function querySenadoFederalLegislation(temaE: string): Promise<RawBibliographicCandidate[]> {
    const candidates: RawBibliographicCandidate[] = [];
    const lawRegex = /\b(lei|decreto)\s*(?:federal\s*)?(?:n[º°.]?\s*)?(\d{1,2}\.?\d{3})(?:\s*[/de]\s*(\d{2,4}))?/gi;
    const seen = new Set<string>();
    let match: RegExpExecArray | null;

    while ((match = lawRegex.exec(temaE)) !== null) {
        const tipo = match[1].toUpperCase() === "DECRETO" ? "DEC" : "LEI";
        const numero = match[2].replace(/\./g, "");
        let ano = match[3] || "";
        if (ano.length === 2) {
            ano = Number(ano) >= 50 ? `19${ano}` : `20${ano}`;
        }
        const key = `${tipo}:${numero}:${ano}`;
        if (seen.has(key)) continue;
        seen.add(key);

        try {
            const queryParams = new URLSearchParams({ tipo, numero });
            if (ano.length === 4) queryParams.set("ano", ano);
            const url = `https://legis.senado.leg.br/dadosabertos/legislacao/lista?${queryParams.toString()}`;
            const res = await fetchWithTimeout(url, 6000);
            if (!res.ok) continue;
            const rawText = await res.text();

            // Suporta resposta JSON ou XML da API legis.senado.leg.br
            if (rawText.trim().startsWith("{")) {
                const json = JSON.parse(rawText) as any;
                const normasRaw =
                    json?.ListaDocumentos?.Documentos?.Documento ||
                    json?.ListaNormas?.Normas?.Norma ||
                    [];
                const normas = Array.isArray(normasRaw) ? normasRaw : [normasRaw];
                for (const n of normas.slice(0, 2)) {
                    if (!n) continue;
                    const ident = String(n?.Identificacao || n?.DescricaoIdentificacao || `${tipo} ${numero}/${ano}`).trim();
                    const ementa = String(n?.Ementa || n?.DescricaoObjetivo || "").trim();
                    const situacao = String(n?.Situacao || n?.DescricaoSituacao || "").trim();
                    const dataStr = String(n?.Data || n?.Ano || ano || "").trim();
                    const yMatch = dataStr.match(/\b(19\d{2}|20\d{2})\b/);
                    const normYear = yMatch ? Number(yMatch[1]) : ano ? Number(ano) : null;
                    const urn = `urn:lex:br:federal:${tipo === "DEC" ? "decreto" : "lei"}:${normYear || "0000"};${numero}`;
                    const officialLink = String(
                        n?.UrlTextoOriginal || n?.UrlDocumento || `https://www.lexml.gov.br/urn/${urn}`
                    ).trim();

                    candidates.push({
                        sourceApi: "CONGRESSO_DADOS_ABERTOS",
                        workType: "LEGISLATION_NORM",
                        identifierType: "URN_LEX",
                        identifierValue: urn,
                        officialUrl: officialLink.startsWith("http")
                            ? officialLink
                            : `https://www.lexml.gov.br/urn/${urn}`,
                        title: ident,
                        authors: ["BRASIL"],
                        year: normYear,
                        venue: "Diário Oficial da União — Congresso Nacional",
                        isPeerReviewed: true,
                        isRetracted: false,
                        citationCount: 500,
                        abstractOrExcerpt: `${ementa} ${situacao}`.trim(),
                        explicitRevocationNotice: /\brevogad[oa]\b/i.test(`${situacao} ${ementa}`)
                            ? situacao || ementa
                            : undefined,
                        registryConfirmedAllFields: Boolean(ident && ementa && normYear),
                    });
                }
            } else {
                const docBlocks = rawText.match(/<(?:Documento|Norma)>[\s\S]*?<\/(?:Documento|Norma)>/gi) || [];
                for (const block of docBlocks.slice(0, 2)) {
                    const ident = stripXmlTags(
                        block.match(/<(?:Identificacao|DescricaoIdentificacao)>([\s\S]*?)<\/(?:Identificacao|DescricaoIdentificacao)>/i)?.[1] || ""
                    );
                    const ementa = stripXmlTags(
                        block.match(/<(?:Ementa|DescricaoObjetivo)>([\s\S]*?)<\/(?:Ementa|DescricaoObjetivo)>/i)?.[1] || ""
                    );
                    const situacao = stripXmlTags(
                        block.match(/<(?:Situacao|DescricaoSituacao)>([\s\S]*?)<\/(?:Situacao|DescricaoSituacao)>/i)?.[1] || ""
                    );
                    const dataStr = stripXmlTags(
                        block.match(/<(?:Data|Ano)>([\s\S]*?)<\/(?:Data|Ano)>/i)?.[1] || ano
                    );
                    const yMatch = dataStr.match(/\b(19\d{2}|20\d{2})\b/);
                    const normYear = yMatch ? Number(yMatch[1]) : ano ? Number(ano) : null;
                    const urn = `urn:lex:br:federal:${tipo === "DEC" ? "decreto" : "lei"}:${normYear || "0000"};${numero}`;

                    candidates.push({
                        sourceApi: "CONGRESSO_DADOS_ABERTOS",
                        workType: "LEGISLATION_NORM",
                        identifierType: "URN_LEX",
                        identifierValue: urn,
                        officialUrl: `https://www.lexml.gov.br/urn/${urn}`,
                        title: ident,
                        authors: ["BRASIL"],
                        year: normYear,
                        venue: "Diário Oficial da União — Congresso Nacional",
                        isPeerReviewed: true,
                        isRetracted: false,
                        citationCount: 500,
                        abstractOrExcerpt: `${ementa} ${situacao}`.trim(),
                        explicitRevocationNotice: /\brevogad[oa]\b/i.test(`${situacao} ${ementa}`)
                            ? situacao || ementa
                            : undefined,
                        registryConfirmedAllFields: Boolean(ident && ementa && normYear),
                    });
                }
            }
        } catch {
            // Silencioso em caso de indisponibilidade momentânea da API legislativa
        }
    }

    return candidates;
}

async function queryLexMlBrasil(cleanQuery: string, maxResults = 6): Promise<RawBibliographicCandidate[]> {
    try {
        const shortTerms = cleanQuery.split(/\s+/).slice(0, 4).join(" ");
        const cql = encodeURIComponent(`urn any "federal" and dc.subject any "${shortTerms.replace(/"/g, " ")}"`);
        const url = `https://www.lexml.gov.br/busca/SRU?operation=searchRetrieve&version=1.1&query=${cql}&maximumRecords=${maxResults}`;
        const res = await fetchWithTimeout(url, 6000);
        if (!res.ok) return [];
        const xml = await res.text();
        const recordBlocks = xml.match(/<srw:record>[\s\S]*?<\/srw:record>/gi) || [];

        return recordBlocks.map((block): RawBibliographicCandidate => {
            const urnMatch = block.match(/<urn>([\s\S]*?)<\/urn>/i);
            const titleMatch = block.match(/<dc:title>([\s\S]*?)<\/dc:title>/i);
            const descMatch = block.match(/<dc:description>([\s\S]*?)<\/dc:description>/i);
            const dateMatch = block.match(/<dc:date>([\s\S]*?)<\/dc:date>/i);

            const urn = stripXmlTags(urnMatch?.[1] || "");
            const title = stripXmlTags(titleMatch?.[1] || "");
            const description = stripXmlTags(descMatch?.[1] || "");
            const rawDate = stripXmlTags(dateMatch?.[1] || "");
            const yearMatch = rawDate.match(/\b(19\d{2}|20\d{2})\b/) || urn.match(/:(19\d{2}|20\d{2})-/);
            const year = yearMatch ? Number(yearMatch[1]) : null;
            const explicitRevocation = /\brevogad[oa]\b/i.test(description) ? description : undefined;

            return {
                sourceApi: "LEXML_BRASIL",
                workType: "LEGISLATION_NORM",
                identifierType: "URN_LEX",
                identifierValue: urn,
                officialUrl: urn ? `https://www.lexml.gov.br/urn/${urn}` : "",
                title,
                authors: ["BRASIL"],
                year,
                venue: "Diário Oficial da União — Portal LexML Brasil",
                isPeerReviewed: true,
                isRetracted: false,
                citationCount: 100,
                abstractOrExcerpt: description,
                explicitRevocationNotice: explicitRevocation,
                registryConfirmedAllFields: Boolean(urn && title && year && description),
            };
        });
    } catch {
        return [];
    }
}

/**
 * Executa a Busca Única Integrada (Etapas 2 e 3):
 * 1) Reaproveita primeiro o que já estiver validado no RAG do Servidor.
 * 2) Consulta em paralelo as bases científicas/legislativas abertas (0 chamadas de IA).
 * 3) Aplica o Checklist Tolerância Zero (1 falso em N = descarte total) + Trava Comparativa de Leis.
 * 4) Persiste obras e citações limpas nas Gavetas 1 e 2 do RAG.
 */
export async function executeUnifiedBibliographicSearch(params: {
    temaE: string;
    course: string;
    ragStore: ScalableRagStore;
    injectedCandidatesForTest?: RawBibliographicCandidate[];
}): Promise<UnifiedSearchExecutionReport> {
    const { temaE, course, ragStore, injectedCandidatesForTest } = params;
    const normalizedSearchQuery = buildCleanAcademicSearchQuery(temaE, course);

    // 1. Consulta prioritária ao RAG do Servidor
    const cached = ragStore.searchCachedWorksByTheme(`${temaE} ${course}`);

    // 2. Busca externa em código puro (ou candidatos injetados em bateria de auditoria offline)
    let rawCandidates: RawBibliographicCandidate[] = [];
    if (Array.isArray(injectedCandidatesForTest)) {
        rawCandidates = injectedCandidatesForTest;
    } else {
        const searchTasks: Array<Promise<RawBibliographicCandidate[]>> = [
            queryOpenAlex(normalizedSearchQuery, 12),
            queryCrossref(normalizedSearchQuery, 12),
        ];
        if (shouldQueryBrazilianLegislation(temaE, course)) {
            searchTasks.push(querySenadoFederalLegislation(temaE));
            searchTasks.push(queryLexMlBrasil(normalizedSearchQuery, 6));
        }
        const settled = await Promise.all(searchTasks);
        rawCandidates = settled.flat();
    }

    // 3. Executa o Checklist Tolerância Zero sobre cada candidato externo
    const existingIds = new Set(cached.works.map((w) => w.workId));
    const newPairsToPersist: Array<{ work: ValidatedWorkRecord; citation: TsacCitationCard }> = [];
    const discardedAudits: UnifiedSearchExecutionReport["discardedAudits"] = [];

    for (const candidate of rawCandidates) {
        const { audit, validatedWork, citationCard } = verifyCandidateZeroTolerance(candidate);
        if (!audit.approved || !validatedWork || !citationCard) {
            discardedAudits.push({
                sourceApi: candidate.sourceApi,
                rawTitle: candidate.title || "(sem título)",
                audit,
            });
            continue;
        }
        if (!existingIds.has(validatedWork.workId)) {
            existingIds.add(validatedWork.workId);
            newPairsToPersist.push({ work: validatedWork, citation: citationCard });
        }
    }

    // 4. Salva nas Gavetas 1 e 2 do RAG no Servidor
    ragStore.saveValidatedBatch(newPairsToPersist);

    const allWorks = [...cached.works, ...newPairsToPersist.map((p) => p.work)];
    const allCitations = [...cached.citations, ...newPairsToPersist.map((p) => p.citation)];

    return {
        temaE,
        course,
        normalizedSearchQuery,
        reusedFromServerRagCount: cached.works.length,
        fetchedRawCandidatesCount: rawCandidates.length,
        approvedNewWorksCount: newPairsToPersist.length,
        discardedZeroToleranceCount: discardedAudits.length,
        validatedWorks: allWorks,
        citationCards: allCitations,
        discardedAudits,
        executedAt: new Date().toISOString(),
    };
}
