import { AcademicEngine } from "../logic/AcademicEngine.js";
import { SearchAgent, type NormalizedVerifiedCitationItem } from "./SearchAgent.js";
import { WritingAgent } from "./WritingAgent.js";
import { SystemConfig } from "../config/SystemConfig.js";

export interface TsacSectionCitationSlot {
    sectionKey: string;
    chapterNumber: string;
    chapterTitle: string;
    level: number;
    primaryCitationsForTsacS: NormalizedVerifiedCitationItem[];
    comparativeOnlySupplement: NormalizedVerifiedCitationItem[];
}

export interface TsacSummaryAllocationResult {
    sumario: string;
    citationsMap: NormalizedVerifiedCitationItem[];
    sectionsAllocation: Record<string, TsacSectionCitationSlot>;
    abntReferencesNbr6023: string[];
    allocatedPrimaryCount: number;
    comparativeRestrictedCount: number;
}

function tokenizeSectionTerms(input: string): string[] {
    return (input || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9\s.-]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 4);
}

export class Orchestrator {
    private static lastAllocation: TsacSummaryAllocationResult | null = null;

    private searchAgent = new SearchAgent();
    private writingAgent = new WritingAgent();

    public static getLastAllocation(): TsacSummaryAllocationResult | null {
        return Orchestrator.lastAllocation;
    }

    /**
     * Aloca em código puro (0 chamadas de IA) as fichas reais de citação verificadas
     * para cada capítulo/subcapítulo do Desenvolvimento no Sumário, preparando o "S" do TSAC:
     * - Separa estritamente citações primárias vigentes das citações comparativas (leis desatualizadas).
     * - Monta a lista consolidada de Referências ABNT NBR 6023.
     */
    async allocateCitations(
        sumario: string,
        citations: NormalizedVerifiedCitationItem[]
    ): Promise<TsacSummaryAllocationResult> {
        SystemConfig.log('Orchestrator', 'INFO', 'Alocando citações verificadas na estrutura do Sumário (preparação para o "S" do TSAC)...');

        const parsedChapters = AcademicEngine.parseChapters(sumario || "");
        const devSections = parsedChapters.filter((ch) => {
            const upper = (ch.title || "").toUpperCase();
            return (
                !upper.includes("INTRODUÇÃO") &&
                !upper.includes("CONCLUSÃO") &&
                !upper.includes("REFERÊNCIAS") &&
                !upper.includes("CONSIDERAÇÕES FINAIS")
            );
        });

        const safeCitations = Array.isArray(citations) ? citations : [];
        const primaryPool = safeCitations.filter((c) => c.allowedInTsacSAsPrimaryBasis !== false);
        const comparativeOnlyPool = safeCitations.filter((c) => c.allowedInTsacSAsPrimaryBasis === false);

        const sectionsAllocation: Record<string, TsacSectionCitationSlot> = {};
        const usedReferencesSet = new Set<string>();
        let roundRobinIdx = 0;

        for (const sec of devSections) {
            const sectionKey = `${sec.number} ${sec.title}`.trim();
            const secTokens = tokenizeSectionTerms(sec.title);

            // Ordena candidatas primárias por aderência semântica de palavras-chave ao título da seção
            const rankedPrimary = primaryPool
                .map((cit) => {
                    const citCorpus = `${cit.text || ""} ${(cit.keywords || []).join(" ")} ${cit.abntReferenceNbr6023 || ""}`;
                    const citTokens = new Set(tokenizeSectionTerms(citCorpus));
                    let overlap = 0;
                    for (const tk of secTokens) {
                        if (citTokens.has(tk)) overlap++;
                    }
                    return { cit, overlap };
                })
                .filter((entry) => entry.overlap > 0)
                .sort((a, b) => b.overlap - a.overlap)
                .map((entry) => entry.cit);

            let assignedPrimary: NormalizedVerifiedCitationItem[] = rankedPrimary.slice(0, 2);
            if (assignedPrimary.length === 0 && primaryPool.length > 0) {
                assignedPrimary = [primaryPool[roundRobinIdx % primaryPool.length]];
                roundRobinIdx++;
            }

            // Verifica se alguma norma/obra comparativa histórica tem relação temática com o capítulo (ex.: evolução histórica / atualização)
            const matchedComparative = comparativeOnlyPool.filter((comp) => {
                const compTokens = new Set(tokenizeSectionTerms(`${comp.text || ""} ${(comp.keywords || []).join(" ")}`));
                return secTokens.some((tk) => compTokens.has(tk));
            });

            for (const c of [...assignedPrimary, ...matchedComparative]) {
                if (c.abntReferenceNbr6023 && c.abntReferenceNbr6023.trim()) {
                    usedReferencesSet.add(c.abntReferenceNbr6023.trim());
                }
            }

            sectionsAllocation[sectionKey] = {
                sectionKey,
                chapterNumber: sec.number,
                chapterTitle: sec.title,
                level: sec.level,
                primaryCitationsForTsacS: assignedPrimary,
                comparativeOnlySupplement: matchedComparative.slice(0, 1),
            };
        }

        // Caso alguma obra primária tenha sido coletada e não listada ainda, garante presença nas referências gerais disponíveis
        for (const c of primaryPool) {
            if (c.abntReferenceNbr6023 && c.abntReferenceNbr6023.trim()) {
                usedReferencesSet.add(c.abntReferenceNbr6023.trim());
            }
        }

        const abntReferencesNbr6023 = Array.from(usedReferencesSet).sort((a, b) => a.localeCompare(b, "pt-BR"));

        const result: TsacSummaryAllocationResult = {
            sumario,
            citationsMap: safeCitations,
            sectionsAllocation,
            abntReferencesNbr6023,
            allocatedPrimaryCount: primaryPool.length,
            comparativeRestrictedCount: comparativeOnlyPool.length,
        };

        Orchestrator.lastAllocation = result;
        SystemConfig.log(
            'Orchestrator',
            'SUCCESS',
            `Alocação TSAC concluída: ${devSections.length} seção(ões) mapeada(s), ${primaryPool.length} citação(ões) primária(s) vigente(s) e ${comparativeOnlyPool.length} fonte(s) restrita(s) a comparação.`
        );
        return result;
    }

