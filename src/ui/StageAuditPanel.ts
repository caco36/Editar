import {
    STAGE_DESCRIPTORS,
    stageAuditService,
    type AuditSourceMode,
    type AuditStageId,
    type StageAuditRunRecord,
    type WorkspaceAuditSnapshot
} from "../services/StageAuditService.js";

function escapeHtml(value: unknown): string {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function formatDateBr(iso: string): string {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });
}

function getStatusBadgeStyle(status?: StageAuditRunRecord["status"]): {
    border: string;
    bg: string;
    fg: string;
    label: string;
} {
    if (status === "APROVADO") {
        return {
            border: "#10b981",
            bg: "rgba(16, 185, 129, 0.14)",
            fg: "#6ee7b7",
            label: "APROVADO"
        };
    }
    if (status === "DESVIO_DETECTADO") {
        return {
            border: "#f59e0b",
            bg: "rgba(245, 158, 11, 0.14)",
            fg: "#fcd34d",
            label: "DESVIO DETECTADO"
        };
    }
    if (status === "ERRO") {
        return {
            border: "#ef4444",
            bg: "rgba(239, 68, 68, 0.14)",
            fg: "#fca5a5",
            label: "ERRO DE EXECUÇÃO"
        };
    }
    return {
        border: "#475569",
        bg: "rgba(71, 85, 105, 0.2)",
        fg: "#94a3b8",
        label: "NÃO EXECUTADO"
    };
}

export class StageAuditPanel {
    private static sourceMode: AuditSourceMode = "benchmark_opt01";
    private static includeFiscalInRealStage4 = false;
    private static runningStageKey: string | null = null;
    private static selectedRunId: string | null = null;
    private static pendingRealConfirmStage: AuditStageId | null = null;
    private static exportJsonPreview: string | null = null;
    private static feedbackBanner: { kind: "success" | "warn" | "error"; text: string } | null = null;
    private static serverSyncedOnce = false;

    public static renderRightTools(): string {
        const allRuns = stageAuditService.getAllRuns();
        const totalDeviations = allRuns.filter((r) => r.status === "DESVIO_DETECTADO").length;

        return `
            <div style="background:#0f172a; border:1px solid #334155; border-radius:6px; padding:12px; margin-bottom:12px;">
                <div style="font-size:0.75rem; font-weight:800; color:#e2e8f0; margin-bottom:6px;">
                    <i class="fas fa-vials" style="color:#38bdf8; margin-right:6px;"></i> Auditoria Controlada
                </div>
                <div style="font-size:0.68rem; color:#94a3b8; line-height:1.45;">
                    Execuções persistidas: <strong>${allRuns.length}</strong><br>
                    Execuções com desvios: <strong style="color:#fcd34d;">${totalDeviations}</strong>
                </div>
            </div>

            <button id="sa-tool-run-all-det" type="button" class="adm-tool-btn" style="text-align:left; padding:11px 12px; background:#0f172a; color:#6ee7b7; border:1px solid #10b981; border-radius:6px; margin-bottom:10px; cursor:pointer; width:100%; font-family:inherit; font-size:0.76rem; font-weight:700;">
                <i class="fas fa-bolt" style="margin-right:8px;"></i> Rodar Tudo Grátis (0 API)
            </button>

            <button id="sa-tool-sync-server" type="button" class="adm-tool-btn" style="text-align:left; padding:11px 12px; background:#0f172a; color:#e2e8f0; border:1px solid #334155; border-radius:6px; margin-bottom:10px; cursor:pointer; width:100%; font-family:inherit; font-size:0.76rem;">
                <i class="fas fa-sync" style="color:#38bdf8; margin-right:8px;"></i> Sincronizar com Servidor
            </button>

            <button id="sa-tool-export-json" type="button" class="adm-tool-btn" style="text-align:left; padding:11px 12px; background:#0f172a; color:#e2e8f0; border:1px solid #334155; border-radius:6px; margin-bottom:10px; cursor:pointer; width:100%; font-family:inherit; font-size:0.76rem;">
                <i class="fas fa-file-export" style="color:#10b981; margin-right:8px;"></i> Exportar Relatório JSON
            </button>

            <button id="sa-tool-clear-runs" type="button" class="adm-tool-btn" style="text-align:left; padding:11px 12px; background:#0f172a; color:#fca5a5; border:1px solid #7f1d1d; border-radius:6px; margin-bottom:10px; cursor:pointer; width:100%; font-family:inherit; font-size:0.76rem;">
                <i class="fas fa-trash" style="margin-right:8px;"></i> Limpar Histórico de Testes
            </button>
        `;
    }

