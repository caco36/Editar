import JSZip from "jszip";
import { GeminiBrowserClient } from "../services/GeminiClient.js";

/**
 * CATÁLOGO NORMATIVO ABNT (NBR 14724, NBR 6022, NBR 15287, NBR 10520) + MODELOS INSTITUCIONAIS
 * Centraliza a estrutura nativa obrigatória por tipo de documento, elementos opcionais/condicionais
 * e o reconhecedor de modelos anexados pelas instituições.
 */

export type AbntDocumentProfile = "academico_nbr14724" | "artigo_nbr6022" | "projeto_nbr15287";
export type AbntCitationStyle = "nbr10520_2023" | "caixa_alta";

export interface AbntProfileMetadata {
    id: AbntDocumentProfile;
    label: string;
    shortCode: string;
    description: string;
    resumoMinWords: number;
    resumoMaxWords: number;
    usesCoverAndApproval: boolean;
    usesSumario: boolean;
}

export const ABNT_PROFILE_METADATA: Record<AbntDocumentProfile, AbntProfileMetadata> = {
    academico_nbr14724: {
        id: "academico_nbr14724",
        label: "Trabalho Acadêmico — ABNT NBR 14724 (TCC, Monografia, Dissertação, Tese)",
        shortCode: "NBR 14724",
        description: "Estrutura completa com Capa, Folha de Rosto, Ficha Catalográfica, Folha de Aprovação, Resumo (150–500 palavras), Abstract e Sumário.",
        resumoMinWords: 150,
        resumoMaxWords: 500,
        usesCoverAndApproval: true,
        usesSumario: true,
    },
    artigo_nbr6022: {
        id: "artigo_nbr6022",
        label: "Artigo Científico — ABNT NBR 6022",
        shortCode: "NBR 6022",
        description: "Inicia diretamente na página 1 com Título, Autores/Filiação, Resumo (100–250 palavras), Abstract e texto contínuo (sem Capa nem Sumário).",
        resumoMinWords: 100,
        resumoMaxWords: 250,
        usesCoverAndApproval: false,
        usesSumario: false,
    },
    projeto_nbr15287: {
        id: "projeto_nbr15287",
        label: "Projeto de Pesquisa — ABNT NBR 15287",
        shortCode: "NBR 15287",
        description: "Capa, Folha de Rosto, Sumário e seções de pesquisa (Tema/Problema, Objetivos, Justificativa, Referencial, Metodologia e Cronograma).",
        resumoMinWords: 150,
        resumoMaxWords: 500,
        usesCoverAndApproval: true,
        usesSumario: true,
    },
};

export function normalizeAbntDocumentProfile(profile?: unknown): AbntDocumentProfile {
    if (profile === "artigo_nbr6022" || profile === "projeto_nbr15287" || profile === "academico_nbr14724") {
        return profile;
    }
    return "academico_nbr14724";
}

export function normalizeAbntCitationStyle(style?: unknown): AbntCitationStyle {
    if (style === "caixa_alta" || style === "nbr10520_2023") {
        return style;
    }
    return "nbr10520_2023";
}

export function getProfileMetadata(profile?: unknown): AbntProfileMetadata {
    return ABNT_PROFILE_METADATA[normalizeAbntDocumentProfile(profile)];
}

export const ABNT_MANDATORY_PRE_TEXTUAL: readonly string[] = [
    "Capa",
    "Folha de Rosto",
    "Ficha Catalográfica",
    "Folha de Aprovação",
    "Resumo (Vernáculo)",
    "Abstract (Inglês)",
    "Sumário",
];

export const ABNT_ARTIGO_PRE_TEXTUAL: readonly string[] = [
    "Autores",
    "Resumo (Vernáculo)",
    "Abstract (Inglês)",
];

export const ABNT_PROJETO_PRE_TEXTUAL: readonly string[] = [
    "Capa",
    "Folha de Rosto",
    "Sumário",
];

export function getMandatorySectionsForProfile(profile?: unknown): string[] {
    const p = normalizeAbntDocumentProfile(profile);
    if (p === "artigo_nbr6022") return [...ABNT_ARTIGO_PRE_TEXTUAL];
    if (p === "projeto_nbr15287") return [...ABNT_PROJETO_PRE_TEXTUAL];
    return [...ABNT_MANDATORY_PRE_TEXTUAL];
}

export const ABNT_OPTIONAL_PRE_TEXTUAL: readonly string[] = [
    "Errata",
    "Dedicatória",
    "Agradecimentos",
    "Epígrafe",
    "Lista de Ilustrações",
    "Lista de Tabelas",
    "Lista de Abreviaturas e Siglas",
    "Lista de Símbolos",
    "Autores",
];

