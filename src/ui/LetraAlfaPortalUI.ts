import { AuthClient, type PortalAuthSummary } from "../services/AuthClient.js";
import { CloudProjectsClient, type CloudProjectSummary } from "../services/CloudProjectsClient.js";
import { CommercialClient } from "../services/CommercialClient.js";
import {
    COMMERCIAL_CONFIG,
    SOCIAL_MISSIONS,
    buildWhatsAppUrl,
    formatBrl,
    getOfferCountdown,
    resolvePublicAppUrl,
    type SocialMissionSpec,
} from "../config/CommercialConfig.js";
import { StudentProjectGuideUI } from "./StudentProjectGuideUI.js";
import {
    FaqCatalogUI,
    FAQ_CATALOG,
    type FaqActionType,
    type FaqRenderState,
} from "./FaqCatalogUI.js";
import { ABNT_MANDATORY_PRE_TEXTUAL } from "../logic/AbntStructureCatalog.js";

export type MockAuthState = PortalAuthSummary;

export interface MarketingLead {
    id: number;
    category: 'launch_vip' | 'affiliate' | 'careers';
    name: string;
    email: string;
    phone?: string;
    course?: string;
    institution?: string;
    notes?: string;
    createdAt: string;
}

export type PortalTab = 'painel' | 'sumario' | 'editor' | 'meu_projeto' | 'orcamento' | 'word_abnt' | 'planilha_pro' | 'slides_abnt' | 'latex_abnt' | 'recursos' | 'faq' | 'parcerias';

export const MARKETING_LEADS_KEY = 'letra_alfa_marketing_leads_v1';

const TEST_SUMARIO = [
    '1 INTRODUÇÃO: contextualização histórica e relevância contemporânea da inteligência artificial aplicada à educação básica brasileira',
    '2 FUNDAMENTOS DA INTELIGÊNCIA ARTIFICIAL NA EDUCAÇÃO: paradigmas pedagógicos digitais e aprendizagem significativa no ensino médio',
    '2.1 Evolução das tecnologias educacionais: do ensino programado às plataformas adaptativas baseadas em dados',
    '2.2 Desafios éticos e algorítmicos: privacidade estudantil, viés nos modelos e equidade de acesso nas escolas públicas',
    '3 METODOLOGIA DA PESQUISA: delineamento bibliográfico exploratório e critérios de seleção de fontes científicas',
    '3.1 Protocolo de busca e triagem documental: bases SciELO, CAPES e descritores controlados',
    '4 FORMAÇÃO DOCENTE E PRÁTICA PEDAGÓGICA: mediação crítica e avaliação formativa em ambientes digitais',
    '4.1 Competências digitais de professores: limites institucionais e estratégias de educação continuada',
    '4.2 Engajamento estudantil e personalização de trilhas: análise de evidências empíricas recentes',
    '4.3 Infraestrutura escolar e políticas públicas: condições estruturais para inclusão tecnológica sustentável',
    '5 CONCLUSÃO',
    'REFERÊNCIAS'
].join('\n');

const buildTestProse = (topicLead: string, repeatBlocks: number, extraQuote?: string, extraCaption?: { caption: string; fonte: string }): string => {
    const blocks = [
        `${topicLead} No contexto contemporâneo da educação básica brasileira, a incorporação crítica de ferramentas baseadas em inteligência artificial demanda planejamento pedagógico consistente e compromisso com a aprendizagem significativa (Ausubel, 2003). Quando integradas a objetivos curriculares explícitos, as soluções digitais deixam de operar como meros artefatos técnicos e passam a ampliar as possibilidades de mediação docente e de protagonismo discente em sala de aula.`,
        `De acordo com Bacich e Moran (2018), metodologias ativas apoiadas por tecnologias digitais favorecem percursos formativos mais flexíveis, permitindo que o professor identifique rapidamente lacunas conceituais e adapte estratégias didáticas às necessidades reais de cada turma. Essa perspectiva evita o reducionismo instrucional e fortalece a construção autônoma do conhecimento sem substituir o diálogo humano na escola.`,
        `Sob a ótica da equidade educacional e das diretrizes normativas vigentes no país (Brasil, 2018), torna-se indispensável assegurar formação continuada aos docentes, infraestrutura adequada de conectividade e proteção rigorosa dos dados escolares. A análise crítica das evidências reunidas na literatura confirma que o êxito pedagógico depende diretamente da articulação entre política pública, projeto político-pedagógico e ética algorítmica (Freire, 1996).`
    ];
    const out: string[] = [];
    for (let i = 0; i < repeatBlocks; i++) {
        out.push(blocks[i % blocks.length]);
    }
    if (extraQuote) out.splice(Math.min(1, out.length), 0, extraQuote);
    if (extraCaption) out.push(extraCaption.caption, extraCaption.fonte);
    return out.join('\n\n');
};

export const ADMIN_TEST_SAMPLE_STATE = {
    course: 'Pedagogia',
    theme: 'INTELIGÊNCIA ARTIFICIAL NA EDUCAÇÃO BÁSICA: desafios éticos, formação docente e perspectivas pedagógicas no ensino médio',
    pages: 22,
    docFont: 'Arial',
    documentProfile: 'academico_nbr14724' as const,
    citationStyle: 'nbr10520_2023' as const,
    sumarioReady: true,
    structureValidated: true,
    currentSection: '1 INTRODUÇÃO: contextualização histórica e relevância contemporânea da inteligência artificial aplicada à educação básica brasileira',
    sumario: TEST_SUMARIO,
    matrizAtiva: {
        tema: 'INTELIGÊNCIA ARTIFICIAL NA EDUCAÇÃO BÁSICA: desafios éticos, formação docente e perspectivas pedagógicas no ensino médio',
        problema: 'De que maneira a inteligência artificial pode ser integrada ao ensino médio brasileiro com rigor ético, equidade e fortalecimento da mediação docente?',
        objetivo_geral: 'Analisar os fundamentos pedagógicos, os desafios éticos e as condições de formação docente necessárias para o uso crítico da inteligência artificial na educação básica.',
        objetivos_especificos: [
            'Examinar os fundamentos teóricos das tecnologias educacionais adaptativas e os riscos éticos relacionados à privacidade e ao viés algorítmico.',
            'Descrever o delineamento metodológico de revisão bibliográfica sistemática sobre inteligência artificial aplicada à educação básica.',
            'Avaliar as competências digitais docentes, evidências de engajamento estudantil e requisitos de políticas públicas para inclusão sustentável.'
        ]
    },
    auditResult: {
        status: 'DEFERIDO',
        score: 100,
        feedback: 'Estrutura demonstrativa ABNT validada (0 tokens de API). Aviso: este texto modelo serve para testes de edição, salvamento e impressão PDF/DOCX, não possuindo completude acadêmica nem citações reais.'
    },
    activeStructure: [...ABNT_MANDATORY_PRE_TEXTUAL],
    editorContent: {
        'meta_institution': 'UNIVERSIDADE FEDERAL DE TESTES ACADÊMICOS — FACULDADE DE EDUCAÇÃO',
        'meta_student': 'MARIA CLARA OLIVEIRA SANTOS',
        'meta_title': 'INTELIGÊNCIA ARTIFICIAL NA EDUCAÇÃO BÁSICA',
        'meta_subtitle': 'desafios éticos, formação docente e perspectivas pedagógicas no ensino médio',
        'meta_city': 'Belo Horizonte',
        'meta_year': '2026',
        'meta_advisor': 'Prof. Dr. Carlos Eduardo Almeida',
        'meta_nature': 'Trabalho de Conclusão de Curso apresentado ao Curso de Pedagogia da Universidade Federal de Testes Acadêmicos como requisito parcial para obtenção do título acadêmico.',
        'meta_cite_name': 'SANTOS, Maria Clara Oliveira',
        'meta_bio': 'Graduanda em Pedagogia pela Universidade Federal de Testes Acadêmicos.',
        'meta_ficha_cdu': 'CDU 37.018:004.8',
        'meta_ficha_crb': 'Ficha catalográfica elaborada conforme padrão ABNT NBR 14724',
        'meta_approval_date': '15 de novembro de 2026',
        'meta_board_1': 'Prof. Dr. Carlos Eduardo Almeida',
        'meta_board_2': 'Profa. Dra. Fernanda Costa Lima',
        'meta_board_3': 'Prof. Me. Ricardo Mendes Nogueira',
        'Resumo (Vernáculo)': 'Este trabalho analisa os fundamentos pedagógicos, os desafios éticos e as exigências de formação docente envolvidos na adoção da inteligência artificial na educação básica, com ênfase no ensino médio brasileiro. Por meio de revisão bibliográfica exploratória em bases científicas reconhecidas e à luz das diretrizes curriculares nacionais vigentes, examina-se como sistemas adaptativos e ferramentas generativas podem apoiar metodologias ativas de aprendizagem sem comprometer a autonomia intelectual dos estudantes nem a centralidade da mediação humana em sala de aula. O estudo discute ainda os referenciais teóricos de aprendizagem significativa, os protocolos de curadoria documental e as evidências empíricas sobre engajamento escolar em ambientes digitais. Os achados indicam que os benefícios potenciais de personalização de trilhas formativas, devolutiva imediata e diagnóstico pedagógico dependem de critérios transparentes de proteção de dados, mitigação de vieses algorítmicos, políticas públicas de conectividade e investimento contínuo na capacitação crítica dos professores. Conclui-se que a integração ética, equitativa e sustentável da inteligência artificial exige planejamento institucional articulado à realidade escolar e comprometido com a qualidade social da educação pública.',
        'Resumo (Vernáculo)_keywords': 'inteligência artificial; educação básica; formação docente; ética digital; aprendizagem significativa.',
        'Abstract (Inglês)': 'This study examines the pedagogical foundations, ethical challenges, and teacher training requirements involved in adopting artificial intelligence in Brazilian basic education, focusing on secondary schooling. Through an exploratory bibliographic review across recognized scientific databases and national curriculum guidelines, it investigates how adaptive systems and generative tools can support active learning methodologies without undermining student intellectual autonomy or the centrality of human pedagogical mediation in the classroom. The research also discusses theoretical frameworks of meaningful learning, documentary screening protocols, and empirical evidence regarding student engagement in digital learning environments. Findings indicate that potential gains in personalized learning pathways, immediate feedback, and formative assessment depend on transparent data protection safeguards, mitigation of algorithmic bias, public connectivity policies, and continuous critical teacher development. The study concludes that ethical, equitable, and sustainable integration of artificial intelligence requires institutional planning aligned with school realities and committed to social quality in public education.',
        'Abstract (Inglês)_keywords': 'artificial intelligence; basic education; teacher training; digital ethics; meaningful learning.',
        'Sumário': TEST_SUMARIO,
        '1 INTRODUÇÃO: contextualização histórica e relevância contemporânea da inteligência artificial aplicada à educação básica brasileira': buildTestProse(
            'A expansão acelerada dos sistemas de inteligência artificial tem provocado transformações estruturais na produção do conhecimento e nas práticas escolares contemporâneas.',
            7
        ),
        '2 FUNDAMENTOS DA INTELIGÊNCIA ARTIFICIAL NA EDUCAÇÃO: paradigmas pedagógicos digitais e aprendizagem significativa no ensino médio': buildTestProse(
            'A compreensão dos fundamentos teóricos que orientam o uso educacional da inteligência artificial exige retomar a distinção entre automação instrumental e mediação pedagógica crítica.',
            6
        ),
        '2.1 Evolução das tecnologias educacionais: do ensino programado às plataformas adaptativas baseadas em dados': buildTestProse(
            'Historicamente, a incorporação de máquinas e softwares ao ensino percorreu diferentes matrizes epistemológicas, desde os modelos comportamentais até as arquiteturas adaptativas atuais.',
            9,
            '> A integração responsável de sistemas inteligentes na escola pública exige superar a lógica meramente tecnicista de automação de tarefas, priorizando ambientes que estimulem a formulação de hipóteses, a argumentação fundamentada e o diálogo crítico entre docentes e estudantes em contextos concretos de aprendizagem (Freire, 1996).'
        ),
        '2.2 Desafios éticos e algorítmicos: privacidade estudantil, viés nos modelos e equidade de acesso nas escolas públicas': buildTestProse(
            'A coleta massiva de rastros digitais escolares suscita debates urgentes sobre soberania de dados, opacidade decisória e reprodução algorítmica de desigualdades socioeconômicas.',
            14
        ),
        '3 METODOLOGIA DA PESQUISA: delineamento bibliográfico exploratório e critérios de seleção de fontes científicas': buildTestProse(
            'O percurso metodológico adotado nesta investigação caracteriza-se como pesquisa bibliográfica de natureza qualitativa e caráter exploratório, voltada à sistematização de referenciais atuais.',
            7
        ),
        '3.1 Protocolo de busca e triagem documental: bases SciELO, CAPES e descritores controlados': buildTestProse(
            'A triagem documental seguiu etapas explícitas de identificação, seleção por aderência temática, avaliação de rigor metodológico e extração analítica dos estudos selecionados.',
            13,
            undefined,
            {
                caption: 'Quadro 1 — Síntese dos descritores e critérios de inclusão adotados na revisão bibliográfica',
                fonte: 'Fonte: Elaborado pela autora a partir dos procedimentos metodológicos da pesquisa (2026).'
            }
        ),
        '4 FORMAÇÃO DOCENTE E PRÁTICA PEDAGÓGICA: mediação crítica e avaliação formativa em ambientes digitais': buildTestProse(
            'A efetividade das tecnologias inteligentes em sala de aula permanece indissociável da autonomia profissional e do repertório didático construído pelos docentes.',
            6
        ),
        '4.1 Competências digitais de professores: limites institucionais e estratégias de educação continuada': buildTestProse(
            'Programas formativos limitados ao treinamento operacional de ferramentas mostram-se insuficientes diante da complexidade pedagógica e ética da inteligência artificial.',
            8
        ),
        '4.2 Engajamento estudantil e personalização de trilhas: análise de evidências empíricas recentes': buildTestProse(
            'Estudos recentes apontam ganhos relevantes de engajamento e retenção conceitual quando feedbacks automatizados são combinados com acompanhamento docente próximo e metas claras.',
            8
        ),
        '4.3 Infraestrutura escolar e políticas públicas: condições estruturais para inclusão tecnológica sustentável': buildTestProse(
            'Sem conectividade estável, equipamentos atualizados e suporte técnico permanente, a introdução de recursos digitais tende a ampliar assimetrias entre redes de ensino.',
            9
        ),
        '5 CONCLUSÃO': buildTestProse(
            'Retomando o problema central e os objetivos específicos desta pesquisa, verifica-se que a inteligência artificial pode qualificar significativamente a educação básica quando subordinada a princípios éticos e pedagógicos explícitos.',
            7
        ),
        'Referências': [
            'AUSUBEL, David Paul. Aquisição e retenção de conhecimentos: uma perspectiva cognitiva. Lisboa: Plátano, 2003.',
            'BACICH, Lilian; MORAN, José (org.). Metodologias ativas para uma educação inovadora: uma abordagem teórico-prática. Porto Alegre: Penso, 2018.',
            'BRASIL. Ministério da Educação. Base Nacional Comum Curricular. Brasília, DF: MEC, 2018. Disponível em: https://basenacionalcomum.mec.gov.br/images/BNCC_EI_EF_110518_versaofinal_site.pdf. Acesso em: 10 nov. 2026.',
            'FREIRE, Paulo. Pedagogia da autonomia: saberes necessários à prática educativa. São Paulo: Paz e Terra, 1996.'
        ].join('\n\n')
    } as Record<string, string>
};

