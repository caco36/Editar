import { GeminiBrowserClient, Type } from "./GeminiClient.js";
import { ACADEMIC_PROMPT_TEMPLATE, FIOCRUZ_STRUCTURE_CONTEXT } from "../../rag/abnt_norms.js";
import { SystemConfig } from "../config/SystemConfig.js";
import { AcademicEngine } from "../logic/AcademicEngine.js";

export const MODEL = 'gemini-3-flash-preview';

export class GenesisAI {
    private ai = new GeminiBrowserClient();

    async generateMatriz(course: string, theme: string, citations: any[]) {
        SystemConfig.log('GenesisAI', 'INFO', 'Gerando Matriz Metodológica baseada nas citações...');
        const prompt = `
        Crie uma Matriz Metodológica para um TCC de ${course} sobre o tema "${theme}".
        Use as seguintes citações como base para formular os objetivos:
        ${JSON.stringify(citations)}
        
        REGRAS:
        1. Crie 1 Problema de Pesquisa.
        2. Crie 1 Objetivo Geral.
        3. Crie ESTRITAMENTE entre 3 e 5 Objetivos Específicos.
        
        Retorne em JSON:
        {
            "problema": "...",
            "objetivo_geral": "...",
            "objetivos_especificos": ["...", "..."]
        }
        `;
        
        const res = await this.ai.models.generateContent({ 
            model: MODEL, 
            contents: prompt, 
            config: { 
                responseMimeType: "application/json",
                temperature: 0.4 
            } 
        });
        return JSON.parse(res.text || "{}");
    }

    private sanitizeSummaryOutput(raw: string): string {
        const lines = String(raw || '')
            .split(/\r?\n/)
            .map((line) => line.replace(/<\/?center>/gi, '').trim())
            .filter((line) => {
                if (!line) return false;
                const cleanUpper = AcademicEngine.clean(line).toUpperCase();
                if (cleanUpper === 'SUMÁRIO' || cleanUpper === 'SUMARIO') return false;
                return true;
            });

        return lines
            .map((line) => {
                let cleanLine = AcademicEngine.clean(line)
                    .replace(/\(ELEMENTO.*?\)/gi, '')
                    .replace(/\(OBRIGATÓRIO.*?\)/gi, '')
                    .replace(/\(PÓS-TEXTUAL.*?\)/gi, '')
                    .replace(/PÁGINA\s*[\d\-\s]+/gi, '')
                    .replace(/^[-•]\s*/, '')
                    .trim();

                const match = cleanLine.match(/^([\d.]+)\s+(.+)$/);
                if (match) {
                    const num = match[1].endsWith('.') ? match[1].slice(0, -1) : match[1];
                    const level = num.split('.').length;
                    const formattedTitle = AcademicEngine.formatSectionTitleByLevel(match[2], level);
                    return `${num} ${formattedTitle}`;
                }

                if (cleanLine.toUpperCase() === 'REFERÊNCIAS' || cleanLine.toUpperCase() === 'REFERENCIAS') {
                    return 'REFERÊNCIAS';
                }

                return cleanLine;
            })
            .filter((line) => line.length > 0)
            .join('\n');
    }