export const ABNT_OPTIONAL_POST_TEXTUAL: readonly string[] = [
    "Glossário",
    "Apêndice",
    "Anexo",
    "Índice",
];

export const ABNT_ALL_KNOWN_SECTIONS: readonly string[] = [
    ...ABNT_MANDATORY_PRE_TEXTUAL,
    ...ABNT_OPTIONAL_PRE_TEXTUAL,
    ...ABNT_OPTIONAL_POST_TEXTUAL,
];

export interface InstitutionPresetModel {
    id: string;
    name: string;
    institution: string;
    description: string;
    profile?: AbntDocumentProfile;
    headerText?: string;
    natureTemplate?: string;
    sections: string[];
}

export const INSTITUTION_STRUCTURE_PRESETS: readonly InstitutionPresetModel[] = [
    {
        id: "abnt-obrigatoria",
        name: "ABNT NBR 14724 (Somente Obrigatórias)",
        institution: "Padrão Nacional ABNT",
        profile: "academico_nbr14724",
        description: "Estrutura nativa enxuta apenas com os elementos obrigatórios previstos pela NBR 14724.",
        sections: [...ABNT_MANDATORY_PRE_TEXTUAL],
    },
    {
        id: "artigo-nbr6022",
        name: "Artigo Científico (ABNT NBR 6022)",
        institution: "Periódicos e Revistas Científicas",
        profile: "artigo_nbr6022",
        description: "Formato oficial NBR 6022: abre na página 1 com Título, Autores/Filiação, Resumo (100–250 palavras) e Abstract, sem Capa nem Sumário.",
        sections: [...ABNT_ARTIGO_PRE_TEXTUAL, "Apêndice", "Anexo"],
    },
    {
        id: "projeto-nbr15287",
        name: "Projeto de Pesquisa (ABNT NBR 15287)",
        institution: "Padrão Nacional ABNT",
        profile: "projeto_nbr15287",
        description: "Capa, Folha de Rosto, Sumário e listas opcionais para projetos de pesquisa pré-TCC, mestrado ou doutorado.",
        natureTemplate: "Projeto de pesquisa apresentado como requisito de qualificação/seleção acadêmica.",
        sections: [...ABNT_PROJETO_PRE_TEXTUAL, "Lista de Abreviaturas e Siglas", "Apêndice", "Anexo"],
    },
    {
        id: "fiocruz-pos",
        name: "Fiocruz / Pós-Graduação em Saúde",
        institution: "Fundação Oswaldo Cruz (Fiocruz)",
        profile: "academico_nbr14724",
        description: "Obrigatórias ABNT + Agradecimentos + Lista de Abreviaturas e Siglas + Lista de Tabelas.",
        headerText: "MINISTÉRIO DA SAÚDE · FUNDAÇÃO OSWALDO CRUZ",
        natureTemplate: "Trabalho de Conclusão de Curso apresentado à Fundação Oswaldo Cruz como requisito parcial para obtenção do título acadêmico.",
        sections: [
            "Capa",
            "Folha de Rosto",
            "Ficha Catalográfica",
            "Folha de Aprovação",
            "Agradecimentos",
            "Resumo (Vernáculo)",
            "Abstract (Inglês)",
            "Lista de Tabelas",
            "Lista de Abreviaturas e Siglas",
            "Sumário",
        ],
    },
    {
        id: "universidade-completa",
        name: "Modelo Universitário Completo (TCC / Monografia)",
        institution: "Universidades Federais e Estaduais",
        profile: "academico_nbr14724",
        description: "Obrigatórias ABNT + Dedicatória, Agradecimentos, Epígrafe, Listas, Apêndice e Anexo.",
        sections: [
            "Capa",
            "Folha de Rosto",
            "Ficha Catalográfica",
            "Folha de Aprovação",
            "Dedicatória",
            "Agradecimentos",
            "Epígrafe",
            "Resumo (Vernáculo)",
            "Abstract (Inglês)",
            "Lista de Ilustrações",
            "Lista de Tabelas",
            "Lista de Abreviaturas e Siglas",
            "Sumário",
            "Apêndice",
            "Anexo",
        ],
    },
    {
        id: "institucional-enxuto",
        name: "TCC Enxuto + Termo de Autorização",
        institution: "Faculdades / Centros Universitários",
        profile: "academico_nbr14724",
        description: "Obrigatórias ABNT acrescidas do Termo de Autorização para Repositório Institucional.",
        sections: [
            "Capa",
            "Folha de Rosto",
            "Ficha Catalográfica",
            "Folha de Aprovação",
            "Resumo (Vernáculo)",
            "Abstract (Inglês)",
            "Termo de Autorização",
            "Sumário",
        ],
    },
];

