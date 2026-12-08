import { SystemConfig } from "../config/SystemConfig.js";
import {
    errorManagementService,
    ErrorManagementService,
    ErrorRecord,
    ErrorRecordOrigin,
    ErrorRecordStatus,
    ErrorEvidenceType,
    TechnicalTestValidationStatus,
    UserAcceptanceStatus,
    ErrorSearchFilters,
    ORIGIN_LABELS,
    STATUS_LABELS,
    EVIDENCE_TYPE_LABELS,
    TEST_STATUS_LABELS,
    USER_ACCEPTANCE_LABELS
} from "../services/ErrorManagementService.js";

type PanelMode = 'detail' | 'create' | 'edit';

interface FeedbackBanner {
    kind: 'success' | 'error' | 'info';
    message: string;
}

function escapeHtml(value: unknown): string {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatDateDisplay(isoOrText: string): string {
    if (!isoOrText) return '—';
    const parsed = new Date(isoOrText);
    if (Number.isNaN(parsed.getTime())) {
        return isoOrText;
    }
    return parsed.toLocaleString('pt-BR', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function getStatusAccent(situacao: ErrorRecordStatus): { border: string; bg: string; fg: string } {
    switch (situacao) {
        case 'encerrado':
            return { border: '#10b981', bg: 'rgba(16, 185, 129, 0.14)', fg: '#6ee7b7' };
        case 'em_redefinicao_requisito':
            return { border: '#38bdf8', bg: 'rgba(56, 189, 248, 0.14)', fg: '#7dd3fc' };
        case 'aguardando_validacao':
            return { border: '#a855f7', bg: 'rgba(168, 85, 247, 0.14)', fg: '#d8b4fe' };
        case 'em_correcao':
            return { border: '#f59e0b', bg: 'rgba(245, 158, 11, 0.14)', fg: '#fcd34d' };
        case 'em_analise':
            return { border: '#3b82f6', bg: 'rgba(59, 130, 246, 0.14)', fg: '#93c5fd' };
        case 'registrado':
        default:
            return { border: '#94a3b8', bg: 'rgba(148, 163, 184, 0.14)', fg: '#cbd5e1' };
    }
}

function getOriginAccent(origem: ErrorRecordOrigin): { border: string; bg: string; fg: string; note: string } {
    switch (origem) {
        case 'mudanca_requisito':
            return {
                border: '#38bdf8',
                bg: 'rgba(56, 189, 248, 0.12)',
                fg: '#7dd3fc',
                note: 'Mudança de requisito — não é defeito de código'
            };
        case 'interpretacao_requisito':
            return {
                border: '#818cf8',
                bg: 'rgba(129, 140, 248, 0.12)',
                fg: '#a5b4fc',
                note: 'Alinhamento / interpretação de requisito'
            };
        case 'ocorrencia_tecnica':
            return {
                border: '#f59e0b',
                bg: 'rgba(245, 158, 11, 0.12)',
                fg: '#fcd34d',
                note: 'Ocorrência em triagem — defeito não confirmado'
            };
        case 'ia':
            return {
                border: '#c084fc',
                bg: 'rgba(192, 132, 252, 0.12)',
                fg: '#e9d5ff',
                note: 'Comportamento / saída do modelo de IA'
            };
        case 'servico_externo':
            return {
                border: '#fb923c',
                bg: 'rgba(251, 146, 60, 0.12)',
                fg: '#fdba74',
                note: 'Serviço externo / taxa / rede'
            };
        case 'falha_codigo':
        default:
            return {
                border: '#f87171',
                bg: 'rgba(248, 113, 113, 0.12)',
                fg: '#fca5a5',
                note: 'Defeito / falha de implementação'
            };
    }
}

export class ErrorManagementPanel {
    private static selectedRecordId: string = 'DIV-002';
    private static mode: PanelMode = 'detail';
    private static filters: ErrorSearchFilters = {
        identificador: '',
        busca: '',
        situacao: 'todos',
        origem: 'todos',
        modulo: ''
    };
    private static feedback: FeedbackBanner | null = null;
    private static lastExportJsonPreview: string | null = null;
    private static showTestsForm: boolean = false;
    private static showAcceptanceForm: boolean = false;
    private static showEvidenceForm: boolean = false;

    public static getService(): ErrorManagementService {
        return errorManagementService;
    }

    public static resetTransientUiState(): void {
        this.mode = 'detail';
        this.feedback = null;
        this.lastExportJsonPreview = null;
        this.showTestsForm = false;
        this.showAcceptanceForm = false;
        this.showEvidenceForm = false;
    }

    public static focusRecord(recordId: string): void {
        this.selectedRecordId = recordId;
        this.filters = {
            identificador: '',
            busca: '',
            situacao: 'todos',
            origem: 'todos',
            modulo: ''
        };
        this.resetTransientUiState();
    }

    private static resolveSelectedRecord(filtered: ErrorRecord[], all: ErrorRecord[]): ErrorRecord | null {
        if (filtered.length === 0) return null;
        const inFiltered = filtered.find(r => r.id === this.selectedRecordId);
        if (inFiltered) return inFiltered;
        const first = filtered[0] || all[0] || null;
        if (first) {
            this.selectedRecordId = first.id;
        }
        return first;
    }

    public static renderRightTools(): string {
        const svc = this.getService();
        const autoActive = svc.isAutoCaptureEnabled();
        const totalLogs = SystemConfig.logs.length;

        return `
            <div style="background: #0f172a; border: 1px solid #334155; border-radius: 6px; padding: 12px; margin-bottom: 12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
                    <span style="font-size:0.75rem; font-weight:700; color:#e2e8f0;">Captura de Falhas (Logs)</span>
                    <input
                        type="checkbox"
                        id="err-chk-auto-logs"
                        ${autoActive ? 'checked' : ''}
                        style="accent-color:#10b981; width:16px; height:16px; cursor:pointer;"
                    >
                </div>
                <div style="font-size:0.68rem; color:#94a3b8; line-height:1.4;">
                    Eventos ERROR / CRITICAL / INDEFERIDO geram <strong>ocorrência técnica</strong> para triagem, sem classificar automaticamente como defeito confirmado.
                </div>
            </div>

            <button id="err-tool-new" type="button" class="adm-tool-btn" style="text-align: left; padding: 11px 12px; background: #0f172a; color: #e2e8f0; border: 1px solid #3b82f6; border-radius: 6px; margin-bottom: 10px; cursor: pointer; width:100%; font-family: inherit; font-size: 0.78rem; font-weight: 700;">
                <i class="fas fa-plus-circle" style="color: #3b82f6; margin-right: 8px;"></i> Novo Registro
            </button>

            <button id="err-tool-sync-logs" type="button" class="adm-tool-btn" style="text-align: left; padding: 11px 12px; background: #0f172a; color: #e2e8f0; border: 1px solid #334155; border-radius: 6px; margin-bottom: 10px; cursor: pointer; width:100%; font-family: inherit; font-size: 0.78rem;">
                <i class="fas fa-terminal" style="color: #f59e0b; margin-right: 8px;"></i> Triar Falhas dos Logs (${totalLogs})
            </button>

            <button id="err-tool-export-all" type="button" class="adm-tool-btn" style="text-align: left; padding: 11px 12px; background: #0f172a; color: #e2e8f0; border: 1px solid #334155; border-radius: 6px; margin-bottom: 10px; cursor: pointer; width:100%; font-family: inherit; font-size: 0.78rem;">
                <i class="fas fa-file-export" style="color: #10b981; margin-right: 8px;"></i> Exportar Registros (JSON)
            </button>
        `;
    }

    public static renderMainView(): string {
        const svc = this.getService();
        const allRecords = svc.getAllRecords();
        const filteredRecords = svc.searchRecords(this.filters);
        const modules = svc.getAvailableModules();
        const selected = this.resolveSelectedRecord(filteredRecords, allRecords);

        const totalCount = allRecords.length;
        const reqRedefCount = allRecords.filter(
            r => r.situacao === 'em_redefinicao_requisito' || r.origem === 'mudanca_requisito'
        ).length;
        const openCount = allRecords.filter(r => r.situacao !== 'encerrado').length;
        const autoTriagemCount = allRecords.filter(
            r => r.origem === 'ocorrencia_tecnica' && !r.defeitoConfirmado
        ).length;
        const closedCount = allRecords.filter(r => r.situacao === 'encerrado').length;

        const feedbackHtml = this.feedback
            ? `
            <div id="err-feedback-banner" style="margin-bottom: 14px; padding: 10px 14px; border-radius: 6px; border: 1px solid ${
                this.feedback.kind === 'error'
                    ? '#ef4444'
                    : this.feedback.kind === 'success'
                      ? '#10b981'
                      : '#38bdf8'
            }; background: ${
                this.feedback.kind === 'error'
                    ? 'rgba(239, 68, 68, 0.12)'
                    : this.feedback.kind === 'success'
                      ? 'rgba(16, 185, 129, 0.12)'
                      : 'rgba(56, 189, 248, 0.12)'
            }; color: #f8fafc; font-size: 0.78rem; display: flex; justify-content: space-between; align-items: center; gap: 12px;">
                <span>${escapeHtml(this.feedback.message)}</span>
                <button type="button" id="err-btn-close-feedback" style="background: transparent; border: none; color: #cbd5e1; cursor: pointer; font-family: inherit; font-size: 0.75rem;">Fechar</button>
            </div>
        `
            : '';

        const exportPreviewHtml = this.lastExportJsonPreview
            ? `
            <div id="err-export-preview-box" style="margin-bottom: 16px; background: #020617; border: 1px solid #334155; border-radius: 6px; padding: 12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <span style="font-size:0.75rem; font-weight:700; color:#10b981;">JSON Exportado (Sanitizado)</span>
                    <button type="button" id="err-btn-close-export-preview" style="background:#1e293b; border:1px solid #334155; color:#cbd5e1; border-radius:4px; padding:4px 8px; cursor:pointer; font-size:0.7rem; font-family:inherit;">Ocultar prévia</button>
                </div>
                <textarea readonly id="err-export-json-textarea" style="width:100%; height:130px; background:#0f172a; color:#cbd5e1; border:1px solid #1e293b; border-radius:4px; padding:8px; font-family:inherit; font-size:0.7rem;">${escapeHtml(this.lastExportJsonPreview)}</textarea>
            </div>
        `
            : '';

        return `
            <div id="error-management-root" style="display: flex; flex-direction: column; gap: 16px;">
                <!-- Cabeçalho -->
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; border-bottom: 1px solid #334155; padding-bottom: 14px;">
                    <div>
                        <h2 style="font-size: 1.25rem; margin: 0 0 4px 0; color: #f8fafc;">Gerenciamento de Erros e Divergências</h2>
                        <p style="margin: 0; font-size: 0.74rem; color: #94a3b8;">
                            Cadastro, consulta, evidências, histórico preservado e separação entre testes aprovados, mudanças de requisito e aceite do usuário.
                        </p>
                    </div>
                    <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                        <button type="button" id="err-btn-new" style="padding: 8px 14px; background: #2563eb; color: #ffffff; border: 1px solid #3b82f6; border-radius: 6px; cursor: pointer; font-family: inherit; font-size: 0.76rem; font-weight: 700;">
                            <i class="fas fa-plus"></i> Novo Registro
                        </button>
                        <button type="button" id="err-btn-export" style="padding: 8px 14px; background: #1e293b; color: #e2e8f0; border: 1px solid #475569; border-radius: 6px; cursor: pointer; font-family: inherit; font-size: 0.76rem; font-weight: 700;">
                            <i class="fas fa-download" style="color:#10b981;"></i> Exportar Filtrados (${filteredRecords.length})
                        </button>
                    </div>
                </div>

                ${feedbackHtml}
                ${exportPreviewHtml}

                <!-- Resumo Numérico Tabular -->
                <div style="display: grid; grid-template-columns: repeat(5, minmax(120px, 1fr)); gap: 10px; font-variant-numeric: tabular-nums;">
                    <div style="background:#1e293b; border:1px solid #334155; border-radius:6px; padding:10px 12px;">
                        <div style="font-size:0.66rem; color:#94a3b8; text-transform:uppercase;">Total Registrado</div>
                        <div style="font-size:1.15rem; font-weight:800; color:#f8fafc; margin-top:2px;">${totalCount}</div>
                    </div>
                    <div style="background:#1e293b; border:1px solid #334155; border-radius:6px; padding:10px 12px;">
                        <div style="font-size:0.66rem; color:#94a3b8; text-transform:uppercase;">Em Aberto</div>
                        <div style="font-size:1.15rem; font-weight:800; color:#fcd34d; margin-top:2px;">${openCount}</div>
                    </div>
                    <div style="background:#1e293b; border:1px solid #0284c7; border-radius:6px; padding:10px 12px;">
                        <div style="font-size:0.66rem; color:#7dd3fc; text-transform:uppercase;">Mudança Requisito</div>
                        <div style="font-size:1.15rem; font-weight:800; color:#38bdf8; margin-top:2px;">${reqRedefCount}</div>
                    </div>
                    <div style="background:#1e293b; border:1px solid #334155; border-radius:6px; padding:10px 12px;">
                        <div style="font-size:0.66rem; color:#94a3b8; text-transform:uppercase;">Triagem de Logs</div>
                        <div style="font-size:1.15rem; font-weight:800; color:#fbbf24; margin-top:2px;">${autoTriagemCount}</div>
                    </div>
                    <div style="background:#1e293b; border:1px solid #334155; border-radius:6px; padding:10px 12px;">
                        <div style="font-size:0.66rem; color:#94a3b8; text-transform:uppercase;">Encerrados</div>
                        <div style="font-size:1.15rem; font-weight:800; color:#34d399; margin-top:2px;">${closedCount}</div>
                    </div>
                </div>

                <!-- Barra de Pesquisa e Filtros -->
                <div style="background: #1e293b; border: 1px solid #334155; border-radius: 6px; padding: 12px; display: grid; grid-template-columns: 140px 1fr 185px 195px 180px auto; gap: 8px; align-items: end;">
                    <div>
                        <label style="display:block; font-size:0.66rem; color:#94a3b8; margin-bottom:4px;">IDENTIFICADOR</label>
                        <input
                            type="text"
                            id="err-flt-id"
                            placeholder="Ex.: DIV-002"
                            value="${escapeHtml(this.filters.identificador || '')}"
                            style="width:100%; padding:7px 8px; background:#0f172a; border:1px solid #334155; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.75rem;"
                        >
                    </div>
                    <div>
                        <label style="display:block; font-size:0.66rem; color:#94a3b8; margin-bottom:4px;">PESQUISA TEXTUAL</label>
                        <input
                            type="text"
                            id="err-flt-query"
                            placeholder="Descrição, esperado, ocorrido, evidência..."
                            value="${escapeHtml(this.filters.busca || '')}"
                            style="width:100%; padding:7px 8px; background:#0f172a; border:1px solid #334155; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.75rem;"
                        >
                    </div>
                    <div>
                        <label style="display:block; font-size:0.66rem; color:#94a3b8; margin-bottom:4px;">SITUAÇÃO</label>
                        <select id="err-flt-status" style="width:100%; padding:7px 8px; background:#0f172a; border:1px solid #334155; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.74rem;">
                            <option value="todos" ${!this.filters.situacao || this.filters.situacao === 'todos' ? 'selected' : ''}>Todas as situações</option>
                            ${(Object.keys(STATUS_LABELS) as ErrorRecordStatus[])
                                .map(
                                    st =>
                                        `<option value="${st}" ${this.filters.situacao === st ? 'selected' : ''}>${escapeHtml(STATUS_LABELS[st])}</option>`
                                )
                                .join('')}
                        </select>
                    </div>
                    <div>
                        <label style="display:block; font-size:0.66rem; color:#94a3b8; margin-bottom:4px;">ORIGEM</label>
                        <select id="err-flt-origin" style="width:100%; padding:7px 8px; background:#0f172a; border:1px solid #334155; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.74rem;">
                            <option value="todos" ${!this.filters.origem || this.filters.origem === 'todos' ? 'selected' : ''}>Todas as origens</option>
                            ${(Object.keys(ORIGIN_LABELS) as ErrorRecordOrigin[])
                                .map(
                                    or =>
                                        `<option value="${or}" ${this.filters.origem === or ? 'selected' : ''}>${escapeHtml(ORIGIN_LABELS[or])}</option>`
                                )
                                .join('')}
                        </select>
                    </div>
                    <div>
                        <label style="display:block; font-size:0.66rem; color:#94a3b8; margin-bottom:4px;">MÓDULO</label>
                        <select id="err-flt-module" style="width:100%; padding:7px 8px; background:#0f172a; border:1px solid #334155; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.74rem;">
                            <option value="" ${!this.filters.modulo ? 'selected' : ''}>Todos os módulos</option>
                            ${modules
                                .map(
                                    mod =>
                                        `<option value="${escapeHtml(mod)}" ${this.filters.modulo === mod ? 'selected' : ''}>${escapeHtml(mod)}</option>`
                                )
                                .join('')}
                        </select>
                    </div>
                    <div style="display:flex; gap:6px;">
                        <button type="button" id="err-btn-apply-filters" style="padding:7px 11px; background:#334155; color:#f8fafc; border:1px solid #475569; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.73rem; font-weight:700;">Filtrar</button>
                        <button type="button" id="err-btn-clear-filters" style="padding:7px 9px; background:#0f172a; color:#94a3b8; border:1px solid #334155; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.73rem;">Limpar</button>
                    </div>
                </div>

                <!-- Corpo Mestre-Detalhe -->
                <div style="display: grid; grid-template-columns: 320px 1fr; gap: 16px; align-items: start;">
                    <!-- Lista Lateral de Registros -->
                    <div id="err-records-list" style="display: flex; flex-direction: column; gap: 8px; max-height: calc(100vh - 360px); overflow-y: auto; padding-right: 4px;">
                        ${this.renderRecordListItems(filteredRecords, selected?.id || '')}
                    </div>

                    <!-- Área Principal: Ficha ou Formulário -->
                    <div id="err-detail-pane" style="background: #1e293b; border: 1px solid #334155; border-radius: 6px; padding: 18px;">
                        ${
                            this.mode === 'create'
                                ? this.renderCreateOrEditForm(null)
                                : this.mode === 'edit' && selected
                                  ? this.renderCreateOrEditForm(selected)
                                  : selected
                                    ? this.renderRecordDetail(selected)
                                    : `<div style="padding: 30px; text-align: center; color: #94a3b8; font-size: 0.85rem;">Nenhum registro corresponde aos filtros atuais.</div>`
                        }
                    </div>
                </div>
            </div>
        `;
    }

    private static renderRecordListItems(records: ErrorRecord[], selectedId: string): string {
        if (records.length === 0) {
            return `
                <div style="background:#1e293b; border:1px dashed #475569; border-radius:6px; padding:18px; text-align:center; color:#94a3b8; font-size:0.76rem;">
                    Nenhum registro encontrado para o filtro aplicado.
                </div>
            `;
        }

        return records
            .map(rec => {
                const isSelected = rec.id === selectedId && this.mode !== 'create';
                const statusStyle = getStatusAccent(rec.situacao);
                const originStyle = getOriginAccent(rec.origem);
                return `
                    <div
                        class="err-record-card"
                        data-record-id="${escapeHtml(rec.id)}"
                        style="background: ${isSelected ? '#0f172a' : '#1e293b'}; border: 1px solid ${
                            isSelected ? '#3b82f6' : '#334155'
                        }; border-left: 4px solid ${statusStyle.border}; border-radius: 6px; padding: 11px 12px; cursor: pointer;"
                    >
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
                            <span style="font-weight:800; font-size:0.82rem; color:#f8fafc;">${escapeHtml(rec.id)}</span>
                            <span style="font-size:0.64rem; padding:2px 6px; border:1px solid ${statusStyle.border}; background:${statusStyle.bg}; color:${statusStyle.fg}; border-radius:3px; font-weight:700;">
                                ${escapeHtml(STATUS_LABELS[rec.situacao])}
                            </span>
                        </div>
                        <div style="font-size:0.76rem; font-weight:700; color:#e2e8f0; line-height:1.35; margin-bottom:6px;">
                            ${escapeHtml(rec.titulo)}
                        </div>
                        <div style="font-size:0.67rem; color:#94a3b8; margin-bottom:6px;">
                            ${escapeHtml(rec.localizacao.modulo)}
                        </div>
                        <div style="display:flex; flex-wrap:wrap; gap:6px; font-size:0.64rem;">
                            <span style="padding:2px 5px; border:1px solid ${originStyle.border}; background:${originStyle.bg}; color:${originStyle.fg}; border-radius:3px;">
                                ${escapeHtml(ORIGIN_LABELS[rec.origem])}
                            </span>
                            <span style="padding:2px 5px; border:1px solid #334155; background:#0f172a; color:#cbd5e1; border-radius:3px;">
                                Aceite: ${escapeHtml(USER_ACCEPTANCE_LABELS[rec.validacao.aceiteUsuario.status])}
                            </span>
                        </div>
                    </div>
                `;
            })
            .join('');
    }

    private static renderRecordDetail(rec: ErrorRecord): string {
        const statusStyle = getStatusAccent(rec.situacao);
        const originStyle = getOriginAccent(rec.origem);
        const availableLogsCount = SystemConfig.logs.length;

        const classificationBanner =
            rec.origem === 'mudanca_requisito' || rec.situacao === 'em_redefinicao_requisito'
                ? `
                <div style="margin-bottom:14px; padding:10px 12px; background:rgba(56, 189, 248, 0.10); border:1px solid #0284c7; border-radius:4px; font-size:0.74rem; color:#bae6fd;">
                    <strong>Classificação de Requisito:</strong> Este registro identifica uma <strong>mudança / redefinição de requisito</strong> e não é contabilizado como defeito confirmado de código.
                </div>
            `
                : rec.origem === 'ocorrencia_tecnica' && !rec.defeitoConfirmado
                  ? `
                <div style="margin-bottom:14px; padding:10px 12px; background:rgba(245, 158, 11, 0.10); border:1px solid #d97706; border-radius:4px; font-size:0.74rem; color:#fde68a;">
                    <strong>Triagem de Ocorrência Técnica:</strong> Capturada automaticamente dos logs; permanece como ocorrência técnica até análise humana (não classificada automaticamente como defeito confirmado).
                </div>
            `
                  : '';

        return `
            <div style="display: flex; flex-direction: column; gap: 16px;">
                <!-- Cabeçalho da Ficha -->
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; border-bottom:1px solid #334155; padding-bottom:12px;">
                    <div>
                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
                            <span style="font-size:1.05rem; font-weight:900; color:#f8fafc; background:#0f172a; border:1px solid #475569; padding:3px 9px; border-radius:4px;">
                                ${escapeHtml(rec.id)}
                            </span>
                            <span style="font-size:0.72rem; font-weight:700; padding:3px 8px; border:1px solid ${statusStyle.border}; background:${statusStyle.bg}; color:${statusStyle.fg}; border-radius:4px;">
                                Situação: ${escapeHtml(STATUS_LABELS[rec.situacao])}
                            </span>
                            <span style="font-size:0.72rem; font-weight:700; padding:3px 8px; border:1px solid ${originStyle.border}; background:${originStyle.bg}; color:${originStyle.fg}; border-radius:4px;">
                                Origem: ${escapeHtml(ORIGIN_LABELS[rec.origem])}
                            </span>
                        </div>
                        <h3 style="margin:0 0 6px 0; font-size:0.98rem; color:#f8fafc; line-height:1.35;">${escapeHtml(rec.titulo)}</h3>
                        <p style="margin:0; font-size:0.76rem; color:#cbd5e1; line-height:1.5;">${escapeHtml(rec.descricao)}</p>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        ${rec.id === 'DIV-002' ? `
                            <button type="button" id="err-btn-open-div002-conference" style="padding:7px 12px; background:#065f46; color:#ecfdf5; border:1px solid #10b981; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.74rem; font-weight:700;">
                                <i class="fas fa-box-open"></i> Abrir Conferência das 10 Opções Preservadas (0 chamadas IA)
                            </button>
                        ` : ''}
                        <button type="button" id="err-btn-edit-record" style="padding:7px 12px; background:#0f172a; color:#93c5fd; border:1px solid #3b82f6; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.74rem; font-weight:700;">
                            <i class="fas fa-pen"></i> Atualizar / Registrar Evolução
                        </button>
                        <button type="button" id="err-btn-export-single" style="padding:7px 12px; background:#0f172a; color:#cbd5e1; border:1px solid #475569; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.74rem;">
                            <i class="fas fa-file-code"></i> Exportar Item
                        </button>
                    </div>
                </div>

                ${classificationBanner}

                <!-- Localização Funcional -->
                <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px;">
                    <div style="background:#0f172a; border:1px solid #334155; border-radius:4px; padding:9px 11px;">
                        <div style="font-size:0.64rem; color:#94a3b8; text-transform:uppercase; margin-bottom:3px;">Fase</div>
                        <div style="font-size:0.76rem; color:#f8fafc; font-weight:700;">${escapeHtml(rec.localizacao.fase)}</div>
                    </div>
                    <div style="background:#0f172a; border:1px solid #334155; border-radius:4px; padding:9px 11px;">
                        <div style="font-size:0.64rem; color:#94a3b8; text-transform:uppercase; margin-bottom:3px;">Módulo</div>
                        <div style="font-size:0.76rem; color:#f8fafc; font-weight:700;">${escapeHtml(rec.localizacao.modulo)}</div>
                    </div>
                    <div style="background:#0f172a; border:1px solid #334155; border-radius:4px; padding:9px 11px;">
                        <div style="font-size:0.64rem; color:#94a3b8; text-transform:uppercase; margin-bottom:3px;">Etapa</div>
                        <div style="font-size:0.76rem; color:#f8fafc; font-weight:700;">${escapeHtml(rec.localizacao.etapa)}</div>
                    </div>
                </div>

                <!-- Esperado x Ocorrido -->
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px;">
                    <div style="background:#0f172a; border:1px solid #1e3a8a; border-radius:4px; padding:12px;">
                        <div style="font-size:0.68rem; font-weight:800; color:#60a5fa; text-transform:uppercase; margin-bottom:6px;">
                            Comportamento Esperado
                        </div>
                        <div style="font-size:0.76rem; color:#e2e8f0; line-height:1.5; white-space:pre-wrap;">${escapeHtml(rec.esperado)}</div>
                    </div>
                    <div style="background:#0f172a; border:1px solid #7f1d1d; border-radius:4px; padding:12px;">
                        <div style="font-size:0.68rem; font-weight:800; color:#fca5a5; text-transform:uppercase; margin-bottom:6px;">
                            Comportamento Observado (Ocorrido)
                        </div>
                        <div style="font-size:0.76rem; color:#e2e8f0; line-height:1.5; white-space:pre-wrap;">${escapeHtml(rec.ocorrido)}</div>
                    </div>
                </div>

                <!-- Diagnóstico Inicial Preservado vs Diagnóstico Atual -->
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px;">
                    <div style="background:#0f172a; border:1px solid #334155; border-radius:4px; padding:12px;">
                        <div style="font-size:0.68rem; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:6px;">
                            Diagnóstico Inicial (Preservado / Imutável)
                        </div>
                        <div style="font-size:0.75rem; color:#cbd5e1; line-height:1.5; white-space:pre-wrap;">${escapeHtml(rec.diagnosticoInicial)}</div>
                    </div>
                    <div style="background:#0f172a; border:1px solid #334155; border-radius:4px; padding:12px;">
                        <div style="font-size:0.68rem; font-weight:800; color:#fcd34d; text-transform:uppercase; margin-bottom:6px;">
                            Diagnóstico / Encaminhamento Atual
                        </div>
                        <div style="font-size:0.75rem; color:#f8fafc; line-height:1.5; white-space:pre-wrap;">${escapeHtml(rec.diagnosticoAtual)}</div>
                    </div>
                </div>

                <!-- Validação Separada: Testes Técnicos x Aceite do Usuário -->
                <div style="border-top:1px solid #334155; padding-top:14px;">
                    <div style="font-size:0.78rem; font-weight:800; color:#f8fafc; margin-bottom:10px; text-transform:uppercase;">
                        Registro de Validação (Testes Técnicos ≠ Aceite do Usuário)
                    </div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px;">
                        <!-- Bloco 1: Testes Técnicos -->
                        <div style="background:#0f172a; border:1px solid #334155; border-radius:4px; padding:12px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
                                <span style="font-size:0.72rem; font-weight:800; color:#93c5fd;">1. Testes Técnicos / Automatizados</span>
                                <button type="button" id="err-btn-toggle-tests-form" style="padding:4px 8px; background:#1e293b; color:#cbd5e1; border:1px solid #475569; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.68rem;">
                                    ${this.showTestsForm ? 'Cancelar' : 'Atualizar Testes'}
                                </button>
                            </div>
                            <div style="font-size:0.74rem; color:#e2e8f0; margin-bottom:4px;">
                                <strong>Resultado:</strong> ${escapeHtml(TEST_STATUS_LABELS[rec.validacao.testes.status])}
                            </div>
                            <div style="font-size:0.72rem; color:#94a3b8; margin-bottom:4px;">
                                <strong>Suíte / Comando:</strong> ${escapeHtml(rec.validacao.testes.suiteOuComando || '—')}
                            </div>
                            <div style="font-size:0.72rem; color:#cbd5e1; margin-bottom:4px; line-height:1.4;">
                                <strong>Resumo:</strong> ${escapeHtml(rec.validacao.testes.resumoResultado || '—')}
                            </div>
                            <div style="font-size:0.69rem; color:#94a3b8;">
                                <strong>Evidência:</strong> ${escapeHtml(rec.validacao.testes.evidenciaTeste || '—')}
                            </div>
                            ${this.showTestsForm ? this.renderInlineTestsForm(rec) : ''}
                        </div>

                        <!-- Bloco 2: Aceite do Usuário -->
                        <div style="background:#0f172a; border:1px solid ${
                            rec.validacao.aceiteUsuario.status === 'aceito' ||
                            rec.validacao.aceiteUsuario.status === 'aceite_restrito'
                                ? '#059669'
                                : '#475569'
                        }; border-radius:4px; padding:12px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
                                <span style="font-size:0.72rem; font-weight:800; color:#6ee7b7;">2. Aceite do Usuário / Validação Final</span>
                                <button type="button" id="err-btn-toggle-acceptance-form" style="padding:4px 8px; background:#1e293b; color:#cbd5e1; border:1px solid #475569; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.68rem;">
                                    ${this.showAcceptanceForm ? 'Cancelar' : 'Registrar Aceite'}
                                </button>
                            </div>
                            <div style="font-size:0.74rem; color:#f8fafc; margin-bottom:4px;">
                                <strong>Status do Aceite:</strong> ${escapeHtml(USER_ACCEPTANCE_LABELS[rec.validacao.aceiteUsuario.status])}
                            </div>
                            <div style="font-size:0.72rem; color:#94a3b8; margin-bottom:4px;">
                                <strong>Confirmado por:</strong> ${escapeHtml(rec.validacao.aceiteUsuario.confirmadoPor || '—')}
                            </div>
                            <div style="font-size:0.72rem; color:#cbd5e1; margin-bottom:4px; line-height:1.4;">
                                <strong>Escopo / Restrições:</strong> ${escapeHtml(rec.validacao.aceiteUsuario.escopoOuRestricao || '—')}
                            </div>
                            <div style="font-size:0.69rem; color:#94a3b8;">
                                <strong>Evidência do Aceite:</strong> ${escapeHtml(rec.validacao.aceiteUsuario.evidenciaAceite || '—')}
                            </div>
                            ${this.showAcceptanceForm ? this.renderInlineAcceptanceForm(rec) : ''}
                        </div>
                    </div>
                </div>

                <!-- Evidências e Integração com Logs -->
                <div style="border-top:1px solid #334155; padding-top:14px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
                        <span style="font-size:0.78rem; font-weight:800; color:#f8fafc; text-transform:uppercase;">
                            Evidências Vinculadas (${rec.evidencias.length})
                        </span>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" id="err-btn-attach-current-logs" style="padding:5px 10px; background:#0f172a; color:#fcd34d; border:1px solid #d97706; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.7rem;">
                                <i class="fas fa-terminal"></i> Anexar Logs Atuais (${availableLogsCount})
                            </button>
                            <button type="button" id="err-btn-toggle-evidence-form" style="padding:5px 10px; background:#0f172a; color:#cbd5e1; border:1px solid #475569; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.7rem;">
                                ${this.showEvidenceForm ? 'Cancelar' : '+ Nova Evidência'}
                            </button>
                        </div>
                    </div>

                    ${this.showEvidenceForm ? this.renderInlineEvidenceForm() : ''}

                    <div style="display:flex; flex-direction:column; gap:6px;">
                        ${
                            rec.evidencias.length === 0
                                ? `<div style="font-size:0.73rem; color:#94a3b8; padding:8px; background:#0f172a; border-radius:4px;">Nenhuma evidência anexada ainda.</div>`
                                : rec.evidencias
                                      .map(
                                          ev => `
                                <div style="background:#0f172a; border:1px solid #334155; border-radius:4px; padding:8px 10px; font-size:0.73rem;">
                                    <div style="display:flex; justify-content:space-between; gap:8px; margin-bottom:3px;">
                                        <span style="color:#93c5fd; font-weight:700;">[${escapeHtml(EVIDENCE_TYPE_LABELS[ev.tipo])}] ${escapeHtml(ev.referencia)}</span>
                                        <span style="color:#64748b; font-size:0.66rem;">${escapeHtml(formatDateDisplay(ev.registradoEm))}</span>
                                    </div>
                                    <div style="color:#cbd5e1; line-height:1.4; word-break:break-word;">${escapeHtml(ev.descricao)}</div>
                                </div>
                            `
                                      )
                                      .join('')
                        }
                    </div>
                </div>

                <!-- Histórico Cronológico Preservado -->
                <div style="border-top:1px solid #334155; padding-top:14px;">
                    <div style="font-size:0.78rem; font-weight:800; color:#f8fafc; text-transform:uppercase; margin-bottom:10px;">
                        Histórico Preservado de Diagnósticos, Decisões e Correções (${rec.historico.length})
                    </div>
                    <div style="display:flex; flex-direction:column; gap:8px;">
                        ${rec.historico
                            .map(
                                (h, idx) => `
                            <div style="background:#0f172a; border-left:3px solid #3b82f6; border-top:1px solid #1e293b; border-right:1px solid #1e293b; border-bottom:1px solid #1e293b; border-radius:4px; padding:9px 11px; font-size:0.73rem;">
                                <div style="display:flex; justify-content:space-between; gap:8px; margin-bottom:4px; color:#94a3b8; font-size:0.67rem;">
                                    <span>#${idx + 1} · <strong>${escapeHtml(h.tipoEvento)}</strong> · ${escapeHtml(h.autorOuFonte)}</span>
                                    <span>${escapeHtml(formatDateDisplay(h.dataHora))}</span>
                                </div>
                                <div style="color:#e2e8f0; line-height:1.45;">${escapeHtml(h.resumo)}</div>
                                ${
                                    h.diagnosticoAnteriorPreservado
                                        ? `<div style="margin-top:6px; padding:6px 8px; background:#020617; border:1px solid #334155; border-radius:3px; color:#94a3b8; font-size:0.68rem;">
                                            <strong>Diagnóstico anterior preservado:</strong> ${escapeHtml(h.diagnosticoAnteriorPreservado)}
                                           </div>`
                                        : ''
                                }
                            </div>
                        `
                            )
                            .join('')}
                    </div>
                </div>
            </div>
        `;
    }

    private static renderInlineTestsForm(rec: ErrorRecord): string {
        return `
            <div style="margin-top:10px; padding-top:10px; border-top:1px dashed #334155; display:flex; flex-direction:column; gap:8px;">
                <select id="err-tst-status" style="width:100%; padding:6px; background:#1e293b; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.72rem;">
                    ${(Object.keys(TEST_STATUS_LABELS) as TechnicalTestValidationStatus[])
                        .map(
                            st =>
                                `<option value="${st}" ${rec.validacao.testes.status === st ? 'selected' : ''}>${escapeHtml(TEST_STATUS_LABELS[st])}</option>`
                        )
                        .join('')}
                </select>
                <input type="text" id="err-tst-suite" placeholder="Comando ou suíte (ex.: npx tsx test_div001.ts)" value="${escapeHtml(rec.validacao.testes.suiteOuComando)}" style="width:100%; padding:6px; background:#1e293b; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.72rem;">
                <input type="text" id="err-tst-evidence" placeholder="Arquivo/artefato de evidência" value="${escapeHtml(rec.validacao.testes.evidenciaTeste)}" style="width:100%; padding:6px; background:#1e293b; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.72rem;">
                <textarea id="err-tst-summary" rows="2" placeholder="Resumo objetivo do resultado dos testes" style="width:100%; padding:6px; background:#1e293b; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.72rem;">${escapeHtml(rec.validacao.testes.resumoResultado)}</textarea>
                <div style="font-size:0.66rem; color:#94a3b8;">Aprovar testes não marca aceite do usuário automaticamente.</div>
                <button type="button" id="err-btn-save-tests" style="padding:6px 10px; background:#2563eb; color:#fff; border:none; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.72rem; font-weight:700;">Salvar Resultado de Testes</button>
            </div>
        `;
    }

    private static renderInlineAcceptanceForm(rec: ErrorRecord): string {
        return `
            <div style="margin-top:10px; padding-top:10px; border-top:1px dashed #334155; display:flex; flex-direction:column; gap:8px;">
                <select id="err-acc-status" style="width:100%; padding:6px; background:#1e293b; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.72rem;">
                    ${(Object.keys(USER_ACCEPTANCE_LABELS) as UserAcceptanceStatus[])
                        .map(
                            st =>
                                `<option value="${st}" ${rec.validacao.aceiteUsuario.status === st ? 'selected' : ''}>${escapeHtml(USER_ACCEPTANCE_LABELS[st])}</option>`
                        )
                        .join('')}
                </select>
                <input type="text" id="err-acc-by" placeholder="Quem confirmou a solução (ex.: Antonio / Auditoria)" value="${escapeHtml(rec.validacao.aceiteUsuario.confirmadoPor)}" style="width:100%; padding:6px; background:#1e293b; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.72rem;">
                <input type="text" id="err-acc-evidence" placeholder="Evidência vinculada ao aceite (ex.: docs/REGISTRO_DIV_001.md)" value="${escapeHtml(rec.validacao.aceiteUsuario.evidenciaAceite)}" style="width:100%; padding:6px; background:#1e293b; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.72rem;">
                <textarea id="err-acc-scope" rows="2" placeholder="Escopo confirmado ou restrições do aceite" style="width:100%; padding:6px; background:#1e293b; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.72rem;">${escapeHtml(rec.validacao.aceiteUsuario.escopoOuRestricao)}</textarea>
                <label style="display:flex; align-items:center; gap:6px; font-size:0.69rem; color:#cbd5e1; cursor:pointer;">
                    <input type="checkbox" id="err-acc-close" ${rec.situacao === 'encerrado' ? 'checked' : ''}>
                    Encerrar situação deste registro ao confirmar aceite
                </label>
                <button type="button" id="err-btn-save-acceptance" style="padding:6px 10px; background:#059669; color:#fff; border:none; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.72rem; font-weight:700;">Salvar Aceite do Usuário</button>
            </div>
        `;
    }

    private static renderInlineEvidenceForm(): string {
        return `
            <div style="margin-bottom:10px; padding:10px; background:#0f172a; border:1px dashed #475569; border-radius:4px; display:grid; grid-template-columns: 160px 1fr 1fr auto; gap:8px; align-items:end;">
                <div>
                    <label style="display:block; font-size:0.65rem; color:#94a3b8; margin-bottom:3px;">TIPO</label>
                    <select id="err-ev-type" style="width:100%; padding:6px; background:#1e293b; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.72rem;">
                        ${(Object.keys(EVIDENCE_TYPE_LABELS) as ErrorEvidenceType[])
                            .map(t => `<option value="${t}">${escapeHtml(EVIDENCE_TYPE_LABELS[t])}</option>`)
                            .join('')}
                    </select>
                </div>
                <div>
                    <label style="display:block; font-size:0.65rem; color:#94a3b8; margin-bottom:3px;">REFERÊNCIA / CAMINHO</label>
                    <input type="text" id="err-ev-ref" placeholder="Ex.: artifacts/evidencia.json" style="width:100%; padding:6px; background:#1e293b; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.72rem;">
                </div>
                <div>
                    <label style="display:block; font-size:0.65rem; color:#94a3b8; margin-bottom:3px;">DESCRIÇÃO</label>
                    <input type="text" id="err-ev-desc" placeholder="O que esta evidência comprova" style="width:100%; padding:6px; background:#1e293b; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.72rem;">
                </div>
                <button type="button" id="err-btn-save-evidence" style="padding:7px 12px; background:#2563eb; color:#fff; border:none; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.72rem; font-weight:700;">Anexar</button>
            </div>
        `;
    }

    private static renderCreateOrEditForm(existing: ErrorRecord | null): string {
        const isEdit = Boolean(existing);
        const suggestedId = existing ? existing.id : this.getService().suggestNextId('DIV');

        return `
            <div style="display:flex; flex-direction:column; gap:12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #334155; padding-bottom:10px;">
                    <h3 style="margin:0; font-size:0.95rem; color:#f8fafc;">
                        ${isEdit ? `Atualizar Registro ${escapeHtml(existing!.id)} (Preservando Histórico)` : 'Cadastrar Novo Erro, Divergência ou Mudança de Requisito'}
                    </h3>
                    <button type="button" id="err-btn-cancel-form" style="padding:5px 10px; background:#0f172a; color:#cbd5e1; border:1px solid #475569; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.72rem;">
                        Voltar à Ficha
                    </button>
                </div>

                ${
                    isEdit
                        ? `
                    <div style="padding:9px 11px; background:#0f172a; border:1px solid #334155; border-radius:4px; font-size:0.72rem; color:#cbd5e1;">
                        <strong>Diagnóstico Inicial Preservado (Imutável):</strong> ${escapeHtml(existing!.diagnosticoInicial)}
                    </div>
                `
                        : ''
                }

                <div style="display:grid; grid-template-columns: 160px 1fr; gap:10px;">
                    <div>
                        <label style="display:block; font-size:0.67rem; color:#94a3b8; margin-bottom:4px;">IDENTIFICADOR ESTÁVEL</label>
                        <input
                            type="text"
                            id="err-form-id"
                            value="${escapeHtml(suggestedId)}"
                            ${isEdit ? 'readonly' : ''}
                            style="width:100%; padding:7px 8px; background:${isEdit ? '#020617' : '#0f172a'}; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.76rem; font-weight:700;"
                        >
                    </div>
                    <div>
                        <label style="display:block; font-size:0.67rem; color:#94a3b8; margin-bottom:4px;">TÍTULO RESUMIDO *</label>
                        <input
                            type="text"
                            id="err-form-title"
                            placeholder="Resumo claro do problema ou divergência"
                            value="${escapeHtml(existing?.titulo || '')}"
                            style="width:100%; padding:7px 8px; background:#0f172a; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.76rem;"
                        >
                    </div>
                </div>

                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
                    <div>
                        <label style="display:block; font-size:0.67rem; color:#94a3b8; margin-bottom:4px;">ORIGEM *</label>
                        <select id="err-form-origin" style="width:100%; padding:7px 8px; background:#0f172a; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.75rem;">
                            ${(Object.keys(ORIGIN_LABELS) as ErrorRecordOrigin[])
                                .map(
                                    or =>
                                        `<option value="${or}" ${(existing?.origem || 'falha_codigo') === or ? 'selected' : ''}>${escapeHtml(ORIGIN_LABELS[or])}</option>`
                                )
                                .join('')}
                        </select>
                    </div>
                    <div>
                        <label style="display:block; font-size:0.67rem; color:#94a3b8; margin-bottom:4px;">SITUAÇÃO *</label>
                        <select id="err-form-status" style="width:100%; padding:7px 8px; background:#0f172a; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.75rem;">
                            ${(Object.keys(STATUS_LABELS) as ErrorRecordStatus[])
                                .map(
                                    st =>
                                        `<option value="${st}" ${(existing?.situacao || 'registrado') === st ? 'selected' : ''}>${escapeHtml(STATUS_LABELS[st])}</option>`
                                )
                                .join('')}
                        </select>
                    </div>
                </div>

                <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px;">
                    <div>
                        <label style="display:block; font-size:0.67rem; color:#94a3b8; margin-bottom:4px;">FASE</label>
                        <input type="text" id="err-form-fase" placeholder="Ex.: Fase 1 — Estruturação" value="${escapeHtml(existing?.localizacao.fase || '')}" style="width:100%; padding:7px 8px; background:#0f172a; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.75rem;">
                    </div>
                    <div>
                        <label style="display:block; font-size:0.67rem; color:#94a3b8; margin-bottom:4px;">MÓDULO</label>
                        <input type="text" id="err-form-modulo" placeholder="Ex.: Jornada EDITHE" value="${escapeHtml(existing?.localizacao.modulo || '')}" style="width:100%; padding:7px 8px; background:#0f172a; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.75rem;">
                    </div>
                    <div>
                        <label style="display:block; font-size:0.67rem; color:#94a3b8; margin-bottom:4px;">ETAPA</label>
                        <input type="text" id="err-form-etapa" placeholder="Ex.: Geração dos 10 Títulos" value="${escapeHtml(existing?.localizacao.etapa || '')}" style="width:100%; padding:7px 8px; background:#0f172a; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.75rem;">
                    </div>
                </div>

                <div>
                    <label style="display:block; font-size:0.67rem; color:#94a3b8; margin-bottom:4px;">DESCRIÇÃO CONTEXTUAL</label>
                    <textarea id="err-form-desc" rows="2" placeholder="Contexto funcional do problema ou da mudança de requisito" style="width:100%; padding:7px 8px; background:#0f172a; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.75rem;">${escapeHtml(existing?.descricao || '')}</textarea>
                </div>

                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
                    <div>
                        <label style="display:block; font-size:0.67rem; color:#93c5fd; margin-bottom:4px;">COMPORTAMENTO ESPERADO *</label>
                        <textarea id="err-form-expected" rows="3" placeholder="O que o sistema deveria fazer" style="width:100%; padding:7px 8px; background:#0f172a; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.75rem;">${escapeHtml(existing?.esperado || '')}</textarea>
                    </div>
                    <div>
                        <label style="display:block; font-size:0.67rem; color:#fca5a5; margin-bottom:4px;">COMPORTAMENTO OBSERVADO (OCORRIDO) *</label>
                        <textarea id="err-form-observed" rows="3" placeholder="O que efetivamente ocorreu" style="width:100%; padding:7px 8px; background:#0f172a; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.75rem;">${escapeHtml(existing?.ocorrido || '')}</textarea>
                    </div>
                </div>

                <div>
                    <label style="display:block; font-size:0.67rem; color:#fcd34d; margin-bottom:4px;">
                        ${isEdit ? 'DIAGNÓSTICO / ENCAMINHAMENTO ATUAL (O DIAGNÓSTICO ANTERIOR SERÁ PRESERVADO NO HISTÓRICO)' : 'DIAGNÓSTICO INICIAL'}
                    </label>
                    <textarea id="err-form-diagnosis" rows="2" placeholder="Diagnóstico técnico ou descrição da decisão de requisito" style="width:100%; padding:7px 8px; background:#0f172a; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.75rem;">${escapeHtml(isEdit ? existing!.diagnosticoAtual : '')}</textarea>
                </div>

                ${
                    isEdit
                        ? `
                    <div>
                        <label style="display:block; font-size:0.67rem; color:#94a3b8; margin-bottom:4px;">NOTA DE REGISTRO NO HISTÓRICO</label>
                        <input type="text" id="err-form-history-note" placeholder="Motivo da alteração, decisão ou correção aplicada" style="width:100%; padding:7px 8px; background:#0f172a; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.75rem;">
                    </div>
                `
                        : `
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
                        <div>
                            <label style="display:block; font-size:0.67rem; color:#94a3b8; margin-bottom:4px;">EVIDÊNCIA INICIAL (OPCIONAL — ARQUIVO/REF)</label>
                            <input type="text" id="err-form-init-ev-ref" placeholder="Ex.: artifacts/log.json" style="width:100%; padding:7px 8px; background:#0f172a; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.75rem;">
                        </div>
                        <div>
                            <label style="display:block; font-size:0.67rem; color:#94a3b8; margin-bottom:4px;">DESCRIÇÃO DA EVIDÊNCIA INICIAL</label>
                            <input type="text" id="err-form-init-ev-desc" placeholder="Resumo da evidência" style="width:100%; padding:7px 8px; background:#0f172a; border:1px solid #475569; color:#f8fafc; border-radius:4px; font-family:inherit; font-size:0.75rem;">
                        </div>
                    </div>
                `
                }

                <div style="display:flex; justify-content:flex-end; gap:10px; padding-top:6px;">
                    <button type="button" id="err-btn-submit-form" style="padding:8px 16px; background:#2563eb; color:#ffffff; border:1px solid #3b82f6; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.76rem; font-weight:700;">
                        <i class="fas fa-save"></i> ${isEdit ? 'Salvar Atualização Preservando Histórico' : 'Cadastrar Registro'}
                    </button>
                </div>
            </div>
        `;
    }

    private static triggerJsonDownload(jsonContent: string, filename: string): void {
        this.lastExportJsonPreview = jsonContent;
        try {
            if (typeof document !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
                const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const anchor = document.createElement('a');
                anchor.href = url;
                anchor.download = filename;
                anchor.style.display = 'none';
                document.body.appendChild(anchor);
                anchor.click();
                document.body.removeChild(anchor);
                setTimeout(() => URL.revokeObjectURL(url), 1500);
            }
        } catch {
            // A prévia textual permanece visível caso o navegador restrinja download automático
        }
    }

    public static attachEvents(
        rerender: () => void,
        options?: { onOpenDiv002Conference?: () => void }
    ): void {
        const svc = this.getService();

        const bindClick = (id: string, fn: () => void) => {
            const el = document.getElementById(id);
            if (el) {
                el.onclick = fn;
            }
        };

        if (options?.onOpenDiv002Conference) {
            bindClick('err-btn-open-div002-conference', () => {
                options.onOpenDiv002Conference!();
            });
        }

        bindClick('err-btn-close-feedback', () => {
            this.feedback = null;
            rerender();
        });

        bindClick('err-btn-close-export-preview', () => {
            this.lastExportJsonPreview = null;
            rerender();
        });

        const openCreate = () => {
            this.mode = 'create';
            this.feedback = null;
            this.showTestsForm = false;
            this.showAcceptanceForm = false;
            this.showEvidenceForm = false;
            rerender();
        };
        bindClick('err-btn-new', openCreate);
        bindClick('err-tool-new', openCreate);

        const applyFiltersFromInputs = () => {
            const inpId = document.getElementById('err-flt-id') as HTMLInputElement | null;
            const inpQuery = document.getElementById('err-flt-query') as HTMLInputElement | null;
            const selStatus = document.getElementById('err-flt-status') as HTMLSelectElement | null;
            const selOrigin = document.getElementById('err-flt-origin') as HTMLSelectElement | null;
            const selModule = document.getElementById('err-flt-module') as HTMLSelectElement | null;

            this.filters = {
                identificador: inpId ? inpId.value : '',
                busca: inpQuery ? inpQuery.value : '',
                situacao: (selStatus ? selStatus.value : 'todos') as ErrorRecordStatus | 'todos',
                origem: (selOrigin ? selOrigin.value : 'todos') as ErrorRecordOrigin | 'todos',
                modulo: selModule ? selModule.value : ''
            };
            this.mode = 'detail';
            rerender();
        };

        bindClick('err-btn-apply-filters', applyFiltersFromInputs);

        ['err-flt-status', 'err-flt-origin', 'err-flt-module'].forEach(selId => {
            const el = document.getElementById(selId) as HTMLSelectElement | null;
            if (el) {
                el.onchange = applyFiltersFromInputs;
            }
        });

        ['err-flt-id', 'err-flt-query'].forEach(inpId => {
            const el = document.getElementById(inpId) as HTMLInputElement | null;
            if (el) {
                el.onkeydown = (ev: KeyboardEvent) => {
                    if (ev.key === 'Enter') {
                        ev.preventDefault();
                        applyFiltersFromInputs();
                    }
                };
            }
        });

        bindClick('err-btn-clear-filters', () => {
            this.filters = {
                identificador: '',
                busca: '',
                situacao: 'todos',
                origem: 'todos',
                modulo: ''
            };
            this.mode = 'detail';
            rerender();
        });

        const exportFiltered = () => {
            const json = svc.exportRecordsAsJson(this.filters);
            this.triggerJsonDownload(json, 'gerenciamento_erros_editor_alfa.json');
            this.feedback = {
                kind: 'success',
                message: 'Exportação JSON gerada com sucesso (prévia disponível abaixo e download iniciado).'
            };
            rerender();
        };
        bindClick('err-btn-export', exportFiltered);
        bindClick('err-tool-export-all', exportFiltered);

        bindClick('err-btn-export-single', () => {
            const json = svc.exportRecordsAsJson({ identificador: this.selectedRecordId });
            this.triggerJsonDownload(json, `${this.selectedRecordId.toLowerCase()}_registro_erro.json`);
            this.feedback = {
                kind: 'success',
                message: `Registro ${this.selectedRecordId} exportado em JSON sanitizado.`
            };
            rerender();
        });

        const chkAutoLogs = document.getElementById('err-chk-auto-logs') as HTMLInputElement | null;
        if (chkAutoLogs) {
            chkAutoLogs.onchange = () => {
                svc.setAutoCaptureEnabled(chkAutoLogs.checked);
                this.feedback = {
                    kind: 'info',
                    message: chkAutoLogs.checked
                        ? 'Captura automática de falhas dos logs ativada (classificadas como ocorrência técnica em triagem).'
                        : 'Captura automática de falhas dos logs pausada.'
                };
                rerender();
            };
        }

        bindClick('err-tool-sync-logs', () => {
            const res = svc.syncFailureLogsFromList(SystemConfig.logs);
            this.feedback = {
                kind: res.createdOrUpdated > 0 ? 'success' : 'info',
                message:
                    res.createdOrUpdated > 0
                        ? `${res.createdOrUpdated} falha(s) dos logs registrada(s) como ocorrência técnica para triagem (sem confirmar defeito automaticamente).`
                        : 'Nenhuma nova falha (ERROR / CRITICAL / INDEFERIDO) pendente nos logs atuais.'
            };
            rerender();
        });

        // Seleção na lista de cartões
        const cards = document.querySelectorAll('.err-record-card');
        cards.forEach(card => {
            (card as HTMLElement).onclick = () => {
                const recId = card.getAttribute('data-record-id');
                if (recId) {
                    this.selectedRecordId = recId;
                    this.mode = 'detail';
                    this.showTestsForm = false;
                    this.showAcceptanceForm = false;
                    this.showEvidenceForm = false;
                    rerender();
                }
            };
        });

        bindClick('err-btn-edit-record', () => {
            this.mode = 'edit';
            this.feedback = null;
            rerender();
        });

        bindClick('err-btn-cancel-form', () => {
            this.mode = 'detail';
            rerender();
        });

        bindClick('err-btn-submit-form', () => {
            try {
                const idVal = (document.getElementById('err-form-id') as HTMLInputElement | null)?.value || '';
                const titleVal = (document.getElementById('err-form-title') as HTMLInputElement | null)?.value || '';
                const originVal = ((document.getElementById('err-form-origin') as HTMLSelectElement | null)?.value ||
                    'falha_codigo') as ErrorRecordOrigin;
                const statusVal = ((document.getElementById('err-form-status') as HTMLSelectElement | null)?.value ||
                    'registrado') as ErrorRecordStatus;
                const faseVal = (document.getElementById('err-form-fase') as HTMLInputElement | null)?.value || '';
                const moduloVal = (document.getElementById('err-form-modulo') as HTMLInputElement | null)?.value || '';
                const etapaVal = (document.getElementById('err-form-etapa') as HTMLInputElement | null)?.value || '';
                const descVal = (document.getElementById('err-form-desc') as HTMLTextAreaElement | null)?.value || '';
                const expectedVal =
                    (document.getElementById('err-form-expected') as HTMLTextAreaElement | null)?.value || '';
                const observedVal =
                    (document.getElementById('err-form-observed') as HTMLTextAreaElement | null)?.value || '';
                const diagnosisVal =
                    (document.getElementById('err-form-diagnosis') as HTMLTextAreaElement | null)?.value || '';

                if (this.mode === 'create') {
                    const initEvRef =
                        (document.getElementById('err-form-init-ev-ref') as HTMLInputElement | null)?.value || '';
                    const initEvDesc =
                        (document.getElementById('err-form-init-ev-desc') as HTMLInputElement | null)?.value || '';
                    const created = svc.createRecord({
                        id: idVal,
                        titulo: titleVal,
                        descricao: descVal,
                        localizacao: {
                            fase: faseVal,
                            modulo: moduloVal,
                            etapa: etapaVal
                        },
                        esperado: expectedVal,
                        ocorrido: observedVal,
                        origem: originVal,
                        situacao: statusVal,
                        diagnosticoInicial: diagnosisVal,
                        evidenciasIniciais:
                            initEvRef.trim() || initEvDesc.trim()
                                ? [
                                      {
                                          tipo: 'artefato',
                                          referencia: initEvRef || '(nota inicial)',
                                          descricao: initEvDesc || initEvRef
                                      }
                                  ]
                                : []
                    });
                    this.selectedRecordId = created.id;
                    this.mode = 'detail';
                    this.feedback = {
                        kind: 'success',
                        message: `Registro ${created.id} cadastrado e persistido com sucesso.`
                    };
                    rerender();
                } else if (this.mode === 'edit') {
                    const historyNote =
                        (document.getElementById('err-form-history-note') as HTMLInputElement | null)?.value || '';
                    const updated = svc.updateRecord(this.selectedRecordId, {
                        titulo: titleVal,
                        descricao: descVal,
                        localizacao: {
                            fase: faseVal,
                            modulo: moduloVal,
                            etapa: etapaVal
                        },
                        esperado: expectedVal,
                        ocorrido: observedVal,
                        origem: originVal,
                        situacao: statusVal,
                        diagnosticoAtual: diagnosisVal,
                        notaHistorico: historyNote
                    });
                    this.selectedRecordId = updated.id;
                    this.mode = 'detail';
                    this.feedback = {
                        kind: 'success',
                        message: `Registro ${updated.id} atualizado preservando o diagnóstico inicial e o histórico anterior.`
                    };
                    rerender();
                }
            } catch (err: any) {
                this.feedback = {
                    kind: 'error',
                    message: err?.message || 'Não foi possível salvar o registro.'
                };
                rerender();
            }
        });

        bindClick('err-btn-toggle-tests-form', () => {
            this.showTestsForm = !this.showTestsForm;
            rerender();
        });

        bindClick('err-btn-save-tests', () => {
            try {
                const st = ((document.getElementById('err-tst-status') as HTMLSelectElement | null)?.value ||
                    'nao_executado') as TechnicalTestValidationStatus;
                const suite = (document.getElementById('err-tst-suite') as HTMLInputElement | null)?.value || '';
                const ev = (document.getElementById('err-tst-evidence') as HTMLInputElement | null)?.value || '';
                const summary =
                    (document.getElementById('err-tst-summary') as HTMLTextAreaElement | null)?.value || '';

                svc.recordTechnicalTestsValidation(this.selectedRecordId, {
                    status: st,
                    suiteOuComando: suite,
                    resumoResultado: summary,
                    evidenciaTeste: ev
                });
                this.showTestsForm = false;
                this.feedback = {
                    kind: 'success',
                    message: `Resultado de testes técnicos registrado em ${this.selectedRecordId} (aceite do usuário permanece independente).`
                };
                rerender();
            } catch (err: any) {
                this.feedback = { kind: 'error', message: err?.message || 'Falha ao salvar testes.' };
                rerender();
            }
        });

        bindClick('err-btn-toggle-acceptance-form', () => {
            this.showAcceptanceForm = !this.showAcceptanceForm;
            rerender();
        });

        bindClick('err-btn-save-acceptance', () => {
            try {
                const st = ((document.getElementById('err-acc-status') as HTMLSelectElement | null)?.value ||
                    'pendente') as UserAcceptanceStatus;
                const confirmedBy = (document.getElementById('err-acc-by') as HTMLInputElement | null)?.value || '';
                const ev = (document.getElementById('err-acc-evidence') as HTMLInputElement | null)?.value || '';
                const scope = (document.getElementById('err-acc-scope') as HTMLTextAreaElement | null)?.value || '';
                const closeOnAccept = Boolean(
                    (document.getElementById('err-acc-close') as HTMLInputElement | null)?.checked
                );

                svc.recordUserAcceptanceValidation(this.selectedRecordId, {
                    status: st,
                    confirmadoPor: confirmedBy,
                    escopoOuRestricao: scope,
                    evidenciaAceite: ev,
                    encerrarSeAceito: closeOnAccept
                });
                this.showAcceptanceForm = false;
                this.feedback = {
                    kind: 'success',
                    message: `Registro de aceite do usuário atualizado em ${this.selectedRecordId}.`
                };
                rerender();
            } catch (err: any) {
                this.feedback = { kind: 'error', message: err?.message || 'Falha ao registrar aceite.' };
                rerender();
            }
        });

        bindClick('err-btn-toggle-evidence-form', () => {
            this.showEvidenceForm = !this.showEvidenceForm;
            rerender();
        });

        bindClick('err-btn-save-evidence', () => {
            try {
                const tipo = ((document.getElementById('err-ev-type') as HTMLSelectElement | null)?.value ||
                    'artefato') as ErrorEvidenceType;
                const ref = (document.getElementById('err-ev-ref') as HTMLInputElement | null)?.value || '';
                const desc = (document.getElementById('err-ev-desc') as HTMLInputElement | null)?.value || '';
                svc.addEvidence(this.selectedRecordId, {
                    tipo,
                    referencia: ref,
                    descricao: desc
                });
                this.showEvidenceForm = false;
                this.feedback = {
                    kind: 'success',
                    message: `Evidência adicionada ao registro ${this.selectedRecordId}.`
                };
                rerender();
            } catch (err: any) {
                this.feedback = { kind: 'error', message: err?.message || 'Falha ao anexar evidência.' };
                rerender();
            }
        });

        bindClick('err-btn-attach-current-logs', () => {
            try {
                svc.attachSystemLogsToRecord(this.selectedRecordId, SystemConfig.logs);
                this.feedback = {
                    kind: 'success',
                    message: `Logs atuais do SystemConfig anexados como evidência em ${this.selectedRecordId}.`
                };
                rerender();
            } catch (err: any) {
                this.feedback = { kind: 'error', message: err?.message || 'Sem logs disponíveis para anexar.' };
                rerender();
            }
        });
    }
}
