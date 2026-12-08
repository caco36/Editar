import { jsPDF } from "jspdf";
import {
    AlignmentType,
    BorderStyle,
    Document,
    Header,
    ImageRun,
    LeaderType,
    Packer,
    PageNumber,
    Paragraph,
    SectionType,
    TabStopPosition,
    TabStopType,
    TextRun,
} from "docx";
import { AcademicEngine } from "../logic/AcademicEngine.js";
import {
    isPostTextualSection,
    normalizeAbntCitationStyle,
    normalizeAbntDocumentProfile,
    orderStructureByAbnt,
    type AbntCitationStyle,
    type AbntDocumentProfile,
} from "../logic/AbntStructureCatalog.js";
import { classifyParagraphAbntRole, parseAbntReferencesList } from "../logic/AbntQualityAudit.js";

export interface ExportableProjectState {
    course?: string;
    theme?: string;
    pages?: number;
    docFont?: string;
    documentProfile?: AbntDocumentProfile;
    citationStyle?: AbntCitationStyle;
    sumario?: string;
    activeStructure?: string[];
    editorContent?: Record<string, string>;
}

export interface ExportFileResult {
    fileName: string;
    blob: Blob;
    byteLength: number;
    pageCount?: number;
    countedPreTextualPages?: number;
    textualStartPage?: number;
    sectionStartPages?: Record<string, number>;
}

function sanitizeFileSlug(raw: string): string {
    const clean = String(raw || "trabalho_academico")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .toLowerCase();
    return (clean || "trabalho_academico").slice(0, 60);
}

function decodeImageDataUrl(dataUrl?: string): { bytes: Uint8Array; format: "PNG" | "JPEG" } | null {
    const raw = String(dataUrl || "").trim();
    const match = raw.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i);
    if (!match) return null;
    const ext = match[1].toLowerCase();
    const b64 = match[2].replace(/\s+/g, "");
    let bytes: Uint8Array;
    if (typeof atob === "function") {
        const binary = atob(b64);
        bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
    } else {
        const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        const lookup = new Uint8Array(256);
        for (let i = 0; i < chars.length; i++) lookup[chars.charCodeAt(i)] = i;
        const cleanLen = b64.endsWith("==") ? b64.length - 2 : b64.endsWith("=") ? b64.length - 1 : b64.length;
        bytes = new Uint8Array(Math.floor((cleanLen * 3) / 4));
        let p = 0;
        for (let i = 0; i < cleanLen; i += 4) {
            const c1 = lookup[b64.charCodeAt(i)];
            const c2 = lookup[b64.charCodeAt(i + 1)];
            const c3 = i + 2 < cleanLen ? lookup[b64.charCodeAt(i + 2)] : 0;
            const c4 = i + 3 < cleanLen ? lookup[b64.charCodeAt(i + 3)] : 0;
            bytes[p++] = (c1 << 2) | (c2 >> 4);
            if (i + 2 < cleanLen) bytes[p++] = ((c2 & 15) << 4) | (c3 >> 2);
            if (i + 3 < cleanLen) bytes[p++] = ((c3 & 3) << 6) | c4;
        }
    }
    return {
        bytes,
        format: ext === "png" ? "PNG" : "JPEG",
    };
}

function cleanAcademicMarkdown(raw: string, preserveHash = false): string {
    let text = String(raw || "")
        .replace(/\r\n/g, "\n")
        .replace(/\*\*(.*?)\*\*/g, "$1")
        .replace(/__(.*?)__/g, "$1")
        .replace(/(^|\s)\*([^*\n]+)\*(?=\s|[.,;:!?)]|$)/g, "$1$2");
    if (!preserveHash) {
        text = text.replace(/^\s{0,3}#{1,6}\s+/gm, "");
    }
    return text.trim();
}

function normalizePdfText(raw: string, preserveHash = false): string {
    return cleanAcademicMarkdown(raw, preserveHash)
        .replace(/\u00A0/g, " ")
        .replace(/[\u200B-\u200D\uFEFF]/g, "")
        .replace(/[→⇒]/g, "->")
        .replace(/←/g, "<-")
        .replace(/↔/g, "<->")
        .replace(/≥/g, ">=")
        .replace(/≤/g, "<=")
        .replace(/≠/g, "!=")
        .replace(/≈/g, "~")
        .replace(/[•▪◦]/g, "-")
        .replace(/…/g, "...");
}

function splitParagraphs(raw: string): string[] {
    return String(raw || "")
        .replace(/\r\n/g, "\n")
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean);
}

function triggerBrowserDownload(blob: Blob, fileName: string) {
    if (typeof document === "undefined" || typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
        return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
        try {
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        } catch {
            // noop
        }
    }, 1000);
}

function resolveDocumentMeta(state: ExportableProjectState) {
    const ec = state.editorContent || {};
    const documentProfile = normalizeAbntDocumentProfile(state.documentProfile);
    const citationStyle = normalizeAbntCitationStyle(state.citationStyle);
    const themeParts = String(state.theme || "").split(":");
    const inst = (ec["meta_institution"] || "[INSTITUIÇÃO DE ENSINO]").trim();
    const headerText = (ec["meta_header_text"] || "").trim();
    const repeatHeader = ec["meta_header_repeat"] === "1";
    const logoDataUrl = (ec["meta_logo_dataurl"] || "").trim();
    const author = (ec["meta_student"] || "[NOME DO AUTOR]").trim();
    const title = (ec["meta_title"] || themeParts[0]?.trim() || "[TÍTULO DO TRABALHO]").trim();
    const subtitle = (ec["meta_subtitle"] || (themeParts[1] ? themeParts[1].trim() : "")).trim();
    const city = (ec["meta_city"] || "[CIDADE]").trim();
    const year = (ec["meta_year"] || String(new Date().getFullYear())).trim();
    const advisor = (ec["meta_advisor"] || ec["meta_board_1"] || "[NOME DO ORIENTADOR]").trim();
    const courseName = (state.course || "Graduação").trim();
    const natureDefault =
        documentProfile === "projeto_nbr15287"
            ? `Projeto de pesquisa apresentado ao Curso de ${courseName} da ${inst} como requisito de qualificação acadêmica.`
            : `Trabalho de Conclusão de Curso apresentado ao Curso de ${courseName} da ${inst} como requisito parcial para obtenção do título acadêmico.`;
    const nature = (ec["meta_nature"] || natureDefault).trim();
    const approvalStatement =
        documentProfile === "projeto_nbr15287"
            ? `Este Projeto de Pesquisa foi julgado adequado para qualificação no Curso de ${courseName} da ${inst} e aprovado em sua forma final pela banca examinadora.`
            : `Este Trabalho de Conclusão de Curso foi julgado adequado para a obtenção do título acadêmico no Curso de ${courseName} da ${inst} e aprovado em sua forma final pela banca examinadora.`;
    const approvalDate = (ec["meta_approval_date"] || "[DATA DE APROVAÇÃO]").trim();
    const board1 = (ec["meta_board_1"] || advisor || "____________________________________").trim();
    const board2 = (ec["meta_board_2"] || "____________________________________").trim();
    const board3 = (ec["meta_board_3"] || "____________________________________").trim();
    const citeName = (ec["meta_cite_name"] || `${author.split(/\s+/).slice(-1)[0]?.toUpperCase() || "AUTOR"}, ${author}`).trim();
    const cdu = (ec["meta_ficha_cdu"] || "CDU 001.8").trim();
    const crb = (ec["meta_ficha_crb"] || "Ficha catalográfica elaborada conforme padrão ABNT").trim();
    const fichaText = (ec["Ficha Catalográfica"] || "").trim();
    const authorBio = (ec["meta_bio"] || "").trim();
    const docFont = String(state.docFont || "Arial").toLowerCase().includes("times") ? "Times New Roman" : "Arial";
    const totalPages = Math.max(10, Number(state.pages) || 22);
    const sumarioRaw = String(ec["Sumário"] || state.sumario || "").trim();
    const defaultStruct =
        documentProfile === "artigo_nbr6022"
            ? ["Autores", "Resumo (Vernáculo)", "Abstract (Inglês)"]
            : documentProfile === "projeto_nbr15287"
            ? ["Capa", "Folha de Rosto", "Sumário"]
            : ["Capa", "Folha de Rosto", "Ficha Catalográfica", "Folha de Aprovação", "Resumo (Vernáculo)", "Abstract (Inglês)", "Sumário"];
    const activeStructure = orderStructureByAbnt(
        Array.isArray(state.activeStructure) && state.activeStructure.length > 0 ? state.activeStructure : defaultStruct
    );

    return {
        ec,
        documentProfile,
        citationStyle,
        inst,
        headerText,
        repeatHeader,
        logoDataUrl,
        author,
        authorBio,
        title,
        subtitle,
        city,
        year,
        advisor,
        courseName,
        nature,
        approvalStatement,
        approvalDate,
        board1,
        board2,
        board3,
        citeName,
        cdu,
        crb,
        fichaText,
        docFont,
        totalPages,
        sumarioRaw,
        activeStructure,
    };
}

