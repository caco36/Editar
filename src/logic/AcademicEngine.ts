
import { SystemConfig } from "../config/SystemConfig.js";
import {
    getMandatorySectionsForProfile,
    isPostTextualSection,
    normalizeAbntDocumentProfile,
    orderStructureByAbnt,
    type AbntDocumentProfile,
} from "./AbntStructureCatalog.js";

/**
 * MOTOR DE ENGENHARIA ACADÊMICA MPL v1.2 - PROTOCOLO DE SINCRONIA FIOCRUZ
 */
export const TEMA_MIN = 34;
export const TEMA_MAX = 84;
export const RENDIMENTO_PAG = 2300; 
export const TIMES_RENDIMENTO_PAG = 2500;

export interface PreTextualPaginationSummary {
    documentProfile: AbntDocumentProfile;
    countedPreTextualPages: number;
    preTextualOffset: number;
    textualStartPage: number;
    sumarioSheets: number;
    breakdown: Array<{ section: string; physicalPages: number; countedPages: number; rule: string }>;
}

export interface ConvertedDocumentPaginationSummary {
    preTextual: PreTextualPaginationSummary;
    chapters: Array<{ number: string; title: string; page: string; textualPage: string; level: number; isPostTextual?: boolean }>;
    sectionStartPages: Record<string, number>;
    totalCountedPages: number;
    isTextFlowActual: boolean;
}