export const DEMO_SAMPLE_STATE = ADMIN_TEST_SAMPLE_STATE;

const MODULES_CATALOG = [
    {
        icon: 'fa-brain',
        color: '#2563eb',
        title: 'Módulo 1: Assistente IA "Edithe" — Versão Avançada',
        items: [
            { name: 'Analisador de Argumentação', desc: 'Avalia a força e a lógica dos seus argumentos, sugerindo melhorias metodológicas.' },
            { name: 'Verificador de Coesão e Coerência', desc: 'Analisa o fluxo do texto entre parágrafos e seções conforme a norma culta.' },
            { name: 'Análise de Tom e Estilo', desc: 'Sugere ajustes para garantir que o tom do texto seja formal e acadêmico.' },
            { name: 'Expansão e Resumo de Seções', desc: 'Peça para a IA expandir um parágrafo ou resumir um capítulo mantendo o rigor.' },
            { name: 'Gerador de Texto a partir de Dados', desc: 'Insira dados de uma tabela e a IA escreve um parágrafo interpretando-os.' }
        ]
    },
    {
        icon: 'fa-pen-to-square',
        color: '#d97706',
        title: 'Módulo 2: Ferramentas de Escrita e Edição Profissional',
        items: [
            { name: 'Histórico de Versões', desc: 'Salve, compare e restaure versões anteriores do seu trabalho a qualquer momento.' },
            { name: 'Revisão Colaborativa', desc: 'Convide seu orientador ou colegas para revisar e comentar em tempo real.' },
            { name: 'Modo Foco', desc: 'Interface minimalista para você se concentrar exclusivamente na escrita.' },
            { name: 'Notas de Rodapé e Finais', desc: 'Ferramenta dedicada para criar e gerenciar notas com formatação automática.' }
        ]
    },
    {
        icon: 'fa-book-bookmark',
        color: '#059669',
        title: 'Módulo 3: Pesquisa e Gerenciamento de Referências',
        items: [
            { name: 'Integração com Zotero/Mendeley', desc: 'Importe toda a sua biblioteca de referências com apenas um clique.' },
            { name: 'Web Clipper', desc: 'Salve artigos e sites diretamente do seu navegador para sua biblioteca.' },
            { name: 'Assistente de Pesquisa IA', desc: 'Peça para a Edithe encontrar artigos e obras relevantes para o seu tema.' },
            { name: 'Conversor de Estilos de Citação', desc: 'Converta automaticamente suas referências entre ABNT, APA, Vancouver e outros.' }
        ]
    },
    {
        icon: 'fa-shield-halved',
        color: '#b45309',
        title: 'Módulo 4: Revisão e Garantia de Qualidade',
        items: [
            { name: 'Verificador de Plágio Integrado', desc: 'Análise de similaridade completa com relatório detalhado de originalidade.' },
            { name: 'Revisão Ortográfica e Gramatical Avançada', desc: 'Sugestões de clareza, concisão e estilo acadêmico em português.' },
            { name: 'Checklist de Formatação ABNT', desc: 'Verifica seu documento e aponta desvios comuns de formatação.' }
        ]
    },
    {
        icon: 'fa-person-chalkboard',
        color: '#7c3aed',
        title: 'Módulo 5: Materiais Suplementares e Defesa',
        items: [
            { name: 'Gerador de Apresentações (Slides)', desc: 'A IA cria automaticamente uma apresentação de slides estruturada para sua defesa.' },
            { name: 'Criador de Pôster Científico', desc: 'Templates profissionais para criar pôsteres acadêmicos para congressos.' },
            { name: 'Assistente de Roteiro para Defesa', desc: 'A Edithe ajuda a estruturar seu roteiro e tempo de apresentação oral.' }
        ]
    },
    {
        icon: 'fa-user-tie',
        color: '#0f172a',
        title: 'Módulo 6: Serviços Premium com Assistência Humana',
        items: [
            { name: 'Consultoria Acadêmica por Hora', desc: 'Sessões de vídeo com especialistas da sua área para discutir seu trabalho.' },
            { name: 'Análise Estatística', desc: 'Contrate parceiros para realizar a análise estatística dos dados da pesquisa.' },
            { name: 'Tradução Profissional', desc: 'Serviços especializados de tradução de resumo, abstract ou trabalho completo.' }
        ]
    }
];

