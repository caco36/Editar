import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import JSZip from 'jszip';

const SAMPLE_PNG_1X1_DATAURL =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function makeIntro7200Chars(): string {
    const baseParas = [
        "A educação infantil constitui a base fundamental sobre a qual se constrói todo o percurso formativo do ser humano, exigindo dos profissionais da pedagogia um olhar atento, sensível e fundamentado cientificamente sobre as múltiplas dimensões do desenvolvimento infantil. No cenário contemporâneo, as discussões pedagógicas têm ressaltado a urgência de superar práticas educativas tradicionais e fragmentadas, que priorizam a memorização passiva em detrimento da construção ativa do conhecimento pela criança.",
        "A centralidade da infância como tempo de descobertas e de apropriação cultural demanda metodologias que dialoguem diretamente com as necessidades biopsicossociais dos sujeitos em formação. Historicamente, a pedagogia tem reconhecido a ludicidade não apenas como um passatempo ou mera distração, mas como linguagem primordial por meio da qual a criança explora o mundo, testa hipóteses e atribui significados coletivos (KISHIMOTO, 2017).",
        "Refletir sobre a inserção de jogos educativos no cotidiano escolar exige superar o senso comum pedagógico e compreender a gênese sócio-histórica da brincadeira infantil. A mediação docente intencional transforma o brinquedo e o desafio lúdico em instrumentos potentes para a zona de desenvolvimento proximal, impulsionando saltos qualitativos na atenção voluntária, na linguagem oral e no raciocínio lógico (VYGOTSKY, 2007).",
        "A complexidade inerente ao processo de ensino e aprendizagem na primeira infância acentua-se quando se consideram a diversidade cultural e as especificidades socioemocionais presentes nas escolas públicas brasileiras. Nesse contexto, planejar sequências didáticas lúdicas requer alinhamento criterioso com os campos de experiência previstos na Base Nacional Comum Curricular (BRASIL, 2018).",
        "A relevância acadêmica e social de investigar os jogos educativos reside na necessidade de oferecer subsídios teóricos e práticos rigorosos aos docentes da educação infantil. Embora o discurso pedagógico reconheça o valor do brincar, ainda persiste em muitas instituições uma dicotomia artificial entre momentos livres de recreação e atividades dirigidas de alfabetização e numeramento.",
        "Diante desse panorama, o problema de investigação que orienta este estudo sintetiza-se na questão: de que maneira os jogos educativos podem contribuir para o processo de aprendizagem significativa na educação infantil? Responder a essa indagação demanda articular fundamentos epistemológicos sólidos com evidências descritivas da literatura pedagógica nacional recente.",
        "Para responder ao problema proposto, o objetivo geral deste trabalho consiste em analisar as contribuições dos jogos educativos para o desenvolvimento cognitivo e socioemocional na educação infantil. Esse propósito desdobra-se em três objetivos específicos complementares, correspondentes aos capítulos analíticos que estruturam o desenvolvimento da pesquisa.",
        "O primeiro objetivo específico consiste em conceituar os jogos educativos e examinar sua evolução histórica e pedagógica na educação infantil. Resgatar essas correntes teóricas permite compreender como a ludicidade foi incorporada progressivamente ao currículo da primeira infância como eixo estruturante do cuidado e da educação.",
        "O segundo objetivo específico direciona-se a classificar os principais tipos de jogos pedagógicos utilizados em sala de aula, distinguindo jogos de regras, jogos simbólicos, materiais manipuláveis e recursos digitais estruturados segundo suas potencialidades didáticas para cada faixa etária da pré-escola.",
        "O terceiro objetivo específico dedica-se a descrever os impactos concretos dessas ferramentas sobre a socialização, a autorregulação emocional, o pensamento lógico e a inclusão escolar das crianças, evidenciando como o erro lúdico converte-se em oportunidade formativa sem caráter punitivo.",
        "O percurso metodológico adotado apoia-se em pesquisa bibliográfica e descritiva de abordagem qualitativa, reunindo literatura especializada em pedagogia, psicologia do desenvolvimento e políticas curriculares vigentes para construir uma síntese crítica e coerente ao longo dos capítulos seguintes.",
        "No tocante à delimitação bibliográfica, priorizaram-se obras de referência consolidadas na área da pedagogia lúdica e documentos normativos oficiais aplicáveis à primeira infância brasileira, assegurando rigor conceitual na análise das interações entre mediação docente, organização dos espaços escolares e apropriação ativa de conhecimentos pelas crianças.",
        "Adicionalmente, examina-se como a intencionalidade pedagógica diferencia o jogo educativo espontâneo da atividade lúdica estruturada, destacando o planejamento didático, a observação contínua do desenvolvimento infantil e a adaptação sensível das regras às necessidades singulares de aprendizagem de cada turma na etapa pré-escolar.",
        "Cumpre ainda destacar que a organização dos tempos e dos materiais lúdicos no espaço escolar exerce papel decisivo na qualidade das experiências vivenciadas pelas crianças pequenas, exigindo critérios pedagógicos transparentes que priorizem segurança, variedade simbólica, acessibilidade comunicacional e estímulo à autonomia cooperativa durante as sessões lúdicas.",
        "Sob essa perspectiva integradora, a formação continuada dos professores revela-se determinante para evitar a instrumentalização mecânica do brincar, assegurando que cada proposta de jogo educativo dialogue com as culturas infantis, respeite os ritmos individuais de maturação e promova vínculos afetivos positivos no ambiente institucional.",
        "Igualmente relevante mostra-se a articulação entre a documentação pedagógica e a observação sistemática do engajamento lúdico, uma vez que registros reflexivos permitem ao educador identificar avanços conceituais, dificuldades motoras ou barreiras de participação social sem recorrer a exames classificatórios incompatíveis com a primeira infância.",
        "Cabe ainda ressaltar que a cooperação entre família e escola potencializa os efeitos formativos das práticas lúdicas, pois quando os responsáveis compreendem o valor cognitivo e relacional dos jogos educativos passam a valorizar o brincar estruturado como direito de aprendizagem assegurado na educação básica contemporânea.",
        "Do ponto de vista didático, o equilíbrio entre desafio cognitivo acessível e suporte docente progressivo evita tanto a frustração quanto a repetição automática de tarefas, favorecendo a autonomia intelectual, a curiosidade investigativa e a resolução cooperativa de conflitos cotidianos entre pares na pré-escola.",
        "Em síntese, a presente investigação contribui para fortalecer práticas docentes reflexivas e inclusivas na educação infantil, demonstrando que o vínculo entre ludicidade e aprendizagem sistemática constitui caminho fértil para promover o desenvolvimento integral infantil com fundamentação teórica consistente e aplicabilidade formativa permanente."
    ];
    return baseParas.join('\n\n');
}

function makeDevChapter4500Chars(): string {
    const unit =
        "A fundamentação teórica acerca dos jogos educativos na educação infantil apoia-se na compreensão da atividade lúdica como eixo estruturante da prática pedagógica (KISHIMOTO, 2017). Quando mediado com intencionalidade didática, o jogo supera o espontaneísmo e promove operações cognitivas complexas de classificação, seriação, reciprocidade social e resolução compartilhada de problemas. ";
    return Array.from({ length: 12 }, (_, idx) => `${unit}Análise teórica complementar ${idx + 1} articulada às diretrizes curriculares da educação básica (BRASIL, 2018).`).join('\n\n');
}

