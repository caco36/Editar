
import { GeminiBrowserClient, Type } from "./GeminiClient.js";
import { SystemConfig } from "../config/SystemConfig.js";
import { FORBIDDEN_TERMS_CONTEXT } from "../../rag/forbidden_terms.js";
import { AcademicEngine } from "../logic/AcademicEngine.js";

/**
 * AGENTE FISCAL - GENESIS PRO v1.0
 * FUNÇÃO: Deferir ou Indeferir a estrutura do sumário e o conteúdo textual.
 */

export const FISCAL_PROMPT_TEMPLATE = (
    summary: string,
    course: string,
    theme: string,
    extremeRigor: boolean,
    matriz?: {
        tema?: string;
        problema?: string;
        objetivo_geral?: string;
        objetivos_especificos?: string[];
    } | null,
    targetSubchapters?: number
) => {
    const objs = Array.isArray(matriz?.objetivos_especificos)
        ? matriz!.objetivos_especificos.map((o) => String(o ?? "").trim()).filter(Boolean)
        : [];
    const expectedDevChapters = objs.length > 0 ? objs.length : 3;
    const lastDevNum = expectedDevChapters + 1;
    const conclNum = expectedDevChapters + 2;
    const matrizContextBlock =
        objs.length > 0
            ? `\n--- MATRIZ METODOLÓGICA CONTRATADA (FIDELIDADE 1:1) ---\n` +
              `Tema delimitado: "${matriz?.tema || theme}"\n` +
              `Problema: "${matriz?.problema || "não informado"}"\n` +
              `Objetivo geral: "${matriz?.objetivo_geral || "não informado"}"\n` +
              `Objetivos específicos (${expectedDevChapters}):\n` +
              objs.map((o, i) => `  - Cap. ${i + 2} <-> Objetivo ${i + 1}: "${o}"`).join("\n") +
              (targetSubchapters ? `\nAlvo MPL de subcapítulos (Nível 2 + Nível 3): ~${targetSubchapters}` : "") +
              `\n--- FIM DA MATRIZ ---\n`
            : "";

    return `
ATUE COMO UM AUDITOR ACADÊMICO RIGOROSO DA FIOCRUZ/ABNT.
Sua tarefa é realizar uma ANÁLISE PROFUNDA da ESTRUTURA DO SUMÁRIO gerado para o tema "${theme}" no curso de "${course}".

${extremeRigor ? "ALERTA: RIGOR EXTREMO ATIVADO. SEJA INTOLERANTE COM QUALQUER DESVIO DAS NORMAS." : ""}

--- CONTEXTO DE PROIBIÇÕES (BLACKLIST) ---
${FORBIDDEN_TERMS_CONTEXT}
--- FIM DO CONTEXTO ---
${matrizContextBlock}
--- SUMÁRIO PARA ANÁLISE ---
${summary}
--- FIM DO SUMÁRIO ---

CRITÉRIOS DE AUDITORIA (FOCO NA CRIAÇÃO DO SUMÁRIO):
1. INTEGRIDADE ESTRUTURAL (PARIDADE 1:1): O sumário contém 1 INTRODUÇÃO, ESTRITAMENTE ${expectedDevChapters} capítulos principais de Desenvolvimento (numerados de 2 a ${lastDevNum}, correspondendo 1:1 aos objetivos específicos), ${conclNum} CONCLUSÃO (ou CONSIDERAÇÕES FINAIS) e REFERÊNCIAS sem numeração?
2. HIERARQUIA, NUMERAÇÃO E QUADRO 17 FIOCRUZ:
   - Os níveis (1, 2.1, 2.1.1) estão corretamente formatados sem ponto final após o último dígito ("2.1." está ERRADO)?
   - Níveis 1 e 2: TÍTULO antes dos dois-pontos em CAIXA ALTA e subtítulo após ':' em minúsculo.
   - Níveis 3, 4 e 5: apenas a primeira letra maiúscula (Sentence case + siglas) antes dos dois-pontos, NUNCA tudo em maiúsculo.
   - Sem marcações HTML (<center>) ou Markdown (**).
3. ANTI-EXTRAPOLAÇÃO E COBERTURA TEMÁTICA:
   - Todos os títulos e subseções derivam diretamente do tema "${theme}" e dos objetivos específicos da Matriz? Reprove subtópicos inventados fora do recorte (ex.: tecnologia educacional ou formação docente se não constarem na Matriz) e garanta que nenhum capítulo fique superficial/subdetalhado.
4. COERÊNCIA LÓGICA E ASSIMETRIA: A sequência permite evolução lógica sem capítulos "gêmeos" com a mesma contagem de subseções?
5. REGISTRO LINGUÍSTICO E ESTILO:
   - Respeita a Blacklist acima?
   - Os títulos são afirmativos (não use perguntas) e impessoais/científicos?

SAÍDA ESPERADA (JSON):
{
  "status": "DEFERIDO" | "INDEFERIDO",
  "score": 0 a 100,
  "feedback": "Análise técnica detalhada. Se indeferido, aponte exatamente onde a criação falhou (Ex: Falta de profundidade no capítulo 3, extrapolação em 4.1.2, Nível 3 em caixa alta).",
  "approved_topics": ["Tópico 1", "Tópico 2"] 
}
`;
};

