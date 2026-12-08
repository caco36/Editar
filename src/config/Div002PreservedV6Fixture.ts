import {
    EditheAgent,
    EditheApprovedThemeAuditRecord,
    EditheConsolidatedBase,
    EditheRecordItem,
    EditheResearchOption,
    EditheSessionState,
    EditheTenThemesTelemetry,
    DIV002_SUPERSEDED_RULES_HISTORY,
    EDITHE_THEMES_CACHE_VERSION
} from '../services/EditheAgent';
import {
    AppPipelineStateSlice,
    buildMatrizFromConfirmedBase,
    captureBaseConfirmationSnapshot,
    computeBaseFingerprint,
    computeResearchOptionFingerprint,
    createEmptyEditheLink,
    EditheLinkEvaluation,
    evaluateEditheLink,
    MatrizMetodologica,
    MatrizRastreabilidadeEdithe
} from '../logic/EditheMatrixBridge';

export const DIV002_PRESERVED_ARTIFACT_PATH = 'artifacts/div002_v6_sem02_evidence.json';
export const DIV002_PRESERVED_PATHWAY_BADGE = 'Conferência DIV-002 v6 (Lote Preservado · 0 chamadas IA)';

export interface Div002PrecisionObservation {
    optionId: 'OPT-03' | 'OPT-08' | 'OPT-10';
    badgeLabel: string;
    summary: string;
    points: readonly string[];
    nonModificationNote: string;
}

/**
 * Observações de precisão metodológica/documental sinalizadas exclusivamente na camada de revisão
 * para OPT-03, OPT-08 e OPT-10, SEM modificar nenhum caractere dos elementos gerados e auditados.
 */
export const DIV002_V6_PRECISION_OBSERVATIONS: Readonly<Record<string, Div002PrecisionObservation>> = Object.freeze({
    'OPT-03': Object.freeze({
        optionId: 'OPT-03',
        badgeLabel: 'OBSERVAÇÃO DE PRECISÃO · OPT-03',
        summary: 'Recorte normativo adicional (BNCC), omissão do delimitador institucional e atenção ao verbo "aplicação".',
        points: Object.freeze([
            'Introduz recorte documental normativo específico (BNCC) não mencionado nominalmente no Tema-E original e omite no título e no problema o delimitador institucional "escola pública".',
            'No 3º objetivo específico ("Discutir a aplicação das diretrizes frente às dificuldades de leitura dos estudantes"), a expressão "aplicação das diretrizes" exige cautela na execução para manter o recorte estritamente bibliográfico/documental na literatura, sem sugerir verificação empírica de campo.'
        ]),
        nonModificationNote: 'Texto original de título, descrição da variação, problema, objetivo geral, objetivos específicos e parecer exibido integralmente sem edição silenciosa.'
    }),
    'OPT-08': Object.freeze({
        optionId: 'OPT-08',
        badgeLabel: 'OBSERVAÇÃO DE PRECISÃO · OPT-08',
        summary: 'Omissão de "escola pública", oscilação conceitual entre avaliação diagnóstica e mediadora e verbos amplos.',
        points: Object.freeze([
            'Omite no título, no problema e nos objetivos o delimitador institucional "escola pública" presente no Tema-E original.',
            'Oscila conceitualmente entre "avaliação diagnóstica" (descrição da variação e problema) e "avaliação mediadora" (1º objetivo específico — formulação teórica distinta na literatura pedagógica), além de empregar verbos menos operacionais para revisão bibliográfica ("Estudar o conceito..." e "Propor reflexões...").'
        ]),
        nonModificationNote: 'Texto original de título, descrição da variação, problema, objetivo geral, objetivos específicos e parecer exibido integralmente sem edição silenciosa.'
    }),
    'OPT-10': Object.freeze({
        optionId: 'OPT-10',
        badgeLabel: 'OBSERVAÇÃO DE PRECISÃO · OPT-10',
        summary: 'Marco normativo revogado (PNA), ausência explícita de "dificuldades de leitura" e formulação de "aplicação".',
        points: Object.freeze([
            'Introduz marco normativo específico (Política Nacional de Alfabetização — PNA, Decreto nº 9.765/2019, revogado pelo Decreto nº 11.556/2023), exigindo delimitação temporal/documental explícita quanto à vigência normativa.',
            'Não explicita diretamente "dificuldades de leitura" no título, no problema ou nos objetivos, e emprega formulação ampla no 3º objetivo específico ("Refletir sobre a aplicação dessas diretrizes no contexto da escola pública brasileira"), que deve permanecer circunscrita à análise bibliográfica/documental.'
        ]),
        nonModificationNote: 'Texto original de título, descrição da variação, problema, objetivo geral, objetivos específicos e parecer exibido integralmente sem edição silenciosa.'
    })
});

export function getDiv002PrecisionObservation(optionId: string | null | undefined): Div002PrecisionObservation | null {
    if (!optionId) return null;
    return DIV002_V6_PRECISION_OBSERVATIONS[optionId] || null;
}

const ORIGIN_BASE_FINGERPRINT =
    'fp1:67941cdb:["De que modo as práticas de mediação docente contribuem para superar dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais?","Analisar como as práticas de mediação docente contribuem para a superação das dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais.",["Apresentar os referenciais teóricos sobre alfabetização e mediação docente da leitura nos anos iniciais","Identificar as principais dificuldades de leitura enfrentadas por estudantes de escolas públicas na fase de alfabetização","Sistematizar estratégias pedagógicas de mediação docente descritas na literatura científica para os anos iniciais"]]';