export const LetraAlfaPortalUI = {
    cloudProjects: [] as CloudProjectSummary[],
    cloudProjectsLoading: false,
    cloudProjectsMessage: '' as string,
    selectedSocialId: 'instagram' as SocialMissionSpec['id'],
    selectedModalityId: null as 'normal' | 'combo' | 'cash_24h' | 'installments' | null,
    offerIntervalId: null as any,
    faqSlideTimerId: null as any,
    faqFocusSearchAfterRender: false,
    faqSearchCaretPos: null as number | null,
    faqState: {
        selectedTopic: 'all',
        searchQuery: '',
        openIds: ['cad-criar-conta'],
        slideIndexMap: {},
        playingItemId: null,
        helpfulVotes: {},
    } as FaqRenderState,
    wordBridgeStatus: '' as string,
    wordBridgeTone: 'info' as 'info' | 'ok' | 'warn',
    wordBridgeBound: false,
    wordBridgeAppRef: null as any,
    wordSilaChannel: null as BroadcastChannel | null,
    wordToastTimerId: null as any,
    silaChatLoading: false,
    silaMessages: [
        {
            sender: 'sila' as const,
            text: 'Olá! Sou o Agente SILA. Você pode testar um TCC pronto em 1 clique, montar seu pedido passo a passo em "Meu Projeto" (Normal, Combo, 24h PIX ou Parcelado) ou tirar dúvidas aqui embaixo!',
            actions: [
                { type: 'demo' as const, label: 'Testar TCC Exemplo (1 Clique)' },
                { type: 'pix' as const, label: 'Solicitar PIX no WhatsApp' },
                { type: 'whatsapp' as const, label: 'WhatsApp (53) 98468-2663' },
            ],
        },
    ] as Array<{
        sender: 'sila' | 'user';
        text: string;
        actions?: Array<{ type: 'demo' | 'pix' | 'whatsapp' | 'social' | 'voucher'; label: string }>;
    }>,

    getAppOriginUrl(): string {
        return resolvePublicAppUrl(AuthClient.getServerStatus()?.publicAppUrl);
    },

    getAuthSummary(): PortalAuthSummary {
        return AuthClient.getPortalAuthSummary();
    },

    getMockAuth(): PortalAuthSummary {
        return AuthClient.getPortalAuthSummary();
    },

    clearMockAuth() {
        this.cloudProjects = [];
        this.cloudProjectsMessage = '';
        void AuthClient.logout();
    },

    saveMarketingLead(lead: Omit<MarketingLead, 'id' | 'createdAt'>): MarketingLead {
        const entry: MarketingLead = {
            ...lead,
            id: Date.now(),
            createdAt: new Date().toISOString()
        };
        try {
            const raw = localStorage.getItem(MARKETING_LEADS_KEY);
            const list: MarketingLead[] = raw ? JSON.parse(raw) : [];
            list.unshift(entry);
            localStorage.setItem(MARKETING_LEADS_KEY, JSON.stringify(list));
        } catch {}
        return entry;
    },

    getMarketingLeadsCount(): number {
        try {
            const raw = localStorage.getItem(MARKETING_LEADS_KEY);
            const list = raw ? JSON.parse(raw) : [];
            return Array.isArray(list) ? list.length : 0;
        } catch {
            return 0;
        }
    },

    renderDashboard(app: any) {
        const root = document.getElementById('view-dashboard');
        if (!root) return;

        const auth = this.getAuthSummary();
        try {
            localStorage.setItem('alfa_lead_connected', auth.loggedIn ? '1' : '0');
        } catch {}
        const isSubscriber = auth.loggedIn && auth.paid;
        const rawTab = app.portalTab || 'painel';
        const activeTab: PortalTab = (rawTab === 'painel' || rawTab === 'sumario' || rawTab === 'editor') ? rawTab : 'painel';
        if (app.portalTab !== activeTab) {
            app.portalTab = activeTab;
        }
        app.setWordFullscreen?.(false);
        app.setPlanilhaFullscreen?.(false);
        app.setSlidesFullscreen?.(false);
        app.setLatexFullscreen?.(false);

        const tabs: { id: PortalTab; label: string; icon: string }[] = [
            { id: 'painel', label: 'Painel · Combo TCC', icon: 'fa-gauge-high' },
            { id: 'sumario', label: 'Sumário', icon: 'fa-list-ol' },
            { id: 'editor', label: 'Editor', icon: 'fa-pen-to-square' }
        ];

        const subnavHtml = `
            <div class="dash-subnav-wrap">
                <div class="dash-subnav" role="tablist" aria-label="Navegação do Portal Grupo Letra Alfa">
                    ${tabs.map(t => `
                        <button type="button" class="dash-subnav-tab ${activeTab === t.id ? 'active' : ''}" data-portal-tab="${t.id}">
                            <i class="fas ${t.icon}"></i>
                            <span>${t.label}</span>
                        </button>
                    `).join('')}
                </div>
            </div>
        `;

        let bodyHtml = '';
        if (activeTab === 'painel') {
            bodyHtml = auth.loggedIn ? this.renderLoggedHubTab(auth) : this.renderVisitorPainelTab();
        } else if (activeTab === 'sumario') {
            bodyHtml = this.renderSumarioGateTab(isSubscriber, auth.loggedIn);
        } else if (activeTab === 'editor') {
            bodyHtml = this.renderEditorGateTab(isSubscriber, auth.loggedIn);
        }

        const containerClass = 'dash-container';
        root.innerHTML = `
            ${subnavHtml}
            <div class="${containerClass}">
                ${bodyHtml}
            </div>
        `;

        this.bindDashboardEvents(app, root, isSubscriber);
    },

    renderVisitorPainelTab(): string {
        return `
            <div class="dash-hero">
                <div>
                    <span class="dash-hero-kicker">
                        <i class="fas fa-graduation-cap"></i> EDITOR ALFA · EXCLUSIVO PARA TCC
                    </span>
                    <h1 class="dash-hero-title">Seu TCC pronto com <span>rigor ABNT.</span></h1>
                    <p class="dash-hero-desc">
                        Estruture seu Sumário, redija no <strong>Editor Alfa</strong> — manualmente (0 tokens de API) ou com a assistência da Edithe — e exporte em PDF e DOCX no padrão ABNT.
                    </p>
                    <div class="dash-hero-actions">
                        <button type="button" id="dash-btn-explore" class="ws-btn-ui dash-btn-gold">
                            <i class="fas fa-flask"></i> Explorar TCC Exemplo (0 API)
                        </button>
                        <button type="button" id="dash-btn-open-login" class="ws-btn-ui dash-btn-glass">
                            <i class="fas fa-right-to-bracket"></i> Entrar / Criar Conta
                        </button>
                    </div>
                </div>
                <div class="dash-hero-checklist">
                    <div class="dash-hero-checklist-head">
                        <i class="fas fa-shield-halved"></i> O QUE ESTÁ INCLUÍDO NO COMBO TCC
                    </div>
                    <div class="dash-value-mini">
                        <i class="fas fa-list-ol"></i>
                        <div>
                            <strong>Sumário ABNT Auditado</strong>
                            <span>Estrutura completa do seu TCC (NBR 14724, 10520:2023 e 6023) validada antes da escrita.</span>
                        </div>
                    </div>
                    <div class="dash-value-mini">
                        <i class="fas fa-pen-to-square"></i>
                        <div>
                            <strong>Editor Alfa (Manual 0 Tokens ou Edithe IA)</strong>
                            <span>Prévia A4 em tempo real com liberdade total para digitar ou acelerar capítulos com IA.</span>
                        </div>
                    </div>
                    <div class="dash-value-mini">
                        <i class="fas fa-file-export"></i>
                        <div>
                            <strong>Exportação Direta PDF &amp; DOCX</strong>
                            <span>Valor único de lançamento no Combo TCC com desconto direto por divulgação ou voucher.</span>
                        </div>
                    </div>
                </div>
            </div>

            ${this.renderEasyAccessAndPixHub(this.getAuthSummary())}
        `;
    },

    renderLoggedHubTab(auth: PortalAuthSummary): string {
        const planLabel = auth.isAdmin
            ? 'ADMINISTRADOR OFICIAL'
            : auth.plan === 'vip' && auth.paid
            ? 'PLANO VIP ATIVO'
            : auth.paid
            ? 'COMBO TCC ATIVO'
            : 'CONTA GRATUITA (AGUARDANDO ATIVAÇÃO)';
        const quotaLabel = auth.isAdmin
            ? 'Ilimitado (Admin)'
            : `${auth.aiCallsUsed} / ${auth.monthlyAiQuota} chamadas de IA neste mês (${auth.aiRemaining} restantes)`;

        const cloudListHtml = this.cloudProjectsLoading
            ? `<div style="font-size:0.82rem; color:#64748b; padding:10px 0;">Carregando projetos salvos na nuvem...</div>`
            : this.cloudProjects.length === 0
            ? `<div style="font-size:0.82rem; color:#64748b; padding:10px 0;">Nenhum TCC sincronizado na nuvem ainda. Salve seu trabalho atual para acessar do PC ou celular pelo PWA.</div>`
            : `<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:12px; margin-top:10px;">
                ${this.cloudProjects.map(p => `
                    <div style="border:1px solid #e2e8f0; border-radius:12px; padding:14px; background:#f8fafc; display:flex; flex-direction:column; gap:6px;">
                        <div style="font-weight:800; color:#0f172a; font-size:0.88rem;">${this.escapeHtml(p.title)}</div>
                        <div style="font-size:0.75rem; color:#475569;">${this.escapeHtml(p.course || 'Curso não informado')} · ${p.pages} págs.</div>
                        <div style="font-size:0.7rem; color:#64748b;">Atualizado: ${this.escapeHtml(new Date(p.updatedAt).toLocaleString('pt-BR'))}</div>
                        <div style="display:flex; gap:8px; margin-top:6px;">
                            <button type="button" class="ws-btn-ui btn-info dash-cloud-open" data-proj-id="${this.escapeHtml(p.id)}" style="height:32px; padding:0 12px; font-size:0.72rem;">Abrir</button>
                            <button type="button" class="ws-btn-ui dash-cloud-del" data-proj-id="${this.escapeHtml(p.id)}" style="height:32px; padding:0 10px; font-size:0.72rem; background:#fee2e2; color:#b91c1c;">Excluir</button>
                        </div>
                    </div>
                `).join('')}
               </div>`;

        return `
            <div class="dash-hub-banner">
                <div>
                    <div class="dash-hub-status">
                        <i class="fas fa-circle-check"></i> EDITOR ALFA · SILA (Sistema Integrado do Letra Alfa) · ${planLabel} · COTA: ${this.escapeHtml(quotaLabel)}
                    </div>
                    <h2>Bem-vindo(a), ${this.escapeHtml(auth.name || 'Pesquisador')}</h2>
                    <p>Sessão autenticada (${this.escapeHtml(auth.email)}). ${
                        auth.paid
                            ? 'Acesso completo liberado ao Sumário e Editor Alfa com exportação PDF/DOCX e sincronização em nuvem.'
                            : 'Sua conta está autenticada, mas o Combo TCC ainda não está ativo. Use seu voucher ou ative via PIX com desconto abaixo.'
                    }</p>
                </div>
                <div class="dash-hub-actions">
                    ${
                        auth.isAdmin
                            ? `<button type="button" id="dash-btn-admin-load-test-tcc" class="ws-btn-ui dash-btn-gold">
                                <i class="fas fa-vial-circle-check"></i> Carregar TCC Teste Pago (0 API)
                               </button>
                               <button type="button" id="dash-btn-explore-2" class="ws-btn-ui dash-btn-glass">
                                <i class="fas fa-flask"></i> Explorar TCC Exemplo (0 API)
                               </button>
                               <button type="button" id="dash-hub-go-summary" class="ws-btn-ui dash-btn-glass">
                                <i class="fas fa-rocket"></i> Ir para Criação do Sumário
                               </button>`
                            : auth.paid
                            ? `<button type="button" id="dash-hub-go-summary" class="ws-btn-ui dash-btn-gold">
                                <i class="fas fa-rocket"></i> Ir para Criação do Sumário
                               </button>
                               <button type="button" id="dash-btn-explore-2" class="ws-btn-ui dash-btn-glass">
                                <i class="fas fa-flask"></i> Testar TCC Exemplo (0 API)
                               </button>`
                            : `<button type="button" id="dash-btn-explore-2" class="ws-btn-ui dash-btn-gold">
                                <i class="fas fa-flask"></i> Explorar TCC Exemplo (0 API)
                               </button>`
                    }
                    <button type="button" id="dash-hub-change-password" class="ws-btn-ui dash-btn-glass">
                        <i class="fas fa-key"></i> Trocar Senha
                    </button>
                    <button type="button" id="dash-hub-logout" class="ws-btn-ui dash-btn-glass">
                        <i class="fas fa-sign-out-alt"></i> Sair da Conta
                    </button>
                </div>
            </div>

            ${!auth.paid ? this.renderEasyAccessAndPixHub(auth) : ''}

            <div id="dash-cloud-projects-box" style="background:#ffffff; border:1px solid #e2e8f0; border-radius:16px; padding:18px 22px; margin-bottom:20px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                    <div>
                        <strong style="color:#0a192f; font-size:0.94rem;"><i class="fas fa-cloud" style="color:#2563eb;"></i> Meus TCCs na Nuvem (PWA + Servidor)</strong>
                        <div style="font-size:0.76rem; color:#64748b;">Sincronização automática offline-first entre computador e celular</div>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" id="dash-btn-cloud-save-now" class="ws-btn-ui btn-success" style="height:36px; padding:0 14px; font-size:0.76rem;">
                            <i class="fas fa-cloud-arrow-up"></i> Salvar TCC Atual na Nuvem
                        </button>
                        <button type="button" id="dash-btn-cloud-refresh" class="ws-btn-ui" style="height:36px; padding:0 12px; font-size:0.76rem; background:#f1f5f9; color:#334155;">
                            <i class="fas fa-rotate"></i> Atualizar
                        </button>
                    </div>
                </div>
                ${this.cloudProjectsMessage ? `<div style="margin-top:8px; font-size:0.76rem; font-weight:700; color:#0369a1;">${this.escapeHtml(this.cloudProjectsMessage)}</div>` : ''}
                ${cloudListHtml}
            </div>

            ${auth.paid ? `
                <div class="dash-section-head">
                    <span class="dash-bar"></span>
                    <span>ACESSOS DIRETOS DO SEU TCC</span>
                </div>
                <div class="dash-grid">
                    <div class="dash-tool-card dash-card-clickable" id="hub-card-summary">
                        <div class="dash-tool-icon" style="background:#eff6ff; color:#1d4ed8; border-color:#bfdbfe;"><i class="fas fa-list-ol"></i></div>
                        <div class="dash-tool-title">Sumário TCC · Estrutura &amp; Edithe</div>
                        <div class="dash-tool-desc">Defina curso, tema, páginas e gere ou audite o sumário completo do seu TCC na norma ABNT.</div>
                        <div class="dash-tool-foot">
                            <span class="dash-badge" style="background:#eff6ff; color:#1e40af;">Etapa 1</span>
                            <span class="dash-link-cue">Abrir Sumário →</span>
                        </div>
                    </div>

                    <div class="dash-tool-card dash-card-clickable" id="hub-card-editor">
                        <div class="dash-tool-icon"><i class="fas fa-pen-nib"></i></div>
                        <div class="dash-tool-title">Editor Alfa · Redação &amp; Exportação ABNT</div>
                        <div class="dash-tool-desc">Redija capítulo por capítulo com preview A4 ao vivo e exportação pronta em PDF e DOCX.</div>
                        <div class="dash-tool-foot">
                            <span class="dash-badge">Etapa 2</span>
                            <span class="dash-link-cue">Abrir Editor →</span>
                        </div>
                    </div>
                </div>
            ` : ''}
        `;
    },

    renderEasyAccessAndPixHub(auth: PortalAuthSummary): string {
        const offer = getOfferCountdown();
        const cfg = CommercialClient.getConfig();
        const rules = cfg.discountRules;
        const mainCombo = cfg.combos.find((c) => c.active) || cfg.combos[0];
        const comboPrice = mainCombo?.comboPriceBrl ?? COMMERCIAL_CONFIG.priceNormalBrl;
        const cash24hPrice = mainCombo?.cash24hPriceBrl ?? COMMERCIAL_CONFIG.price24hBrl;
        const socialOff = rules.socialDiscountBrl ?? COMMERCIAL_CONFIG.socialBonusDiscountBrl;
        const currentEffectiveBase = offer.isWithin24h ? cash24hPrice : comboPrice;
        const effectiveWithSocial = Math.max(0, currentEffectiveBase - socialOff);

        const appUrl = this.getAppOriginUrl();
        const activeSocial =
            SOCIAL_MISSIONS.find((s) => s.id === this.selectedSocialId) || SOCIAL_MISSIONS[0];
        const socialPostText = activeSocial.buildPostText(appUrl);
        const identityNote = auth.loggedIn
            ? `Meu e-mail cadastrado: ${auth.email} (${auth.name || 'Aluno'}).`
            : `Ainda não fiz cadastro (ou preciso de ajuda para liberar meu acesso).`;

        const directWaUrl = buildWhatsAppUrl(
            `Olá! Quero ativar o Combo TCC do Editor Alfa (Grupo Letra Alfa).\n${identityNote}\nValor vigente: ${formatBrl(currentEffectiveBase)}.`
        );
        const socialWaUrl = buildWhatsAppUrl(
            `Olá! Acabei de divulgar o Editor Alfa no ${activeSocial.name} para ganhar -${formatBrl(socialOff)} de desconto no Combo TCC (total ${formatBrl(effectiveWithSocial)}).\n${identityNote}\nSegue o print e o link da minha postagem:`
        );

        return `
            <section id="dash-easy-access-hub" style="background:#ffffff; border:1px solid #cbd5e1; border-radius:16px; padding:24px; margin:20px 0; display:flex; flex-direction:column; gap:20px;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:14px; flex-wrap:wrap; border-bottom:1px solid #e2e8f0; padding-bottom:14px;">
                    <div>
                        <div style="font-size:0.75rem; font-weight:700; color:#2563eb;">Combo de Lançamento · Exclusivo para TCC</div>
                        <h3 style="color:#0a192f; font-size:1.22rem; font-weight:800; margin-top:4px;">Combo TCC Completo com Desconto Direto</h3>
                        <p style="font-size:0.84rem; color:#475569; margin-top:4px; line-height:1.5;">
                            Tudo em um único pacote para criar seu TCC do <strong>Sumário</strong> à exportação final (<strong>PDF e DOCX</strong>) nas normas ABNT, sem precisar calcular precificação.
                        </p>
                    </div>
                    <div style="text-align:right; font-variant-numeric:tabular-nums;">
                        <div style="font-size:0.72rem; font-weight:700; color:#64748b;">Condição de Lançamento</div>
                        <div id="dash-offer-countdown" style="font-size:1.05rem; font-weight:800; color:${offer.isWithin24h ? '#059669' : '#b45309'}; font-family:'JetBrains Mono', monospace;">
                            ${offer.isWithin24h ? `Oferta 24h ativa: ${offer.formattedHms}` : `Combo TCC: ${formatBrl(comboPrice)}`}
                        </div>
                    </div>
                </div>

                <!-- Combo TCC Único + Atalhos Rápidos -->
                <div style="display:flex; flex-wrap:wrap; gap:16px; align-items:stretch; font-variant-numeric:tabular-nums;">
                    <div style="flex:2 1 420px; background:${offer.isWithin24h ? '#ecfdf5' : '#eff6ff'}; border:2px solid ${offer.isWithin24h ? '#047857' : '#1d4ed8'}; border-radius:14px; padding:20px; display:flex; flex-direction:column; justify-content:space-between; gap:14px;">
                        <div>
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                                <span style="font-size:0.7rem; font-weight:800; letter-spacing:0.04em; color:#ffffff; background:${offer.isWithin24h ? '#047857' : '#1d4ed8'}; padding:4px 10px; border-radius:6px;">
                                    ${offer.isWithin24h ? 'COMBO TCC · À VISTA 24H (PIX)' : 'COMBO TCC · LANÇAMENTO'}
                                </span>
                                <div style="text-align:right;">
                                    ${offer.isWithin24h ? `<span style="font-size:0.82rem; color:#64748b; text-decoration:line-through; margin-right:8px;">${formatBrl(comboPrice)}</span>` : ''}
                                    <span style="font-size:1.55rem; font-weight:900; color:${offer.isWithin24h ? '#047857' : '#1d4ed8'};">${formatBrl(currentEffectiveBase)}</span>
                                </div>
                            </div>

                            <h4 style="font-size:1.05rem; font-weight:800; color:#0f172a; margin-top:10px;">Combo TCC Completo (Sumário + Editor ABNT + Exportação)</h4>
                            <p style="font-size:0.82rem; color:#334155; margin-top:4px; line-height:1.45;">
                                Acesso direto para planejar seu Sumário, redigir seu TCC (manualmente com 0 tokens ou com a Edithe) e exportar pronto em PDF e Word (.docx).
                            </p>

                            <div style="margin-top:12px; padding:10px 12px; border-radius:10px; background:#ffffff; border:1px dashed ${offer.isWithin24h ? '#10b981' : '#3b82f6'}; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                                <span style="font-size:0.8rem; font-weight:700; color:#0f172a;">
                                    <i class="fas fa-tag" style="color:#d97706;"></i> Com Desconto de Divulgação (-${formatBrl(socialOff)}):
                                </span>
                                <strong style="font-size:1.15rem; font-weight:900; color:#059669;">${formatBrl(effectiveWithSocial)}</strong>
                            </div>

                            <ul style="margin:12px 0 0 0; padding-left:18px; display:flex; flex-direction:column; gap:5px; font-size:0.78rem; color:#1e293b;">
                                <li>Sumário estruturado e auditado na norma ABNT (NBR 14724).</li>
                                <li>Editor Alfa por capítulos com prévia A4 fiel em tempo real.</li>
                                <li>Modo Manual (0 tokens de API) ou geração assistida pela Edithe.</li>
                                <li>Exportação imediata em PDF e DOCX + sincronização na nuvem.</li>
                            </ul>
                        </div>

                        <div style="display:flex; gap:10px; flex-wrap:wrap; padding-top:4px;">
                            <button type="button" id="dash-btn-combo-pix" class="ws-btn-ui" style="height:40px; padding:0 16px; background:${offer.isWithin24h ? '#047857' : '#1d4ed8'}; color:#ffffff; font-size:0.8rem; white-space:nowrap;">
                                <i class="fas fa-qrcode"></i> Ativar Combo via PIX (${formatBrl(currentEffectiveBase)})
                            </button>
                            <button type="button" id="dash-btn-scroll-social" class="ws-btn-ui" style="height:40px; padding:0 16px; background:#ffffff; color:#0f172a; border:1px solid #cbd5e1; font-size:0.8rem; white-space:nowrap;">
                                <i class="fas fa-gift" style="color:#d97706;"></i> Ganhar -${formatBrl(socialOff)} de Desconto
                            </button>
                        </div>
                    </div>

                    <!-- Atalhos Rápidos -->
                    <div id="dash-quick-actions-group" style="flex:1 1 240px; min-width:230px; background:#f8fafc; border:1px solid #cbd5e1; border-radius:14px; padding:16px; display:flex; flex-direction:column; justify-content:space-between; gap:10px;">
                        <div style="font-size:0.72rem; font-weight:800; letter-spacing:0.04em; color:#475569; text-transform:uppercase; padding-bottom:6px; border-bottom:1px solid #e2e8f0;">
                            <i class="fas fa-bolt" style="color:#d97706;"></i> Atalhos Rápidos
                        </div>
                        <div style="display:flex; flex-direction:column; gap:10px; flex:1; justify-content:center;">
                            <button type="button" id="dash-btn-easy-demo" class="ws-btn-ui dash-btn-gold" style="width:100%; height:46px; padding:0 12px; justify-content:center; white-space:nowrap; font-size:0.8rem;">
                                <i class="fas fa-flask"></i> Explorar TCC Exemplo (0 API)
                            </button>
                            <button type="button" id="dash-btn-copy-pix" class="ws-btn-ui" style="width:100%; height:46px; padding:0 12px; justify-content:center; background:#1e3a8a; color:#ffffff; white-space:nowrap; font-size:0.8rem;">
                                <i class="fas fa-qrcode"></i> Solicitar Chave PIX
                            </button>
                            <a id="dash-btn-wa-direct" href="${directWaUrl}" target="_blank" rel="noopener noreferrer" class="ws-btn-ui" style="width:100%; height:46px; padding:0 12px; justify-content:center; background:#16a34a; color:#ffffff; text-decoration:none; white-space:nowrap; font-size:0.8rem;">
                                <i class="fab fa-whatsapp"></i> WhatsApp ${COMMERCIAL_CONFIG.whatsappDisplay}
                            </a>
                        </div>
                    </div>
                </div>
                <div id="dash-pix-copy-feedback" style="display:none; font-size:0.8rem; font-weight:700; color:#059669;"></div>

                <!-- Sistema de Desconto (-R$ 20,00 por Divulgação) -->
                <div id="dash-social-bonus-section" style="border-top:1px solid #e2e8f0; padding-top:18px; display:flex; flex-direction:column; gap:12px;">
                    <div>
                        <h4 style="color:#0a192f; font-size:1rem; font-weight:800;">Sistema de Desconto · Divulgação nas Redes (-${formatBrl(socialOff)})</h4>
                        <p style="font-size:0.78rem; color:#475569; margin-top:3px;">Escolha uma rede, copie o texto pronto, publique e envie o print da postagem. Aplicando -${formatBrl(socialOff)} sobre ${formatBrl(currentEffectiveBase)}, o Combo cai para <strong>${formatBrl(effectiveWithSocial)}</strong>.</p>
                    </div>
                    <div style="display:flex; gap:6px; flex-wrap:wrap; background:#f1f5f9; padding:6px; border-radius:10px;">
                        ${SOCIAL_MISSIONS.map((s) => {
                            const active = s.id === activeSocial.id;
                            return `
                                <button type="button" class="dash-social-tab" data-social-id="${s.id}" style="padding:8px 12px; border-radius:7px; border:none; background:${active ? '#0a192f' : 'transparent'}; color:${active ? '#ffffff' : '#334155'}; font-size:0.76rem; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:6px; white-space:nowrap; font-family:inherit;">
                                    <i class="${s.icon}"></i> ${s.name}
                                </button>
                            `;
                        }).join('')}
                    </div>
                    <div style="font-size:0.76rem; color:#334155; font-weight:600;">${this.escapeHtml(activeSocial.hint)}</div>
                    <textarea id="dash-social-post-text" readonly rows="3" style="width:100%; padding:10px 12px; border:1px solid #cbd5e1; border-radius:8px; background:#f8fafc; color:#0f172a; font-family:inherit; font-size:0.8rem; line-height:1.45; resize:none;">${this.escapeHtml(socialPostText)}</textarea>
                    <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
                        <button type="button" id="dash-btn-copy-social-post" class="ws-btn-ui dash-btn-navy" style="height:40px; white-space:nowrap;">
                            <i class="fas fa-copy"></i> Copiar Texto + Link (${activeSocial.name})
                        </button>
                        <a id="dash-btn-send-social-wa" href="${socialWaUrl}" target="_blank" rel="noopener noreferrer" class="ws-btn-ui btn-success" style="height:40px; text-decoration:none; white-space:nowrap;">
                            <i class="fab fa-whatsapp"></i> Enviar Print + Link (-${formatBrl(socialOff)})
                        </a>
                        <span id="dash-social-copy-fb" style="font-size:0.76rem; font-weight:700; color:#059669;"></span>
                    </div>
                </div>

                <!-- Código Voucher / Ativação -->
                <div id="dash-voucher-section" style="background:#fffbeb; border:1px solid #fcd34d; border-radius:12px; padding:14px 16px; display:flex; justify-content:space-between; align-items:center; gap:14px; flex-wrap:wrap;">
                    ${
                        auth.loggedIn
                            ? `<div>
                                <strong style="color:#92400e; font-size:0.9rem;"><i class="fas fa-key"></i> Ativar Código (Voucher / Cupom)</strong>
                                <div style="font-size:0.76rem; color:#78350f; margin-top:2px;">Cole o código enviado pelo atendimento para liberar seu Combo TCC completo.</div>
                               </div>
                               <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                                <input type="text" id="dash-voucher-input" class="ws-input" style="height:40px; width:210px; text-transform:uppercase;" placeholder="EX: ALFA-PRO-2026">
                                <button type="button" id="dash-btn-redeem-voucher" class="ws-btn-ui btn-success" style="height:40px; white-space:nowrap;">Ativar Código</button>
                               </div>
                               <div id="dash-voucher-feedback" style="width:100%; display:none; font-size:0.78rem; font-weight:700;"></div>`
                            : `<div style="font-size:0.8rem; color:#78350f; line-height:1.45;">
                                <strong style="color:#92400e;"><i class="fas fa-key"></i> Já recebeu seu código (Voucher) ou login pronto?</strong>
                                Entre pelo botão <em>"Entrar / Criar Conta"</em> no topo da página para ativar o voucher e salvar seu TCC na nuvem.
                               </div>`
                    }
                </div>

                <!-- Chat Real com Agente SILA -->
                <div style="background:#0f172a; border:1px solid #334155; border-radius:12px; padding:18px; color:#f8fafc; display:flex; flex-direction:column; gap:12px;">
                    <div>
                        <div style="font-size:0.92rem; font-weight:800; color:#f59e0b;"><i class="fas fa-comments"></i> Chat Agente SILA — Tire Dúvidas na Hora</div>
                        <div style="font-size:0.75rem; color:#94a3b8;">Pergunte sobre o Combo TCC, pagamento via PIX, desconto de divulgação ou ativação por voucher.</div>
                    </div>

                    <div id="sila-chat-thread" style="max-height:220px; overflow-y:auto; display:flex; flex-direction:column; gap:8px; padding-right:4px;">
                        ${this.silaMessages.map((msg) => `
                            <div style="align-self:${msg.sender === 'user' ? 'flex-end' : 'flex-start'}; max-width:90%; background:${msg.sender === 'user' ? '#1d4ed8' : '#1e293b'}; border:1px solid ${msg.sender === 'user' ? '#3b82f6' : '#334155'}; border-radius:10px; padding:10px 12px; font-size:0.78rem; line-height:1.45; color:#f8fafc;">
                                <div style="font-size:0.68rem; font-weight:700; color:${msg.sender === 'user' ? '#bfdbfe' : '#fbbf24'}; margin-bottom:2px;">${msg.sender === 'user' ? 'Você' : 'Agente SILA'}</div>
                                <div>${this.escapeHtml(msg.text)}</div>
                                ${msg.actions && msg.actions.length > 0 ? `
                                    <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:8px;">
                                        ${msg.actions.map((act) => `<button type="button" class="sila-chat-action" data-sila-action="${act.type}" style="padding:5px 10px; background:#0f172a; border:1px solid #475569; color:#f8fafc; border-radius:6px; cursor:pointer; font-size:0.72rem; font-weight:700; font-family:inherit; white-space:nowrap;">${this.escapeHtml(act.label)}</button>`).join('')}
                                    </div>
                                ` : ''}
                            </div>
                        `).join('')}
                    </div>

                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                        <button type="button" class="sila-quick-chip" data-q="Como faço para pagar o Combo TCC no PIX?" style="padding:6px 10px; background:#1e293b; border:1px solid #334155; color:#cbd5e1; border-radius:6px; cursor:pointer; font-size:0.72rem; font-weight:700; font-family:inherit;">Como pago no PIX?</button>
                        <button type="button" class="sila-quick-chip" data-q="Como ganho R$ 20 de desconto divulgando nas redes?" style="padding:6px 10px; background:#1e293b; border:1px solid #334155; color:#cbd5e1; border-radius:6px; cursor:pointer; font-size:0.72rem; font-weight:700; font-family:inherit;">Desconto de -R$ 20</button>
                        <button type="button" class="sila-quick-chip" data-q="Como ativo meu código Voucher?" style="padding:6px 10px; background:#1e293b; border:1px solid #334155; color:#cbd5e1; border-radius:6px; cursor:pointer; font-size:0.72rem; font-weight:700; font-family:inherit;">Ativar Voucher</button>
                    </div>

                    <form id="sila-chat-form" style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                        <input type="text" id="sila-chat-input" placeholder="Digite sua dúvida aqui..." maxlength="500" style="flex:1; min-width:200px; height:40px; padding:0 12px; border-radius:8px; border:1px solid #475569; background:#1e293b; color:#f8fafc; font-family:inherit; font-size:0.8rem;">
                        <button type="submit" id="sila-chat-send" ${this.silaChatLoading ? 'disabled' : ''} class="ws-btn-ui dash-btn-gold" style="height:40px; white-space:nowrap;">
                            ${this.silaChatLoading ? 'Respondendo...' : 'Perguntar ao SILA'}
                        </button>
                    </form>
                </div>
            </section>
        `;
    },

    renderSumarioGateTab(isSubscriber: boolean, isLoggedIn = false): string {
        return `
            <div class="dash-section-head">
                <span class="dash-bar"></span>
                <span>SUMÁRIO TCC · CRIAÇÃO &amp; AUDITORIA ABNT</span>
            </div>
            <div class="dash-grid" style="grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));">
                <div class="dash-tool-card">
                    <div class="dash-tool-icon"><i class="fas fa-flask"></i></div>
                    <div class="dash-tool-title">Explorar Sumário Exemplo (Grátis · 0 API)</div>
                    <div class="dash-tool-desc">
                        Abre um TCC modelo completo (0 API) com estrutura ABNT fixa (sem edição manual do Sumário) para você testar o Editor, salvamento e impressão PDF/DOCX. Aviso: o exemplo não possui completude nem citações reais.
                    </div>
                    <button type="button" id="dash-tab-sumario-explore-btn" class="ws-btn-ui dash-btn-accent" style="width:100%; justify-content:center; height:46px;">
                        <i class="fas fa-play"></i> Abrir Sumário no Modo Teste
                    </button>
                </div>

                <div class="dash-tool-card" style="border-color: ${isSubscriber ? 'var(--g-success)' : '#e2e8f0'};">
                    <div class="dash-tool-icon" style="background:#ecfdf5; color:#059669; border-color:#a7f3d0;"><i class="fas fa-list-ol"></i></div>
                    <div class="dash-tool-title">${isSubscriber ? 'Criar Meu Sumário TCC (IA Autônoma)' : isLoggedIn ? 'Combo TCC Aguardando Ativação' : 'Entrar para Criar Meu Sumário'}</div>
                    <div class="dash-tool-desc">
                        ${isSubscriber
                            ? 'Seu Combo TCC está ativo. Defina curso, tema e páginas na Fase 1; os agentes da IA geram e auditam tudo até a entrega integral na Fase 3.'
                            : isLoggedIn
                            ? 'Volte à aba Painel · Combo TCC para ativar seu voucher ou solicitar a chave PIX com desconto.'
                            : 'Entre com Google ou E-mail/Senha e ative o Combo TCC para gerar seu próprio TCC completo com IA real e salvar na nuvem.'}
                    </div>
                    <button type="button" id="dash-tab-sumario-real-btn" class="ws-btn-ui ${isSubscriber ? 'btn-success' : 'dash-btn-navy'}" style="width:100%; justify-content:center; height:46px;">
                        <i class="fas ${isSubscriber ? 'fa-arrow-right' : 'fa-user-check'}"></i> ${isSubscriber ? 'Ir para Criação do Sumário' : isLoggedIn ? 'Voltar ao Painel para Ativar' : 'Entrar / Criar Conta'}
                    </button>
                </div>
            </div>
        `;
    },

    renderEditorGateTab(isSubscriber: boolean, isLoggedIn = false): string {
        return `
            <div class="dash-section-head">
                <span class="dash-bar"></span>
                <span>EDITOR ALFA · REDAÇÃO &amp; EXPORTAÇÃO ABNT</span>
            </div>
            <div class="dash-grid" style="grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));">
                <div class="dash-tool-card">
                    <div class="dash-tool-icon"><i class="fas fa-flask"></i></div>
                    <div class="dash-tool-title">Testar Editor &amp; Impressão PDF/DOCX (Grátis · 0 API)</div>
                    <div class="dash-tool-desc">
                        Liberado para todos sem consumo de API: edite os textos de exemplo, salve localmente e imprima/exporte em PDF e DOCX no padrão ABNT. Aviso: este modelo é apenas ilustrativo e não possui completude acadêmica nem citações reais.
                    </div>
                    <button type="button" id="dash-tab-explore-btn" class="ws-btn-ui dash-btn-accent" style="width:100%; justify-content:center; height:46px;">
                        <i class="fas fa-play"></i> Abrir TCC Teste (Editar &amp; Imprimir)
                    </button>
                </div>

                <div class="dash-tool-card" style="border-color: ${isSubscriber ? 'var(--g-success)' : '#e2e8f0'};">
                    <div class="dash-tool-icon" style="background:#ecfdf5; color:#059669; border-color:#a7f3d0;"><i class="fas fa-unlock-keyhole"></i></div>
                    <div class="dash-tool-title">${isSubscriber ? 'Acesso Completo Liberado' : isLoggedIn ? 'Combo TCC Aguardando Ativação' : 'Entrar no Editor Assinante'}</div>
                    <div class="dash-tool-desc">
                        ${isSubscriber
                            ? 'Seu Combo TCC está ativo. Os agentes escritores geram o trabalho completo e, ao concluir, liberam revisões, páginas extras, Edithe e exportação após salvar.'
                            : isLoggedIn
                            ? 'Volte à aba Painel · Combo TCC para ativar seu voucher ou finalizar a ativação via PIX.'
                            : 'Entre com Google ou E-mail/Senha e ative o Combo TCC para gerar seu TCC completo com IA real e citações verificadas.'}
                    </div>
                    <button type="button" id="dash-tab-real-editor-btn" class="ws-btn-ui ${isSubscriber ? 'btn-success' : 'dash-btn-navy'}" style="width:100%; justify-content:center; height:46px;">
                        <i class="fas ${isSubscriber ? 'fa-arrow-right' : 'fa-user-check'}"></i> ${isSubscriber ? ( 'Abrir Editor TCC' ) : isLoggedIn ? 'Voltar ao Painel para Ativar' : 'Entrar / Criar Conta'}
                    </button>
                </div>
            </div>
        `;
    },

    buildAlfaWordPayload(app: any) {
        const state = app?.state || {};
        const editorContent: Record<string, string> = state.editorContent || {};
        const title = String(state.theme || '').trim() || 'TCC Editor Alfa';
        const course = String(state.course || '').trim() || 'Pesquisa Acadêmica';
        const font = String(state.docFont || '').trim() || 'Times New Roman';
        const pages = Number(state.pages || 20) || 20;

        const findSectionText = (heading: string): string => {
            if (editorContent[heading]) return editorContent[heading];
            const normTarget = heading.trim().toLowerCase();
            for (const [k, v] of Object.entries(editorContent)) {
                if (k.startsWith('meta_') || k.endsWith('_Author') || k.endsWith('_keywords')) continue;
                const nk = k.trim().toLowerCase();
                if (nk === normTarget || (normTarget === 'referências' && nk === 'referencias')) {
                    return v || '';
                }
            }
            return '';
        };

        const rawLines = String(state.sumario || '')
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean);

        const sectionsToRender = rawLines.length > 0
            ? rawLines
            : Object.keys(editorContent).filter(
                (k) => !k.startsWith('meta_') && !k.endsWith('_Author') && !k.endsWith('_keywords') && !k.startsWith('Resumo') && !k.startsWith('Abstract') && k !== 'Epígrafe' && k !== 'Dedicatória' && k !== 'Agradecimentos'
            );

        const parts: string[] = [];
        const resumo = findSectionText('Resumo (Vernáculo)');
        if (resumo) {
            parts.push('<h1>RESUMO</h1>');
            resumo.split(/\n{2,}|\n/).map((p) => p.trim()).filter(Boolean).forEach((p) => {
                parts.push(`<p>${this.escapeHtml(p)}</p>`);
            });
            const kw = editorContent['Resumo (Vernáculo)_keywords'];
            if (kw) {
                parts.push(`<p><strong>Palavras-chave:</strong> ${this.escapeHtml(kw)}</p>`);
            }
        }

        sectionsToRender.forEach((heading) => {
            const isSubchapter = /^\d+\.\d+/.test(heading);
            const tag = isSubchapter ? 'h2' : 'h1';
            parts.push(`<${tag}>${this.escapeHtml(heading)}</${tag}>`);

            const body = findSectionText(heading);
            const isRef = /^refer[eê]ncias$/i.test(heading);
            const paragraphs = body
                .split(/\n{2,}/)
                .map((p) => p.trim())
                .filter(Boolean);

            if (paragraphs.length === 0) {
                parts.push('<p><br></p>');
            } else {
                paragraphs.forEach((p) => {
                    parts.push(isRef ? `<p class="ref">${this.escapeHtml(p)}</p>` : `<p>${this.escapeHtml(p)}</p>`);
                });
            }
        });

        if (parts.length === 0) {
            parts.push(`<h1>1 INTRODUÇÃO</h1><p>${this.escapeHtml('Comece a redigir seu trabalho científico no Word ABNT.')}</p>`);
        }

        return {
            title,
            course,
            font,
            pages,
            obj: 3,
            html: parts.join('\n'),
            autoLoad: true,
            timestamp: Date.now(),
        };
    },

    applyWordReturnPayload(app: any, payloadOverride?: any): { updatedCount: number; matchedTitles: string[]; blocked?: boolean; reason?: string } {
        if (app?.demoMode) {
            return {
                updatedCount: 0,
                matchedTitles: [],
                blocked: true,
                reason: 'Modo Exemplo ativo: para gravar alterações do Word ABNT no projeto real, acesse com sua conta assinante.'
            };
        }

        let payload = payloadOverride;
        if (!payload && typeof localStorage !== 'undefined') {
            try {
                const raw = localStorage.getItem('alfa_word_return_payload');
                payload = raw ? JSON.parse(raw) : null;
            } catch {
                payload = null;
            }
        }

        const sections: Record<string, string> = payload?.sections && typeof payload.sections === 'object'
            ? payload.sections
            : {};
        const entries = Object.entries(sections).filter(([, txt]) => typeof txt === 'string' && txt.trim().length > 0);

        if (entries.length === 0) {
            return {
                updatedCount: 0,
                matchedTitles: [],
                reason: 'Nenhuma seção editada encontrada no Word ABNT. Edite um capítulo ou clique em "⇄ Enviar p/ TCC" dentro do editor.'
            };
        }

        if (!app.state.editorContent || typeof app.state.editorContent !== 'object') {
            app.state.editorContent = {};
        }

        const normalizeKey = (s: string) =>
            String(s || '')
                .trim()
                .replace(/\s+/g, ' ')
                .toLowerCase();

        const summaryLines = String(app.state.sumario || '')
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean);

        const knownKeys = Array.from(new Set([...summaryLines, ...Object.keys(app.state.editorContent)]));
        const normalizedKnownMap = new Map<string, string>();
        knownKeys.forEach((k) => {
            if (!k.startsWith('meta_')) normalizedKnownMap.set(normalizeKey(k), k);
        });
        if (!normalizedKnownMap.has('referências') && normalizedKnownMap.has('referencias')) {
            normalizedKnownMap.set('referências', normalizedKnownMap.get('referencias')!);
        }

        const matchedTitles: string[] = [];
        entries.forEach(([heading, content]) => {
            const normH = normalizeKey(heading);
            if (normH === 'resumo') {
                app.state.editorContent['Resumo (Vernáculo)'] = content.trim();
                matchedTitles.push('Resumo (Vernáculo)');
                return;
            }
            const targetKey = normalizedKnownMap.get(normH);
            if (targetKey) {
                app.state.editorContent[targetKey] = content.trim();
                matchedTitles.push(targetKey);
            } else if (entries.length === 1 && app.state.currentSection) {
                app.state.editorContent[app.state.currentSection] = content.trim();
                matchedTitles.push(app.state.currentSection);
            } else {
                app.state.editorContent[heading.trim()] = content.trim();
                matchedTitles.push(heading.trim());
            }
        });

        app.save?.();
        app.update?.();

        return {
            updatedCount: matchedTitles.length,
            matchedTitles,
        };
    },

    updateWordBridgeFeedbackDom(message: string, tone: 'info' | 'ok' | 'warn' = 'info') {
        this.wordBridgeStatus = message;
        this.wordBridgeTone = tone;
        if (this.wordToastTimerId) {
            clearTimeout(this.wordToastTimerId);
            this.wordToastTimerId = null;
        }
        const hubStatus = document.getElementById('fab-word-status');
        if (hubStatus) {
            hubStatus.className = `alfa-hub-status ${tone === 'ok' ? 'is-ok' : tone === 'warn' ? 'is-warn' : ''}`.trim();
            hubStatus.textContent = message || 'Ponte local SILA ativa · 0 tokens de API.';
        }
        const el = document.getElementById('word-bridge-feedback');
        if (!el) return;
        el.style.display = message ? 'flex' : 'none';
        el.className = `dash-word-feedback is-${tone}`;
        el.innerHTML = `<i class="fas ${tone === 'ok' ? 'fa-circle-check' : tone === 'warn' ? 'fa-triangle-exclamation' : 'fa-circle-info'}"></i><span>${this.escapeHtml(message)}</span>`;
        if (message) {
            const t = setTimeout(() => {
                const target = document.getElementById('word-bridge-feedback');
                if (target) target.style.display = 'none';
            }, 5500);
            (t as any)?.unref?.();
            this.wordToastTimerId = t;
        }
    },

    pushCurrentWorkToWord(app: any) {
        const payload = this.buildAlfaWordPayload(app);
        try {
            localStorage.setItem('alfa_word_pending_payload', JSON.stringify(payload));
        } catch {}

        const frame = document.getElementById('word-abnt-iframe') as HTMLIFrameElement | null;
        if (frame?.contentWindow && typeof window !== 'undefined') {
            try {
                frame.contentWindow.postMessage(
                    { source: 'editor-alfa', type: 'ALFA_TO_WORD', payload },
                    window.location.origin
                );
            } catch {}
        }
        if (this.wordSilaChannel) {
            try {
                this.wordSilaChannel.postMessage({ type: 'ALFA_TO_WORD', payload });
            } catch {}
        }

        const sectionCount = (payload.html.match(/<h[12]>/g) || []).length;
        this.updateWordBridgeFeedbackDom(
            `TCC "${payload.title}" enviado para o Word ABNT (${sectionCount} seção(ões), 0 tokens de API).`,
            'ok'
        );
    },

    pullWordChangesToAlfa(app: any, payloadOverride?: any) {
        const result = this.applyWordReturnPayload(app, payloadOverride);
        if (result.blocked) {
            this.updateWordBridgeFeedbackDom(result.reason || 'Ação bloqueada no Modo Exemplo.', 'warn');
            return;
        }
        if (result.updatedCount === 0) {
            this.updateWordBridgeFeedbackDom(result.reason || 'Nenhuma alteração encontrada para aplicar.', 'warn');
            return;
        }
        this.updateWordBridgeFeedbackDom(
            `${result.updatedCount} seção(ões) atualizada(s) no Editor Alfa (${result.matchedTitles.slice(0, 3).join(', ')}${result.matchedTitles.length > 3 ? '...' : ''}).`,
            'ok'
        );
    },

    requestAndPullWordChanges(app: any) {
        if (app?.demoMode) {
            this.pullWordChangesToAlfa(app);
            return;
        }
        const frame = document.getElementById('word-abnt-iframe') as HTMLIFrameElement | null;
        if (frame?.contentWindow && typeof window !== 'undefined') {
            try {
                frame.contentWindow.postMessage(
                    { source: 'editor-alfa', type: 'REQUEST_WORD_EXPORT' },
                    window.location.origin
                );
            } catch {}
        }
        setTimeout(() => {
            this.pullWordChangesToAlfa(app);
        }, 90);
    },

    renderWordAbntTab(app: any, _isSubscriber: boolean): string {
        const isDemo = Boolean(app?.demoMode);
        const srcUrl = `/tools/word-abnt.html?embed=1${isDemo ? '&demo=1' : ''}`;
        const statusMsg = this.wordBridgeStatus;
        const statusTone = this.wordBridgeTone || 'info';

        return `
            <div class="dash-word-shell">
                <div id="word-bridge-feedback" class="dash-word-feedback is-${statusTone}" style="display:${statusMsg ? 'flex' : 'none'};">
                    <i class="fas ${statusTone === 'ok' ? 'fa-circle-check' : statusTone === 'warn' ? 'fa-triangle-exclamation' : 'fa-circle-info'}"></i>
                    <span>${this.escapeHtml(statusMsg)}</span>
                </div>

                <div class="dash-word-frame-wrap">
                    <iframe
                        id="word-abnt-iframe"
                        class="dash-word-frame"
                        src="${srcUrl}"
                        title="Word ABNT Integrado — Grupo Letra Alfa"
                        allow="clipboard-read; clipboard-write"
                    ></iframe>
                </div>
            </div>
        `;
    },

    updatePlanilhaBridgeFeedbackDom(message: string, tone: 'info' | 'ok' | 'warn' = 'info') {
        const hubStatus = document.getElementById('fab-planilha-status');
        if (hubStatus) {
            hubStatus.className = `alfa-hub-status ${tone === 'ok' ? 'is-ok' : tone === 'warn' ? 'is-warn' : ''}`.trim();
            hubStatus.textContent = message || 'Planilha, Tabelas e Gráficos ABNT integrados · 0 tokens.';
        }
        const el = document.getElementById('planilha-bridge-feedback');
        if (!el) return;
        el.style.display = message ? 'flex' : 'none';
        el.className = `dash-word-feedback is-${tone}`;
        el.innerHTML = `<i class="fas ${tone === 'ok' ? 'fa-circle-check' : tone === 'warn' ? 'fa-triangle-exclamation' : 'fa-circle-info'}"></i><span>${this.escapeHtml(message)}</span>`;
        if (message) {
            setTimeout(() => {
                const target = document.getElementById('planilha-bridge-feedback');
                if (target) target.style.display = 'none';
            }, 5000);
        }
    },

    insertPlanilhaBlockIntoAlfa(app: any, payload: any) {
        if (app?.demoMode) {
            this.updatePlanilhaBridgeFeedbackDom('Modo Exemplo: alterações não são gravadas no projeto real.', 'warn');
            return false;
        }
        const summary = String(payload?.plainSummary || payload?.title || '').trim();
        if (!summary) {
            this.updatePlanilhaBridgeFeedbackDom('Nenhum conteúdo estruturado para inserir.', 'warn');
            return false;
        }
        if (!app.state.editorContent || typeof app.state.editorContent !== 'object') {
            app.state.editorContent = {};
        }
        const curSec = String(app.state.currentSection || '').trim();
        const nonTextual = new Set(['Capa', 'Folha de Rosto', 'Ficha Catalográfica', 'Folha de Aprovação', 'Autores', 'Sumário']);
        let targetSec = curSec && !nonTextual.has(curSec) ? curSec : '';
        if (!targetSec) {
            const firstChapter = String(app.state.sumario || '')
                .split(/\r?\n/)
                .map(s => s.trim())
                .find(Boolean);
            targetSec = firstChapter || '1 INTRODUÇÃO';
        }
        const prev = String(app.state.editorContent[targetSec] || '').trim();
        app.state.editorContent[targetSec] = prev ? `${prev}\n\n${summary}` : summary;
        app.state.currentSection = targetSec;
        app.save?.();
        app.update?.();
        this.updatePlanilhaBridgeFeedbackDom(
            `Bloco "${String(payload?.title || 'ABNT').slice(0, 34)}" inserido na seção "${targetSec}".`,
            'ok'
        );
        return true;
    },

    renderPlanilhaProTab(app: any, _isSubscriber: boolean): string {
        const auth = this.getAuthSummary();
        const isDemo = Boolean(app?.demoMode);
        const srcUrl = `/tools/planilha-pro.html?embed=1${isDemo ? '&demo=1' : ''}&auth=${auth.loggedIn ? '1' : '0'}`;
        return `
            <div class="dash-word-shell">
                <div id="planilha-bridge-feedback" class="dash-word-feedback is-info" style="display:none;"></div>
                <div class="dash-word-frame-wrap">
                    <iframe
                        id="planilha-pro-iframe"
                        class="dash-word-frame"
                        src="${srcUrl}"
                        title="Planilha Pro, Tabelas e Gráficos ABNT — Grupo Letra Alfa"
                        allow="clipboard-read; clipboard-write"
                    ></iframe>
                </div>
            </div>
        `;
    },

    updateSlidesBridgeFeedbackDom(message: string, tone: 'info' | 'ok' | 'warn' = 'info') {
        const hubStatus = document.getElementById('fab-slides-status');
        if (hubStatus) {
            hubStatus.className = `alfa-hub-status ${tone === 'ok' ? 'is-ok' : tone === 'warn' ? 'is-warn' : ''}`.trim();
            hubStatus.textContent = message || 'Slides 16:9 · Avulso ou Integrado ao Alfa · 0 tokens.';
        }
        const el = document.getElementById('slides-bridge-feedback');
        if (!el) return;
        el.style.display = message ? 'flex' : 'none';
        el.className = `dash-word-feedback is-${tone}`;
        el.innerHTML = `<i class="fas ${tone === 'ok' ? 'fa-circle-check' : tone === 'warn' ? 'fa-triangle-exclamation' : 'fa-circle-info'}"></i><span>${this.escapeHtml(message)}</span>`;
        if (message) {
            setTimeout(() => {
                const target = document.getElementById('slides-bridge-feedback');
                if (target) target.style.display = 'none';
            }, 5000);
        }
    },

    buildAlfaSlidesPayload(app: any) {
        const state = app?.state || {};
        const ec: Record<string, string> = state.editorContent || {};
        const title = String(ec.meta_title || state.theme || 'Trabalho de Conclusão de Curso').trim();
        const subtitle = String(ec.meta_subtitle || '').trim();
        const author = String(ec.meta_student || 'Pesquisador(a)').trim();
        const institution = String(ec.meta_institution || 'Instituição de Ensino Superior').trim();
        const course = String(state.course || 'Pesquisa Acadêmica').trim();
        const city = String(ec.meta_city || '').trim();
        const year = String(ec.meta_year || new Date().getFullYear()).trim();
        const advisor = String(ec.meta_board_1 || 'Orientador(a)').trim();

        const rawLines = String(state.sumario || '')
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean);
        const chapterKeys = rawLines.length > 0
            ? rawLines.filter((h) => !/^\d+\.\d+\.\d+/.test(h))
            : Object.keys(ec).filter((k) => !k.startsWith('meta_') && !k.endsWith('_Author') && !k.endsWith('_keywords'));

        const chapters = chapterKeys.map((heading) => {
            const norm = heading.trim().toLowerCase();
            let text = ec[heading] || '';
            if (!text) {
                for (const [k, v] of Object.entries(ec)) {
                    if (k.trim().toLowerCase() === norm || (norm === 'referências' && k.trim().toLowerCase() === 'referencias')) {
                        text = v || '';
                        break;
                    }
                }
            }
            return { heading, text };
        });

        const payload = { title, subtitle, author, institution, course, city, year, advisor, chapters, timestamp: Date.now() };
        try { localStorage.setItem('alfa_sila_project_snapshot', JSON.stringify(payload)); } catch {}
        return payload;
    },

    pushCurrentWorkToSlides(app: any) {
        const payload = this.buildAlfaSlidesPayload(app);
        const frame = document.getElementById('slides-abnt-iframe') as HTMLIFrameElement | null;
        if (frame?.contentWindow && typeof window !== 'undefined') {
            try {
                frame.contentWindow.postMessage({ source: 'editor-alfa', type: 'ALFA_TO_SLIDES', payload }, window.location.origin);
            } catch {}
        }
        if (this.wordSilaChannel) {
            try { this.wordSilaChannel.postMessage({ type: 'ALFA_TO_SLIDES', payload }); } catch {}
        }
        this.updateSlidesBridgeFeedbackDom(`Roteiro de defesa gerado a partir do TCC "${payload.title}" (${payload.chapters.length} seção(ões)).`, 'ok');
    },

    renderSlidesAbntTab(app: any, _isSubscriber: boolean): string {
        const isDemo = Boolean(app?.demoMode);
        this.buildAlfaSlidesPayload(app);
        const srcUrl = `/tools/slides-abnt.html?embed=1${isDemo ? '&demo=1' : ''}`;
        return `
            <div class="dash-word-shell">
                <div id="slides-bridge-feedback" class="dash-word-feedback is-info" style="display:none;"></div>
                <div class="dash-word-frame-wrap">
                    <iframe
                        id="slides-abnt-iframe"
                        class="dash-word-frame"
                        src="${srcUrl}"
                        title="Slides TCC e Apresentação de Banca — Grupo Letra Alfa"
                        allow="clipboard-read; clipboard-write; fullscreen"
                    ></iframe>
                </div>
            </div>
        `;
    },

    updateLatexBridgeFeedbackDom(message: string, tone: 'info' | 'ok' | 'warn' = 'info') {
        const hubStatus = document.getElementById('fab-latex-status');
        if (hubStatus) {
            hubStatus.className = `alfa-hub-status ${tone === 'ok' ? 'is-ok' : tone === 'warn' ? 'is-warn' : ''}`.trim();
            hubStatus.textContent = message || 'LaTeX & Equações ABNT · Avulso ou Integrado · 0 tokens.';
        }
        const el = document.getElementById('latex-bridge-feedback');
        if (!el) return;
        el.style.display = message ? 'flex' : 'none';
        el.className = `dash-word-feedback is-${tone}`;
        el.innerHTML = `<i class="fas ${tone === 'ok' ? 'fa-circle-check' : tone === 'warn' ? 'fa-triangle-exclamation' : 'fa-circle-info'}"></i><span>${this.escapeHtml(message)}</span>`;
        if (message) {
            setTimeout(() => {
                const target = document.getElementById('latex-bridge-feedback');
                if (target) target.style.display = 'none';
            }, 5000);
        }
    },

    pushCurrentWorkToLatex(app: any) {
        const payload = this.buildAlfaSlidesPayload(app);
        const frame = document.getElementById('latex-abnt-iframe') as HTMLIFrameElement | null;
        if (frame?.contentWindow && typeof window !== 'undefined') {
            try {
                frame.contentWindow.postMessage({ source: 'editor-alfa', type: 'ALFA_TO_LATEX', payload }, window.location.origin);
            } catch {}
        }
        if (this.wordSilaChannel) {
            try { this.wordSilaChannel.postMessage({ type: 'ALFA_TO_LATEX', payload }); } catch {}
        }
        this.updateLatexBridgeFeedbackDom(`TCC "${payload.title}" convertido para LaTeX .tex (${payload.chapters.length} seção(ões)).`, 'ok');
    },

    renderLatexAbntTab(app: any, _isSubscriber: boolean): string {
        const isDemo = Boolean(app?.demoMode);
        this.buildAlfaSlidesPayload(app);
        const srcUrl = `/tools/latex-abnt.html?embed=1${isDemo ? '&demo=1' : ''}`;
        return `
            <div class="dash-word-shell">
                <div id="latex-bridge-feedback" class="dash-word-feedback is-info" style="display:none;"></div>
                <div class="dash-word-frame-wrap">
                    <iframe
                        id="latex-abnt-iframe"
                        class="dash-word-frame"
                        src="${srcUrl}"
                        title="LaTeX ABNT & Editor de Equações — Grupo Letra Alfa"
                        allow="clipboard-read; clipboard-write"
                    ></iframe>
                </div>
            </div>
        `;
    },

    renderRecursosTab(): string {
        const leadsCount = this.getMarketingLeadsCount();
        return `
            <div class="dash-hero" style="padding:38px 44px; grid-template-columns: 1fr; text-align:center;">
                <div style="max-width:740px; margin:0 auto;">
                    <span class="dash-hero-kicker"><i class="fas fa-rocket"></i> VISÃO PREMIUM · GRUPO LETRA ALFA</span>
                    <h1 class="dash-hero-title" style="font-size:2.1rem; margin-bottom:12px;">O Futuro da <span>Escrita Acadêmica</span></h1>
                    <p class="dash-hero-desc" style="margin-bottom:0;">Apresentamos o mapa completo de recursos do ecossistema Letra Alfa: uma suíte desenhada para acompanhar da pesquisa à defesa.</p>
                </div>
            </div>

            ${MODULES_CATALOG.map(mod => `
                <div class="dash-module-block">
                    <div class="dash-module-title">
                        <i class="fas ${mod.icon}" style="color:${mod.color};"></i>
                        <span>${mod.title}</span>
                    </div>
                    <div class="dash-module-grid">
                        ${mod.items.map(item => `
                            <div class="dash-feature-card">
                                <div class="dash-feature-name">${item.name}</div>
                                <div class="dash-feature-desc">${item.desc}</div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `).join('')}

            <div class="dash-lead-box" id="dash-lead-capture">
                <div class="dash-lead-copy">
                    <span class="dash-badge soon" style="margin-bottom:12px;">CAPTAÇÃO VIP · 50% OFF VITALÍCIO</span>
                    <h3>Seja o Primeiro a Saber!</h3>
                    <p>Cadastre-se em nossa lista de lançamento e garanta um <strong>desconto vitalício de 50%</strong> na assinatura dos módulos avançados do Grupo Letra Alfa. Não perca essa oportunidade!</p>
                    ${leadsCount > 0 ? `<div class="dash-lead-counter"><i class="fas fa-check-circle"></i> ${leadsCount} cadastro(s) registrado(s) neste navegador.</div>` : ''}
                </div>
                <form id="form-marketing-vip" class="dash-lead-form">
                    <input type="text" id="vip-name" class="ws-input dash-lead-input" placeholder="Seu nome completo *" required>
                    <input type="email" id="vip-email" class="ws-input dash-lead-input" placeholder="Seu melhor e-mail *" required>
                    <input type="text" id="vip-phone" class="ws-input dash-lead-input" placeholder="Telefone / WhatsApp *" required>
                    <input type="text" id="vip-course" class="ws-input dash-lead-input" placeholder="Seu curso *" required>
                    <input type="text" id="vip-institution" class="ws-input dash-lead-input" placeholder="Sua instituição (Opcional)">
                    <button type="submit" class="ws-btn-ui dash-btn-navy" style="height:48px; justify-content:center; font-size:0.86rem;">
                        <i class="fas fa-bolt" style="color:var(--g-gold);"></i> Quero meu Desconto!
                    </button>
                    <div id="vip-form-feedback" class="dash-form-feedback" style="display:none;"></div>
                </form>
            </div>
        `;
    },

    renderFaqTab(_app: any): string {
        return FaqCatalogUI.renderFaqView(this.faqState, {
            messages: this.silaMessages,
            loading: this.silaChatLoading,
        });
    },

    renderParceriasTab(): string {
        return `
            <div style="text-align:center; max-width:720px; margin:0 auto 10px auto;">
                <h2 style="font-size:2.1rem; font-weight:900; color:#0a192f; margin-bottom:12px;">Junte-se a Nós</h2>
                <p style="color:#64748b; font-size:0.98rem; line-height:1.6;">
                    Acreditamos no poder da colaboração para transformar a educação. Explore nossas oportunidades de parceria e faça parte do crescimento do Grupo Letra Alfa.
                </p>
            </div>

            <div class="dash-partner-grid">
                <div class="dash-partner-card dash-partner-card--gold">
                    <div class="dash-partner-head">
                        <i class="fas fa-handshake" style="color:#f59e0b;"></i>
                        <h3>Seja um Afiliado</h3>
                    </div>
                    <p>Você é criador de conteúdo, educador ou tem um público interessado em produção acadêmica? Junte-se ao nosso programa de afiliados e ganhe comissões por cada novo cliente indicado.</p>
                    <ul class="dash-partner-list">
                        <li><i class="fas fa-check-circle"></i> Comissões atrativas e recorrentes.</li>
                        <li><i class="fas fa-check-circle"></i> Acesso a materiais de marketing exclusivos.</li>
                        <li><i class="fas fa-check-circle"></i> Painel de acompanhamento em tempo real.</li>
                    </ul>
                    <button type="button" id="btn-partner-affiliate" class="ws-btn-ui dash-btn-navy" style="width:100%; height:48px; justify-content:center; margin-top:auto;">
                        Quero ser Afiliado!
                    </button>
                </div>

                <div class="dash-partner-card dash-partner-card--navy">
                    <div class="dash-partner-head">
                        <i class="fas fa-briefcase" style="color:#0a192f;"></i>
                        <h3>Trabalhe Conosco</h3>
                    </div>
                    <p>Estamos sempre em busca de talentos apaixonados por educação e tecnologia para se juntarem à nossa equipe. Se você é especialista acadêmico, revisor ou desenvolvedor, queremos conhecer você.</p>
                    <ul class="dash-partner-list">
                        <li><i class="fas fa-check-circle"></i> Ambiente de trabalho inovador e flexível.</li>
                        <li><i class="fas fa-check-circle"></i> Oportunidades de crescimento e aprendizado.</li>
                        <li><i class="fas fa-check-circle"></i> Faça parte de um projeto com impacto real.</li>
                    </ul>
                    <button type="button" id="btn-partner-careers" class="ws-btn-ui dash-btn-navy" style="width:100%; height:48px; justify-content:center; margin-top:auto;">
                        Cadastrar para Vagas
                    </button>
                </div>
            </div>
        `;
    },

    bindDashboardEvents(app: any, root: HTMLElement, isSubscriber: boolean) {
        root.querySelectorAll<HTMLElement>('[data-portal-tab]').forEach(btn => {
            btn.onclick = () => {
                const targetTab = btn.getAttribute('data-portal-tab') as PortalTab;
                if (!targetTab) return;
                if (targetTab === 'sumario' && (isSubscriber || app.demoMode)) {
                    if (isSubscriber) app.enterSubscriberWorkspace('home');
                    else app.switchView('home');
                    return;
                }
                if (targetTab === 'editor' && (isSubscriber || app.demoMode)) {
                    const targetView = app.state?.sumario ? 'step2' : 'home';
                    if (isSubscriber) app.enterSubscriberWorkspace(targetView);
                    else app.switchView(targetView);
                    return;
                }
                app.portalTab = (targetTab === 'painel' || targetTab === 'sumario' || targetTab === 'editor') ? targetTab : 'painel';
                this.renderDashboard(app);
            };
        });

        root.querySelectorAll<HTMLElement>('[data-go-tab]').forEach(el => {
            el.onclick = () => {
                const targetTab = el.getAttribute('data-go-tab') as PortalTab;
                if (!targetTab) return;
                app.portalTab = (targetTab === 'painel' || targetTab === 'sumario' || targetTab === 'editor') ? targetTab : 'painel';
                this.renderDashboard(app);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            };
        });

        const triggerExplore = () => app.enterDemoExampleMode('home');
        const triggerExploreEditor = () => app.enterDemoExampleMode('step2');
        const explore1 = document.getElementById('dash-btn-explore');
        const explore2 = document.getElementById('dash-btn-explore-2');
        const explore3 = document.getElementById('dash-tab-explore-btn');
        const exploreSumario = document.getElementById('dash-tab-sumario-explore-btn');
        const exploreEasy = document.getElementById('dash-btn-easy-demo');
        if (explore1) explore1.onclick = triggerExplore;
        if (explore2) explore2.onclick = triggerExplore;
        if (explore3) explore3.onclick = triggerExploreEditor;
        if (exploreSumario) exploreSumario.onclick = triggerExplore;
        if (exploreEasy) exploreEasy.onclick = triggerExplore;

        const openLoginBtn = document.getElementById('dash-btn-open-login');
        if (openLoginBtn) openLoginBtn.onclick = () => app.openLoginModal();
        const voucherLoginBtn = document.getElementById('dash-btn-voucher-login');
        if (voucherLoginBtn) voucherLoginBtn.onclick = () => app.openLoginModal();

        if (this.offerIntervalId) {
            clearInterval(this.offerIntervalId);
            this.offerIntervalId = null;
        }
        const countdownEl = document.getElementById('dash-offer-countdown');
        if (countdownEl) {
            this.offerIntervalId = setInterval(() => {
                const target = document.getElementById('dash-offer-countdown');
                if (!target) {
                    clearInterval(this.offerIntervalId);
                    this.offerIntervalId = null;
                    return;
                }
                const nextOffer = getOfferCountdown();
                const liveCombo = CommercialClient.getConfig().combos.find((c) => c.active) || CommercialClient.getConfig().combos[0];
                target.textContent = nextOffer.isWithin24h
                    ? `Oferta 24h ativa: ${nextOffer.formattedHms}`
                    : `Combo TCC: ${formatBrl(liveCombo?.comboPriceBrl ?? COMMERCIAL_CONFIG.priceNormalBrl)}`;
            }, 1000);
        }

        const copyPixAction = async () => {
            const fb = document.getElementById('dash-pix-copy-feedback');
            const currentOffer = getOfferCountdown();
            const pixWaUrl = buildWhatsAppUrl(
                `Olá! Gostaria de solicitar os dados do PIX (${formatBrl(currentOffer.activeBasePrice)}) para liberar meu Combo TCC no Editor Alfa.`
            );
            try {
                window.open?.(pixWaUrl, '_blank', 'noopener,noreferrer');
            } catch {}
            if (fb) {
                fb.style.display = 'block';
                fb.innerText = `Solicite a chave PIX pelo WhatsApp ${COMMERCIAL_CONFIG.whatsappDisplay} e envie o comprovante por lá para liberação imediata.`;
            }
        };
        const btnCopyPix = document.getElementById('dash-btn-copy-pix');
        if (btnCopyPix) btnCopyPix.onclick = () => { void copyPixAction(); };
        const btnComboPix = document.getElementById('dash-btn-combo-pix');
        if (btnComboPix) btnComboPix.onclick = () => { void copyPixAction(); };
        const btnScrollSocial = document.getElementById('dash-btn-scroll-social');
        if (btnScrollSocial) {
            btnScrollSocial.onclick = () => {
                document.getElementById('dash-social-bonus-section')?.scrollIntoView({ behavior: 'smooth' });
            };
        }

        root.querySelectorAll<HTMLButtonElement>('.dash-social-tab').forEach((btn) => {
            btn.onclick = () => {
                const sid = btn.getAttribute('data-social-id') as SocialMissionSpec['id'] | null;
                if (!sid) return;
                this.selectedSocialId = sid;
                this.renderDashboard(app);
            };
        });

        const btnCopySocial = document.getElementById('dash-btn-copy-social-post');
        if (btnCopySocial) {
            btnCopySocial.onclick = async () => {
                const ta = document.getElementById('dash-social-post-text') as HTMLTextAreaElement | null;
                const fb = document.getElementById('dash-social-copy-fb');
                const txt = ta?.value || '';
                if (!txt) return;
                try {
                    await navigator.clipboard.writeText(txt);
                    if (fb) fb.innerText = 'Texto + link copiados! Agora publique na rede e envie o print no WhatsApp.';
                } catch {
                    ta?.select();
                    if (fb) fb.innerText = 'Texto selecionado acima — copie com Ctrl+C e publique!';
                }
            };
        }

        const goEditorCard = document.getElementById('dash-card-go-editor');
        if (goEditorCard) {
            goEditorCard.onclick = () => {
                app.portalTab = 'editor';
                this.renderDashboard(app);
            };
        }

        const realSumarioBtn = document.getElementById('dash-tab-sumario-real-btn');
        if (realSumarioBtn) {
            realSumarioBtn.onclick = () => {
                if (isSubscriber) app.enterSubscriberWorkspace('home');
                else if (AuthClient.isLoggedIn()) {
                    app.portalTab = 'painel';
                    this.renderDashboard(app);
                } else {
                    app.openLoginModal();
                }
            };
        }

        const realEditorBtn = document.getElementById('dash-tab-real-editor-btn');
        if (realEditorBtn) {
            realEditorBtn.onclick = () => {
                if (isSubscriber) app.enterSubscriberWorkspace(app.state?.sumario ? 'step2' : 'home');
                else if (AuthClient.isLoggedIn()) {
                    app.portalTab = 'painel';
                    this.renderDashboard(app);
                } else {
                    app.openLoginModal();
                }
            };
        }

        const hubSummaryBtn = document.getElementById('dash-hub-go-summary');
        const adminLoadTestBtn = document.getElementById('dash-btn-admin-load-test-tcc');
        const hubSummaryCard = document.getElementById('hub-card-summary');
        const hubEditorCard = document.getElementById('hub-card-editor');
        if (adminLoadTestBtn) adminLoadTestBtn.onclick = () => app.loadAdminEditableTestProject?.('step2');
        if (hubSummaryBtn) hubSummaryBtn.onclick = () => app.enterSubscriberWorkspace('home');
        if (hubSummaryCard) {
            hubSummaryCard.onclick = () => {
                if (!isSubscriber) {
                    app.enterDemoExampleMode();
                    return;
                }
                app.enterSubscriberWorkspace('home');
            };
        }
        if (hubEditorCard) {
            hubEditorCard.onclick = () => {
                if (!isSubscriber) {
                    app.showDemoBlockedModal('Ative seu Combo TCC com um voucher ou solicitação via PIX para editar e exportar projetos reais.');
                    return;
                }
                if (!app.state.sumario) app.enterSubscriberWorkspace('home');
                else app.enterSubscriberWorkspace('step2');
            };
        }

        const changePassBtn = document.getElementById('dash-hub-change-password');
        if (changePassBtn) changePassBtn.onclick = () => app.openLoginModal('change_password');

        const logoutBtn = document.getElementById('dash-hub-logout');
        if (logoutBtn) logoutBtn.onclick = () => app.logoutMockUser();

        const btnRedeem = document.getElementById('dash-btn-redeem-voucher');
        if (btnRedeem) {
            btnRedeem.onclick = async () => {
                const inp = document.getElementById('dash-voucher-input') as HTMLInputElement | null;
                const fb = document.getElementById('dash-voucher-feedback');
                const code = inp?.value?.trim() || '';
                if (!code) return;
                try {
                    await AuthClient.redeemVoucher(code);
                    if (fb) {
                        fb.style.display = 'block';
                        fb.style.color = '#059669';
                        fb.innerText = 'Plano ativado com sucesso!';
                    }
                    this.renderDashboard(app);
                } catch (err: any) {
                    if (fb) {
                        fb.style.display = 'block';
                        fb.style.color = '#dc2626';
                        fb.innerText = String(err?.message || err);
                    }
                }
            };
        }

        const refreshCloud = async () => {
            if (!AuthClient.isLoggedIn() || this.cloudProjectsLoading) return;
            this.cloudProjectsLoading = true;
            this.renderDashboard(app);
            try {
                this.cloudProjects = await CloudProjectsClient.listProjects();
                this.cloudProjectsMessage = '';
            } catch (err: any) {
                this.cloudProjectsMessage = String(err?.message || err);
            } finally {
                this.cloudProjectsLoading = false;
                this.renderDashboard(app);
            }
        };

        const btnCloudRefresh = document.getElementById('dash-btn-cloud-refresh');
        if (btnCloudRefresh) btnCloudRefresh.onclick = () => { void refreshCloud(); };

        const btnCloudSaveNow = document.getElementById('dash-btn-cloud-save-now');
        if (btnCloudSaveNow) {
            btnCloudSaveNow.onclick = async () => {
                const saved = await CloudProjectsClient.saveProject(app.state);
                if (saved) {
                    this.cloudProjectsMessage = `Projeto "${saved.title}" salvo na nuvem!`;
                    await refreshCloud();
                } else {
                    this.cloudProjectsMessage = 'Não foi possível salvar na nuvem neste momento.';
                    this.renderDashboard(app);
                }
            };
        }

        root.querySelectorAll<HTMLButtonElement>('.dash-cloud-open').forEach((btn) => {
            btn.onclick = async () => {
                const id = btn.getAttribute('data-proj-id');
                if (!id) return;
                try {
                    const loaded = await CloudProjectsClient.loadProject(id);
                    app.loadFromLibrary({ data: loaded.state });
                    this.cloudProjectsMessage = `Projeto "${loaded.title}" carregado da nuvem.`;
                    app.enterSubscriberWorkspace(loaded.state?.sumario ? 'step2' : 'home');
                } catch (err: any) {
                    this.cloudProjectsMessage = String(err?.message || err);
                    this.renderDashboard(app);
                }
            };
        });

        root.querySelectorAll<HTMLButtonElement>('.dash-cloud-del').forEach((btn) => {
            btn.onclick = async () => {
                const id = btn.getAttribute('data-proj-id');
                if (!id) return;
                try {
                    await CloudProjectsClient.deleteProject(id);
                    this.cloudProjectsMessage = 'Projeto removido da nuvem.';
                    await refreshCloud();
                } catch (err: any) {
                    this.cloudProjectsMessage = String(err?.message || err);
                    this.renderDashboard(app);
                }
            };
        });

        const executeSilaAction = (actionType: string | null) => {
            if (actionType === 'demo') {
                app.enterDemoExampleMode();
            } else if (actionType === 'pix') {
                void copyPixAction();
                if (app.portalTab !== 'painel') {
                    app.portalTab = 'painel';
                    this.renderDashboard(app);
                }
                setTimeout(() => {
                    document.getElementById('dash-easy-access-hub')?.scrollIntoView({ behavior: 'smooth' });
                }, 40);
            } else if (actionType === 'social') {
                if (app.portalTab !== 'painel') {
                    app.portalTab = 'painel';
                    this.renderDashboard(app);
                }
                setTimeout(() => {
                    document.getElementById('dash-social-bonus-section')?.scrollIntoView({ behavior: 'smooth' });
                }, 40);
            } else if (actionType === 'voucher') {
                if (AuthClient.isLoggedIn()) {
                    if (app.portalTab !== 'painel') {
                        app.portalTab = 'painel';
                        this.renderDashboard(app);
                    }
                    setTimeout(() => {
                        document.getElementById('dash-voucher-input')?.focus();
                    }, 40);
                } else {
                    app.openLoginModal();
                }
            } else if (actionType === 'whatsapp') {
                const auth = this.getAuthSummary();
                const offer = getOfferCountdown();
                const url = buildWhatsAppUrl(
                    `Olá! Preciso de atendimento pelo Agente SILA (${auth.loggedIn ? auth.email : 'Visitante'}) — valor ${formatBrl(offer.activeBasePrice)}.`
                );
                window.open(url, '_blank', 'noopener,noreferrer');
            }
        };

        root.querySelectorAll<HTMLButtonElement>('.sila-chat-action').forEach((btn) => {
            btn.onclick = () => executeSilaAction(btn.getAttribute('data-sila-action'));
        });

        const sendSilaMessage = async (questionText: string) => {
            const clean = questionText.trim();
            if (!clean || this.silaChatLoading) return;
            this.silaMessages.push({ sender: 'user', text: clean });
            this.silaChatLoading = true;
            this.renderDashboard(app);

            try {
                const offer = getOfferCountdown();
                const res = await AuthClient.authFetch('/api/sila/support', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ message: clean, within24h: offer.isWithin24h }),
                });
                const json = await res.json().catch(() => ({}));
                if (res.ok && json?.ok && json.reply) {
                    this.silaMessages.push({
                        sender: 'sila',
                        text: String(json.reply),
                        actions: Array.isArray(json.actions) ? json.actions : [],
                    });
                } else {
                    this.silaMessages.push({
                        sender: 'sila',
                        text: String(json?.error || `Para atendimento imediato, chame no WhatsApp ${COMMERCIAL_CONFIG.whatsappDisplay}.`),
                        actions: [{ type: 'whatsapp', label: `WhatsApp ${COMMERCIAL_CONFIG.whatsappDisplay}` }],
                    });
                }
            } catch {
                this.silaMessages.push({
                    sender: 'sila',
                    text: `Sem resposta do servidor agora. Você pode testar o exemplo em 1 clique ou falar direto no WhatsApp ${COMMERCIAL_CONFIG.whatsappDisplay}.`,
                    actions: [
                        { type: 'demo', label: 'Testar Exemplo (1 Clique)' },
                        { type: 'whatsapp', label: `WhatsApp ${COMMERCIAL_CONFIG.whatsappDisplay}` },
                    ],
                });
            } finally {
                this.silaChatLoading = false;
                this.renderDashboard(app);
                const painelThread = document.getElementById('sila-chat-thread');
                if (painelThread) painelThread.scrollTop = painelThread.scrollHeight;
                const faqThread = document.getElementById('faq-sila-live-thread');
                if (faqThread) {
                    faqThread.scrollTop = faqThread.scrollHeight;
                    faqThread.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            }
        };

        root.querySelectorAll<HTMLButtonElement>('.sila-quick-chip').forEach((btn) => {
            btn.onclick = () => {
                const q = btn.getAttribute('data-q') || btn.innerText;
                void sendSilaMessage(q);
            };
        });

        const silaForm = document.getElementById('sila-chat-form') as HTMLFormElement | null;
        if (silaForm) {
            silaForm.onsubmit = (e: Event) => {
                e.preventDefault();
                const inp = document.getElementById('sila-chat-input') as HTMLInputElement | null;
                const val = inp?.value || '';
                if (!val.trim()) return;
                void sendSilaMessage(val);
            };
        }

        const vipForm = document.getElementById('form-marketing-vip') as HTMLFormElement | null;
        if (vipForm) {
            vipForm.onsubmit = (e: Event) => {
                e.preventDefault();
                const name = (document.getElementById('vip-name') as HTMLInputElement)?.value.trim() || '';
                const email = (document.getElementById('vip-email') as HTMLInputElement)?.value.trim() || '';
                const phone = (document.getElementById('vip-phone') as HTMLInputElement)?.value.trim() || '';
                const course = (document.getElementById('vip-course') as HTMLInputElement)?.value.trim() || '';
                const institution = (document.getElementById('vip-institution') as HTMLInputElement)?.value.trim() || '';
                if (!name || !email) return;
                this.saveMarketingLead({ category: 'launch_vip', name, email, phone, course, institution });
                const fb = document.getElementById('vip-form-feedback');
                if (fb) {
                    fb.style.display = 'block';
                    fb.innerHTML = `<i class="fas fa-check-circle"></i> Cadastro VIP confirmado para <strong>${this.escapeHtml(email)}</strong>! Seu cupom de 50% vitalício foi reservado.`;
                }
                vipForm.reset();
            };
        }

        // Controles Avançados do FAQ (Busca, Tópicos, Player de Slides, Ações e Ponte Chat SILA)
        if (this.faqSlideTimerId) {
            clearInterval(this.faqSlideTimerId);
            this.faqSlideTimerId = null;
        }
        if (app.portalTab === 'faq' && this.faqState.playingItemId) {
            const playingId = this.faqState.playingItemId;
            const playingSpec = FAQ_CATALOG.find((it) => it.id === playingId);
            if (playingSpec && playingSpec.slides && playingSpec.slides.length > 1) {
                const timer = setInterval(() => {
                    if (app.portalTab !== 'faq' || this.faqState.playingItemId !== playingId) {
                        clearInterval(this.faqSlideTimerId);
                        this.faqSlideTimerId = null;
                        return;
                    }
                    const curIdx = this.faqState.slideIndexMap[playingId] || 0;
                    const nextIdx = (curIdx + 1) % playingSpec.slides!.length;
                    this.faqState.slideIndexMap[playingId] = nextIdx;
                    if (document.activeElement?.id !== 'faq-search-input') {
                        this.renderDashboard(app);
                    }
                }, 4200);
                (timer as any)?.unref?.();
                this.faqSlideTimerId = timer;
            } else {
                this.faqState.playingItemId = null;
            }
        }

        const faqSearchInput = document.getElementById('faq-search-input') as HTMLInputElement | null;
        if (faqSearchInput) {
            if (this.faqFocusSearchAfterRender) {
                this.faqFocusSearchAfterRender = false;
                faqSearchInput.focus();
                const pos = this.faqSearchCaretPos ?? faqSearchInput.value.length;
                this.faqSearchCaretPos = null;
                try {
                    faqSearchInput.setSelectionRange(pos, pos);
                } catch {}
            }
            faqSearchInput.oninput = () => {
                this.faqState.searchQuery = faqSearchInput.value;
                this.faqFocusSearchAfterRender = true;
                this.faqSearchCaretPos = faqSearchInput.selectionStart;
                this.renderDashboard(app);
            };
        }

        const clearSearchBtn = document.getElementById('faq-clear-search');
        if (clearSearchBtn) {
            clearSearchBtn.onclick = () => {
                this.faqState.searchQuery = '';
                this.faqFocusSearchAfterRender = true;
                this.renderDashboard(app);
            };
        }

        const resetFiltersBtn = document.getElementById('faq-reset-filters');
        if (resetFiltersBtn) {
            resetFiltersBtn.onclick = () => {
                this.faqState.searchQuery = '';
                this.faqState.selectedTopic = 'all';
                this.renderDashboard(app);
            };
        }

        const expandAllBtn = document.getElementById('faq-expand-all');
        if (expandAllBtn) {
            expandAllBtn.onclick = () => {
                const visibleIds = Array.from(root.querySelectorAll<HTMLElement>('[data-faq-card]'))
                    .map((el) => el.getAttribute('data-faq-card') || '')
                    .filter(Boolean);
                this.faqState.openIds = visibleIds.length > 0 ? visibleIds : FAQ_CATALOG.map((i) => i.id);
                this.renderDashboard(app);
            };
        }

        const collapseAllBtn = document.getElementById('faq-collapse-all');
        if (collapseAllBtn) {
            collapseAllBtn.onclick = () => {
                this.faqState.openIds = [];
                this.faqState.playingItemId = null;
                this.renderDashboard(app);
            };
        }

        root.querySelectorAll<HTMLElement>('[data-faq-topic]').forEach((btn) => {
            btn.onclick = () => {
                const topicId = btn.getAttribute('data-faq-topic') || 'all';
                this.faqState.selectedTopic = topicId;
                this.faqState.playingItemId = null;
                if (topicId !== 'all') {
                    const firstItem = FAQ_CATALOG.find((it) => it.topicId === topicId);
                    if (firstItem && !this.faqState.openIds.includes(firstItem.id)) {
                        this.faqState.openIds = [...this.faqState.openIds, firstItem.id];
                    }
                }
                this.renderDashboard(app);
            };
        });

        root.querySelectorAll<HTMLElement>('[data-faq-toggle]').forEach((btn) => {
            btn.onclick = () => {
                const id = btn.getAttribute('data-faq-toggle');
                if (!id) return;
                const isOpen = this.faqState.openIds.includes(id);
                if (isOpen) {
                    this.faqState.openIds = this.faqState.openIds.filter((x) => x !== id);
                    if (this.faqState.playingItemId === id) this.faqState.playingItemId = null;
                } else {
                    this.faqState.openIds = [...this.faqState.openIds, id];
                }
                this.renderDashboard(app);
            };
        });

        root.querySelectorAll<HTMLElement>('[data-slide-prev]').forEach((btn) => {
            btn.onclick = () => {
                const id = btn.getAttribute('data-slide-prev');
                if (!id) return;
                const spec = FAQ_CATALOG.find((it) => it.id === id);
                const len = spec?.slides?.length || 0;
                if (!len) return;
                this.faqState.playingItemId = null;
                const cur = this.faqState.slideIndexMap[id] || 0;
                this.faqState.slideIndexMap[id] = (cur - 1 + len) % len;
                this.renderDashboard(app);
            };
        });

        root.querySelectorAll<HTMLElement>('[data-slide-next]').forEach((btn) => {
            btn.onclick = () => {
                const id = btn.getAttribute('data-slide-next');
                if (!id) return;
                const spec = FAQ_CATALOG.find((it) => it.id === id);
                const len = spec?.slides?.length || 0;
                if (!len) return;
                this.faqState.playingItemId = null;
                const cur = this.faqState.slideIndexMap[id] || 0;
                this.faqState.slideIndexMap[id] = (cur + 1) % len;
                this.renderDashboard(app);
            };
        });

        root.querySelectorAll<HTMLElement>('[data-slide-goto]').forEach((btn) => {
            btn.onclick = () => {
                const raw = btn.getAttribute('data-slide-goto') || '';
                const [id, idxStr] = raw.split(':');
                const idx = Number(idxStr);
                if (!id || Number.isNaN(idx)) return;
                this.faqState.playingItemId = null;
                this.faqState.slideIndexMap[id] = idx;
                this.renderDashboard(app);
            };
        });

        root.querySelectorAll<HTMLElement>('[data-slide-play]').forEach((btn) => {
            btn.onclick = () => {
                const id = btn.getAttribute('data-slide-play');
                if (!id) return;
                this.faqState.playingItemId = this.faqState.playingItemId === id ? null : id;
                this.renderDashboard(app);
            };
        });

        root.querySelectorAll<HTMLElement>('[data-faq-action]').forEach((btn) => {
            btn.onclick = () => {
                const action = btn.getAttribute('data-faq-action') as FaqActionType | null;
                if (!action) return;
                if (action === 'open_login') {
                    app.openLoginModal();
                } else if (action === 'open_register') {
                    app.openLoginModal();
                    const regTab = document.getElementById('login-tab-register');
                    regTab?.click();
                } else if (action === 'demo') {
                    app.enterDemoExampleMode();
                } else if (action === 'copy_pix') {
                    const currentOffer = getOfferCountdown();
                    const pixWaUrl = buildWhatsAppUrl(
                        `Olá! Gostaria de solicitar os dados do PIX (${formatBrl(currentOffer.activeBasePrice)}) para liberar meu acesso ao Editor Alfa.`
                    );
                    try {
                        window.open?.(pixWaUrl, '_blank', 'noopener,noreferrer');
                    } catch {}
                    btn.innerHTML = `<i class="fab fa-whatsapp"></i> PIX via WhatsApp`;
                } else if (action === 'go_painel_pix') {
                    app.portalTab = 'painel';
                    this.renderDashboard(app);
                    setTimeout(() => {
                        document.getElementById('dash-easy-access-hub')?.scrollIntoView({ behavior: 'smooth' });
                    }, 40);
                } else if (action === 'go_painel_social') {
                    app.portalTab = 'painel';
                    this.renderDashboard(app);
                    setTimeout(() => {
                        document.getElementById('dash-social-bonus-section')?.scrollIntoView({ behavior: 'smooth' });
                    }, 40);
                } else if (action === 'go_recursos') {
                    app.portalTab = 'recursos';
                    this.renderDashboard(app);
                    window.scrollTo?.({ top: 0, behavior: 'smooth' });
                } else if (action === 'go_parcerias') {
                    app.portalTab = 'parcerias';
                    this.renderDashboard(app);
                    window.scrollTo?.({ top: 0, behavior: 'smooth' });
                } else if (action === 'whatsapp') {
                    const url = buildWhatsAppUrl(
                        'Olá! Estava consultando o FAQ do Editor Alfa e preciso de ajuda com meu cadastro/acesso.'
                    );
                    window.open(url, '_blank', 'noopener,noreferrer');
                }
            };
        });

        root.querySelectorAll<HTMLElement>('[data-faq-copy-code]').forEach((btn) => {
            btn.onclick = () => {
                const rawCode = btn.getAttribute('data-faq-code') || '';
                if (!rawCode) return;
                const done = () => {
                    btn.classList.add('is-copied');
                    btn.innerHTML = '<i class="fas fa-check"></i> Copiado!';
                    setTimeout(() => {
                        btn.classList.remove('is-copied');
                        btn.innerHTML = '<i class="fas fa-copy"></i> Copiar Script';
                    }, 1800);
                };
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(rawCode).then(done, () => {
                        const ta = document.createElement('textarea');
                        ta.value = rawCode;
                        ta.style.position = 'fixed';
                        ta.style.opacity = '0';
                        document.body.appendChild(ta);
                        ta.select();
                        try { document.execCommand('copy'); } catch {}
                        ta.remove();
                        done();
                    });
                } else {
                    const ta = document.createElement('textarea');
                    ta.value = rawCode;
                    ta.style.position = 'fixed';
                    ta.style.opacity = '0';
                    document.body.appendChild(ta);
                    ta.select();
                    try { document.execCommand('copy'); } catch {}
                    ta.remove();
                    done();
                }
            };
        });

        root.querySelectorAll<HTMLElement>('[data-faq-vote]').forEach((btn) => {
            btn.onclick = () => {
                const raw = btn.getAttribute('data-faq-vote') || '';
                const [id, vote] = raw.split(':') as [string, 'yes' | 'no'];
                if (!id || (vote !== 'yes' && vote !== 'no')) return;
                this.faqState.helpfulVotes[id] = vote;
                this.renderDashboard(app);
                if (vote === 'no') {
                    const item = FAQ_CATALOG.find((it) => it.id === id);
                    setTimeout(() => {
                        const bridge = document.getElementById('faq-sila-bridge');
                        const inp = document.getElementById('faq-sila-question-input') as HTMLInputElement | null;
                        if (inp && item && !inp.value.trim()) {
                            inp.value = `Preciso de ajuda sobre: ${item.q}`;
                        }
                        bridge?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        inp?.focus();
                    }, 30);
                }
            };
        });

        const forwardQuestionToSila = (rawQuestion: string) => {
            const clean = rawQuestion.trim();
            if (!clean) {
                const inp = document.getElementById('faq-sila-question-input') as HTMLInputElement | null;
                inp?.focus();
                return;
            }
            void sendSilaMessage(clean);
        };

        const faqSilaForm = document.getElementById('faq-sila-redirect-form') as HTMLFormElement | null;
        if (faqSilaForm) {
            faqSilaForm.onsubmit = (e: Event) => {
                e.preventDefault();
                const inp = document.getElementById('faq-sila-question-input') as HTMLInputElement | null;
                const val = inp?.value || '';
                if (!val.trim()) {
                    inp?.focus();
                    return;
                }
                if (inp) inp.value = '';
                forwardQuestionToSila(val);
            };
        }

        const askSilaSearchBtn = document.getElementById('faq-ask-sila-from-search');
        if (askSilaSearchBtn) {
            askSilaSearchBtn.onclick = () => forwardQuestionToSila(this.faqState.searchQuery);
        }

        const askSilaEmptyBtn = document.getElementById('faq-ask-sila-empty');
        if (askSilaEmptyBtn) {
            askSilaEmptyBtn.onclick = () => forwardQuestionToSila(this.faqState.searchQuery);
        }

        root.querySelectorAll<HTMLButtonElement>('[data-faq-sila-q]').forEach((btn) => {
            btn.onclick = () => {
                const q = btn.getAttribute('data-faq-sila-q') || '';
                forwardQuestionToSila(q);
            };
        });

        this.wordBridgeAppRef = app;
        if (!this.wordBridgeBound && typeof window !== 'undefined') {
            this.wordBridgeBound = true;
            window.addEventListener('message', (ev: MessageEvent) => {
                if (ev.origin !== window.location.origin) return;
                const d = ev.data;
                if (!d) return;
                if (d.source === 'word-abnt' && d.type === 'WORD_TO_ALFA' && d.payload) {
                    const count = Object.keys(d.payload.sections || {}).length;
                    this.updateWordBridgeFeedbackDom(
                        `Texto pronto no Word ABNT (${count} seção(ões)). Abra o Hub → Word ABNT e clique em "Aplicar Retorno → TCC".`,
                        'info'
                    );
                } else if (d.source === 'planilha-pro') {
                    if (d.type === 'PLANILHA_TO_ALFA' && d.payload) {
                        this.insertPlanilhaBlockIntoAlfa(this.wordBridgeAppRef || app, d.payload);
                    } else if (d.type === 'PLANILHA_TO_WORD' && d.dados) {
                        const wordFrame = document.getElementById('word-abnt-iframe') as HTMLIFrameElement | null;
                        if (wordFrame?.contentWindow) {
                            try {
                                wordFrame.contentWindow.postMessage(
                                    { source: 'editor-alfa', type: 'PLANILHA_TO_WORD', dados: d.dados, msgType: d.msgType },
                                    window.location.origin
                                );
                            } catch {}
                        }
                        this.updatePlanilhaBridgeFeedbackDom(
                            `${d.msgType === 'INSERIR_FIGURA' ? 'Gráfico' : 'Tabela'} enviado para o Word ABNT via ponte SILA.`,
                            'ok'
                        );
                    } else if (d.type === 'PLANILHA_TO_SLIDES' && d.dados) {
                        const slidesFrame = document.getElementById('slides-abnt-iframe') as HTMLIFrameElement | null;
                        if (slidesFrame?.contentWindow) {
                            try {
                                slidesFrame.contentWindow.postMessage(
                                    { source: 'editor-alfa', type: 'SLIDES_ACTION', action: 'pull-planilha' },
                                    window.location.origin
                                );
                            } catch {}
                        }
                        this.updatePlanilhaBridgeFeedbackDom(
                            `${d.msgType === 'INSERIR_FIGURA' ? 'Gráfico' : 'Tabela'} salvo para o Slides TCC!`,
                            'ok'
                        );
                    } else if (d.type === 'PLANILHA_OPEN_LOGIN') {
                        const targetApp = this.wordBridgeAppRef || app;
                        targetApp?.openLoginModal?.();
                        if (d.preferRegister) {
                            setTimeout(() => {
                                const regTab = document.getElementById('login-tab-register');
                                regTab?.click();
                            }, 30);
                        }
                    }
                } else if (d.source === 'slides-abnt') {
                    if (d.type === 'REQUEST_ALFA_SNAPSHOT') {
                        this.pushCurrentWorkToSlides(this.wordBridgeAppRef || app);
                    } else if (d.type === 'SLIDES_TO_ALFA' && d.payload) {
                        this.insertPlanilhaBlockIntoAlfa(this.wordBridgeAppRef || app, d.payload);
                        this.updateSlidesBridgeFeedbackDom('Roteiro dos slides inserido no Editor Alfa!', 'ok');
                    }
                } else if (d.source === 'latex-abnt') {
                    if (d.type === 'REQUEST_ALFA_SNAPSHOT') {
                        this.pushCurrentWorkToLatex(this.wordBridgeAppRef || app);
                    } else if (d.type === 'LATEX_TO_ALFA' && d.payload) {
                        this.insertPlanilhaBlockIntoAlfa(this.wordBridgeAppRef || app, d.payload);
                        this.updateLatexBridgeFeedbackDom('Equação/código LaTeX inserido no capítulo atual do Editor Alfa!', 'ok');
                    } else if (d.type === 'LATEX_TO_WORD' && d.dados) {
                        const wordFrame = document.getElementById('word-abnt-iframe') as HTMLIFrameElement | null;
                        if (wordFrame?.contentWindow) {
                            try {
                                wordFrame.contentWindow.postMessage(
                                    { source: 'editor-alfa', type: 'PLANILHA_TO_WORD', dados: d.dados, msgType: 'INSERIR_FIGURA' },
                                    window.location.origin
                                );
                            } catch {}
                        }
                        this.updateLatexBridgeFeedbackDom('Equação 3x PNG enviada para o Word ABNT via ponte SILA!', 'ok');
                    } else if (d.type === 'LATEX_TO_SLIDES' && d.dados) {
                        const slidesFrame = document.getElementById('slides-abnt-iframe') as HTMLIFrameElement | null;
                        if (slidesFrame?.contentWindow) {
                            try {
                                slidesFrame.contentWindow.postMessage(
                                    { source: 'editor-alfa', type: 'SLIDES_ACTION', action: 'pull-planilha' },
                                    window.location.origin
                                );
                            } catch {}
                        }
                        this.updateLatexBridgeFeedbackDom('Equação salva para os Slides TCC!', 'ok');
                    }
                }
            });
            if (typeof BroadcastChannel !== 'undefined') {
                try {
                    this.wordSilaChannel = new BroadcastChannel('editor-alfa-sila');
                    this.wordSilaChannel.onmessage = (ev: MessageEvent) => {
                        const d = ev?.data;
                        if (d?.type === 'WORD_TO_ALFA' && d.payload) {
                            const count = Object.keys(d.payload.sections || {}).length;
                            this.updateWordBridgeFeedbackDom(
                                `Texto recebido via ponte local SILA (${count} seção(ões)). Clique em "Aplicar Retorno → TCC" no Hub.`,
                                'info'
                            );
                        } else if (d?.type === 'PLANILHA_TO_ALFA' && d.payload) {
                            this.insertPlanilhaBlockIntoAlfa(this.wordBridgeAppRef || app, d.payload);
                        } else if (d?.type === 'REQUEST_ALFA_SNAPSHOT') {
                            if (d.source === 'latex-abnt') {
                                this.pushCurrentWorkToLatex(this.wordBridgeAppRef || app);
                            } else {
                                this.pushCurrentWorkToSlides(this.wordBridgeAppRef || app);
                            }
                        } else if (d?.type === 'SLIDES_TO_ALFA' && d.payload) {
                            this.insertPlanilhaBlockIntoAlfa(this.wordBridgeAppRef || app, d.payload);
                        } else if (d?.type === 'LATEX_TO_ALFA' && d.payload) {
                            this.insertPlanilhaBlockIntoAlfa(this.wordBridgeAppRef || app, d.payload);
                        }
                    };
                } catch {}
            }
        }

        const planilhaFrame = document.getElementById('planilha-pro-iframe') as HTMLIFrameElement | null;
        if (planilhaFrame) {
            const syncAuthToPlanilha = () => {
                const curAuth = this.getAuthSummary();
                try {
                    planilhaFrame.contentWindow?.postMessage(
                        { source: 'editor-alfa', type: 'ALFA_AUTH_STATE', loggedIn: curAuth.loggedIn },
                        window.location.origin
                    );
                } catch {}
            };
            planilhaFrame.addEventListener('load', syncAuthToPlanilha);
            syncAuthToPlanilha();
        }

        const btnAffiliate = document.getElementById('btn-partner-affiliate');
        if (btnAffiliate) btnAffiliate.onclick = () => app.openPartnerLeadModal('affiliate');
        const btnCareers = document.getElementById('btn-partner-careers');
        if (btnCareers) btnCareers.onclick = () => app.openPartnerLeadModal('careers');
    },

    escapeHtml(str: string): string {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }
};