    public static findSlotInAllocationMap(
        sectionsMap: Record<string, TsacSectionCitationSlot> | undefined | null,
        topicId: string
    ): TsacSectionCitationSlot | null {
        if (!sectionsMap || typeof sectionsMap !== "object") return null;
        const cleanTopic = String(topicId || "").trim();
        if (sectionsMap[cleanTopic]) return sectionsMap[cleanTopic];

        const norm = (s: string) =>
            String(s || "")
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .toLowerCase()
                .replace(/\s+/g, " ")
                .trim();

        const normTopic = norm(cleanTopic);
        const exactNorm = Object.values(sectionsMap).find((slot) => norm(slot.sectionKey) === normTopic);
        if (exactNorm) return exactNorm;

        const numMatch = cleanTopic.match(/^(\d+(?:\.\d+)*)\b/);
        if (numMatch) {
            const chNum = numMatch[1];
            const byNumber = Object.values(sectionsMap).find((slot) => String(slot.chapterNumber || "").trim() === chNum);
            if (byNumber) return byNumber;
        }
        return null;
    }

    async generateSection(
        topicId: string,
        course: string,
        totalPages: number = 22,
        context?: {
            theme?: string;
            docFont?: string;
            sumario?: string;
            matriz?: {
                tema?: string;
                problema?: string;
                objetivo_geral?: string;
                objetivos_especificos?: string[];
            } | null;
            editorContent?: Record<string, string>;
            feedback?: string;
            previousSectionsContext?: string;
            nextSectionTitle?: string;
            documentProfile?: "academico_nbr14724" | "artigo_nbr6022" | "projeto_nbr15287";
            citationStyle?: "nbr10520_2023" | "caixa_alta";
        }
    ) {
        SystemConfig.log('Orchestrator', 'INFO', `Gerando seção com lastro TSAC e orçamento MPL: ${topicId} (${totalPages} págs)`);

        const docFont = context?.docFont || 'Arial';
        const effectiveSumario = context?.sumario || Orchestrator.lastAllocation?.sumario || '';
        const budget = AcademicEngine.getSectionMplBudget(topicId, effectiveSumario, totalPages, docFont);
        const charsPerPage = budget.charsPerPage;
        const targetPages = budget.targetPages;
        const targetChars = budget.targetChars;

        let persistedAllocationMap: Record<string, TsacSectionCitationSlot> | null =
            Orchestrator.lastAllocation?.sectionsAllocation || null;
        if (!persistedAllocationMap && context?.editorContent?.['__tsac_allocation_json__']) {
            try {
                const parsedAlloc = JSON.parse(context.editorContent['__tsac_allocation_json__']);
                if (parsedAlloc && typeof parsedAlloc === 'object') {
                    persistedAllocationMap = parsedAlloc;
                }
            } catch {
                // ignora JSON inválido
            }
        }

        let sectionType: 'intro' | 'development' | 'conclusion' = 'development';
        const upper = topicId.toUpperCase();
        if (upper.includes("INTRODUÇÃO") || upper.includes("INTRODUCAO")) {
            sectionType = 'intro';
        } else if (upper.includes("CONCLUSÃO") || upper.includes("CONCLUSAO") || upper.includes("CONSIDERAÇÕES FINAIS")) {
            sectionType = 'conclusion';
        }

        // Continuidade contextual automática a partir do Sumário e seções já preenchidas
        let previousSectionsContext = context?.previousSectionsContext || "";
        let nextSectionTitle = context?.nextSectionTitle || "";
        if (effectiveSumario && (!previousSectionsContext || !nextSectionTitle)) {
            const ordered = AcademicEngine.getOrderedTextualSections(effectiveSumario).all;
            const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
            const currentIdx = ordered.findIndex((s) => norm(s) === norm(topicId));
            if (currentIdx >= 0) {
                if (!nextSectionTitle && currentIdx + 1 < ordered.length) {
                    nextSectionTitle = ordered[currentIdx + 1];
                }
                if (!previousSectionsContext && context?.editorContent) {
                    for (let pIdx = currentIdx - 1; pIdx >= 0; pIdx--) {
                        const prevKey = ordered[pIdx];
                        const prevRaw = String(context.editorContent[prevKey] || "").trim();
                        if (prevRaw.length >= 120) {
                            const tailSnippet = prevRaw.slice(-420).replace(/\s+/g, " ").trim();
                            previousSectionsContext = `[${prevKey}] ...${tailSnippet}`;
                            break;
                        }
                    }
                }
            }
        }

        // 1. Reaproveita primeiro a ficha de citação já alocada nas Fases 1 e 2 (inclusive após reload via editorContent)
        let citation: any = null;
        const allocatedSlot = Orchestrator.findSlotInAllocationMap(persistedAllocationMap, topicId);
        if (allocatedSlot && allocatedSlot.primaryCitationsForTsacS.length > 0) {
            const topCard = allocatedSlot.primaryCitationsForTsacS[0];
            citation = {
                section: topicId,
                citation: topCard.text,
                reference: topCard.abntReferenceNbr6023 || `${topCard.author} (${topCard.year})`,
                source_link: topCard.officialUrl || "",
                author_year: topCard.nbr10520Parenthetical || `(${topCard.author}, ${topCard.year})`,
            };
        } else if (SystemConfig.statusRAG && persistedAllocationMap && Object.keys(persistedAllocationMap).length > 0 && sectionType !== 'development') {
            // Para Introdução e Conclusão, agrega as 2 principais citações primárias já verificadas para lastrear coerência sem abrir fuga de fontes
            const poolCards: NormalizedVerifiedCitationItem[] = [];
            for (const slot of Object.values(persistedAllocationMap)) {
                for (const card of slot.primaryCitationsForTsacS || []) {
                    if (!poolCards.some(existing => existing.text === card.text)) {
                        poolCards.push(card);
                    }
                    if (poolCards.length >= 2) break;
                }
                if (poolCards.length >= 2) break;
            }
            if (poolCards.length > 0) {
                const firstCard = poolCards[0];
                citation = {
                    section: topicId,
                    citation: firstCard.text,
                    reference: firstCard.abntReferenceNbr6023 || `${firstCard.author} (${firstCard.year})`,
                    source_link: firstCard.officialUrl || "",
                    author_year: firstCard.nbr10520Parenthetical || `(${firstCard.author}, ${firstCard.year})`,
                };
            }
        } else if (SystemConfig.statusRAG) {
            citation = await this.searchAgent.findTheVerbe(topicId, course);
        }

        // Vincula o Objetivo Específico correspondente ao número do capítulo principal (2 -> Obj 1, 3 -> Obj 2, ...)
        const specificObjectives = AcademicEngine.normalizeObjetivosEspecificos(
            context?.matriz?.objetivos_especificos
        );
        let chapterObjetivoEspecifico: string | undefined;
        const rootCapMatch = topicId.trim().match(/^(\d+)(?:\.\d+)*\b/);
        if (rootCapMatch && sectionType === 'development') {
            const capIdx = Number(rootCapMatch[1]) - 2;
            if (capIdx >= 0 && capIdx < specificObjectives.length) {
                chapterObjetivoEspecifico = specificObjectives[capIdx];
            }
        }

        // 2. Escrita com orçamento de páginas MPL + Matriz + TSAC + Continuidade
        const content = await this.writingAgent.compose(
            topicId,
            citation,
            context?.feedback || "",
            targetPages,
            {
                course,
                theme: context?.theme || context?.matriz?.tema,
                problema: context?.matriz?.problema,
                objetivoGeral: context?.matriz?.objetivo_geral,
                objetivosEspecificos: specificObjectives,
                chapterObjetivoEspecifico,
                sectionType,
                sumario: effectiveSumario,
                docFont,
                charsPerPage,
                targetChars,
                primaryCitations: allocatedSlot?.primaryCitationsForTsacS,
                comparativeSupplement: allocatedSlot?.comparativeOnlySupplement,
                previousSectionsContext,
                nextSectionTitle,
                documentProfile: context?.documentProfile,
                citationStyle: context?.citationStyle,
            }
        );

        return {
            success: Boolean(content && content.trim()),
            content,
            citation,
            targetPages,
            targetChars,
            charsPerPage
        };
    }