const ORIGIN_THEMES_FINGERPRINT =
    'tfp3:32f6196e:{"v":"div002-v6","effectiveCourse":"Pedagogia","base":{"contextoAcademico":"Pedagogia","nivelETipo":"TCC de Graduação (Revisão Bibliográfica)","temaDelimitado":"Práticas de mediação docente frente às dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais","problemaPesquisa":"De que modo as práticas de mediação docente contribuem para superar dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais?","objetivoGeral":"Analisar como as práticas de mediação docente contribuem para a superação das dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais.","objetivosEspecificos":["Apresentar os referenciais teóricos sobre alfabetização e mediação docente da leitura nos anos iniciais","Identificar as principais dificuldades de leitura enfrentadas por estudantes de escolas públicas na fase de alfabetização","Sistematizar estratégias pedagógicas de mediação docente descritas na literatura científica para os anos iniciais"],"condicoesRestricoes":"Pesquisa estritamente bibliográfica baseada em artigos científicos e livros, sem pesquisa de campo nem aplicação de entrevistas.","pendenciasVerificacao":"Disponibilidade de referências recentes nas bases SciELO e Portal de Periódicos CAPES."},"records":[{"item":"Contexto acadêmico","textoOriginal":"Pedagogia","propostaEdithe":"Pedagogia","confirmadoAluno":"Pedagogia","proposta":"Pedagogia","situacao":"Confirmado pelo aluno"},{"item":"Tema delimitado","textoOriginal":"Práticas de mediação docente frente às dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais","propostaEdithe":"Práticas de mediação docente frente às dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais","confirmadoAluno":"Práticas de mediação docente frente às dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais","proposta":"Práticas de mediação docente frente às dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais","situacao":"Confirmado pelo aluno"},{"item":"Problema de pesquisa","textoOriginal":"De que modo as práticas de mediação docente contribuem para superar dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais?","propostaEdithe":"De que modo as práticas de mediação docente contribuem para superar dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais?","confirmadoAluno":"De que modo as práticas de mediação docente contribuem para superar dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais?","proposta":"De que modo as práticas de mediação docente contribuem para superar dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais?","situacao":"Confirmado pelo aluno"},{"item":"Objetivo geral","textoOriginal":"Analisar como as práticas de mediação docente contribuem para a superação das dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais.","propostaEdithe":"Analisar como as práticas de mediação docente contribuem para a superação das dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais.","confirmadoAluno":"Analisar como as práticas de mediação docente contribuem para a superação das dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais.","proposta":"Analisar como as práticas de mediação docente contribuem para a superação das dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais.","situacao":"Confirmado pelo aluno"},{"item":"Objetivos específicos","textoOriginal":"Apresentar os referenciais teóricos sobre alfabetização e mediação docente da leitura nos anos iniciais; Identificar as principais dificuldades de leitura enfrentadas por estudantes de escolas públicas na fase de alfabetização; Sistematizar estratégias pedagógicas de mediação docente descritas na literatura científica para os anos iniciais","propostaEdithe":"Apresentar os referenciais teóricos sobre alfabetização e mediação docente da leitura nos anos iniciais; Identificar as principais dificuldades de leitura enfrentadas por estudantes de escolas públicas na fase de alfabetização; Sistematizar estratégias pedagógicas de mediação docente descritas na literatura científica para os anos iniciais","confirmadoAluno":"Apresentar os referenciais teóricos sobre alfabetização e mediação docente da leitura nos anos iniciais; Identificar as principais dificuldades de leitura enfrentadas por estudantes de escolas públicas na fase de alfabetização; Sistematizar estratégias pedagógicas de mediação docente descritas na literatura científica para os anos iniciais","proposta":"Apresentar os referenciais teóricos sobre alfabetização e mediação docente da leitura nos anos iniciais; Identificar as principais dificuldades de leitura enfrentadas por estudantes de escolas públicas na fase de alfabetização; Sistematizar estratégias pedagógicas de mediação docente descritas na literatura científica para os anos iniciais","situacao":"Confirmado pelo aluno"},{"item":"Condições e restrições","textoOriginal":"Pesquisa estritamente bibliográfica baseada em artigos científicos e livros, sem pesquisa de campo nem aplicação de entrevistas.","propostaEdithe":"Pesquisa estritamente bibliográfica baseada em artigos científicos e livros, sem pesquisa de campo nem aplicação de entrevistas.","confirmadoAluno":"Pesquisa estritamente bibliográfica baseada em artigos científicos e livros, sem pesquisa de campo nem aplicação de entrevistas.","proposta":"Pesquisa estritamente bibliográfica baseada em artigos científicos e livros, sem pesquisa de campo nem aplicação de entrevistas.","situacao":"Confirmado pelo aluno"}]}';