export const AcademicEngine = {
    getCharsPerPage(docFont?: string): number {
        return String(docFont || '').toLowerCase().includes('times')
            ? TIMES_RENDIMENTO_PAG
            : RENDIMENTO_PAG;
    },

    /**
     * Calcula deterministicamente o plano de capítulos principais a partir do número
     * de Objetivos Específicos entregues pela EDITHE (N objetivos = N capítulos de Desenvolvimento).
     */
    calculateChapterStructurePlan(totalPages: number, specificObjectivesCount: number) {
        const safeDevCount = Math.max(1, Math.floor(Number(specificObjectivesCount) || 3));
        const developmentChapterNumbers = Array.from(
            { length: safeDevCount },
            (_, idx) => idx + 2
        );
        return {
            specificObjectivesCount: safeDevCount,
            introChapterNumber: 1 as const,
            developmentChaptersCount: safeDevCount,
            developmentChapterNumbers,
            conclusionChapterNumber: safeDevCount + 2,
            targetSubchaptersCount: this.calculateSubchapters(totalPages)
        };
    },

    calculateSubchapters(totalPages: number): number {
        // 1. Reaproveita exatamente a mesma partição MPL P = I + D + C de calculateVolume
        const vol = this.calculateVolume(totalPages);
        const tsacSizeInPages = 1.5;
        const numSubcapitulos = Math.max(1, Math.floor(vol.development / tsacSizeInPages));

        SystemConfig.log('AcademicEngine', 'INFO', `Cálculo MPL: P=${totalPages}, I=${vol.intro}, C=${vol.conclusion}, D=${vol.development}`);
        SystemConfig.log('AcademicEngine', 'INFO', `Fatiamento TSAC: ${vol.development} / ${tsacSizeInPages} = ${numSubcapitulos} subcapítulos necessários.`);

        return numSubcapitulos;
    },

    calculateVolume(pages: number, docFont?: string) {
        // O limite global do motor é de 1 a 120 páginas.
        // Restrições específicas de planos (ex: 15 a 22) devem ser tratadas via configuração/UI, não no motor central.
        const P = Math.max(1, Math.min(120, pages));
        const introRate = (Number(SystemConfig.mplIntroPercent) || 8.5) / 100;
        const concRate = (Number(SystemConfig.mplConclusionPercent) || 7.0) / 100;
        const introCount = Math.ceil(P * introRate);
        const concCount = Math.ceil((P - introCount) * concRate);
        const devCount = P - (introCount + concCount);
        const charsPerPage = this.getCharsPerPage(docFont);

        return {
            intro: introCount,
            development: devCount,
            conclusion: concCount,
            charsPerPage,
            totalChars: P * charsPerPage,
            intervals: {
                intro: { start: 1, end: introCount },
                development: { start: introCount + 1, end: P - concCount },
                conclusion: { start: (P - concCount) + 1, end: P },
                references: P + 1
            }
        };
    },

    // ATUALIZADO CONFORME QUADRO 17 DO MANUAL FIOCRUZ (Pág 129)
    getSectionStyle(level: number): { weight: string, transform: string, style: string, size: string } {
        switch(level) {
            case 1: return { weight: 'bold', transform: 'none', style: 'normal', size: '12pt' }; // 1 TÍTULO (Negrito, Controlado via JS)
            case 2: return { weight: 'normal', transform: 'none', style: 'normal', size: '12pt' }; // 1.1 TÍTULO (Normal, Controlado via JS)
            case 3: return { weight: 'bold', transform: 'none', style: 'normal', size: '12pt' }; // 1.1.1 Título (Negrito, Caixa Baixa)
            case 4: return { weight: 'normal', transform: 'none', style: 'normal', size: '12pt' }; // 1.1.1.1 Título (Normal, Caixa Baixa)
            case 5: return { weight: 'normal', transform: 'none', style: 'italic', size: '12pt' }; // 1.1.1.1.1 Título (Itálico, Caixa Baixa)
            default: return { weight: 'bold', transform: 'none', style: 'normal', size: '12pt' }; 
        }
    },

    clean(text: string): string {
        return text.replace(/\*\*/g, '').replace(/\*/g, '').replace(/#/g, '').replace(/__/g, '').trim();
    },

    formatSentenceCasePreservingAcronyms(text: string, capitalizeFirst: boolean = true): string {
        const PRESERVED_ACRONYMS = new Set([
            'ABNT', 'BNCC', 'BRASIL', 'CF', 'ECA', 'EJA', 'FIOCRUZ', 'IA', 'IBGE',
            'IES', 'LDB', 'LGPD', 'MEC', 'ONU', 'PNA', 'PNE', 'PNLD', 'SAE',
            'SAEB', 'SUS', 'TCC', 'TDAH', 'TI', 'TIC', 'UBS', 'UNESCO', 'UTI',
            'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XXI'
        ]);
        const lowered = String(text || '').trim().toLowerCase();
        if (!lowered) return '';

        const restored = lowered
            .split(/(\s+)/)
            .map((token) => {
                if (!token || /^\s+$/.test(token)) return token;
                const match = token.match(/^([^a-zà-öø-ÿ0-9]*)([a-zà-öø-ÿ0-9-]+)([^a-zà-öø-ÿ0-9]*)$/i);
                if (!match) return token;
                const [, prefix, core, suffix] = match;
                const upperCore = core.toUpperCase();
                if (PRESERVED_ACRONYMS.has(upperCore)) {
                    return `${prefix}${upperCore}${suffix}`;
                }
                return token;
            })
            .join('');

        if (!capitalizeFirst) return restored;
        return restored.replace(/^([^a-zà-öø-ÿA-ZÀ-ÖØ-ß]*)([a-zà-öø-ÿA-ZÀ-ÖØ-ß])/, (_, pre, first) => `${pre}${first.toUpperCase()}`);
    },

    formatSectionTitleByLevel(rawTitle: string, level: number): string {
        const cleanTitle = this.clean(String(rawTitle || '')).replace(/\s+:\s+/g, ': ');
        const effectiveLevel = level === 0 ? 1 : level;

        if (cleanTitle.includes(':')) {
            const parts = cleanTitle.split(':');
            const rawLeft = parts[0].trim();
            const rawRight = parts.slice(1).join(':').trim();
            const main =
                effectiveLevel <= 2
                    ? rawLeft.toUpperCase()
                    : this.formatSentenceCasePreservingAcronyms(rawLeft, true);
            const sub = this.formatSentenceCasePreservingAcronyms(rawRight, false);
            return `${main}: ${sub}`;
        }

        if (effectiveLevel <= 2) {
            return cleanTitle.toUpperCase();
        }
        return this.formatSentenceCasePreservingAcronyms(cleanTitle, true);
    },

    parseChapters(raw: string): {number: string, title: string, page: string, level: number}[] {
        const lines = raw.split('\n').map(l => l.trim()).filter(l => l.length > 3);
        const chapters: any[] = [];
        
        lines.forEach(line => {
            let cleanLine = this.clean(line);
            cleanLine = cleanLine.replace(/\(ELEMENTO.*?\)/gi, '')
                                 .replace(/\(OBRIGATÓRIO.*?\)/gi, '')
                                 .replace(/\(PÓS-TEXTUAL.*?\)/gi, '')
                                 .replace(/PÁGINA\s*[\d\-\s]+/gi, '')
                                 .replace(/\([\d\-\s]+\)/g, '')
                                 .replace(/^[-•]\s*/, '');
            
            const match = cleanLine.match(/^([\d.]+)\s+(.*?)(?:\.{2,})?\s*(\d*)$/);
            
            if (match) {
                let num = match[1];
                // Remove ponto final se existir (ex: "1." -> "1") para não confundir o nível
                if (num.endsWith('.')) num = num.slice(0, -1);
                
                const level = num.split('.').length;
                // CORREÇÃO 1: Normaliza " : " para ": " removendo espaço antes dos dois pontos
                let rawTitle = match[2].trim().replace(/\s+:\s+/g, ': ');
                if (!rawTitle) rawTitle = "TÍTULO NÃO ESPECIFICADO"; // Fallback para evitar linhas em branco
                chapters.push({ number: num, title: rawTitle, page: "", level: level });
            } else if (cleanLine.toUpperCase().includes('REFERÊNCIAS')) {
                 chapters.push({ number: '', title: 'REFERÊNCIAS', page: "", level: 0 });
            } else if (cleanLine.toUpperCase().includes('CONCLUSÃO') || cleanLine.toUpperCase().includes('CONSIDERAÇÕES FINAIS')) {
                 if (!cleanLine.match(/^[\d.]/)) {
                     chapters.push({ number: '', title: cleanLine, page: "", level: 1 });
                 }
            }
        });
        return chapters;
    },

    repaginate(chapters: any[], totalPages: number) {
        const vol = this.calculateVolume(totalPages);
        let currentVirtualPage = vol.intervals.development.start;
        const devEnd = vol.intervals.development.end;
        
        const devItems = chapters.filter(c => {
            const t = c.title.toUpperCase();
            return !t.includes('INTRODUÇÃO') && !t.includes('CONCLUSÃO') && !t.includes('REFERÊNCIAS') && !t.includes('CONSIDERAÇÕES FINAIS');
        });

        const totalItems = devItems.length || 1;
        const pageBudget = devEnd - currentVirtualPage;
        const incrementPerItem = pageBudget / totalItems; // Pura matemática, sem travas arbitrárias

        // Algoritmo do Claude para evitar gêmeos (variação pseudo-aleatória)
        const seed = (str: string) => {
            let h = 0;
            for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
            return Math.abs(h);
        };

        return chapters.map(ch => {
            const t = ch.title.toUpperCase();
            if (t.includes('INTRODUÇÃO')) ch.page = vol.intervals.intro.start.toString();
            else if (t.includes('CONCLUSÃO') || t.includes('CONSIDERAÇÕES FINAIS')) ch.page = vol.intervals.conclusion.start.toString();
            else if (t.includes('REFERÊNCIAS')) ch.page = vol.intervals.references.toString();
            else {
                if (ch.level === 1 && currentVirtualPage > vol.intervals.development.start) {
                    currentVirtualPage = Math.ceil(currentVirtualPage);
                }
                ch.page = Math.floor(currentVirtualPage).toString();
                
                // Adiciona a variação do Claude para quebrar a simetria (gêmeos)
                let variation = 0;
                if (ch.level === 1) variation = (seed(ch.title) % 2);
                else if (ch.level === 3) variation = -0.2; // Pequena variação para nível 3
                
                currentVirtualPage = Math.min(devEnd, currentVirtualPage + incrementPerItem + variation);
            }
            return ch;
        });
    },

    estimateSumarioSheetCount(
        chapters: Array<{ number: string; title: string; level: number }>,
        docFont: string = 'Arial'
    ): number {
        if (!Array.isArray(chapters) || chapters.length === 0) return 1;
        const isTimes = String(docFont || '').toLowerCase().includes('times');
        const maxTitleCharsPerLine = isTimes ? 54 : 50;
        let sheet = 1;
        let usedHeightMm = 30 + 6.35 + 8; // MARGIN_TOP + título SUMÁRIO + espaçamento
        const maxY = 297 - 20; // PAGE_H - MARGIN_BOTTOM

        for (const ch of chapters) {
            const formatted = this.formatSectionTitleByLevel(ch.title || '', ch.level || 1);
            const wrappedLines = Math.max(1, Math.ceil(formatted.length / maxTitleCharsPerLine));
            const entryHeightMm = wrappedLines * 6.5 + 1.2;
            if (usedHeightMm + wrappedLines * 6.5 > maxY) {
                sheet += 1;
                usedHeightMm = 30;
            }
            usedHeightMm += entryHeightMm;
        }
        return Math.max(1, sheet);
    },

    calculatePreTextualPagination(params: {
        activeStructure?: string[];
        editorContent?: Record<string, string>;
        sumarioRaw?: string;
        totalPages?: number;
        docFont?: string;
        documentProfile?: AbntDocumentProfile | string;
    }): PreTextualPaginationSummary {
        const documentProfile = normalizeAbntDocumentProfile(params?.documentProfile);
        if (documentProfile === 'artigo_nbr6022') {
            return {
                documentProfile,
                countedPreTextualPages: 0,
                preTextualOffset: 0,
                textualStartPage: 1,
                sumarioSheets: 0,
                breakdown: [],
            };
        }

        const ec = params?.editorContent || {};
        const docFont = params?.docFont || 'Arial';
        const defaultStruct = getMandatorySectionsForProfile(documentProfile);
        const rawStructure =
            Array.isArray(params?.activeStructure) && params.activeStructure.length > 0
                ? params.activeStructure
                : defaultStruct;
        const orderedPre = orderStructureByAbnt(rawStructure).filter((s) => !isPostTextualSection(s));
        const orderedPost = orderStructureByAbnt(rawStructure).filter(
            (s) => isPostTextualSection(s) && s !== 'Referências' && s !== 'REFERÊNCIAS'
        );

        const parsedChapters = params?.sumarioRaw ? this.parseChapters(params.sumarioRaw) : [];
        const existingTitlesNorm = new Set(
            parsedChapters.map((c) => String(c.title || '').trim().toUpperCase())
        );
        const postTocEntries = orderedPost
            .filter((s) => !existingTitlesNorm.has(s.trim().toUpperCase()))
            .map((s) => ({ number: '', title: s.toUpperCase(), level: 0 }));
        const sumarioSheets = this.estimateSumarioSheetCount(
            [...parsedChapters, ...postTocEntries],
            docFont
        );

        const breakdown: Array<{ section: string; physicalPages: number; countedPages: number; rule: string }> = [];
        let counted = 0;

        for (const sec of orderedPre) {
            if (sec === 'Capa') {
                breakdown.push({
                    section: sec,
                    physicalPages: 1,
                    countedPages: 0,
                    rule: 'ABNT NBR 14724: elemento externo não entra na contagem.',
                });
                continue;
            }
            if (sec === 'Ficha Catalográfica') {
                breakdown.push({
                    section: sec,
                    physicalPages: 1,
                    countedPages: 0,
                    rule: 'ABNT NBR 14724: verso da folha de rosto / ficha catalográfica não entra na contagem.',
                });
                continue;
            }
            if (sec === 'Sumário') {
                counted += sumarioSheets;
                breakdown.push({
                    section: sec,
                    physicalPages: sumarioSheets,
                    countedPages: sumarioSheets,
                    rule: 'Contado sem numeração impressa.',
                });
                continue;
            }
            if (sec === 'Folha de Rosto' || sec === 'Folha de Aprovação') {
                counted += 1;
                breakdown.push({
                    section: sec,
                    physicalPages: 1,
                    countedPages: 1,
                    rule: sec === 'Folha de Rosto'
                        ? 'Início oficial da contagem (pág. 1 oculta).'
                        : 'Contada sem numeração impressa.',
                });
                continue;
            }
            if (sec === 'Dedicatória' || sec === 'Epígrafe') {
                const rawTxt = String(ec[sec] || '').trim();
                const pagesCount = rawTxt.length > 1400 ? 2 : 1;
                counted += pagesCount;
                breakdown.push({
                    section: sec,
                    physicalPages: pagesCount,
                    countedPages: pagesCount,
                    rule: 'Pré-textual opcional ativo (contado sem numeração impressa).',
                });
                continue;
            }

            const bodyText =
                sec === 'Autores'
                    ? `${ec['meta_student'] || ''}\n${ec['meta_bio'] || ''}`
                    : String(ec[sec] || '');
            const paged = this.paginateSectionText(bodyText, {
                docFont,
                hasHeadingOnFirstPage: true,
                startPageNumber: null,
            });
            const pagesCount = Math.max(1, paged.length);
            counted += pagesCount;
            breakdown.push({
                section: sec,
                physicalPages: pagesCount,
                countedPages: pagesCount,
                rule: 'Contada sem numeração impressa.',
            });
        }

        return {
            documentProfile,
            countedPreTextualPages: counted,
            preTextualOffset: counted,
            textualStartPage: counted + 1,
            sumarioSheets,
            breakdown,
        };
    },

    computeConvertedDocumentPagination(params: {
        activeStructure?: string[];
        editorContent?: Record<string, string>;
        sumarioRaw?: string;
        totalPages?: number;
        docFont?: string;
        documentProfile?: AbntDocumentProfile | string;
    }): ConvertedDocumentPaginationSummary {
        const totalPages = Math.max(10, Number(params?.totalPages) || 22);
        const docFont = params?.docFont || 'Arial';
        const ec = params?.editorContent || {};
        const sumarioRaw = String(params?.sumarioRaw || ec['Sumário'] || '').trim();
        const preTextual = this.calculatePreTextualPagination({
            activeStructure: params?.activeStructure,
            editorContent: ec,
            sumarioRaw,
            totalPages,
            docFont,
            documentProfile: params?.documentProfile,
        });

        const vol = this.calculateVolume(totalPages, docFont);
        const repaginated = sumarioRaw ? this.repaginate(this.parseChapters(sumarioRaw), totalPages) : [];
        const rawStructure =
            Array.isArray(params?.activeStructure) && params.activeStructure.length > 0
                ? params.activeStructure
                : getMandatorySectionsForProfile(preTextual.documentProfile);
        const postSections = orderStructureByAbnt(rawStructure).filter(
            (s) => isPostTextualSection(s) && s !== 'Referências' && s !== 'REFERÊNCIAS'
        );

        const existingNorm = new Set(
            repaginated.map((c) => String(c.title || '').trim().toUpperCase())
        );
        const extraPostItems = postSections
            .filter((s) => !existingNorm.has(s.trim().toUpperCase()))
            .map((s) => ({
                number: '',
                title: s.toUpperCase(),
                page: '',
                level: 0,
                isPostTextual: true,
                rawSectionName: s,
            }));

        const textualChapters = repaginated.filter(
            (ch) => !String(ch.title || '').toUpperCase().includes('REFERÊNCIAS')
        );
        const refChapter = repaginated.find((ch) =>
            String(ch.title || '').toUpperCase().includes('REFERÊNCIAS')
        );

        const allTextualFilled =
            textualChapters.length > 0 &&
            textualChapters.every((ch) => {
                const key = `${ch.number ? ch.number + ' ' : ''}${ch.title}`.trim();
                return Boolean(String(ec[key] || ec[ch.title] || '').trim());
            });

        const isTimes = String(docFont).toLowerCase().includes('times');
        const charsPerLineBody = isTimes ? 86 : 80;
        const charsPerLineQuote = isTimes ? 64 : 58;
        const linesPerPage = 39;
        const isArtigo = preTextual.documentProfile === 'artigo_nbr6022';

        const countBodyBlockLines = (rawText: string): number => {
            const paras = String(rawText || '')
                .replace(/\r\n/g, '\n')
                .split(/\n+/)
                .map((p) => p.trim())
                .filter(Boolean);
            let total = 0;
            for (const rawP of paras) {
                const cleaned = rawP.replace(/\*\*(.*?)\*\*/g, '$1').replace(/__(.*?)__/g, '$1').trim();
                if (!cleaned) continue;
                if (/^>\s*/.test(cleaned)) {
                    const quoteBody = cleaned.replace(/^>\s*/, '').trim();
                    const qLines = Math.max(1, Math.ceil(quoteBody.length / charsPerLineQuote));
                    total += Math.max(2, qLines * 0.63 + 0.85);
                } else if (/^(?:Quadro|Tabela|Figura|Gr[áa]fico|Mapa|Fluxograma|Organograma|Imagem|Foto|Diagrama|Ilustra[çc][ãa]o)\s+\d+/i.test(cleaned)) {
                    const cLines = Math.max(1, Math.ceil(cleaned.length / charsPerLineBody));
                    total += cLines * 0.76 + 0.5;
                } else if (/^Fonte:/i.test(cleaned)) {
                    const fLines = Math.max(1, Math.ceil(cleaned.length / charsPerLineBody));
                    total += fLines * 0.63 + 0.55;
                } else {
                    const effectiveChars = Math.max(1, cleaned.length + 5); // compensa recuo de 1,25cm na 1ª linha
                    total += Math.max(1, Math.ceil(effectiveChars / charsPerLineBody));
                }
            }
            return Math.max(1, total);
        };

        const sectionStartPages: Record<string, number> = {};
        const convertedChapters: Array<{ number: string; title: string; page: string; textualPage: string; level: number; isPostTextual?: boolean }> = [];
        let lastDocPage = preTextual.textualStartPage;

        if (allTextualFilled) {
            let currentPage = preTextual.textualStartPage;
            let usedLines = 0;

            if (isArtigo) {
                usedLines = 22; // abertura NBR 6022 (título, autores, resumo, abstract) na pág. 1
            }

            textualChapters.forEach((ch, idx) => {
                const key = `${ch.number ? ch.number + ' ' : ''}${ch.title}`.trim();
                const isLevel1 = ch.level === 1 || idx === 0;
                const headingFull = `${ch.number ? ch.number + ' ' : ''}${this.formatSectionTitleByLevel(ch.title, ch.level)}`.trim();
                const hLines = Math.max(1, Math.ceil(headingFull.length / charsPerLineBody));

                if (!isArtigo && isLevel1) {
                    if (idx > 0) {
                        currentPage += 1;
                        usedLines = 0;
                    }
                } else {
                    if (usedLines > 0) usedLines += 1;
                    if (usedLines + hLines + 2.65 > linesPerPage) {
                        currentPage += 1;
                        usedLines = 0;
                    }
                }

                const startPg = currentPage;
                sectionStartPages[key] = startPg;
                sectionStartPages[ch.title] = startPg;

                usedLines += hLines + 0.63;
                const bodyTxt = String(ec[key] || ec[ch.title] || '').trim();
                const bodyLines = countBodyBlockLines(bodyTxt);
                usedLines += bodyLines;

                while (usedLines > linesPerPage) {
                    currentPage += 1;
                    usedLines -= linesPerPage;
                }

                const textualRelative = Math.max(1, startPg - preTextual.preTextualOffset);
                convertedChapters.push({
                    number: ch.number,
                    title: ch.title,
                    page: String(startPg),
                    textualPage: String(textualRelative),
                    level: ch.level,
                });
            });

            // Referências
            if (!isArtigo || usedLines > linesPerPage - 10) {
                currentPage += 1;
                usedLines = 0;
            } else {
                usedLines += 2;
            }
            const refStartPg = currentPage;
            sectionStartPages['Referências'] = refStartPg;
            sectionStartPages['REFERÊNCIAS'] = refStartPg;
            const rawRefs = String(ec['Referências'] || ec['REFERÊNCIAS'] || '').trim();
            const refPaged = this.paginateSectionText(rawRefs, {
                docFont,
                hasHeadingOnFirstPage: true,
                linesPerPage: 38,
                startPageNumber: refStartPg,
            });
            currentPage = refStartPg + Math.max(1, refPaged.length) - 1;

            if (refChapter) {
                convertedChapters.push({
                    number: '',
                    title: 'REFERÊNCIAS',
                    page: String(refStartPg),
                    textualPage: String(Math.max(1, refStartPg - preTextual.preTextualOffset)),
                    level: 0,
                });
            }

            // Pós-textuais opcionais ativos
            for (const post of extraPostItems) {
                currentPage += 1;
                const postStartPg = currentPage;
                sectionStartPages[post.rawSectionName] = postStartPg;
                sectionStartPages[post.title] = postStartPg;
                const postTxt = String(ec[post.rawSectionName] || '').trim();
                const postPaged = this.paginateSectionText(postTxt, {
                    docFont,
                    hasHeadingOnFirstPage: true,
                    startPageNumber: postStartPg,
                });
                currentPage = postStartPg + Math.max(1, postPaged.length) - 1;

                convertedChapters.push({
                    number: '',
                    title: post.title,
                    page: String(postStartPg),
                    textualPage: String(Math.max(1, postStartPg - preTextual.preTextualOffset)),
                    level: 0,
                    isPostTextual: true,
                });
            }
            lastDocPage = currentPage;
        } else {
            const offset = preTextual.preTextualOffset;
            for (const ch of repaginated) {
                const rawNum = parseInt(String(ch.page || ''), 10);
                const textualNum = Number.isFinite(rawNum) && rawNum > 0 ? rawNum : 1;
                const convertedNum = textualNum + offset;
                const key = `${ch.number ? ch.number + ' ' : ''}${ch.title}`.trim();
                sectionStartPages[key] = convertedNum;
                sectionStartPages[ch.title] = convertedNum;
                if (String(ch.title || '').toUpperCase().includes('REFERÊNCIAS')) {
                    sectionStartPages['Referências'] = convertedNum;
                    sectionStartPages['REFERÊNCIAS'] = convertedNum;
                }
                convertedChapters.push({
                    number: ch.number,
                    title: ch.title,
                    page: String(convertedNum),
                    textualPage: String(textualNum),
                    level: ch.level,
                });
                lastDocPage = Math.max(lastDocPage, convertedNum);
            }

            if (!sectionStartPages['Referências']) {
                const refEst = vol.intervals.references + offset;
                sectionStartPages['Referências'] = refEst;
                sectionStartPages['REFERÊNCIAS'] = refEst;
                lastDocPage = Math.max(lastDocPage, refEst);
            }

            extraPostItems.forEach((post, pIdx) => {
                const postEst = (sectionStartPages['Referências'] || vol.intervals.references + offset) + 1 + pIdx;
                sectionStartPages[post.rawSectionName] = postEst;
                sectionStartPages[post.title] = postEst;
                convertedChapters.push({
                    number: '',
                    title: post.title,
                    page: String(postEst),
                    textualPage: String(Math.max(1, postEst - offset)),
                    level: 0,
                    isPostTextual: true,
                });
                lastDocPage = Math.max(lastDocPage, postEst);
            });
        }

        return {
            preTextual,
            chapters: convertedChapters,
            sectionStartPages,
            totalCountedPages: lastDocPage,
            isTextFlowActual: allTextualFilled,
        };
    },

    renderTOC(
        raw: string,
        totalPages: number,
        docFont: string = 'Arial',
        opts?: {
            mode?: 'phase1_textual' | 'converted_final';
            paginationState?: {
                activeStructure?: string[];
                editorContent?: Record<string, string>;
                documentProfile?: AbntDocumentProfile | string;
                docFont?: string;
                pages?: number;
                sumario?: string;
            };
        }
    ): string {
        let chapters: Array<{ number: string; title: string; page: string; level: number }>;
        if (opts?.mode === 'converted_final' && opts.paginationState) {
            chapters = this.computeConvertedDocumentPagination({
                activeStructure: opts.paginationState.activeStructure,
                editorContent: opts.paginationState.editorContent,
                sumarioRaw: raw || opts.paginationState.sumario || '',
                totalPages: totalPages || opts.paginationState.pages || 22,
                docFont: docFont || opts.paginationState.docFont || 'Arial',
                documentProfile: opts.paginationState.documentProfile,
            }).chapters;
        } else {
            chapters = this.repaginate(this.parseChapters(raw), totalPages);
        }

        // CSS ABNT RESTAURADO: Fonte customizada, 12pt, Negrito, Centralizado
        let html = `<div style="text-align:center; font-weight:bold; font-size:12pt; margin-bottom:1.5cm; font-family: ${docFont}, sans-serif; color: #000;">SUMÁRIO</div>`;

        chapters.forEach(ch => {
            const style = this.getSectionStyle(ch.level === 0 ? 1 : ch.level);
            
            // CORREÇÃO DEFINITIVA ABNT / QUADRO 17 FIOCRUZ:
            // Níveis 1 e 2: CAIXA ALTA antes de ':'; Níveis 3, 4 e 5: apenas 1ª letra maiúscula (+ siglas)
            const displayTitle = this.formatSectionTitleByLevel(ch.title, ch.level);

            // CSS ABNT RESTAURADO: Grid Otimizado V5 (48px | 1fr | 35px), Fonte, 12pt
            html += `
                <div style="display:grid; grid-template-columns: 48px 1fr 35px; gap:4px; margin-bottom:6px; font-size:12pt; font-family: ${docFont}, sans-serif; color: #000; line-height: 1.2;">
                    
                    <div style="font-weight:${style.weight}; font-style:${style.style}; align-self:start;">${ch.number}</div>
                    
                    <div style="position:relative; overflow:hidden; font-weight:${style.weight}; text-transform:${style.transform}; font-style:${style.style}; align-self:end; width:100%;">
                        <div style="position:absolute; bottom:4px; width:100%; border-bottom:1px dotted #000; z-index:1;"></div>
                        <span style="background:#fff; position:relative; z-index:2; padding-right:4px; line-height:1.2; display: inline;">
                            ${displayTitle}
                        </span>
                    </div>

                    <div style="align-self:end; justify-self:end; background:#fff; position:relative; z-index:2; padding-left:2px; font-weight:normal;">${ch.page}</div>
                </div>
            `;
        });
        return html;
    },

    normalizeObjetivosEspecificos(raw: any): string[] {
        const splitPackedText = (txt: string): string[] => {
            const trimmed = String(txt || '').trim();
            if (!trimmed) return [];
            if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
                try {
                    const parsed = JSON.parse(trimmed);
                    if (Array.isArray(parsed)) {
                        const arr = parsed.map((x) => String(x ?? '').trim()).filter(Boolean);
                        if (arr.length >= 2) return arr;
                    }
                } catch {
                    // segue fallback textual
                }
            }
            if (/[\r\n]/.test(trimmed)) {
                const lines = trimmed
                    .split(/\r?\n/)
                    .map((s) => s.replace(/^(?:\d+[.)]|[-•*])\s+/, '').trim())
                    .filter(Boolean);
                if (lines.length >= 2) return lines;
            }
            if (trimmed.includes(';')) {
                const semi = trimmed
                    .split(';')
                    .map((s) => s.replace(/^(?:\d+[.)]|[-•*])\s+/, '').trim())
                    .filter(Boolean);
                if (semi.length >= 2) return semi;
            }
            const inlineNumbered = trimmed
                .split(/\s*(?:^|\s)\d+[.)]\s+/)
                .map((s) => s.trim())
                .filter(Boolean);
            if (inlineNumbered.length >= 2) return inlineNumbered;
            return [trimmed.replace(/^(?:\d+[.)]|[-•*])\s+/, '').trim()].filter(Boolean);
        };

        if (!raw) return [];
        if (typeof raw === 'string') {
            return splitPackedText(raw);
        }
        if (Array.isArray(raw)) {
            const result: string[] = [];
            for (const item of raw) {
                if (item === null || item === undefined) continue;
                const s = String(item).trim();
                if (!s) continue;
                const parts = splitPackedText(s);
                result.push(...parts);
            }
            return result;
        }
        return [];
    },

    getSectionStartPage(
        section: string,
        sumarioRaw: string,
        totalPages: number,
        paginationState?: {
            activeStructure?: string[];
            editorContent?: Record<string, string>;
            documentProfile?: AbntDocumentProfile | string;
            docFont?: string;
            pages?: number;
            sumario?: string;
        }
    ): { pageNumber: number | null; isNumbered: boolean } {
        const sec = String(section || '').trim();
        const lower = sec.toLowerCase();
        const preTextual = [
            'capa',
            'folha de rosto',
            'ficha catalográfica',
            'ficha catalografica',
            'errata',
            'folha de aprovação',
            'folha de aprovacao',
            'autores',
            'dedicatória',
            'dedicatoria',
            'epígrafe',
            'epigrafe',
            'agradecimentos',
            'resumo',
            'abstract',
            'sumário',
            'sumario'
        ];
        if (
            !sec ||
            preTextual.some((p) => lower === p) ||
            lower.includes('resumo') ||
            lower.includes('abstract') ||
            lower.startsWith('lista de ')
        ) {
            return { pageNumber: null, isNumbered: false };
        }

        if (paginationState) {
            const converted = this.computeConvertedDocumentPagination({
                activeStructure: paginationState.activeStructure,
                editorContent: paginationState.editorContent,
                sumarioRaw: sumarioRaw || paginationState.sumario || '',
                totalPages: totalPages || paginationState.pages || 22,
                docFont: paginationState.docFont || 'Arial',
                documentProfile: paginationState.documentProfile,
            });
            const normTarget = sec.replace(/\s+/g, ' ').trim().toLowerCase();
            if (lower.includes('referência') || lower === 'referencias') {
                return {
                    pageNumber: converted.sectionStartPages['Referências'] || converted.preTextual.textualStartPage + totalPages,
                    isNumbered: true,
                };
            }
            for (const k of Object.keys(converted.sectionStartPages)) {
                if (k.replace(/\s+/g, ' ').trim().toLowerCase() === normTarget) {
                    return { pageNumber: converted.sectionStartPages[k], isNumbered: true };
                }
            }
            const foundCh = converted.chapters.find((ch) => {
                const full = `${ch.number ? ch.number + ' ' : ''}${ch.title}`.replace(/\s+/g, ' ').trim().toLowerCase();
                return (
                    full === normTarget ||
                    String(ch.title || '').replace(/\s+/g, ' ').trim().toLowerCase() === normTarget ||
                    (ch.number && normTarget.startsWith(String(ch.number).toLowerCase() + ' '))
                );
            });
            if (foundCh && foundCh.page) {
                const parsed = parseInt(String(foundCh.page), 10);
                if (Number.isFinite(parsed) && parsed > 0) {
                    return { pageNumber: parsed, isNumbered: true };
                }
            }
        }

        const vol = this.calculateVolume(totalPages || 22);
        if (lower.includes('referência') || lower === 'referencias') {
            return { pageNumber: vol.intervals.references, isNumbered: true };
        }
        if (
            lower.startsWith('glossário') || lower.startsWith('glossario') ||
            lower.startsWith('apêndice') || lower.startsWith('apendice') ||
            lower.startsWith('anexo') ||
            lower === 'índice' || lower === 'indice' || lower.includes('índice remissivo')
        ) {
            return { pageNumber: vol.intervals.references + 1, isNumbered: true };
        }

        if (sumarioRaw && sumarioRaw.trim()) {
            const chapters = this.repaginate(this.parseChapters(sumarioRaw), totalPages || 22);
            const normTarget = sec.replace(/\s+/g, ' ').trim().toLowerCase();
            const found = chapters.find((ch) => {
                const full = `${ch.number ? ch.number + ' ' : ''}${ch.title}`.replace(/\s+/g, ' ').trim().toLowerCase();
                return (
                    full === normTarget ||
                    String(ch.title || '').replace(/\s+/g, ' ').trim().toLowerCase() === normTarget ||
                    (ch.number && normTarget.startsWith(String(ch.number).toLowerCase() + ' '))
                );
            });
            if (found && found.page) {
                const parsed = parseInt(String(found.page), 10);
                if (Number.isFinite(parsed) && parsed > 0) {
                    return { pageNumber: parsed, isNumbered: true };
                }
            }
        }

        if (lower.includes('introdução') || lower.includes('introducao')) {
            return { pageNumber: vol.intervals.intro.start, isNumbered: true };
        }
        if (lower.includes('conclusão') || lower.includes('conclusao') || lower.includes('considerações finais')) {
            return { pageNumber: vol.intervals.conclusion.start, isNumbered: true };
        }
        return { pageNumber: vol.intervals.development.start, isNumbered: true };
    },

    paginateSectionText(
        text: string,
        opts?: {
            docFont?: string;
            hasHeadingOnFirstPage?: boolean;
            startPageNumber?: number | null;
            charsPerLine?: number;
            linesPerPage?: number;
            headingLines?: number;
        }
    ): Array<{ pageIndex: number; pageNumber: number | null; paragraphs: string[]; text: string }> {
        const isTimes = String(opts?.docFont || '').toLowerCase().includes('times');
        const charsPerLine = Math.max(30, Math.floor(opts?.charsPerLine ?? (isTimes ? 72 : 66)));
        const linesPerPage = Math.max(12, Math.floor(opts?.linesPerPage ?? 35));
        const hasHeading = opts?.hasHeadingOnFirstPage !== false;
        const headingLines = hasHeading ? Math.max(0, Math.floor(opts?.headingLines ?? 5)) : 0;
        const startPageNumber = typeof opts?.startPageNumber === 'number' && opts.startPageNumber > 0
            ? opts.startPageNumber
            : null;

        const normalized = String(text || '').replace(/\r\n/g, '\n').trim();
        if (!normalized) {
            return [{
                pageIndex: 0,
                pageNumber: startPageNumber,
                paragraphs: [],
                text: ''
            }];
        }

        const rawParagraphs = normalized
            .split(/\n+/)
            .map((p) => p.replace(/\s+/g, ' ').trim())
            .filter(Boolean);

        const wrapParagraphToLines = (paragraph: string): string[] => {
            const words = paragraph.split(/\s+/).filter(Boolean);
            const lines: string[] = [];
            let current = '';
            for (const word of words) {
                if (!current) {
                    current = word;
                } else if (current.length + 1 + word.length <= charsPerLine) {
                    current += ' ' + word;
                } else {
                    lines.push(current);
                    current = word;
                }
            }
            if (current) lines.push(current);
            return lines;
        };

        const pages: Array<{ pageIndex: number; pageNumber: number | null; paragraphs: string[]; text: string }> = [];
        let currentParagraphs: string[] = [];
        let usedLines = headingLines;

        const flushPage = () => {
            const idx = pages.length;
            pages.push({
                pageIndex: idx,
                pageNumber: startPageNumber !== null ? startPageNumber + idx : null,
                paragraphs: currentParagraphs,
                text: currentParagraphs.join('\n\n')
            });
            currentParagraphs = [];
            usedLines = 0;
        };

        for (const para of rawParagraphs) {
            let pendingLines = wrapParagraphToLines(para);
            while (pendingLines.length > 0) {
                const gap = currentParagraphs.length > 0 ? 1 : 0;
                const available = linesPerPage - usedLines - gap;

                if (available <= 0 || (available < 2 && pendingLines.length > available && currentParagraphs.length > 0)) {
                    flushPage();
                    continue;
                }

                if (pendingLines.length <= available) {
                    currentParagraphs.push(pendingLines.join(' '));
                    usedLines += gap + pendingLines.length;
                    pendingLines = [];
                } else {
                    const takeCount = Math.max(1, available);
                    currentParagraphs.push(pendingLines.slice(0, takeCount).join(' '));
                    usedLines += gap + takeCount;
                    pendingLines = pendingLines.slice(takeCount);
                    flushPage();
                }
            }
        }

        if (currentParagraphs.length > 0 || pages.length === 0) {
            flushPage();
        }

        return pages;
    },

    getOrderedTextualSections(sumarioRaw: string): {
        intro: string;
        dev: string[];
        conclusion: string;
        all: string[];
    } {
        const chapters = sumarioRaw ? this.parseChapters(sumarioRaw) : [];
        let intro = 'Introdução';
        let conclusion = 'Conclusão';
        const dev: string[] = [];

        for (const ch of chapters) {
            const full = ch.number ? `${ch.number} ${ch.title}` : ch.title;
            const upper = (ch.title || '').toUpperCase();
            if (upper.includes('INTRODUÇÃO') || upper.includes('INTRODUCAO')) {
                intro = full;
            } else if (upper.includes('CONCLUSÃO') || upper.includes('CONCLUSAO') || upper.includes('CONSIDERAÇÕES FINAIS')) {
                conclusion = full;
            } else if (upper.includes('REFERÊNCIAS') || upper.includes('REFERENCIAS')) {
                // pós-textual não entra no corpo textual dissertativo
            } else {
                dev.push(full);
            }
        }

        const effectiveDev = dev.length > 0 ? dev : ['Desenvolvimento'];
        return {
            intro,
            dev: effectiveDev,
            conclusion,
            all: [intro, ...effectiveDev, conclusion]
        };
    },

    calculateDevelopmentBudgets(
        sumarioRaw: string,
        totalPages: number,
        docFont?: string
    ): Record<string, { targetPages: number; targetChars: number }> {
        const vol = this.calculateVolume(totalPages || 22, docFont);
        const chapters = sumarioRaw ? this.repaginate(this.parseChapters(sumarioRaw), totalPages || 22) : [];
        const devItems = chapters.filter((ch) => {
            const u = (ch.title || '').toUpperCase();
            return !u.includes('INTRODUÇÃO') && !u.includes('INTRODUCAO') &&
                   !u.includes('CONCLUSÃO') && !u.includes('CONCLUSAO') &&
                   !u.includes('CONSIDERAÇÕES FINAIS') && !u.includes('REFERÊNCIAS') &&
                   !u.includes('REFERENCIAS');
        });

        const budgets: Record<string, { targetPages: number; targetChars: number }> = {};
        if (devItems.length === 0) {
            budgets['Desenvolvimento'] = {
                targetPages: vol.development,
                targetChars: Math.round(vol.development * vol.charsPerPage)
            };
            return budgets;
        }

        // Agrupa os itens de desenvolvimento pelas páginas exatas atribuídas pelo repaginate
        // para garantir que nenhum capítulo ou subcapítulo ultrapasse seu intervalo no Sumário.
        const devStartPage = vol.intervals.development.start;
        const devEndExclusive = vol.intervals.conclusion.start;

        const groups: Array<{ startPage: number; items: Array<{ item: any; hasChild: boolean; weight: number }> }> = [];
        devItems.forEach((item, idx) => {
            const numPrefix = item.number ? `${item.number}.` : '';
            const hasChild = Boolean(numPrefix) && devItems.some((other) => other.number && other.number.startsWith(numPrefix));
            const weight = hasChild ? 0.75 : 1.5;
            const rawPage = parseInt(String(item.page || ''), 10);
            const resolvedPage = Number.isFinite(rawPage)
                ? Math.max(devStartPage, Math.min(devEndExclusive - 1, rawPage))
                : devStartPage;
            const effectivePage = idx === 0 ? devStartPage : resolvedPage;

            const lastGroup = groups[groups.length - 1];
            if (!lastGroup || effectivePage > lastGroup.startPage) {
                groups.push({
                    startPage: effectivePage,
                    items: [{ item, hasChild, weight }]
                });
            } else {
                lastGroup.items.push({ item, hasChild, weight });
            }
        });

        groups.forEach((group, gIdx) => {
            const nextStartPage = gIdx + 1 < groups.length
                ? Math.max(group.startPage + 1, groups[gIdx + 1].startPage)
                : Math.max(group.startPage + 1, devEndExclusive);
            const slotPages = Math.max(0.5, nextStartPage - group.startPage);

            if (group.items.length === 1) {
                const only = group.items[0].item;
                const key = `${only.number ? only.number + ' ' : ''}${only.title}`.trim();
                const targetPages = Math.round(slotPages * 10) / 10;
                budgets[key] = {
                    targetPages,
                    targetChars: Math.round(targetPages * vol.charsPerPage)
                };
                return;
            }

            const totalTenths = Math.max(group.items.length * 2, Math.round(slotPages * 10));
            const weightSum = group.items.reduce((acc, entry) => acc + entry.weight, 0) || group.items.length;
            const exactTenths = group.items.map((entry) => (totalTenths * entry.weight) / weightSum);
            const floorTenths = exactTenths.map((v) => Math.max(2, Math.floor(v)));
            let diff = totalTenths - floorTenths.reduce((a, b) => a + b, 0);

            if (diff > 0) {
                const ranked = exactTenths
                    .map((v, idx) => ({ idx, frac: v - Math.floor(v), isLeaf: !group.items[idx].hasChild }))
                    .sort((a, b) => (b.frac - a.frac) || (Number(b.isLeaf) - Number(a.isLeaf)) || (a.idx - b.idx));
                for (let i = 0; i < diff; i++) {
                    floorTenths[ranked[i % ranked.length].idx] += 1;
                }
            } else if (diff < 0) {
                const ranked = floorTenths
                    .map((v, idx) => ({ idx, val: v, isMother: group.items[idx].hasChild }))
                    .sort((a, b) => (b.val - a.val) || (Number(b.isMother) - Number(a.isMother)));
                let safety = 0;
                while (diff < 0 && safety < 50) {
                    const candidate = ranked.find((r) => floorTenths[r.idx] > 2);
                    if (!candidate) break;
                    floorTenths[candidate.idx] -= 1;
                    diff += 1;
                    safety += 1;
                }
            }

            group.items.forEach((entry, idx) => {
                const key = `${entry.item.number ? entry.item.number + ' ' : ''}${entry.item.title}`.trim();
                const targetPages = Math.round((floorTenths[idx] / 10) * 10) / 10;
                budgets[key] = {
                    targetPages,
                    targetChars: Math.round(targetPages * vol.charsPerPage)
                };
            });
        });

        return budgets;
    },

    getSectionMplBudget(
        section: string,
        sumarioRaw: string,
        totalPages: number,
        docFont?: string
    ): { targetPages: number; targetChars: number; charsPerPage: number; totalDevPages: number } {
        const vol = this.calculateVolume(totalPages || 22, docFont);
        const sec = String(section || '').trim();
        const upper = sec.toUpperCase();

        if (upper.includes('RESUMO') || upper.includes('ABSTRACT')) {
            return {
                targetPages: 1,
                targetChars: 1500,
                charsPerPage: vol.charsPerPage,
                totalDevPages: vol.development
            };
        }

        if (upper.includes('INTRODUÇÃO') || upper.includes('INTRODUCAO')) {
            return {
                targetPages: vol.intro,
                targetChars: Math.round(vol.intro * vol.charsPerPage),
                charsPerPage: vol.charsPerPage,
                totalDevPages: vol.development
            };
        }

        if (upper.includes('CONCLUSÃO') || upper.includes('CONCLUSAO') || upper.includes('CONSIDERAÇÕES FINAIS')) {
            return {
                targetPages: vol.conclusion,
                targetChars: Math.round(vol.conclusion * vol.charsPerPage),
                charsPerPage: vol.charsPerPage,
                totalDevPages: vol.development
            };
        }

        const devBudgets = this.calculateDevelopmentBudgets(sumarioRaw, totalPages || 22, docFont);
        if (devBudgets[sec]) {
            return {
                ...devBudgets[sec],
                charsPerPage: vol.charsPerPage,
                totalDevPages: vol.development
            };
        }

        const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
        const normSec = norm(sec);
        for (const [k, val] of Object.entries(devBudgets) as Array<[string, { targetPages: number; targetChars: number }]>) {
            if (norm(k) === normSec) {
                return { targetPages: val.targetPages, targetChars: val.targetChars, charsPerPage: vol.charsPerPage, totalDevPages: vol.development };
            }
        }
        const numMatch = sec.match(/^(\d+(?:\.\d+)*)\b/);
        if (numMatch) {
            const prefix = `${numMatch[1]} `;
            for (const [k, val] of Object.entries(devBudgets) as Array<[string, { targetPages: number; targetChars: number }]>) {
                if (k.startsWith(prefix)) {
                    return { targetPages: val.targetPages, targetChars: val.targetChars, charsPerPage: vol.charsPerPage, totalDevPages: vol.development };
                }
            }
        }

        const fallbackPages = Math.max(1, Math.round((vol.development / Math.max(1, Object.keys(devBudgets).length)) * 2) / 2);
        return {
            targetPages: fallbackPages,
            targetChars: Math.round(fallbackPages * vol.charsPerPage),
            charsPerPage: vol.charsPerPage,
            totalDevPages: vol.development
        };
    },

    isSectionTextSubstantial(text: string, targetChars: number): boolean {
        const trimmed = String(text || '').trim();
        if (!trimmed) return false;
        const minExpected = Math.max(450, Math.round((Number(targetChars) || 2300) * 0.45));
        if (trimmed.length < minExpected) return false;
        // Detecta frases cortadas no meio (ex.: "...aprender não é")
        return /[.!?"”)\]]$/.test(trimmed);
    }
};