function buildTextualParts(sumarioRaw: string, ec: Record<string, string>) {
    const chapters = sumarioRaw ? AcademicEngine.parseChapters(sumarioRaw) : [];
    const textualSections = chapters.filter((ch) => !String(ch.title || "").toUpperCase().includes("REFERÊNCIAS"));
    if (textualSections.length === 0) {
        return [
            { number: "1", title: "INTRODUÇÃO", level: 1, key: "1 INTRODUÇÃO", text: ec["1 INTRODUÇÃO"] || ec["Introdução"] || "" },
            { number: "2", title: "DESENVOLVIMENTO", level: 1, key: "2 DESENVOLVIMENTO", text: ec["2 DESENVOLVIMENTO"] || ec["Desenvolvimento"] || "" },
            { number: "3", title: "CONCLUSÃO", level: 1, key: "3 CONCLUSÃO", text: ec["3 CONCLUSÃO"] || ec["Conclusão"] || "" },
        ];
    }

    return textualSections.map((ch) => {
        const key = `${ch.number ? ch.number + " " : ""}${ch.title}`.trim();
        const text = ec[key] || ec[ch.title] || "";
        return {
            number: ch.number,
            title: ch.title,
            level: ch.level || 1,
            key,
            text,
        };
    });
}

function resolveReferencesLines(ec: Record<string, string>): string[] {
    const raw = String(ec["Referências"] || ec["REFERÊNCIAS"] || "").trim();
    if (!raw) return ["(Nenhuma referência bibliográfica registrada até o momento.)"];
    const entries = parseAbntReferencesList(raw);
    if (entries.length === 0) return ["(Nenhuma referência bibliográfica registrada até o momento.)"];
    return [...entries].sort((a, b) => a.localeCompare(b, "pt-BR", { sensitivity: "base" }));
}