    public static renderMainView(): string {
        const allRuns = stageAuditService.getAllRuns();
        const selectedRun =
            (this.selectedRunId ? stageAuditService.getRunById(this.selectedRunId) : null) ||
            allRuns[0] ||
            null;

        const feedbackHtml = this.feedbackBanner
            ? `
            <div style="margin-bottom:12px; padding:10px 14px; border-radius:6px; border:1px solid ${
                this.feedbackBanner.kind === "error"
                    ? "#ef4444"
                    : this.feedbackBanner.kind === "warn"
                      ? "#f59e0b"
                      : "#10b981"
            }; background:${
                this.feedbackBanner.kind === "error"
                    ? "rgba(239, 68, 68, 0.12)"
                    : this.feedbackBanner.kind === "warn"
                      ? "rgba(245, 158, 11, 0.12)"
                      : "rgba(16, 185, 129, 0.12)"
            }; color:#f8fafc; font-size:0.76rem; display:flex; justify-content:space-between; align-items:center; gap:10px;">
                <span>${escapeHtml(this.feedbackBanner.text)}</span>
                <button type="button" id="sa-btn-close-feedback" style="background:transparent; border:none; color:#cbd5e1; cursor:pointer; font-family:inherit; font-size:0.72rem;">Fechar</button>
            </div>`
            : "";

        const exportHtml = this.exportJsonPreview
            ? `
            <div style="margin-bottom:14px; background:#020617; border:1px solid #334155; border-radius:6px; padding:12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <span style="font-size:0.75rem; font-weight:700; color:#10b981;">Relatório JSON Exportado (Sanitizado)</span>
                    <button type="button" id="sa-btn-close-export" style="background:#1e293b; border:1px solid #334155; color:#cbd5e1; border-radius:4px; padding:4px 8px; cursor:pointer; font-size:0.7rem; font-family:inherit;">Fechar prévia</button>
                </div>
                <textarea readonly style="width:100%; height:140px; background:#0f172a; color:#cbd5e1; border:1px solid #1e293b; border-radius:4px; padding:8px; font-family:inherit; font-size:0.7rem;">${escapeHtml(this.exportJsonPreview)}</textarea>
            </div>`
            : "";

        // Ordena com Etapas 3 e 4 primeiro no destaque ou sequência 1..4 clara? Mantemos 1..4 com selo FOCO nas Etapas 3 e 4
        const stageCardsHtml = STAGE_DESCRIPTORS.map((desc) => {
            const latest = stageAuditService.getLatestRunByStage(desc.id);
            const badge = getStatusBadgeStyle(latest?.status);
            const isBusyDet = this.runningStageKey === `${desc.id}:det` || this.runningStageKey === "ALL:det";
            const isBusyReal = this.runningStageKey === `${desc.id}:real`;
            const needsConfirm = this.pendingRealConfirmStage === desc.id;
            const realButtonLabel =
                desc.id === "etapa_3_matriz_rag_fiscal"
                    ? "Testar RAG Real (0 LLM)"
                    : desc.id === "etapa_2_opcoes10"
                      ? "Conferir Lote (0 IA)"
                      : "Testar IA Real (1x API)";

            return `
                <div style="background:#1e293b; border:1px solid ${desc.focusPriority ? "#38bdf8" : "#334155"}; border-left:4px solid ${badge.border}; border-radius:6px; padding:14px;">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap; margin-bottom:8px;">
                        <div style="flex:1; min-width:240px;">
                            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
                                <span style="font-size:0.84rem; font-weight:800; color:#f8fafc;">${escapeHtml(desc.title)}</span>
                                ${
                                    desc.focusPriority
                                        ? `<span style="font-size:0.62rem; font-weight:800; padding:2px 6px; background:rgba(56, 189, 248, 0.16); border:1px solid #38bdf8; color:#7dd3fc; border-radius:3px;">FOCO SUMÁRIO</span>`
                                        : ""
                                }
                            </div>
                            <div style="font-size:0.71rem; color:#94a3b8; line-height:1.4;">${escapeHtml(desc.subtitle)}</div>
                        </div>
                        <div style="display:flex; flex-direction:column; align-items:flex-end; gap:4px;">
                            <span style="font-size:0.68rem; font-weight:800; padding:3px 8px; border:1px solid ${badge.border}; background:${badge.bg}; color:${badge.fg}; border-radius:4px;">
                                ${escapeHtml(badge.label)}
                            </span>
                            ${
                                latest
                                    ? `<span style="font-size:0.65rem; color:#94a3b8;">
                                        ${latest.summaryStats.passedCount}/${latest.summaryStats.totalChecks} OK · ${latest.mode === "ia_real" ? (latest.modelUsed || "Real") : "0 API"} · ${escapeHtml(formatDateBr(latest.timestamp))}
                                       </span>`
                                    : `<span style="font-size:0.65rem; color:#64748b;">Aguardando 1ª execução</span>`
                            }
                        </div>
                    </div>

                    ${
                        latest
                            ? `<div style="margin-bottom:10px; padding:8px 10px; background:#0f172a; border:1px solid #334155; border-radius:4px; font-size:0.72rem; color:#cbd5e1; line-height:1.45;">
                                <strong>Último resumo:</strong> ${escapeHtml(latest.actualSummary)}
                               </div>`
                            : ""
                    }

                    ${
                        needsConfirm
                            ? `<div style="margin-bottom:10px; padding:10px; background:rgba(245, 158, 11, 0.12); border:1px solid #f59e0b; border-radius:4px; font-size:0.72rem; color:#fde68a;">
                                <div style="font-weight:800; margin-bottom:4px;">Confirmar Execução Controlada</div>
                                <div style="margin-bottom:8px;">${escapeHtml(desc.realCostWarning)}</div>
                                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                                    <button type="button" class="sa-btn-confirm-real" data-stage-id="${desc.id}" style="padding:5px 10px; background:#d97706; color:#fff; border:none; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.71rem; font-weight:700;">Confirmar e Executar</button>
                                    <button type="button" class="sa-btn-cancel-real" style="padding:5px 10px; background:#1e293b; color:#cbd5e1; border:1px solid #475569; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.71rem;">Cancelar</button>
                                </div>
                               </div>`
                            : ""
                    }

                    <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                        <button type="button" class="sa-btn-run-det" data-stage-id="${desc.id}" ${isBusyDet || isBusyReal ? "disabled" : ""} style="padding:6px 11px; background:#065f46; color:#ecfdf5; border:1px solid #10b981; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.72rem; font-weight:700;">
                            <i class="fas fa-play"></i> ${isBusyDet ? "Executando..." : "Testar Grátis (0 API)"}
                        </button>
                        ${
                            desc.id !== "etapa_2_opcoes10"
                                ? `<button type="button" class="sa-btn-run-real" data-stage-id="${desc.id}" ${isBusyDet || isBusyReal ? "disabled" : ""} style="padding:6px 11px; background:#0f172a; color:#93c5fd; border:1px solid #3b82f6; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.72rem; font-weight:700;">
                                    <i class="fas fa-satellite-dish"></i> ${isBusyReal ? "Consultando..." : realButtonLabel}
                                   </button>`
                                : ""
                        }
                        ${
                            latest
                                ? `<button type="button" class="sa-btn-inspect-run" data-run-id="${escapeHtml(latest.runId)}" style="padding:6px 11px; background:#0f172a; color:#e2e8f0; border:1px solid #475569; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.72rem;">
                                    <i class="fas fa-microscope"></i> Inspecionar Detalhes
                                   </button>`
                                : ""
                        }
                        ${
                            latest && latest.summaryStats.deviationCount > 0 && !latest.linkedErrorRecordId
                                ? `<button type="button" class="sa-btn-send-error" data-run-id="${escapeHtml(latest.runId)}" style="padding:6px 11px; background:rgba(245, 158, 11, 0.14); color:#fcd34d; border:1px solid #d97706; border-radius:4px; cursor:pointer; font-family:inherit; font-size:0.72rem; font-weight:700;">
                                    <i class="fas fa-clipboard-list"></i> Registrar Desvios em Erros
                                   </button>`
                                : latest?.linkedErrorRecordId
                                  ? `<span style="font-size:0.7rem; color:#7dd3fc;">Registrado em Erros: <strong>${escapeHtml(latest.linkedErrorRecordId)}</strong></span>`
                                  : ""
                        }
                    </div>
                </div>
            `;
        }).join("");

        return `
            <div id="stage-audit-root" style="display:flex; flex-direction:column; gap:16px;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:14px; flex-wrap:wrap; border-bottom:1px solid #334155; padding-bottom:14px;">
                    <div>
                        <h2 style="font-size:1.25rem; margin:0 0 4px 0; color:#f8fafc;">Testes e Auditoria por Etapa (Sumário & Fluxo)</h2>
                        <p style="margin:0; font-size:0.74rem; color:#94a3b8;">
                            Executa verificações determinísticas (0 API) ou controladas por etapa, compara Esperado x Ocorrido e grava os resultados para análise antes de alterar o motor.
                        </p>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                        <select id="sa-sel-source-mode" style="padding:7px 10px; background:#1e293b; color:#f8fafc; border:1px solid #475569; border-radius:6px; font-family:inherit; font-size:0.74rem;">
                            <option value="benchmark_opt01" ${this.sourceMode === "benchmark_opt01" ? "selected" : ""}>Alvo: Benchmark OPT-01 (22p · Evidência Real)</option>
                            <option value="projeto_atual" ${this.sourceMode === "projeto_atual" ? "selected" : ""}>Alvo: Projeto Atual no Workspace</option>
                        </select>
                        <button type="button" id="sa-btn-run-all-det" style="padding:8px 14px; background:#059669; color:#ffffff; border:1px solid #10b981; border-radius:6px; cursor:pointer; font-family:inherit; font-size:0.75rem; font-weight:800;">
                            <i class="fas fa-bolt"></i> Rodar Etapas 1–4 Grátis (0 API)
                        </button>
                    </div>
                </div>

                ${feedbackHtml}
                ${exportHtml}

                <div style="background:#1e293b; border:1px solid #334155; border-radius:6px; padding:10px 14px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; font-size:0.72rem; color:#cbd5e1;">
                    <div>
                        <strong>Modo de Custo:</strong> Botões verdes rodam 100% em código local (0 chamadas IA). Botões azuis rodam 1 execução controlada mediante confirmação explícita.
                    </div>
                    <label style="display:flex; align-items:center; gap:6px; cursor:pointer; color:#93c5fd;">
                        <input type="checkbox" id="sa-chk-fiscal-stage4" ${this.includeFiscalInRealStage4 ? "checked" : ""} style="accent-color:#3b82f6;">
                        Incluir FiscalAgent.auditSummary (+1 API) na Etapa 4 Real
                    </label>
                </div>

                <!-- Lista das 4 Etapas -->
                <div style="display:flex; flex-direction:column; gap:12px;">
                    ${stageCardsHtml}
                </div>

                <!-- Painel Mestre-Detalhe do Histórico -->
                <div style="display:grid; grid-template-columns: 310px 1fr; gap:16px; align-items:start; border-top:1px solid #334155; padding-top:16px;">
                    <div style="display:flex; flex-direction:column; gap:8px;">
                        <div style="font-size:0.76rem; font-weight:800; color:#f8fafc; text-transform:uppercase;">
                            Execuções Salvas (${allRuns.length})
                        </div>
                        <div style="display:flex; flex-direction:column; gap:6px; max-height:480px; overflow-y:auto; padding-right:4px;">
                            ${
                                allRuns.length === 0
                                    ? `<div style="background:#1e293b; border:1px dashed #475569; border-radius:6px; padding:16px; text-align:center; color:#94a3b8; font-size:0.74rem;">
                                        Nenhuma execução gravada ainda. Clique em <strong>Rodar Etapas 1–4 Grátis</strong> para auditar o Sumário agora.
                                       </div>`
                                    : allRuns
                                          .map((r) => {
                                              const isSel = selectedRun?.runId === r.runId;
                                              const st = getStatusBadgeStyle(r.status);
                                              return `
                                                <div class="sa-run-item" data-run-id="${escapeHtml(r.runId)}" style="background:${isSel ? "#0f172a" : "#1e293b"}; border:1px solid ${isSel ? "#38bdf8" : "#334155"}; border-left:4px solid ${st.border}; border-radius:6px; padding:10px; cursor:pointer;">
                                                    <div style="display:flex; justify-content:space-between; gap:6px; margin-bottom:4px;">
                                                        <span style="font-size:0.74rem; font-weight:800; color:#f8fafc;">${escapeHtml(r.stageLabel)}</span>
                                                        <span style="font-size:0.62rem; font-weight:700; color:${st.fg};">${escapeHtml(r.status)}</span>
                                                    </div>
                                                    <div style="font-size:0.66rem; color:#94a3b8;">
                                                        ${r.summaryStats.passedCount}/${r.summaryStats.totalChecks} OK · ${r.mode === "ia_real" ? "REAL" : "0 API"} · ${escapeHtml(formatDateBr(r.timestamp))}
                                                    </div>
                                                </div>
                                              `;
                                          })
                                          .join("")
                            }
                        </div>
                    </div>

                    <div style="background:#1e293b; border:1px solid #334155; border-radius:6px; padding:16px;">
                        ${
                            selectedRun
                                ? this.renderRunInspection(selectedRun)
                                : `<div style="padding:28px; text-align:center; color:#94a3b8; font-size:0.8rem;">
                                    Selecione uma execução à esquerda ou execute um teste para inspecionar o diagnóstico completo.
                                   </div>`
                        }
                    </div>
                </div>
            </div>
        `;
    }

