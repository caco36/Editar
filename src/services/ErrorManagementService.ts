import { SystemConfig } from "../config/SystemConfig.js";

export type ErrorRecordOrigin =
    | 'falha_codigo'
    | 'ia'
    | 'interpretacao_requisito'
    | 'mudanca_requisito'
    | 'servico_externo'
    | 'ocorrencia_tecnica';

export type ErrorRecordStatus =
    | 'registrado'
    | 'em_analise'
    | 'em_redefinicao_requisito'
    | 'em_correcao'
    | 'aguardando_validacao'
    | 'encerrado';

export type ErrorEvidenceType =
    | 'documento'
    | 'artefato'
    | 'teste'
    | 'log'
    | 'print_nota';

export type TechnicalTestValidationStatus =
    | 'nao_executado'
    | 'aprovado_mocks'
    | 'aprovado'
    | 'parcial'
    | 'reprovado';

export type UserAcceptanceStatus =
    | 'pendente'
    | 'aceite_restrito'
    | 'aceito'
    | 'rejeitado';

export interface ErrorLocation {
    fase: string;
    modulo: string;
    etapa: string;
}

export interface ErrorEvidenceItem {
    id: string;
    tipo: ErrorEvidenceType;
    referencia: string;
    descricao: string;
    registradoEm: string;
}

export interface ErrorFieldChange {
    campo: string;
    antes: string;
    depois: string;
}

export interface ErrorHistoryEntry {
    id: string;
    dataHora: string;
    tipoEvento:
        | 'cadastro_inicial'
        | 'atualizacao_diagnostico'
        | 'mudanca_requisito'
        | 'correcao_registrada'
        | 'transicao_situacao'
        | 'evidencia_adicionada'
        | 'validacao_testes'
        | 'aceite_usuario'
        | 'ocorrencia_automatica';
    autorOuFonte: string;
    resumo: string;
    diagnosticoAnteriorPreservado?: string;
    alteracoes?: ErrorFieldChange[];
}

export interface ErrorTechnicalTestsValidation {
    status: TechnicalTestValidationStatus;
    suiteOuComando: string;
    resumoResultado: string;
    evidenciaTeste: string;
    atualizadoEm: string;
}

export interface ErrorUserAcceptanceValidation {
    status: UserAcceptanceStatus;
    confirmadoPor: string;
    escopoOuRestricao: string;
    evidenciaAceite: string;
    confirmadoEm: string;
}

export interface ErrorValidationRecord {
    testes: ErrorTechnicalTestsValidation;
    aceiteUsuario: ErrorUserAcceptanceValidation;
}

export interface ErrorRecord {
    id: string;
    titulo: string;
    descricao: string;
    localizacao: ErrorLocation;
    esperado: string;
    ocorrido: string;
    origem: ErrorRecordOrigin;
    situacao: ErrorRecordStatus;
    registroAutomatico: boolean;
    defeitoConfirmado: boolean;
    diagnosticoInicial: string;
    diagnosticoAtual: string;
    evidencias: ErrorEvidenceItem[];
    historico: ErrorHistoryEntry[];
    validacao: ErrorValidationRecord;
    criadoEm: string;
    atualizadoEm: string;
}

export interface ErrorSearchFilters {
    busca?: string;
    identificador?: string;
    situacao?: ErrorRecordStatus | 'todos' | '';
    origem?: ErrorRecordOrigin | 'todos' | '';
    modulo?: string;
}

export interface CreateErrorRecordInput {
    id?: string;
    titulo: string;
    descricao: string;
    localizacao: ErrorLocation;
    esperado: string;
    ocorrido: string;
    origem: ErrorRecordOrigin;
    situacao?: ErrorRecordStatus;
    diagnosticoInicial?: string;
    diagnosticoAtual?: string;
    defeitoConfirmado?: boolean;
    registroAutomatico?: boolean;
    autorOuFonte?: string;
    evidenciasIniciais?: Array<Omit<ErrorEvidenceItem, 'id' | 'registradoEm'> & { id?: string; registradoEm?: string }>;
    validacaoInicial?: Partial<{
        testes: Partial<ErrorTechnicalTestsValidation>;
        aceiteUsuario: Partial<ErrorUserAcceptanceValidation>;
    }>;
}

export interface UpdateErrorRecordPatch {
    titulo?: string;
    descricao?: string;
    localizacao?: Partial<ErrorLocation>;
    esperado?: string;
    ocorrido?: string;
    origem?: ErrorRecordOrigin;
    situacao?: ErrorRecordStatus;
    diagnosticoAtual?: string;
    defeitoConfirmado?: boolean;
    notaHistorico?: string;
    tipoEvento?: ErrorHistoryEntry['tipoEvento'];
    autorOuFonte?: string;
}

export interface StorageAdapter {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem?(key: string): void;
}

export interface SystemLogEntryLike {
    id?: number | string;
    module?: string;
    agent?: string;
    time?: string;
    timestamp?: string;
    status: string;
    msg: string;
}

export const ERROR_MANAGEMENT_STORAGE_KEY = 'alfa_error_management_v1';

export const ORIGIN_LABELS: Record<ErrorRecordOrigin, string> = {
    falha_codigo: 'Falha de código',
    ia: 'Comportamento de IA',
    interpretacao_requisito: 'Interpretação de requisito',
    mudanca_requisito: 'Mudança de requisito',
    servico_externo: 'Serviço externo / infraestrutura',
    ocorrencia_tecnica: 'Ocorrência técnica (não confirmada)'
};

export const STATUS_LABELS: Record<ErrorRecordStatus, string> = {
    registrado: 'Registrado',
    em_analise: 'Em análise',
    em_redefinicao_requisito: 'Em redefinição de requisito',
    em_correcao: 'Em correção',
    aguardando_validacao: 'Aguardando validação',
    encerrado: 'Encerrado'
};

export const EVIDENCE_TYPE_LABELS: Record<ErrorEvidenceType, string> = {
    documento: 'Documento formal',
    artefato: 'Artefato JSON / arquivo',
    teste: 'Resultado de teste',
    log: 'Log do sistema',
    print_nota: 'Print / observação'
};

export const TEST_STATUS_LABELS: Record<TechnicalTestValidationStatus, string> = {
    nao_executado: 'Não executado',
    aprovado_mocks: 'Aprovado (mocks / determinístico)',
    aprovado: 'Aprovado',
    parcial: 'Parcial',
    reprovado: 'Reprovado'
};

export const USER_ACCEPTANCE_LABELS: Record<UserAcceptanceStatus, string> = {
    pendente: 'Pendente (sem aceite)',
    aceite_restrito: 'Aceite restrito',
    aceito: 'Aceito pelo usuário',
    rejeitado: 'Rejeitado'
};

const AUTOMATIC_FAILURE_LOG_STATUSES = new Set([
    'ERROR',
    'CRITICAL',
    'FALHA',
    'EXCEPTION',
    'INDEFERIDO',
    'FATAL'
]);