const PRE_TEXTUAL_ORDER: readonly string[] = [
    "Capa",
    "Folha de Rosto",
    "Ficha Catalográfica",
    "Errata",
    "Folha de Aprovação",
    "Dedicatória",
    "Agradecimentos",
    "Epígrafe",
    "Resumo (Vernáculo)",
    "Abstract (Inglês)",
    "Lista de Ilustrações",
    "Lista de Tabelas",
    "Lista de Abreviaturas e Siglas",
    "Lista de Símbolos",
    "Autores",
    "Sumário",
];

const POST_TEXTUAL_ORDER: readonly string[] = [
    "Glossário",
    "Apêndice",
    "Anexo",
    "Índice",
];

export function isPostTextualSection(section: string): boolean {
    const s = String(section || "").trim();
    if (!s) return false;
    if (s === "Referências" || s === "REFERÊNCIAS") return true;
    if (POST_TEXTUAL_ORDER.includes(s)) return true;
    const upper = s.toUpperCase();
    return (
        upper.startsWith("APÊNDICE") ||
        upper.startsWith("APENDICE") ||
        upper.startsWith("ANEXO") ||
        upper.includes("GLOSSÁRIO") ||
        upper.includes("GLOSSARIO") ||
        upper === "ÍNDICE" ||
        upper === "INDICE" ||
        upper.includes("ÍNDICE REMISSIVO")
    );
}

export function isMandatoryAbntSection(section: string, profile: AbntDocumentProfile = "academico_nbr14724"): boolean {
    if (section === "Referências") return true;
    const mandatoryList = getMandatorySectionsForProfile(profile);
    return mandatoryList.includes(section);
}

export function orderStructureByAbnt(sections: string[]): string[] {
    const unique = Array.from(new Set(sections.map((s) => String(s || "").trim()).filter(Boolean)));
    const preKnown: string[] = [];
    const preCustom: string[] = [];
    const postKnown: string[] = [];
    const postCustom: string[] = [];

    for (const sec of unique) {
        if (sec === "Referências" || sec === "REFERÊNCIAS") continue;
        if (isPostTextualSection(sec)) {
            if (POST_TEXTUAL_ORDER.includes(sec)) postKnown.push(sec);
            else postCustom.push(sec);
        } else if (PRE_TEXTUAL_ORDER.includes(sec)) {
            preKnown.push(sec);
        } else {
            preCustom.push(sec);
        }
    }

    preKnown.sort((a, b) => PRE_TEXTUAL_ORDER.indexOf(a) - PRE_TEXTUAL_ORDER.indexOf(b));
    postKnown.sort((a, b) => POST_TEXTUAL_ORDER.indexOf(a) - POST_TEXTUAL_ORDER.indexOf(b));

    const sumIdx = preKnown.indexOf("Sumário");
    const preOrdered =
        sumIdx >= 0
            ? [...preKnown.slice(0, sumIdx), ...preCustom, "Sumário", ...preKnown.slice(sumIdx + 1)]
            : [...preKnown, ...preCustom];

    return [...preOrdered, ...postKnown, ...postCustom];
}

export interface RecognizedInstitutionStructure {
    institutionName: string;
    headerText: string;
    natureSuggestion: string;
    recognizedSections: string[];
    customSections: string[];
    method: "deterministic" | "ai";
    summaryNote: string;
}