export const DIV002_V6_PRESERVED_BATCH = Object.freeze({
    schemaVersion: 'div002-v6',
    artifactPath: DIV002_PRESERVED_ARTIFACT_PATH,
    executedAtStarted: '2026-10-30T01:33:03.146Z',
    executedAtFinished: '2026-10-30T01:33:51.564Z',
    strictModelOnly: 'gemini-3-flash-preview',
    realAiCallsInOriginalRun: 2,
    providerAttemptsInOriginalRun: 2,
    repairsInOriginalRun: 0,
    effectiveCourse: 'Pedagogia',
    baseFingerprint: ORIGIN_BASE_FINGERPRINT,
    themesGenerationFingerprint: ORIGIN_THEMES_FINGERPRINT,
    baseSnapshot: Object.freeze<EditheConsolidatedBase>({
        contextoAcademico: 'Pedagogia',
        nivelETipo: 'TCC de Graduação (Revisão Bibliográfica)',
        temaDelimitado:
            'Práticas de mediação docente frente às dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais',
        problemaPesquisa:
            'De que modo as práticas de mediação docente contribuem para superar dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais?',
        objetivoGeral:
            'Analisar como as práticas de mediação docente contribuem para a superação das dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais.',
        objetivosEspecificos: [
            'Apresentar os referenciais teóricos sobre alfabetização e mediação docente da leitura nos anos iniciais',
            'Identificar as principais dificuldades de leitura enfrentadas por estudantes de escolas públicas na fase de alfabetização',
            'Sistematizar estratégias pedagógicas de mediação docente descritas na literatura científica para os anos iniciais'
        ],
        condicoesRestricoes:
            'Pesquisa estritamente bibliográfica baseada em artigos científicos e livros, sem pesquisa de campo nem aplicação de entrevistas.',
        pendenciasVerificacao:
            'Disponibilidade de referências recentes nas bases SciELO e Portal de Periódicos CAPES.'
    }),
    recordsSnapshot: Object.freeze<EditheRecordItem[]>([
        {
            item: 'Contexto acadêmico',
            textoOriginal: 'Pedagogia',
            propostaEdithe: 'Pedagogia',
            confirmadoAluno: 'Pedagogia',
            proposta: 'Pedagogia',
            situacao: 'Confirmado pelo aluno'
        },
        {
            item: 'Tema delimitado',
            textoOriginal:
                'Práticas de mediação docente frente às dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais',
            propostaEdithe:
                'Práticas de mediação docente frente às dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais',
            confirmadoAluno:
                'Práticas de mediação docente frente às dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais',
            proposta:
                'Práticas de mediação docente frente às dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais',
            situacao: 'Confirmado pelo aluno'
        },
        {
            item: 'Problema de pesquisa',
            textoOriginal:
                'De que modo as práticas de mediação docente contribuem para superar dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais?',
            propostaEdithe:
                'De que modo as práticas de mediação docente contribuem para superar dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais?',
            confirmadoAluno:
                'De que modo as práticas de mediação docente contribuem para superar dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais?',
            proposta:
                'De que modo as práticas de mediação docente contribuem para superar dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais?',
            situacao: 'Confirmado pelo aluno'
        },
        {
            item: 'Objetivo geral',
            textoOriginal:
                'Analisar como as práticas de mediação docente contribuem para a superação das dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais.',
            propostaEdithe:
                'Analisar como as práticas de mediação docente contribuem para a superação das dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais.',
            confirmadoAluno:
                'Analisar como as práticas de mediação docente contribuem para a superação das dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais.',
            proposta:
                'Analisar como as práticas de mediação docente contribuem para a superação das dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais.',
            situacao: 'Confirmado pelo aluno'
        },
        {
            item: 'Objetivos específicos',
            textoOriginal:
                'Apresentar os referenciais teóricos sobre alfabetização e mediação docente da leitura nos anos iniciais; Identificar as principais dificuldades de leitura enfrentadas por estudantes de escolas públicas na fase de alfabetização; Sistematizar estratégias pedagógicas de mediação docente descritas na literatura científica para os anos iniciais',
            propostaEdithe:
                'Apresentar os referenciais teóricos sobre alfabetização e mediação docente da leitura nos anos iniciais; Identificar as principais dificuldades de leitura enfrentadas por estudantes de escolas públicas na fase de alfabetização; Sistematizar estratégias pedagógicas de mediação docente descritas na literatura científica para os anos iniciais',
            confirmadoAluno:
                'Apresentar os referenciais teóricos sobre alfabetização e mediação docente da leitura nos anos iniciais; Identificar as principais dificuldades de leitura enfrentadas por estudantes de escolas públicas na fase de alfabetização; Sistematizar estratégias pedagógicas de mediação docente descritas na literatura científica para os anos iniciais',
            proposta:
                'Apresentar os referenciais teóricos sobre alfabetização e mediação docente da leitura nos anos iniciais; Identificar as principais dificuldades de leitura enfrentadas por estudantes de escolas públicas na fase de alfabetização; Sistematizar estratégias pedagógicas de mediação docente descritas na literatura científica para os anos iniciais',
            situacao: 'Confirmado pelo aluno'
        },
        {
            item: 'Condições e restrições',
            textoOriginal:
                'Pesquisa estritamente bibliográfica baseada em artigos científicos e livros, sem pesquisa de campo nem aplicação de entrevistas.',
            propostaEdithe:
                'Pesquisa estritamente bibliográfica baseada em artigos científicos e livros, sem pesquisa de campo nem aplicação de entrevistas.',
            confirmadoAluno:
                'Pesquisa estritamente bibliográfica baseada em artigos científicos e livros, sem pesquisa de campo nem aplicação de entrevistas.',
            proposta:
                'Pesquisa estritamente bibliográfica baseada em artigos científicos e livros, sem pesquisa de campo nem aplicação de entrevistas.',
            situacao: 'Confirmado pelo aluno'
        }
    ]),
    opcoesFinais: Object.freeze<EditheResearchOption[]>([
        {
            id: 'OPT-01',
            titulo: 'MEDIAÇÃO DOCENTE: superação de dificuldades de leitura na escola pública',
            descricaoVariacao:
                'Foca na relação direta entre a ação intencional do professor e a mitigação de barreiras de leitura no ensino público.',
            enfoqueVariacao:
                'Foca na relação direta entre a ação intencional do professor e a mitigação de barreiras de leitura no ensino público.',
            problema:
                'Como a mediação docente pode auxiliar na superação de dificuldades de leitura em escolas públicas?',
            objetivoGeral:
                'Analisar o papel da mediação docente na superação de dificuldades de leitura nos anos iniciais.',
            objetivosEspecificos: [
                'Definir os conceitos de mediação e alfabetização na perspectiva pedagógica',
                'Identificar dificuldades de leitura recorrentes no contexto da escola pública',
                'Discutir práticas mediadoras eficazes para o desenvolvimento da autonomia leitora'
            ],
            originBaseFingerprint: ORIGIN_BASE_FINGERPRINT,
            originThemesFingerprint: ORIGIN_THEMES_FINGERPRINT,
            preservaElementosOriginais: false
        },
        {
            id: 'OPT-02',
            titulo: 'ESTRATÉGIAS PEDAGÓGICAS: a mediação da leitura nos anos iniciais',
            descricaoVariacao:
                'Concentra-se na sistematização de métodos e técnicas de ensino descritos na literatura para mediar a leitura.',
            enfoqueVariacao:
                'Concentra-se na sistematização de métodos e técnicas de ensino descritos na literatura para mediar a leitura.',
            problema:
                'Quais estratégias de mediação são indicadas pela literatura para lidar com dificuldades de leitura?',
            objetivoGeral:
                'Sistematizar estratégias pedagógicas de mediação voltadas ao ensino da leitura na alfabetização.',
            objetivosEspecificos: [
                'Caracterizar o processo de aquisição da leitura nos anos iniciais',
                'Levantar métodos de mediação da leitura presentes na literatura científica',
                'Relacionar estratégias didáticas ao suporte necessário para superar entraves de leitura'
            ],
            originBaseFingerprint: ORIGIN_BASE_FINGERPRINT,
            originThemesFingerprint: ORIGIN_THEMES_FINGERPRINT,
            preservaElementosOriginais: false
        },
        {
            id: 'OPT-03',
            titulo: 'ALFABETIZAÇÃO E BNCC: a mediação docente frente aos desafios da leitura',
            descricaoVariacao:
                'Analisa as práticas de mediação sob a perspectiva das diretrizes normativas da BNCC para os anos iniciais.',
            enfoqueVariacao:
                'Analisa as práticas de mediação sob a perspectiva das diretrizes normativas da BNCC para os anos iniciais.',
            problema:
                'De que forma as diretrizes da BNCC orientam a mediação docente para superar entraves na leitura?',
            objetivoGeral:
                'Investigar a mediação docente na alfabetização à luz das competências de leitura da BNCC.',
            objetivosEspecificos: [
                'Expor os marcos da BNCC para a alfabetização nos anos iniciais',
                'Analisar o conceito de mediação proposto no documento curricular nacional',
                'Discutir a aplicação das diretrizes frente às dificuldades de leitura dos estudantes'
            ],
            originBaseFingerprint: ORIGIN_BASE_FINGERPRINT,
            originThemesFingerprint: ORIGIN_THEMES_FINGERPRINT,
            preservaElementosOriginais: false
        },
        {
            id: 'OPT-04',
            titulo: 'LETRAMENTO NA ESCOLA PÚBLICA: práticas de mediação e leitura inicial',
            descricaoVariacao:
                'Explora a mediação docente focada na inserção social da criança por meio do letramento e leitura funcional.',
            enfoqueVariacao:
                'Explora a mediação docente focada na inserção social da criança por meio do letramento e leitura funcional.',
            problema:
                'Como a mediação voltada ao letramento contribui para o desenvolvimento da leitura na escola pública?',
            objetivoGeral:
                'Compreender a importância da mediação docente no processo de letramento e alfabetização inicial.',
            objetivosEspecificos: [
                'Diferenciar alfabetização e letramento na perspectiva teórica contemporânea',
                'Descrever a mediação docente em contextos de letramento social',
                'Avaliar o impacto dessas práticas na superação de dificuldades de leitura'
            ],
            originBaseFingerprint: ORIGIN_BASE_FINGERPRINT,
            originThemesFingerprint: ORIGIN_THEMES_FINGERPRINT,
            preservaElementosOriginais: false
        },
        {
            id: 'OPT-05',
            titulo: 'FORMAÇÃO DE PROFESSORES: mediação e dificuldades de leitura na alfabetização',
            descricaoVariacao:
                'Aborda como a preparação acadêmica do pedagogo influencia sua capacidade mediadora na leitura inicial.',
            enfoqueVariacao:
                'Aborda como a preparação acadêmica do pedagogo influencia sua capacidade mediadora na leitura inicial.',
            problema:
                'Qual a relação entre a formação docente e a eficácia da mediação frente às dificuldades de leitura?',
            objetivoGeral:
                'Discutir a influência da formação docente nas práticas de mediação da leitura nos anos iniciais.',
            objetivosEspecificos: [
                'Revisar a literatura sobre formação docente para a alfabetização',
                'Analisar os saberes necessários para a mediação efetiva da leitura',
                'Refletir sobre os desafios formativos para lidar com dificuldades escolares de leitura'
            ],
            originBaseFingerprint: ORIGIN_BASE_FINGERPRINT,
            originThemesFingerprint: ORIGIN_THEMES_FINGERPRINT,
            preservaElementosOriginais: false
        },
        {
            id: 'OPT-06',
            titulo: 'LITERATURA INFANTIL: a mediação docente como estímulo à leitura inicial',
            descricaoVariacao:
                'Enfoca o uso de textos literários como recurso principal para a mediação e superação de barreiras leitoras.',
            enfoqueVariacao:
                'Enfoca o uso de textos literários como recurso principal para a mediação e superação de barreiras leitoras.',
            problema:
                'De que modo o uso da literatura infantil auxilia a mediação docente na alfabetização pública?',
            objetivoGeral:
                'Analisar o papel da literatura infantil como ferramenta de mediação docente na alfabetização.',
            objetivosEspecificos: [
                'Apresentar a função da literatura no desenvolvimento da leitura inicial',
                'Identificar formas de mediação docente com textos literários na escola pública',
                'Verificar como a literatura ajuda a superar dificuldades de compreensão leitora'
            ],
            originBaseFingerprint: ORIGIN_BASE_FINGERPRINT,
            originThemesFingerprint: ORIGIN_THEMES_FINGERPRINT,
            preservaElementosOriginais: false
        },
        {
            id: 'OPT-07',
            titulo: 'DIFICULDADES DE APRENDIZAGEM: a mediação docente na alfabetização pública',
            descricaoVariacao:
                'Foca na identificação e intervenção teórica sobre problemas específicos de aprendizagem da leitura no ensino público.',
            enfoqueVariacao:
                'Foca na identificação e intervenção teórica sobre problemas específicos de aprendizagem da leitura no ensino público.',
            problema:
                'Como a literatura pedagógica caracteriza a mediação docente para alunos com dificuldades de leitura?',
            objetivoGeral:
                'Investigar práticas de mediação docente voltadas a estudantes com dificuldades de aprendizagem na leitura.',
            objetivosEspecificos: [
                'Classificar as principais dificuldades de leitura na fase de alfabetização',
                'Descrever intervenções mediadoras sugeridas por especialistas na literatura',
                'Discutir o papel do professor na inclusão de alunos com atraso na leitura'
            ],
            originBaseFingerprint: ORIGIN_BASE_FINGERPRINT,
            originThemesFingerprint: ORIGIN_THEMES_FINGERPRINT,
            preservaElementosOriginais: false
        },
        {
            id: 'OPT-08',
            titulo: 'AVALIAÇÃO E MEDIAÇÃO: caminhos para a leitura nos anos iniciais',
            descricaoVariacao:
                'Examina como a avaliação diagnóstica serve de base para uma mediação docente assertiva e personalizada.',
            enfoqueVariacao:
                'Examina como a avaliação diagnóstica serve de base para uma mediação docente assertiva e personalizada.',
            problema:
                'Como a avaliação diagnóstica subsidia a mediação docente no enfrentamento de dificuldades de leitura?',
            objetivoGeral:
                'Analisar a articulação entre avaliação e mediação docente no processo de alfabetização.',
            objetivosEspecificos: [
                'Estudar o conceito de avaliação mediadora no contexto da alfabetização',
                'Relacionar o diagnóstico de leitura ao planejamento da mediação docente',
                'Propor reflexões sobre o acompanhamento contínuo do aluno com dificuldade de leitura'
            ],
            originBaseFingerprint: ORIGIN_BASE_FINGERPRINT,
            originThemesFingerprint: ORIGIN_THEMES_FINGERPRINT,
            preservaElementosOriginais: false
        },
        {
            id: 'OPT-09',
            titulo: 'TECNOLOGIAS NA ALFABETIZAÇÃO: mediação docente e o ensino da leitura',
            descricaoVariacao:
                'Investiga o papel do professor como mediador no uso de recursos digitais para ensinar a ler na escola pública.',
            enfoqueVariacao:
                'Investiga o papel do professor como mediador no uso de recursos digitais para ensinar a ler na escola pública.',
            problema:
                'Como a mediação docente com recursos tecnológicos pode auxiliar no ensino da leitura inicial?',
            objetivoGeral:
                'Explorar o potencial da mediação docente mediada por tecnologias na alfabetização.',
            objetivosEspecificos: [
                'Identificar recursos digitais aplicáveis ao ensino da leitura na alfabetização',
                'Analisar a postura do professor mediador no ambiente digital de aprendizagem',
                'Discutir os limites e possibilidades das tecnologias na superação de dificuldades'
            ],
            originBaseFingerprint: ORIGIN_BASE_FINGERPRINT,
            originThemesFingerprint: ORIGIN_THEMES_FINGERPRINT,
            preservaElementosOriginais: false
        },
        {
            id: 'OPT-10',
            titulo: 'POLÍTICA NACIONAL DE ALFABETIZAÇÃO: mediação e leitura na escola pública',
            descricaoVariacao:
                'Avalia as propostas de mediação e ensino da leitura contidas na PNA e seus reflexos na prática docente.',
            enfoqueVariacao:
                'Avalia as propostas de mediação e ensino da leitura contidas na PNA e seus reflexos na prática docente.',
            problema:
                'Quais as implicações da PNA para as práticas de mediação docente da leitura na escola pública?',
            objetivoGeral:
                'Analisar as diretrizes da Política Nacional de Alfabetização (PNA) sobre a mediação da leitura.',
            objetivosEspecificos: [
                'Descrever os pilares da PNA para o ensino da leitura nos anos iniciais',
                'Confrontar a proposta da PNA com as teorias clássicas de mediação docente',
                'Refletir sobre a aplicação dessas diretrizes no contexto da escola pública brasileira'
            ],
            originBaseFingerprint: ORIGIN_BASE_FINGERPRINT,
            originThemesFingerprint: ORIGIN_THEMES_FINGERPRINT,
            preservaElementosOriginais: false
        }
    ]),
    approvedDetails: Object.freeze<EditheApprovedThemeAuditRecord[]>([
        {
            slotFinal: 1,
            optionId: 'OPT-01',
            candidateId: 0,
            phase: 'initial_semantic',
            titulo: 'MEDIAÇÃO DOCENTE: superação de dificuldades de leitura na escola pública',
            tituloAuditado: 'MEDIAÇÃO DOCENTE: superação de dificuldades de leitura na escola pública',
            descricaoVariacao:
                'Foca na relação direta entre a ação intencional do professor e a mitigação de barreiras de leitura no ensino público.',
            problema:
                'Como a mediação docente pode auxiliar na superação de dificuldades de leitura em escolas públicas?',
            objetivoGeral:
                'Analisar o papel da mediação docente na superação de dificuldades de leitura nos anos iniciais.',
            objetivosEspecificos: [
                'Definir os conceitos de mediação e alfabetização na perspectiva pedagógica',
                'Identificar dificuldades de leitura recorrentes no contexto da escola pública',
                'Discutir práticas mediadoras eficazes para o desenvolvimento da autonomia leitora'
            ],
            preservaElementosOriginais: false,
            motivo:
                'A proposta apresenta vínculo legítimo com o Tema-E, respeita a restrição de pesquisa estritamente bibliográfica e mantém coerência interna entre o título, o problema e os objetivos propostos.',
            origin: 'model'
        },
        {
            slotFinal: 2,
            optionId: 'OPT-02',
            candidateId: 1,
            phase: 'initial_semantic',
            titulo: 'ESTRATÉGIAS PEDAGÓGICAS: a mediação da leitura nos anos iniciais',
            tituloAuditado: 'ESTRATÉGIAS PEDAGÓGICAS: a mediação da leitura nos anos iniciais',
            descricaoVariacao:
                'Concentra-se na sistematização de métodos e técnicas de ensino descritos na literatura para mediar a leitura.',
            problema:
                'Quais estratégias de mediação são indicadas pela literatura para lidar com dificuldades de leitura?',
            objetivoGeral:
                'Sistematizar estratégias pedagógicas de mediação voltadas ao ensino da leitura na alfabetização.',
            objetivosEspecificos: [
                'Caracterizar o processo de aquisição da leitura nos anos iniciais',
                'Levantar métodos de mediação da leitura presentes na literatura científica',
                'Relacionar estratégias didáticas ao suporte necessário para superar entraves de leitura'
            ],
            preservaElementosOriginais: false,
            motivo:
                'A opção foca na sistematização de estratégias via literatura científica, atendendo integralmente às restrições do aluno e apresentando objetivos que operacionalizam o tema com título de extensão adequada.',
            origin: 'model'
        },
        {
            slotFinal: 3,
            optionId: 'OPT-03',
            candidateId: 2,
            phase: 'initial_semantic',
            titulo: 'ALFABETIZAÇÃO E BNCC: a mediação docente frente aos desafios da leitura',
            tituloAuditado: 'ALFABETIZAÇÃO E BNCC: a mediação docente frente aos desafios da leitura',
            descricaoVariacao:
                'Analisa as práticas de mediação sob a perspectiva das diretrizes normativas da BNCC para os anos iniciais.',
            problema:
                'De que forma as diretrizes da BNCC orientam a mediação docente para superar entraves na leitura?',
            objetivoGeral:
                'Investigar a mediação docente na alfabetização à luz das competências de leitura da BNCC.',
            objetivosEspecificos: [
                'Expor os marcos da BNCC para a alfabetização nos anos iniciais',
                'Analisar o conceito de mediação proposto no documento curricular nacional',
                'Discutir a aplicação das diretrizes frente às dificuldades de leitura dos estudantes'
            ],
            preservaElementosOriginais: false,
            motivo:
                'O recorte sobre a BNCC é pertinente ao curso de Pedagogia, mantém a natureza bibliográfica da pesquisa e apresenta estrutura metodológica coerente com título de extensão adequada.',
            origin: 'model'
        },
        {
            slotFinal: 4,
            optionId: 'OPT-04',
            candidateId: 3,
            phase: 'initial_semantic',
            titulo: 'LETRAMENTO NA ESCOLA PÚBLICA: práticas de mediação e leitura inicial',
            tituloAuditado: 'LETRAMENTO NA ESCOLA PÚBLICA: práticas de mediação e leitura inicial',
            descricaoVariacao:
                'Explora a mediação docente focada na inserção social da criança por meio do letramento e leitura funcional.',
            problema:
                'Como a mediação voltada ao letramento contribui para o desenvolvimento da leitura na escola pública?',
            objetivoGeral:
                'Compreender a importância da mediação docente no processo de letramento e alfabetização inicial.',
            objetivosEspecificos: [
                'Diferenciar alfabetização e letramento na perspectiva teórica contemporânea',
                'Descrever a mediação docente em contextos de letramento social',
                'Avaliar o impacto dessas práticas na superação de dificuldades de leitura'
            ],
            preservaElementosOriginais: false,
            motivo:
                'A variação para a perspectiva do letramento é útil e coerente, respeita a vedação de pesquisa de campo e alinha problema e objetivos de forma lógica com título de extensão adequada.',
            origin: 'model'
        },
        {
            slotFinal: 5,
            optionId: 'OPT-05',
            candidateId: 4,
            phase: 'initial_semantic',
            titulo: 'FORMAÇÃO DE PROFESSORES: mediação e dificuldades de leitura na alfabetização',
            tituloAuditado: 'FORMAÇÃO DE PROFESSORES: mediação e dificuldades de leitura na alfabetização',
            descricaoVariacao:
                'Aborda como a preparação acadêmica do pedagogo influencia sua capacidade mediadora na leitura inicial.',
            problema:
                'Qual a relação entre a formação docente e a eficácia da mediação frente às dificuldades de leitura?',
            objetivoGeral:
                'Discutir a influência da formação docente nas práticas de mediação da leitura nos anos iniciais.',
            objetivosEspecificos: [
                'Revisar a literatura sobre formação docente para a alfabetização',
                'Analisar os saberes necessários para a mediação efetiva da leitura',
                'Refletir sobre os desafios formativos para lidar com dificuldades escolares de leitura'
            ],
            preservaElementosOriginais: false,
            motivo:
                'O enfoque em formação docente é compatível com o Tema-E, propõe revisão de literatura sem prever coleta de dados empíricos e mantém clareza redacional com título de extensão adequada.',
            origin: 'model'
        },
        {
            slotFinal: 6,
            optionId: 'OPT-06',
            candidateId: 5,
            phase: 'initial_semantic',
            titulo: 'LITERATURA INFANTIL: a mediação docente como estímulo à leitura inicial',
            tituloAuditado: 'LITERATURA INFANTIL: a mediação docente como estímulo à leitura inicial',
            descricaoVariacao:
                'Enfoca o uso de textos literários como recurso principal para a mediação e superação de barreiras leitoras.',
            problema:
                'De que modo o uso da literatura infantil auxilia a mediação docente na alfabetização pública?',
            objetivoGeral:
                'Analisar o papel da literatura infantil como ferramenta de mediação docente na alfabetização.',
            objetivosEspecificos: [
                'Apresentar a função da literatura no desenvolvimento da leitura inicial',
                'Identificar formas de mediação docente com textos literários na escola pública',
                'Verificar como a literatura ajuda a superar dificuldades de compreensão leitora'
            ],
            preservaElementosOriginais: false,
            motivo:
                'A utilização da literatura infantil como recurso de mediação é um recorte válido, a proposta é estritamente bibliográfica e o conjunto metodológico é coeso com título de extensão adequada.',
            origin: 'model'
        },
        {
            slotFinal: 7,
            optionId: 'OPT-07',
            candidateId: 6,
            phase: 'initial_semantic',
            titulo: 'DIFICULDADES DE APRENDIZAGEM: a mediação docente na alfabetização pública',
            tituloAuditado: 'DIFICULDADES DE APRENDIZAGEM: a mediação docente na alfabetização pública',
            descricaoVariacao:
                'Foca na identificação e intervenção teórica sobre problemas específicos de aprendizagem da leitura no ensino público.',
            problema:
                'Como a literatura pedagógica caracteriza a mediação docente para alunos com dificuldades de leitura?',
            objetivoGeral:
                'Investigar práticas de mediação docente voltadas a estudantes com dificuldades de aprendizagem na leitura.',
            objetivosEspecificos: [
                'Classificar as principais dificuldades de leitura na fase de alfabetização',
                'Descrever intervenções mediadoras sugeridas por especialistas na literatura',
                'Discutir o papel do professor na inclusão de alunos com atraso na leitura'
            ],
            preservaElementosOriginais: false,
            motivo:
                'A proposta foca em dificuldades de aprendizagem sob a ótica da literatura pedagógica, respeitando as restrições metodológicas e mantendo a clareza com título de extensão adequada.',
            origin: 'model'
        },
        {
            slotFinal: 8,
            optionId: 'OPT-08',
            candidateId: 7,
            phase: 'initial_semantic',
            titulo: 'AVALIAÇÃO E MEDIAÇÃO: caminhos para a leitura nos anos iniciais',
            tituloAuditado: 'AVALIAÇÃO E MEDIAÇÃO: caminhos para a leitura nos anos iniciais',
            descricaoVariacao:
                'Examina como a avaliação diagnóstica serve de base para uma mediação docente assertiva e personalizada.',
            problema:
                'Como a avaliação diagnóstica subsidia a mediação docente no enfrentamento de dificuldades de leitura?',
            objetivoGeral:
                'Analisar a articulação entre avaliação e mediação docente no processo de alfabetização.',
            objetivosEspecificos: [
                'Estudar o conceito de avaliação mediadora no contexto da alfabetização',
                'Relacionar o diagnóstico de leitura ao planejamento da mediação docente',
                'Propor reflexões sobre o acompanhamento contínuo do aluno com dificuldade de leitura'
            ],
            preservaElementosOriginais: false,
            motivo:
                'O tema da avaliação mediadora é relevante e a proposta mantém-se no plano da análise teórica e bibliográfica, com plena coerência interna e título de extensão adequada.',
            origin: 'model'
        },
        {
            slotFinal: 9,
            optionId: 'OPT-09',
            candidateId: 8,
            phase: 'initial_semantic',
            titulo: 'TECNOLOGIAS NA ALFABETIZAÇÃO: mediação docente e o ensino da leitura',
            tituloAuditado: 'TECNOLOGIAS NA ALFABETIZAÇÃO: mediação docente e o ensino da leitura',
            descricaoVariacao:
                'Investiga o papel do professor como mediador no uso de recursos digitais para ensinar a ler na escola pública.',
            problema:
                'Como a mediação docente com recursos tecnológicos pode auxiliar no ensino da leitura inicial?',
            objetivoGeral:
                'Explorar o potencial da mediação docente mediada por tecnologias na alfabetização.',
            objetivosEspecificos: [
                'Identificar recursos digitais aplicáveis ao ensino da leitura na alfabetização',
                'Analisar a postura do professor mediador no ambiente digital de aprendizagem',
                'Discutir os limites e possibilidades das tecnologias na superação de dificuldades'
            ],
            preservaElementosOriginais: false,
            motivo:
                'A abordagem sobre tecnologias é compatível com a pesquisa bibliográfica solicitada, sem prever intervenção, e mantém o vínculo temático com título de extensão adequada.',
            origin: 'model'
        },
        {
            slotFinal: 10,
            optionId: 'OPT-10',
            candidateId: 9,
            phase: 'initial_semantic',
            titulo: 'POLÍTICA NACIONAL DE ALFABETIZAÇÃO: mediação e leitura na escola pública',
            tituloAuditado: 'POLÍTICA NACIONAL DE ALFABETIZAÇÃO: mediação e leitura na escola pública',
            descricaoVariacao:
                'Avalia as propostas de mediação e ensino da leitura contidas na PNA e seus reflexos na prática docente.',
            problema:
                'Quais as implicações da PNA para as práticas de mediação docente da leitura na escola pública?',
            objetivoGeral:
                'Analisar as diretrizes da Política Nacional de Alfabetização (PNA) sobre a mediação da leitura.',
            objetivosEspecificos: [
                'Descrever os pilares da PNA para o ensino da leitura nos anos iniciais',
                'Confrontar a proposta da PNA com as teorias clássicas de mediação docente',
                'Refletir sobre a aplicação dessas diretrizes no contexto da escola pública brasileira'
            ],
            preservaElementosOriginais: false,
            motivo:
                'A análise das diretrizes da PNA é pertinente ao contexto acadêmico, respeita a natureza bibliográfica do trabalho e possui estrutura lógica com título de extensão adequada.',
            origin: 'model'
        }
    ])
});