export function sanitizeErrorManagementText(raw: string): string {
    if (!raw) return '';
    return String(raw)
        .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_API_KEY]')
        .replace(/(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi, '$1[REDACTED_TOKEN]')
        .replace(/((?:api[_-]?key|token|secret|password|authorization)\s*[:=]\s*["']?)[^\s"',;]+/gi, '$1[REDACTED]');
}

function nowFormatted(): string {
    return new Date().toISOString();
}

function normalizeRecordId(rawId: string): string {
    return String(rawId || '')
        .trim()
        .toUpperCase()
        .replace(/\s+/g, '-')
        .replace(/[^A-Z0-9._-]/g, '');
}

function computeConfirmedDefectFlag(
    origem: ErrorRecordOrigin,
    situacao: ErrorRecordStatus,
    registroAutomatico: boolean,
    requestedFlag?: boolean
): boolean {
    // Regra mandatória: mudanças/interpretações de requisito e ocorrências automáticas nunca são classificadas como defeito de código confirmado.
    if (
        registroAutomatico ||
        origem === 'mudanca_requisito' ||
        origem === 'interpretacao_requisito' ||
        origem === 'ocorrencia_tecnica' ||
        situacao === 'em_redefinicao_requisito'
    ) {
        return false;
    }
    if (typeof requestedFlag === 'boolean') {
        return requestedFlag;
    }
    return origem === 'falha_codigo';
}

function buildCanonicalSeedRecords(): ErrorRecord[] {
    const div001: ErrorRecord = {
        id: 'DIV-001',
        titulo: 'Substituição silenciosa da base metodológica confirmada na EDITHE ao gerar Sumário',
        descricao:
            'Ao processar a estrutura após concluir a orientação na EDITHE, o fluxo anterior invocava GenesisAI.generateMatriz incondicionalmente, descartando problemaPesquisa, objetivoGeral e objetivosEspecificos confirmados pelo usuário. Na conferência técnica também foram identificadas e corrigidas duas brechas residuais associadas (DIV-001.A na restauração legada e DIV-001.B em concorrência/flags residuais).',
        localizacao: {
            fase: 'Fase 1 — Estruturação Pré-Textual e Sumário',
            modulo: 'Ponte EDITHE → Matriz / Sumário (EditheMatrixBridge & index.tsx)',
            etapa: 'Processamento da Estrutura e Auditoria Metodológica'
        },
        esperado:
            'Reutilizar literalmente (1:1) problemaPesquisa, objetivoGeral e objetivosEspecificos confirmados na EDITHE (0 chamadas a GenesisAI.generateMatriz no modo sincronizado), manter o caminho direto apenas quando não houver jornada EDITHE e reter em revisão explícita (EDITHE_REVISAO) sessões incompletas, alteradas, legadas sem correspondência ordenada estrita ou com mutação concorrente durante auditMatriz.',
        ocorrido:
            'Antes da correção, index.tsx executava GenesisAI.generateMatriz(course, theme) mesmo com jornada EDITHE concluída, substituindo problema e objetivos sem aviso. Durante a auditoria intermediária, detectaram-se ainda DIV-001.A (uso de .includes em restauração legada aceitando inversão/substring) e DIV-001.B (corrida durante await auditMatriz e avanço por flags residuais).',
        origem: 'falha_codigo',
        situacao: 'encerrado',
        registroAutomatico: false,
        defeitoConfirmado: true,
        diagnosticoInicial:
            'Chamada incondicional a GenesisAI.generateMatriz em index.tsx descartava a base consolidada (consolidatedBase) da sessão EDITHE ao processar o sumário, inexistindo vínculo formal persistido entre o tema escolhido e os delimitadores metodológicos confirmados.',
        diagnosticoAtual:
            'Corrigido em src/logic/EditheMatrixBridge.ts e index.tsx com separação estrita dos modos CAMINHO_DIRETO, EDITHE_SINCRONIZADO e EDITHE_REVISAO, correspondência exata ordenada na migração legada (DIV-001.A) e guarda de concorrência por snapshot com revalidação em canAdvanceWithValidatedSummary (DIV-001.B).',
        evidencias: [
            {
                id: 'EV-DIV001-01',
                tipo: 'documento',
                referencia: 'docs/REGISTRO_DIV_001.md',
                descricao:
                    'Registro formal de encerramento da DIV-001 documentando escopo resolvido, DIV-001.A, DIV-001.B, aceite restrito e limitações conhecidas (ausência de artefato histórico pré-correção para comparação pareada).',
                registradoEm: '2026-10-29T00:00:00.000Z'
            },
            {
                id: 'EV-DIV001-02',
                tipo: 'teste',
                referencia: 'test_div001.ts',
                descricao:
                    'Suíte determinística automatizada com 12/12 cenários aprovados (fluxo sincronizado 1:1, caminho direto, bloqueios EDITHE_REVISAO, regressão legada DIV-001.A e concorrência DIV-001.B).',
                registradoEm: '2026-10-29T00:05:00.000Z'
            },
            {
                id: 'EV-DIV001-03',
                tipo: 'artefato',
                referencia: 'src/logic/EditheMatrixBridge.ts',
                descricao:
                    'Módulo de ponte e guardas de sincronia entre a base consolidada da EDITHE, os campos Curso/Tema e o pipeline de Sumário.',
                registradoEm: '2026-10-29T00:10:00.000Z'
            }
        ],
        historico: [
            {
                id: 'HIST-DIV001-01',
                dataHora: '2026-10-29T00:00:00.000Z',
                tipoEvento: 'cadastro_inicial',
                autorOuFonte: 'Auditoria Técnica do Projeto',
                resumo:
                    'Diagnóstico inicial registrado: perda silenciosa da base metodológica confirmada na EDITHE por chamada incondicional a GenesisAI.generateMatriz em index.tsx.'
            },
            {
                id: 'HIST-DIV001-02',
                dataHora: '2026-10-29T00:15:00.000Z',
                tipoEvento: 'correcao_registrada',
                autorOuFonte: 'Engenharia / Conferência Técnica',
                resumo:
                    'Implementação da ponte EditheMatrixBridge e correção das brechas residuais DIV-001.A (comparação exata ordenada em restauração legada) e DIV-001.B (proteção contra mutação concorrente durante auditMatriz e revalidação de avanço).',
                diagnosticoAnteriorPreservado:
                    'Chamada incondicional a GenesisAI.generateMatriz em index.tsx descartava a base consolidada (consolidatedBase) da sessão EDITHE ao processar o sumário, inexistindo vínculo formal persistido entre o tema escolhido e os delimitadores metodológicos confirmados.'
            },
            {
                id: 'HIST-DIV001-03',
                dataHora: '2026-10-29T00:25:00.000Z',
                tipoEvento: 'validacao_testes',
                autorOuFonte: 'Suíte test_div001.ts',
                resumo:
                    'Validação técnica concluída com 12/12 cenários aprovados em test_div001.ts, verificação TypeScript (tsc --noEmit) e compilação Vite sem erros.'
            },
            {
                id: 'HIST-DIV001-04',
                dataHora: '2026-10-29T00:30:00.000Z',
                tipoEvento: 'aceite_usuario',
                autorOuFonte: 'Conferência e aceite no chat (docs/REGISTRO_DIV_001.md)',
                resumo:
                    'Encerramento registrado com aceite restrito exclusivamente ao escopo analisado da DIV-001 (incluindo DIV-001.A e DIV-001.B), sem estender cobertura para DIV-002, DIV-011 ou demais divergências.'
            }
        ],
        validacao: {
            testes: {
                status: 'aprovado',
                suiteOuComando: 'npx --no-install tsx test_div001.ts',
                resumoResultado:
                    '12/12 cenários determinísticos aprovados (incluindo DIV-001.A e DIV-001.B), tsc --noEmit e vite build sem erros.',
                evidenciaTeste: 'test_div001.ts',
                atualizadoEm: '2026-10-29T00:25:00.000Z'
            },
            aceiteUsuario: {
                status: 'aceite_restrito',
                confirmadoPor: 'Aceite restrito registrado na auditoria do usuário (chat / REGISTRO_DIV_001)',
                escopoOuRestricao:
                    'Aceite restrito exclusivamente ao escopo analisado da DIV-001 (DIV-001, DIV-001.A e DIV-001.B). Não cobre nem aprova DIV-002, DIV-011 ou outras divergências; sem artefato histórico pré-correção persistido para comparação pareada.',
                evidenciaAceite: 'docs/REGISTRO_DIV_001.md',
                confirmadoEm: '2026-10-29T00:30:00.000Z'
            }
        },
        criadoEm: '2026-10-29T00:00:00.000Z',
        atualizadoEm: '2026-10-29T00:30:00.000Z'
    };

    const div002: ErrorRecord = {
        id: 'DIV-002',
        titulo: 'Criação, seleção e entrega das 10 opções de pesquisa derivadas do Tema-E na EDITHE',
        descricao:
            'Atualização funcional da criação das 10 opções de pesquisa a partir do Tema-E produzido pela EDITHE: permite variações úteis de enfoque com ajuste coerente de problema e objetivos quando necessário, preserva o Tema-E original, diferencia seleção provisória de confirmação final da opção e entrega os elementos confirmados ao motor de sumário.',
        localizacao: {
            fase: 'Fase 1 — Jornada Orientada EDITHE',
            modulo: 'Criação de 10 Opções de Pesquisa e Ponte Metodológica (EditheAgent, EditheJourneyUI & EditheMatrixBridge)',
            etapa: 'Etapa CONFIRMED — Derivação do Tema-E, Seleção Provisória, Confirmação e Entrega ao Sumário'
        },
        esperado:
            'Desenvolver 10 opções completas de pesquisa (identificador estável OPT-01..OPT-10, título 34–84 caracteres com dois-pontos, descrição da variação, problema, objetivo geral e objetivos específicos) a partir do Tema-E preservado, permitindo variação de enfoque coerente sem exigir repetição dos delimitadores do Tema-E nem mudanças artificiais, exigindo confirmação explícita da opção antes da entrega 1:1 ao motor de sumário e preservando o histórico das regras substituídas.',
        ocorrido:
            'Na regra anterior (mesma pesquisa idêntica e repetição cumulativa de todos os delimitadores em 34–84 caracteres), as baterias reais do SEM-02 apresentaram omissão recorrente de qualificadores compostos ("mediação docente" / "de leitura"). O requisito foi formalmente atualizado para criação de 10 opções completas de pesquisa derivadas do Tema-E (div002-v6), validada nos testes determinísticos com mocks (DET-01..DET-14 + DIV-001 12/12) e em verificação única real da geração das 10 opções (gemini-3-flash-preview, 2/4 tentativas, 0 reparos, 10/10 opções aprovadas em artifacts/div002_v6_sem02_evidence.json). Liberado o processamento do sumário a partir do lote preservado mantendo bloqueada a regeneração das 10 opções, e executada uma única geração real do sumário para a OPT-01 confirmada via GenesisAI.nameStructure (gemini-3-flash-preview, 1/1 tentativa ao provedor, sem fallback nem repetição automática, 0 chamadas a generateMatriz, Tema-E intacto, citações expressamente simuladas via SearchAgent.mockCollectCitations), registrada em artifacts/div002_opt01_sumario_evidence.json. Na análise do sumário gerado, os 3 objetivos específicos tiveram capítulos correspondentes (Caps. 2, 3 e 4), mas observaram-se subdetalhamento das dificuldades pedagógicas de leitura no Cap. 3 (restrito a diagnóstico genérico e fatores socioeconômicos) e inclusão de subseções sem justificativa na base da OPT-01 (4.1.2 sobre tecnologia na escola e 4.2.2 sobre formação continuada docente, além de extrapolação parcial em 4.1.3 sobre avaliação formativa e 2.2 sobre letramento). DIV-002 mantida aberta com aceite do usuário pendente.',
        origem: 'mudanca_requisito',
        situacao: 'aguardando_validacao',
        registroAutomatico: false,
        defeitoConfirmado: false,
        diagnosticoInicial:
            'Garantir que as 10 opções de título da etapa CONFIRMED preservem integralmente a mesma pesquisa confirmada (problema, objetivo geral e objetivos específicos), com auditoria semântica literal por ID, limite de 1 ciclo de reparo, invalidação ao alterar a base e persistência sanitizada de evidências.',
        diagnosticoAtual:
            'Execuções reais anteriores integralmente preservadas sem novas chamadas à IA (artifacts/div002_v6_sem02_evidence.json e artifacts/div002_opt01_sumario_evidence.json intactos). As 10 opções já geradas (OPT-01..OPT-10) estão disponibilizadas na interface de teste em modo estrito de conferência zero-IA (regeneração e novas chamadas à IA bloqueadas) para exame, seleção provisória e confirmação explícita, com observações de precisão sinalizadas na revisão de OPT-03, OPT-08 e OPT-10 sem modificação silenciosa dos elementos originais. Após escolha e confirmação, a interface demonstra lado a lado a MatrizMetodologica literal (1:1) entregue ao motor e o Tema-E original preservado intacto em consolidatedBase, registrando cada conferência na DIV-002 (EV-DIV002-CONF / HIST-DIV002-CONF-*) e mantendo a situação em "Aguardando validação" com aceite do usuário pendente até manifestação (HIST-DIV002-01..HIST-DIV002-12 preservados).',
        evidencias: [
            {
                id: 'EV-DIV002-01',
                tipo: 'artefato',
                referencia: 'artifacts/div002_test_evidence.json',
                descricao:
                    'Evidência histórica sanitizada da bateria real SEM-01 com 9 candidatos em gemini-3-flash-preview sob a regra anterior.',
                registradoEm: '2026-10-29T01:00:00.000Z'
            },
            {
                id: 'EV-DIV002-02',
                tipo: 'artefato',
                referencia: 'artifacts/div002_sem02_evidence.json',
                descricao:
                    'Evidência histórica sanitizada da 1ª execução real isolada do SEM-02 sob a regra anterior substituída.',
                registradoEm: '2026-10-29T01:20:00.000Z'
            },
            {
                id: 'EV-DIV002-03',
                tipo: 'artefato',
                referencia: 'artifacts/div002_sem02_run2_evidence.json',
                descricao:
                    'Evidência histórica sanitizada da 2ª execução real isolada do SEM-02 sob a regra anterior substituída.',
                registradoEm: '2026-10-29T01:40:00.000Z'
            },
            {
                id: 'EV-DIV002-04',
                tipo: 'teste',
                referencia: 'artifacts/div002_det_evidence.json',
                descricao:
                    'Evidência sanitizada da suíte determinística com mocks (div002-v6 em test_div002.ts --only=det, 0 chamadas reais à IA).',
                registradoEm: '2026-10-29T03:00:00.000Z'
            },
            {
                id: 'EV-DIV002-05',
                tipo: 'teste',
                referencia: 'test_div002.ts',
                descricao:
                    'Suíte determinística atualizada para a especificação funcional div002-v6 (opções completas, ajuste redacional da OPT-03 simulada, Tema-E preservado, seleção provisória vs confirmação final, entrega à matriz e registro das regras substituídas).',
                registradoEm: '2026-10-30T01:32:47.000Z'
            },
            {
                id: 'EV-DIV002-06',
                tipo: 'artefato',
                referencia: 'artifacts/div002_v6_sem02_evidence.json',
                descricao:
                    'Evidência sanitizada separada da verificação real única do fluxo div002-v6 (SEM-02 em gemini-3-flash-preview sem fallback nem repetição automática: 2 requisições/tentativas de orçamento máx. 4, 0 ciclos de reparo, 10/10 opções completas geradas e aprovadas).',
                registradoEm: '2026-10-30T01:33:51.564Z'
            },
            {
                id: 'EV-DIV002-07',
                tipo: 'print_nota',
                referencia: 'src/config/Div002PreservedV6Fixture.ts <- artifacts/div002_v6_sem02_evidence.json',
                descricao:
                    'Disponibilização integral do lote real preservado (OPT-01..OPT-10 + pareceres originais) na interface de teste com 0 novas chamadas à IA, regeneração bloqueada, sinalização de revisão em OPT-03, OPT-08 e OPT-10 sem edição silenciosa e demonstração determinística da base entregue ao motor preservando o Tema-E.',
                registradoEm: '2026-10-30T01:55:00.000Z'
            },
            {
                id: 'EV-DIV002-08',
                tipo: 'documento',
                referencia: 'docs/REGISTRO_DIV_002.md',
                descricao:
                    'Registro documental da trilha de auditoria da DIV-002: preserva integralmente o evento HIST-DIV002-09 e formaliza em HIST-DIV002-10 a manutenção do aceite como pendente (conforme esclarecimento do usuário de que somente avaliará pelo fluxo completo) junto ao diagnóstico técnico de integração com o sumário.',
                registradoEm: '2026-10-30T15:36:00.000Z'
            },
            {
                id: 'EV-DIV002-09',
                tipo: 'teste',
                referencia: 'test_div002.ts (DET-13 / DET-14) + test_div001.ts',
                descricao:
                    'Verificação técnica local (0 chamadas à IA) comprovando entrega literal 1:1 da opção confirmada ao executeSummaryStructurePipeline, liberação controlada do sumário no lote preservado com cabeçalho estrito x-div002-strict-test-mode=1 (máx. 1 tentativa), manutenção do bloqueio de regeneração das 10 opções e preservação integral da DIV-001 (12/12).',
                registradoEm: '2026-10-30T16:10:00.000Z'
            },
            {
                id: 'EV-DIV002-10',
                tipo: 'artefato',
                referencia: 'artifacts/div002_opt01_sumario_evidence.json',
                descricao:
                    'Evidência sanitizada (sem credenciais) da execução real única de GenesisAI.nameStructure para a OPT-01 confirmada (gemini-3-flash-preview, 1/1 tentativa ao provedor em 58.951 ms, 0 fallbacks, 0 repetições automáticas, 0 execuções de generateMatriz, lote preservado e Tema-E intactos, citações SearchAgent.mockCollectCitations expressamente identificadas como simuladas/MOCK), contendo entrada enviada, resposta bruta recebida e sumário final renderizado (22 páginas).',
                registradoEm: '2026-10-30T17:16:36.515Z'
            }
        ],
        historico: [
            {
                id: 'HIST-DIV002-01',
                dataHora: '2026-10-29T00:45:00.000Z',
                tipoEvento: 'cadastro_inicial',
                autorOuFonte: 'Auditoria Técnica do Projeto',
                resumo:
                    'Registro inicial da DIV-002 para assegurar preservação da base metodológica confirmada nos 10 títulos, auditoria literal por ID, teto de 1 reparo e evidência JSON sanitizada em sucesso ou falha.'
            },
            {
                id: 'HIST-DIV002-02',
                dataHora: '2026-10-29T01:10:00.000Z',
                tipoEvento: 'correcao_registrada',
                autorOuFonte: 'Verificação SEM-01 + Mocks (DET-09b / DET-09c)',
                resumo:
                    'Ajuste do validador local de pareceres para distinguir omissão legítima apontada no ID 7 (mantendo origem model) de alegação textual falsa no ID 1 ("anos iniciais públicos").',
                diagnosticoAnteriorPreservado:
                    'Garantir que as 10 opções de título da etapa CONFIRMED preservem integralmente a mesma pesquisa confirmada (problema, objetivo geral e objetivos específicos), com auditoria semântica literal por ID, limite de 1 ciclo de reparo, invalidação ao alterar a base e persistência sanitizada de evidências.'
            },
            {
                id: 'HIST-DIV002-03',
                dataHora: '2026-10-29T01:45:00.000Z',
                tipoEvento: 'atualizacao_diagnostico',
                autorOuFonte: 'Execuções reais SEM-02 (artifacts/div002_sem02_*.json)',
                resumo:
                    'Duas execuções reais isoladas do SEM-02 com gemini-3-flash-preview evidenciaram compressão excessiva dos títulos sob a faixa de 34–84 caracteres, omitindo o qualificador docente em "mediação docente" ou suprimindo "de leitura".'
            },
            {
                id: 'HIST-DIV002-04',
                dataHora: '2026-10-29T02:00:00.000Z',
                tipoEvento: 'validacao_testes',
                autorOuFonte: 'Suíte determinística test_div002.ts (--only=det)',
                resumo:
                    'Implementada e validada com mocks a trava determinística DET-11 para expressões compostas de agente ("mediação docente"), preservando DET-01..DET-10 e DIV-001 sem novas chamadas reais. Exit code 0 nos mocks não encerrou a DIV-002.'
            },
            {
                id: 'HIST-DIV002-05',
                dataHora: '2026-10-29T02:15:00.000Z',
                tipoEvento: 'mudanca_requisito',
                autorOuFonte: 'Definição do Produto / Usuário',
                resumo:
                    'Classificada explicitamente como Mudança de requisito e situada como "Em redefinição de requisito", preservando integralmente o diagnóstico e as evidências anteriores sem confundi-la com defeito confirmado de código e sem encerrar a DIV-002.',
                diagnosticoAnteriorPreservado:
                    'Lotes gerados sob restrição simultânea de 34–84 caracteres, formato com dois-pontos e preservação de todos os delimitadores apresentaram omissão recorrente do agente composto em chamadas reais.'
            },
            {
                id: 'HIST-DIV002-06',
                dataHora: '2026-10-29T03:00:00.000Z',
                tipoEvento: 'correcao_registrada',
                autorOuFonte: 'Implementação da Atualização Funcional DIV-002 (div002-v6)',
                resumo:
                    'Implementada a Atualização Funcional da DIV-002: criação de 10 opções completas de pesquisa a partir do Tema-E preservado, permissão de variações coerentes de enfoque/problema/objetivos (substituindo as travas legadas registradas em DIV002_SUPERSEDED_RULES_HISTORY), distinção entre seleção provisória e confirmação explícita da opção, e entrega 1:1 à matriz do motor de sumário. Validada com mocks (0 chamadas reais); aceite do usuário permanece pendente.',
                diagnosticoAnteriorPreservado:
                    'Em redefinição de requisito: preservadas as evidências das baterias reais (SEM-01 e duas execuções do SEM-02) e dos testes determinísticos com mocks (DET-01 a DET-11). Os critérios de geração/validação dos títulos estão sendo reformulados; a DIV-002 permanece aberta e sem aceite de encerramento.'
            },
            {
                id: 'HIST-DIV002-07',
                dataHora: '2026-10-30T01:33:52.000Z',
                tipoEvento: 'validacao_testes',
                autorOuFonte: 'Bateria determinística + Verificação real única SEM-02 (div002-v6)',
                resumo:
                    'Ajustado objetivo específico simulado da OPT-03 (explicitando análise baseada na literatura científica sobre o planejamento docente), documentado o mecanismo exato de integridade (identificador determinístico não criptográfico FNV-1a 32-bit hex + serialização JSON canônica da tupla), preservados os testes determinísticos (DIV-001 12/12 e DET-01..DET-11) e concluída verificação real única em gemini-3-flash-preview sem fallback/retry (2/4 tentativas ao provedor, 0 reparos, 10/10 propostas completas aprovadas em artifacts/div002_v6_sem02_evidence.json). DIV-002 mantida em "Aguardando validação" com aceite pendente.',
                diagnosticoAnteriorPreservado:
                    'Atualização funcional div002-v6 implementada: (1) preservação integral do Tema-E em consolidatedBase com vínculo por fingerprint em cada opção; (2) geração e auditoria de 10 opções completas (OPT-01..OPT-10) com variação coerente de enfoque/problema/objetivos sem travas específicas de Pedagogia e sem exigir repetição literal dos delimitadores do Tema-E; (3) registro explícito das regras substituídas em DIV002_SUPERSEDED_RULES_HISTORY; (4) separação entre seleção provisória para exame e confirmação final da opção; (5) entrega 1:1 da opção confirmada à MatrizMetodologica com rastreabilidade. A DIV-002 permanece aberta aguardando validação do usuário.'
            },
            {
                id: 'HIST-DIV002-08',
                dataHora: '2026-10-30T01:55:00.000Z',
                tipoEvento: 'atualizacao_diagnostico',
                autorOuFonte: 'Interface de Conferência do Lote Preservado (div002-v6 · 0 chamadas IA)',
                resumo:
                    'Disponibilizadas na interface de teste as 10 opções reais preservadas de artifacts/div002_v6_sem02_evidence.json sem novas chamadas à IA e com regeneração bloqueada durante a conferência. Sinalizadas explicitamente na revisão as observações de precisão de OPT-03, OPT-08 e OPT-10 sem modificar silenciosamente os elementos apresentados, e habilitada a demonstração lado a lado da MatrizMetodologica que segue ao motor preservando o Tema-E original. Aceite do usuário mantido pendente até manifestação.',
                diagnosticoAnteriorPreservado:
                    'Atualização funcional div002-v6 implementada e verificada: (1) preservação integral do Tema-E em consolidatedBase com vínculo por identificador determinístico não criptográfico (hash FNV-1a de 32 bits em hexadecimal + serialização JSON canônica da tupla: fp1 / optfp1 / tfp3); (2) geração e auditoria de 10 opções completas (OPT-01..OPT-10) com variação coerente de enfoque/problema/objetivos e chave léxica ordenada anti-inversão superficial; (3) registro explícito das regras substituídas em DIV002_SUPERSEDED_RULES_HISTORY; (4) separação entre seleção provisória e confirmação final com entrega 1:1 à MatrizMetodologica; (5) verificação real única aprovada em gemini-3-flash-preview (2 tentativas ao provedor, 0 reparos, 10/10 opções aprovadas em artifacts/div002_v6_sem02_evidence.json). Permanece aguardando aceite do usuário.'
            },
            {
                id: 'HIST-DIV002-09',
                dataHora: '2026-10-30T15:36:00.000Z',
                tipoEvento: 'aceite_usuario',
                autorOuFonte: 'Usuário — Conferência visual e aceite restrito no chat (HIST-DIV002-09 · docs/REGISTRO_DIV_002.md)',
                resumo:
                    '[HIST-DIV002-09] Aceite restrito do usuário registrado exclusivamente para o percurso visual da OPT-01 ("MEDIAÇÃO DOCENTE: superação de dificuldades de leitura na escola pública"): exame, confirmação explícita e apresentação da matriz escolhida, com preservação separada e intacta do Tema-E original. Registro distinto dos testes técnicos anteriores (HIST-DIV002-04 e HIST-DIV002-07). Escopo NÃO abrangido e mantido como pendência: qualidade integral das dez propostas (OPT-01..OPT-10, incluindo observações de precisão em OPT-03, OPT-08 e OPT-10) e geração efetiva do sumário. DIV-002 mantida aberta ("Aguardando validação").',
                diagnosticoAnteriorPreservado:
                    'Conferência interativa do lote real preservado disponibilizada na interface de teste (0 novas chamadas à IA): (1) as 10 opções reais aprovadas em artifacts/div002_v6_sem02_evidence.json (OPT-01..OPT-10) podem ser examinadas, selecionadas provisoriamente e confirmadas sem regenerar o lote; (2) na revisão, as observações de precisão de OPT-03, OPT-08 e OPT-10 são sinalizadas explicitamente sem modificar silenciosamente nenhum elemento apresentado; (3) após confirmação da opção escolhida, o painel demonstra lado a lado a MatrizMetodologica literal (1:1) que segue ao motor e o Tema-E original preservado intacto em consolidatedBase; (4) cada conferência é registrada na DIV-002 mantendo situação "Aguardando validação" e aceite do usuário pendente até manifestação.',
                alteracoes: [
                    {
                        campo: 'validacao.aceiteUsuario',
                        antes: 'Pendente de aceite do usuário',
                        depois: 'Aceite restrito ao escopo validado'
                    }
                ]
            },
            {
                id: 'HIST-DIV002-10',
                dataHora: '2026-10-30T16:10:00.000Z',
                tipoEvento: 'atualizacao_diagnostico',
                autorOuFonte: 'Retificação de Governança + Verificação Técnica Local do Pipeline (DET-13 · 0 chamadas IA)',
                resumo:
                    '[HIST-DIV002-10] (1) Conforme esclarecimento do usuário de que somente avaliará o resultado usando o fluxo completo e de que seus "OK" anteriores não constituem aceite técnico, validacao.aceiteUsuario retorna para "Pendente de aceite do usuário", preservando-se integralmente HIST-DIV002-09 e todo o histórico anterior. (2) Verificação local com mocks sobre o lote real preservado (DET-13 + DIV-001 12/12, 0 chamadas à IA) comprovou integração com executeSummaryStructurePipeline: entrega literal 1:1 de problema, objetivo geral e objetivos específicos da opção confirmada ao prompt de GenesisAI.nameStructure, 0 chamadas a generateMatriz, Tema-E intacto e bloqueio de opções não confirmadas/provisórias. (3) Identificado impedimento concreto no app para concluir o percurso a partir do lote preservado: guarda isSessionUsingPreservedDiv002Batch em index.tsx (btnMain.onclick linhas 777–805 e confirmOptionFromEdithe10 linhas 2083–2123) bloqueia executeSummaryStructurePipeline para impedir chamadas à IA; a execução real pendente é unicamente GenesisAI.nameStructure (1 chamada real a gemini-3-flash-preview, limite de 1 tentativa).',
                diagnosticoAnteriorPreservado:
                    'Aceite restrito do usuário registrado em HIST-DIV002-09 exclusivamente quanto ao percurso visual da OPT-01 na interface de conferência (exame, confirmação explícita e apresentação da MatrizMetodologica escolhida, com preservação separada e intacta do Tema-E original em consolidatedBase), distinto dos testes técnicos anteriores (HIST-DIV002-04 e HIST-DIV002-07). A DIV-002 permanece aberta em "Aguardando validação" com pendências preservadas: (1) avaliação da qualidade integral das dez propostas (OPT-01..OPT-10, incluindo as observações de precisão sinalizadas sem edição silenciosa em OPT-03, OPT-08 e OPT-10); e (2) validação da geração efetiva do sumário a partir da matriz confirmada.',
                alteracoes: [
                    {
                        campo: 'validacao.aceiteUsuario',
                        antes: 'Aceite restrito ao escopo validado',
                        depois: 'Pendente de aceite do usuário'
                    }
                ]
            },
            {
                id: 'HIST-DIV002-11',
                dataHora: '2026-10-30T17:16:37.000Z',
                tipoEvento: 'validacao_testes',
                autorOuFonte: 'Execução Real Única GenesisAI.nameStructure (OPT-01 · gemini-3-flash-preview · 1/1 tentativa)',
                resumo:
                    '[HIST-DIV002-11] (1) Liberado o processamento do sumário a partir do lote preservado em index.tsx com cliente estrito (x-div002-strict-test-mode=1, teto de 1 tentativa, sem fallback nem retry), mantendo bloqueada a regeneração das 10 opções. (2) Executada uma única geração real com GenesisAI.nameStructure para a OPT-01 confirmada (gemini-3-flash-preview, 1/1 tentativa ao provedor em 58.951 ms, 0 fallbacks, 0 repetições, 0 chamadas a generateMatriz, correspondência literal 1:1 de título/problema/objetivo geral/objetivos específicos, Tema-E e artifacts/div002_v6_sem02_evidence.json intactos), gravada sem credenciais em artifacts/div002_opt01_sumario_evidence.json. Citações de SearchAgent.mockCollectCitations registradas expressamente como SIMULADAS (MOCK), não validando busca bibliográfica real. (3) Análise de cobertura do sumário gerado (19 itens / 22 páginas): Capítulos 2, 3 e 4 cobrem na ordem exata os 3 objetivos específicos da OPT-01, porém há cobertura restrita das dificuldades pedagógicas de leitura nas subseções do Cap. 3 (restrito a barreiras gerais e fatores socioeconômicos) e presença de subseções sem justificativa direta na OPT-01 (4.1.2 Tecnologia na escola e 4.2.2 Formação continuada, além de extrapolação parcial em 4.1.3 Avaliação formativa e 2.2 Letramento). DIV-002 mantida aberta ("Aguardando validação") com aceite do usuário pendente.',
                diagnosticoAnteriorPreservado:
                    'Verificação técnica local do fluxo concluída (DET-13 + DIV-001 12/12, 0 chamadas à IA): no pipeline normal (executeSummaryStructurePipeline), a opção confirmada fornece literalmente (1:1) seu título, problema, objetivo geral e objetivos específicos ordenados ao GenesisAI.nameStructure, generateMatriz permanece em 0 chamadas, o Tema-E original permanece intacto em consolidatedBase e opções não confirmadas/provisórias ficam bloqueadas (OPCAO_NAO_CONFIRMADA). Impedimento concreto identificado para executar o percurso completo a partir do lote preservado no aplicativo: a trava de conferência zero-IA isSessionUsingPreservedDiv002Batch em index.tsx (btnMain.onclick, linhas 777–805, além do retorno antecipado em confirmOptionFromEdithe10, linhas 2083–2123) bloqueia a chamada a executeSummaryStructurePipeline; adicionalmente, a geração efetiva do sumário exige 1 chamada real à IA em GenesisAI.nameStructure (gemini-3-flash-preview, limite de 1 tentativa ao provedor). Aceite do usuário mantido pendente conforme esclarecimento do usuário, com histórico integral preservado (HIST-DIV002-01..HIST-DIV002-10).'
            },
            {
                id: 'HIST-DIV002-12',
                dataHora: '2026-10-30T20:20:00.000Z',
                tipoEvento: 'atualizacao_diagnostico',
                autorOuFonte: 'Preservação das Execuções + Reativação do Modo de Conferência Zero-IA (DIV-002)',
                resumo:
                    '[HIST-DIV002-12] (1) Preservadas integralmente as execuções e evidências sanitizadas anteriores sem novas chamadas à IA: artifacts/div002_v6_sem02_evidence.json (lote das 10 opções) e artifacts/div002_opt01_sumario_evidence.json (sumário gerado da OPT-01 com citações simuladas/MOCK), além de todo o histórico HIST-DIV002-01..HIST-DIV002-11 (incluindo HIST-DIV002-09 retificado por HIST-DIV002-10). (2) Disponibilizadas na interface de teste as 10 opções já geradas (OPT-01..OPT-10) com bloqueio estrito de regeneração e de qualquer nova chamada à IA para exame, seleção provisória e confirmação explícita. (3) Sinalizadas na camada de revisão as observações de precisão de OPT-03, OPT-08 e OPT-10 sem modificar silenciosamente nenhum elemento apresentado. (4) Ao confirmar uma opção, a interface demonstra lado a lado a MatrizMetodologica literal (1:1) que segue ao motor e o Tema-E original preservado intacto em consolidatedBase, registrando a conferência na DIV-002 (recordDiv002OptionConference -> EV-DIV002-CONF / HIST-DIV002-CONF-*) e mantendo a DIV-002 aberta ("Aguardando validação") com aceite pendente até manifestação do usuário.',
                diagnosticoAnteriorPreservado:
                    'Processamento do sumário liberado a partir do lote preservado (mantendo bloqueada a regeneração das 10 opções) e verificação real única de GenesisAI.nameStructure concluída para a OPT-01 confirmada (gemini-3-flash-preview, 1/1 tentativa ao provedor, 0 fallbacks, 0 repetições automáticas, 0 execuções de generateMatriz, entrega literal 1:1 de problema/objetivo geral/objetivos específicos, Tema-E e lote preservados intactos; citações do SearchAgent.mockCollectCitations expressamente simuladas/MOCK, sem validar busca bibliográfica real), persistida sem credenciais em artifacts/div002_opt01_sumario_evidence.json. O sumário gerado (19 itens para 22 páginas) cobre os 3 objetivos específicos nos Capítulos 2, 3 e 4, porém apresenta cobertura restrita das dificuldades recorrentes de leitura nas subseções do Cap. 3 (focado em barreiras gerais e fatores socioeconômicos) e inclui subseções sem justificativa direta na OPT-01 (4.1.2 Tecnologia na escola e 4.2.2 Formação continuada, além de extrapolação parcial em 4.1.3 Avaliação formativa e 2.2 Letramento). DIV-002 mantida aberta ("Aguardando validação") com aceite do usuário pendente (HIST-DIV002-01..HIST-DIV002-11 preservados).'
            }
        ],
        validacao: {
            testes: {
                status: 'aprovado',
                suiteOuComando:
                    'npx --no-install tsx test_div001.ts && DIV002_EVIDENCE_PATH=artifacts/div002_det_evidence.json npx --no-install tsx test_div002.ts --only=det && npx --no-install tsx run_div002_opt01_sumario.ts',
                resumoResultado:
                    'DIV-001 (12/12) e DET-01..DET-14 aprovados com mocks + execuções reais únicas preservadas (artifacts/div002_v6_sem02_evidence.json e artifacts/div002_opt01_sumario_evidence.json) com 0 novas chamadas à IA no modo de conferência interativa das 10 opções.',
                evidenciaTeste: 'artifacts/div002_opt01_sumario_evidence.json',
                atualizadoEm: '2026-10-30T20:20:00.000Z'
            },
            aceiteUsuario: {
                status: 'pendente',
                confirmadoPor: '',
                escopoOuRestricao:
                    'Pendente — O usuário esclareceu que somente poderá avaliar o resultado usando o fluxo completo e que seus "OK" anteriores não constituem aceite técnico. Aguardando manifestação após conferência das 10 opções preservadas (OPT-01..OPT-10, com observações sinalizadas em OPT-03, OPT-08 e OPT-10 sem edição silenciosa), demonstração da base entregue ao motor com preservação do Tema-E e análise do sumário da OPT-01 (citações simuladas/MOCK); histórico anterior integralmente preservado (HIST-DIV002-01..HIST-DIV002-12).',
                evidenciaAceite: '',
                confirmadoEm: ''
            }
        },
        criadoEm: '2026-10-29T00:45:00.000Z',
        atualizadoEm: '2026-10-30T20:20:00.000Z'
    };

    const af1Div001: ErrorRecord = {
        id: 'AF1-DIV-001',
        titulo: 'Unificação da validação de preenchimento mínimo do campo Curso na Fase 1',
        descricao:
            'Unificação dos critérios anteriormente divergentes para Curso válido (#course-field) na Fase 1 — Criação do Sumário em torno de uma única função compartilhada (isCourseLengthValid: texto com pelo menos dois caracteres após retirar espaços das extremidades com trim()), cobrindo botão inicial da Edithe, atalho Enter em editing_identity, createInitialState, resetEditheSession, geração das opções temáticas (UI e chamadas internas), App.update/#btn-gen-sumario e ponte/pipeline de geração (incluindo CAMINHO_DIRETO).',
        localizacao: {
            fase: 'Fase 1 — Criação do Sumário',
            modulo: 'Módulo 1 (Identidade Acadêmica), EditheAgent, EditheJourneyUI e Ponte Metodológica (EditheMatrixBridge & index.tsx)',
            etapa: 'Validação de Curso, Inicialização da Edithe, Geração de Opções e Pipeline do Sumário'
        },
        esperado:
            'Validar Curso por uma única função compartilhada (course.trim().length >= 2): rejeitar vazio, somente espaços, "A" e letra isolada cercada de espaços (" A ", "A  ") antes de qualquer chamada de IA ou execução do pipeline (inclusive no CAMINHO_DIRETO), exibir junto ao campo "Informe o curso ou a disciplina com pelo menos dois caracteres.", preservar literalmente a Camada 1 (textoOriginal, inclusive espaços) e permitir que siglas como "TI" permaneçam visíveis no campo Disciplina (#course-field) sem exigir expansão visual, enquanto a Edithe confirma o significado acadêmico (ex.: "Tecnologia da Informação") sem falsa escolha ("Manter TI") nem confirmação silenciosa em entradas ambíguas/negativas e entrega o significado confirmado à orientação, pesquisa RAG, 10 temas (sem exigir literalidade do nome do curso em todo título), handoff e pipeline.',
        ocorrido:
            'Antes da unificação (AF1-DIV-001), coexistiam quatro guardas incompatíveis para #course-field na Fase 1. Na revisão subsequente do Módulo 1 (achado M1.01-D02), identificou-se que o fluxo tratava sigla vs significado como escolha mutuamente exclusiva ("Manter ‘TI’" vs "Usar ‘Tecnologia da Informação’"), sobrescrevia #course-field ao confirmar a expansão e, no classificador de confirmação pendente, aceitava entradas iniciadas por verbo ("Usar TI", "Confirmar TI", "Usar TI, não Tecnologia da Informação") pelo prefixo verbal. Correções AF1-DIV-001 + M1.01-D02 implementadas e validadas por suíte automatizada determinística com mocks (8/8 baterias cobrindo ITEM-1 a ITEM-9 em test_af1_div001.ts + regressões); validação em navegador/API real e aceite do usuário permanecem pendentes.',
        origem: 'falha_codigo',
        situacao: 'aguardando_validacao',
        registroAutomatico: false,
        defeitoConfirmado: true,
        diagnosticoInicial:
            'Integração incompleta entre implementações históricas resultou em quatro critérios distintos para #course-field na Fase 1, permitindo iniciar a Edithe com siglas de 2 caracteres ("TI") ou 1 caractere via Enter ("A") e recusar posteriormente no botão Processar Estrutura (course.length > 2 sem trim()), além de ausência de revalidação no CAMINHO_DIRETO do pipeline e fallback silencioso em generateTenThemesFromBase.',
        diagnosticoAtual:
            'Regra única isCourseLengthValid (trim().length >= 2) ativa nos 7 pontos da Fase 1 e fluxo de siglas corrigido conforme orientação funcional M1.01-D02: (1) eliminada a falsa dicotomia "Manter ‘TI’" vs significado acadêmico — a Edithe pergunta diretamente o significado da sigla (ex.: "Você está se referindo à área de Tecnologia da Informação?") permitindo que "TI" permaneça visível em #course-field sem acionar CURSO_DIVERGENTE (vínculo confirmedCourseInput="TI" <-> confirmedCourse="Tecnologia da Informação"); (2) classificador classifyPendingVerificationChoice refatorado com precedência de negação/contraste e inspeção do alvo pós-verbo, retendo em esclarecimento respostas ambíguas ("Usar TI", "Confirmar TI") ou negativas ("Usar TI, não Tecnologia da Informação", "Não, é outra área ou disciplina") com zero confirmação silenciosa; (3) significado acadêmico confirmado entregue a todos os consumidores (orientação, busca/pontuação RAG, geração e auditoria das 10 opções sem exigir literalidade do nome do curso nos títulos, handoff do Módulo 1, SearchAgent e FiscalAgent). Suíte determinística aprovada (8/8 baterias cobrindo ITEM-1 a ITEM-9 em test_af1_div001.ts); aguardando validação em navegador/API real e homologação do usuário.',
        evidencias: [
            {
                id: 'EV-AF1DIV001-01',
                tipo: 'documento',
                referencia: 'docs/REGISTRO_AF1_DIV_001.md',
                descricao:
                    'Registro técnico consolidado da Ordem AF1-DIV-001 e da correção complementar M1.01-D02 (interpretação da disciplina e confirmação de siglas), com hashes SHA-256 pré e pós-alteração e separação estrita entre código/mocks e pendências em navegador/API real.',
                registradoEm: '2026-11-03T03:59:00.000Z'
            },
            {
                id: 'EV-AF1DIV001-02',
                tipo: 'teste',
                referencia: 'test_af1_div001.ts',
                descricao:
                    'Suíte automatizada determinística cobrindo 8/8 baterias obrigatórias (ITEM-1 a ITEM-9): tabela-verdade exata de isCourseLengthValid, consistência nos 7 pontos + bloqueio pré-IA, guarda no CAMINHO_DIRETO, aceitação de siglas, retenções metodológicas, preservação pós-curso inválido, classificador sem confirmação silenciosa ("Usar TI", "Confirmar TI", "Usar TI, não Tecnologia da Informação") e fluxo ponta a ponta mantendo "TI"/" TI " em #course-field com "Tecnologia da Informação" consumido em toda a cadeia.',
                registradoEm: '2026-11-03T03:59:00.000Z'
            },
            {
                id: 'EV-AF1DIV001-03',
                tipo: 'artefato',
                referencia: 'src/logic/EditheMatrixBridge.ts',
                descricao:
                    'Definição canônica de isCourseLengthValid e funções de vínculo verificável entre sigla no campo (confirmedCourseInput) e significado acadêmico confirmado (confirmedCourse / resolveEffectiveAcademicCourse).',
                registradoEm: '2026-11-03T03:59:00.000Z'
            },
            {
                id: 'EV-AF1DIV001-04',
                tipo: 'artefato',
                referencia: 'src/services/EditheAgent.ts',
                descricao:
                    'Classificador classifyPendingVerificationChoice corrigido e guardas determinísticas de Turno 1, Turno 2+ e Passo I impedindo falsa dicotomia e confirmação silenciosa de siglas.',
                registradoEm: '2026-11-03T03:59:00.000Z'
            }
        ],
        historico: [
            {
                id: 'HIST-AF1DIV001-01',
                dataHora: '2026-11-02T14:08:03.000Z',
                tipoEvento: 'cadastro_inicial',
                autorOuFonte: 'Analisador de Código do Letra Alfa (Ordem AF1-DIV-001)',
                resumo:
                    'Divergência confirmada nas condições de validação do campo Curso (#course-field) na Fase 1 e emissão de ordem formal para unificação sob a regra course.trim().length >= 2.'
            },
            {
                id: 'HIST-AF1DIV001-02',
                dataHora: '2026-11-02T14:20:00.000Z',
                tipoEvento: 'correcao_registrada',
                autorOuFonte: 'Engenharia (Gemini Builder)',
                resumo:
                    'Unificação implementada com isCourseLengthValid em EditheMatrixBridge.ts, EditheAgent.ts, EditheJourneyUI.ts e index.tsx, preservando texto digitado, Camada 1 e proteções metodológicas.',
                diagnosticoAnteriorPreservado:
                    'Integração incompleta entre implementações históricas resultou em quatro critérios distintos para #course-field na Fase 1, permitindo iniciar a Edithe com siglas de 2 caracteres ("TI") ou 1 caractere via Enter ("A") e recusar posteriormente no botão Processar Estrutura (course.length > 2 sem trim()), além de ausência de revalidação no CAMINHO_DIRETO do pipeline e fallback silencioso em generateTenThemesFromBase.'
            },
            {
                id: 'HIST-AF1DIV001-03',
                dataHora: '2026-11-02T14:22:00.000Z',
                tipoEvento: 'validacao_testes',
                autorOuFonte: 'Suíte test_af1_div001.ts + regressões',
                resumo:
                    'Testes automatizados determinísticos (mocks, 0 chamadas reais à IA) aprovados nos 7 itens obrigatórios da AF1-DIV-001 e nas suítes de regressão existentes. Situação mantida em Aguardando validação com aceite do usuário pendente.'
            },
            {
                id: 'HIST-AF1DIV001-04',
                dataHora: '2026-11-02T17:35:00.000Z',
                tipoEvento: 'validacao_testes',
                autorOuFonte: 'Verificação Dirigida AF1-DIV-001 (Percurso A e Percurso B)',
                resumo:
                    'Conferência de código e execução dirigida dos Percursos A ("Manter ‘TI’") e B ("Tecnologia da Informação"), com blindagem determinística em EditheAgent.ts contra sobrescrita prematura no Turno 1, perda da Camada 1 ao clicar botões rápidos contextuais e reversão de sigla mantida quando a IA omite confirmadoAluno. 8/8 baterias aprovadas em test_af1_div001.ts (0 chamadas reais à IA; sem binário de navegador no container). Aceite mantido pendente.'
            },
            {
                id: 'HIST-AF1DIV001-05',
                dataHora: '2026-11-03T03:59:00.000Z',
                tipoEvento: 'correcao_registrada',
                autorOuFonte: 'Engenharia (Gemini Builder) — Ordem AF1-DIV-001 / achado M1.01-D02',
                resumo:
                    'Adequação funcional do Módulo 1 conforme orientação de Antonio (M1.01-D02): sigla preservada em #course-field sem exigir expansão visual, confirmação direta do significado acadêmico sem falsa escolha, correção de classifyPendingVerificationChoice bloqueando confirmação silenciosa em respostas ambíguas ("Usar TI", "Confirmar TI") ou negativas ("Usar TI, não Tecnologia da Informação"), propagação do significado confirmado para orientação, RAG, 10 temas (sem exigir literalidade do nome do curso nos títulos), handoff e pipeline (SearchAgent/FiscalAgent). 8/8 baterias obrigatórias (ITEM-1 a ITEM-9) aprovadas em test_af1_div001.ts com mocks; homologação do usuário mantida pendente.',
                diagnosticoAnteriorPreservado:
                    'Implementada função única compartilhada isCourseLengthValid (com constante COURSE_MIN_LENGTH_MESSAGE) em src/logic/EditheMatrixBridge.ts e aplicada nos 7 pontos da Fase 1 (index.tsx, src/services/EditheAgent.ts, src/ui/EditheJourneyUI.ts e src/logic/EditheMatrixBridge.ts). Na verificação dirigida anterior, coexistiam Percurso A ("Manter ‘TI’") e Percurso B ("Usar ‘Tecnologia da Informação’" sobrescrevendo #course-field) e regex verbal ampla em classifyPendingVerificationChoice.'
            }
        ],
        validacao: {
            testes: {
                status: 'aprovado_mocks',
                suiteOuComando:
                    'npx --no-install tsx test_af1_div001.ts && npx --no-install tsx test_div001.ts && DIV002_EVIDENCE_PATH=/tmp/div002_det_af1.json npx --no-install tsx test_div002.ts --only=det && npx --no-install tsx test_modulo1_identidade_e2e.ts && npx --no-install tsx test_error_management.ts && npx --no-install tsx test_rag_fases1e2.ts',
                resumoResultado:
                    '8/8 baterias determinísticas (ITEM-1 a ITEM-9) da AF1-DIV-001 / M1.01-D02 aprovadas com mocks (0 chamadas reais à IA), comprovando preservação da sigla em #course-field, uso do significado acadêmico confirmado em orientação/RAG/10 temas/handoff/pipeline, zero confirmação silenciosa em entradas ambíguas ou negativas e 0 regressões nas suítes existentes.',
                evidenciaTeste: 'test_af1_div001.ts',
                atualizadoEm: '2026-11-03T03:59:00.000Z'
            },
            aceiteUsuario: {
                status: 'pendente',
                confirmadoPor: '',
                escopoOuRestricao:
                    'Pendente — Aguardando homologação pelo usuário/Analisador de Código do Letra Alfa na interface real (ambiente de verificação em container Node sem binário de navegador e com 0 chamadas reais à API Gemini).',
                evidenciaAceite: '',
                confirmadoEm: ''
            }
        },
        criadoEm: '2026-11-02T14:08:03.000Z',
        atualizadoEm: '2026-11-03T03:45:00.000Z'
    };

    return [div001, div002, af1Div001];
}

function deepClone<T>(value: T): T {
    return JSON.parse(JSON.stringify(value));
}

class InMemoryStorageAdapter implements StorageAdapter {
    private map = new Map<string, string>();
    getItem(key: string): string | null {
        return this.map.has(key) ? (this.map.get(key) as string) : null;
    }
    setItem(key: string, value: string): void {
        this.map.set(key, value);
    }
    removeItem(key: string): void {
        this.map.delete(key);
    }
}

function resolveDefaultStorage(): StorageAdapter {
    try {
        if (typeof window !== 'undefined' && window.localStorage) {
            return window.localStorage;
        }
    } catch {
        // Ambiente sem localStorage acessível (ex.: execução Node de testes)
    }
    return new InMemoryStorageAdapter();
}

interface PersistedErrorStoreEnvelope {
    schemaVersion: 1;
    autoCaptureLogs: boolean;
    updatedAt: string;
    records: ErrorRecord[];
}

export class ErrorManagementService {
    private storage: StorageAdapter;
    private storageKey: string;
    private records: ErrorRecord[] = [];
    private autoCaptureLogs: boolean = true;
    private listeners: Array<() => void> = [];
    private ingestedLogRefs = new WeakSet<object>();
    private ingestedLogFingerprints = new Set<string>();
    private sequenceCounter = 0;

    private explicitAutoCaptureOption?: boolean;

    constructor(options?: { storage?: StorageAdapter; storageKey?: string; autoCaptureLogs?: boolean }) {
        this.storage = options?.storage || resolveDefaultStorage();
        this.storageKey = options?.storageKey || ERROR_MANAGEMENT_STORAGE_KEY;
        if (typeof options?.autoCaptureLogs === 'boolean') {
            this.explicitAutoCaptureOption = options.autoCaptureLogs;
            this.autoCaptureLogs = options.autoCaptureLogs;
        }
        this.load();
    }

    private nextInternalToken(prefix: string): string {
        this.sequenceCounter += 1;
        return `${prefix}-${Date.now()}-${this.sequenceCounter}`;
    }

    public subscribe(listener: () => void): () => void {
        this.listeners.push(listener);
        return () => {
            this.listeners = this.listeners.filter(l => l !== listener);
        };
    }

    private notify(): void {
        for (const listener of this.listeners) {
            try {
                listener();
            } catch {
                // Evita que erro de UI interrompa persistência
            }
        }
    }

    public load(): ErrorRecord[] {
        const canonicalSeeds = buildCanonicalSeedRecords();
        let loadedRecords: ErrorRecord[] = [];
        let loadedAutoCapture = this.autoCaptureLogs;

        try {
            const raw = this.storage.getItem(this.storageKey);
            if (raw) {
                const parsed = JSON.parse(raw) as Partial<PersistedErrorStoreEnvelope>;
                if (Array.isArray(parsed?.records)) {
                    loadedRecords = parsed.records.map(r => this.normalizeStoredRecord(r));
                }
                if (
                    this.explicitAutoCaptureOption === undefined &&
                    typeof parsed?.autoCaptureLogs === 'boolean'
                ) {
                    loadedAutoCapture = parsed.autoCaptureLogs;
                }
            }
        } catch {
            loadedRecords = [];
        }

        // Garante presença de DIV-001 e DIV-002 sem sobrescrever edições já persistidas pelo usuário,
        // sincronizando de modo aditivo novas evidências/histórico canônicos da DIV-002 enquanto pendente de aceite
        const existingById = new Map(loadedRecords.map(r => [r.id, r]));
        let seededAny = false;
        for (const seed of canonicalSeeds) {
            const existing = existingById.get(seed.id);
            if (!existing) {
                loadedRecords.push(deepClone(seed));
                seededAny = true;
            } else if (
                seed.id === 'DIV-002' &&
                existing.situacao !== 'encerrado' &&
                (existing.validacao.aceiteUsuario.status === 'pendente' ||
                    !existing.historico.some(h => h.id === 'HIST-DIV002-10') ||
                    !existing.historico.some(h => h.id === 'HIST-DIV002-11') ||
                    !existing.historico.some(h => h.id === 'HIST-DIV002-12'))
            ) {
                const missingHist10 = !existing.historico.some(h => h.id === 'HIST-DIV002-10');
                const missingHist11 = !existing.historico.some(h => h.id === 'HIST-DIV002-11');
                const missingHist12 = !existing.historico.some(h => h.id === 'HIST-DIV002-12');
                let canonicalSyncTriggered = false;
                const evIds = new Set(existing.evidencias.map(e => e.id));
                for (const ev of seed.evidencias) {
                    if (!evIds.has(ev.id)) {
                        existing.evidencias.push(deepClone(ev));
                        seededAny = true;
                        canonicalSyncTriggered = true;
                    }
                }
                const histIds = new Set(existing.historico.map(h => h.id));
                for (const h of seed.historico) {
                    if (!histIds.has(h.id)) {
                        existing.historico.push(deepClone(h));
                        seededAny = true;
                        canonicalSyncTriggered = true;
                    }
                }
                if (
                    canonicalSyncTriggered ||
                    missingHist10 ||
                    missingHist11 ||
                    missingHist12 ||
                    existing.validacao.testes.atualizadoEm !== seed.validacao.testes.atualizadoEm
                ) {
                    existing.validacao.testes = deepClone(seed.validacao.testes);
                    if (missingHist10 || existing.validacao.aceiteUsuario.status === 'pendente') {
                        existing.validacao.aceiteUsuario = deepClone(seed.validacao.aceiteUsuario);
                    }
                    existing.diagnosticoAtual = seed.diagnosticoAtual;
                    existing.ocorrido = seed.ocorrido;
                    existing.atualizadoEm = seed.atualizadoEm;
                    seededAny = true;
                }
            } else if (
                seed.id === 'AF1-DIV-001' &&
                existing.situacao !== 'encerrado' &&
                (existing.validacao.aceiteUsuario.status === 'pendente' ||
                    !existing.historico.some(h => h.id === 'HIST-AF1DIV001-05'))
            ) {
                const missingHist05 = !existing.historico.some(h => h.id === 'HIST-AF1DIV001-05');
                let canonicalSyncTriggered = false;
                const evIds = new Set(existing.evidencias.map(e => e.id));
                for (const ev of seed.evidencias) {
                    if (!evIds.has(ev.id)) {
                        existing.evidencias.push(deepClone(ev));
                        seededAny = true;
                        canonicalSyncTriggered = true;
                    }
                }
                const histIds = new Set(existing.historico.map(h => h.id));
                for (const h of seed.historico) {
                    if (!histIds.has(h.id)) {
                        existing.historico.push(deepClone(h));
                        seededAny = true;
                        canonicalSyncTriggered = true;
                    }
                }
                if (
                    canonicalSyncTriggered ||
                    missingHist05 ||
                    existing.validacao.testes.atualizadoEm !== seed.validacao.testes.atualizadoEm
                ) {
                    existing.esperado = seed.esperado;
                    existing.ocorrido = seed.ocorrido;
                    existing.diagnosticoAtual = seed.diagnosticoAtual;
                    existing.validacao.testes = deepClone(seed.validacao.testes);
                    if (existing.validacao.aceiteUsuario.status === 'pendente') {
                        existing.validacao.aceiteUsuario = deepClone(seed.validacao.aceiteUsuario);
                    }
                    existing.atualizadoEm = seed.atualizadoEm;
                    seededAny = true;
                }
            }
        }

        this.records = loadedRecords;
        this.autoCaptureLogs = loadedAutoCapture;

        if (seededAny) {
            this.persist();
        }

        return this.getAllRecords();
    }

    private normalizeStoredRecord(raw: ErrorRecord): ErrorRecord {
        const origem: ErrorRecordOrigin = raw.origem || 'ocorrencia_tecnica';
        const situacao: ErrorRecordStatus = raw.situacao || 'registrado';
        const registroAutomatico = Boolean(raw.registroAutomatico);
        const defeitoConfirmado = computeConfirmedDefectFlag(
            origem,
            situacao,
            registroAutomatico,
            raw.defeitoConfirmado
        );

        const diagnosticoInicial = sanitizeErrorManagementText(
            raw.diagnosticoInicial || raw.diagnosticoAtual || raw.ocorrido || ''
        );
        const diagnosticoAtual = sanitizeErrorManagementText(
            raw.diagnosticoAtual || raw.diagnosticoInicial || raw.ocorrido || ''
        );

        return {
            id: normalizeRecordId(raw.id || 'DIV-000'),
            titulo: sanitizeErrorManagementText(raw.titulo || ''),
            descricao: sanitizeErrorManagementText(raw.descricao || ''),
            localizacao: {
                fase: sanitizeErrorManagementText(raw.localizacao?.fase || 'Não informada'),
                modulo: sanitizeErrorManagementText(raw.localizacao?.modulo || 'Não informado'),
                etapa: sanitizeErrorManagementText(raw.localizacao?.etapa || 'Não informada')
            },
            esperado: sanitizeErrorManagementText(raw.esperado || ''),
            ocorrido: sanitizeErrorManagementText(raw.ocorrido || ''),
            origem,
            situacao,
            registroAutomatico,
            defeitoConfirmado,
            diagnosticoInicial,
            diagnosticoAtual,
            evidencias: Array.isArray(raw.evidencias)
                ? raw.evidencias.map((ev, idx) => ({
                      id: ev.id || `EV-${idx + 1}`,
                      tipo: ev.tipo || 'print_nota',
                      referencia: sanitizeErrorManagementText(ev.referencia || ''),
                      descricao: sanitizeErrorManagementText(ev.descricao || ''),
                      registradoEm: ev.registradoEm || raw.criadoEm || nowFormatted()
                  }))
                : [],
            historico: Array.isArray(raw.historico)
                ? raw.historico.map((h, idx) => ({
                      id: h.id || `HIST-${idx + 1}`,
                      dataHora: h.dataHora || raw.criadoEm || nowFormatted(),
                      tipoEvento: h.tipoEvento || 'atualizacao_diagnostico',
                      autorOuFonte: sanitizeErrorManagementText(h.autorOuFonte || 'Sistema'),
                      resumo: sanitizeErrorManagementText(h.resumo || ''),
                      ...(h.diagnosticoAnteriorPreservado
                          ? {
                                diagnosticoAnteriorPreservado: sanitizeErrorManagementText(
                                    h.diagnosticoAnteriorPreservado
                                )
                            }
                          : {}),
                      ...(Array.isArray(h.alteracoes)
                          ? {
                                alteracoes: h.alteracoes.map(a => ({
                                    campo: sanitizeErrorManagementText(a.campo),
                                    antes: sanitizeErrorManagementText(a.antes),
                                    depois: sanitizeErrorManagementText(a.depois)
                                }))
                            }
                          : {})
                  }))
                : [],
            validacao: {
                testes: {
                    status: raw.validacao?.testes?.status || 'nao_executado',
                    suiteOuComando: sanitizeErrorManagementText(raw.validacao?.testes?.suiteOuComando || ''),
                    resumoResultado: sanitizeErrorManagementText(raw.validacao?.testes?.resumoResultado || ''),
                    evidenciaTeste: sanitizeErrorManagementText(raw.validacao?.testes?.evidenciaTeste || ''),
                    atualizadoEm: raw.validacao?.testes?.atualizadoEm || ''
                },
                aceiteUsuario: {
                    status: raw.validacao?.aceiteUsuario?.status || 'pendente',
                    confirmadoPor: sanitizeErrorManagementText(raw.validacao?.aceiteUsuario?.confirmadoPor || ''),
                    escopoOuRestricao: sanitizeErrorManagementText(
                        raw.validacao?.aceiteUsuario?.escopoOuRestricao || ''
                    ),
                    evidenciaAceite: sanitizeErrorManagementText(raw.validacao?.aceiteUsuario?.evidenciaAceite || ''),
                    confirmadoEm: raw.validacao?.aceiteUsuario?.confirmadoEm || ''
                }
            },
            criadoEm: raw.criadoEm || nowFormatted(),
            atualizadoEm: raw.atualizadoEm || raw.criadoEm || nowFormatted()
        };
    }

    private persist(): void {
        const envelope: PersistedErrorStoreEnvelope = {
            schemaVersion: 1,
            autoCaptureLogs: this.autoCaptureLogs,
            updatedAt: nowFormatted(),
            records: this.records
        };
        this.storage.setItem(this.storageKey, JSON.stringify(envelope));
    }

    public isAutoCaptureEnabled(): boolean {
        return this.autoCaptureLogs;
    }

    public setAutoCaptureEnabled(enabled: boolean): void {
        this.autoCaptureLogs = Boolean(enabled);
        this.persist();
        this.notify();
    }

    public suggestNextId(prefix: 'DIV' | 'OCOR' | 'ERR' = 'DIV'): string {
        const regex = new RegExp(`^${prefix}-(\\d+)$`, 'i');
        let maxNum = 0;
        for (const rec of this.records) {
            const match = rec.id.match(regex);
            if (match) {
                const n = parseInt(match[1], 10);
                if (!Number.isNaN(n) && n > maxNum) {
                    maxNum = n;
                }
            }
        }
        return `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
    }

    public getAllRecords(): ErrorRecord[] {
        return deepClone(this.records);
    }

    public getRecordById(id: string): ErrorRecord | null {
        const normalized = normalizeRecordId(id);
        const found = this.records.find(r => r.id === normalized);
        return found ? deepClone(found) : null;
    }

    public getAvailableModules(): string[] {
        const modules = new Set<string>();
        for (const rec of this.records) {
            if (rec.localizacao.modulo.trim()) {
                modules.add(rec.localizacao.modulo.trim());
            }
        }
        return Array.from(modules).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    }

    public searchRecords(filters?: ErrorSearchFilters): ErrorRecord[] {
        if (!filters) return this.getAllRecords();

        const idQuery = (filters.identificador || '').trim().toLowerCase();
        const textQuery = (filters.busca || '').trim().toLowerCase();
        const situacaoFilter = filters.situacao && filters.situacao !== 'todos' ? filters.situacao : '';
        const origemFilter = filters.origem && filters.origem !== 'todos' ? filters.origem : '';
        const moduloFilter = (filters.modulo || '').trim().toLowerCase();

        const filtered = this.records.filter(rec => {
            if (idQuery && !rec.id.toLowerCase().includes(idQuery)) {
                return false;
            }
            if (situacaoFilter && rec.situacao !== situacaoFilter) {
                return false;
            }
            if (origemFilter && rec.origem !== origemFilter) {
                return false;
            }
            if (moduloFilter && moduloFilter !== 'todos') {
                const locConcat = `${rec.localizacao.fase} ${rec.localizacao.modulo} ${rec.localizacao.etapa}`.toLowerCase();
                if (!locConcat.includes(moduloFilter)) {
                    return false;
                }
            }
            if (textQuery) {
                const searchable = [
                    rec.id,
                    rec.titulo,
                    rec.descricao,
                    rec.localizacao.fase,
                    rec.localizacao.modulo,
                    rec.localizacao.etapa,
                    rec.esperado,
                    rec.ocorrido,
                    rec.diagnosticoInicial,
                    rec.diagnosticoAtual,
                    ORIGIN_LABELS[rec.origem],
                    STATUS_LABELS[rec.situacao],
                    ...rec.evidencias.map(e => `${e.referencia} ${e.descricao}`)
                ]
                    .join(' ')
                    .toLowerCase();
                if (!searchable.includes(textQuery)) {
                    return false;
                }
            }
            return true;
        });

        return deepClone(filtered);
    }

    public createRecord(input: CreateErrorRecordInput): ErrorRecord {
        const defaultPrefix = input.registroAutomatico || input.origem === 'ocorrencia_tecnica' ? 'OCOR' : 'DIV';
        const resolvedId = normalizeRecordId(input.id ? input.id : this.suggestNextId(defaultPrefix));

        if (!resolvedId) {
            throw new Error('Informe um identificador válido (ex.: DIV-003).');
        }
        if (this.records.some(r => r.id === resolvedId)) {
            throw new Error(`Já existe um registro cadastrado com o identificador ${resolvedId}.`);
        }

        const titulo = sanitizeErrorManagementText(input.titulo || '').trim();
        if (!titulo) {
            throw new Error('O título/descrição resumida do registro é obrigatório.');
        }

        const now = nowFormatted();
        const registroAutomatico = Boolean(input.registroAutomatico);
        const origem: ErrorRecordOrigin = registroAutomatico
            ? 'ocorrencia_tecnica'
            : input.origem || 'ocorrencia_tecnica';
        const situacao: ErrorRecordStatus = registroAutomatico
            ? 'registrado'
            : input.situacao || 'registrado';

        const defeitoConfirmado = computeConfirmedDefectFlag(
            origem,
            situacao,
            registroAutomatico,
            input.defeitoConfirmado
        );

        const esperado = sanitizeErrorManagementText(input.esperado || '').trim();
        const ocorrido = sanitizeErrorManagementText(input.ocorrido || '').trim();
        if (!ocorrido) {
            throw new Error('Descreva o comportamento observado (ocorrido) para registrar o item.');
        }

        const diagnosticoInicial = sanitizeErrorManagementText(
            input.diagnosticoInicial || input.diagnosticoAtual || input.descricao || ocorrido
        ).trim();
        const diagnosticoAtual = sanitizeErrorManagementText(
            input.diagnosticoAtual || diagnosticoInicial
        ).trim();

        const evidencias: ErrorEvidenceItem[] = (input.evidenciasIniciais || []).map((ev, idx) => ({
            id: ev.id || this.nextInternalToken(`EV-${resolvedId}-${idx + 1}`),
            tipo: ev.tipo,
            referencia: sanitizeErrorManagementText(ev.referencia || '').trim(),
            descricao: sanitizeErrorManagementText(ev.descricao || '').trim(),
            registradoEm: ev.registradoEm || now
        }));

        const autor = sanitizeErrorManagementText(
            input.autorOuFonte || (registroAutomatico ? 'Monitor de Logs (SystemConfig)' : 'Cadastro Manual')
        );

        const historicoInicial: ErrorHistoryEntry = {
            id: this.nextInternalToken(`HIST-${resolvedId}`),
            dataHora: now,
            tipoEvento: registroAutomatico
                ? 'ocorrencia_automatica'
                : origem === 'mudanca_requisito'
                  ? 'mudanca_requisito'
                  : 'cadastro_inicial',
            autorOuFonte: autor,
            resumo: registroAutomatico
                ? `Ocorrência técnica registrada automaticamente a partir dos logs (${titulo}). Não classificada como defeito confirmado.`
                : `Registro ${resolvedId} cadastrado com origem "${ORIGIN_LABELS[origem]}" e situação "${STATUS_LABELS[situacao]}".`
        };

        const record: ErrorRecord = {
            id: resolvedId,
            titulo,
            descricao: sanitizeErrorManagementText(input.descricao || titulo).trim(),
            localizacao: {
                fase: sanitizeErrorManagementText(input.localizacao?.fase || 'Não informada').trim() || 'Não informada',
                modulo:
                    sanitizeErrorManagementText(input.localizacao?.modulo || 'Não informado').trim() ||
                    'Não informado',
                etapa: sanitizeErrorManagementText(input.localizacao?.etapa || 'Não informada').trim() || 'Não informada'
            },
            esperado: esperado || 'A definir na triagem.',
            ocorrido,
            origem,
            situacao,
            registroAutomatico,
            defeitoConfirmado,
            diagnosticoInicial,
            diagnosticoAtual,
            evidencias,
            historico: [historicoInicial],
            validacao: {
                testes: {
                    status: input.validacaoInicial?.testes?.status || 'nao_executado',
                    suiteOuComando: sanitizeErrorManagementText(input.validacaoInicial?.testes?.suiteOuComando || ''),
                    resumoResultado: sanitizeErrorManagementText(input.validacaoInicial?.testes?.resumoResultado || ''),
                    evidenciaTeste: sanitizeErrorManagementText(input.validacaoInicial?.testes?.evidenciaTeste || ''),
                    atualizadoEm: input.validacaoInicial?.testes?.atualizadoEm || ''
                },
                aceiteUsuario: {
                    // Regra mandatória: aceite do usuário nunca nasce aprovado por padrão apenas porque testes passaram
                    status: input.validacaoInicial?.aceiteUsuario?.status || 'pendente',
                    confirmadoPor: sanitizeErrorManagementText(
                        input.validacaoInicial?.aceiteUsuario?.confirmadoPor || ''
                    ),
                    escopoOuRestricao: sanitizeErrorManagementText(
                        input.validacaoInicial?.aceiteUsuario?.escopoOuRestricao || ''
                    ),
                    evidenciaAceite: sanitizeErrorManagementText(
                        input.validacaoInicial?.aceiteUsuario?.evidenciaAceite || ''
                    ),
                    confirmadoEm: input.validacaoInicial?.aceiteUsuario?.confirmadoEm || ''
                }
            },
            criadoEm: now,
            atualizadoEm: now
        };

        this.records.push(record);
        this.persist();
        this.notify();
        return deepClone(record);
    }

    public updateRecord(id: string, patch: UpdateErrorRecordPatch): ErrorRecord {
        const normalizedId = normalizeRecordId(id);
        const index = this.records.findIndex(r => r.id === normalizedId);
        if (index === -1) {
            throw new Error(`Registro ${normalizedId} não encontrado.`);
        }

        const current = this.records[index];
        const alteracoes: ErrorFieldChange[] = [];
        const previousDiagnosis = current.diagnosticoAtual;

        const nextTitulo =
            patch.titulo !== undefined ? sanitizeErrorManagementText(patch.titulo).trim() : current.titulo;
        if (!nextTitulo) {
            throw new Error('O título do registro não pode ficar vazio.');
        }
        if (nextTitulo !== current.titulo) {
            alteracoes.push({ campo: 'titulo', antes: current.titulo, depois: nextTitulo });
        }

        const nextDescricao =
            patch.descricao !== undefined ? sanitizeErrorManagementText(patch.descricao).trim() : current.descricao;
        if (nextDescricao !== current.descricao) {
            alteracoes.push({ campo: 'descricao', antes: current.descricao, depois: nextDescricao });
        }

        const nextFase =
            patch.localizacao?.fase !== undefined
                ? sanitizeErrorManagementText(patch.localizacao.fase).trim() || current.localizacao.fase
                : current.localizacao.fase;
        const nextModulo =
            patch.localizacao?.modulo !== undefined
                ? sanitizeErrorManagementText(patch.localizacao.modulo).trim() || current.localizacao.modulo
                : current.localizacao.modulo;
        const nextEtapa =
            patch.localizacao?.etapa !== undefined
                ? sanitizeErrorManagementText(patch.localizacao.etapa).trim() || current.localizacao.etapa
                : current.localizacao.etapa;

        if (nextFase !== current.localizacao.fase) {
            alteracoes.push({ campo: 'localizacao.fase', antes: current.localizacao.fase, depois: nextFase });
        }
        if (nextModulo !== current.localizacao.modulo) {
            alteracoes.push({ campo: 'localizacao.modulo', antes: current.localizacao.modulo, depois: nextModulo });
        }
        if (nextEtapa !== current.localizacao.etapa) {
            alteracoes.push({ campo: 'localizacao.etapa', antes: current.localizacao.etapa, depois: nextEtapa });
        }

        const nextEsperado =
            patch.esperado !== undefined ? sanitizeErrorManagementText(patch.esperado).trim() : current.esperado;
        if (nextEsperado !== current.esperado) {
            alteracoes.push({ campo: 'esperado', antes: current.esperado, depois: nextEsperado });
        }

        const nextOcorrido =
            patch.ocorrido !== undefined ? sanitizeErrorManagementText(patch.ocorrido).trim() : current.ocorrido;
        if (!nextOcorrido) {
            throw new Error('O comportamento observado (ocorrido) não pode ficar vazio.');
        }
        if (nextOcorrido !== current.ocorrido) {
            alteracoes.push({ campo: 'ocorrido', antes: current.ocorrido, depois: nextOcorrido });
        }

        const nextOrigem = patch.origem !== undefined ? patch.origem : current.origem;
        if (nextOrigem !== current.origem) {
            alteracoes.push({
                campo: 'origem',
                antes: ORIGIN_LABELS[current.origem],
                depois: ORIGIN_LABELS[nextOrigem]
            });
        }

        const nextSituacao = patch.situacao !== undefined ? patch.situacao : current.situacao;
        if (nextSituacao !== current.situacao) {
            alteracoes.push({
                campo: 'situacao',
                antes: STATUS_LABELS[current.situacao],
                depois: STATUS_LABELS[nextSituacao]
            });
        }

        const nextDiagnosticoAtual =
            patch.diagnosticoAtual !== undefined
                ? sanitizeErrorManagementText(patch.diagnosticoAtual).trim() || current.diagnosticoAtual
                : current.diagnosticoAtual;

        const diagnosisChanged = nextDiagnosticoAtual !== current.diagnosticoAtual;
        if (diagnosisChanged) {
            alteracoes.push({
                campo: 'diagnosticoAtual',
                antes: current.diagnosticoAtual,
                depois: nextDiagnosticoAtual
            });
        }

        // Quando um analista reclassifica manualmente uma ocorrência automática para origem específica, sai da triagem automática pura
        const stillAutomaticUnclassified =
            current.registroAutomatico && nextOrigem === 'ocorrencia_tecnica';

        const nextDefeitoConfirmado = computeConfirmedDefectFlag(
            nextOrigem,
            nextSituacao,
            stillAutomaticUnclassified,
            patch.defeitoConfirmado !== undefined
                ? patch.defeitoConfirmado
                : nextOrigem === 'falha_codigo' && !stillAutomaticUnclassified
                  ? true
                  : current.defeitoConfirmado
        );

        if (nextDefeitoConfirmado !== current.defeitoConfirmado) {
            alteracoes.push({
                campo: 'defeitoConfirmado',
                antes: String(current.defeitoConfirmado),
                depois: String(nextDefeitoConfirmado)
            });
        }

        const notaManual = sanitizeErrorManagementText(patch.notaHistorico || '').trim();
        if (alteracoes.length === 0 && !notaManual) {
            return deepClone(current);
        }

        const now = nowFormatted();
        const inferredEventType: ErrorHistoryEntry['tipoEvento'] =
            patch.tipoEvento ||
            (nextOrigem === 'mudanca_requisito' || nextSituacao === 'em_redefinicao_requisito'
                ? 'mudanca_requisito'
                : nextSituacao === 'em_correcao' || nextSituacao === 'aguardando_validacao'
                  ? 'correcao_registrada'
                  : nextSituacao !== current.situacao
                    ? 'transicao_situacao'
                    : 'atualizacao_diagnostico');

        const autoSummaryParts = alteracoes.map(a => `${a.campo}: "${a.antes}" → "${a.depois}"`);
        const resumoHistorico = notaManual
            ? autoSummaryParts.length > 0
                ? `${notaManual} (${autoSummaryParts.join('; ')})`
                : notaManual
            : `Atualização registrada (${autoSummaryParts.join('; ')}).`;

        const historyEntry: ErrorHistoryEntry = {
            id: this.nextInternalToken(`HIST-${current.id}`),
            dataHora: now,
            tipoEvento: inferredEventType,
            autorOuFonte: sanitizeErrorManagementText(patch.autorOuFonte || 'Atualização nas Configurações'),
            resumo: resumoHistorico,
            // Preserva explicitamente o diagnóstico anterior quando houver correção ou alteração de diagnóstico
            ...(diagnosisChanged || inferredEventType === 'correcao_registrada' || inferredEventType === 'mudanca_requisito'
                ? { diagnosticoAnteriorPreservado: previousDiagnosis }
                : {}),
            ...(alteracoes.length > 0 ? { alteracoes } : {})
        };

        // Importante: diagnosticoInicial e historico anterior são estritamente imutáveis (append-only)
        const updated: ErrorRecord = {
            ...current,
            titulo: nextTitulo,
            descricao: nextDescricao,
            localizacao: {
                fase: nextFase,
                modulo: nextModulo,
                etapa: nextEtapa
            },
            esperado: nextEsperado,
            ocorrido: nextOcorrido,
            origem: nextOrigem,
            situacao: nextSituacao,
            defeitoConfirmado: nextDefeitoConfirmado,
            diagnosticoInicial: current.diagnosticoInicial,
            diagnosticoAtual: nextDiagnosticoAtual,
            historico: [...current.historico, historyEntry],
            atualizadoEm: now
        };

        this.records[index] = updated;
        this.persist();
        this.notify();
        return deepClone(updated);
    }

    public addEvidence(
        id: string,
        evidence: {
            tipo: ErrorEvidenceType;
            referencia: string;
            descricao: string;
            autorOuFonte?: string;
        }
    ): ErrorRecord {
        const normalizedId = normalizeRecordId(id);
        const index = this.records.findIndex(r => r.id === normalizedId);
        if (index === -1) {
            throw new Error(`Registro ${normalizedId} não encontrado.`);
        }

        const referencia = sanitizeErrorManagementText(evidence.referencia || '').trim();
        const descricao = sanitizeErrorManagementText(evidence.descricao || '').trim();
        if (!referencia && !descricao) {
            throw new Error('Informe a referência ou descrição da evidência.');
        }

        const current = this.records[index];
        const now = nowFormatted();
        const newEvidence: ErrorEvidenceItem = {
            id: this.nextInternalToken(`EV-${current.id}`),
            tipo: evidence.tipo || 'print_nota',
            referencia: referencia || '(observação direta)',
            descricao: descricao || referencia,
            registradoEm: now
        };

        const historyEntry: ErrorHistoryEntry = {
            id: this.nextInternalToken(`HIST-${current.id}`),
            dataHora: now,
            tipoEvento: 'evidencia_adicionada',
            autorOuFonte: sanitizeErrorManagementText(evidence.autorOuFonte || 'Configurações / Evidências'),
            resumo: `Evidência adicionada [${EVIDENCE_TYPE_LABELS[newEvidence.tipo]}]: ${newEvidence.referencia} — ${newEvidence.descricao}`
        };

        const updated: ErrorRecord = {
            ...current,
            evidencias: [...current.evidencias, newEvidence],
            historico: [...current.historico, historyEntry],
            atualizadoEm: now
        };

        this.records[index] = updated;
        this.persist();
        this.notify();
        return deepClone(updated);
    }

    public recordTechnicalTestsValidation(
        id: string,
        input: {
            status: TechnicalTestValidationStatus;
            suiteOuComando: string;
            resumoResultado: string;
            evidenciaTeste?: string;
            autorOuFonte?: string;
        }
    ): ErrorRecord {
        const normalizedId = normalizeRecordId(id);
        const index = this.records.findIndex(r => r.id === normalizedId);
        if (index === -1) {
            throw new Error(`Registro ${normalizedId} não encontrado.`);
        }

        const current = this.records[index];
        const now = nowFormatted();
        const nextTestes: ErrorTechnicalTestsValidation = {
            status: input.status,
            suiteOuComando: sanitizeErrorManagementText(input.suiteOuComando || '').trim(),
            resumoResultado: sanitizeErrorManagementText(input.resumoResultado || '').trim(),
            evidenciaTeste: sanitizeErrorManagementText(input.evidenciaTeste || '').trim(),
            atualizadoEm: now
        };

        const historyEntry: ErrorHistoryEntry = {
            id: this.nextInternalToken(`HIST-${current.id}`),
            dataHora: now,
            tipoEvento: 'validacao_testes',
            autorOuFonte: sanitizeErrorManagementText(input.autorOuFonte || 'Validação Técnica'),
            resumo: `Testes técnicos atualizados para "${TEST_STATUS_LABELS[nextTestes.status]}" (${nextTestes.suiteOuComando || 'sem comando informado'}): ${nextTestes.resumoResultado || 'sem resumo'}. Aceite do usuário mantido separadamente como "${USER_ACCEPTANCE_LABELS[current.validacao.aceiteUsuario.status]}".`
        };

        // Regra crítica: aprovar testes NUNCA altera automaticamente aceiteUsuario nem encerra divergência sozinho
        const updated: ErrorRecord = {
            ...current,
            validacao: {
                testes: nextTestes,
                aceiteUsuario: { ...current.validacao.aceiteUsuario }
            },
            historico: [...current.historico, historyEntry],
            atualizadoEm: now
        };

        this.records[index] = updated;
        this.persist();
        this.notify();
        return deepClone(updated);
    }

    public recordUserAcceptanceValidation(
        id: string,
        input: {
            status: UserAcceptanceStatus;
            confirmadoPor: string;
            escopoOuRestricao: string;
            evidenciaAceite: string;
            encerrarSeAceito?: boolean;
        }
    ): ErrorRecord {
        const normalizedId = normalizeRecordId(id);
        const index = this.records.findIndex(r => r.id === normalizedId);
        if (index === -1) {
            throw new Error(`Registro ${normalizedId} não encontrado.`);
        }

        if (
            (input.status === 'aceito' || input.status === 'aceite_restrito') &&
            !String(input.confirmadoPor || '').trim()
        ) {
            throw new Error('Informe quem confirmou o aceite do usuário para registrar a validação.');
        }

        const current = this.records[index];
        const now = nowFormatted();
        const nextAceite: ErrorUserAcceptanceValidation = {
            status: input.status,
            confirmadoPor: sanitizeErrorManagementText(input.confirmadoPor || '').trim(),
            escopoOuRestricao: sanitizeErrorManagementText(input.escopoOuRestricao || '').trim(),
            evidenciaAceite: sanitizeErrorManagementText(input.evidenciaAceite || '').trim(),
            confirmadoEm: input.status === 'pendente' ? '' : now
        };

        const nextSituacao =
            input.encerrarSeAceito && (input.status === 'aceito' || input.status === 'aceite_restrito')
                ? 'encerrado'
                : current.situacao;

        const alteracoes: ErrorFieldChange[] = [
            {
                campo: 'validacao.aceiteUsuario',
                antes: USER_ACCEPTANCE_LABELS[current.validacao.aceiteUsuario.status],
                depois: USER_ACCEPTANCE_LABELS[nextAceite.status]
            }
        ];
        if (nextSituacao !== current.situacao) {
            alteracoes.push({
                campo: 'situacao',
                antes: STATUS_LABELS[current.situacao],
                depois: STATUS_LABELS[nextSituacao]
            });
        }

        const historyEntry: ErrorHistoryEntry = {
            id: this.nextInternalToken(`HIST-${current.id}`),
            dataHora: now,
            tipoEvento: 'aceite_usuario',
            autorOuFonte: nextAceite.confirmadoPor || 'Registro de Aceite',
            resumo: `Aceite do usuário atualizado para "${USER_ACCEPTANCE_LABELS[nextAceite.status]}"${nextAceite.escopoOuRestricao ? ` — Escopo/restrição: ${nextAceite.escopoOuRestricao}` : ''}${nextAceite.evidenciaAceite ? ` (Evidência: ${nextAceite.evidenciaAceite})` : ''}.`,
            alteracoes
        };

        const updated: ErrorRecord = {
            ...current,
            situacao: nextSituacao,
            validacao: {
                testes: { ...current.validacao.testes },
                aceiteUsuario: nextAceite
            },
            historico: [...current.historico, historyEntry],
            atualizadoEm: now
        };

        this.records[index] = updated;
        this.persist();
        this.notify();
        return deepClone(updated);
    }

    public attachSystemLogsToRecord(
        id: string,
        logs: SystemLogEntryLike[],
        notaOpcional?: string
    ): ErrorRecord {
        if (!Array.isArray(logs) || logs.length === 0) {
            throw new Error('Não há entradas de log selecionadas ou disponíveis para vincular.');
        }

        const formattedLines = logs
            .slice(0, 25)
            .map(l => {
                const mod = sanitizeErrorManagementText(l.module || l.agent || 'Sistema');
                const ts = sanitizeErrorManagementText(l.time || l.timestamp || '--');
                const st = sanitizeErrorManagementText(l.status || 'INFO');
                const msg = sanitizeErrorManagementText(l.msg || '');
                return `[${ts}] ${mod} (${st}): ${msg}`;
            })
            .join(' | ');

        const prefixNote = notaOpcional ? `${sanitizeErrorManagementText(notaOpcional).trim()} — ` : '';
        return this.addEvidence(id, {
            tipo: 'log',
            referencia: `SystemConfig.logs (${Math.min(logs.length, 25)} entrada(s))`,
            descricao: `${prefixNote}${formattedLines}`,
            autorOuFonte: 'Integração SystemConfig.logs'
        });
    }

    public ingestAutomaticFailureLog(logEntry: SystemLogEntryLike): ErrorRecord | null {
        if (!logEntry || typeof logEntry !== 'object') return null;

        const normalizedStatus = String(logEntry.status || '').trim().toUpperCase();
        if (!AUTOMATIC_FAILURE_LOG_STATUSES.has(normalizedStatus)) {
            return null;
        }

        if (this.ingestedLogRefs.has(logEntry as object)) {
            return null;
        }
        const resolvedModule = logEntry.module || logEntry.agent || 'Sistema';
        const resolvedTime = logEntry.time || logEntry.timestamp || '';
        const fingerprint = `${logEntry.id ?? ''}|${resolvedTime}|${resolvedModule}|${normalizedStatus}|${logEntry.msg}`;
        if (this.ingestedLogFingerprints.has(fingerprint)) {
            return null;
        }

        this.ingestedLogRefs.add(logEntry as object);
        this.ingestedLogFingerprints.add(fingerprint);

        const safeAgent = sanitizeErrorManagementText(resolvedModule).trim() || 'Sistema';
        const safeMsg = sanitizeErrorManagementText(logEntry.msg || 'Falha sem mensagem detalhada').trim();
        const safeTimestamp = sanitizeErrorManagementText(resolvedTime || nowFormatted());

        // Se já houver ocorrência técnica automática aberta para o mesmo módulo e mesma mensagem, anexa nova evidência sem duplicar registros
        const existingOpenAuto = this.records.find(
            r =>
                r.registroAutomatico &&
                r.origem === 'ocorrencia_tecnica' &&
                r.situacao === 'registrado' &&
                r.localizacao.modulo === safeAgent &&
                r.ocorrido === safeMsg
        );

        if (existingOpenAuto) {
            return this.addEvidence(existingOpenAuto.id, {
                tipo: 'log',
                referencia: `SystemConfig.logs [${safeTimestamp}]`,
                descricao: `Repetição automática capturada (${normalizedStatus}): ${safeMsg}`,
                autorOuFonte: 'Monitor Automático de Logs'
            });
        }

        const shortMsg = safeMsg.length > 72 ? `${safeMsg.slice(0, 69)}...` : safeMsg;
        return this.createRecord({
            id: this.suggestNextId('OCOR'),
            titulo: `Ocorrência automática em ${safeAgent}: ${shortMsg}`,
            descricao:
                'Ocorrência técnica gerada automaticamente a partir de falha/rejeição detectada nos logs de execução. Requer triagem humana; não é classificada automaticamente como defeito confirmado de código.',
            localizacao: {
                fase: 'Execução da Sessão',
                modulo: safeAgent,
                etapa: `Evento de Log (${normalizedStatus})`
            },
            esperado: 'Execução do módulo sem emissão de falha ou rejeição técnica nos logs.',
            ocorrido: safeMsg,
            origem: 'ocorrencia_tecnica',
            situacao: 'registrado',
            registroAutomatico: true,
            defeitoConfirmado: false,
            diagnosticoInicial: `Evento automático capturado do console de logs (${safeAgent} / ${normalizedStatus}) às ${safeTimestamp}: ${safeMsg}. Pendente de análise para distinguir serviço externo, IA, requisito ou código.`,
            autorOuFonte: 'Monitor Automático de Logs (SystemConfig)',
            evidenciasIniciais: [
                {
                    tipo: 'log',
                    referencia: `SystemConfig.logs [${safeTimestamp}]`,
                    descricao: `[${safeTimestamp}] ${safeAgent} (${normalizedStatus}): ${safeMsg}`
                }
            ]
        });
    }

    public syncFailureLogsFromList(logs: SystemLogEntryLike[]): { createdOrUpdated: number } {
        if (!Array.isArray(logs) || logs.length === 0) {
            return { createdOrUpdated: 0 };
        }
        let count = 0;
        // Percorre do mais antigo ao mais recente para preservar ordem cronológica
        for (let i = logs.length - 1; i >= 0; i -= 1) {
            const res = this.ingestAutomaticFailureLog(logs[i]);
            if (res) count += 1;
        }
        return { createdOrUpdated: count };
    }

    public bindToSystemConfig(sysConfig: typeof SystemConfig = SystemConfig): () => void {
        if (this.autoCaptureLogs && Array.isArray(sysConfig.logs)) {
            this.syncFailureLogsFromList(sysConfig.logs);
        }

        const handler = () => {
            if (!this.autoCaptureLogs || !Array.isArray(sysConfig.logs) || sysConfig.logs.length === 0) {
                return;
            }
            const recentSlice = sysConfig.logs.slice(0, 10);
            this.syncFailureLogsFromList(recentSlice);
        };

        sysConfig.subscribe(handler);
        return () => {
            sysConfig.unsubscribe(handler);
        };
    }

    public exportRecordsAsJson(filters?: ErrorSearchFilters): string {
        const selected = this.searchRecords(filters);
        const payload = {
            aplicativo: 'Editor Alfa',
            modulo: 'Gerenciamento de Erros e Divergências',
            versaoEsquema: 1,
            exportadoEm: nowFormatted(),
            filtrosAplicados: filters || null,
            resumo: {
                totalExportado: selected.length,
                porSituacao: selected.reduce<Record<string, number>>((acc, rec) => {
                    acc[rec.situacao] = (acc[rec.situacao] || 0) + 1;
                    return acc;
                }, {}),
                porOrigem: selected.reduce<Record<string, number>>((acc, rec) => {
                    acc[rec.origem] = (acc[rec.origem] || 0) + 1;
                    return acc;
                }, {}),
                defeitosConfirmados: selected.filter(r => r.defeitoConfirmado).length,
                ocorrenciasTecnicasNaoConfirmadas: selected.filter(
                    r => r.origem === 'ocorrencia_tecnica' && !r.defeitoConfirmado
                ).length,
                mudancasDeRequisito: selected.filter(r => r.origem === 'mudanca_requisito').length
            },
            registros: selected
        };
        return sanitizeErrorManagementText(JSON.stringify(payload, null, 2));
    }

    /**
     * Registra na DIV-002 a conferência interativa realizada pelo usuário ao selecionar e confirmar
     * uma das 10 opções na interface de teste (0 chamadas à IA), documentando qual base seguiu ao motor
     * e a preservação intacta do Tema-E original, mantendo obrigatoriamente a DIV-002 em
     * `aguardando_validacao` e `aceiteUsuario.status = 'pendente'` até manifestação expressa.
     */
    public recordDiv002OptionConference(params: {
        optionId: string;
        titulo: string;
        problema: string;
        objetivoGeral: string;
        objetivosEspecificos: string[];
        confirmedOptionFingerprint: string;
        originTemaETitle: string;
        originTemaEBaseFingerprint: string;
        temaEPreserved: boolean;
        hasPrecisionObservation: boolean;
        precisionObservationSummary?: string;
    }): ErrorRecord | null {
        const div002 = this.records.find(r => r.id === 'DIV-002');
        if (!div002) return null;
        if (div002.situacao === 'encerrado' || div002.validacao.aceiteUsuario.status === 'aceito') {
            return deepClone(div002);
        }

        const nowIso = nowFormatted();
        const prevDiag = div002.diagnosticoAtual;
        const safeOptionId = sanitizeErrorManagementText(params.optionId).trim();
        const safeTitulo = sanitizeErrorManagementText(params.titulo).trim();
        const safeProblema = sanitizeErrorManagementText(params.problema).trim();
        const safeObjGeral = sanitizeErrorManagementText(params.objetivoGeral).trim();
        const safeObjsEsp = (params.objetivosEspecificos || []).map(o =>
            sanitizeErrorManagementText(o).trim()
        );
        const obsTag = params.hasPrecisionObservation
            ? ` Observação de precisão sinalizada na revisão sem alteração silenciosa (${sanitizeErrorManagementText(params.precisionObservationSummary || safeOptionId)}).`
            : ' Opção sem ressalva específica de precisão na revisão.';

        const confDescription =
            `Conferência na interface de teste (0 chamadas à IA): opção ${safeOptionId} confirmada ("${safeTitulo}") -> ` +
            `Matriz entregue ao motor [problema: "${safeProblema}" | objetivo_geral: "${safeObjGeral}" | ` +
            `objetivos_especificos (${safeObjsEsp.length}): ${safeObjsEsp.join(' ; ')} | ` +
            `confirmedOptionFingerprint: ${sanitizeErrorManagementText(params.confirmedOptionFingerprint)}]. ` +
            `Tema-E original preservado intacto=${params.temaEPreserved ? 'SIM' : 'NÃO'} ` +
            `("${sanitizeErrorManagementText(params.originTemaETitle)}" · ${sanitizeErrorManagementText(params.originTemaEBaseFingerprint)}).` +
            obsTag;

        const existingConfEv = div002.evidencias.find(e => e.id === 'EV-DIV002-CONF');
        if (existingConfEv) {
            existingConfEv.referencia = `Interface de Conferência DIV-002 · ${safeOptionId} confirmada`;
            existingConfEv.descricao = confDescription;
            existingConfEv.registradoEm = nowIso;
        } else {
            div002.evidencias.push({
                id: 'EV-DIV002-CONF',
                tipo: 'print_nota',
                referencia: `Interface de Conferência DIV-002 · ${safeOptionId} confirmada`,
                descricao: confDescription,
                registradoEm: nowIso
            });
        }

        div002.diagnosticoAtual =
            `Conferência interativa registrada em ${safeOptionId} ("${safeTitulo}") com 0 novas chamadas à IA: ` +
            `MatrizMetodologica 1:1 pronta para o motor (${safeObjsEsp.length} objetivos específicos) e Tema-E original preservado intacto em consolidatedBase (${params.temaEPreserved ? 'verificado' : 'divergente'}).` +
            `${obsTag} Situação mantida em "Aguardando validação" e aceite do usuário pendente até avaliação pelo fluxo completo.`;

        div002.historico.push({
            id: this.nextInternalToken('HIST-DIV002-CONF'),
            dataHora: nowIso,
            tipoEvento: 'atualizacao_diagnostico',
            autorOuFonte: 'Conferência Interativa da Opção Confirmada (Interface de Teste)',
            resumo:
                `Opção ${safeOptionId} confirmada sem regenerar o lote (0 chamadas IA). Base efetiva demonstrada para o motor ` +
                `("${safeTitulo}") com preservação intacta do Tema-E original (${params.temaEPreserved ? 'confirmada' : 'não confirmada'}).` +
                `${obsTag} Aceite do usuário mantido pendente.`,
            diagnosticoAnteriorPreservado: prevDiag
        });

        // Garante que a conferência jamais encerre nem registre aceite automático
        div002.situacao = 'aguardando_validacao';
        div002.validacao.aceiteUsuario.status = 'pendente';
        div002.atualizadoEm = nowIso;

        this.persist();
        this.notify();
        return deepClone(div002);
    }
}

export const errorManagementService = new ErrorManagementService();
errorManagementService.bindToSystemConfig(SystemConfig);