    private static renderRunInspection(run: StageAuditRunRecord): string {
        const badge = getStatusBadgeStyle(run.status);

        const checksHtml = run.checks
            .map((chk) => {
                const border = chk.passed
                    ? "#10b981"
                    : chk.severity === "critico"
                      ? "#ef4444"
                      : "#f59e0b";
                const tagBg = chk.passed
                    ? "rgba(16, 185, 129, 0.14)"
                    : chk.severity === "critico"
                      ? "rgba(239, 68, 68, 0.14)"
                      : "rgba(245, 158, 11, 0.14)";
                const tagFg = chk.passed ? "#6ee7b7" : chk.severity === "critico" ? "#fca5a5" : "#fcd34d";
                const tagText = chk.passed ? "APROVADO" : chk.severity === "critico" ? "CRÍTICO" : "DESVIO";

                return `
                    <div style="background:#0f172a; border:1px solid #334155; border-left:4px solid ${border}; border-radius:4px; padding:10px 12px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
                            <span style="font-size:0.75rem; font-weight:800; color:#f8fafc;">[${escapeHtml(chk.code)}] ${escapeHtml(chk.label)}</span>
                            <div style="display:flex; gap:6px; align-items:center;">
                                ${
                                    chk.targetModule
                                        ? `<span style="font-size:0.63rem; color:#94a3b8; background:#1e293b; padding:2px 6px; border-radius:3px;">${escapeHtml(chk.targetModule)}</span>`
                                        : ""
                                }
                                <span style="font-size:0.64rem; font-weight:800; padding:2px 7px; border:1px solid ${border}; background:${tagBg}; color:${tagFg}; border-radius:3px;">${tagText}</span>
                            </div>
                        </div>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; font-size:0.7rem; margin-bottom:6px;">
                            <div style="background:#020617; border:1px solid #1e293b; border-radius:4px; padding:7px;">
                                <div style="color:#60a5fa; font-weight:700; margin-bottom:3px;">Esperado</div>
                                <div style="color:#cbd5e1; line-height:1.4;">${escapeHtml(chk.expected)}</div>
                            </div>
                            <div style="background:#020617; border:1px solid #1e293b; border-radius:4px; padding:7px;">
                                <div style="color:${chk.passed ? "#6ee7b7" : "#fca5a5"}; font-weight:700; margin-bottom:3px;">Ocorrido</div>
                                <div style="color:#e2e8f0; line-height:1.4;">${escapeHtml(chk.actual)}</div>
                            </div>
                        </div>
                        <div style="font-size:0.7rem; color:#94a3b8; line-height:1.4;">
                            <strong>Análise:</strong> ${escapeHtml(chk.detail)}
                        </div>
                    </div>
                `;
            })
            .join("");

        const rawSumarioHtml = run.rawOutput?.sumarioBruto
            ? `
            <div style="margin-top:12px;">
                <div style="font-size:0.72rem; font-weight:800; color:#94a3b8; margin-bottom:4px;">Sumário Bruto Analisado</div>
                <pre style="margin:0; padding:10px; background:#020617; border:1px solid #334155; border-radius:4px; font-size:0.7rem; color:#e2e8f0; white-space:pre-wrap; line-height:1.45;">${escapeHtml(run.rawOutput.sumarioBruto)}</pre>
            </div>`
            : "";

        const rawTocPreviewHtml = run.rawOutput?.htmlRenderizadoA4
            ? `
            <div style="margin-top:12px;">
                <div style="font-size:0.72rem; font-weight:800; color:#94a3b8; margin-bottom:4px;">Prévia Renderizada (AcademicEngine.renderTOC)</div>
                <div style="padding:18px; background:#ffffff; color:#000000; border:1px solid #475569; border-radius:4px; max-height:360px; overflow-y:auto;">
                    ${run.rawOutput.htmlRenderizadoA4}
                </div>
            </div>`
            : "";

        return `
            <div style="display:flex; flex-direction:column; gap:12px;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap; border-bottom:1px solid #334155; padding-bottom:10px;">
                    <div>
                        <div style="font-size:0.86rem; font-weight:900; color:#f8fafc;">${escapeHtml(run.stageLabel)} · ${escapeHtml(run.runId)}</div>
                        <div style="font-size:0.69rem; color:#94a3b8; margin-top:3px;">
                            Alvo: <strong>${escapeHtml(run.sourceMode)}</strong> · Modo: <strong>${escapeHtml(run.mode)}</strong> · Chamadas IA: <strong>${run.apiCallsMade}</strong> · Duração: <strong>${run.durationMs}ms</strong>
                        </div>
                    </div>
                    <span style="font-size:0.7rem; font-weight:800; padding:4px 9px; border:1px solid ${badge.border}; background:${badge.bg}; color:${badge.fg}; border-radius:4px;">
                        ${escapeHtml(badge.label)}
                    </span>
                </div>

                ${
                    run.errorMessage
                        ? `<div style="padding:10px; background:rgba(239,68,68,0.14); border:1px solid #ef4444; border-radius:4px; color:#fca5a5; font-size:0.74rem;">
                            <strong>Erro:</strong> ${escapeHtml(run.errorMessage)}
                           </div>`
                        : ""
                }

                <div style="display:flex; flex-direction:column; gap:8px;">
                    ${checksHtml}
                </div>

                ${rawSumarioHtml}
                ${rawTocPreviewHtml}
            </div>
        `;
    }