const REGEX_TO_CANONICAL_SECTION: Array<{ pattern: RegExp; canonical: string }> = [
    { pattern: /\bcapa\b/i, canonical: "Capa" },
    { pattern: /\bfolha\s+de\s+rosto\b/i, canonical: "Folha de Rosto" },
    { pattern: /\bficha\s+catalogr[aá]fica\b/i, canonical: "Ficha Catalográfica" },
    { pattern: /\berrata\b/i, canonical: "Errata" },
    { pattern: /\bfolha\s+de\s+aprova[cç][aã]o\b/i, canonical: "Folha de Aprovação" },
    { pattern: /\bdedicat[oó]ria\b/i, canonical: "Dedicatória" },
    { pattern: /\bagradecimentos?\b/i, canonical: "Agradecimentos" },
    { pattern: /\bep[ií]grafe\b/i, canonical: "Epígrafe" },
    { pattern: /\bresumo\b/i, canonical: "Resumo (Vernáculo)" },
    { pattern: /\babstract\b/i, canonical: "Abstract (Inglês)" },
    { pattern: /\blista\s+de\s+(?:ilustra[cç][oõ]es|figuras)\b/i, canonical: "Lista de Ilustrações" },
    { pattern: /\blista\s+de\s+tabelas\b/i, canonical: "Lista de Tabelas" },
    { pattern: /\blista\s+de\s+(?:abreviaturas|siglas)\b/i, canonical: "Lista de Abreviaturas e Siglas" },
    { pattern: /\blista\s+de\s+s[ií]mbolos\b/i, canonical: "Lista de Símbolos" },
    { pattern: /\bsum[aá]rio\b/i, canonical: "Sumário" },
    { pattern: /\bgloss[aá]rio\b/i, canonical: "Glossário" },
    { pattern: /\bap[eê]ndice[s]?\b/i, canonical: "Apêndice" },
    { pattern: /\banexo[s]?\b/i, canonical: "Anexo" },
    { pattern: /\b[ií]ndice(?:\s+remissivo)?\b/i, canonical: "Índice" },
];

const CUSTOM_INSTITUTIONAL_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
    { pattern: /\btermo\s+de\s+autoriza[cç][aã]o\b/i, label: "Termo de Autorização" },
    { pattern: /\bdeclara[cç][aã]o\s+de\s+autenticidade\b/i, label: "Declaração de Autenticidade" },
    { pattern: /\bparecer\s+do\s+comit[eê]\s+de\s+[eé]tica\b|\bcep\b/i, label: "Parecer do Comitê de Ética" },
    { pattern: /\blista\s+de\s+quadros\b/i, label: "Lista de Quadros" },
    { pattern: /\blista\s+de\s+gr[aá]ficos\b/i, label: "Lista de Gráficos" },
];

export function recognizeInstitutionStructureDeterministic(
    rawText: string,
    fileName?: string
): RecognizedInstitutionStructure {
    const text = String(rawText || "").replace(/\r\n/g, "\n");
    const detected = new Set<string>(ABNT_MANDATORY_PRE_TEXTUAL);
    const customDetected: string[] = [];

    for (const rule of REGEX_TO_CANONICAL_SECTION) {
        if (rule.pattern.test(text)) {
            detected.add(rule.canonical);
        }
    }

    for (const customRule of CUSTOM_INSTITUTIONAL_PATTERNS) {
        if (customRule.pattern.test(text)) {
            detected.add(customRule.label);
            customDetected.push(customRule.label);
        }
    }

    const lines = text
        .split(/\n+/)
        .map((l) => l.trim())
        .filter((l) => l.length >= 4);

    let institutionName = "";
    const instLine = lines.find((l) =>
        /^(?:universidade|faculdade|instituto|centro\s+universit[aá]rio|funda[cç][aã]o|puc|usp|unicamp|uf[a-z]{1,4}|fiocruz)\b/i.test(l)
    );
    if (instLine) {
        institutionName = instLine.slice(0, 120);
    }

    let headerText = "";
    const headerLines = lines.slice(0, 5).filter((l) =>
        /(?:minist[eé]rio|universidade|faculdade|instituto|programa\s+de|departamento|curso\s+de)/i.test(l)
    );
    if (headerLines.length > 0) {
        headerText = headerLines.slice(0, 2).join(" · ").slice(0, 160);
    }

    let natureSuggestion = "";
    const natureLine = lines.find((l) =>
        /(?:trabalho\s+de\s+conclus[aã]o|monografia|disserta[cç][aã]o|tese).{10,}(?:requisito|obten[cç][aã]o|t[ií]tulo|grau)/i.test(l)
    );
    if (natureLine) {
        natureSuggestion = natureLine.slice(0, 280);
    }

    const ordered = orderStructureByAbnt(Array.from(detected));
    return {
        institutionName,
        headerText,
        natureSuggestion,
        recognizedSections: ordered,
        customSections: customDetected,
        method: "deterministic",
        summaryNote: `Reconhecidas ${ordered.length} seção(ões) estruturais${fileName ? ` do modelo "${fileName}"` : ""}.`,
    };
}