    async generateResumoOrAbstract(
        kind: "resumo" | "abstract",
        params: {
            course: string;
            theme?: string;
            sumario?: string;
            matriz?: {
                tema?: string;
                problema?: string;
                objetivo_geral?: string;
                objetivos_especificos?: string[];
            } | null;
            editorContent?: Record<string, string>;
            documentProfile?: "academico_nbr14724" | "artigo_nbr6022" | "projeto_nbr15287";
        }
    ): Promise<{ success: boolean; text: string; keywords: string }> {
        const ec = params.editorContent || {};
        const ordered = AcademicEngine.getOrderedTextualSections(params.sumario || "");
        const introText = ec[ordered.intro] || ec["Introdução"] || "";
        const conclusionText = ec[ordered.conclusion] || ec["Conclusão"] || "";
        const devSnippets = ordered.dev
            .map((k) => String(ec[k] || "").trim())
            .filter(Boolean)
            .slice(0, 3)
            .map((t) => t.slice(0, 400))
            .join(" ");

        const res = await this.writingAgent.composeResumoOrAbstract(kind, {
            course: params.course,
            theme: params.theme || params.matriz?.tema,
            problema: params.matriz?.problema,
            objetivoGeral: params.matriz?.objetivo_geral,
            objetivosEspecificos: AcademicEngine.normalizeObjetivosEspecificos(params.matriz?.objetivos_especificos),
            introText,
            devPreview: devSnippets,
            conclusionText,
            resumoText: ec["Resumo (Vernáculo)"] || "",
            resumoKeywords: ec["Resumo (Vernáculo)_keywords"] || "",
            documentProfile: params.documentProfile,
        });
        return {
            success: Boolean(res.text && res.text.trim()),
            text: res.text,
            keywords: res.keywords,
        };
    }