    async nameStructure(matriz: any, numSubcapitulos: number, totalPages: number = 22) {
        const specificObjs: string[] = AcademicEngine.normalizeObjetivosEspecificos(matriz?.objetivos_especificos);
        const hasExplicitObjectives = specificObjs.length > 0;
        const safeTotalPages = Number(totalPages) > 0 ? Number(totalPages) : 22;
        const chapterPlan = AcademicEngine.calculateChapterStructurePlan(
            safeTotalPages,
            hasExplicitObjectives ? specificObjs.length : 3
        );
        const devChaptersCount = chapterPlan.developmentChaptersCount;
        const lastDevChapter = chapterPlan.developmentChapterNumbers[devChaptersCount - 1];
        const conclusionChapterNum = chapterPlan.conclusionChapterNumber;
        const explicitMappingBlock = hasExplicitObjectives
            ? `\n           TRAVA DE QUANTIDADE DE CAPÍTULOS (1 OBJETIVO ESPECÍFICO = 1 CAPÍTULO DE DESENVOLVIMENTO): A Matriz contém EXATAMENTE ${devChaptersCount} objetivos específicos. Portanto, crie ESTRITAMENTE ${devChaptersCount} capítulos principais de Nível 1 no Desenvolvimento (numerados de 2 até ${lastDevChapter}), correspondendo 1 para 1 na ordem exata:\n${specificObjs
                  .map(
                      (obj, idx) =>
                          `           - Capítulo ${idx + 2}: correspondente ao ${idx + 1}º Objetivo Específico ("${obj}")`
                  )
                  .join('\n')}`
            : '';

        SystemConfig.log(
            'GenesisAI',
            'INFO',
            `Nomeando estrutura (${safeTotalPages} págs) com ${devChaptersCount} capítulos de desenvolvimento (${specificObjs.length} objetivos específicos) e ${numSubcapitulos} subcapítulos...`
        );
        const prompt = `
        ATUE COMO UM ESPECIALISTA EM NORMALIZAÇÃO ACADÊMICA DA FIOCRUZ.
        USE O CONTEXTO ABAIXO PARA GERAR UM SUMÁRIO PERFEITO.

        --- INÍCIO DO CONTEXTO RAG ---
        ${FIOCRUZ_STRUCTURE_CONTEXT}
        --- FIM DO CONTEXTO RAG ---

        TAREFA: 
        Crie o Sumário de um TCC de ${safeTotalPages} páginas baseado nesta Matriz Metodológica:
        ${JSON.stringify(matriz)}
        
        REQUISITOS DE CRIAÇÃO (ESTRITOS):
        1. Retorne APENAS o texto puro do conteúdo do sumário, um item por linha, SEM tags HTML (<center>SUMÁRIO</center>), SEM negrito Markdown (**) e SEM o cabeçalho "SUMÁRIO". CADA item do sumário DEVE estar em uma ÚNICA linha, contendo o número e o título (Ex: "2 TÍTULO: subtítulo"). NUNCA quebre a linha entre o número e o título.
        2. A Introdução é o Capítulo 1. A Conclusão é o último capítulo numerado (Capítulo ${conclusionChapterNum}). Inclua REFERÊNCIAS no final (sem número).
        3. O Desenvolvimento deve ser dividido em ESTRITAMENTE ${devChaptersCount} Capítulos Principais (Nível 1, numerados de 2 a ${lastDevChapter}) baseados nos Objetivos Específicos da Matriz.${explicitMappingBlock}
        4. Você DEVE criar aproximadamente ${numSubcapitulos} subcapítulos no total (Nível 2 e Nível 3), distribuídos entre todos os capítulos de desenvolvimento sem deixar nenhum capítulo subdetalhado (mínimo de 2 a 3 subseções no capítulo mais enxuto).
        5. ASSIMETRIA E PROFUNDIDADE (MANDATÓRIO): Você DEVE criar uma estrutura profunda e variada. NUNCA crie capítulos com a mesma quantidade de subseções (evite o efeito "gêmeos").
           - Crie seções de Nível 2 (Ex: 2.1) e Nível 3 (Ex: 2.1.1).
           - Exemplo de variação obrigatória:
             * Capítulo 2: 2 seções secundárias (2.1, 2.2) e terciárias (2.2.1, 2.2.2).
             * Capítulo 3: 2 seções secundárias (3.1, 3.2) e terciária (3.1.1).
             * Capítulo 4: 2 seções secundárias (4.1, 4.2) e terciárias (4.1.1, 4.1.2, 4.2.1).
        6. REGRA DO PIVOT E QUADRO 17 FIOCRUZ (MANDATÓRIO):
           - Use o formato "TÍTULO PRINCIPAL: subtítulo".
           - Nos NÍVEIS 1 e 2 (Ex: "2 TÍTULO: subtítulo" e "2.1 TÍTULO: subtítulo"), a parte antes dos dois pontos deve ser TODA EM MAIÚSCULO e a parte após os dois pontos em minúsculo.
           - Nos NÍVEIS 3, 4 e 5 (Ex: "2.2.1 Título do subitem: subtítulo"), a parte antes dos dois pontos deve ter APENAS a primeira letra maiúscula (caixa baixa / Sentence case, preservando siglas), NUNCA tudo em maiúsculo; a parte após os dois pontos deve ser em minúsculo.
        7. NÃO inclua números de páginas, NÃO coloque ponto final após o último dígito da numeração (Ex: use "2.1", nunca "2.1.") e NÃO use a palavra "Capítulo" antes da numeração.
        8. FIDELIDADE ESTRITA À MATRIZ RECEBIDA (MANDATÓRIO) E ANTI-EXTRAPOLAÇÃO: Preserve integralmente o recorte do "tema", o "problema", o "objetivo_geral" e todos os "objetivos_especificos" exatamente na ordem fornecida na Matriz Metodológica acima. NUNCA substitua, inverta, omita nem invente novos objetivos específicos ou subtópicos fora da matriz recebida (proibido introduzir tecnologia educacional, TICs, formação continuada docente ou outros recortes ausentes dos objetivos específicos). Cada subseção (Nível 2 e 3) deve usar o léxico direto do seu respectivo Objetivo Específico.
        `;
        
        const res = await this.ai.models.generateContent({ 
            model: MODEL, 
            contents: prompt, 
            config: { temperature: 0.3 } 
        });
        return this.sanitizeSummaryOutput(res.text || "");
    }