    public static attachEvents(app: any, rerender: () => void): void {
        if (!this.serverSyncedOnce) {
            this.serverSyncedOnce = true;
            stageAuditService.syncFromServer().then((runs) => {
                if (runs.length > 0 && !this.selectedRunId) {
                    this.selectedRunId = runs[0].runId;
                }
                rerender();
            }).catch(() => {});
        }

        const workspaceState: WorkspaceAuditSnapshot | null = app?.state || null;

        const selSource = document.getElementById("sa-sel-source-mode") as HTMLSelectElement | null;
        if (selSource) {
            selSource.onchange = () => {
                this.sourceMode = (selSource.value as AuditSourceMode) || "benchmark_opt01";
                rerender();
            };
        }

        const chkFiscal = document.getElementById("sa-chk-fiscal-stage4") as HTMLInputElement | null;
        if (chkFiscal) {
            chkFiscal.onchange = () => {
                this.includeFiscalInRealStage4 = chkFiscal.checked;
            };
        }

        const btnCloseFeedback = document.getElementById("sa-btn-close-feedback");
        if (btnCloseFeedback) {
            btnCloseFeedback.onclick = () => {
                this.feedbackBanner = null;
                rerender();
            };
        }

        const btnCloseExport = document.getElementById("sa-btn-close-export");
        if (btnCloseExport) {
            btnCloseExport.onclick = () => {
                this.exportJsonPreview = null;
                rerender();
            };
        }

        const runAllDet = async () => {
            this.runningStageKey = "ALL:det";
            this.pendingRealConfirmStage = null;
            rerender();
            try {
                const runs = await stageAuditService.runAllDeterministic(this.sourceMode, workspaceState);
                this.selectedRunId = runs[runs.length - 1]?.runId || null;
                const totalDevs = runs.reduce((acc, r) => acc + r.summaryStats.deviationCount, 0);
                this.feedbackBanner = {
                    kind: totalDevs > 0 ? "warn" : "success",
                    text: `Bateria gratuita (0 API) concluída nas 4 etapas: ${totalDevs} desvio(s) mapeado(s) e salvos para análise.`
                };
            } finally {
                this.runningStageKey = null;
                rerender();
            }
        };

        const btnRunAll = document.getElementById("sa-btn-run-all-det");
        const toolRunAll = document.getElementById("sa-tool-run-all-det");
        if (btnRunAll) btnRunAll.onclick = runAllDet;
        if (toolRunAll) toolRunAll.onclick = runAllDet;

        const toolSync = document.getElementById("sa-tool-sync-server");
        if (toolSync) {
            toolSync.onclick = async () => {
                const runs = await stageAuditService.syncFromServer();
                this.feedbackBanner = {
                    kind: "success",
                    text: `Sincronizado com servidor: ${runs.length} execução(ões) carregada(s).`
                };
                rerender();
            };
        }

        const toolExport = document.getElementById("sa-tool-export-json");
        if (toolExport) {
            toolExport.onclick = () => {
                this.exportJsonPreview = stageAuditService.exportRunsAsJson();
                this.feedbackBanner = {
                    kind: "success",
                    text: "Relatório JSON sanitizado gerado na prévia abaixo."
                };
                rerender();
            };
        }

        const toolClear = document.getElementById("sa-tool-clear-runs");
        if (toolClear) {
            toolClear.onclick = () => {
                stageAuditService.clearRuns();
                this.selectedRunId = null;
                this.exportJsonPreview = null;
                this.feedbackBanner = {
                    kind: "warn",
                    text: "Histórico de execuções por etapa limpo."
                };
                rerender();
            };
        }

        document.querySelectorAll(".sa-btn-run-det").forEach((el) => {
            (el as HTMLElement).onclick = async () => {
                const stageId = el.getAttribute("data-stage-id") as AuditStageId;
                this.runningStageKey = `${stageId}:det`;
                this.pendingRealConfirmStage = null;
                rerender();
                try {
                    let run: StageAuditRunRecord;
                    if (stageId === "etapa_1_identidade") {
                        run = stageAuditService.runStage1Deterministic(this.sourceMode, workspaceState);
                    } else if (stageId === "etapa_2_opcoes10") {
                        run = stageAuditService.runStage2Deterministic(this.sourceMode, workspaceState);
                    } else if (stageId === "etapa_3_matriz_rag_fiscal") {
                        run = await stageAuditService.runStage3Deterministic(this.sourceMode, workspaceState);
                    } else {
                        run = stageAuditService.runStage4Deterministic(this.sourceMode, workspaceState);
                    }
                    this.selectedRunId = run.runId;
                    this.feedbackBanner = {
                        kind: run.status === "APROVADO" ? "success" : "warn",
                        text: `${run.stageLabel} (0 API): ${run.summaryStats.passedCount}/${run.summaryStats.totalChecks} OK, ${run.summaryStats.deviationCount} desvio(s).`
                    };
                } finally {
                    this.runningStageKey = null;
                    rerender();
                }
            };
        });

        document.querySelectorAll(".sa-btn-run-real").forEach((el) => {
            (el as HTMLElement).onclick = () => {
                this.pendingRealConfirmStage = el.getAttribute("data-stage-id") as AuditStageId;
                rerender();
            };
        });

        document.querySelectorAll(".sa-btn-cancel-real").forEach((el) => {
            (el as HTMLElement).onclick = () => {
                this.pendingRealConfirmStage = null;
                rerender();
            };
        });

        document.querySelectorAll(".sa-btn-confirm-real").forEach((el) => {
            (el as HTMLElement).onclick = async () => {
                const stageId = el.getAttribute("data-stage-id") as AuditStageId;
                this.pendingRealConfirmStage = null;
                this.runningStageKey = `${stageId}:real`;
                rerender();
                try {
                    let run: StageAuditRunRecord;
                    if (stageId === "etapa_1_identidade") {
                        run = await stageAuditService.runStage1Real(this.sourceMode, workspaceState);
                    } else if (stageId === "etapa_3_matriz_rag_fiscal") {
                        run = await stageAuditService.runStage3RealRag(this.sourceMode, workspaceState);
                    } else {
                        run = await stageAuditService.runStage4RealSumario(this.sourceMode, workspaceState, {
                            includeFiscalAudit: this.includeFiscalInRealStage4
                        });
                    }
                    this.selectedRunId = run.runId;
                    this.feedbackBanner = {
                        kind:
                            run.status === "ERRO"
                                ? "error"
                                : run.status === "DESVIO_DETECTADO"
                                  ? "warn"
                                  : "success",
                        text: `${run.stageLabel} (Real): ${run.actualSummary}`
                    };
                } finally {
                    this.runningStageKey = null;
                    rerender();
                }
            };
        });

        document.querySelectorAll(".sa-btn-inspect-run, .sa-run-item").forEach((el) => {
            (el as HTMLElement).onclick = () => {
                const runId = el.getAttribute("data-run-id");
                if (runId) {
                    this.selectedRunId = runId;
                    rerender();
                }
            };
        });

        document.querySelectorAll(".sa-btn-send-error").forEach((el) => {
            (el as HTMLElement).onclick = () => {
                const runId = el.getAttribute("data-run-id");
                if (!runId) return;
                const rec = stageAuditService.sendDeviationsToErrorManagement(runId);
                if (rec) {
                    this.feedbackBanner = {
                        kind: "success",
                        text: `Desvios registrados na aba Gerenciamento de Erros sob o ID ${rec.id}.`
                    };
                }
                rerender();
            };
        });
    }
}
