import assert from 'node:assert/strict';
import { SystemConfig } from './src/config/SystemConfig.js';
import {
    ErrorManagementService,
    StorageAdapter,
    STATUS_LABELS,
    ORIGIN_LABELS
} from './src/services/ErrorManagementService.js';
import { ErrorManagementPanel } from './src/ui/ErrorManagementPanel.js';
import { AdminSettings } from './src/ui/AdminSettings.js';

class PersistentMockStorage implements StorageAdapter {
    public store = new Map<string, string>();
    getItem(key: string): string | null {
        return this.store.has(key) ? (this.store.get(key) as string) : null;
    }
    setItem(key: string, value: string): void {
        this.store.set(key, value);
    }
    removeItem(key: string): void {
        this.store.delete(key);
    }
}

async function runTests() {
    const sharedStorage = new PersistentMockStorage();
    const results: Array<{ id: string; ok: boolean; detail: string }> = [];

    // ERR-01: Registros iniciais obrigatórios DIV-001 (aceite restrito) e DIV-002 (Em redefinição de requisito, aberta)
    {
        const svc = new ErrorManagementService({
            storage: sharedStorage,
            storageKey: 'test_alfa_errors_v1',
            autoCaptureLogs: false
        });

        const div001 = svc.getRecordById('DIV-001');
        assert.ok(div001, 'DIV-001 deve estar cadastrada na inicialização');
        assert.equal(div001.situacao, 'encerrado');
        assert.equal(div001.origem, 'falha_codigo');
        assert.equal(div001.defeitoConfirmado, true);
        assert.equal(div001.validacao.testes.status, 'aprovado');
        assert.equal(div001.validacao.aceiteUsuario.status, 'aceite_restrito');
        assert.match(div001.validacao.aceiteUsuario.escopoOuRestricao, /exclusivamente ao escopo analisado da DIV-001/i);
        assert.match(div001.validacao.aceiteUsuario.escopoOuRestricao, /DIV-002/);
        assert.ok(
            div001.evidencias.some(e => e.referencia === 'docs/REGISTRO_DIV_001.md'),
            'DIV-001 deve referenciar docs/REGISTRO_DIV_001.md'
        );
        assert.ok(div001.historico.length >= 4, 'DIV-001 deve preservar seu histórico');

        const div002 = svc.getRecordById('DIV-002');
        assert.ok(div002, 'DIV-002 deve estar cadastrada na inicialização');
        assert.equal(div002.situacao, 'aguardando_validacao');
        assert.notEqual(div002.situacao, 'encerrado', 'DIV-002 não pode estar encerrada');
        assert.equal(div002.origem, 'mudanca_requisito');
        assert.equal(
            div002.defeitoConfirmado,
            false,
            'Mudança/redefinição de requisito não deve ser marcada como defeito de código confirmado'
        );
        assert.equal(div002.validacao.testes.status, 'aprovado');
        assert.equal(
            div002.validacao.aceiteUsuario.status,
            'pendente',
            'Aceite do usuário na DIV-002 deve permanecer pendente até avaliação pelo fluxo completo'
        );
        assert.match(div002.validacao.aceiteUsuario.escopoOuRestricao, /fluxo completo/i);
        assert.ok(
            div002.evidencias.some(e => e.referencia === 'artifacts/div002_test_evidence.json') &&
                div002.evidencias.some(e => e.referencia === 'artifacts/div002_sem02_evidence.json') &&
                div002.evidencias.some(e => e.referencia === 'artifacts/div002_sem02_run2_evidence.json') &&
                div002.evidencias.some(e => e.referencia === 'artifacts/div002_det_evidence.json') &&
                div002.evidencias.some(e => e.referencia === 'artifacts/div002_v6_sem02_evidence.json') &&
                div002.evidencias.some(e => e.id === 'EV-DIV002-08' && e.referencia === 'docs/REGISTRO_DIV_002.md') &&
                div002.evidencias.some(e => e.id === 'EV-DIV002-09' && e.referencia.includes('DET-13')) &&
                div002.evidencias.some(
                    e => e.id === 'EV-DIV002-10' && e.referencia === 'artifacts/div002_opt01_sumario_evidence.json'
                ),
            'DIV-002 deve vincular todos os artefatos persistidos, docs/REGISTRO_DIV_002.md, EV-DIV002-09 e EV-DIV002-10'
        );
        const hist09 = div002.historico.find(h => h.id === 'HIST-DIV002-09');
        const hist10 = div002.historico.find(h => h.id === 'HIST-DIV002-10');
        const hist11 = div002.historico.find(h => h.id === 'HIST-DIV002-11');
        assert.ok(hist09, 'HIST-DIV002-09 deve permanecer integralmente preservado no histórico da DIV-002');
        assert.ok(hist10, 'HIST-DIV002-10 deve registrar a retificação de aceite pendente e a verificação DET-13');
        assert.ok(hist11, 'HIST-DIV002-11 deve registrar a execução real única do sumário da OPT-01');
        assert.ok(div002.historico.length >= 11, 'DIV-002 deve preservar o histórico completo até HIST-DIV002-11');

        const af1Div001 = svc.getRecordById('AF1-DIV-001');
        assert.ok(af1Div001, 'AF1-DIV-001 deve estar cadastrada na inicialização');
        assert.equal(af1Div001.situacao, 'aguardando_validacao');
        assert.notEqual(af1Div001.situacao, 'encerrado', 'AF1-DIV-001 não deve nascer encerrada sem aceite do usuário');
        assert.equal(af1Div001.origem, 'falha_codigo');
        assert.equal(af1Div001.defeitoConfirmado, true);
        assert.equal(af1Div001.validacao.testes.status, 'aprovado_mocks');
        assert.equal(af1Div001.validacao.aceiteUsuario.status, 'pendente');
        assert.ok(
            af1Div001.evidencias.some(e => e.referencia === 'docs/REGISTRO_AF1_DIV_001.md') &&
                af1Div001.evidencias.some(e => e.referencia === 'test_af1_div001.ts'),
            'AF1-DIV-001 deve referenciar docs/REGISTRO_AF1_DIV_001.md e test_af1_div001.ts'
        );

        results.push({
            id: 'ERR-01',
            ok: true,
            detail: `DIV-001 (${STATUS_LABELS[div001.situacao]}, aceite_restrito), DIV-002 (${STATUS_LABELS[div002.situacao]}, aceite pendente) e AF1-DIV-001 (${STATUS_LABELS[af1Div001.situacao]}, aprovado_mocks, aceite pendente) verificadas.`
        });
    }

    // ERR-02: Cadastro de novos registros (defeito vs mudança de requisito) e bloqueio de ID duplicado
    {
        const svc = new ErrorManagementService({
            storage: sharedStorage,
            storageKey: 'test_alfa_errors_v1',
            autoCaptureLogs: false
        });

        const nextSuggested = svc.suggestNextId('DIV');
        assert.equal(nextSuggested, 'DIV-003');

        const created = svc.createRecord({
            id: 'DIV-003',
            titulo: 'Falha simulada de paginação em seção personalizada',
            descricao: 'Registro de teste para validar cadastro completo.',
            localizacao: {
                fase: 'Fase 2 — Editor ABNT',
                modulo: 'Editor de Seções (Templates)',
                etapa: 'Renderização de Seção Personalizada'
            },
            esperado: 'Exibir cabeçalho numerado corretamente.',
            ocorrido: 'Cabeçalho exibido sem espaçamento superior.',
            origem: 'falha_codigo',
            situacao: 'em_analise',
            diagnosticoInicial: 'Diagnóstico original: estilo de margem ausente no contêiner.',
            evidenciasIniciais: [
                {
                    tipo: 'print_nota',
                    referencia: 'inspecao-visual-01',
                    descricao: 'Conferência de layout em seção customizada'
                }
            ]
        });

        assert.equal(created.id, 'DIV-003');
        assert.equal(created.defeitoConfirmado, true);
        assert.equal(created.validacao.aceiteUsuario.status, 'pendente');
        assert.equal(created.validacao.testes.status, 'nao_executado');

        assert.throws(
            () =>
                svc.createRecord({
                    id: 'div-003',
                    titulo: 'Duplicado',
                    descricao: 'Deve falhar',
                    localizacao: { fase: 'F1', modulo: 'M1', etapa: 'E1' },
                    esperado: 'A',
                    ocorrido: 'B',
                    origem: 'falha_codigo'
                }),
            /Já existe um registro cadastrado com o identificador DIV-003/
        );

        const reqChange = svc.createRecord({
            id: 'REQ-001',
            titulo: 'Ajuste de regra de negócio no limite de resumo',
            descricao: 'Solicitação de alteração de regra funcional.',
            localizacao: {
                fase: 'Fase 2 — Pré-Textuais',
                modulo: 'Formulário de Resumo',
                etapa: 'Contagem de palavras'
            },
            esperado: 'Permitir faixa configurável entre 150 e 500 palavras.',
            ocorrido: 'Regra anterior fixava aviso apenas em 250 palavras.',
            origem: 'mudanca_requisito',
            situacao: 'em_redefinicao_requisito'
        });

        assert.equal(
            reqChange.defeitoConfirmado,
            false,
            'Mudança de requisito deve permanecer explícita e nunca marcada como defeito confirmado'
        );

        results.push({
            id: 'ERR-02',
            ok: true,
            detail: 'Cadastro de DIV-003 e REQ-001 validado; bloqueio de ID duplicado e distinção de mudança de requisito confirmados.'
        });
    }

    // ERR-03: Atualização / correção preservando diagnóstico inicial e histórico anterior
    {
        const svc = new ErrorManagementService({
            storage: sharedStorage,
            storageKey: 'test_alfa_errors_v1',
            autoCaptureLogs: false
        });

        const before = svc.getRecordById('DIV-003')!;
        const initialDiag = before.diagnosticoInicial;
        const prevHistLen = before.historico.length;

        const updated = svc.updateRecord('DIV-003', {
            situacao: 'aguardando_validacao',
            diagnosticoAtual: 'Correção aplicada no espaçamento do contêiner da seção customizada.',
            notaHistorico: 'Aplicado ajuste de margem superior.'
        });

        assert.equal(
            updated.diagnosticoInicial,
            initialDiag,
            'Uma correção nunca deve apagar o diagnóstico inicial'
        );
        assert.equal(
            updated.diagnosticoAtual,
            'Correção aplicada no espaçamento do contêiner da seção customizada.'
        );
        assert.equal(updated.historico.length, prevHistLen + 1);
        assert.equal(updated.historico[0].id, before.historico[0].id, 'Entradas anteriores do histórico devem ser preservadas');
        const lastHist = updated.historico[updated.historico.length - 1];
        assert.equal(
            lastHist.diagnosticoAnteriorPreservado,
            initialDiag,
            'O diagnóstico anterior deve ficar preservado no evento de atualização/correção'
        );

        results.push({
            id: 'ERR-03',
            ok: true,
            detail: 'Atualização preservou diagnosticoInicial imutável e registrou diagnosticoAnteriorPreservado no histórico append-only.'
        });
    }

    // ERR-04: Separação estrita entre Testes Aprovados e Aceite do Usuário
    {
        const svc = new ErrorManagementService({
            storage: sharedStorage,
            storageKey: 'test_alfa_errors_v1',
            autoCaptureLogs: false
        });

        const afterTests = svc.recordTechnicalTestsValidation('DIV-003', {
            status: 'aprovado',
            suiteOuComando: 'npm test -- custom_section',
            resumoResultado: '3/3 asserções aprovadas',
            evidenciaTeste: 'artifacts/custom_section_test.json'
        });

        assert.equal(afterTests.validacao.testes.status, 'aprovado');
        assert.equal(
            afterTests.validacao.aceiteUsuario.status,
            'pendente',
            'Aprovar testes técnicos NÃO deve aprovar aceite do usuário automaticamente'
        );
        assert.equal(
            afterTests.situacao,
            'aguardando_validacao',
            'Aprovar testes técnicos NÃO deve encerrar a situação automaticamente'
        );

        const afterUserAccept = svc.recordUserAcceptanceValidation('DIV-003', {
            status: 'aceito',
            confirmadoPor: 'Usuário Responsável (Teste)',
            escopoOuRestricao: 'Validado na visualização A4 para seções personalizadas.',
            evidenciaAceite: 'ata-validacao-sessao-01',
            encerrarSeAceito: true
        });

        assert.equal(afterUserAccept.validacao.aceiteUsuario.status, 'aceito');
        assert.equal(afterUserAccept.situacao, 'encerrado');

        results.push({
            id: 'ERR-04',
            ok: true,
            detail: 'Independência entre testes técnicos aprovados e aceite do usuário validada.'
        });
    }

    // ERR-05: Persistência entre sessões (nova instância lê estado salvo sem sobrescrever edições)
    {
        const reloadedSvc = new ErrorManagementService({
            storage: sharedStorage,
            storageKey: 'test_alfa_errors_v1',
            autoCaptureLogs: false
        });

        const all = reloadedSvc.getAllRecords();
        assert.equal(all.length, 5, 'Deve restaurar DIV-001, DIV-002, AF1-DIV-001, DIV-003 e REQ-001 após nova sessão');
        const restoredDiv003 = reloadedSvc.getRecordById('DIV-003')!;
        assert.equal(restoredDiv003.situacao, 'encerrado');
        assert.equal(restoredDiv003.validacao.testes.status, 'aprovado');
        assert.equal(restoredDiv003.validacao.aceiteUsuario.status, 'aceito');
        assert.equal(
            restoredDiv003.diagnosticoInicial,
            'Diagnóstico original: estilo de margem ausente no contêiner.'
        );
        const restoredDiv002 = reloadedSvc.getRecordById('DIV-002')!;
        assert.equal(restoredDiv002.situacao, 'aguardando_validacao');

        results.push({
            id: 'ERR-05',
            ok: true,
            detail: 'Persistência entre sessões validada sem perda de histórico nem sobrescrita de registros.'
        });
    }

    // ERR-06: Pesquisa e filtros por identificador, situação, origem e módulo
    {
        const svc = new ErrorManagementService({
            storage: sharedStorage,
            storageKey: 'test_alfa_errors_v1',
            autoCaptureLogs: false
        });

        assert.equal(svc.searchRecords({ identificador: 'DIV-002' }).length, 1);
        assert.equal(svc.searchRecords({ situacao: 'aguardando_validacao', identificador: 'DIV-002' }).length, 1);
        assert.equal(svc.searchRecords({ situacao: 'em_redefinicao_requisito' }).length, 1); // REQ-001
        assert.equal(svc.searchRecords({ origem: 'mudanca_requisito' }).length, 2);
        assert.equal(
            svc.searchRecords({ origem: 'mudanca_requisito', modulo: 'EditheAgent' }).map(r => r.id)[0],
            'DIV-002'
        );
        assert.equal(
            svc.searchRecords({ situacao: 'encerrado', modulo: 'EditheMatrixBridge' }).map(r => r.id)[0],
            'DIV-001'
        );
        assert.equal(svc.searchRecords({ busca: 'REGISTRO_DIV_001.md' }).map(r => r.id)[0], 'DIV-001');

        results.push({
            id: 'ERR-06',
            ok: true,
            detail: 'Pesquisa e filtros combinados (identificador, situação, origem, módulo e texto) validados.'
        });
    }

    // ERR-07: Integração com SystemConfig.logs (ocorrência automática NÃO confirma defeito + sanitização + anexo)
    {
        const previousLogs = [...SystemConfig.logs];
        SystemConfig.logs = [];

        const svc = new ErrorManagementService({
            storage: sharedStorage,
            storageKey: 'test_alfa_errors_v1',
            autoCaptureLogs: true
        });
        const unbind = svc.bindToSystemConfig(SystemConfig);

        try {
            // Log informativo não gera ocorrência de erro
            SystemConfig.log('SearchAgent', 'INFO', 'Consulta acadêmica iniciada normalmente.');
            assert.equal(svc.getAllRecords().length, 5);

            // Falha automática gera ocorrência técnica em triagem, sem confirmar defeito e sanitizando segredo
            SystemConfig.log(
                'SearchAgent',
                'ERROR',
                'Falha HTTP 429 ao consultar API externa Authorization: Bearer segredo_teste_12345'
            );

            const autoRecord = svc.getRecordById('OCOR-001');
            assert.ok(autoRecord, 'OCOR-001 deve ser gerada a partir de falha automática no SystemConfig.logs');
            assert.equal(autoRecord.registroAutomatico, true);
            assert.equal(autoRecord.origem, 'ocorrencia_tecnica');
            assert.equal(autoRecord.situacao, 'registrado');
            assert.equal(
                autoRecord.defeitoConfirmado,
                false,
                'Falha automática NÃO pode ser classificada automaticamente como defeito confirmado'
            );
            assert.equal(autoRecord.validacao.aceiteUsuario.status, 'pendente');
            assert.ok(
                !autoRecord.ocorrido.includes('segredo_teste_12345'),
                'Credenciais em logs devem ser sanitizadas na ocorrência'
            );

            // Anexar logs existentes a um registro específico
            const withAttachedLogs = svc.attachSystemLogsToRecord(
                'DIV-002',
                SystemConfig.logs,
                'Snapshot de console para conferência'
            );
            assert.ok(
                withAttachedLogs.evidencias.some(
                    e => e.tipo === 'log' && e.descricao.includes('Snapshot de console para conferência')
                )
            );
        } finally {
            unbind();
            SystemConfig.logs = previousLogs;
        }

        results.push({
            id: 'ERR-07',
            ok: true,
            detail: 'Integração com SystemConfig.logs validada (OCOR-001 criada como ocorrencia_tecnica com defeitoConfirmado=false e sanitização ativa).'
        });
    }

    // ERR-08: Exportação JSON sanitizada e renderização do painel nas Configurações (AdminSettings)
    {
        const svc = new ErrorManagementService({
            storage: sharedStorage,
            storageKey: 'test_alfa_errors_v1',
            autoCaptureLogs: false
        });

        const exportedAll = svc.exportRecordsAsJson();
        assert.ok(!exportedAll.includes('segredo_teste_12345'), 'Exportação JSON não pode conter segredos');
        const parsedAll = JSON.parse(exportedAll);
        assert.equal(parsedAll.aplicativo, 'Editor Alfa');
        assert.equal(parsedAll.resumo.totalExportado, 6);
        assert.equal(parsedAll.resumo.mudancasDeRequisito, 2);
        assert.equal(parsedAll.resumo.ocorrenciasTecnicasNaoConfirmadas, 1);

        const exportedFiltered = JSON.parse(
            svc.exportRecordsAsJson({ situacao: 'aguardando_validacao', identificador: 'DIV-002' })
        );
        assert.equal(exportedFiltered.resumo.totalExportado, 1);
        assert.equal(exportedFiltered.registros[0].id, 'DIV-002');

        // Verificação da renderização HTML da visão principal e ferramentas das Configurações
        const htmlMain = ErrorManagementPanel.renderMainView();
        const htmlTools = ErrorManagementPanel.renderRightTools();
        assert.ok(htmlMain.includes('Gerenciamento de Erros e Divergências'));
        assert.ok(htmlMain.includes('DIV-001'));
        assert.ok(htmlMain.includes('DIV-002'));
        assert.ok(htmlMain.includes('Aguardando validação'));
        assert.ok(htmlMain.includes('Diagnóstico Inicial (Preservado / Imutável)'));
        assert.ok(htmlTools.includes('Exportar Registros (JSON)'));
        assert.ok(typeof AdminSettings.render === 'function');

        results.push({
            id: 'ERR-08',
            ok: true,
            detail: 'Exportação JSON (completa e filtrada) e renderização do painel nas Configurações validadas.'
        });
    }

    // ERR-09: Conferência interativa do lote preservado na DIV-002 mantém situação Aguardando validação e aceite pendente
    {
        const svc = new ErrorManagementService({
            storage: sharedStorage,
            storageKey: 'test_alfa_errors_v1',
            autoCaptureLogs: false
        });

        const div002Before = svc.getRecordById('DIV-002')!;
        assert.ok(
            div002Before.evidencias.some(e => e.id === 'EV-DIV002-07') &&
                div002Before.evidencias.some(e => e.id === 'EV-DIV002-09') &&
                div002Before.evidencias.some(e => e.id === 'EV-DIV002-10'),
            'EV-DIV002-07, EV-DIV002-09 e EV-DIV002-10 devem constar nas evidências da DIV-002'
        );
        assert.ok(
            div002Before.historico.some(h => h.id === 'HIST-DIV002-08') &&
                div002Before.historico.some(h => h.id === 'HIST-DIV002-09') &&
                div002Before.historico.some(h => h.id === 'HIST-DIV002-10') &&
                div002Before.historico.some(h => h.id === 'HIST-DIV002-11'),
            'HIST-DIV002-08, HIST-DIV002-09, HIST-DIV002-10 e HIST-DIV002-11 devem constar no histórico da DIV-002'
        );
        assert.equal(div002Before.situacao, 'aguardando_validacao');
        assert.equal(div002Before.validacao.aceiteUsuario.status, 'pendente');

        const afterConf = svc.recordDiv002OptionConference({
            optionId: 'OPT-08',
            titulo: 'AVALIAÇÃO E MEDIAÇÃO: caminhos para a leitura nos anos iniciais',
            problema: 'Como a avaliação diagnóstica subsidia a mediação docente no enfrentamento de dificuldades de leitura?',
            objetivoGeral: 'Analisar a articulação entre avaliação e mediação docente no processo de alfabetização.',
            objetivosEspecificos: [
                'Estudar o conceito de avaliação mediadora no contexto da alfabetização',
                'Relacionar o diagnóstico de leitura ao planejamento da mediação docente',
                'Propor reflexões sobre o acompanhamento contínuo do aluno com dificuldade de leitura'
            ],
            confirmedOptionFingerprint: 'optfp1:opt08test',
            originTemaETitle:
                'Práticas de mediação docente frente às dificuldades de leitura na alfabetização em escolas públicas dos anos iniciais',
            originTemaEBaseFingerprint: 'fp1:67941cdb',
            temaEPreserved: true,
            hasPrecisionObservation: true,
            precisionObservationSummary:
                'Omissão de "escola pública", oscilação conceitual entre avaliação diagnóstica e mediadora e verbos amplos.'
        });

        assert.ok(afterConf, 'recordDiv002OptionConference deve atualizar a DIV-002');
        assert.equal(
            afterConf!.situacao,
            'aguardando_validacao',
            'Conferência de opção NÃO pode encerrar a DIV-002'
        );
        assert.equal(
            afterConf!.validacao.aceiteUsuario.status,
            'pendente',
            'Conferência de opção deve manter aceiteUsuario pendente'
        );
        assert.ok(
            afterConf!.evidencias.some(e => e.id === 'EV-DIV002-CONF' && e.descricao.includes('OPT-08')),
            'EV-DIV002-CONF deve registrar a opção confirmada e a base que segue ao motor'
        );
        assert.ok(
            afterConf!.historico.some(h => h.id.startsWith('HIST-DIV002-CONF-') && h.resumo.includes('OPT-08')),
            'Histórico da DIV-002 deve registrar o evento de conferência sem apagar entradas anteriores'
        );

        // Verifica reconciliação aditiva de snapshot anterior (que tinha HIST-DIV002-09 com aceite_restrito e ainda não tinha HIST-DIV002-10 / HIST-DIV002-11)
        const legacySnapshotStorage = new PersistentMockStorage();
        const legacyDiv002 = JSON.parse(JSON.stringify(div002Before));
        legacyDiv002.historico = legacyDiv002.historico.filter(
            (h: any) => h.id !== 'HIST-DIV002-10' && h.id !== 'HIST-DIV002-11' && h.id !== 'HIST-DIV002-12'
        );
        legacyDiv002.evidencias = legacyDiv002.evidencias.filter(
            (e: any) => e.id !== 'EV-DIV002-09' && e.id !== 'EV-DIV002-10'
        );
        legacyDiv002.validacao.aceiteUsuario = {
            status: 'aceite_restrito',
            confirmadoPor: 'Snapshot anterior',
            escopoOuRestricao: 'Percurso visual OPT-01',
            evidenciaAceite: 'HIST-DIV002-09',
            confirmadoEm: '2026-10-30T15:36:00.000Z'
        };
        legacySnapshotStorage.setItem(
            'legacy_div002_sync_test',
            JSON.stringify({
                schemaVersion: 1,
                autoCaptureLogs: false,
                updatedAt: '2026-10-30T15:36:00.000Z',
                records: [legacyDiv002]
            })
        );
        const migratedSvc = new ErrorManagementService({
            storage: legacySnapshotStorage,
            storageKey: 'legacy_div002_sync_test',
            autoCaptureLogs: false
        });
        const migratedDiv002 = migratedSvc.getRecordById('DIV-002')!;
        assert.equal(migratedDiv002.validacao.aceiteUsuario.status, 'pendente');
        assert.ok(migratedDiv002.historico.some(h => h.id === 'HIST-DIV002-09'));
        assert.ok(migratedDiv002.historico.some(h => h.id === 'HIST-DIV002-10'));
        assert.ok(migratedDiv002.historico.some(h => h.id === 'HIST-DIV002-11'));
        assert.ok(migratedDiv002.historico.some(h => h.id === 'HIST-DIV002-12'));
        assert.ok(migratedDiv002.evidencias.some(e => e.id === 'EV-DIV002-10'));

        ErrorManagementPanel.focusRecord('DIV-002');
        const htmlDiv002Selected = ErrorManagementPanel.renderMainView();
        assert.ok(
            htmlDiv002Selected.includes('id="err-btn-open-div002-conference"'),
            'Detalhe da DIV-002 deve exibir botão direto para abrir as 10 opções preservadas sem regenerar'
        );

        results.push({
            id: 'ERR-09',
            ok: true,
            detail: 'Conferência do lote preservado, preservação de HIST-DIV002-09..12, EV-DIV002-10 e manutenção de aceite pendente validadas.'
        });
    }

    console.log('=== VERIFICAÇÃO DO GERENCIAMENTO DE ERROS (EDITOR ALFA) ===');
    for (const r of results) {
        console.log(`[PASS] ${r.id}: ${r.detail}`);
    }
    console.log(`TOTAL: ${results.length}/${results.length} verificações aprovadas.`);
}

runTests().catch(err => {
    console.error('[FAIL] Erro na validação do Gerenciamento de Erros:', err);
    process.exit(1);
});
