import { GeminiBrowserClient } from "./GeminiClient.js";
import { SystemConfig } from "../config/SystemConfig.js";

/**
 * AGENTE DE ESCRITA - GENESIS PRO v1.3
 * FUNÇÃO: "A Carne" - Redigir parágrafos acadêmicos e seções completas proporcionais ao MPL, Matriz Metodológica e TSAC.
 */

export interface WritingCitationCard {
    text?: string;
    citation?: string;
    author?: string;
    year?: number | string;
    author_year?: string;
    abntReferenceNbr6023?: string;
    nbr10520Narrative?: string;
    nbr10520Parenthetical?: string;
    officialUrl?: string;
}

export interface WritingComposeContext {
    course?: string;
    theme?: string;
    problema?: string;
    objetivoGeral?: string;
    objetivosEspecificos?: string[];
    chapterObjetivoEspecifico?: string;
    sectionType?: "intro" | "development" | "conclusion";
    sumario?: string;
    docFont?: string;
    charsPerPage?: number;
    targetChars?: number;
    primaryCitations?: WritingCitationCard[];
    comparativeSupplement?: WritingCitationCard[];
    previousSectionsContext?: string;
    nextSectionTitle?: string;
    documentProfile?: "academico_nbr14724" | "artigo_nbr6022" | "projeto_nbr15287";
    citationStyle?: "nbr10520_2023" | "caixa_alta";
}

export const WRITING_PROMPT_TEMPLATE = (topic: string, citation: any, feedback: string = "") => `
ATUE COMO UM PESQUISADOR ACADÊMICO EXPERIENTE.
Sua tarefa é escrever UM parágrafo denso e coeso para a seção/capítulo: "${topic}".

DADOS DE ENTRADA:
1. CITAÇÃO OBRIGATÓRIA (O Verbo): "${citation.citation}"
2. FONTE DA CITAÇÃO: ${citation.author_year}
3. FEEDBACK DE CORREÇÃO (Se houver, corrija isto): ${feedback ? feedback : "Nenhum."}

REGRAS DE ESCRITA:
- O parágrafo deve introduzir o conceito do tópico.
- A citação deve ser integrada naturalmente ao texto (use conforme o autor, segundo fulano, etc., ou citação ao final).
- O tom deve ser formal, impessoal e científico (3ª pessoa).
- NÃO invente dados. Use apenas a retórica acadêmica para costurar a citação.
- Tamanho: Entre 100 a 200 palavras.

SAÍDA ESPERADA:
Apenas o texto do parágrafo, pronto para ser inserido no documento.
`;

export const WRITING_NO_CITATION_PROMPT_TEMPLATE = (topic: string, feedback: string = "") => `
ATUE COMO UM PESQUISADOR ACADÊMICO EXPERIENTE.
Sua tarefa é escrever de forma introdutória, dissertativa e teórica para a seção/capítulo: "${topic}".

DADOS DE ENTRADA:
1. FEEDBACK DE CORREÇÃO (Se houver, corrija isto): ${feedback ? feedback : "Nenhum."}

REGRAS DE ESCRITA:
- O texto deve introduzir ou discorrer sobre os conceitos fundamentais do tópico de forma acadêmica.
- O tom deve ser formal, impessoal e científico (3ª pessoa).
- Tamanho: Entre 150 a 250 palavras.
- Deve apresentar coerência para figurar como um capítulo de um trabalho de conclusão de curso.

SAÍDA ESPERADA:
Apenas o texto acadêmico construído, estruturado em 2 a 3 parágrafos curtos.
`;