export async function extractTextFromUploadedTemplateFile(
    file: File
): Promise<{ rawText: string; pdfBase64?: string }> {
    const name = String(file?.name || "").toLowerCase();

    if (name.endsWith(".docx")) {
        const buffer = await file.arrayBuffer();
        const zip = await JSZip.loadAsync(buffer);
        const docXml = await zip.file("word/document.xml")?.async("string");
        const headerXml = await zip.file("word/header1.xml")?.async("string");
        const combinedXml = `${headerXml || ""}\n${docXml || ""}`;
        const plain = combinedXml
            .replace(/<\/w:p>/g, "\n")
            .replace(/<\/w:tr>/g, "\n")
            .replace(/<[^>]+>/g, " ")
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/[ \t]{2,}/g, " ")
            .replace(/\n{3,}/g, "\n\n")
            .trim();
        return { rawText: plain };
    }

    if (name.endsWith(".pdf")) {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        let binary = "";
        for (let i = 0; i < bytes.length; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        const base64 = btoa(binary);
        // Extrai também eventuais cadeias legíveis para fallback rápido
        const asciiHint = new TextDecoder("latin1").decode(bytes).replace(/[^\x20-\x7E\nÀ-ÿ]/g, " ");
        return { rawText: asciiHint.slice(0, 12000), pdfBase64: base64 };
    }

    const text = await file.text();
    const cleaned = name.endsWith(".html") || name.endsWith(".htm")
        ? text.replace(/<[^>]+>/g, "\n").replace(/\n{2,}/g, "\n").trim()
        : text;
    return { rawText: cleaned };
}

export async function analyzeInstitutionTemplate(params: {
    fileName?: string;
    rawText: string;
    pdfBase64?: string;
    allowAiFallback?: boolean;
}): Promise<RecognizedInstitutionStructure> {
    const base = recognizeInstitutionStructureDeterministic(params.rawText, params.fileName);

    const needsAi =
        Boolean(params.pdfBase64) ||
        (params.allowAiFallback && base.recognizedSections.length <= ABNT_MANDATORY_PRE_TEXTUAL.length && params.rawText.trim().length > 80);

    if (!needsAi) {
        return base;
    }

    const ai = new GeminiBrowserClient();
    const promptText = `
Analise o modelo/manual de trabalho acadêmico institucional abaixo e identifique a ESTRUTURA DE PÁGINAS exigida pela instituição.
Responda EXCLUSIVAMENTE em JSON válido com as chaves:
{
  "institutionName": "Nome da instituição ou vazio",
  "headerText": "Cabeçalho institucional se houver ou vazio",
  "natureSuggestion": "Texto modelo de nota de apresentação da Folha de Rosto se houver ou vazio",
  "sections": ["Lista ordenada de elementos pré-textuais e pós-textuais exigidos, usando preferencialmente os nomes canônicos: Capa, Folha de Rosto, Ficha Catalográfica, Errata, Folha de Aprovação, Dedicatória, Agradecimentos, Epígrafe, Resumo (Vernáculo), Abstract (Inglês), Lista de Ilustrações, Lista de Tabelas, Lista de Abreviaturas e Siglas, Lista de Símbolos, Sumário, Glossário, Apêndice, Anexo, Índice, além de nomes específicos da instituição caso existam"]
}

TEXTO DE REFERÊNCIA DO MODELO:
${params.rawText.slice(0, 10000)}
`;

    try {
        const contents: any = params.pdfBase64
            ? {
                  parts: [
                      { inlineData: { mimeType: "application/pdf", data: params.pdfBase64 } },
                      { text: promptText },
                  ],
              }
            : promptText;

        const res = await ai.models.generateContent({
            model: "gemini-3-flash-preview",
            contents,
            config: {
                temperature: 0.1,
                maxOutputTokens: 2048,
                responseMimeType: "application/json",
            },
        });

        const parsed = JSON.parse(String(res.text || "{}").replace(/```json|```/g, "").trim());
        const aiSections: string[] = Array.isArray(parsed?.sections)
            ? parsed.sections.map((s: any) => String(s || "").trim()).filter(Boolean)
            : [];

        const merged = orderStructureByAbnt([...ABNT_MANDATORY_PRE_TEXTUAL, ...base.recognizedSections, ...aiSections]);
        const custom = merged.filter((s) => !ABNT_ALL_KNOWN_SECTIONS.includes(s));

        return {
            institutionName: String(parsed?.institutionName || base.institutionName || "").trim(),
            headerText: String(parsed?.headerText || base.headerText || "").trim(),
            natureSuggestion: String(parsed?.natureSuggestion || base.natureSuggestion || "").trim(),
            recognizedSections: merged,
            customSections: custom,
            method: "ai",
            summaryNote: `Modelo institucional analisado com sucesso: ${merged.length} seção(ões) identificada(s).`,
        };
    } catch {
        return base;
    }
}