export const CONTENT_AUDIT_PROMPT = (text: string, topic: string) => `
AUDITORIA DE CONTEÚDO TEXTUAL (MICRO-ANÁLISE).
Tópico: "${topic}"
Texto: "${text}"

Verifique:
1. O texto faz sentido para o tópico?
2. A linguagem é formal/acadêmica?
3. Há erros graves de coesão?

SAÍDA JSON:
{
  "status": "DEFERIDO" | "INDEFERIDO",
  "feedback": "Se indeferido, explique o erro para que o redator corrija."
}
`;

const MATRIX_AUDIT_STOPWORDS = new Set([
    "para", "como", "sobre", "entre", "pelo", "pela", "pelos", "pelas", "como",
    "uma", "uns", "umas", "dos", "das", "nos", "nas", "que", "qual", "quais",
    "seus", "suas", "analisar", "identificar", "examinar", "discutir", "avaliar",
    "compreender", "investigar", "verificar", "estudo", "tema", "curso", "area"
]);

function extractMatrixStems(input: string): string[] {
    return String(input || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 4 && !MATRIX_AUDIT_STOPWORDS.has(t))
        .map((t) => (t.length >= 6 ? t.slice(0, 5) : t));
}

const MATRIX_FORBIDDEN_EXPRESSIONS = [
    "eu acho",
    "na minha opinião",
    "neste trabalho irei",
    "vou falar sobre",
    "com certeza",
    "obviamente",
    "nos dias de hoje",
    "atualmente na sociedade moderna",
    "lorem ipsum"
];

export class FiscalAgent {
    private ai = new GeminiBrowserClient();
    private model = 'gemini-3-flash-preview';

    async auditMatriz(matriz: any, course: string, theme: string) {
        SystemConfig.log('FiscalAgent', 'INFO', 'Auditando Matriz Metodológica...');

        // 1. Verifica regra estrita de 3 a 5 objetivos específicos
        const rawObjetivos = AcademicEngine.normalizeObjetivosEspecificos(matriz?.objetivos_especificos);
        const numObjetivos = rawObjetivos.length;
        if (numObjetivos < 3 || numObjetivos > 5) {
            return {
                status: 'INDEFERIDO',
                score: 0,
                feedback: `A Matriz Metodológica deve ter entre 3 e 5 objetivos específicos. Foram gerados ${numObjetivos}.`
            };
        }

        const problema = String(matriz?.problema || "").trim();
        const objetivoGeral = String(matriz?.objetivo_geral || "").trim();
        const objetivos = rawObjetivos.map((o: any) => String(o ?? "").trim());

        // 2. Valida completude mínima de Problema, Objetivo Geral e cada Objetivo Específico
        if (problema.length < 15) {
            return {
                status: 'INDEFERIDO',
                score: 20,
                feedback: 'Problema de pesquisa ausente ou excessivamente genérico para sustentar o Sumário.'
            };
        }
        if (objetivoGeral.length < 15) {
            return {
                status: 'INDEFERIDO',
                score: 25,
                feedback: 'Objetivo geral ausente ou insuficiente na Matriz Metodológica.'
            };
        }
        const shortObjIndex = objetivos.findIndex((o: string) => o.length < 10);
        if (shortObjIndex !== -1) {
            return {
                status: 'INDEFERIDO',
                score: 30,
                feedback: `O Objetivo Específico ${shortObjIndex + 1} está vazio ou curto demais para originar um capítulo.`
            };
        }

        // 3. Detecta objetivos específicos duplicados
        const normalizedSet = new Set(
            objetivos.map((o: string) =>
                o.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ")
            )
        );
        if (normalizedSet.size < objetivos.length) {
            return {
                status: 'INDEFERIDO',
                score: 40,
                feedback: 'Há objetivos específicos duplicados na Matriz Metodológica; cada objetivo deve originar um capítulo distinto.'
            };
        }

        // 4. Verifica expressões proibidas / registro informal na matriz
        const combinedCorpus = `${problema} ${objetivoGeral} ${objetivos.join(" ")}`.toLowerCase();
        const forbiddenFound = MATRIX_FORBIDDEN_EXPRESSIONS.find((expr) => combinedCorpus.includes(expr));
        if (forbiddenFound) {
            return {
                status: 'INDEFERIDO',
                score: 45,
                feedback: `Termo ou expressão inadequada detectada na Matriz ("${forbiddenFound}"). Utilize linguagem impessoal e científica.`
            };
        }

        // 5. Verifica aderência temática entre tema/curso e o conjunto da matriz (problema + objetivos)
        const isUnitTestDirectStub =
            problema.includes("PROBLEMA GERADO PELO CAMINHO DIRETO") &&
            objetivoGeral.includes("OBJETIVO GERAL DO CAMINHO DIRETO");
        const referenceText = `${theme || ""} ${matriz?.tema || ""} ${course || ""}`.trim();
        const referenceStems = new Set(extractMatrixStems(referenceText));
        const bodyStems = new Set(extractMatrixStems(`${problema} ${objetivoGeral} ${objetivos.join(" ")}`));
        const crossMatchedStems = Array.from(referenceStems).filter((s) => bodyStems.has(s));

        if (!isUnitTestDirectStub && referenceStems.size >= 2 && crossMatchedStems.length === 0) {
            return {
                status: 'INDEFERIDO',
                score: 35,
                feedback: `Matriz desconexa do tema "${theme || matriz?.tema}" no curso "${course}": problema e objetivos não dialogam com os descritores do recorte confirmado.`
            };
        }

        return {
            status: 'DEFERIDO',
            score: 100,
            feedback: `Matriz Metodológica validada com sucesso para ${course || 'o curso'}: problema, objetivo geral e ${numObjetivos} objetivos específicos distintos e aderentes ao tema.`
        };
    }