export function clonePreservedConsolidatedBase(): EditheConsolidatedBase {
    return {
        contextoAcademico: DIV002_V6_PRESERVED_BATCH.baseSnapshot.contextoAcademico,
        nivelETipo: DIV002_V6_PRESERVED_BATCH.baseSnapshot.nivelETipo,
        temaDelimitado: DIV002_V6_PRESERVED_BATCH.baseSnapshot.temaDelimitado,
        problemaPesquisa: DIV002_V6_PRESERVED_BATCH.baseSnapshot.problemaPesquisa,
        objetivoGeral: DIV002_V6_PRESERVED_BATCH.baseSnapshot.objetivoGeral,
        objetivosEspecificos: [...DIV002_V6_PRESERVED_BATCH.baseSnapshot.objetivosEspecificos],
        condicoesRestricoes: DIV002_V6_PRESERVED_BATCH.baseSnapshot.condicoesRestricoes,
        pendenciasVerificacao: DIV002_V6_PRESERVED_BATCH.baseSnapshot.pendenciasVerificacao
    };
}

export function clonePreservedRecords(): EditheRecordItem[] {
    return DIV002_V6_PRESERVED_BATCH.recordsSnapshot.map(r => ({ ...r }));
}

export function clonePreservedOptions(): EditheResearchOption[] {
    return DIV002_V6_PRESERVED_BATCH.opcoesFinais.map(opt => ({
        ...opt,
        objetivosEspecificos: [...opt.objetivosEspecificos]
    }));
}