export async function exportProjectToPdf(
    state: ExportableProjectState,
    options: { download?: boolean } = {}
): Promise<ExportFileResult> {
    const meta = resolveDocumentMeta(state);
    const pagination = AcademicEngine.computeConvertedDocumentPagination({
        activeStructure: meta.activeStructure,
        editorContent: meta.ec,
        sumarioRaw: meta.sumarioRaw,
        totalPages: meta.totalPages,
        docFont: meta.docFont,
        documentProfile: meta.documentProfile,
    });
    const pdfFont = meta.docFont === "Times New Roman" ? "times" : "helvetica";
    const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    const decodedLogo = decodeImageDataUrl(meta.logoDataUrl);

    const MARGIN_LEFT = 30;
    const MARGIN_RIGHT = 20;
    const MARGIN_TOP = 30;
    const MARGIN_BOTTOM = 20;
    const PAGE_W = 210;
    const PAGE_H = 297;
    const CONTENT_W = PAGE_W - MARGIN_LEFT - MARGIN_RIGHT; // 160mm

    let isFirstPage = true;
    let abntNumericPage = meta.documentProfile === "artigo_nbr6022" ? 1 : pagination.preTextual.textualStartPage;
    let hasStartedNumberedPages = meta.documentProfile === "artigo_nbr6022";
    let inTextualOrPost = meta.documentProfile === "artigo_nbr6022";

    const addHeaderStamp = (showNumber: boolean) => {
        if (showNumber) {
            doc.setFont(pdfFont, "normal");
            doc.setFontSize(10);
            doc.text(String(abntNumericPage), PAGE_W - MARGIN_RIGHT, 20, { align: "right" });
        }
        if (meta.repeatHeader && inTextualOrPost) {
            if (decodedLogo) {
                try {
                    doc.addImage(decodedLogo.bytes, decodedLogo.format, MARGIN_LEFT, 10, 12, 12);
                } catch {
                    // ignora falha de logo
                }
            }
            if (meta.headerText || meta.inst) {
                const headerX = decodedLogo ? MARGIN_LEFT + 15 : MARGIN_LEFT;
                const reservePageNumW = showNumber ? 16 : 0;
                const maxHdrW = Math.max(40, PAGE_W - MARGIN_RIGHT - reservePageNumW - headerX);
                doc.setFont(pdfFont, "bold");
                doc.setFontSize(8.5);
                const fittedHdr = doc.splitTextToSize(normalizePdfText(meta.headerText || meta.inst), maxHdrW)[0] || "";
                if (fittedHdr) {
                    doc.text(fittedHdr, headerX, 17);
                }
            }
        }
    };

    const newPage = (numbered: boolean) => {
        if (!isFirstPage) {
            doc.addPage();
            if (numbered) {
                if (hasStartedNumberedPages) {
                    abntNumericPage += 1;
                } else {
                    hasStartedNumberedPages = true;
                }
            }
        } else if (numbered) {
            hasStartedNumberedPages = true;
        }
        isFirstPage = false;
        addHeaderStamp(numbered);
        return MARGIN_TOP;
    };

    const drawCenteredBlock = (text: string, y: number, bold = false, size = 12, lineH = 6.35): number => {
        doc.setFont(pdfFont, bold ? "bold" : "normal");
        doc.setFontSize(size);
        const lines = doc.splitTextToSize(normalizePdfText(text), CONTENT_W);
        for (const line of lines) {
            doc.text(line, PAGE_W / 2, y, { align: "center" });
            y += lineH;
        }
        return y;
    };

    const drawJustifiedLine = (lineText: string, x: number, y: number, targetW: number) => {
        const words = lineText.trim().split(/\s+/).filter(Boolean);
        if (words.length <= 1) {
            doc.text(lineText.trim(), x, y);
            return;
        }
        const wordsWidth = words.reduce((sum, w) => sum + doc.getTextWidth(w), 0);
        const normalSpace = Math.max(0.6, doc.getTextWidth(" "));
        const gap = (targetW - wordsWidth) / (words.length - 1);
        if (gap <= 0 || gap > normalSpace * 5.2) {
            doc.text(lineText.trim(), x, y);
            return;
        }
        let cursorX = x;
        for (let wi = 0; wi < words.length; wi++) {
            const word = words[wi];
            doc.text(word, cursorX, y);
            cursorX += doc.getTextWidth(word) + gap;
        }
    };

    const drawParagraphs = (
        paragraphs: string[],
        startY: number,
        opts: {
            numbered: boolean;
            indentMm?: number;
            blockLeftOffsetMm?: number;
            align?: "left" | "justify";
            lineH?: number;
            fontSize?: number;
            italic?: boolean;
            bold?: boolean;
            afterGapMm?: number;
            preserveHash?: boolean;
        }
    ): number => {
        let y = startY;
        const lineH = opts.lineH ?? 6.35;
        const indentMm = opts.indentMm ?? 12.5;
        const blockLeftOffsetMm = opts.blockLeftOffsetMm ?? 0;
        const blockLeftX = MARGIN_LEFT + blockLeftOffsetMm;
        const blockW = Math.max(30, CONTENT_W - blockLeftOffsetMm);
        const fontSize = opts.fontSize ?? 12;
        const fontStyle = opts.bold ? "bold" : opts.italic ? "italic" : "normal";
        doc.setFont(pdfFont, fontStyle);
        doc.setFontSize(fontSize);

        for (const rawPara of paragraphs) {
            const para = normalizePdfText(rawPara, Boolean(opts.preserveHash));
            if (!para) continue;
            const firstLineW = Math.max(30, blockW - indentMm);
            const rawWords = para.split(/\s+/).filter(Boolean);
            const words: string[] = [];
            for (const w of rawWords) {
                if (doc.getTextWidth(w) > blockW) {
                    const broken = doc.splitTextToSize(w, blockW) as string[];
                    words.push(...broken);
                } else {
                    words.push(w);
                }
            }

            const lines: Array<{ text: string; isFirst: boolean }> = [];
            let cur = "";
            let first = true;

            for (const w of words) {
                const limitW = first ? firstLineW : blockW;
                const candidate = cur ? `${cur} ${w}` : w;
                if (doc.getTextWidth(candidate) <= limitW) {
                    cur = candidate;
                } else {
                    if (cur) lines.push({ text: cur, isFirst: first });
                    first = false;
                    cur = w;
                }
            }
            if (cur) lines.push({ text: cur, isFirst: first });

            for (let li = 0; li < lines.length; li++) {
                if (y > PAGE_H - MARGIN_BOTTOM) {
                    y = newPage(opts.numbered);
                    doc.setFont(pdfFont, fontStyle);
                    doc.setFontSize(fontSize);
                }
                const item = lines[li];
                const x = item.isFirst ? blockLeftX + indentMm : blockLeftX;
                const targetW = item.isFirst ? firstLineW : blockW;
                const isLast = li === lines.length - 1;
                if (opts.align === "justify" && !isLast && item.text.includes(" ")) {
                    drawJustifiedLine(item.text, x, y, targetW);
                } else {
                    doc.text(item.text, x, y);
                }
                y += lineH;
            }
            y += opts.afterGapMm ?? 0;
        }
        return y;
    };

    const drawKeywordsRow = (label: string, keysRaw: string, startY: number, fontSize: number, lineH: number, numbered: boolean): number => {
        let y = startY;
        if (y > PAGE_H - MARGIN_BOTTOM) y = newPage(numbered);
        doc.setFont(pdfFont, "bold");
        doc.setFontSize(fontSize);
        doc.text(label, MARGIN_LEFT, y);
        const labelW = doc.getTextWidth(label);
        doc.setFont(pdfFont, "normal");
        const kLines = doc.splitTextToSize(normalizePdfText(keysRaw), Math.max(30, CONTENT_W - labelW)) as string[];
        if (kLines[0]) {
            doc.text(kLines[0], MARGIN_LEFT + labelW, y);
        }
        for (let ki = 1; ki < kLines.length; ki++) {
            y += lineH;
            if (y > PAGE_H - MARGIN_BOTTOM) {
                y = newPage(numbered);
                doc.setFont(pdfFont, "normal");
                doc.setFontSize(fontSize);
            }
            doc.text(kLines[ki], MARGIN_LEFT, y);
        }
        return y + lineH;
    };

    /**
     * Renderiza corpo textual com suporte automático às regras ABNT:
     * - Corpo padrão: fonte 12pt, espaçamento 1,5 (6.35mm), recuo 1,25cm (12.5mm), justificado, sem folga extra entre parágrafos
     * - Citações diretas longas (>3 linhas): recuo 4 cm (40mm), fonte 10pt, simples, justificado, sem aspas
     * - Legendas de Ilustração/Tabela: topo sem recuo
     * - Fonte: fonte 10pt, simples, sem recuo
     */
    const drawAbntBodyBlocks = (paragraphs: string[], startY: number, numbered: boolean): number => {
        let y = startY;
        for (const rawPara of paragraphs) {
            const classified = classifyParagraphAbntRole(rawPara);
            if (!classified.text) continue;
            if (classified.role === "long_quote") {
                y += 2.0;
                y = drawParagraphs([classified.text], y, {
                    numbered,
                    blockLeftOffsetMm: 40,
                    indentMm: 0,
                    align: "justify",
                    lineH: 4.0,
                    fontSize: 10,
                    afterGapMm: 3.5,
                });
            } else if (classified.role === "caption") {
                y += 1.5;
                y = drawParagraphs([classified.text], y, {
                    numbered,
                    indentMm: 0,
                    align: "left",
                    lineH: 4.8,
                    fontSize: 11,
                    bold: true,
                    afterGapMm: 1.5,
                });
            } else if (classified.role === "fonte") {
                y = drawParagraphs([classified.text], y, {
                    numbered,
                    indentMm: 0,
                    align: "left",
                    lineH: 4.0,
                    fontSize: 10,
                    afterGapMm: 3.5,
                });
            } else {
                y = drawParagraphs([classified.text], y, {
                    numbered,
                    indentMm: 12.5,
                    align: "justify",
                    lineH: 6.35,
                    fontSize: 12,
                    afterGapMm: 0,
                });
            }
        }
        return y;
    };

    const isArtigo = meta.documentProfile === "artigo_nbr6022";
    let currentY = MARGIN_TOP;

    interface SumarioRenderSlot {
        sheetPage: number;
        y: number;
        dotsStartX: number;
        ch: { number: string; title: string; page: string; level: number };
    }
    const sumarioSlots: SumarioRenderSlot[] = [];

    if (isArtigo) {
        // =========================================================================
        // FLUXO NATIVO ARTIGO CIENTÍFICO (ABNT NBR 6022)
        // Abre direto na pág. 1: Título, Subtítulo, Autor(es) + filiação, Resumo, Abstract e Seções contínuas
        // =========================================================================
        let y = newPage(true);

        if (decodedLogo) {
            try {
                doc.addImage(decodedLogo.bytes, decodedLogo.format, PAGE_W / 2 - 10, y - 8, 20, 20);
                y += 16;
            } catch {
                // noop
            }
        }
        if (meta.headerText) {
            y = drawCenteredBlock(meta.headerText.toUpperCase(), y, true, 9.5, 4.8);
            y += 2;
        }

        y = drawCenteredBlock(meta.title.toUpperCase(), y, true, 12, 6.2);
        if (meta.subtitle) {
            y = drawCenteredBlock(meta.subtitle, y + 1, false, 11.5, 5.8);
        }
        y += 5;

        // Autoria + filiação / minicurrículo
        doc.setFont(pdfFont, "bold");
        doc.setFontSize(11);
        doc.text(normalizePdfText(meta.author), PAGE_W - MARGIN_RIGHT, y, { align: "right" });
        y += 5;
        if (meta.authorBio || meta.inst) {
            doc.setFont(pdfFont, "italic");
            doc.setFontSize(9.5);
            const bioLine = normalizePdfText(meta.authorBio || meta.inst);
            const bioLines = doc.splitTextToSize(bioLine, 120);
            for (const bl of bioLines) {
                doc.text(bl, PAGE_W - MARGIN_RIGHT, y, { align: "right" });
                y += 4.3;
            }
        }
        y += 6;

        // RESUMO (NBR 6028: 100-250 palavras)
        const resumoBody = (meta.ec["Resumo (Vernáculo)"] || "").trim();
        const resumoKeys = (meta.ec["Resumo (Vernáculo)_keywords"] || "").trim();
        if (resumoBody) {
            doc.setFont(pdfFont, "bold");
            doc.setFontSize(11.5);
            doc.text("RESUMO", MARGIN_LEFT, y);
            y += 5.5;
            y = drawParagraphs(splitParagraphs(resumoBody), y, {
                numbered: true,
                indentMm: 0,
                align: "justify",
                lineH: 4.8,
                fontSize: 10.5,
                afterGapMm: 2.0,
            });
            if (resumoKeys) {
                y = drawKeywordsRow("Palavras-chave: ", resumoKeys, y + 1, 10.5, 4.8, true);
                y += 2;
            }
        }

        // ABSTRACT (se preenchido)
        const absBody = (meta.ec["Abstract (Inglês)"] || "").trim();
        const absKeys = (meta.ec["Abstract (Inglês)_keywords"] || "").trim();
        if (absBody) {
            if (y > PAGE_H - 45) y = newPage(true);
            doc.setFont(pdfFont, "bold");
            doc.setFontSize(11.5);
            doc.text("ABSTRACT", MARGIN_LEFT, y);
            y += 5.5;
            y = drawParagraphs(splitParagraphs(absBody), y, {
                numbered: true,
                indentMm: 0,
                align: "justify",
                lineH: 4.8,
                fontSize: 10.5,
                afterGapMm: 2.0,
            });
            if (absKeys) {
                y = drawKeywordsRow("Keywords: ", absKeys, y + 1, 10.5, 4.8, true);
                y += 2;
            }
        }

        currentY = y + 4;
    } else {
        // =========================================================================
        // 1. PRÉ-TEXTUAIS NBR 14724 / NBR 15287 (sem numeração impressa)
        // =========================================================================
        const preSections = meta.activeStructure.filter((s) => !isPostTextualSection(s));

        for (const sec of preSections) {
            let y = newPage(false);

            if (sec === "Capa") {
                if (decodedLogo) {
                    try {
                        doc.addImage(decodedLogo.bytes, decodedLogo.format, PAGE_W / 2 - 12, y - 6, 24, 24);
                        y += 22;
                    } catch {
                        // ignora imagem incompatível
                    }
                }
                if (meta.headerText) {
                    y = drawCenteredBlock(meta.headerText.toUpperCase(), y, true, 10, 5.5);
                    y += 3;
                }
                y = drawCenteredBlock(meta.inst.toUpperCase(), y, true, 12, 6.35);
                y += 14;
                y = drawCenteredBlock(meta.author.toUpperCase(), y, true, 12, 6.35);

                doc.setFont(pdfFont, "bold");
                doc.setFontSize(12);
                const tLines = doc.splitTextToSize(normalizePdfText(meta.title.toUpperCase()), CONTENT_W);
                doc.setFont(pdfFont, "normal");
                const sLines = meta.subtitle ? (doc.splitTextToSize(normalizePdfText(meta.subtitle), CONTENT_W) as string[]) : [];
                const titleBlockH = (tLines.length + sLines.length) * 6.35 + (sLines.length > 0 ? 2 : 0);
                const maxTitleBottom = PAGE_H - 42;
                const idealTitleY = Math.max(y + 18, 145);
                const titleY = Math.max(y + 8, Math.min(idealTitleY, maxTitleBottom - titleBlockH));
                const nextY = drawCenteredBlock(meta.title.toUpperCase(), titleY, true, 12, 6.35);
                if (meta.subtitle) {
                    drawCenteredBlock(meta.subtitle, nextY + 2, false, 12, 6.35);
                }
                doc.setFont(pdfFont, "bold");
                doc.setFontSize(12);
                doc.text(normalizePdfText(meta.city.toUpperCase()), PAGE_W / 2, PAGE_H - 32, { align: "center" });
                doc.text(normalizePdfText(meta.year), PAGE_W / 2, PAGE_H - 25, { align: "center" });
                continue;
            }

            if (sec === "Folha de Rosto") {
                y = drawCenteredBlock(meta.author.toUpperCase(), y, true, 12, 6.35);
                y = drawCenteredBlock(meta.title.toUpperCase(), Math.max(y + 28, 118), true, 12, 6.35);
                if (meta.subtitle) {
                    y = drawCenteredBlock(meta.subtitle, y + 2, false, 12, 6.35);
                }
                y = Math.max(y + 16, 158);
                y = drawParagraphs([meta.nature, `Orientador(a): ${meta.advisor}`], y, {
                    numbered: false,
                    blockLeftOffsetMm: 80, // MARGIN_LEFT (30) + 80 = x 110 (width = 80mm)
                    indentMm: 0,
                    align: "justify",
                    lineH: 4.4,
                    fontSize: 10,
                    afterGapMm: 3.5,
                });
                if (y > PAGE_H - 38) {
                    y = newPage(false);
                }
                doc.setFont(pdfFont, "bold");
                doc.setFontSize(12);
                doc.text(normalizePdfText(meta.city.toUpperCase()), PAGE_W / 2, PAGE_H - 32, { align: "center" });
                doc.text(normalizePdfText(meta.year), PAGE_W / 2, PAGE_H - 25, { align: "center" });
                continue;
            }

            if (sec === "Ficha Catalográfica") {
                y = drawCenteredBlock("FICHA CATALOGRÁFICA", y, true, 12, 6.35);
                y = 185;
                doc.setDrawColor(40, 40, 40);
                doc.rect(38, y, 134, 72);
                doc.setFont(pdfFont, "normal");
                doc.setFontSize(10);
                const resKeys = (meta.ec["Resumo (Vernáculo)_keywords"] || `${meta.courseName}. Pesquisa acadêmica.`).trim();
                const defaultFicha = `${meta.citeName}\n    ${meta.title}${meta.subtitle ? `: ${meta.subtitle}` : ""} / ${meta.author}. — ${meta.city}, ${meta.year}.\n    ${meta.totalPages} f.\n\n    Orientador(a): ${meta.advisor}.\n    Trabalho de Conclusão de Curso (${meta.courseName}) — ${meta.inst}, ${meta.city}, ${meta.year}.\n\n    1. ${resKeys.replace(/\./g, "  ")}\n    I. Título.   ${meta.cdu}`;
                const fichaBody = normalizePdfText(meta.fichaText || defaultFicha);
                const fLines = doc.splitTextToSize(fichaBody, 122);
                let fy = y + 8;
                for (const fl of fLines.slice(0, 11)) {
                    doc.text(fl, 44, fy);
                    fy += 4.8;
                }
                doc.setFontSize(8.5);
                doc.text(normalizePdfText(meta.crb), PAGE_W / 2, y + 68, { align: "center" });
                continue;
            }

            if (sec === "Folha de Aprovação") {
                y = drawCenteredBlock(meta.author.toUpperCase(), y, true, 12, 6.35);
                y = drawCenteredBlock(meta.title.toUpperCase(), y + 10, true, 12, 6.35);
                if (meta.subtitle) {
                    y = drawCenteredBlock(meta.subtitle, y + 2, false, 12, 6.35);
                }
                y += 12;
                y = drawParagraphs([meta.approvalStatement], y, {
                    numbered: false,
                    blockLeftOffsetMm: 80,
                    indentMm: 0,
                    align: "justify",
                    lineH: 4.4,
                    fontSize: 10,
                    afterGapMm: 4,
                });
                y += 8;
                if (y > PAGE_H - 95) {
                    y = newPage(false);
                }
                doc.setFont(pdfFont, "normal");
                doc.setFontSize(11);
                doc.text(normalizePdfText(`Aprovado em: ${meta.approvalDate}`), MARGIN_LEFT, y);
                y += 16;
                doc.setFont(pdfFont, "bold");
                doc.text("BANCA EXAMINADORA", PAGE_W / 2, y, { align: "center" });
                y += 16;
                const boardMembers = [
                    { name: meta.board1, role: "Orientador(a)" },
                    { name: meta.board2, role: "Membro da Banca" },
                    { name: meta.board3, role: "Membro da Banca" },
                ];
                const remainingH = PAGE_H - MARGIN_BOTTOM - y;
                const memberStep = Math.max(18, Math.min(24, Math.floor(remainingH / boardMembers.length)));
                for (const bm of boardMembers) {
                    if (y + 12 > PAGE_H - MARGIN_BOTTOM) {
                        y = newPage(false) + 8;
                    }
                    doc.line(55, y, 155, y);
                    doc.setFont(pdfFont, "normal");
                    doc.setFontSize(10.5);
                    doc.text(normalizePdfText(bm.name), PAGE_W / 2, y + 5, { align: "center" });
                    doc.setFontSize(9.5);
                    doc.text(bm.role, PAGE_W / 2, y + 10, { align: "center" });
                    y += memberStep;
                }
                continue;
            }

            if (sec === "Dedicatória") {
                const content = (meta.ec["Dedicatória"] || "").trim() || "(Dedicatória aguardando preenchimento.)";
                const paras = splitParagraphs(content);
                doc.setFont(pdfFont, "italic");
                doc.setFontSize(12);
                const approxLines = doc.splitTextToSize(normalizePdfText(content), 80).length;
                const blockH = Math.max(12, approxLines * 6.35);
                const dy = Math.max(MARGIN_TOP, Math.min(205, PAGE_H - MARGIN_BOTTOM - 22 - blockH));
                drawParagraphs(paras, dy, {
                    numbered: false,
                    blockLeftOffsetMm: 80,
                    indentMm: 0,
                    align: "justify",
                    lineH: 6.35,
                    fontSize: 12,
                    italic: true,
                    afterGapMm: 3,
                });
                continue;
            }

            if (sec === "Epígrafe") {
                const quote = (meta.ec["Epígrafe"] || "").trim();
                const epAuthor = (meta.ec["Epígrafe_Author"] || "").trim();
                const displayQuote = quote ? `"${quote}"` : "(Epígrafe aguardando preenchimento.)";
                doc.setFont(pdfFont, "italic");
                doc.setFontSize(12);
                const qLines = doc.splitTextToSize(normalizePdfText(displayQuote), 80);
                const blockH = qLines.length * 6.35 + (epAuthor ? 12 : 0);
                const qy = Math.max(MARGIN_TOP, Math.min(200, PAGE_H - MARGIN_BOTTOM - 20 - blockH));
                const endY = drawParagraphs([displayQuote], qy, {
                    numbered: false,
                    blockLeftOffsetMm: 80,
                    indentMm: 0,
                    align: "justify",
                    lineH: 6.35,
                    fontSize: 12,
                    italic: true,
                    afterGapMm: 2,
                });
                if (epAuthor) {
                    const ay = endY > PAGE_H - MARGIN_BOTTOM ? newPage(false) : endY + 2;
                    doc.setFont(pdfFont, "normal");
                    doc.setFontSize(12);
                    doc.text(normalizePdfText(`(${epAuthor})`), PAGE_W - MARGIN_RIGHT, ay, { align: "right" });
                }
                continue;
            }

            if (sec === "Resumo (Vernáculo)" || sec === "Abstract (Inglês)") {
                const isEng = sec.includes("Abstract");
                y = drawCenteredBlock(isEng ? "ABSTRACT" : "RESUMO", y, true, 12, 6.35);
                y += 8;
                const body = (meta.ec[sec] || (isEng ? "(Abstract pendente.)" : "(Resumo pendente.)")).trim();
                y = drawParagraphs(splitParagraphs(body), y, { numbered: false, indentMm: 0, align: "justify", lineH: 6.35, afterGapMm: 2 });
                const keys = (meta.ec[`${sec}_keywords`] || "").trim();
                if (keys) {
                    drawKeywordsRow(isEng ? "Keywords: " : "Palavras-chave: ", keys, y + 4, 12, 6.35, false);
                }
                continue;
            }

            if (sec === "Sumário") {
                y = drawCenteredBlock("SUMÁRIO", y, true, 12, 6.35);
                y += 8;
                const chapters = pagination.chapters;
                doc.setFont(pdfFont, "bold");
                doc.setFontSize(12);
                let maxNumW = 14;
                for (const ch of chapters) {
                    if (ch.number) {
                        maxNumW = Math.max(maxNumW, doc.getTextWidth(`${ch.number}  `) + 2);
                    }
                }
                const numColW = Math.min(28, maxNumW);
                const pageColW = 14;
                const titleX = MARGIN_LEFT + numColW;
                const titleW = Math.max(60, CONTENT_W - numColW - pageColW - 2);

                for (const ch of chapters) {
                    const style = AcademicEngine.getSectionStyle(ch.level === 0 ? 1 : ch.level);
                    const formattedTitle = normalizePdfText(AcademicEngine.formatSectionTitleByLevel(ch.title, ch.level));
                    const fontStyle = style.style === "italic" ? "italic" : style.weight === "bold" ? "bold" : "normal";
                    doc.setFont(pdfFont, fontStyle);
                    doc.setFontSize(12);

                    const titleLines = doc.splitTextToSize(formattedTitle, titleW) as string[];
                    const safeLines = titleLines.length > 0 ? titleLines : [formattedTitle];

                    if (y > PAGE_H - MARGIN_BOTTOM) {
                        y = newPage(false);
                        doc.setFont(pdfFont, fontStyle);
                        doc.setFontSize(12);
                    }

                    if (ch.number) {
                        doc.text(ch.number, MARGIN_LEFT, y);
                    }

                    for (let li = 0; li < safeLines.length; li++) {
                        if (li > 0 && y > PAGE_H - MARGIN_BOTTOM) {
                            y = newPage(false);
                            doc.setFont(pdfFont, fontStyle);
                            doc.setFontSize(12);
                        }
                        const lineTxt = safeLines[li];
                        doc.text(lineTxt, titleX, y);
                        if (li === safeLines.length - 1) {
                            const lastW = doc.getTextWidth(lineTxt);
                            sumarioSlots.push({
                                sheetPage: doc.getNumberOfPages(),
                                y,
                                dotsStartX: titleX + lastW + 1.8,
                                ch,
                            });
                        }
                        y += 6.5;
                    }
                    y += 1.2;
                }
                continue;
            }

            // Demais pré-textuais (Agradecimentos, Errata, Listas, Autores, páginas personalizadas)
            const secTitle = sec === "Autores" ? "AUTORIA" : sec.toUpperCase();
            y = drawCenteredBlock(secTitle, y, true, 12, 6.35);
            y += 8;
            const bodyText =
                sec === "Autores"
                    ? `${meta.author}\nCitação: ${meta.citeName}\n\n${meta.ec["meta_bio"] || ""}`
                    : (meta.ec[sec] || "");
            drawParagraphs(splitParagraphs(bodyText), y, { numbered: false, indentMm: 12.5, align: "justify", lineH: 6.35, afterGapMm: 0 });
        }

        currentY = PAGE_H + 10; // força criação da primeira folha textual numerada
    }

    // 2. PARTE TEXTUAL (numerada a partir da Introdução no TCC, ou contínua na página 1 no Artigo NBR 6022)
    inTextualOrPost = true;
    const textualParts = buildTextualParts(meta.sumarioRaw, meta.ec);
    const actualSectionStartPages = new Map<string, number>();
    const normalizeSectionLookup = (raw: string) =>
        String(raw || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/\s+/g, " ")
            .trim();

    for (let idx = 0; idx < textualParts.length; idx++) {
        const part = textualParts[idx];
        const isLevel1 = part.level === 1 || idx === 0;
        const style = AcademicEngine.getSectionStyle(part.level);
        const headingTitle = AcademicEngine.formatSectionTitleByLevel(part.title, part.level);
        const headingFull = normalizePdfText(`${part.number ? part.number + " " : ""}${headingTitle}`.trim());
        const fontStyle = style.style === "italic" ? "italic" : style.weight === "bold" ? "bold" : "normal";
        doc.setFont(pdfFont, fontStyle);
        doc.setFontSize(12);
        const hLines = doc.splitTextToSize(headingFull, CONTENT_W) as string[];
        const minBlockAfterHeading = hLines.length * 6.35 + 4 + 2 * 6.35;

        if (!isArtigo && (isLevel1 || currentY + minBlockAfterHeading > PAGE_H - MARGIN_BOTTOM)) {
            currentY = newPage(true);
            doc.setFont(pdfFont, fontStyle);
            doc.setFontSize(12);
        } else if (isArtigo && currentY + minBlockAfterHeading > PAGE_H - MARGIN_BOTTOM) {
            currentY = newPage(true);
            doc.setFont(pdfFont, fontStyle);
            doc.setFontSize(12);
        } else {
            currentY += 6.35;
        }

        const sectionStartPage = abntNumericPage;
        if (part.number) actualSectionStartPages.set(`num:${part.number}`, sectionStartPage);
        actualSectionStartPages.set(`key:${normalizeSectionLookup(part.key)}`, sectionStartPage);
        actualSectionStartPages.set(`title:${normalizeSectionLookup(part.title)}`, sectionStartPage);

        for (const hl of hLines) {
            if (currentY > PAGE_H - MARGIN_BOTTOM) {
                currentY = newPage(true);
                doc.setFont(pdfFont, fontStyle);
                doc.setFontSize(12);
            }
            doc.text(hl, MARGIN_LEFT, currentY);
            currentY += 6.35;
        }
        currentY += 4;

        const paras = splitParagraphs(part.text || "(Seção aguardando preenchimento.)");
        currentY = drawAbntBodyBlocks(paras, currentY, true);
    }

    // 3. Agradecimentos pós-textual opcional em Artigo NBR 6022 (se preenchido)
    if (isArtigo && (meta.ec["Agradecimentos"] || "").trim()) {
        if (currentY > PAGE_H - 45) currentY = newPage(true);
        else currentY += 6.35;
        doc.setFont(pdfFont, "bold");
        doc.setFontSize(12);
        doc.text("AGRADECIMENTOS", MARGIN_LEFT, currentY);
        currentY += 6.35;
        currentY = drawAbntBodyBlocks(splitParagraphs(meta.ec["Agradecimentos"]), currentY, true);
    }

    // 4. REFERÊNCIAS (NBR 6023) E PÓS-TEXTUAIS OPCIONAIS
    let refY = isArtigo && currentY < PAGE_H - 65 ? currentY + 8 : newPage(true);
    actualSectionStartPages.set("title:referencias", abntNumericPage);
    refY = isArtigo
        ? (doc.setFont(pdfFont, "bold"), doc.setFontSize(12), doc.text("REFERÊNCIAS", MARGIN_LEFT, refY), refY + 7)
        : drawCenteredBlock("REFERÊNCIAS", refY, true, 12, 6.35) + 8;
    const refs = resolveReferencesLines(meta.ec);
    refY = drawParagraphs(refs, refY, {
        numbered: true,
        indentMm: 0,
        align: "left",
        lineH: 4.3,
        fontSize: 12,
        afterGapMm: 4.3,
        preserveHash: true,
    });

    const postSections = meta.activeStructure.filter((s) => isPostTextualSection(s) && s !== "Referências");
    for (const postSec of postSections) {
        const content = (meta.ec[postSec] || "").trim() || "(Seção aguardando preenchimento.)";
        let py = newPage(true);
        actualSectionStartPages.set(`title:${normalizeSectionLookup(postSec)}`, abntNumericPage);
        actualSectionStartPages.set(`key:${normalizeSectionLookup(postSec)}`, abntNumericPage);
        py = drawCenteredBlock(postSec.toUpperCase(), py, true, 12, 6.35);
        py += 8;
        drawAbntBodyBlocks(splitParagraphs(content), py, true);
    }

    // 5. Preenchimento final do Sumário com pontilhado e números exatos renderizados no PDF
    if (sumarioSlots.length > 0) {
        for (const slot of sumarioSlots) {
            doc.setPage(slot.sheetPage);
            const titleNorm = normalizeSectionLookup(slot.ch.title);
            const fullKeyNorm = normalizeSectionLookup(`${slot.ch.number ? slot.ch.number + " " : ""}${slot.ch.title}`);
            const resolvedRealPage =
                (slot.ch.number ? actualSectionStartPages.get(`num:${slot.ch.number}`) : undefined) ??
                actualSectionStartPages.get(`key:${fullKeyNorm}`) ??
                actualSectionStartPages.get(`title:${titleNorm}`) ??
                (titleNorm.includes("referencia") ? actualSectionStartPages.get("title:referencias") : undefined);
            const pageStr = String(resolvedRealPage ?? slot.ch.page ?? "");

            doc.setFont(pdfFont, "normal");
            doc.setFontSize(12);
            doc.text(pageStr, PAGE_W - MARGIN_RIGHT, slot.y, { align: "right" });

            const pageStrW = doc.getTextWidth(pageStr);
            const dotsEndX = PAGE_W - MARGIN_RIGHT - pageStrW - 1.8;
            if (dotsEndX > slot.dotsStartX + 1.5) {
                doc.setFont(pdfFont, "normal");
                doc.setFontSize(10.5);
                for (let dx = slot.dotsStartX; dx <= dotsEndX; dx += 1.65) {
                    doc.text(".", dx, slot.y);
                }
            }
        }
        doc.setPage(doc.getNumberOfPages());
    }

    const arrayBuf = doc.output("arraybuffer");
    const blob = new Blob([arrayBuf], { type: "application/pdf" });
    const suffix = isArtigo ? "NBR6022_Artigo" : meta.documentProfile === "projeto_nbr15287" ? "NBR15287_Projeto" : "ABNT";
    const fileName = `${sanitizeFileSlug(meta.title)}_${suffix}.pdf`;
    if (options.download !== false) {
        triggerBrowserDownload(blob, fileName);
    }

    const exportedStartPages: Record<string, number> = {};
    for (const ch of pagination.chapters) {
        const titleNorm = normalizeSectionLookup(ch.title);
        const fullKeyNorm = normalizeSectionLookup(`${ch.number ? ch.number + " " : ""}${ch.title}`);
        const resolvedRealPage =
            (ch.number ? actualSectionStartPages.get(`num:${ch.number}`) : undefined) ??
            actualSectionStartPages.get(`key:${fullKeyNorm}`) ??
            actualSectionStartPages.get(`title:${titleNorm}`) ??
            (titleNorm.includes("referencia") ? actualSectionStartPages.get("title:referencias") : undefined);
        const fullKey = `${ch.number ? ch.number + " " : ""}${ch.title}`.trim();
        exportedStartPages[fullKey] = resolvedRealPage ?? (Number(ch.page) || pagination.preTextual.textualStartPage);
    }

    return {
        fileName,
        blob,
        byteLength: blob.size,
        pageCount: doc.getNumberOfPages(),
        countedPreTextualPages: pagination.preTextual.countedPreTextualPages,
        textualStartPage: pagination.preTextual.textualStartPage,
        sectionStartPages: exportedStartPages,
    };
}