function formatPrimaryCitationsBlock(
    citation: any,
    primaryCitations?: WritingCitationCard[],
    comparativeSupplement?: WritingCitationCard[]
): string {
    const cards: WritingCitationCard[] = [];
    if (Array.isArray(primaryCitations) && primaryCitations.length > 0) {
        cards.push(...primaryCitations);
    } else if (citation && citation.citation) {
        cards.push({
            text: citation.citation,
            author_year: citation.author_year,
            abntReferenceNbr6023: citation.reference
        });
    }

    if (cards.length === 0) {
        return "Nenhuma citação empírica obrigatória vinculada a este recorte (mantenha rigor teórico sem inventar citações numéricas ou autoria fictícia).";
    }

    const lines = cards.map((c, idx) => {
        const body = c.text || c.citation || "";
        const paren = c.nbr10520Parenthetical || c.author_year || (c.author && c.year ? `(${c.author}, ${c.year})` : "");
        const narr = c.nbr10520Narrative || "";
        const ref = c.abntReferenceNbr6023 || "";
        return `  [Citação Primária ${idx + 1}]\n  - Conteúdo verificável: "${body}"\n  - Chamada ABNT (NBR 10520): ${paren}${narr ? ` | Narrativa: ${narr}` : ""}\n  - Referência NBR 6023: ${ref || "já catalogada no projeto"}`;
    });

    if (Array.isArray(comparativeSupplement) && comparativeSupplement.length > 0) {
        const comp = comparativeSupplement[0];
        lines.push(
            `  [Fonte Comparativa/Histórica Complementar — uso apenas como contraste evolutivo]\n  - Conteúdo: "${comp.text || comp.citation || ""}"\n  - Chamada: ${comp.nbr10520Parenthetical || `(${comp.author}, ${comp.year})`}`
        );
    }

    return lines.join("\n");
}