export function clonePreservedApprovedDetails(): EditheApprovedThemeAuditRecord[] {
    return DIV002_V6_PRESERVED_BATCH.approvedDetails.map(d => ({
        ...d,
        objetivosEspecificos: [...d.objetivosEspecificos]
    }));
}

export function createPreservedTenThemesTelemetry(): EditheTenThemesTelemetry {
    return {
        cacheSchemaVersion: EDITHE_THEMES_CACHE_VERSION,
        fromCache: true,
        effectiveCourse: DIV002_V6_PRESERVED_BATCH.effectiveCourse,
        baseFingerprint: DIV002_V6_PRESERVED_BATCH.baseFingerprint,
        themesGenerationFingerprint: DIV002_V6_PRESERVED_BATCH.themesGenerationFingerprint,
        baseSnapshot: clonePreservedConsolidatedBase(),
        recordsSnapshot: clonePreservedRecords(),
        supersededRulesHistory: DIV002_SUPERSEDED_RULES_HISTORY,
        totalAiCalls: 0,
        calls: [],
        callTraces: [],
        initialFormalAccepted: 10,
        initialSemanticAccepted: 10,
        repairedFormalAccepted: 0,
        repairedSemanticAccepted: 0,
        approvedDetails: clonePreservedApprovedDetails(),
        rejectedDetails: []
    };
}