    async generate(course: string, theme: string, pages: number) {
        // Usando o Template RAG injetado
        const prompt = ACADEMIC_PROMPT_TEMPLATE(course, theme);
        
        const res = await this.ai.models.generateContent({ 
            model: MODEL, 
            contents: prompt, 
            config: { temperature: 0.8 } 
        });
        return res.text;
    }

    async suggestDeepThemes(course: string) {
        SystemConfig.log('GenesisAI', 'INFO', `Executando Análise Metodológica Profunda de temas para: ${course}...`);
        const prompt = `
        Atue como um Orientador Doutor em Metodologia Científica.
        Realize uma Análise Profunda e elabore ESTRITAMENTE 3 propostas de temas de alta relevância acadêmica para um TCC no curso de "${course}".

        REGRAS OBRIGATÓRIAS PARA O CAMPO "titulo":
        1. Deve seguir estritamente o formato com dois-pontos: "TÍTULO PRINCIPAL: subtítulo detalhado".
        2. A parte antes dos dois-pontos (:) DEVE ser toda em LETRAS MAIÚSCULAS.
        3. A parte após os dois-pontos (:) DEVE ser em letras minúsculas (exceto siglas ou nomes próprios).
        4. O comprimento total da string "titulo" (incluindo espaços e dois-pontos) DEVE ter OBRIGATORIAMENTE entre 40 e 80 caracteres (mínimo absoluto 34 e máximo absoluto 84 caracteres).

        Para cada uma das 3 propostas, forneça:
        - "titulo": O tema delimitado seguindo rigorosamente as regras acima.
        - "problema": A pergunta norteadora (Problema de Pesquisa) clara e recortada.
        - "justificativa": Relevância acadêmica, profissional e social do tema (2 a 3 frases).
        - "viabilidade": Avaliação da disponibilidade de acervo bibliográfico e fontes científicas sobre o tema.
        `;

        const res = await this.ai.models.generateContent({
            model: MODEL,
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            titulo: { type: Type.STRING, description: "Tema no formato TÍTULO EM MAIÚSCULO: subtítulo em minúsculo (entre 40 e 80 caracteres)" },
                            problema: { type: Type.STRING, description: "Pergunta problema de pesquisa" },
                            justificativa: { type: Type.STRING, description: "Justificativa acadêmica e mercadológica" },
                            viabilidade: { type: Type.STRING, description: "Análise de viabilidade bibliográfica" }
                        },
                        required: ["titulo", "problema", "justificativa", "viabilidade"]
                    }
                },
                temperature: 0.4
            }
        });

        const parsed = JSON.parse(res.text || "[]");
        SystemConfig.log('GenesisAI', 'SUCCESS', `${parsed.length} propostas de Análise Profunda geradas com sucesso.`);
        return parsed;
    }
}