function sanitizeAcademicProse(raw: string): string {
    return String(raw || "")
        .replace(/\r\n/g, "\n")
        .replace(/^\s{0,3}#{1,6}\s+.*$/gm, "")
        .replace(/\*\*(.*?)\*\*/g, "$1")
        .replace(/__(.*?)__/g, "$1")
        .replace(/^\s*[-*•]\s+/gm, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

function hasCompleteSentenceEnding(text: string): boolean {
    const t = String(text || "").trim();
    return /[.!?"”)\]]$/.test(t);
}

export const WRITING_EXTENDED_PROMPT_TEMPLATE = (
    topic: string,
    citation: any,
    targetPages: number,
    feedback: string = "",
    ctx?: WritingComposeContext
) => {
    const charsPerPage = Math.max(1800, Number(ctx?.charsPerPage) || 2300);
    const targetChars = Math.max(750, Number(ctx?.targetChars) || Math.round(targetPages * charsPerPage));
    const minWords = Math.max(120, Math.round((targetChars * 0.86) / 6.3));
    const maxWords = Math.max(minWords + 40, Math.round((targetChars * 0.98) / 6.1));

    const tsacT = Number(SystemConfig.tsacTopicPercent) || 15;
    const tsacS = Number(SystemConfig.tsacSustentationPercent) || 37;
    const tsacA = Number(SystemConfig.tsacArgumentationPercent) || 33;
    const tsacC = Number(SystemConfig.tsacConclusionPercent) || 15;

    const citationsBlock = formatPrimaryCitationsBlock(
        citation,
        ctx?.primaryCitations,
        ctx?.comparativeSupplement
    );

    const objetivosList = Array.isArray(ctx?.objetivosEspecificos) && ctx!.objetivosEspecificos.length > 0
        ? ctx!.objetivosEspecificos.map((o, i) => `  ${i + 1}. ${o}`).join("\n")
        : "  (Seguir estrutura do Sumário aprovado)";

    const isIntro = ctx?.sectionType === "intro" || topic.toUpperCase().includes("INTRODUÇÃO");
    const isConc = ctx?.sectionType === "conclusion" || topic.toUpperCase().includes("CONCLUSÃO") || topic.toUpperCase().includes("CONSIDERAÇÕES FINAIS");

    const sectionSpecificDirective = isIntro
        ? `REGRAS DA INTRODUÇÃO COMPLETA (ABNT):
- Contextualize o tema dentro do curso (${ctx?.course || "graduação"}) partindo do panorama geral até a delimitação específica.
- Apresente explicitamente a justificativa acadêmica e social da pesquisa.
- Insira de forma fluida o Problema de Pesquisa ("${ctx?.problema || "conforme matriz"}"), o Objetivo Geral ("${ctx?.objetivoGeral || "conforme matriz"}") e sintetize o percurso metodológico e os objetivos específicos em forma de texto dissertativo corrido (proibido colar lista com bullets).`
        : isConc
        ? `REGRAS DA CONCLUSÃO / CONSIDERAÇÕES FINAIS (ABNT):
- Retome diretamente a pergunta-problema ("${ctx?.problema || "conforme matriz"}") demonstrando como os capítulos responderam ao objetivo geral ("${ctx?.objetivoGeral || "conforme matriz"}").
- Sintetize os achados correspondentes a cada objetivo específico, aponte contribuições práticas/acadêmicas e registre possíveis desdobramentos futuros sem abrir dados novos não fundamentados.`
        : `REGRAS DO CAPÍTULO/SEÇÃO DE DESENVOLVIMENTO (TSAC):
- Foque estritamente no Objetivo Específico vinculado a este capítulo: "${ctx?.chapterObjetivoEspecifico || "Conforme Matriz Metodológica e título da seção"}".
- Aplique o modelo estrutural TSAC com proporção aproximada:
  * T (${tsacT}%): Tópico frasal e contextualização conceitual da seção;
  * S (${tsacS}%): Sustentação empírica/bibliográfica integrando naturalmente as citações fornecidas no padrão ABNT NBR 10520 (narrative ou parentética);
  * A (${tsacA}%): Argumentação analítica, problematização crítica e relação com o problema central;
  * C (${tsacC}%): Síntese conclusiva e gancho de transição coeso para o tópico seguinte.`;

    const continuityBlock = (ctx?.previousSectionsContext || ctx?.nextSectionTitle)
        ? `\nCONTINUIDADE CONTEXTUAL COM AS SEÇÕES ADJACENTES (MANTENHA O FIO CONDUTOR):\n${
              ctx?.previousSectionsContext
                  ? `- Trecho/síntese do que já foi desenvolvido imediatamente antes (dê continuidade lógica sem repetir frases): "${ctx.previousSectionsContext}"\n`
                  : ""
          }${
              ctx?.nextSectionTitle
                  ? `- Próxima seção do Sumário (prepare gancho ao final sem invadir o conteúdo dela): "${ctx.nextSectionTitle}"`
                  : ""
          }\n`
        : "";

    const minParagraphs = Math.max(4, Math.min(14, Math.round(targetPages * 3)));
    const maxParagraphs = Math.max(minParagraphs + 2, Math.min(18, Math.round(targetPages * 4.5)));

    const maxLinesBudget = Math.max(12, Math.round(targetPages * 34));

    return `
ATUE COMO UM PESQUISADOR ACADÊMICO SÊNIOR DA FIOCRUZ/ABNT.
Sua tarefa é redigir o TEXTO COMPLETO, DENSO E CONTÍNUO da seção: "${topic}".

ORÇAMENTO MACROPARAMÉTRICO MPL (META RÍGIDA DE EXTENSÃO DO SUMÁRIO):
- Páginas-alvo desta seção: ${targetPages} página(s) (Fonte: ${ctx?.docFont || "Arial"}, ${charsPerPage} caracteres/página).
- Extensão exata esperada: entre ${Math.round(targetChars * 0.88).toLocaleString("pt-BR")} e no máximo ${targetChars.toLocaleString("pt-BR")} caracteres (~${minWords} a ${maxWords} palavras, máximo de ~${maxLinesBudget} linhas A4), organizados entre ${minParagraphs} e ${maxParagraphs} parágrafos acadêmicos bem encadeados.
- REGRA CRÍTICA: NUNCA ultrapasse ${targetChars.toLocaleString("pt-BR")} caracteres para não invadir a página do próximo capítulo no Sumário, e também não entregue texto incompleto ou frases interrompidas.

MATRIZ METODOLÓGICA OFICIAL DO TRABALHO (RESPEITAR 100%):
- Curso / Área: ${ctx?.course || "Acadêmico"}
- Tema Delimitado: "${ctx?.theme || topic}"
- Problema de Pesquisa: "${ctx?.problema || "Não informado"}"
- Objetivo Geral: "${ctx?.objetivoGeral || "Não informado"}"
- Objetivos Específicos do Projeto:
${objetivosList}
${ctx?.chapterObjetivoEspecifico ? `- Objetivo Específico específico deste capítulo: "${ctx.chapterObjetivoEspecifico}"` : ""}
${continuityBlock}
LASTRO BIBLIOGRÁFICO VERIFICADO (NBR 10520 / NBR 6023):
${citationsBlock}

${sectionSpecificDirective}

FEEDBACK DE AUDITORIA/CORREÇÃO ANTERIOR:
${feedback ? feedback : "Nenhum."}

RESTRIÇÕES INEGOCIÁVEIS DE ESTILO E FORMATAÇÃO:
1. Escreva APENAS texto corrido em parágrafos dissertativos completos (proibido listas com hífen/bullets, proibido repetir o título da seção no início, proibido Markdown como **negrito** ou #títulos).
2. Linguagem formal, impessoal, em 3ª pessoa e rigorosamente científica.
3. Citações parentéticas devem seguir o padrão ${ctx?.citationStyle === "caixa_alta" ? "tradicional em caixa alta: (SOBRENOME, ano)" : "ABNT NBR 10520:2023: (Sobrenome, ano)"}. Caso inclua citação direta com mais de 3 linhas, coloque em parágrafo separado iniciando com "> " e sem aspas.
4. Proibido inventar autores, anos, leis revogadas, estatísticas ou citações falsas além das fornecidas acima.
`;
};

export class WritingAgent {
    private ai = new GeminiBrowserClient();
    private model = 'gemini-3-flash-preview';

    async compose(
        topic: string,
        citation: any,
        feedback: string = "",
        targetPages: number = 1,
        context?: WritingComposeContext
    ) {
        const effectivePages = Math.max(0.5, Number(targetPages) || 1);
        const prompt = WRITING_EXTENDED_PROMPT_TEMPLATE(topic, citation, effectivePages, feedback, context);

        const charsPerPage = Math.max(1800, Number(context?.charsPerPage) || 2300);
        const estimatedChars = Math.max(750, Number(context?.targetChars) || Math.round(effectivePages * charsPerPage));
        // Gemini 3 inclui thinkingTokens dentro de maxOutputTokens: manter piso mínimo de 8192 impede cortes na 2ª/3ª linha.
        const maxOutputTokens = Math.min(16384, Math.max(8192, Math.ceil(estimatedChars * 1.5)));

        const response = await this.ai.models.generateContent({
            model: this.model,
            contents: prompt,
            config: {
                temperature: 0.35,
                maxOutputTokens
            }
        });

        let composed = sanitizeAcademicProse(response.text || "");
        const lastAttempt = response.meta?.internalAttempts?.[response.meta.internalAttempts.length - 1];
        const wasTruncated = lastAttempt?.finishReason === "MAX_TOKENS" || (!hasCompleteSentenceEnding(composed) && composed.length < estimatedChars * 0.86);

        if (composed && wasTruncated) {
            const tail = composed.slice(-650);
            const remainingChars = Math.max(350, estimatedChars - composed.length);
            const continuationPrompt = `
Continue exatamente de onde o texto acadêmico da seção "${topic}" foi interrompido, SEM repetir o que já foi escrito e mantendo linguagem formal ABNT em 3ª pessoa.
Complete a frase/ideia final e desenvolva o fechamento até atingir aproximadamente mais ${remainingChars.toLocaleString("pt-BR")} caracteres (sem ultrapassar o limite total de ${estimatedChars.toLocaleString("pt-BR")} caracteres), encerrando com ponto final conclusivo.

ÚLTIMO TRECHO ESCRITO:
"${tail}"

SAÍDA ESPERADA: apenas a continuação direta do texto corrido, em parágrafos acadêmicos.
`;
            try {
                const contRes = await this.ai.models.generateContent({
                    model: this.model,
                    contents: continuationPrompt,
                    config: {
                        temperature: 0.35,
                        maxOutputTokens: 8192
                    }
                });
                const contText = sanitizeAcademicProse(contRes.text || "");
                if (contText) {
                    const needsSpace = !hasCompleteSentenceEnding(composed);
                    composed = needsSpace ? `${composed} ${contText}` : `${composed}\n\n${contText}`;
                }
            } catch (contErr) {
                console.warn("WritingAgent continuation warning:", contErr);
            }
        }

        // Trava de segurança do limite de páginas do Sumário:
        // Se a IA ultrapassar o teto previsto (>103% de estimatedChars), apara no último fechamento completo de frase/parágrafo.
        const hardCeiling = Math.round(estimatedChars * 1.03);
        if (composed.length > hardCeiling) {
            const slice = composed.slice(0, hardCeiling);
            const minKeep = Math.floor(estimatedChars * 0.72);
            const lastParaEnd = slice.lastIndexOf("\n\n");
            if (lastParaEnd >= minKeep && hasCompleteSentenceEnding(slice.slice(0, lastParaEnd))) {
                composed = slice.slice(0, lastParaEnd).trim();
            } else {
                const sentenceEnds = [
                    slice.lastIndexOf(". "),
                    slice.lastIndexOf(".\n"),
                    slice.lastIndexOf("! "),
                    slice.lastIndexOf("? "),
                    slice.endsWith(".") ? slice.length - 1 : -1,
                ];
                const bestEnd = Math.max(...sentenceEnds);
                if (bestEnd >= minKeep) {
                    composed = slice.slice(0, bestEnd + 1).trim();
                }
            }
        }

        return composed;
    }

    async composeResumoOrAbstract(
        kind: "resumo" | "abstract",
        ctx: {
            course?: string;
            theme?: string;
            problema?: string;
            objetivoGeral?: string;
            objetivosEspecificos?: string[];
            introText?: string;
            devPreview?: string;
            conclusionText?: string;
            resumoText?: string;
            resumoKeywords?: string;
            documentProfile?: "academico_nbr14724" | "artigo_nbr6022" | "projeto_nbr15287";
        }
    ): Promise<{ text: string; keywords: string }> {
        const isEng = kind === "abstract";
        const isArtigo = ctx.documentProfile === "artigo_nbr6022";
        const wordRangeEn = isArtigo ? "between 110 and 230 words" : "between 160 and 350 words";
        const wordRangePt = isArtigo ? "entre 110 e 230 palavras (~750 a 1.500 caracteres)" : "entre 160 e 350 palavras (~1.100 a 2.300 caracteres)";
        const objList = Array.isArray(ctx.objetivosEspecificos) && ctx.objetivosEspecificos.length > 0
            ? ctx.objetivosEspecificos.map((o, i) => `${i + 1}. ${o}`).join(" | ")
            : "";

        const prompt = isEng
            ? `
ACT AS AN ACADEMIC TRANSLATOR AND SCIENTIFIC EDITOR (ABNT NBR 6028:2021).
Your task is to write the complete English ABSTRACT and Keywords for the ${isArtigo ? "scientific article (NBR 6022)" : "academic work"} below.

WORK DATA:
- Course/Field: ${ctx.course || "Academic Graduation"}
- Title/Theme: "${ctx.theme || ""}"
- Research Problem: "${ctx.problema || ""}"
- General Objective: "${ctx.objetivoGeral || ""}"
${ctx.resumoText ? `- Portuguese Resumo (BASE TRANSLATION SOURCE — keep full fidelity): "${ctx.resumoText}"` : ""}
${ctx.resumoKeywords ? `- Portuguese Palavras-chave: "${ctx.resumoKeywords}"` : ""}
${!ctx.resumoText && ctx.introText ? `- Introduction synthesis: "${ctx.introText.slice(0, 1200)}"` : ""}
${!ctx.resumoText && ctx.conclusionText ? `- Conclusion synthesis: "${ctx.conclusionText.slice(0, 1000)}"` : ""}

MANDATORY ABNT NBR 6028:2021 RULES:
1. Single, continuous academic paragraph in formal third-person English (${wordRangeEn}).
2. Cover contextualization/theme, objective, methodology, main analytical findings, and concluding synthesis.
3. No bullet lists, no Markdown, no bibliographic citations inside the Abstract.
4. Provide 3 to 5 keywords separated by semicolons with lowercase initials (e.g., "education; pedagogy; active learning.") per NBR 6028:2021.

Respond ONLY with valid JSON:
{
  "text": "Single paragraph abstract text...",
  "keywords": "keyword 1; keyword 2; keyword 3."
}
`
            : `
ATUE COMO EDITOR CIENTÍFICO SÊNIOR ESPECIALISTA EM ABNT NBR 6028:2021.
Sua tarefa é redigir o RESUMO (em língua portuguesa) e as Palavras-chave para o ${isArtigo ? "artigo científico (NBR 6022)" : "trabalho acadêmico"} abaixo.

DADOS DO TRABALHO:
- Curso/Área: ${ctx.course || "Graduação"}
- Título/Tema: "${ctx.theme || ""}"
- Problema de Pesquisa: "${ctx.problema || ""}"
- Objetivo Geral: "${ctx.objetivoGeral || ""}"
${objList ? `- Objetivos Específicos: ${objList}` : ""}
${ctx.introText ? `- Síntese da Introdução redigida: "${ctx.introText.slice(0, 1400)}"` : ""}
${ctx.devPreview ? `- Síntese do Desenvolvimento redigido: "${ctx.devPreview.slice(0, 1200)}"` : ""}
${ctx.conclusionText ? `- Síntese da Conclusão redigida: "${ctx.conclusionText.slice(0, 1200)}"` : ""}

REGRAS OBRIGATÓRIAS DA ABNT NBR 6028:2021:
1. Texto em PARÁGRAFO ÚNICO contínuo, formal, impessoal, em 3ª pessoa, verbo na voz ativa, ${wordRangePt}.
2. Deve ressaltar o contexto/tema, o objetivo geral, o método utilizado (pesquisa bibliográfica/descritiva conforme o texto), os resultados principais e as conclusões alcançadas.
3. Proibido usar bullets, tópicos, citações bibliográficas ou Markdown.
4. Gere de 3 a 5 palavras-chave representativas em minúsculas separadas por ponto e vírgula, terminando com ponto final (ex.: "pedagogia; ludicidade; educação infantil.").

Responda EXCLUSIVAMENTE em JSON válido:
{
  "text": "Parágrafo único do resumo...",
  "keywords": "palavra-chave 1; palavra-chave 2; palavra-chave 3."
}
`;

        const response = await this.ai.models.generateContent({
            model: this.model,
            contents: prompt,
            config: {
                temperature: 0.25,
                maxOutputTokens: 4096,
                responseMimeType: "application/json",
            },
        });

        const raw = String(response.text || "{}").replace(/```json|```/g, "").trim();
        let text = "";
        let keywords = "";
        try {
            const parsed = JSON.parse(raw);
            text = sanitizeAcademicProse(String(parsed?.text || "").replace(/\n+/g, " ").trim());
            keywords = sanitizeAcademicProse(String(parsed?.keywords || "").replace(/\n+/g, " ").trim());
        } catch {
            text = sanitizeAcademicProse(raw.replace(/\n+/g, " ").trim());
        }
        return { text, keywords };
    }

    async composeOptionalOrInstitutionalPage(params: {
        sectionTitle: string;
        course?: string;
        theme?: string;
        institution?: string;
        student?: string;
        advisor?: string;
        existingText?: string;
        instruction?: string;
    }): Promise<string> {
        const prompt = `
ATUE COMO EDITHE, ASSISTENTE METODOLÓGICA DE NORMALIZAÇÃO ACADÊMICA (ABNT NBR 14724).
Sua tarefa é redigir ou aprimorar o elemento "${params.sectionTitle}" do trabalho acadêmico abaixo.

DADOS DO PROJETO:
- Instituição: ${params.institution || "[Instituição de Ensino]"}
- Curso: ${params.course || "[Curso]"}
- Tema / Título: "${params.theme || "[Título do Trabalho]"}"
- Autor(a): ${params.student || "[Nome do Autor]"}
- Orientador(a): ${params.advisor || "[Nome do Orientador]"}
- Texto atual na seção: "${params.existingText ? params.existingText.slice(0, 2000) : "(Vazio)"}"
- Pedido específico do estudante antes de salvar: "${params.instruction || `Redigir modelo completo e pronto para uso de "${params.sectionTitle}" conforme ABNT / instituição.`}"

REGRAS:
1. Adeque o formato ao tipo da página solicitada:
   - Dedicatória / Agradecimentos / Epígrafe: tom humano, respeitoso e acadêmico adequado.
   - Termo de Autorização / Declaração de Autenticidade / Ficha Catalográfica / Errata: formato documental institucional completo com campos claros apenas onde houver dado pessoal faltante.
   - Glossário / Lista de Abreviaturas e Siglas / Apêndice / Anexo / Índice: estrutura técnica organizada pertinente ao tema "${params.theme || params.course}".
2. Entregue texto limpo, sem Markdown (** ou #).

SAÍDA ESPERADA: apenas o texto pronto para ser inserido na página "${params.sectionTitle}".
`;

        const response = await this.ai.models.generateContent({
            model: this.model,
            contents: prompt,
            config: {
                temperature: 0.3,
                maxOutputTokens: 4096,
            },
        });
        return sanitizeAcademicProse(response.text || "");
    }

    async refineSectionExcerpt(params: {
        action: "expand" | "condense" | "academic_tone" | "grammar_cohesion";
        sectionTitle: string;
        targetText: string;
        isSelection?: boolean;
        course?: string;
        theme?: string;
        customInstruction?: string;
    }): Promise<string> {
        const actionLabels: Record<string, string> = {
            expand: "EXPANDIR E APROFUNDAR o argumento mantendo rigor científico, citações e coesão (aumente em cerca de 40% a 60% sem encher linguiça)",
            condense: "RESUMIR E ENXUGAR o trecho mantendo todas as ideias centrais e citações (reduza redundâncias em cerca de 30% a 40%)",
            academic_tone: "AJUSTAR O TOM ACADÊMICO para 3ª pessoa formal, impessoal, vocabulário científico preciso e padrão ABNT",
            grammar_cohesion: "CORRIGIR GRAMÁTICA, ORTOGRAFIA E COESÃO entre frases/parágrafos segundo a norma culta da língua portuguesa",
        };
        const directive = actionLabels[params.action] || actionLabels.academic_tone;

        const prompt = `
ATUE COMO EDITHE, REVISORA CIENTÍFICA SÊNIOR EM NORMAS ABNT.
TAREFA: ${directive}.

CONTEXTO DO TRABALHO:
- Curso: ${params.course || "Acadêmico"}
- Tema: "${params.theme || params.sectionTitle}"
- Seção atual: "${params.sectionTitle}"
- Escopo: ${params.isSelection ? "Trecho específico selecionado pelo estudante" : "Texto completo da seção"}
${params.customInstruction ? `- Orientação adicional do aluno: "${params.customInstruction}"` : ""}

TEXTO ORIGINAL A REFINAR:
"""
${params.targetText}
"""

REGRAS ESTRITAS:
1. PRESERVE INTEGRALMENTE todas as citações (SOBRENOME, ANO) ou Sobrenome (ANO) já existentes no texto, sem inventar novos autores ou dados fictícios.
2. Entregue APENAS o texto refinado pronto para substituir o original (sem comentários introdutórios, sem explicações, sem Markdown como **negrito** ou #títulos).
3. Mantenha parágrafos limpos, coesos e bem estruturados.
`;

        const response = await this.ai.models.generateContent({
            model: this.model,
            contents: prompt,
            config: {
                temperature: 0.25,
                maxOutputTokens: 8192,
            },
        });
        return sanitizeAcademicProse(response.text || "");
    }
}