async function runIntegralZeroTokenTest() {
    console.log('=================================================================');
    console.log('TESTE INTEGRAL E2E (PORTAL -> FASE 1 -> FASE 2 -> FASE 3 A4) · 0 TOKENS');
    console.log('=================================================================');

    // 1. Checagem leve de saúde no servidor vivo (sem gastar cota de IA)
    try {
        const homeRes = await fetch('http://127.0.0.1:3000/');
        assert.equal(homeRes.status, 200, 'Servidor na porta 3000 deve servir index.html com HTTP 200');
        const htmlLive = await homeRes.text();
        assert.ok(htmlLive.includes('ed-preview-stage') && htmlLive.includes('ed-preview-a4'), 'HTML servido deve conter a estrutura paginada A4');

        const badGeminiRes = await fetch('http://127.0.0.1:3000/api/gemini/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        });
        assert.equal(badGeminiRes.status, 400, 'Validação de entrada vazia em /api/gemini/generate deve retornar 400 sem chamar API');

        const auditRes = await fetch('http://127.0.0.1:3000/api/dev/stage-audit');
        assert.equal(auditRes.status, 200, 'Endpoint /api/dev/stage-audit deve responder HTTP 200');
        console.log('[PASS] 1/7: Servidor HTTP na porta 3000 e validação de endpoints verificados (0 tokens gastos).');
    } catch (err: any) {
        console.warn(`[WARN] Verificação HTTP ao vivo ignorada (${err?.message || err}); prosseguindo com bateria DOM completa.`);
    }

    // 2. Preparação do bundle real do app em JSDOM com interceptador 0-tokens
    const tempDir = mkdtempSync(join(tmpdir(), 'editor-alfa-integral-'));
    try {
        const bundlePath = join(tempDir, 'app.mjs');
        await build({
            entryPoints: [fileURLToPath(new URL('./index.tsx', import.meta.url))],
            bundle: true,
            platform: 'node',
            format: 'esm',
            outfile: bundlePath
        });

        const htmlRaw = readFileSync(fileURLToPath(new URL('./index.html', import.meta.url)), 'utf8');
        const dom = new JSDOM(htmlRaw, { url: 'http://127.0.0.1:3000/' });
        const win = dom.window as any;

        // Polyfills mínimos seguros de JSDOM
        win.scrollTo = () => {};
        win.HTMLElement.prototype.scrollIntoView = () => {};
        win.requestAnimationFrame = (cb: any) => setTimeout(() => cb(Date.now()), 0);
        win.cancelAnimationFrame = (id: any) => clearTimeout(id);
        win.print = () => {};

        Object.assign(globalThis, {
            window: win,
            document: win.document,
            localStorage: win.localStorage,
            HTMLElement: win.HTMLElement,
            HTMLInputElement: win.HTMLInputElement,
            HTMLTextAreaElement: win.HTMLTextAreaElement,
            HTMLSelectElement: win.HTMLSelectElement,
            HTMLButtonElement: win.HTMLButtonElement,
            Event: win.Event,
            KeyboardEvent: win.KeyboardEvent,
            MouseEvent: win.MouseEvent,
            confirm: () => true
        });

        // Sessão em memória (AuthClient) será configurada logo após importar o bundle
        const E2E_ADMIN_USER = {
            id: 'usr_admin_e2e',
            email: 'hazimuthe@gmail.com',
            name: 'Pesquisador Teste Integral',
            role: 'admin' as const,
            authProvider: 'password' as const,
            plan: 'admin' as const,
            planStatus: 'active' as const,
            monthlyAiQuota: 999999,
            aiCallsUsed: 0,
            quotaResetMonth: '2026-11',
            aiRemaining: 999999,
            hasPaidAccess: true
        };

        const capturedWritingPrompts: string[] = [];
        const capturedWritingConfigs: any[] = [];
        let geminiCalls = 0;

        // Mock determinístico integral de todas as rotas da API (0 tokens reais)
        const mockFetch = async (input: any, init?: any) => {
            const url = typeof input === 'string' ? input : String(input?.url || '');
            const body = init?.body ? JSON.parse(String(init.body)) : {};

            if (url.includes('/api/auth/')) {
                return new Response(JSON.stringify({
                    ok: true,
                    user: E2E_ADMIN_USER,
                    projects: [],
                    dbDriver: 'local_file',
                    googleOAuthEnabled: false,
                    adminNeedsSetup: false
                }), { status: 200, headers: { 'Content-Type': 'application/json' } });
            }

            if (url.includes('/api/projects')) {
                return new Response(JSON.stringify({
                    ok: true,
                    projects: [],
                    project: {
                        id: 'proj_e2e_1',
                        userId: E2E_ADMIN_USER.id,
                        title: body?.title || 'Projeto E2E',
                        course: body?.state?.course || 'Pedagogia',
                        theme: body?.state?.theme || '',
                        pages: Number(body?.state?.pages || 22),
                        createdAt: new Date().toISOString(),
                        updatedAt: new Date().toISOString()
                    }
                }), { status: 200, headers: { 'Content-Type': 'application/json' } });
            }

            if (url.includes('/api/launch-checklist')) {
                return new Response(JSON.stringify({
                    ok: true,
                    checklist: {
                        summary: { totalStages: 3, validatedStages: 1, totalItems: 12, doneItems: 5 },
                        canUndo: false,
                        stages: []
                    }
                }), { status: 200, headers: { 'Content-Type': 'application/json' } });
            }

            if (url.includes('/api/rag/search-tema-e') || url.includes('/api/rag/research')) {
                const nowIso = new Date().toISOString();
                return new Response(JSON.stringify({
                    ok: true,
                    report: {
                        temaE: body?.temaE || '',
                        course: body?.course || 'Pedagogia',
                        normalizedSearchQuery: 'jogos educativos educacao infantil aprendizagem',
                        reusedFromServerRagCount: 2,
                        fetchedRawCandidatesCount: 2,
                        approvedNewWorksCount: 2,
                        discardedZeroToleranceCount: 0,
                        validatedWorks: [
                            {
                                workId: 'work-int-1',
                                sourceApi: 'OPENALEX',
                                workType: 'BOOK_OR_CHAPTER',
                                identifierType: 'ISBN',
                                identifierValue: '978-85-249-1745-0',
                                officialUrl: 'https://doi.org/10.1590/s0101-733020170001001',
                                title: 'Jogo, brinquedo, brincadeira e a educação',
                                authors: ['Tizuko Morchida Kishimoto'],
                                year: 2017,
                                venue: 'Cortez Editora',
                                isPeerReviewed: true,
                                isRetracted: false,
                                citationCount: 412,
                                isSeminalClassic: true,
                                normativeStatus: 'VIGENTE',
                                allowedAsPrimaryBasis: true,
                                usageRestrictionTag: null,
                                abstractOrExcerpt: 'O jogo educativo promove a construção ativa de regras, ludicidade e mediação pedagógica intencional na educação infantil.',
                                abntReferenceNbr6023: 'KISHIMOTO, Tizuko Morchida. Jogo, brinquedo, brincadeira e a educação. São Paulo: Cortez, 2017.',
                                normalizedKeywords: ['jogos', 'educativos', 'educacao', 'infantil', 'ludicidade', 'aprendizagem', 'pedagogia'],
                                storedAt: nowIso
                            },
                            {
                                workId: 'work-int-2',
                                sourceApi: 'LEXML_BRASIL',
                                workType: 'LEGISLATION_NORM',
                                identifierType: 'OFFICIAL_GOV_URL',
                                identifierValue: 'http://basenacionalcomum.mec.gov.br/',
                                officialUrl: 'http://basenacionalcomum.mec.gov.br/',
                                title: 'Base Nacional Comum Curricular',
                                authors: ['BRASIL'],
                                year: 2018,
                                venue: 'Ministério da Educação',
                                isPeerReviewed: true,
                                isRetracted: false,
                                citationCount: 980,
                                isSeminalClassic: false,
                                normativeStatus: 'VIGENTE',
                                allowedAsPrimaryBasis: true,
                                usageRestrictionTag: null,
                                abstractOrExcerpt: 'As interações e a brincadeira constituem eixos estruturantes das práticas pedagógicas na Educação Infantil conforme diretrizes vigentes.',
                                abntReferenceNbr6023: 'BRASIL. Ministério da Educação. Base Nacional Comum Curricular. Brasília: MEC, 2018.',
                                normalizedKeywords: ['educacao', 'infantil', 'jogos', 'brincadeira', 'aprendizagem', 'inclusao', 'curriculo'],
                                storedAt: nowIso
                            }
                        ],
                        citationCards: [
                            {
                                citationId: 'cit-int-1',
                                workId: 'work-int-1',
                                citationKind: 'INDIRETA',
                                nbr10520Parenthetical: '(KISHIMOTO, 2017)',
                                nbr10520Narrative: 'Kishimoto (2017)',
                                supportingContentForTsacS: 'O jogo educativo promove a construção ativa de regras e conceitos na infância mediante mediação intencional.',
                                pageLocator: '45',
                                allowedInTsacSAsPrimaryBasis: true,
                                usageGuidance: 'Uso liberado como sustentação primária no TSAC.',
                                keywords: ['jogos', 'educativos', 'educacao', 'infantil', 'ludicidade'],
                                year: 2017,
                                isSeminalClassic: true,
                                normativeStatus: 'VIGENTE',
                                createdAt: nowIso
                            },
                            {
                                citationId: 'cit-int-2',
                                workId: 'work-int-2',
                                citationKind: 'INDIRETA',
                                nbr10520Parenthetical: '(BRASIL, 2018)',
                                nbr10520Narrative: 'Brasil (2018)',
                                supportingContentForTsacS: 'As interações e a brincadeira constituem eixos estruturantes da Educação Infantil na legislação curricular vigente.',
                                pageLocator: '37',
                                allowedInTsacSAsPrimaryBasis: true,
                                usageGuidance: 'Norma vigente de uso primário no TSAC.',
                                keywords: ['educacao', 'infantil', 'brincadeira', 'aprendizagem'],
                                year: 2018,
                                isSeminalClassic: false,
                                normativeStatus: 'VIGENTE',
                                createdAt: nowIso
                            }
                        ],
                        discardedAudits: [],
                        executedAt: nowIso
                    }
                }), { status: 200, headers: { 'Content-Type': 'application/json' } });
            }

            if (url.includes('/api/rag/score-and-vault')) {
                const nowIso = new Date().toISOString();
                const allCandidates = [body?.temaE, ...(Array.isArray(body?.childThemes10) ? body.childThemes10 : [])].filter(Boolean);
                const options11 = allCandidates.map((opt: any, idx: number) => ({
                    optionId: opt.optionId,
                    isMatrixTemaE: Boolean(opt.isMatrixTemaE),
                    title: opt.title,
                    problem: opt.problem,
                    generalObjective: opt.generalObjective,
                    specificObjectives: Array.isArray(opt.specificObjectives) ? opt.specificObjectives : [],
                    score: {
                        optionId: opt.optionId,
                        isMatrixTemaE: Boolean(opt.isMatrixTemaE),
                        title: opt.title,
                        totalScore: Math.max(82, 95 - idx),
                        dimensions: {
                            normativeComplianceScore: 20,
                            tsacObjectiveReadinessScore: 27,
                            smartTemporalityScore: 18,
                            venueAuthorityScore: 14,
                            coverageDensityScore: 13
                        },
                        metrics: {
                            matchedPrimaryWorksCount: 2,
                            matchedComparativeOnlyWorksCount: 0,
                            coveredObjectivesCount: 3,
                            totalObjectivesCount: 3,
                            recentWorksCount: 1,
                            seminalClassicWorksCount: 1
                        },
                        matchedWorkIds: ['work-int-1', 'work-int-2'],
                        matchedCitationIds: ['cit-int-1', 'cit-int-2'],
                        comparativeOnlyWorkIds: [],
                        normativeWarning: null
                    },
                    selectionStatus: 'PENDING',
                    linkedWorkIds: ['work-int-1', 'work-int-2'],
                    linkedCitationIds: ['cit-int-1', 'cit-int-2']
                }));
                return new Response(JSON.stringify({
                    ok: true,
                    vaultBatch: {
                        vaultBatchId: 'vault_int_001',
                        course: body?.course || 'Pedagogia',
                        temaE: body?.temaE,
                        options11,
                        selectedOptionId: null,
                        studentAlert: {
                            triggered: false,
                            severity: 'NONE',
                            minimumRequiredPrimaryWorks: 3,
                            foundPrimaryWorks: 2,
                            studentMessagePtBr: null,
                            suggestedActionPtBr: null
                        },
                        createdAt: nowIso,
                        updatedAt: nowIso
                    }
                }), { status: 200, headers: { 'Content-Type': 'application/json' } });
            }

            if (url.includes('/api/rag/vault/select')) {
                return new Response(JSON.stringify({
                    ok: true,
                    vaultBatch: { vaultBatchId: body?.vaultBatchId || 'vault_int_001', selectedOptionId: body?.selectedOptionId || 'OPT-01' }
                }), { status: 200, headers: { 'Content-Type': 'application/json' } });
            }

            if (url.includes('/api/rag/handoff')) {
                return new Response(JSON.stringify({ ok: true, handoff: body || null }), { status: 200, headers: { 'Content-Type': 'application/json' } });
            }

            if (url.includes('/api/rag/')) {
                return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
            }

            if (url.includes('/api/launch-checklist')) {
                return new Response(JSON.stringify({
                    ok: true,
                    checklist: {
                        version: 1,
                        canUndo: false,
                        summary: { totalStages: 3, validatedStages: 0, totalItems: 12, doneItems: 0 },
                        stages: [
                            { id: 'etapa_1', order: 1, title: 'ETAPA 1', objective: 'Qualidade ABNT', status: 'em_andamento', unlocked: true, verificationReport: '', verifiedAt: null, items: [] }
                        ]
                    }
                }), { status: 200, headers: { 'Content-Type': 'application/json' } });
            }

            if (url.includes('/api/gemini/generate')) {
                geminiCalls++;
                const prompt = String(body?.contents || '');
                let text = '';

                // 1) Roteamento da Auditoria Semântica das 10 opções (Chamada IA #2 / #4)
                if (prompt.includes('OPÇÕES DE PESQUISA CANDIDATAS PARA AUDITORIA:')) {
                    const matchArr = prompt.match(/OPÇÕES DE PESQUISA CANDIDATAS PARA AUDITORIA:\s*(\[[\s\S]*?\])\s*\n\s*CRITÉRIOS OBRIGATÓRIOS/);
                    const candidates = matchArr ? JSON.parse(matchArr[1]) : [];
                    text = JSON.stringify(candidates.map((c: any) => ({
                        id: c.id,
                        tituloAuditado: String(c.titulo || ''),
                        motivo: `Opção ${c.id} apresenta coerência metodológica integral com o Tema-E e respeita o delineamento bibliográfico confirmado.`,
                        aprovado: true
                    })));
                }
                // 2) Roteamento do WritingAgent (Fase 3)
                else if (prompt.includes('TEXTO COMPLETO, DENSO E CONTÍNUO da seção:') || prompt.includes('Sua tarefa é escrever UM parágrafo') || prompt.includes('dissertativa e teórica para a seção') || prompt.includes('Continue exatamente de onde o texto acadêmico da seção')) {
                    capturedWritingPrompts.push(prompt);
                    capturedWritingConfigs.push(body?.config || {});
                    if (prompt.includes('1 INTRODUÇÃO')) {
                        text = makeIntro7200Chars();
                    } else {
                        text = makeDevChapter4500Chars();
                    }
                }
                // 2B) Roteamento Resumo (NBR 6028) e Abstract (Inglês)
                else if (prompt.includes('ESPECIALISTA EM ABNT NBR 6028')) {
                    const resumoText =
                        'O presente estudo analisa as contribuições dos jogos educativos para o desenvolvimento cognitivo, linguístico e socioemocional de crianças na educação infantil. Parte-se do problema de investigar de que maneira a mediação docente intencional por meio de recursos lúdicos favorece aprendizagens significativas na pré-escola. O objetivo geral consiste em examinar os fundamentos teóricos, as tipologias pedagógicas e os impactos formativos dos jogos educativos no cotidiano escolar. Adota-se pesquisa bibliográfica e descritiva de abordagem qualitativa, fundamentada em referenciais clássicos e contemporâneos da pedagogia lúdica e nas diretrizes curriculares nacionais vigentes. Os resultados evidenciam que jogos de regras, jogos simbólicos e materiais manipuláveis estimulam a atenção voluntária, a cooperação entre pares, o raciocínio lógico e a inclusão escolar quando articulados ao planejamento didático. Conclui-se que a integração sistemática da ludicidade fortalece práticas educativas reflexivas, superando a dicotomia entre o brincar livre e a apropriação intencional de saberes na primeira infância.';
                    text = JSON.stringify({
                        text: resumoText,
                        keywords: 'Educação infantil. Jogos educativos. Ludicidade. Pedagogia.'
                    });
                }
                else if (prompt.includes('ABSTRACT and Keywords')) {
                    const abstractText =
                        'This study analyzes the contributions of educational games to cognitive, linguistic, and socioemotional development in early childhood education. It investigates how intentional teacher mediation through playful resources fosters meaningful learning in preschool settings. The general objective is to examine the theoretical foundations, pedagogical typologies, and formative impacts of educational games in everyday school practice. A qualitative bibliographical and descriptive methodology is adopted, grounded in classical and contemporary play pedagogy literature and current national curriculum guidelines. Findings indicate that rule-based games, symbolic play, and manipulative materials strengthen voluntary attention, peer cooperation, logical reasoning, and school inclusion when integrated into instructional planning. It concludes that systematic integration of playfulness supports reflective teaching practices and bridges spontaneous play with purposeful knowledge construction in early childhood.';
                    text = JSON.stringify({
                        text: abstractText,
                        keywords: 'Early childhood education. Educational games. Playfulness. Pedagogy.'
                    });
                }
                // 2C) Roteamento Assistência Edithe na Fase 4 (páginas opcionais / institucionais)
                else if (prompt.includes('ASSISTENTE METODOLÓGICA DE NORMALIZAÇÃO ACADÊMICA')) {
                    text = 'Termo institucional redigido com apoio da Edithe em conformidade com a ABNT NBR 14724, autorizando a disponibilização acadêmica da obra em repositório institucional sem fins lucrativos.';
                }
                // 3) Roteamento do FiscalAgent (Auditoria do Sumário e Auditoria Textual)
                else if (prompt.includes('ATUE COMO UM AUDITOR ACADÊMICO RIGOROSO') || prompt.includes('ANÁLISE PROFUNDA da ESTRUTURA DO SUMÁRIO')) {
                    text = JSON.stringify({
                        status: 'DEFERIDO',
                        score: 96,
                        feedback: 'Estrutura aprovada com paridade 1:1 entre objetivos específicos da Matriz e capítulos do Desenvolvimento.',
                        approved_topics: ['1 INTRODUÇÃO', '2 FUNDAMENTOS', '3 TIPOLOGIAS', '4 CONTRIBUIÇÕES', '5 CONCLUSÃO', 'REFERÊNCIAS']
                    });
                }
                else if (prompt.includes('AUDITORIA DE CONTEÚDO TEXTUAL')) {
                    text = JSON.stringify({
                        status: 'DEFERIDO',
                        feedback: 'Texto coerente, formal e em conformidade acadêmica ABNT.'
                    });
                }
                // 4) Roteamento do GenesisAI (Fase 2 - Sumário)
                else if (prompt.includes('ESPECIALISTA EM NORMALIZAÇÃO ACADÊMICA DA FIOCRUZ') || prompt.includes('Crie o Sumário de um TCC')) {
                    text = [
                        '1 INTRODUÇÃO: contexto e relevância da pesquisa',
                        '2 FUNDAMENTOS TEÓRICOS DOS JOGOS EDUCATIVOS NA INFÂNCIA',
                        '2.1 Conceituação histórica e epistemológica da ludicidade escolar',
                        '2.2 Correntes pedagógicas clássicas e contemporâneas do brincar',
                        '2.3 Políticas curriculares nacionais para a primeira infância',
                        '2.4 Mediação docente e intencionalidade pedagógica lúdica',
                        '2.5 Zona de desenvolvimento proximal e aprendizagem ativa',
                        '2.6 Articulação entre currículo, afeto e cognição infantil',
                        '3 TIPOLOGIAS E USO DE JOGOS PEDAGÓGICOS EM SALA DE AULA',
                        '3.1 Jogos de regras e cooperação na educação infantil',
                        '3.2 Jogos simbólicos e representação social na pré-escola',
                        '3.3 Materiais manipuláveis no desenvolvimento lógico infantil',
                        '3.4 Jogos digitais educativos e mediação tecnológica docente',
                        '3.5 Planejamento didático de espaços lúdicos inclusivos',
                        '3.6 Critérios pedagógicos para seleção de artefatos lúdicos',
                        '4 CONTRIBUIÇÕES DOS JOGOS EDUCATIVOS PARA A APRENDIZAGEM INFANTIL',
                        '4.1 Impactos na linguagem oral, atenção e memória infantil',
                        '4.2 Desenvolvimento socioemocional e autorregulação em grupo',
                        '4.3 Construção do raciocínio lógico e noções matemáticas iniciais',
                        '4.4 Inclusão escolar e acessibilidade por meio da ludicidade',
                        '4.5 Avaliação formativa mediada por observação lúdica',
                        '4.6 Superação de barreiras entre o brincar e o aprender',
                        '5 CONCLUSÃO',
                        'REFERÊNCIAS'
                    ].join('\n');
                }
                // 5) Roteamento de 10 temas (Edithe Passo I -> requestResearchOptionsBatch)
                else if (prompt.includes('TAREFA ESTRITA:') || prompt.includes('opções de pesquisa distintas')) {
                    const enfoques = [
                        ['JOGOS EDUCATIVOS NA EDUCAÇÃO INFANTIL: mediação docente e ludicidade', 'Enfoque na mediação docente intencional durante práticas lúdicas.'],
                        ['LUDICIDADE E APRENDIZAGEM NA PRÉ-ESCOLA: jogos de regras na infância', 'Enfoque em jogos de regras e cooperação segundo a literatura pedagógica.'],
                        ['BRINQUEDOTECA E DESENVOLVIMENTO INFANTIL: o jogo na primeira infância', 'Enfoque nos espaços lúdicos estruturados e brinquedotecas escolares.'],
                        ['JOGOS SIMBÓLICOS NA EDUCAÇÃO INFANTIL: linguagem e interação social', 'Enfoque no jogo simbólico e na representação social infantil.'],
                        ['MATEMÁTICA LÚDICA NA PRIMEIRA INFÂNCIA: jogos pedagógicos e lógica', 'Enfoque na construção do raciocínio lógico inicial por meio de jogos.'],
                        ['INCLUSÃO ESCOLAR POR MEIO DO BRINCAR: jogos educativos na pré-escola', 'Enfoque na acessibilidade e participação inclusiva com recursos lúdicos.'],
                        ['HISTÓRIA E FUNDAMENTOS DO JOGO EDUCATIVO: perspectivas na pedagogia', 'Enfoque histórico-epistemológico sobre o papel do jogo na educação infantil.'],
                        ['TECNOLOGIAS E JOGOS DIGITAIS INFANTIS: mediação crítica na escola', 'Enfoque nos critérios pedagógicos para jogos digitais na primeira infância.'],
                        ['FORMAÇÃO DOCENTE PARA O LÚDICO: desafios dos jogos educativos infantis', 'Enfoque na formação de professores e planejamento curricular lúdico.'],
                        ['DESENVOLVIMENTO SOCIOEMOCIONAL INFANTIL: contribuições dos jogos educativos', 'Enfoque na autorregulação e convivência coletiva mediadas pelo brincar.']
                    ];
                    const opts = enfoques.map(([titulo, desc], idx) => ({
                        titulo,
                        descricaoVariacao: desc,
                        problema: `De que maneira ${titulo.split(':')[1]?.trim() || 'os jogos educativos'} contribuem para a aprendizagem na educação infantil segundo a literatura (eixo ${idx + 1})?`,
                        objetivoGeral: `Analisar na literatura pedagógica como ${titulo.split(':')[1]?.trim() || 'os jogos educativos'} potencializam a aprendizagem na educação infantil.`,
                        objetivosEspecificos: [
                            `Sistematizar os fundamentos teóricos acerca de ${titulo.split(':')[0].toLowerCase()} na educação infantil.`,
                            `Mapear tipologias e abordagens metodológicas descritas na produção científica sobre ${titulo.split(':')[1]?.trim() || 'ludicidade infantil'}.`,
                            `Discutir desafios e possibilidades formativas para a prática docente voltada à primeira infância.`
                        ]
                    }));
                    text = JSON.stringify(opts);
                }
                // 6) Turno conversacional da Edithe (Passos A -> I)
                else {
                    const stepMatch = prompt.match(/"currentStep"\s*:\s*"([A-I])"/i)
                        || prompt.match(/ENTRADA INICIAL DO CAMPO "CURSO/i);
                    const curStep = stepMatch && stepMatch[0].includes('ENTRADA INICIAL')
                        ? 'A'
                        : String((stepMatch && stepMatch[1]) || 'A').toUpperCase();

                    if (curStep === 'A') {
                        text = JSON.stringify({
                            reply: 'Contexto acadêmico registrado em Pedagogia. Escolha seu ponto de partida.',
                            currentStep: 'B',
                            stepLabel: 'Ponto de partida do tema',
                            pathwayBadge: 'Fase 1 · Definição',
                            centralHeadline: 'Como você deseja iniciar seu tema em Pedagogia?',
                            centralHelper: 'Selecione uma opção abaixo para começarmos.',
                            verificationIssueType: 'nenhum',
                            uiMode: 'choice_cards',
                            fieldLabel: 'Sua escolha ou resposta',
                            fieldPlaceholder: 'Ex: Já tenho um tema',
                            quickOptions: ['Já tenho um tema', 'Tenho somente uma ideia', 'Não tenho tema nem ideia', 'Meu tema foi rejeitado pelo orientador'],
                            baseConfirmedByStudent: false,
                            detectedCourse: 'Pedagogia',
                            records: [
                                { item: 'Contexto acadêmico', textoOriginal: 'Pedagogia', propostaEdithe: 'Pedagogia', confirmadoAluno: 'Pedagogia', situacao: 'Confirmado pelo aluno' }
                            ]
                        });
                    } else if (curStep === 'B') {
                        text = JSON.stringify({
                            reply: 'Ótimo! Qual é o tema ou ideia inicial que você pretende desenvolver?',
                            currentStep: 'C',
                            stepLabel: 'Tema inicial',
                            pathwayBadge: 'Fase 1 · Tema livre',
                            centralHeadline: 'Qual tema ou assunto você quer pesquisar?',
                            centralHelper: 'Escreva livremente o tema ou o foco principal do seu trabalho.',
                            verificationIssueType: 'nenhum',
                            uiMode: 'text_field',
                            fieldLabel: 'Tema inicial ou ideia de pesquisa',
                            fieldPlaceholder: 'Ex: jogos educativos na educação infantil',
                            quickOptions: [],
                            baseConfirmedByStudent: false,
                            records: [
                                { item: 'Contexto acadêmico', textoOriginal: 'Pedagogia', propostaEdithe: 'Pedagogia', confirmadoAluno: 'Pedagogia', situacao: 'Confirmado pelo aluno' },
                                { item: 'Nível e tipo de trabalho', textoOriginal: 'TCC de graduação', propostaEdithe: 'TCC de graduação', confirmadoAluno: 'TCC de graduação', situacao: 'Confirmado pelo aluno' }
                            ]
                        });
                    } else if (curStep === 'C') {
                        text = JSON.stringify({
                            reply: 'Elaborei esta proposta de tema delimitado para sua aprovação.',
                            currentStep: 'D',
                            stepLabel: 'Delimitação do tema',
                            pathwayBadge: 'Passo D · Decisão',
                            centralHeadline: 'Você aceita esta delimitação de tema?',
                            centralHelper: 'Clique em Sim para aceitar ou Não para ajustar.',
                            verificationIssueType: 'nenhum',
                            centralProposalLabel: 'Proposta de Tema Delimitado',
                            centralProposalText: 'O papel dos jogos educativos no desenvolvimento e na aprendizagem na educação infantil',
                            uiMode: 'text_field',
                            fieldLabel: 'Sua resposta ou ajuste para o tema',
                            fieldPlaceholder: 'Confirme ou ajuste o tema...',
                            quickOptions: [],
                            baseConfirmedByStudent: false,
                            records: [
                                { item: 'Contexto acadêmico', textoOriginal: 'Pedagogia', propostaEdithe: 'Pedagogia', confirmadoAluno: 'Pedagogia', situacao: 'Confirmado pelo aluno' },
                                { item: 'Tema delimitado', textoOriginal: 'jogos educativos na educação infantil', propostaEdithe: 'O papel dos jogos educativos no desenvolvimento e na aprendizagem na educação infantil', confirmadoAluno: '', situacao: 'Proposto pela EDITHE' }
                            ]
                        });
                    } else if (curStep === 'D') {
                        text = JSON.stringify({
                            reply: 'Tema delimitado confirmado! Confira a proposta de problema de pesquisa.',
                            currentStep: 'E',
                            stepLabel: 'Problema de pesquisa',
                            pathwayBadge: 'Passo E · Decisão',
                            centralHeadline: 'Qual é a pergunta central que sua pesquisa pretende responder?',
                            centralHelper: 'Confirme a pergunta sugerida ou escreva sua versão.',
                            verificationIssueType: 'nenhum',
                            centralProposalLabel: 'Proposta de Problema de Pesquisa',
                            centralProposalText: 'De que maneira os jogos educativos podem contribuir para o processo de aprendizagem na educação infantil?',
                            uiMode: 'text_field',
                            fieldLabel: 'Sua sugestão ou confirmação para o problema',
                            fieldPlaceholder: 'Confirme ou ajuste a pergunta...',
                            // Omitimos propositalmente quickOptions para testar o fallback automático Sim/Não!
                            quickOptions: [],
                            baseConfirmedByStudent: false,
                            records: [
                                { item: 'Tema delimitado', textoOriginal: 'O papel dos jogos educativos...', propostaEdithe: 'O papel dos jogos educativos no desenvolvimento e na aprendizagem na educação infantil', confirmadoAluno: 'O papel dos jogos educativos no desenvolvimento e na aprendizagem na educação infantil', situacao: 'Confirmado pelo aluno' },
                                { item: 'Problema de pesquisa', textoOriginal: '', propostaEdithe: 'De que maneira os jogos educativos podem contribuir para o processo de aprendizagem na educação infantil?', confirmadoAluno: '', situacao: 'Proposto pela EDITHE' }
                            ]
                        });
                    } else if (curStep === 'E') {
                        text = JSON.stringify({
                            reply: 'Problema confirmado! Veja a proposta de objetivo geral.',
                            currentStep: 'F',
                            stepLabel: 'Objetivo geral',
                            pathwayBadge: 'Passo F · Decisão',
                            centralHeadline: 'Você concorda com este objetivo geral?',
                            centralHelper: 'Ele sintetiza o propósito principal do estudo.',
                            verificationIssueType: 'nenhum',
                            centralProposalLabel: 'Proposta de Objetivo Geral',
                            centralProposalText: 'Analisar as contribuições dos jogos educativos para a aprendizagem na educação infantil.',
                            uiMode: 'text_field',
                            fieldLabel: 'Confirmação ou ajuste do objetivo geral',
                            fieldPlaceholder: 'Confirme ou ajuste...',
                            quickOptions: [],
                            baseConfirmedByStudent: false,
                            records: [
                                { item: 'Problema de pesquisa', textoOriginal: '', propostaEdithe: 'De que maneira os jogos educativos podem contribuir para o processo de aprendizagem na educação infantil?', confirmadoAluno: 'De que maneira os jogos educativos podem contribuir para o processo de aprendizagem na educação infantil?', situacao: 'Confirmado pelo aluno' },
                                { item: 'Objetivo geral', textoOriginal: '', propostaEdithe: 'Analisar as contribuições dos jogos educativos para a aprendizagem na educação infantil.', confirmadoAluno: '', situacao: 'Proposto pela EDITHE' }
                            ]
                        });
                    } else if (curStep === 'F') {
                        text = JSON.stringify({
                            reply: 'Objetivo geral confirmado! Agora valide os 3 objetivos específicos.',
                            currentStep: 'G',
                            stepLabel: 'Objetivos específicos',
                            pathwayBadge: 'Passo G · Decisão',
                            centralHeadline: 'Você aprova estes 3 objetivos específicos?',
                            centralHelper: 'Cada objetivo específico dará origem a um capítulo do Desenvolvimento.',
                            verificationIssueType: 'nenhum',
                            centralProposalLabel: 'Proposta de Objetivos Específicos',
                            centralProposalText: '1. Conceituar os jogos educativos na educação infantil; 2. Classificar os principais tipos de jogos pedagógicos utilizados em sala de aula; 3. Descrever os impactos dos jogos educativos no desenvolvimento cognitivo e social infantil.',
                            uiMode: 'text_field',
                            fieldLabel: 'Confirmação ou ajuste dos objetivos específicos',
                            fieldPlaceholder: 'Confirme ou ajuste...',
                            quickOptions: [],
                            baseConfirmedByStudent: false,
                            records: [
                                { item: 'Objetivo geral', textoOriginal: '', propostaEdithe: 'Analisar as contribuições dos jogos educativos para a aprendizagem na educação infantil.', confirmadoAluno: 'Analisar as contribuições dos jogos educativos para a aprendizagem na educação infantil.', situacao: 'Confirmado pelo aluno' },
                                { item: 'Objetivos específicos', textoOriginal: '', propostaEdithe: '1. Conceituar os jogos educativos na educação infantil; 2. Classificar os principais tipos de jogos pedagógicos utilizados em sala de aula; 3. Descrever os impactos dos jogos educativos no desenvolvimento cognitivo e social infantil.', confirmadoAluno: '', situacao: 'Proposto pela EDITHE' }
                            ]
                        });
                    } else if (curStep === 'G') {
                        text = JSON.stringify({
                            reply: 'Objetivos específicos confirmados! Deseja informar restrições ou passar à revisão final?',
                            currentStep: 'H',
                            stepLabel: 'Condições e restrições',
                            pathwayBadge: 'Passo H · Metodologia',
                            centralHeadline: 'Há alguma restrição ou preferência metodológica?',
                            centralHelper: 'Informe ou selecione a abordagem metodológica.',
                            verificationIssueType: 'nenhum',
                            uiMode: 'text_field',
                            fieldLabel: 'Condições ou restrições (opcional)',
                            fieldPlaceholder: 'Ex: Pesquisa bibliográfica sem pesquisa de campo',
                            quickOptions: ['Pesquisa bibliográfica qualitativa sem campo'],
                            baseConfirmedByStudent: false,
                            records: [
                                {
                                    item: 'Objetivos específicos',
                                    textoOriginal: '',
                                    propostaEdithe: '1. Conceituar os jogos educativos na educação infantil; 2. Classificar os principais tipos de jogos pedagógicos utilizados em sala de aula; 3. Descrever os impactos dos jogos educativos no desenvolvimento cognitivo e social infantil.',
                                    confirmadoAluno: '1. Conceituar os jogos educativos na educação infantil; 2. Classificar os principais tipos de jogos pedagógicos utilizados em sala de aula; 3. Descrever os impactos dos jogos educativos no desenvolvimento cognitivo e social infantil.',
                                    situacao: 'Confirmado pelo aluno'
                                }
                            ]
                        });
                    } else {
                        text = JSON.stringify({
                            reply: 'Base integral consolidada e pronta para conferência e geração dos 10 temas.',
                            currentStep: 'I',
                            stepLabel: 'Revisão da base consolidada',
                            pathwayBadge: 'Passo I · Conferência',
                            centralHeadline: 'Base metodológica consolidada — confira os registros e gere os 10 temas.',
                            centralHelper: 'Todos os elementos mínimos estão preenchidos.',
                            verificationIssueType: 'nenhum',
                            uiMode: 'review_table',
                            quickOptions: [],
                            baseConfirmedByStudent: false,
                            records: [
                                { item: 'Contexto acadêmico', textoOriginal: 'Pedagogia', propostaEdithe: 'Pedagogia', confirmadoAluno: 'Pedagogia', situacao: 'Confirmado pelo aluno' },
                                { item: 'Nível e tipo de trabalho', textoOriginal: 'TCC de graduação', propostaEdithe: 'TCC de graduação', confirmadoAluno: 'TCC de graduação', situacao: 'Confirmado pelo aluno' },
                                { item: 'Tema delimitado', textoOriginal: 'jogos educativos na educação infantil', propostaEdithe: 'O papel dos jogos educativos no desenvolvimento e na aprendizagem na educação infantil', confirmadoAluno: 'O papel dos jogos educativos no desenvolvimento e na aprendizagem na educação infantil', situacao: 'Confirmado pelo aluno' },
                                { item: 'Problema de pesquisa', textoOriginal: '', propostaEdithe: 'De que maneira os jogos educativos podem contribuir para o processo de aprendizagem na educação infantil?', confirmadoAluno: 'De que maneira os jogos educativos podem contribuir para o processo de aprendizagem na educação infantil?', situacao: 'Confirmado pelo aluno' },
                                { item: 'Objetivo geral', textoOriginal: '', propostaEdithe: 'Analisar as contribuições dos jogos educativos para a aprendizagem na educação infantil.', confirmadoAluno: 'Analisar as contribuições dos jogos educativos para a aprendizagem na educação infantil.', situacao: 'Confirmado pelo aluno' },
                                { item: 'Objetivos específicos', textoOriginal: '', propostaEdithe: '1. Conceituar os jogos educativos na educação infantil; 2. Classificar os principais tipos de jogos pedagógicos utilizados em sala de aula; 3. Descrever os impactos dos jogos educativos no desenvolvimento cognitivo e social infantil.', confirmadoAluno: '1. Conceituar os jogos educativos na educação infantil; 2. Classificar os principais tipos de jogos pedagógicos utilizados em sala de aula; 3. Descrever os impactos dos jogos educativos no desenvolvimento cognitivo e social infantil.', situacao: 'Confirmado pelo aluno' },
                                { item: 'Condições e restrições', textoOriginal: 'Pesquisa bibliográfica qualitativa sem campo', propostaEdithe: 'Pesquisa bibliográfica qualitativa sem campo', confirmadoAluno: 'Pesquisa bibliográfica qualitativa sem campo', situacao: 'Confirmado pelo aluno' }
                            ],
                            consolidatedBase: {
                                contextoAcademico: 'Pedagogia',
                                nivelETipo: 'TCC de graduação',
                                temaDelimitado: 'O papel dos jogos educativos no desenvolvimento e na aprendizagem na educação infantil',
                                problemaPesquisa: 'De que maneira os jogos educativos podem contribuir para o processo de aprendizagem na educação infantil?',
                                objetivoGeral: 'Analisar as contribuições dos jogos educativos para a aprendizagem na educação infantil.',
                                objetivosEspecificos: [
                                    '1. Conceituar os jogos educativos na educação infantil; 2. Classificar os principais tipos de jogos pedagógicos utilizados em sala de aula; 3. Descrever os impactos dos jogos educativos no desenvolvimento cognitivo e social infantil.'
                                ],
                                condicoesRestricoes: 'Pesquisa bibliográfica qualitativa sem campo',
                                pendenciasVerificacao: ''
                            }
                        });
                    }
                }

                return new Response(JSON.stringify({
                    text,
                    meta: {
                        requestedModel: 'gemini-3-flash-preview',
                        effectiveModel: 'gemini-3-flash-preview',
                        fromServerCache: false,
                        internalAttempts: []
                    }
                }), { status: 200, headers: { 'Content-Type': 'application/json' } });
            }

            throw new Error(`Chamada de rede inesperada durante teste 0-tokens: ${url}`);
        };

        globalThis.fetch = mockFetch as any;
        win.fetch = mockFetch as any;

        const mod = await import(pathToFileURL(bundlePath).href);
        const AppClass = mod.App;
        assert.ok(AppClass, 'App deve ser exportado para boot E2E');
        assert.ok(mod.AuthClient, 'AuthClient deve ser exportado no bundle E2E');
        mod.AuthClient.setSessionInMemory('tok_admin_e2e', E2E_ADMIN_USER);

        const sleep = (ms = 20) => new Promise((r) => setTimeout(r, ms));
        const waitFor = async (predicate: () => boolean, label: string, timeoutMs = 4000) => {
            const started = Date.now();
            while (Date.now() - started < timeoutMs) {
                if (predicate()) return;
                await sleep(15);
            }
            const doc = globalThis.document as Document;
            const pv = (doc.getElementById('document-preview')?.innerHTML || '').replace(/\s+/g, ' ').slice(0, 400);
            const edLen = (doc.getElementById('ed-textarea') as HTMLTextAreaElement | null)?.value?.length || 0;
            const aiMsg = doc.getElementById('ed-ai-feedback')?.innerText || '';
            throw new Error(`Timeout aguardando condição: ${label}\n[ED_LEN]: ${edLen} | [AI_MSG]: ${aiMsg}\n[PREVIEW SNIPPET]: ${pv}`);
        };

        // Boot nativo deve abrir no Painel (dashboard) com apresentação do SILA mesmo autenticado
        const dashView = win.document.getElementById('view-dashboard') as HTMLElement | null;
        assert.ok(dashView && dashView.style.display !== 'none', 'App deve iniciar nativamente no Painel (#view-dashboard)');
        assert.ok((dashView.textContent || '').includes('SILA'), 'Painel deve apresentar o SILA (Sistema Integrado do Letra Alfa)');
        assert.ok(!dashView.querySelector('#btn-open-error-registry'), 'Painel NÃO deve exibir atalhos administrativos do Caderno de Erros');

        const goSummaryBtn = (win.document.getElementById('dash-hub-go-summary')
            || win.document.getElementById('hub-card-summary')
            || win.document.querySelector('.ws-brand')) as HTMLElement | null;
        assert.ok(goSummaryBtn, 'Botão #dash-hub-go-summary deve existir no Hub do Painel');
        goSummaryBtn.click();

        const homeView = win.document.getElementById('view-home') as HTMLElement;
        assert.ok(homeView && homeView.style.display !== 'none', 'view-home deve abrir após clicar em Ir para Criação do Sumário');

        // Passo 0: Identidade -> Preencher Pedagogia e clicar #btn-ideas-deep
        const inpCourse = win.document.getElementById('course-field') as HTMLInputElement;
        assert.ok(inpCourse, 'course-field deve existir');
        inpCourse.value = 'Pedagogia';
        inpCourse.dispatchEvent(new win.Event('input', { bubbles: true }));

        const btnStartEdithe = win.document.getElementById('btn-ideas-deep') as HTMLButtonElement;
        assert.ok(btnStartEdithe, 'btn-ideas-deep deve existir');
        btnStartEdithe.click();

        // Ao clicar #btn-ideas-deep, startEditheJourney() já processa Passo A -> Passo B!
        await waitFor(
            () => (win.document.getElementById('document-preview')?.innerHTML || '').toUpperCase().includes('CARD DA ETAPA · PASSO B')
                && Boolean(win.document.getElementById('eh-central-input')),
            'Card inicial da Edithe no Passo B após clicar Analisar/Sugerir Temas'
        );

        // Passos B -> C -> D via input central
        const sendCentralText = async (txt: string, expectedStepAfter: string) => {
            const inp = win.document.getElementById('eh-central-input') as HTMLInputElement | HTMLTextAreaElement;
            const btn = win.document.getElementById('eh-central-submit') as HTMLButtonElement;
            assert.ok(inp && btn, `Campo e botão de envio da Edithe devem existir antes de ir para ${expectedStepAfter}`);
            inp.value = txt;
            inp.dispatchEvent(new win.Event('input', { bubbles: true }));
            btn.click();
            await waitFor(
                () => (win.document.getElementById('document-preview')?.innerHTML || '').toUpperCase().includes(`CARD DA ETAPA · PASSO ${expectedStepAfter}`),
                `Transição para Passo ${expectedStepAfter}`
            );
        };

        await sendCentralText('Já tenho um tema (TCC de graduação)', 'C');
        await sendCentralText('jogos educativos na educação infantil', 'D');

        // Passos D, E, F, G: Validar presença obrigatória de botões Sim/Não + "Sim, aceitar" (#eh-btn-accept-proposal)
        const acceptProposalStep = async (currentStep: string, expectedNextStep: string) => {
            const html = win.document.getElementById('document-preview')?.innerHTML || '';
            assert.ok(html.includes('Sim, aceito esta proposta'), `Passo ${currentStep} deve exibir botão rápido Sim`);
            assert.ok(html.includes('Não, quero ajustar esta proposta'), `Passo ${currentStep} deve exibir botão rápido Não`);
            const acceptBtn = win.document.getElementById('eh-btn-accept-proposal') as HTMLButtonElement;
            assert.ok(acceptBtn, `Passo ${currentStep} deve exibir #eh-btn-accept-proposal`);
            acceptBtn.click();
            await waitFor(
                () => (win.document.getElementById('document-preview')?.innerHTML || '').toUpperCase().includes(`CARD DA ETAPA · PASSO ${expectedNextStep}`),
                `Aceite do Passo ${currentStep} -> Passo ${expectedNextStep}`
            );
        };

        await acceptProposalStep('D', 'E');
        await acceptProposalStep('E', 'F');
        await acceptProposalStep('F', 'G');
        await acceptProposalStep('G', 'H');

        // Passo H -> I (Revisão da Base)
        await sendCentralText('Pesquisa bibliográfica qualitativa sem campo', 'I');

        // Confirmar base consolidada e gerar 10 temas
        const btnConfirmBase = win.document.getElementById('eh-btn-confirm-base') as HTMLButtonElement;
        assert.ok(btnConfirmBase, 'Botão #eh-btn-confirm-base no Passo I deve existir');
        btnConfirmBase.click();

        await waitFor(
            () => win.document.querySelectorAll('.eh-select-provisional-btn').length >= 10,
            'Renderização das opções de pesquisa (Tema-E + 10 opções)'
        );
        assert.ok(win.document.querySelector('.eh-select-provisional-btn[data-option-id="TEMA-E"]'), 'Tema-E Matriz deve estar disponível no topo');
        assert.ok(win.document.querySelector('.eh-select-provisional-btn[data-option-id="OPT-01"]'), 'OPT-01 deve estar disponível');
        console.log('[PASS] 2/7: Fase 1 completa na UI real (Passos A->I, Sim/Não nos cards D/E/F/G, normalização de objetivos e geração do Tema-E + 10 opções com escore RAG).');

        // Seleciona provisoriamente OPT-01 -> testa reescolha única (1x) -> re-seleciona OPT-01 -> aceite definitivo
        (win.document.querySelector('.eh-select-provisional-btn[data-option-id="OPT-01"]') as HTMLButtonElement).click();
        await waitFor(() => Boolean(win.document.getElementById('eh-definitive-review-box')), 'Quadro único de revisão integral');

        const btnRechoice = win.document.getElementById('eh-back-to-chat-from-10') as HTMLButtonElement;
        assert.ok(btnRechoice && !btnRechoice.disabled, 'Reescolha 1x deve estar disponível antes do aceite definitivo');
        btnRechoice.click();
        await waitFor(() => (win.document.getElementById('document-preview')?.innerHTML || '').includes('Reescolha'), 'Retorno à Edithe por reescolha');

        // Volta a gerar as 10 opções após reescolha
        const btnRegen10 = (win.document.getElementById('eh-btn-gen10-central')
            || win.document.getElementById('eh-btn-confirm-base')
            || win.document.getElementById('eh-act-gen10')) as HTMLButtonElement;
        assert.ok(btnRegen10, 'Botão para regerar 10 opções após reescolha deve existir');
        btnRegen10.click();
        await waitFor(() => win.document.querySelectorAll('.eh-select-provisional-btn').length >= 10, 'Opções após reescolha');

        (win.document.querySelector('.eh-select-provisional-btn[data-option-id="OPT-01"]') as HTMLButtonElement).click();
        await waitFor(() => Boolean(win.document.getElementById('eh-definitive-read-checkbox')), 'Checkbox de aceite definitivo');

        const chkDef = win.document.getElementById('eh-definitive-read-checkbox') as HTMLInputElement;
        chkDef.checked = true;
        chkDef.dispatchEvent(new win.Event('change', { bubbles: true }));

        const btnDef = win.document.getElementById('eh-btn-definitive-confirm') as HTMLButtonElement;
        assert.ok(!btnDef.disabled, 'Botão de aceite definitivo deve habilitar após marcar declaração');
        btnDef.click();

        const themeField = win.document.getElementById('theme-field') as HTMLInputElement;
        await waitFor(() => Boolean(themeField && themeField.value.trim().length > 10), 'Preenchimento do Tema-E no Módulo 2');
        console.log('[PASS] 3/7: Escolha provisória, reescolha única (1x), bloqueio e aceite definitivo entregando Matriz 1:1 ao Módulo 2 validados.');

        // Módulo 2: Ajustar volume para 39 páginas e Processar Estrutura
        const slider = win.document.getElementById('page-slider') as HTMLInputElement;
        slider.value = '39';
        slider.dispatchEvent(new win.Event('input', { bubbles: true }));

        const btnMain = win.document.getElementById('btn-gen-sumario') as HTMLButtonElement;
        assert.ok(!btnMain.disabled, 'Botão Processar Estrutura (#btn-gen-sumario) deve estar ativo após aceite definitivo');
        btnMain.click();

        await waitFor(() => {
            const raw = win.localStorage.getItem('genesis_master_final_v11');
            if (!raw) return false;
            const parsed = JSON.parse(raw);
            return Boolean(parsed.sumarioReady && parsed.sumario && parsed.editorContent?.['__tsac_allocation_json__']);
        }, 'Conclusão do processamento de estrutura, TSAC e FiscalAgent');

        const savedAfterM2 = JSON.parse(win.localStorage.getItem('genesis_master_final_v11') || '{}');
        assert.equal(savedAfterM2.pages, 39);
        assert.equal(savedAfterM2.auditResult?.status, 'DEFERIDO');
        assert.ok(String(savedAfterM2.editorContent?.['Referências'] || '').includes('KISHIMOTO'), 'Referências NBR 6023 devem ser salvas na Fase 2');
        console.log('[PASS] 4/7: Módulo 2 (39 páginas MPL, Sumário com 3 capítulos de desenvolvimento, Fiscal DEFERIDO, TSAC e Referências) validado.');

        // Simula F5 (reload completo em novo DOM com o mesmo localStorage)
        const preservedStorage = new Map<string, string>();
        for (let i = 0; i < win.localStorage.length; i++) {
            const k = win.localStorage.key(i)!;
            preservedStorage.set(k, win.localStorage.getItem(k)!);
        }
        dom.window.close();

        const dom2 = new JSDOM(htmlRaw, { url: 'http://127.0.0.1:3000/' });
        const win2 = dom2.window as any;
        win2.scrollTo = () => {};
        win2.HTMLElement.prototype.scrollIntoView = () => {};
        win2.requestAnimationFrame = (cb: any) => setTimeout(() => cb(Date.now()), 0);
        win2.cancelAnimationFrame = (id: any) => clearTimeout(id);
        win2.print = () => {};
        preservedStorage.forEach((v, k) => win2.localStorage.setItem(k, v));

        Object.assign(globalThis, {
            window: win2,
            document: win2.document,
            localStorage: win2.localStorage,
            HTMLElement: win2.HTMLElement,
            HTMLInputElement: win2.HTMLInputElement,
            HTMLTextAreaElement: win2.HTMLTextAreaElement,
            HTMLSelectElement: win2.HTMLSelectElement,
            HTMLButtonElement: win2.HTMLButtonElement,
            Event: win2.Event,
            KeyboardEvent: win2.KeyboardEvent,
            MouseEvent: win2.MouseEvent,
            fetch: mockFetch,
            confirm: () => true
        });
        win2.fetch = mockFetch as any;

        const restoredApp = new AppClass();
        assert.ok(restoredApp, 'App restaurado após F5 deve inicializar sem erros');
        const dashView2 = win2.document.getElementById('view-dashboard') as HTMLElement | null;
        assert.ok(dashView2 && dashView2.style.display !== 'none', 'App restaurado após F5 também deve abrir nativamente no Painel');

        // Testar organização das Configurações (abas horizontais + menus laterais) antes de retomar o editor
        const btnNavSettings2 = win2.document.getElementById('btn-nav-settings') as HTMLButtonElement | null;
        assert.ok(btnNavSettings2, 'Botão #btn-nav-settings deve existir');
        btnNavSettings2.click();
        const viewSettings2 = win2.document.getElementById('view-settings') as HTMLElement | null;
        assert.ok(viewSettings2 && viewSettings2.style.display !== 'none', '#view-settings deve abrir ao clicar em Configurações');
        assert.ok(viewSettings2.querySelectorAll('.adm-top-tab').length >= 4, 'Configurações deve conter abas horizontais de categoria');
        assert.ok(viewSettings2.querySelectorAll('.adm-side-item').length >= 3, 'Configurações deve conter menus laterais na categoria ativa');
        assert.ok(viewSettings2.querySelector('#btn-open-error-registry'), 'Configurações deve conter #btn-open-error-registry para abrir /erros');
        assert.ok(viewSettings2.querySelector('#adm-pre-cadastro-root, #adm-subscribers-root'), 'Configurações deve abrir por padrão em Comercial & Assinantes');
        (viewSettings2.querySelector('.adm-top-tab[data-cat="qualidade"]') as HTMLElement | null)?.click();
        assert.ok(viewSettings2.querySelector('#cfg-checklist-root'), 'Qualidade & Erros deve exibir Checklist de Lançamento acessível');
        (viewSettings2.querySelector('.adm-side-item[data-tab="caderno"]') as HTMLElement | null)?.click();
        assert.ok(viewSettings2.querySelector('#cfg-erros-iframe'), 'Configurações deve embutir o Caderno de Erros via iframe /erros na aba Caderno');

        // Retornar ao Painel e entrar na Criação do Sumário
        (win2.document.getElementById('btn-nav-dashboard') as HTMLElement | null)?.click();
        (win2.document.getElementById('dash-hub-go-summary') as HTMLElement | null)?.click();

        // Validar estrutura nativa obrigatória ABNT NBR 14724 (sem Autores ou opcionais por padrão)
        const {
            ABNT_MANDATORY_PRE_TEXTUAL,
            extractTextFromUploadedTemplateFile,
            analyzeInstitutionTemplate,
        } = await import('./src/logic/AbntStructureCatalog.js');
        assert.deepEqual(
            restoredApp.state.activeStructure,
            [...ABNT_MANDATORY_PRE_TEXTUAL],
            'Estrutura nativa deve conter exclusivamente os elementos pré-textuais obrigatórios da ABNT NBR 14724'
        );
        assert.ok(!restoredApp.state.activeStructure.includes('Autores'), 'Autores não deve vir na estrutura obrigatória nativa');
        assert.ok(!restoredApp.state.activeStructure.includes('Dedicatória'), 'Dedicatória não deve vir na estrutura obrigatória nativa');

        // Retomar rascunho salvo na tela de Boas-Vindas pós-F5
        const btnRestoreDraft = win2.document.getElementById('btn-welcome-restore') as HTMLButtonElement | null;
        assert.ok(btnRestoreDraft, 'Botão #btn-welcome-restore deve estar disponível após F5 ao entrar no Sumário');
        btnRestoreDraft.click();

        // Ir para o Editor (Fase 3)
        const btnNavEditor = win2.document.getElementById('btn-nav-editor') as HTMLButtonElement;
        assert.ok(btnNavEditor && !btnNavEditor.disabled, 'Botão Editor deve existir e estar habilitado após retomar rascunho');
        btnNavEditor.click();

        await waitFor(() => win2.document.body.classList.contains('is-editor-view'), 'Entrada na tela do Editor (step2)');

        // Selecionar 1 INTRODUÇÃO no menu lateral do Editor
        const navItems = Array.from(win2.document.querySelectorAll('#ed-nav-list .nav-item, .ed-sidebar .nav-item')) as HTMLElement[];
        const introNav = navItems.find((el) => (el.getAttribute('data-section') || '').toUpperCase().includes('INTRODUÇÃO'));
        assert.ok(introNav, 'Item 1 INTRODUÇÃO deve estar no menu do Editor');
        introNav.click();

        await waitFor(() => Boolean(win2.document.getElementById('btn-ai-generate-all')), 'Botão Gerar Todo o Texto (1 Ordem) em 1 INTRODUÇÃO');
        const subMeta = win2.document.querySelector('.ed-paper-head-sub')?.textContent || '';
        assert.ok(subMeta.includes('Meta MPL: 4 pág(s)'), `Cabeçalho da introdução deve exibir meta MPL de 4 págs para 39 págs (obtido: ${subMeta})`);

        // Trava da Fase 3: antes da geração integral autônoma, botões individuais e edição manual ficam bloqueados
        const btnAiWriteBefore = win2.document.getElementById('btn-ai-write') as HTMLButtonElement | null;
        assert.ok(btnAiWriteBefore && btnAiWriteBefore.disabled, 'Fase 3 deve bloquear #btn-ai-write antes da conclusão integral pela IA');
        const btnAllInitial = win2.document.getElementById('btn-ai-generate-all') as HTMLButtonElement | null;
        assert.ok(btnAllInitial && !btnAllInitial.disabled, 'Botão #btn-ai-generate-all deve estar habilitado na Fase 3');

        // Executar geração autônoma completa na Fase 3 -> desbloqueia Fase 4
        btnAllInitial.click();
        await waitFor(() => !restoredApp.fullGenerationBusy && ((win2.document.getElementById('ed-ai-feedback')?.innerText || '').includes('concluído pela IA') || (win2.document.getElementById('ed-ai-feedback')?.innerText || '').includes('Parte textual concluída')), 'Conclusão da geração integral autônoma na Fase 3', 15000);
        assert.ok(restoredApp.isPaidAutonomousWorkCompleted(), 'Trabalho completo deve marcar Fase 3 concluída e liberar Fase 4');

        // Selecionar 1 INTRODUÇÃO já redigida e conferir paginação A4 real + Zoom
        const introNavAfter = Array.from(win2.document.querySelectorAll('#ed-nav-list .nav-item, .ed-sidebar .nav-item'))
            .find((el: any) => (el.getAttribute('data-section') || '').toUpperCase().includes('INTRODUÇÃO')) as HTMLElement | undefined;
        introNavAfter?.click();
        await waitFor(() => ((win2.document.getElementById('ed-textarea') as HTMLTextAreaElement)?.value.length || 0) > 6500, 'Preenchimento da Introdução ~7.200 chars');

        // Conferir paginação A4 real no #ed-preview-a4 (FIM DO BLOCO ÚNICO!)
        const introSheets = win2.document.querySelectorAll('#ed-preview-a4 .ed-a4-sheet-wrap');
        assert.ok(introSheets.length >= 3 && introSheets.length <= 5, `Preview A4 da Introdução ~7.2k chars deve exibir 3 a 5 folhas separadas (exibiu ${introSheets.length})`);
        const { AcademicEngine: EngineForIntro } = await import('./src/logic/AcademicEngine.js');
        const introStartPage = EngineForIntro.getSectionStartPage(
            restoredApp.state.currentSection,
            restoredApp.state.sumario,
            restoredApp.state.pages || 39,
            restoredApp.state
        ).pageNumber;
        introSheets.forEach((wrap: any, idx: number) => {
            const cap = wrap.querySelector('.ed-a4-sheet-caption')?.textContent || '';
            const num = wrap.querySelector('.ed-a4-page-num')?.textContent || '';
            assert.ok(cap.includes(`Folha ${idx + 1} de ${introSheets.length}`), `Legenda da folha ${idx + 1} deve indicar total de folhas`);
            assert.equal(num.trim(), String(introStartPage + idx), `Número ABNT da folha ${idx + 1} deve ser ${introStartPage + idx}`);
        });

        // Conferir Zoom - e + no Editor
        const pvZoomOut = win2.document.getElementById('pv-zoom-out') as HTMLButtonElement;
        const pvZoomIn = win2.document.getElementById('pv-zoom-in') as HTMLButtonElement;
        const pvZoomLevel = win2.document.getElementById('pv-zoom-level') as HTMLElement;
        pvZoomOut.click();
        assert.equal(pvZoomLevel.innerText.trim(), '70%');
        assert.equal((win2.document.getElementById('ed-preview-a4') as HTMLElement).style.transform, 'scale(0.7)');
        pvZoomIn.click();
        assert.equal(pvZoomLevel.innerText.trim(), '80%');
        console.log(`[PASS] 5/7: Pós-reload na Fase 3 (com trava verificada e desbloqueio na Fase 4), 1 INTRODUÇÃO gerou ${introSheets.length} folhas A4 numeradas e Zoom funcionou.`);

        // Selecionar Capítulo 2 (Desenvolvimento) clicando no item da barra lateral -> na Fase 4 #btn-ai-write já está liberado; validar TSAC + Matriz + slot pós-reload!
        const devNav = win2.document.querySelector('#ed-nav-chapters .nav-item[data-section^="2 "]') as HTMLElement | null;
        assert.ok(devNav, 'Item do Capítulo 2 deve estar presente no menu lateral #ed-nav-chapters');
        devNav.click();
        await waitFor(() => {
            const topicEl = win2.document.getElementById('ed-current-topic') as HTMLElement | null;
            return String(topicEl?.innerText || topicEl?.textContent || '').startsWith('2 ');
        }, 'Troca para Capítulo 2');

        const promptCountBeforeDev = capturedWritingPrompts.length;
        const btnDevWrite = win2.document.getElementById('btn-ai-write') as HTMLButtonElement;
        assert.ok(btnDevWrite && !btnDevWrite.disabled, 'Fase 4 deve desbloquear #btn-ai-write após conclusão integral');
        btnDevWrite.click();
        await waitFor(() => capturedWritingPrompts.length > promptCountBeforeDev, 'Envio do prompt de redação do Capítulo 2');
        await waitFor(() => ((win2.document.getElementById('ed-textarea') as HTMLTextAreaElement)?.value.length || 0) > 4000, 'Conteúdo gerado no Capítulo 2');

        const devPrompt = capturedWritingPrompts[capturedWritingPrompts.length - 1];
        const devConfig = capturedWritingConfigs[capturedWritingConfigs.length - 1];
        assert.ok(devPrompt.includes('T (15%)') && devPrompt.includes('S (37%)'), 'Prompt do Capítulo 2 deve aplicar fórmula TSAC');
        assert.ok(devPrompt.includes('Sistematizar os fundamentos teóricos'), 'Prompt do Capítulo 2 deve conter Objetivo Específico #1 da opção OPT-01 confirmada na Matriz');
        assert.ok(devPrompt.includes('Kishimoto (2017)') || devPrompt.includes('KISHIMOTO'), 'Prompt do Capítulo 2 pós-reload deve recuperar ficha TSAC de __tsac_allocation_json__');
        assert.ok(Number(devConfig?.maxOutputTokens) >= 8192, `WritingAgent deve garantir maxOutputTokens >= 8192 para Gemini 3 (enviado: ${devConfig?.maxOutputTokens})`);

        // Validar matemática MPL exata: soma das seções do Desenvolvimento = 32.0 págs para P=39
        const { AcademicEngine } = await import('./src/logic/AcademicEngine.js');
        const devBudgets = AcademicEngine.calculateDevelopmentBudgets(restoredApp.state.sumario, 39, 'Arial');
        const sumDevPages = Object.values(devBudgets).reduce((acc, b) => acc + b.targetPages, 0);
        assert.equal(Math.round(sumDevPages * 10) / 10, 32, `Soma exata do Desenvolvimento deve ser 32.0 páginas (obtido ${sumDevPages})`);

        const devSheets = win2.document.querySelectorAll('#ed-preview-a4 .ed-a4-sheet-wrap');
        assert.ok(devSheets.length >= 2, `Capítulo 2 (~4.8k chars) deve paginar em >= 2 folhas A4 (gerou ${devSheets.length})`);
        console.log('[PASS] 6/7: Capítulo 2 pós-reload recebeu Matriz + Objetivo Específico + TSAC + orçamento exato (32 págs) + maxOutputTokens >= 8192 e paginou em múltiplas folhas A4.');

        // Validar "Gerar Todo o Texto (1 Ordem)" pulando seções completas (1 INTRODUÇÃO e Cap. 2) e corrigindo subseção cortada ("...não é")
        const truncatedSubKey = Object.keys(devBudgets).find((k) => k.startsWith('2.1 '));
        assert.ok(truncatedSubKey, 'Deve existir subcapítulo 2.1 no Sumário');
        restoredApp.state.editorContent[truncatedSubKey!] = 'A ludicidade, compreendida como dimensão intrínseca ao desenvolvimento humano, integração do brincar ao aprender não é';
        const promptsBeforeAll = capturedWritingPrompts.length;
        const btnAll = win2.document.getElementById('btn-ai-generate-all') as HTMLButtonElement | null;
        assert.ok(btnAll, 'Botão #btn-ai-generate-all ("Gerar Todo o Texto (1 Ordem)") deve existir no Editor');
        btnAll.click();
        await waitFor(() => !restoredApp.fullGenerationBusy && ((win2.document.getElementById('ed-ai-feedback')?.innerText || '').includes('concluído pela IA') || (win2.document.getElementById('ed-ai-feedback')?.innerText || '').includes('Parte textual concluída')), 'Conclusão da geração integral em 1 Ordem', 15000);

        const promptsInBatch = capturedWritingPrompts.slice(promptsBeforeAll);
        assert.ok(!promptsInBatch.some((p) => p.includes('da seção: "1 INTRODUÇÃO')), 'Geração integral deve pular 1 INTRODUÇÃO já completa sem gastar tokens');
        assert.ok(!promptsInBatch.some((p) => p.includes('da seção: "2 FUNDAMENTOS')), 'Geração integral deve pular Capítulo 2 já completo sem gastar tokens');
        const sub21Prompt = promptsInBatch.find((p) => p.includes(`da seção: "${truncatedSubKey}"`));
        assert.ok(sub21Prompt, 'Geração integral deve reescrever subseção 2.1 que estava cortada');
        assert.ok(sub21Prompt.includes('CONTINUIDADE CONTEXTUAL COM AS SEÇÕES ADJACENTES'), 'Subseção 2.1 deve receber contexto contínuo da seção anterior');
        assert.ok(!String(restoredApp.state.editorContent[truncatedSubKey!] || '').includes('não é\n\n'), 'Subseção cortada deve ser substituída limpa (sem concatenar lixo)');
        assert.ok(
            AcademicEngine.isSectionTextSubstantial(
                String(restoredApp.state.editorContent[truncatedSubKey!] || ''),
                devBudgets[truncatedSubKey!]?.targetChars || 2300
            ) && String(restoredApp.state.editorContent[truncatedSubKey!] || '').length >= 1500,
            'Subseção 2.1 deve ficar completa dentro do orçamento MPL após geração integral'
        );
        const concKey = AcademicEngine.getOrderedTextualSections(restoredApp.state.sumario).conclusion;
        assert.ok(String(restoredApp.state.editorContent[concKey] || '').length > 4000, 'Conclusão também deve ser preenchida pela 1 Ordem');
        assert.ok(
            String(restoredApp.state.editorContent['Resumo (Vernáculo)'] || '').length >= 450,
            'Geração integral (1 Ordem) deve gerar automaticamente o Resumo (Vernáculo)'
        );
        assert.ok(
            String(restoredApp.state.editorContent['Resumo (Vernáculo)_keywords'] || '').includes('Educação infantil'),
            'Geração integral (1 Ordem) deve salvar Palavras-chave do Resumo'
        );
        assert.ok(
            String(restoredApp.state.editorContent['Abstract (Inglês)'] || '').length >= 450,
            'Geração integral (1 Ordem) deve gerar automaticamente o Abstract (Inglês)'
        );
        assert.ok(
            String(restoredApp.state.editorContent['Abstract (Inglês)_keywords'] || '').includes('Early childhood'),
            'Geração integral (1 Ordem) deve salvar Keywords do Abstract'
        );
        console.log(`[PASS] 6B/7: Botão "Gerar Todo o Texto (1 Ordem)" validado (${promptsInBatch.length} seções pendentes + Resumo/Abstract com palavras-chave, 2 já completas puladas sem custo extra).`);

        // Validar botão individual de IA dentro de Resumo (Vernáculo)
        const resumoNav = win2.document.querySelector('.nav-item[data-section="Resumo (Vernáculo)"]') as HTMLElement | null;
        assert.ok(resumoNav, 'Aba Resumo (Vernáculo) deve existir na estrutura obrigatória');
        resumoNav.click();
        await waitFor(() => Boolean(win2.document.getElementById('btn-resumo-ai-generate')), 'Botão de geração IA na aba Resumo (Vernáculo)');
        restoredApp.state.editorContent['Resumo (Vernáculo)'] = '';
        (win2.document.getElementById('inp-resumo-text') as HTMLTextAreaElement).value = '';
        const btnResumoOne = win2.document.getElementById('btn-resumo-ai-generate') as HTMLButtonElement;
        btnResumoOne.click();
        await waitFor(
            () => !btnResumoOne.disabled && ((win2.document.getElementById('inp-resumo-text') as HTMLTextAreaElement)?.value || '').length >= 450,
            'Conclusão da geração individual de Resumo via NBR 6028'
        );

        // Referências e Pré-textuais via clique real na sidebar
        const refNav = win2.document.querySelector('.nav-item[data-section="Referências"]') as HTMLElement | null;
        assert.ok(refNav, 'Aba Referências deve existir no menu lateral');
        refNav.click();
        await waitFor(() => ((win2.document.getElementById('inp-simple-text') as HTMLTextAreaElement)?.value || '').includes('KISHIMOTO'), 'Referências NBR 6023 visíveis na aba Referências');
        const refPageNum = win2.document.querySelector('#ed-preview-a4 .ed-a4-page-num')?.textContent?.trim();
        const expectedRefStart = AcademicEngine.getSectionStartPage(
            'Referências',
            restoredApp.state.sumario,
            restoredApp.state.pages || 39,
            restoredApp.state
        ).pageNumber;
        assert.equal(refPageNum, String(expectedRefStart), `Referências devem iniciar na página ABNT integral calculada (${expectedRefStart})`);

        const capaNav = win2.document.querySelector('#ed-nav-static-top .nav-item[data-section="Capa"]') as HTMLElement | null;
        assert.ok(capaNav, 'Aba Capa deve existir no menu lateral');
        capaNav.click();
        await waitFor(() => {
            const catEl = win2.document.getElementById('ed-section-category') as HTMLElement | null;
            const topicEl = win2.document.getElementById('ed-current-topic') as HTMLElement | null;
            const cat = String(catEl?.innerText || catEl?.textContent || '').trim();
            const topic = String(topicEl?.innerText || topicEl?.textContent || '').trim();
            return cat.startsWith('Pré-textual') && topic === 'Capa' && win2.document.querySelectorAll('#ed-preview-a4 .ed-a4-sheet-wrap').length === 1;
        }, 'Preview da Capa em folha pré-textual');
        assert.equal(win2.document.querySelectorAll('#ed-preview-a4 .ed-a4-page-num').length, 0, 'Capa não deve imprimir número de página ABNT');

        // Testar Logo da Instituição + Cabeçalho Institucional + Metadados na Capa
        restoredApp.state.editorContent['meta_institution'] = 'Universidade Federal de Referência';
        restoredApp.state.editorContent['meta_student'] = 'Pesquisador Teste Integral';
        restoredApp.state.editorContent['meta_city'] = 'Rio de Janeiro';
        restoredApp.state.editorContent['meta_year'] = '2026';
        restoredApp.state.editorContent['meta_logo_dataurl'] = SAMPLE_PNG_1X1_DATAURL;
        const inpHeaderText = win2.document.getElementById('inp-header-text') as HTMLInputElement;
        const chkHeaderRepeat = win2.document.getElementById('chk-header-repeat') as HTMLInputElement;
        assert.ok(inpHeaderText && chkHeaderRepeat, 'Campos de cabeçalho institucional devem existir na Capa');
        inpHeaderText.value = 'INSTITUTO DE EDUCAÇÃO SUPERIOR · PEDAGOGIA';
        inpHeaderText.dispatchEvent(new win2.Event('input', { bubbles: true }));
        chkHeaderRepeat.checked = true;
        chkHeaderRepeat.dispatchEvent(new win2.Event('change', { bubbles: true }));
        assert.ok((win2.document.getElementById('ed-preview-a4')?.innerHTML || '').includes('INSTITUTO DE EDUCAÇÃO SUPERIOR'), 'Cabeçalho institucional deve aparecer no preview da Capa');

        // Testar Ficha Catalográfica + botão Edithe (0-tokens)
        const fichaNav = win2.document.querySelector('#ed-nav-static-top .nav-item[data-section="Ficha Catalográfica"]') as HTMLElement | null;
        assert.ok(fichaNav, 'Ficha Catalográfica obrigatória deve estar no menu lateral');
        fichaNav.click();
        await waitFor(() => Boolean(win2.document.getElementById('btn-ficha-edithe')), 'Formulário da Ficha Catalográfica');
        (win2.document.getElementById('btn-ficha-edithe') as HTMLButtonElement).click();
        assert.ok(
            ((win2.document.getElementById('inp-ficha-text') as HTMLTextAreaElement)?.value || '').includes('Universidade Federal de Referência'),
            'Gerador da Ficha Catalográfica deve preencher ficha automática'
        );

        // Fase 4: Gerenciador de Estrutura (Modelos Institucionais, Reconhecimento de .docx anexado, Páginas Opcionais/Pós-textuais e Edithe)
        const fakeDocxZip = new JSZip();
        fakeDocxZip.file(
            'word/document.xml',
            '<w:document><w:body><w:p><w:r><w:t>UNIVERSIDADE ESTADUAL MODELO</w:t></w:r></w:p><w:p><w:r><w:t>Capa Folha de Rosto Ficha Catalográfica Folha de Aprovação Agradecimentos Resumo Abstract Lista de Abreviaturas e Siglas Termo de Autorização Sumário Referências Apêndice</w:t></w:r></w:p></w:body></w:document>'
        );
        const fakeDocxBuf = await fakeDocxZip.generateAsync({ type: 'arraybuffer' });
        const extractedDocx = await extractTextFromUploadedTemplateFile({
            name: 'modelo_universidade.docx',
            arrayBuffer: async () => fakeDocxBuf,
            text: async () => '',
        } as unknown as File);
        assert.ok(extractedDocx.rawText.includes('Termo de Autorização'), 'Leitor .docx deve extrair texto do modelo institucional');
        const recognizedDocx = await analyzeInstitutionTemplate({
            fileName: 'modelo_universidade.docx',
            rawText: extractedDocx.rawText,
            allowAiFallback: false,
        });
        assert.ok(recognizedDocx.recognizedSections.includes('Agradecimentos'), 'Reconhecedor deve detectar Agradecimentos no .docx');
        assert.ok(recognizedDocx.recognizedSections.includes('Lista de Abreviaturas e Siglas'), 'Reconhecedor deve detectar Lista de Abreviaturas e Siglas no .docx');
        assert.ok(recognizedDocx.recognizedSections.includes('Termo de Autorização'), 'Reconhecedor deve detectar Termo de Autorização no .docx');
        assert.ok(recognizedDocx.recognizedSections.includes('Apêndice'), 'Reconhecedor deve detectar Apêndice pós-textual no .docx');

        const btnManageStr = win2.document.getElementById('btn-manage-structure') as HTMLButtonElement;
        assert.ok(btnManageStr, 'Botão #btn-manage-structure deve existir no Editor');
        btnManageStr.click();
        await waitFor(() => win2.document.getElementById('modal-structure')?.style.display === 'flex', 'Abertura do Gerenciador de Estrutura (Fase 4)');

        // Reconhecimento via modal + Inclusão de página opcional pós-textual (Glossário) e personalizada
        const txtTpl = win2.document.getElementById('inp-inst-template-text') as HTMLTextAreaElement;
        txtTpl.value = extractedDocx.rawText;
        const btnAnalyzeTpl = win2.document.getElementById('btn-analyze-inst-template') as HTMLButtonElement;
        btnAnalyzeTpl.click();
        await waitFor(
            () => (win2.document.getElementById('inst-recognition-result')?.textContent || '').includes('Termo de Autorização'),
            'Aplicação do modelo institucional reconhecido'
        );

        const customNameInp = win2.document.getElementById('custom-page-name') as HTMLInputElement;
        customNameInp.value = 'Glossário';
        (win2.document.getElementById('btn-add-custom') as HTMLButtonElement).click();
        (win2.document.getElementById('close-structure') as HTMLButtonElement).click();

        assert.ok(
            (win2.document.getElementById('ed-nav-post-optional')?.textContent || '').includes('Glossário'),
            'Elementos pós-textuais opcionais (Glossário/Apêndice) devem aparecer na área #ed-nav-post-optional após Referências'
        );

        // Editar página institucional "Termo de Autorização" com auxílio da Edithe na Fase 4
        const termoNav = win2.document.querySelector('.nav-item[data-section="Termo de Autorização"]') as HTMLElement | null;
        assert.ok(termoNav, 'Página reconhecida Termo de Autorização deve estar clicável na sidebar');
        termoNav.click();
        await waitFor(() => Boolean(win2.document.getElementById('btn-optional-edithe-help')), 'Botão Edithe em página institucional/opcional');
        (win2.document.getElementById('inp-optional-edithe-note') as HTMLInputElement).value = 'Gerar termo completo para depósito digital';
        (win2.document.getElementById('btn-optional-edithe-help') as HTMLButtonElement).click();
        await waitFor(
            () => String(restoredApp.state.editorContent['Termo de Autorização'] || '').includes('repositório institucional'),
            'Edithe redigiu página institucional na Fase 4'
        );

        // Validar exportação real completa em PDF e DOCX
        if (!win2.URL.createObjectURL) win2.URL.createObjectURL = () => 'blob:mock-url';
        if (!win2.URL.revokeObjectURL) win2.URL.revokeObjectURL = () => {};
        if (!globalThis.URL.createObjectURL) (globalThis.URL as any).createObjectURL = () => 'blob:mock-url';
        if (!globalThis.URL.revokeObjectURL) (globalThis.URL as any).revokeObjectURL = () => {};

        const { exportProjectToPdf, exportProjectToDocx } = await import('./src/services/DocumentExporter.js');
        const pdfRes = await exportProjectToPdf(restoredApp.state, { download: false });
        const pdfBytes = new Uint8Array(await pdfRes.blob.arrayBuffer());
        const pdfSig = String.fromCharCode(...pdfBytes.slice(0, 5));
        assert.equal(pdfSig, '%PDF-', 'Exportação PDF deve gerar arquivo binário %PDF- válido');
        assert.ok(pdfRes.byteLength > 5000, `PDF completo deve ter tamanho substancial (obtido ${pdfRes.byteLength} bytes)`);
        assert.ok((pdfRes.pageCount || 0) >= 12, `PDF completo ABNT deve conter >= 12 páginas (gerou ${pdfRes.pageCount})`);

        const docxRes = await exportProjectToDocx(restoredApp.state, { download: false });
        assert.ok(docxRes.byteLength > 5000, `DOCX completo deve ter tamanho substancial (obtido ${docxRes.byteLength} bytes)`);
        const docxZip = await JSZip.loadAsync(await docxRes.blob.arrayBuffer());
        const docxXml = await docxZip.file('word/document.xml')?.async('string');
        const docxHeaderXml = await docxZip.file('word/header1.xml')?.async('string');
        assert.ok(docxXml && docxXml.includes('FICHA CATALOGRÁFICA'), 'DOCX exportado deve conter Ficha Catalográfica');
        assert.ok(docxXml && docxXml.includes('RESUMO') && docxXml.includes('ABSTRACT'), 'DOCX exportado deve conter Resumo e Abstract');
        assert.ok(docxXml && docxXml.includes('SUMÁRIO') && docxXml.includes('REFERÊNCIAS'), 'DOCX exportado deve conter Sumário e Referências');
        assert.ok(docxXml && docxXml.includes('TERMO DE AUTORIZAÇÃO'), 'DOCX exportado deve incluir página institucional da Fase 4');
        assert.ok(docxHeaderXml && docxHeaderXml.includes('INSTITUTO DE EDUCAÇÃO SUPERIOR'), 'DOCX exportado deve repetir cabeçalho institucional configurado');

        // Salvar trabalho completo na Fase 4 para liberar impressão PDF e DOCX
        const btnFinalizeSave = win2.document.getElementById('btn-finalize-paid-work') as HTMLButtonElement | null;
        assert.ok(btnFinalizeSave, 'Botão #btn-finalize-paid-work deve estar presente antes de exportar trabalho pago');
        btnFinalizeSave.click();
        assert.ok(restoredApp.state.paidWorkFinalizedSaved, 'Salvar trabalho completo deve liberar exportação final');

        // Testar botões reais #btn-print e #btn-export-docx sem travamento de loading
        const btnPdfUi = win2.document.getElementById('btn-print') as HTMLButtonElement;
        const btnDocxUi = win2.document.getElementById('btn-export-docx') as HTMLButtonElement;
        assert.ok(btnPdfUi && btnDocxUi, 'Botões Salvar PDF e Exportar DOCX devem existir no cabeçalho');
        btnPdfUi.click();
        btnDocxUi.click();
        await waitFor(() => !btnPdfUi.disabled && !btnDocxUi.disabled, 'Botões de exportação PDF e DOCX devem destravar após download');

        console.log(`[PASS] 7/7: Resumo/Abstract, Logo/Cabeçalho, Ficha, Fase 4 (modelos + reconhecimento .docx + Edithe) e exportação integral PDF (${pdfRes.pageCount} págs) + DOCX (${docxRes.byteLength} bytes) validados com 0 tokens reais (chamadas simuladas: ${geminiCalls}).`);

        // Bônus 8/8: Modo Demonstração + Lote Preservado DIV-002 (0 chamadas à IA)
        const callsBeforeZeroTokenModes = geminiCalls;
        restoredApp.loadPreservedDiv002V6Batch();
        assert.equal(geminiCalls, callsBeforeZeroTokenModes, 'Carregar lote preservado DIV-002 v6 não pode chamar IA');
        assert.ok(win2.document.querySelectorAll('.eh-select-provisional-btn').length >= 10, 'Lote preservado DIV-002 deve exibir >= 10 opções prontas');

        restoredApp.enterDemoExampleMode();
        assert.equal(geminiCalls, callsBeforeZeroTokenModes, 'Entrar no Modo Demonstração não pode chamar IA');
        (win2.document.getElementById('btn-nav-editor') as HTMLButtonElement).click();
        await waitFor(() => win2.document.body.classList.contains('is-editor-view'), 'Editor no Modo Demonstração');
        const demoSheets = win2.document.querySelectorAll('#ed-preview-a4 .ed-a4-sheet-wrap');
        assert.ok(demoSheets.length >= 1, `Modo Demonstração deve renderizar folha(s) A4 paginada(s) no Editor (exibiu ${demoSheets.length})`);
        assert.ok((win2.document.getElementById('ed-textarea') as HTMLTextAreaElement)?.value.includes('inteligência artificial'), 'Modo Demonstração deve exibir conteúdo pronto da Introdução');
        console.log(`[PASS] 8/8: Lote preservado DIV-002 e Modo Demonstração no Editor (${demoSheets.length} folha A4 paginada) validados com 0 chamadas adicionais à IA.`);

        dom2.window.close();
        console.log('INTEGRAL_E2E_ZERO_TOKENS_OK');
    } finally {
        rmSync(tempDir, { recursive: true, force: true });
    }
}

runIntegralZeroTokenTest().catch((err) => {
    console.error('[FAIL] Teste Integral E2E:', err);
    process.exit(1);
});