export async function exportProjectToDocx(
    state: ExportableProjectState,
    options: { download?: boolean } = {}
): Promise<ExportFileResult> {
    const meta = resolveDocumentMeta(state);
    const pagination = AcademicEngine.computeConvertedDocumentPagination({
        activeStructure: meta.activeStructure,
        editorContent: meta.ec,
        sumarioRaw: meta.sumarioRaw,
        totalPages: meta.totalPages,
        docFont: meta.docFont,
        documentProfile: meta.documentProfile,
    });
    const fontName = meta.docFont;
    const decodedLogo = decodeImageDataUrl(meta.logoDataUrl);
    const isArtigo = meta.documentProfile === "artigo_nbr6022";

    // 1 cm = 567 twips | 3 cm = 1701 | 2 cm = 1134 | 4 cm (citação longa) = 2268
    const ABNT_PAGE_MARGINS = {
        top: 1701,
        left: 1701,
        bottom: 1134,
        right: 1134,
    };

    const mkRun = (text: string, opts: { bold?: boolean; italic?: boolean; size?: number; preserveHash?: boolean } = {}) =>
        new TextRun({
            text: cleanAcademicMarkdown(text, Boolean(opts.preserveHash)),
            font: fontName,
            size: (opts.size ?? 12) * 2,
            bold: Boolean(opts.bold),
            italics: Boolean(opts.italic),
            color: "000000",
        });

    const buildAbntBodyDocxParagraphs = (rawText: string): Paragraph[] => {
        const result: Paragraph[] = [];
        for (const p of splitParagraphs(rawText)) {
            const classified = classifyParagraphAbntRole(p);
            if (!classified.text) continue;
            if (classified.role === "long_quote") {
                result.push(
                    new Paragraph({
                        alignment: AlignmentType.BOTH,
                        indent: { left: 2268 }, // 4 cm NBR 10520
                        spacing: { line: 240, before: 160, after: 160 },
                        children: [mkRun(classified.text, { size: 10 })],
                    })
                );
            } else if (classified.role === "caption") {
                result.push(
                    new Paragraph({
                        alignment: AlignmentType.LEFT,
                        spacing: { line: 240, before: 160, after: 80 },
                        children: [mkRun(classified.text, { bold: true, size: 11 })],
                    })
                );
            } else if (classified.role === "fonte") {
                result.push(
                    new Paragraph({
                        alignment: AlignmentType.LEFT,
                        spacing: { line: 240, after: 180 },
                        children: [mkRun(classified.text, { size: 10 })],
                    })
                );
            } else {
                result.push(
                    new Paragraph({
                        alignment: AlignmentType.BOTH,
                        indent: { firstLine: 709 }, // 1,25 cm NBR 14724
                        spacing: { line: 360, after: 0 },
                        children: [mkRun(classified.text)],
                    })
                );
            }
        }
        return result;
    };

    const preChildren: Paragraph[] = [];

    if (!isArtigo) {
        const preSections = meta.activeStructure.filter((s) => !isPostTextualSection(s));

        let isFirstPrePage = true;
        for (const sec of preSections) {
            const pageBreak = !isFirstPrePage;
            isFirstPrePage = false;

            if (sec === "Capa") {
                if (decodedLogo) {
                    preChildren.push(
                        new Paragraph({
                            alignment: AlignmentType.CENTER,
                            spacing: { after: 200 },
                            children: [
                                new ImageRun({
                                    data: decodedLogo.bytes,
                                    transformation: { width: 84, height: 84 },
                                    type: decodedLogo.format === "PNG" ? "png" : "jpg",
                                }),
                            ],
                        })
                    );
                }
                if (meta.headerText) {
                    preChildren.push(
                        new Paragraph({
                            alignment: AlignmentType.CENTER,
                            spacing: { after: 120 },
                            children: [mkRun(meta.headerText.toUpperCase(), { bold: true, size: 10 })],
                        })
                    );
                }
                preChildren.push(
                    new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 600 },
                        children: [mkRun(meta.inst.toUpperCase(), { bold: true })],
                    }),
                    new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 2400 },
                        children: [mkRun(meta.author.toUpperCase(), { bold: true })],
                    }),
                    new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 120 },
                        children: [mkRun(meta.title.toUpperCase(), { bold: true })],
                    })
                );
                if (meta.subtitle) {
                    preChildren.push(
                        new Paragraph({
                            alignment: AlignmentType.CENTER,
                            spacing: { after: 2600 },
                            children: [mkRun(meta.subtitle)],
                        })
                    );
                } else {
                    preChildren.push(new Paragraph({ spacing: { after: 2600 }, children: [] }));
                }
                preChildren.push(
                    new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [mkRun(meta.city.toUpperCase(), { bold: true })],
                    }),
                    new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [mkRun(meta.year, { bold: true })],
                    })
                );
                continue;
            }

            if (sec === "Folha de Rosto") {
                preChildren.push(
                    new Paragraph({
                        pageBreakBefore: pageBreak,
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 2200 },
                        children: [mkRun(meta.author.toUpperCase(), { bold: true })],
                    }),
                    new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 120 },
                        children: [mkRun(meta.title.toUpperCase(), { bold: true })],
                    })
                );
                if (meta.subtitle) {
                    preChildren.push(
                        new Paragraph({
                            alignment: AlignmentType.CENTER,
                            spacing: { after: 1000 },
                            children: [mkRun(meta.subtitle)],
                        })
                    );
                }
                preChildren.push(
                    new Paragraph({
                        alignment: AlignmentType.BOTH,
                        indent: { left: 4536 },
                        spacing: { after: 240, line: 240 },
                        children: [mkRun(meta.nature, { size: 10 })],
                    }),
                    new Paragraph({
                        alignment: AlignmentType.LEFT,
                        indent: { left: 4536 },
                        spacing: { after: 2200, line: 240 },
                        children: [mkRun(`Orientador(a): ${meta.advisor}`, { size: 10 })],
                    }),
                    new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [mkRun(meta.city.toUpperCase(), { bold: true })],
                    }),
                    new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [mkRun(meta.year, { bold: true })],
                    })
                );
                continue;
            }

            if (sec === "Ficha Catalográfica") {
                const resKeys = (meta.ec["Resumo (Vernáculo)_keywords"] || `${meta.courseName}. Pesquisa acadêmica.`).trim();
                const fichaBody =
                    meta.fichaText ||
                    `${meta.citeName} — ${meta.title}${meta.subtitle ? `: ${meta.subtitle}` : ""} / ${meta.author}. — ${meta.city}, ${meta.year}. ${meta.totalPages} f. Orientador(a): ${meta.advisor}. TCC (${meta.courseName}) — ${meta.inst}. Palavras-chave: ${resKeys} (${meta.cdu})`;
                preChildren.push(
                    new Paragraph({
                        pageBreakBefore: pageBreak,
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 2400 },
                        children: [mkRun("FICHA CATALOGRÁFICA", { bold: true })],
                    }),
                    new Paragraph({
                        alignment: AlignmentType.LEFT,
                        indent: { left: 700, right: 700 },
                        border: {
                            top: { style: BorderStyle.SINGLE, size: 6, color: "333333" },
                            bottom: { style: BorderStyle.SINGLE, size: 6, color: "333333" },
                            left: { style: BorderStyle.SINGLE, size: 6, color: "333333" },
                            right: { style: BorderStyle.SINGLE, size: 6, color: "333333" },
                        },
                        spacing: { before: 160, after: 160, line: 240 },
                        children: [mkRun(fichaBody, { size: 10 })],
                    }),
                    new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 120 },
                        children: [mkRun(meta.crb, { size: 9, italic: true })],
                    })
                );
                continue;
            }

            if (sec === "Folha de Aprovação") {
                preChildren.push(
                    new Paragraph({
                        pageBreakBefore: pageBreak,
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 400 },
                        children: [mkRun(meta.author.toUpperCase(), { bold: true })],
                    }),
                    new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: meta.subtitle ? 120 : 600 },
                        children: [mkRun(meta.title.toUpperCase(), { bold: true })],
                    })
                );
                if (meta.subtitle) {
                    preChildren.push(
                        new Paragraph({
                            alignment: AlignmentType.CENTER,
                            spacing: { after: 600 },
                            children: [mkRun(meta.subtitle)],
                        })
                    );
                }
                preChildren.push(
                    new Paragraph({
                        alignment: AlignmentType.BOTH,
                        indent: { left: 4536 },
                        spacing: { after: 600, line: 240 },
                        children: [mkRun(meta.approvalStatement, { size: 10 })],
                    }),
                    new Paragraph({
                        alignment: AlignmentType.LEFT,
                        spacing: { after: 600 },
                        children: [mkRun(`Aprovado em: ${meta.approvalDate}`)],
                    }),
                    new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 500 },
                        children: [mkRun("BANCA EXAMINADORA", { bold: true })],
                    })
                );
                for (const member of [
                    { name: meta.board1, role: "Orientador(a)" },
                    { name: meta.board2, role: "Membro da Banca" },
                    { name: meta.board3, role: "Membro da Banca" },
                ]) {
                    preChildren.push(
                        new Paragraph({
                            alignment: AlignmentType.CENTER,
                            spacing: { before: 300 },
                            children: [mkRun("________________________________________")],
                        }),
                        new Paragraph({
                            alignment: AlignmentType.CENTER,
                            children: [mkRun(member.name)],
                        }),
                        new Paragraph({
                            alignment: AlignmentType.CENTER,
                            spacing: { after: 200 },
                            children: [mkRun(member.role, { size: 10 })],
                        })
                    );
                }
                continue;
            }

            if (sec === "Resumo (Vernáculo)" || sec === "Abstract (Inglês)") {
                const isEng = sec.includes("Abstract");
                const body = (meta.ec[sec] || (isEng ? "(Abstract pendente.)" : "(Resumo pendente.)")).trim();
                const keys = (meta.ec[`${sec}_keywords`] || "").trim();
                preChildren.push(
                    new Paragraph({
                        pageBreakBefore: pageBreak,
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 400 },
                        children: [mkRun(isEng ? "ABSTRACT" : "RESUMO", { bold: true })],
                    })
                );
                for (const p of splitParagraphs(body)) {
                    preChildren.push(
                        new Paragraph({
                            alignment: AlignmentType.BOTH,
                            spacing: { line: 360, after: 200 },
                            children: [mkRun(p)],
                        })
                    );
                }
                if (keys) {
                    preChildren.push(
                        new Paragraph({
                            alignment: AlignmentType.LEFT,
                            spacing: { before: 200 },
                            children: [mkRun(isEng ? "Keywords: " : "Palavras-chave: ", { bold: true }), mkRun(keys)],
                        })
                    );
                }
                continue;
            }

            if (sec === "Sumário") {
                preChildren.push(
                    new Paragraph({
                        pageBreakBefore: pageBreak,
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 400 },
                        children: [mkRun("SUMÁRIO", { bold: true })],
                    })
                );
                const chapters = pagination.chapters;
                for (const ch of chapters) {
                    const style = AcademicEngine.getSectionStyle(ch.level === 0 ? 1 : ch.level);
                    const formatted = AcademicEngine.formatSectionTitleByLevel(ch.title, ch.level);
                    preChildren.push(
                        new Paragraph({
                            tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX, leader: LeaderType.DOT }],
                            spacing: { after: 100 },
                            children: [
                                mkRun(`${ch.number ? ch.number + " " : ""}${formatted}`, {
                                    bold: style.weight === "bold",
                                    italic: style.style === "italic",
                                }),
                                mkRun(`\t${ch.page || ""}`),
                            ],
                        })
                    );
                }
                continue;
            }

            // Pré-textuais opcionais / personalizados restantes
            preChildren.push(
                new Paragraph({
                    pageBreakBefore: pageBreak,
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 400 },
                    children: [mkRun(sec === "Autores" ? "AUTORIA" : sec.toUpperCase(), { bold: true })],
                })
            );
            const textBody =
                sec === "Epígrafe"
                    ? ((meta.ec["Epígrafe"] || "").trim()
                        ? `"${meta.ec["Epígrafe"]}"${meta.ec["Epígrafe_Author"] ? `\n(${meta.ec["Epígrafe_Author"]})` : ""}`
                        : "(Epígrafe aguardando preenchimento.)")
                    : sec === "Autores"
                    ? `${meta.author}\nCitação: ${meta.citeName}\n\n${meta.ec["meta_bio"] || ""}`
                    : ((meta.ec[sec] || "").trim() || `(${sec} aguardando preenchimento.)`);
            for (const p of splitParagraphs(textBody)) {
                preChildren.push(
                    new Paragraph({
                        alignment: AlignmentType.BOTH,
                        indent: sec === "Dedicatória" || sec === "Epígrafe" ? { left: 4536 } : { firstLine: 709 },
                        spacing: { line: 360, after: 160 },
                        children: [mkRun(p, { italic: sec === "Dedicatória" || sec === "Epígrafe" })],
                    })
                );
            }
        }
    }

    // PARTE TEXTUAL + PÓS-TEXTUAL
    const bodyChildren: Paragraph[] = [];

    if (isArtigo) {
        // Cabeçalho de abertura do Artigo Científico (NBR 6022)
        if (decodedLogo) {
            bodyChildren.push(
                new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 140 },
                    children: [
                        new ImageRun({
                            data: decodedLogo.bytes,
                            transformation: { width: 64, height: 64 },
                            type: decodedLogo.format === "PNG" ? "png" : "jpg",
                        }),
                    ],
                })
            );
        }
        if (meta.headerText) {
            bodyChildren.push(
                new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 100 },
                    children: [mkRun(meta.headerText.toUpperCase(), { bold: true, size: 9.5 })],
                })
            );
        }
        bodyChildren.push(
            new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 80 },
                children: [mkRun(meta.title.toUpperCase(), { bold: true })],
            })
        );
        if (meta.subtitle) {
            bodyChildren.push(
                new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 180 },
                    children: [mkRun(meta.subtitle, { size: 11.5 })],
                })
            );
        }
        bodyChildren.push(
            new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { before: 100, after: 40 },
                children: [mkRun(meta.author, { bold: true, size: 11 })],
            })
        );
        if (meta.authorBio || meta.inst) {
            bodyChildren.push(
                new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { after: 260 },
                    children: [mkRun(meta.authorBio || meta.inst, { italic: true, size: 9.5 })],
                })
            );
        }

        const resText = (meta.ec["Resumo (Vernáculo)"] || "").trim();
        const resKeys = (meta.ec["Resumo (Vernáculo)_keywords"] || "").trim();
        if (resText) {
            bodyChildren.push(
                new Paragraph({
                    alignment: AlignmentType.LEFT,
                    spacing: { before: 120, after: 80 },
                    children: [mkRun("RESUMO", { bold: true, size: 11.5 })],
                })
            );
            for (const p of splitParagraphs(resText)) {
                bodyChildren.push(
                    new Paragraph({
                        alignment: AlignmentType.BOTH,
                        spacing: { line: 240, after: 120 },
                        children: [mkRun(p, { size: 10.5 })],
                    })
                );
            }
            if (resKeys) {
                bodyChildren.push(
                    new Paragraph({
                        alignment: AlignmentType.LEFT,
                        spacing: { after: 240 },
                        children: [
                            mkRun("Palavras-chave: ", { bold: true, size: 10.5 }),
                            mkRun(resKeys, { size: 10.5 }),
                        ],
                    })
                );
            }
        }

        const absText = (meta.ec["Abstract (Inglês)"] || "").trim();
        const absKeys = (meta.ec["Abstract (Inglês)_keywords"] || "").trim();
        if (absText) {
            bodyChildren.push(
                new Paragraph({
                    alignment: AlignmentType.LEFT,
                    spacing: { before: 120, after: 80 },
                    children: [mkRun("ABSTRACT", { bold: true, size: 11.5 })],
                })
            );
            for (const p of splitParagraphs(absText)) {
                bodyChildren.push(
                    new Paragraph({
                        alignment: AlignmentType.BOTH,
                        spacing: { line: 240, after: 120 },
                        children: [mkRun(p, { size: 10.5 })],
                    })
                );
            }
            if (absKeys) {
                bodyChildren.push(
                    new Paragraph({
                        alignment: AlignmentType.LEFT,
                        spacing: { after: 260 },
                        children: [
                            mkRun("Keywords: ", { bold: true, size: 10.5 }),
                            mkRun(absKeys, { size: 10.5 }),
                        ],
                    })
                );
            }
        }
    }

    const textualParts = buildTextualParts(meta.sumarioRaw, meta.ec);
    textualParts.forEach((part, idx) => {
        const style = AcademicEngine.getSectionStyle(part.level);
        const headingTitle = AcademicEngine.formatSectionTitleByLevel(part.title, part.level);
        const headingFull = `${part.number ? part.number + " " : ""}${headingTitle}`.trim();
        bodyChildren.push(
            new Paragraph({
                pageBreakBefore: !isArtigo && idx > 0 && part.level === 1,
                spacing: { before: isArtigo || part.level !== 1 ? 280 : 0, after: 200 },
                children: [
                    mkRun(headingFull, {
                        bold: style.weight === "bold",
                        italic: style.style === "italic",
                    }),
                ],
            })
        );
        bodyChildren.push(...buildAbntBodyDocxParagraphs(part.text || "(Seção aguardando preenchimento.)"));
    });

    if (isArtigo && (meta.ec["Agradecimentos"] || "").trim()) {
        bodyChildren.push(
            new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { before: 280, after: 180 },
                children: [mkRun("AGRADECIMENTOS", { bold: true })],
            }),
            ...buildAbntBodyDocxParagraphs(meta.ec["Agradecimentos"])
        );
    }

    // Referências NBR 6023
    bodyChildren.push(
        new Paragraph({
            pageBreakBefore: !isArtigo,
            alignment: isArtigo ? AlignmentType.LEFT : AlignmentType.CENTER,
            spacing: { before: isArtigo ? 320 : 0, after: 320 },
            children: [mkRun("REFERÊNCIAS", { bold: true })],
        })
    );
    for (const refLine of resolveReferencesLines(meta.ec)) {
        bodyChildren.push(
            new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { line: 240, after: 200 },
                children: [mkRun(refLine, { preserveHash: true })],
            })
        );
    }

    // Pós-textuais opcionais ativos
    const postSections = meta.activeStructure.filter((s) => isPostTextualSection(s) && s !== "Referências");
    for (const postSec of postSections) {
        const content = (meta.ec[postSec] || "").trim() || "(Seção aguardando preenchimento.)";
        bodyChildren.push(
            new Paragraph({
                pageBreakBefore: true,
                alignment: AlignmentType.CENTER,
                spacing: { after: 400 },
                children: [mkRun(postSec.toUpperCase(), { bold: true })],
            }),
            ...buildAbntBodyDocxParagraphs(content)
        );
    }

    const headerRuns: Array<TextRun | ImageRun> = [];
    if (meta.repeatHeader && decodedLogo) {
        headerRuns.push(
            new ImageRun({
                data: decodedLogo.bytes,
                transformation: { width: 28, height: 28 },
                type: decodedLogo.format === "PNG" ? "png" : "jpg",
            })
        );
        headerRuns.push(mkRun("  ", { size: 9 }));
    }
    if (meta.repeatHeader && (meta.headerText || meta.inst)) {
        headerRuns.push(mkRun(`${(meta.headerText || meta.inst).slice(0, 60)}\t`, { bold: true, size: 8.5 }));
    }
    headerRuns.push(
        new TextRun({
            children: [PageNumber.CURRENT],
            font: fontName,
            size: 20,
            color: "000000",
        })
    );

    const bodySection = {
        properties: {
            type: isArtigo ? SectionType.CONTINUOUS : SectionType.NEXT_PAGE,
            page: {
                margin: ABNT_PAGE_MARGINS,
                pageNumbers: { start: isArtigo ? 1 : pagination.preTextual.textualStartPage },
            },
        },
        headers: {
            default: new Header({
                children: [
                    new Paragraph({
                        alignment: meta.repeatHeader ? AlignmentType.LEFT : AlignmentType.RIGHT,
                        tabStops: meta.repeatHeader
                            ? [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }]
                            : undefined,
                        children: headerRuns,
                    }),
                ],
            }),
        },
        children: bodyChildren,
    };

    const docxDoc = new Document({
        sections: isArtigo
            ? [bodySection]
            : [
                  {
                      properties: {
                          page: { margin: ABNT_PAGE_MARGINS },
                      },
                      children: preChildren,
                  },
                  bodySection,
              ],
    });

    const blob = await Packer.toBlob(docxDoc);
    const suffix = isArtigo ? "NBR6022_Artigo" : meta.documentProfile === "projeto_nbr15287" ? "NBR15287_Projeto" : "ABNT";
    const fileName = `${sanitizeFileSlug(meta.title)}_${suffix}.docx`;
    if (options.download !== false) {
        triggerBrowserDownload(blob, fileName);
    }

    return {
        fileName,
        blob,
        byteLength: blob.size,
        countedPreTextualPages: pagination.preTextual.countedPreTextualPages,
        textualStartPage: pagination.preTextual.textualStartPage,
        sectionStartPages: pagination.sectionStartPages,
    };
}