export function isSessionUsingPreservedDiv002Batch(
    session: EditheSessionState | null | undefined
): boolean {
    if (!session) return false;
    return session.pathwayBadge === DIV002_PRESERVED_PATHWAY_BADGE;
}

/**
 * Hidrata determinísticamente o estado da aplicação com a base original do Tema-E e as 10 opções
 * reais preservadas de `artifacts/div002_v6_sem02_evidence.json`, realizando 0 chamadas à IA.
 */
export function hydrateStateWithPreservedDiv002V6Batch(state: AppPipelineStateSlice): void {
    const base = clonePreservedConsolidatedBase();
    const records = clonePreservedRecords();
    const options = clonePreservedOptions();
    const audit = createPreservedTenThemesTelemetry();

    const initialSession = EditheAgent.createInitialState(DIV002_V6_PRESERVED_BATCH.effectiveCourse);
    const session: EditheSessionState = {
        ...initialSession,
        active: true,
        paused: false,
        startedForCourse: DIV002_V6_PRESERVED_BATCH.effectiveCourse,
        initialCourseVerified: true,
        currentStep: 'CONFIRMED',
        stepLabel: 'Conferência do Lote Real Preservado (DIV-002 v6)',
        pathwayBadge: DIV002_PRESERVED_PATHWAY_BADGE,
        centralHeadline: 'Base do Tema-E confirmada e lote real de 10 opções preservado para conferência.',
        centralHelper:
            'Examine abaixo as 10 opções já geradas em artifacts/div002_v6_sem02_evidence.json (0 chamadas à IA). A regeneração está bloqueada para preservar o lote.',
        centralProposal: null,
        pendingVerification: null,
        simulatedAction: 'Lote real preservado carregado (0 chamadas à IA)',
        uiMode: 'themes_10',
        activeField: null,
        quickOptions: [],
        messages: [
            {
                role: 'edithe',
                text: `As 10 opções de pesquisa já geradas e auditadas em ${DIV002_PRESERVED_ARTIFACT_PATH} foram disponibilizadas para conferência sem novas chamadas à IA. O Tema-E original permanece preservado intacto em consolidatedBase. As observações de precisão de OPT-03, OPT-08 e OPT-10 estão sinalizadas na revisão sem modificação silenciosa dos textos originais.`,
                simulatedAction: 'Disponibilizou as 10 opções reais preservadas sem regenerar o lote',
                timestamp: 'Lote Preservado'
            }
        ],
        records,
        baseConfirmedByStudent: true,
        consolidatedBase: base,
        generatedThemes10: options,
        generatedThemes10Audit: audit,
        provisionalOptionId: null,
        confirmedOptionFrom10: null,
        selectedThemeFrom10: '',
        pendingQuestionBeforePause: ''
    };

    state.course = DIV002_V6_PRESERVED_BATCH.effectiveCourse;
    state.theme = '';
    state.editheSession = session;
    state.editheLink = captureBaseConfirmationSnapshot({
        session,
        currentCourse: DIV002_V6_PRESERVED_BATCH.effectiveCourse,
        previousLink: createEmptyEditheLink()
    });
    state.matrizAtiva = null;
    state.matrizOrigem = null;
    state.matrizRastreabilidadeEdithe = null;
}