    async generateOptionalOrInstitutionalPage(params: {
        sectionTitle: string;
        course?: string;
        theme?: string;
        editorContent?: Record<string, string>;
        instruction?: string;
    }): Promise<{ success: boolean; content: string }> {
        const ec = params.editorContent || {};
        const content = await this.writingAgent.composeOptionalOrInstitutionalPage({
            sectionTitle: params.sectionTitle,
            course: params.course,
            theme: params.theme,
            institution: ec["meta_institution"] || "",
            student: ec["meta_student"] || "",
            advisor: ec["meta_advisor"] || ec["meta_board_1"] || "",
            existingText: ec[params.sectionTitle] || "",
            instruction: params.instruction,
        });
        return {
            success: Boolean(content && content.trim()),
            content,
        };
    }

    /**
     * Geração integral de toda a parte textual (Introdução -> Desenvolvimento -> Conclusão)
     * + Resumo (Vernáculo) e Abstract (Inglês) conforme ABNT NBR 14724/6028
     * com UMA única ordem, mantendo contexto contínuo e pulando seções já completas.
     */
    async generateFullTextualBody(params: {
        course: string;
        totalPages: number;
        sumario: string;
        theme?: string;
        docFont?: string;
        matriz?: {
            tema?: string;
            problema?: string;
            objetivo_geral?: string;
            objetivos_especificos?: string[];
        } | null;
        editorContent: Record<string, string>;
        activeStructure?: string[];
        documentProfile?: "academico_nbr14724" | "artigo_nbr6022" | "projeto_nbr15287";
        citationStyle?: "nbr10520_2023" | "caixa_alta";
        includeResumoAndAbstract?: boolean;
        skipSubstantialExisting?: boolean;
        signal?: { aborted: boolean };
        onProgress?: (ev: {
            index: number;
            total: number;
            section: string;
            status: "skipped" | "generating" | "done" | "error";
            content?: string;
            keywords?: string;
            targetPages: number;
            targetChars: number;
            errorMessage?: string;
        }) => void;
    }): Promise<{
        completed: number;
        skipped: number;
        generated: number;
        aborted: boolean;
        total: number;
        failedSection?: string;
        errorMessage?: string;
    }> {
        const textualOrdered = AcademicEngine.getOrderedTextualSections(params.sumario || "").all;
        const resumoSections: string[] = [];
        if (params.includeResumoAndAbstract !== false) {
            const active = Array.isArray(params.activeStructure) && params.activeStructure.length > 0
                ? params.activeStructure
                : ["Resumo (Vernáculo)", "Abstract (Inglês)"];
            if (active.includes("Resumo (Vernáculo)")) resumoSections.push("Resumo (Vernáculo)");
            if (active.includes("Abstract (Inglês)")) resumoSections.push("Abstract (Inglês)");
        }
        const ordered = [...textualOrdered, ...resumoSections];
        const skipFilled = params.skipSubstantialExisting !== false;
        const workingContent: Record<string, string> = { ...(params.editorContent || {}) };
        let skipped = 0;
        let generated = 0;
        let completed = 0;

        for (let i = 0; i < ordered.length; i++) {
            if (params.signal?.aborted) {
                return {
                    completed,
                    skipped,
                    generated,
                    aborted: true,
                    total: ordered.length
                };
            }

            const section = ordered[i];
            const isResumoSection = section === "Resumo (Vernáculo)" || section === "Abstract (Inglês)";
            const budget = AcademicEngine.getSectionMplBudget(section, params.sumario, params.totalPages, params.docFont);
            const existing = String(workingContent[section] || "");
            const existingKeys = String(workingContent[`${section}_keywords`] || "").trim();

            const alreadyComplete = isResumoSection
                ? (existing.trim().length >= 450 && /[.!?"”)\]]$/.test(existing.trim()) && existingKeys.length >= 4)
                : AcademicEngine.isSectionTextSubstantial(existing, budget.targetChars);

            if (skipFilled && alreadyComplete) {
                skipped += 1;
                completed += 1;
                params.onProgress?.({
                    index: i,
                    total: ordered.length,
                    section,
                    status: "skipped",
                    content: existing,
                    keywords: isResumoSection ? existingKeys : undefined,
                    targetPages: budget.targetPages,
                    targetChars: budget.targetChars
                });
                continue;
            }

            params.onProgress?.({
                index: i,
                total: ordered.length,
                section,
                status: "generating",
                targetPages: budget.targetPages,
                targetChars: budget.targetChars
            });

            if (isResumoSection) {
                try {
                    const kind = section === "Abstract (Inglês)" ? "abstract" : "resumo";
                    const res = await this.generateResumoOrAbstract(kind, {
                        course: params.course,
                        theme: params.theme,
                        sumario: params.sumario,
                        matriz: params.matriz,
                        editorContent: workingContent,
                        documentProfile: params.documentProfile,
                    });
                    if (!res.success || !res.text.trim()) {
                        throw new Error(`A IA retornou conteúdo vazio para "${section}".`);
                    }
                    workingContent[section] = res.text;
                    if (res.keywords) {
                        workingContent[`${section}_keywords`] = res.keywords;
                    }
                    generated += 1;
                    completed += 1;
                    params.onProgress?.({
                        index: i,
                        total: ordered.length,
                        section,
                        status: "done",
                        content: res.text,
                        keywords: res.keywords,
                        targetPages: budget.targetPages,
                        targetChars: budget.targetChars
                    });
                } catch (err: any) {
                    const errorMessage = String(err?.message || err || `Erro ao gerar "${section}".`);
                    params.onProgress?.({
                        index: i,
                        total: ordered.length,
                        section,
                        status: "error",
                        targetPages: budget.targetPages,
                        targetChars: budget.targetChars,
                        errorMessage
                    });
                    return {
                        completed,
                        skipped,
                        generated,
                        aborted: false,
                        total: ordered.length,
                        failedSection: section,
                        errorMessage
                    };
                }
                continue;
            }

            const nextSectionTitle = i + 1 < textualOrdered.length ? textualOrdered[i + 1] : undefined;
            let previousSectionsContext = "";
            for (let pIdx = Math.min(i - 1, textualOrdered.length - 1); pIdx >= 0; pIdx--) {
                const prevSec = textualOrdered[pIdx];
                const prevText = String(workingContent[prevSec] || "").trim();
                if (prevText.length >= 120) {
                    previousSectionsContext = `[${prevSec}] ...${prevText.slice(-420).replace(/\s+/g, " ").trim()}`;
                    break;
                }
            }

            try {
                const res = await this.generateSection(section, params.course, params.totalPages, {
                    theme: params.theme,
                    docFont: params.docFont,
                    sumario: params.sumario,
                    matriz: params.matriz,
                    editorContent: workingContent,
                    previousSectionsContext,
                    nextSectionTitle
                });
                if (!res.success || !res.content.trim()) {
                    throw new Error(`A IA retornou conteúdo vazio para "${section}".`);
                }
                workingContent[section] = res.content;
                generated += 1;
                completed += 1;
                params.onProgress?.({
                    index: i,
                    total: ordered.length,
                    section,
                    status: "done",
                    content: res.content,
                    targetPages: budget.targetPages,
                    targetChars: budget.targetChars
                });
            } catch (err: any) {
                const errorMessage = String(err?.message || err || `Erro ao gerar "${section}".`);
                params.onProgress?.({
                    index: i,
                    total: ordered.length,
                    section,
                    status: "error",
                    targetPages: budget.targetPages,
                    targetChars: budget.targetChars,
                    errorMessage
                });
                return {
                    completed,
                    skipped,
                    generated,
                    aborted: false,
                    total: ordered.length,
                    failedSection: section,
                    errorMessage
                };
            }
        }

        return {
            completed,
            skipped,
            generated,
            aborted: false,
            total: ordered.length
        };
    }

    async refineSectionText(params: {
        action: "expand" | "condense" | "academic_tone" | "grammar_cohesion";
        sectionTitle: string;
        targetText: string;
        isSelection?: boolean;
        course?: string;
        theme?: string;
        customInstruction?: string;
    }): Promise<{
        success: boolean;
        beforeText: string;
        afterText: string;
        action: "expand" | "condense" | "academic_tone" | "grammar_cohesion";
        isSelection: boolean;
    }> {
        const cleanTarget = String(params.targetText || "").trim();
        if (!cleanTarget) {
            return {
                success: false,
                beforeText: cleanTarget,
                afterText: "",
                action: params.action,
                isSelection: Boolean(params.isSelection),
            };
        }
        const refined = await this.writingAgent.refineSectionExcerpt({
            action: params.action,
            sectionTitle: params.sectionTitle,
            targetText: cleanTarget,
            isSelection: Boolean(params.isSelection),
            course: params.course,
            theme: params.theme,
            customInstruction: params.customInstruction,
        });
        return {
            success: Boolean(refined && refined.trim()),
            beforeText: cleanTarget,
            afterText: refined,
            action: params.action,
            isSelection: Boolean(params.isSelection),
        };
    }
}