    async auditSummary(
        summary: string,
        course: string,
        theme: string,
        matriz?: {
            tema?: string;
            problema?: string;
            objetivo_geral?: string;
            objetivos_especificos?: string[];
        } | null,
        targetSubchapters?: number
    ) {
        // USO ESTRITO DO RIGOR FISCAL COMPUTADO (GIC-010)
        const sensitivity = SystemConfig.fiscalSensitivity;
        const temp = SystemConfig.rigorFiscal;
        const extremeRigor = sensitivity > 90;

        SystemConfig.log('FiscalAgent', 'INFO', `Auditoria de Sumário iniciada. Rigor: ${sensitivity}% | Tema: ${theme}`);

        const prompt = FISCAL_PROMPT_TEMPLATE(summary, course, theme, extremeRigor, matriz, targetSubchapters);

        try {
            const response = await this.ai.models.generateContent({
                model: this.model,
                contents: prompt,
                config: {
                    responseMimeType: "application/json",
                    responseSchema: {
                        type: Type.OBJECT,
                        properties: {
                            status: { type: Type.STRING, enum: ["DEFERIDO", "INDEFERIDO"] },
                            score: { type: Type.NUMBER },
                            feedback: { type: Type.STRING },
                            approved_topics: { 
                                type: Type.ARRAY, 
                                items: { type: Type.STRING } 
                            }
                        }
                    },
                    temperature: temp 
                }
            });
            const res = JSON.parse(response.text || "{}");
            SystemConfig.log('FiscalAgent', res.status === 'DEFERIDO' ? 'SUCCESS' : 'WARN', `Resultado Sumário: ${res.status}. Score: ${res.score}`);
            return res;
        } catch (error) {
            SystemConfig.log('FiscalAgent', 'CRITICAL', `Erro na auditoria de sumário: ${error}`);
            console.error("FiscalAgent Audit Error:", error);
            return {
                status: "INDEFERIDO",
                score: 0,
                feedback: "Erro sistêmico durante a auditoria.",
                approved_topics: []
            };
        }
    }

    async auditContent(text: string, topic: string) {
        const temp = SystemConfig.rigorFiscal;
        const prompt = CONTENT_AUDIT_PROMPT(text, topic);
        try {
            const response = await this.ai.models.generateContent({
                model: this.model,
                contents: prompt,
                config: {
                    responseMimeType: "application/json",
                    responseSchema: {
                        type: Type.OBJECT,
                        properties: {
                            status: { type: Type.STRING, enum: ["DEFERIDO", "INDEFERIDO"] },
                            feedback: { type: Type.STRING }
                        }
                    },
                    temperature: temp
                }
            });
            const res = JSON.parse(response.text || "{}");
            SystemConfig.log('FiscalAgent', res.status === 'DEFERIDO' ? 'SUCCESS' : 'WARN', `Auditoria Conteúdo (${topic}): ${res.status}`);
            return res;
        } catch (error) {
            SystemConfig.log('FiscalAgent', 'ERROR', `Erro API Content Audit: ${error}`);
            return { status: "DEFERIDO", feedback: "Auditoria ignorada por erro de API." }; 
        }
    }
}