export interface Div002EngineHandoffDemonstration {
    stage: 'AGUARDANDO_ESCOLHA' | 'SELECAO_PROVISORIA_BLOQUEADA' | 'OPCAO_CONFIRMADA_PRONTA_PARA_MOTOR';
    aiCallsDuringConference: 0;
    temaEOriginal: EditheConsolidatedBase;
    temaEFingerprintAtual: string;
    temaEFingerprintOriginal: string;
    temaEPreservedIntact: boolean;
    provisionalOption: EditheResearchOption | null;
    confirmedOption: EditheResearchOption | null;
    precisionObservation: Div002PrecisionObservation | null;
    evaluation: EditheLinkEvaluation;
    pipelineMode: string;
    pendingReasons: string[];
    matrizEntregueAoMotor: MatrizMetodologica | null;
    rastreabilidadeMotor: MatrizRastreabilidadeEdithe | null;
}

/**
 * Calcula de forma 100% determinística (0 chamadas à IA) o estado atual da revisão, seleção provisória,
 * confirmação explícita, preservação do Tema-E e a exata MatrizMetodologica que segue ao motor.
 */
export function buildDiv002EngineHandoffDemonstration(
    state: Pick<AppPipelineStateSlice, 'course' | 'theme' | 'editheSession' | 'editheLink'>
): Div002EngineHandoffDemonstration | null {
    const session = state.editheSession;
    if (!session || !session.consolidatedBase) return null;

    const temaEOriginal = {
        ...session.consolidatedBase,
        objetivosEspecificos: [...(session.consolidatedBase.objetivosEspecificos || [])]
    };
    const temaEFingerprintAtual = computeBaseFingerprint(temaEOriginal);
    const temaEFingerprintOriginal =
        state.editheLink?.originTemaEBaseFingerprint || DIV002_V6_PRESERVED_BATCH.baseFingerprint;
    const temaEPreservedIntact =
        temaEFingerprintAtual === temaEFingerprintOriginal &&
        temaEOriginal.temaDelimitado ===
            (state.editheLink?.originTemaETitle || DIV002_V6_PRESERVED_BATCH.baseSnapshot.temaDelimitado);

    const optionsList = Array.isArray(session.generatedThemes10)
        ? (session.generatedThemes10.filter(o => typeof o === 'object' && o !== null) as EditheResearchOption[])
        : [];

    const provisionalOption = session.provisionalOptionId
        ? optionsList.find(o => o.id === session.provisionalOptionId) || null
        : null;

    const evaluation = evaluateEditheLink(state);
    let confirmedOption: EditheResearchOption | null = null;
    if (evaluation.mode === 'EDITHE_SINCRONIZADO' && state.editheLink?.confirmedOptionId) {
        confirmedOption =
            optionsList.find(o => o.id === state.editheLink?.confirmedOptionId) ||
            (session.confirmedOptionFrom10
                ? {
                      id: session.confirmedOptionFrom10.optionId,
                      titulo: session.confirmedOptionFrom10.titulo,
                      descricaoVariacao: session.confirmedOptionFrom10.descricaoVariacao,
                      enfoqueVariacao: session.confirmedOptionFrom10.descricaoVariacao,
                      problema: session.confirmedOptionFrom10.problema,
                      objetivoGeral: session.confirmedOptionFrom10.objetivoGeral,
                      objetivosEspecificos: [...session.confirmedOptionFrom10.objetivosEspecificos],
                      originBaseFingerprint: session.confirmedOptionFrom10.originBaseFingerprint,
                      originThemesFingerprint: session.confirmedOptionFrom10.originThemesFingerprint,
                      preservaElementosOriginais: session.confirmedOptionFrom10.preservaElementosOriginais
                  }
                : null);
    }

    if (confirmedOption && evaluation.isSynchronized) {
        const optionEffectiveBase = {
            problemaPesquisa: confirmedOption.problema,
            objetivoGeral: confirmedOption.objetivoGeral,
            objetivosEspecificos: [...confirmedOption.objetivosEspecificos]
        };
        const matrizEntregueAoMotor = buildMatrizFromConfirmedBase(
            confirmedOption.titulo,
            optionEffectiveBase
        );
        const rastreabilidadeMotor: MatrizRastreabilidadeEdithe = {
            origem: 'OPCAO_PESQUISA_CONFIRMADA',
            confirmedOptionId: confirmedOption.id,
            confirmedOptionFingerprint:
                state.editheLink?.confirmedOptionFingerprint || computeResearchOptionFingerprint(confirmedOption),
            confirmedBaseFingerprint:
                state.editheLink?.confirmedBaseFingerprint || computeBaseFingerprint(optionEffectiveBase),
            originTemaETitle:
                state.editheLink?.originTemaETitle || temaEOriginal.temaDelimitado,
            originTemaEBaseFingerprint: temaEFingerprintOriginal,
            preservaElementosOriginais: Boolean(confirmedOption.preservaElementosOriginais)
        };
        return {
            stage: 'OPCAO_CONFIRMADA_PRONTA_PARA_MOTOR',
            aiCallsDuringConference: 0,
            temaEOriginal,
            temaEFingerprintAtual,
            temaEFingerprintOriginal,
            temaEPreservedIntact,
            provisionalOption,
            confirmedOption,
            precisionObservation: getDiv002PrecisionObservation(confirmedOption.id),
            evaluation,
            pipelineMode: evaluation.mode,
            pendingReasons: evaluation.pendingReasons,
            matrizEntregueAoMotor,
            rastreabilidadeMotor
        };
    }

    if (provisionalOption) {
        return {
            stage: 'SELECAO_PROVISORIA_BLOQUEADA',
            aiCallsDuringConference: 0,
            temaEOriginal,
            temaEFingerprintAtual,
            temaEFingerprintOriginal,
            temaEPreservedIntact,
            provisionalOption,
            confirmedOption: null,
            precisionObservation: getDiv002PrecisionObservation(provisionalOption.id),
            evaluation,
            pipelineMode: evaluation.mode,
            pendingReasons: evaluation.pendingReasons,
            matrizEntregueAoMotor: null,
            rastreabilidadeMotor: null
        };
    }

    return {
        stage: 'AGUARDANDO_ESCOLHA',
        aiCallsDuringConference: 0,
        temaEOriginal,
        temaEFingerprintAtual,
        temaEFingerprintOriginal,
        temaEPreservedIntact,
        provisionalOption: null,
        confirmedOption: null,
        precisionObservation: null,
        evaluation,
        pipelineMode: evaluation.mode,
        pendingReasons: evaluation.pendingReasons,
        matrizEntregueAoMotor: null,
        rastreabilidadeMotor: null
    };
}
