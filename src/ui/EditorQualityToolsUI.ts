import {
    analyzeInternalOriginality,
    appendReferenceToContent,
    buildNbr10520Calls,
    countWords,
    formatNbr6023Reference,
    getSectionHistoryList,
    parseAbntReferencesList,
    recordSectionSnapshot,
    restoreSectionSnapshot,
    runRigorousAbntChecklist,
    sortAbntReferencesAlphabetically,
    type Nbr6023ManualInput,
} from "../logic/AbntQualityAudit.js";
import { getProfileMetadata, normalizeAbntCitationStyle } from "../logic/AbntStructureCatalog.js";
import { BibliographicRagClient } from "../services/BibliographicRagClient.js";
import { Orchestrator } from "../services/Orchestrator.js";

export type QualityModalTab = "audit" | "references" | "originality";
export type RefineActionType = "expand" | "condense" | "academic_tone" | "grammar_cohesion";

interface PendingRefinementProposal {
    section: string;
    action: RefineActionType;
    isSelection: boolean;
    selectionStart: number;
    selectionEnd: number;
    beforeText: string;
    afterText: string;
}

function esc(val: unknown): string {
    return String(val ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function getActionLabel(action: RefineActionType): string {
    switch (action) {
        case "expand":
            return "Expandir argumento";
        case "condense":
            return "Resumir / Enxugar";
        case "academic_tone":
            return "Tom Acadêmico (3ª pessoa)";
        case "grammar_cohesion":
            return "Gramática & Coesão";
    }
}

export const EditorQualityToolsUI = {
    pendingProposal: null as PendingRefinementProposal | null,
    historyOpenForSection: "" as string,
    ragSearchQuery: "" as string,
    ragSearchResults: [] as Array<{
        author: string;
        year: number;
        abntReference: string;
        parentheticalCall: string;
        narrativeCall: string;
        excerpt: string;
        title?: string;
    }>,
    ragSearchMessage: "" as string,

    getInlineToolbarHtml(app: any, section: string): string {
        const historyList = getSectionHistoryList(app.state, section);
        const isHistoryOpen = this.historyOpenForSection === section;
        const prop =
            this.pendingProposal && this.pendingProposal.section === section
                ? this.pendingProposal
                : null;

        return `
            <div class="ed-quality-bar" id="ed-quality-bar">
                <div class="ed-quality-bar-group">
                    <span class="ed-quality-bar-label"><i class="fas fa-wand-magic-sparkles"></i> Refinar com Edithe:</span>
                    <button type="button" class="ed-qbtn" data-refine-action="expand" title="Expandir seção ou trecho selecionado">
                        <i class="fas fa-arrows-up-down"></i> Expandir
                    </button>
                    <button type="button" class="ed-qbtn" data-refine-action="condense" title="Resumir e enxugar redundâncias">
                        <i class="fas fa-compress"></i> Resumir
                    </button>
                    <button type="button" class="ed-qbtn" data-refine-action="academic_tone" title="Ajustar tom formal e impessoal ABNT">
                        <i class="fas fa-graduation-cap"></i> Tom Acadêmico
                    </button>
                    <button type="button" class="ed-qbtn" data-refine-action="grammar_cohesion" title="Corrigir ortografia, gramática e coesão">
                        <i class="fas fa-spell-check"></i> Gramática
                    </button>
                </div>
                <div class="ed-quality-bar-group">
                    <button type="button" class="ed-qbtn ed-qbtn--accent" id="btn-ed-insert-ref" title="Buscar fonte RAG ou cadastrar referência NBR 6023 para inserir no cursor">
                        <i class="fas fa-quote-right"></i> + Citação / Ref.
                    </button>
                    <button type="button" class="ed-qbtn" id="btn-ed-save-version" title="Salvar versão atual desta seção">
                        <i class="fas fa-bookmark"></i> Salvar Versão
                    </button>
                    <button type="button" class="ed-qbtn ${isHistoryOpen ? "active" : ""}" id="btn-ed-toggle-history" title="Ver e restaurar versões anteriores desta seção">
                        <i class="fas fa-clock-rotate-left"></i> Versões (${historyList.length})
                    </button>
                </div>
            </div>

            ${
                prop
                    ? `
                <div id="ed-refine-diff-box" class="ed-diff-card">
                    <div class="ed-diff-head">
                        <div>
                            <strong><i class="fas fa-code-compare"></i> Comparação Antes × Depois · ${esc(getActionLabel(prop.action))}</strong>
                            <span class="ed-diff-scope">${prop.isSelection ? "Trecho selecionado" : "Seção completa"}</span>
                        </div>
                        <div class="ed-diff-actions">
                            <button type="button" id="btn-refine-apply" class="ws-btn-ui btn-success" style="height:32px; padding:0 12px; font-size:0.72rem;">
                                <i class="fas fa-check"></i> Aplicar (salva versão antes)
                            </button>
                            <button type="button" id="btn-refine-discard" class="ws-btn-ui" style="height:32px; padding:0 12px; font-size:0.72rem; background:#f1f5f9; color:#334155;">
                                <i class="fas fa-times"></i> Descartar
                            </button>
                        </div>
                    </div>
                    <div class="ed-diff-grid">
                        <div class="ed-diff-pane ed-diff-pane--before">
                            <div class="ed-diff-pane-title">ANTES (${prop.beforeText.length} chars · ${countWords(prop.beforeText)} palavras)</div>
                            <div class="ed-diff-pane-body">${esc(prop.beforeText)}</div>
                        </div>
                        <div class="ed-diff-pane ed-diff-pane--after">
                            <div class="ed-diff-pane-title">DEPOIS — PROPOSTA EDITHE (${prop.afterText.length} chars · ${countWords(prop.afterText)} palavras)</div>
                            <div class="ed-diff-pane-body">${esc(prop.afterText)}</div>
                        </div>
                    </div>
                </div>
            `
                    : ""
            }

            <div id="ed-history-drawer" class="ed-history-drawer" style="display:${isHistoryOpen ? "flex" : "none"};">
                <div class="ed-history-head">
                    <strong><i class="fas fa-clock-rotate-left"></i> Histórico de Versões · ${esc(section)}</strong>
                    <span style="font-size:0.72rem; color:#64748b;">Snapshots salvos automaticamente antes de gerações/refinamentos</span>
                </div>
                ${
                    historyList.length === 0
                        ? `<div class="ed-history-empty">Nenhuma versão salva para esta seção ainda. Clique em "Salvar Versão" ou faça edições assistidas para registrar automaticamente.</div>`
                        : `<div class="ed-history-list">
                            ${historyList
                                .map(
                                    (entry, idx) => `
                                <div class="ed-history-item">
                                    <div class="ed-history-meta">
                                        <span class="ed-history-badge">#${historyList.length - idx}</span>
                                        <strong>${esc(entry.reason)}</strong>
                                        <span>${esc(entry.timestamp)} · ${entry.wordCount} palavras (${entry.charCount} chars)</span>
                                        <div class="ed-history-preview">${esc(entry.content.slice(0, 140))}${entry.content.length > 140 ? "..." : ""}</div>
                                    </div>
                                    <button type="button" class="ws-btn-ui btn-info ed-btn-restore-ver" data-version-id="${esc(entry.id)}" style="height:32px; padding:0 12px; font-size:0.7rem; flex-shrink:0;">
                                        <i class="fas fa-rotate-left"></i> Restaurar
                                    </button>
                                </div>
                            `
                                )
                                .join("")}
                        </div>`
                }
            </div>
        `;
    },

    bindInlineToolbar(app: any, section: string, textarea: HTMLTextAreaElement | null) {
        const aiFeedbackEl = document.getElementById("ed-ai-feedback") as HTMLElement | null;
        const showFeedback = (msg: string) => {
            if (aiFeedbackEl) {
                aiFeedbackEl.innerText = msg;
                aiFeedbackEl.style.display = "block";
            }
        };

        // Botões de Refinamento Pontual Edithe (1.3)
        document.querySelectorAll<HTMLButtonElement>("[data-refine-action]").forEach((btn) => {
            btn.onclick = async () => {
                if (app.demoMode) {
                    app.showDemoBlockedModal("O refinamento assistido pela Edithe usa IA (API) e está desativado no Modo Teste (0 API). Você pode editar o texto manualmente, salvar e exportar PDF/DOCX livremente.");
                    return;
                }
                if (typeof app.isPaidAutonomousWorkCompleted === "function" && !app.isPaidAutonomousWorkCompleted()) {
                    app.showDemoBlockedModal("Na versão completa, aguarde os agentes escritores concluírem 100% do trabalho na Fase 3 antes de usar a Edithe ou alterar textos.");
                    return;
                }
                if (app.state?.paidWorkFinalizedSaved) {
                    app.showDemoBlockedModal("O trabalho completo já foi salvo para impressão. As chamadas à Edithe IA foram encerradas para preservar o trabalho final.");
                    return;
                }
                const action = btn.getAttribute("data-refine-action") as RefineActionType;
                if (!action || !textarea) return;

                const selStart = textarea.selectionStart ?? 0;
                const selEnd = textarea.selectionEnd ?? 0;
                const hasSelection = selEnd > selStart && textarea.value.slice(selStart, selEnd).trim().length >= 10;
                const targetText = hasSelection ? textarea.value.slice(selStart, selEnd).trim() : textarea.value.trim();

                if (!targetText) {
                    showFeedback("Escreva ou gere um texto nesta seção antes de acionar o refinamento da Edithe.");
                    return;
                }

                if (aiFeedbackEl) aiFeedbackEl.style.display = "none";
                const origHtml = btn.innerHTML;
                btn.disabled = true;
                btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Refinando...`;

                try {
                    const orchestrator = new Orchestrator();
                    const res = await orchestrator.refineSectionText({
                        action,
                        sectionTitle: section,
                        targetText,
                        isSelection: hasSelection,
                        course: app.state.course,
                        theme: app.state.theme,
                    });

                    if (res.success && res.afterText.trim()) {
                        this.pendingProposal = {
                            section,
                            action,
                            isSelection: hasSelection,
                            selectionStart: selStart,
                            selectionEnd: selEnd,
                            beforeText: res.beforeText,
                            afterText: res.afterText,
                        };
                        app.syncEditorUI();
                    } else {
                        showFeedback("A Edithe não retornou proposta de revisão para este trecho.");
                    }
                } catch (err: any) {
                    showFeedback(String(err?.message || err || "Erro ao consultar Edithe para refinamento."));
                } finally {
                    btn.disabled = false;
                    btn.innerHTML = origHtml;
                }
            };
        });

        // Aplicar / Descartar proposta Antes × Depois (1.3 + 1.4)
        const btnApply = document.getElementById("btn-refine-apply") as HTMLButtonElement | null;
        if (btnApply) {
            btnApply.onclick = () => {
                const prop = this.pendingProposal;
                if (!prop || prop.section !== section) return;
                const currentFull = String(app.state.editorContent[section] || "");
                recordSectionSnapshot(
                    app.state,
                    section,
                    currentFull,
                    `Antes de: ${getActionLabel(prop.action)}`
                );

                let nextFull = prop.afterText;
                if (prop.isSelection && currentFull) {
                    const beforeSlice = currentFull.slice(0, prop.selectionStart);
                    const afterSlice = currentFull.slice(prop.selectionEnd);
                    nextFull = `${beforeSlice}${prop.afterText}${afterSlice}`;
                }

                app.state.editorContent[section] = nextFull;
                this.pendingProposal = null;
                app.save();
                app.syncEditorUI();
                const fb = document.getElementById("ed-ai-feedback") as HTMLElement | null;
                if (fb) {
                    fb.innerText = "Alteração aplicada! A versão anterior foi salva automaticamente no Histórico de Versões.";
                    fb.style.display = "block";
                }
            };
        }

        const btnDiscard = document.getElementById("btn-refine-discard") as HTMLButtonElement | null;
        if (btnDiscard) {
            btnDiscard.onclick = () => {
                this.pendingProposal = null;
                app.syncEditorUI();
            };
        }

        // Botão + Citação / Referência (1.2)
        const btnInsertRef = document.getElementById("btn-ed-insert-ref") as HTMLButtonElement | null;
        if (btnInsertRef) {
            btnInsertRef.onclick = () => {
                this.openQualityModal(app, "references", {
                    insertSection: section,
                    cursorPos: textarea?.selectionStart ?? (textarea?.value?.length || 0),
                });
            };
        }

        // Botão Salvar Versão Manual (1.4)
        const btnSaveVer = document.getElementById("btn-ed-save-version") as HTMLButtonElement | null;
        if (btnSaveVer) {
            btnSaveVer.onclick = () => {
                const currentText = textarea ? textarea.value : String(app.state.editorContent[section] || "");
                if (!currentText.trim()) {
                    showFeedback("Não há texto para salvar versão nesta seção.");
                    return;
                }
                const saved = recordSectionSnapshot(app.state, section, currentText, "Versão salva manualmente");
                app.save();
                this.historyOpenForSection = section;
                app.syncEditorUI();
                const fb = document.getElementById("ed-ai-feedback") as HTMLElement | null;
                if (fb && saved) {
                    fb.innerText = `Versão salva com sucesso (${saved.wordCount} palavras).`;
                    fb.style.display = "block";
                }
            };
        }

        // Toggle Histórico de Versões (1.4)
        const btnToggleHist = document.getElementById("btn-ed-toggle-history") as HTMLButtonElement | null;
        if (btnToggleHist) {
            btnToggleHist.onclick = () => {
                this.historyOpenForSection = this.historyOpenForSection === section ? "" : section;
                app.syncEditorUI();
            };
        }

        // Botões Restaurar Versão (1.4)
        document.querySelectorAll<HTMLButtonElement>(".ed-btn-restore-ver").forEach((btn) => {
            btn.onclick = () => {
                const versionId = btn.getAttribute("data-version-id") || "";
                if (!versionId) return;
                const res = restoreSectionSnapshot(app.state, section, versionId);
                if (res.restored) {
                    app.save();
                    app.syncEditorUI();
                    const fb = document.getElementById("ed-ai-feedback") as HTMLElement | null;
                    if (fb) {
                        fb.innerText = `Versão "${res.entry?.reason || "anterior"}" restaurada com sucesso.`;
                        fb.style.display = "block";
                    }
                }
            };
        });
    },

    openQualityModal(
        app: any,
        initialTab: QualityModalTab = "audit",
        insertCtx?: { insertSection: string; cursorPos: number }
    ) {
        let modal = document.getElementById("modal-editor-quality") as HTMLElement | null;
        if (!modal) {
            modal = document.createElement("div");
            modal.id = "modal-editor-quality";
            modal.className = "eq-modal-backdrop";
            document.body.appendChild(modal);
        }
        modal.style.display = "flex";
        this.renderModalContent(app, modal, initialTab, insertCtx);
    },

    closeQualityModal() {
        const modal = document.getElementById("modal-editor-quality") as HTMLElement | null;
        if (modal) modal.style.display = "none";
    },

    loadProjectAllocatedWorks(app: any) {
        const results: typeof this.ragSearchResults = [];
        try {
            const rawAlloc = app.state.editorContent?.["__tsac_allocation_json__"];
            if (rawAlloc) {
                const alloc = JSON.parse(rawAlloc);
                const seen = new Set<string>();
                Object.values(alloc || {}).forEach((slot: any) => {
                    const list = [...(slot?.primaryCitationsForTsacS || []), ...(slot?.comparativeOnlySupplement || [])];
                    list.forEach((card: any) => {
                        const ref = String(card?.abntReferenceNbr6023 || "").trim();
                        const author = String(card?.author || "AUTOR").trim();
                        const year = Number(card?.year) || new Date().getFullYear();
                        const key = `${author}::${year}::${ref.slice(0, 40)}`;
                        if (seen.has(key)) return;
                        seen.add(key);
                        const calls = buildNbr10520Calls(
                            author,
                            String(year),
                            undefined,
                            normalizeAbntCitationStyle(app.state?.citationStyle)
                        );
                        results.push({
                            author,
                            year,
                            abntReference: ref || `${author.toUpperCase()}. Obra citada. ${year}.`,
                            parentheticalCall: card?.nbr10520Parenthetical || calls.parenthetical,
                            narrativeCall: card?.nbr10520Narrative || calls.narrative,
                            excerpt: String(card?.text || "").slice(0, 180),
                        });
                    });
                });
            }
        } catch {}
        return results;
    },

    renderModalContent(
        app: any,
        modal: HTMLElement,
        activeTab: QualityModalTab,
        insertCtx?: { insertSection: string; cursorPos: number }
    ) {
        if (activeTab === "references" && this.ragSearchResults.length === 0) {
            const preloaded = this.loadProjectAllocatedWorks(app);
            if (preloaded.length > 0) {
                this.ragSearchResults = preloaded;
                this.ragSearchMessage = `${preloaded.length} fonte(s) já auditada(s) no projeto prontas para uso.`;
            }
        }

        const report = runRigorousAbntChecklist(app.state);
        const origReport = analyzeInternalOriginality(app.state);
        const refEntries = parseAbntReferencesList(
            app.state.editorContent?.["Referências"] || app.state.editorContent?.["REFERÊNCIAS"] || ""
        );

        modal.innerHTML = `
            <div class="eq-modal-box" role="dialog" aria-modal="true" aria-label="Auditoria ABNT, Referências e Originalidade">
                <div class="eq-modal-header">
                    <div>
                        <div class="eq-modal-kicker">EDITOR ALFA · ETAPA 1 DE QUALIDADE</div>
                        <h3 class="eq-modal-title">Auditoria ABNT, Referências NBR 6023 &amp; Originalidade</h3>
                    </div>
                    <button type="button" id="eq-modal-close" class="eq-close-btn" aria-label="Fechar">&times;</button>
                </div>

                <div class="eq-modal-tabs">
                    <button type="button" class="eq-tab ${activeTab === "audit" ? "active" : ""}" data-eq-tab="audit">
                        <i class="fas fa-list-check"></i> Checklist ABNT (${report.score}%)
                    </button>
                    <button type="button" class="eq-tab ${activeTab === "references" ? "active" : ""}" data-eq-tab="references">
                        <i class="fas fa-book"></i> Referências NBR 6023 (${refEntries.length})
                    </button>
                    <button type="button" class="eq-tab ${activeTab === "originality" ? "active" : ""}" data-eq-tab="originality">
                        <i class="fas fa-shield-halved"></i> Originalidade Interna (${origReport.originalityScore}%)
                    </button>
                </div>

                <div class="eq-modal-body" id="eq-modal-body">
                    ${
                        activeTab === "audit"
                            ? this.renderAuditTabHtml(report)
                            : activeTab === "references"
                            ? this.renderReferencesTabHtml(refEntries, insertCtx)
                            : this.renderOriginalityTabHtml(origReport)
                    }
                </div>
            </div>
        `;

        const closeBtn = document.getElementById("eq-modal-close");
        if (closeBtn) closeBtn.onclick = () => this.closeQualityModal();
        modal.onclick = (e: MouseEvent) => {
            if (e.target === modal) this.closeQualityModal();
        };

        modal.querySelectorAll<HTMLButtonElement>("[data-eq-tab]").forEach((btn) => {
            btn.onclick = () => {
                const next = btn.getAttribute("data-eq-tab") as QualityModalTab;
                if (next) this.renderModalContent(app, modal, next, insertCtx);
            };
        });

        // Botões "Ir para seção" (1.1 e 1.5)
        modal.querySelectorAll<HTMLButtonElement>("[data-jump-section]").forEach((btn) => {
            btn.onclick = () => {
                const sec = btn.getAttribute("data-jump-section");
                if (!sec) return;
                app.state.currentSection = sec;
                this.closeQualityModal();
                app.syncEditorUI();
            };
        });

        if (activeTab === "references") {
            this.bindReferencesModalEvents(app, modal, insertCtx);
        }
    },

    renderAuditTabHtml(report: ReturnType<typeof runRigorousAbntChecklist>): string {
        const badgeColor = report.score >= 85 ? "#059669" : report.score >= 60 ? "#d97706" : "#dc2626";
        const profileMeta = getProfileMetadata(report.documentProfile);
        const citationLabel =
            report.citationStyle === "caixa_alta"
                ? "Tradicional (AUTOR, Ano)"
                : "NBR 10520:2023 (Autor, Ano)";
        return `
            <div class="eq-context-banner" style="margin-bottom:12px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px;">
                <span><i class="fas fa-scale-balanced"></i> <strong>Perfil:</strong> ${esc(profileMeta.shortCode)} · <strong>Citação:</strong> ${esc(citationLabel)}</span>
                <span style="font-size:0.74rem; color:#475569;">Normas verificadas: ${esc(report.appliedStandards.join(" · "))}</span>
            </div>
            <div class="eq-summary-grid">
                <div class="eq-kpi">
                    <span class="eq-kpi-val" style="color:${badgeColor};">${report.score}%</span>
                    <span class="eq-kpi-lab">Conformidade ABNT (0 tokens)</span>
                </div>
                <div class="eq-kpi">
                    <span class="eq-kpi-val">${report.passedChecks}/${report.totalChecks}</span>
                    <span class="eq-kpi-lab">Critérios Aprovados</span>
                </div>
                <div class="eq-kpi">
                    <span class="eq-kpi-val">${report.citationCrossCheck.totalCitationsDetected} × ${report.citationCrossCheck.totalReferencesListed}</span>
                    <span class="eq-kpi-lab">Citações no Texto × Referências</span>
                </div>
                <div class="eq-kpi">
                    <span class="eq-kpi-val">${report.resumoWordCount} pal.</span>
                    <span class="eq-kpi-lab">Resumo (NBR 6028: ${report.resumoMinWords}–${report.resumoMaxWords})</span>
                </div>
            </div>

            <div class="eq-items-list">
                ${report.items
                    .map((item) => {
                        const icon =
                            item.severity === "ok"
                                ? "fa-circle-check"
                                : item.severity === "warning"
                                ? "fa-triangle-exclamation"
                                : "fa-circle-xmark";
                        return `
                            <div class="eq-check-row eq-sev-${item.severity}">
                                <div class="eq-check-icon"><i class="fas ${icon}"></i></div>
                                <div class="eq-check-content">
                                    <div class="eq-check-head">
                                        <span class="eq-cat-badge">${esc(item.category)}</span>
                                        <strong>${esc(item.title)}</strong>
                                    </div>
                                    <div class="eq-check-detail">${esc(item.detail)}</div>
                                </div>
                                ${
                                    item.sectionTarget
                                        ? `<button type="button" class="ws-btn-ui btn-info eq-jump-btn" data-jump-section="${esc(item.sectionTarget)}">Ir para seção</button>`
                                        : ""
                                }
                            </div>
                        `;
                    })
                    .join("")}
            </div>
        `;
    },

    renderReferencesTabHtml(
        refEntries: string[],
        insertCtx?: { insertSection: string; cursorPos: number }
    ): string {
        return `
            ${
                insertCtx
                    ? `<div class="eq-context-banner"><i class="fas fa-location-crosshairs"></i> Inserção direta habilitada na seção <strong>${esc(insertCtx.insertSection)}</strong></div>`
                    : ""
            }
            <div class="eq-ref-split">
                <div class="eq-ref-panel">
                    <h4 class="eq-subhead"><i class="fas fa-magnifying-glass"></i> Buscar no Acervo RAG / Base Acadêmica (0 tokens IA)</h4>
                    <div style="display:flex; gap:8px; margin-bottom:10px;">
                        <input type="text" id="eq-rag-query" class="ed-form-input" style="height:40px; font-size:0.86rem;" value="${esc(this.ragSearchQuery)}" placeholder="Tema, conceito ou autor (ex: educação inclusiva, Piaget)...">
                        <button type="button" id="eq-btn-rag-search" class="ws-btn-ui btn-info" style="height:40px; white-space:nowrap;">
                            <i class="fas fa-search"></i> Buscar
                        </button>
                    </div>
                    <div id="eq-rag-status" style="font-size:0.75rem; color:#475569; margin-bottom:8px;">${esc(this.ragSearchMessage || "Pesquise fontes verificadas para incluir na lista de Referências e citar no texto.")}</div>
                    <div id="eq-rag-results" class="eq-rag-results">
                        ${
                            this.ragSearchResults.length === 0
                                ? `<div style="font-size:0.78rem; color:#64748b; padding:12px; background:#f8fafc; border-radius:10px;">Nenhuma fonte listada ainda. Digite palavras-chave do seu capítulo e clique em Buscar.</div>`
                                : this.ragSearchResults
                                      .map(
                                          (r, idx) => `
                                    <div class="eq-rag-card">
                                        <div class="eq-rag-ref">${esc(r.abntReference)}</div>
                                        ${r.excerpt ? `<div class="eq-rag-excerpt">"${esc(r.excerpt)}"</div>` : ""}
                                        <div class="eq-rag-actions">
                                            <button type="button" class="ws-btn-ui btn-success eq-btn-add-rag" data-rag-idx="${idx}" style="height:30px; padding:0 10px; font-size:0.7rem;">
                                                <i class="fas fa-plus"></i> + Referências
                                            </button>
                                            ${
                                                insertCtx
                                                    ? `<button type="button" class="ws-btn-ui btn-info eq-btn-cite-rag" data-rag-idx="${idx}" style="height:30px; padding:0 10px; font-size:0.7rem;">
                                                        <i class="fas fa-quote-right"></i> Citar ${esc(r.parentheticalCall)}
                                                    </button>`
                                                    : ""
                                            }
                                        </div>
                                    </div>
                                `
                                      )
                                      .join("")
                        }
                    </div>
                </div>

                <div class="eq-ref-panel">
                    <h4 class="eq-subhead"><i class="fas fa-plus-circle"></i> Cadastro Manual de Referência (NBR 6023)</h4>
                    <div class="eq-manual-grid">
                        <div class="ed-input-group">
                            <label class="ed-label">Tipo de Fonte</label>
                            <select id="eq-ref-kind" class="ed-form-input" style="height:40px;">
                                <option value="livro">Livro</option>
                                <option value="artigo">Artigo Científico</option>
                                <option value="site">Site / Documento Eletrônico</option>
                                <option value="legislacao">Legislação / Norma</option>
                            </select>
                        </div>
                        <div class="ed-input-group">
                            <label class="ed-label">Ano *</label>
                            <input type="text" id="eq-ref-year" class="ed-form-input" style="height:40px;" placeholder="Ex: 2024" value="2024">
                        </div>
                    </div>
                    <div class="ed-input-group">
                        <label class="ed-label">Autor(es) ou Órgão * (Ex: SILVA, João ou BRASIL)</label>
                        <input type="text" id="eq-ref-author" class="ed-form-input" style="height:40px;" placeholder="SOBRENOME, Nome">
                    </div>
                    <div class="ed-input-group">
                        <label class="ed-label">Título da Obra / Artigo *</label>
                        <input type="text" id="eq-ref-title" class="ed-form-input" style="height:40px;" placeholder="Título principal do documento">
                    </div>
                    <div class="eq-manual-grid">
                        <div class="ed-input-group">
                            <label class="ed-label">Cidade</label>
                            <input type="text" id="eq-ref-city" class="ed-form-input" style="height:40px;" placeholder="Ex: São Paulo">
                        </div>
                        <div class="ed-input-group">
                            <label class="ed-label">Editora / Revista / Site</label>
                            <input type="text" id="eq-ref-pub" class="ed-form-input" style="height:40px;" placeholder="Ex: Atlas ou SciELO">
                        </div>
                    </div>
                    <div class="ed-input-group">
                        <label class="ed-label">URL / Link (Opcional)</label>
                        <input type="text" id="eq-ref-url" class="ed-form-input" style="height:40px;" placeholder="https://...">
                    </div>
                    <div id="eq-ref-preview" class="eq-ref-preview">Prévia NBR 6023 aparecerá aqui conforme você preenche...</div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:6px;">
                        <button type="button" id="eq-btn-save-manual-ref" class="ws-btn-ui btn-success" style="height:38px;">
                            <i class="fas fa-check"></i> Incluir em Referências
                        </button>
                        ${
                            insertCtx
                                ? `<button type="button" id="eq-btn-save-and-cite" class="ws-btn-ui btn-info" style="height:38px;">
                                    <i class="fas fa-quote-right"></i> Incluir &amp; Citar no Texto
                                </button>`
                                : ""
                        }
                    </div>
                    <div id="eq-manual-feedback" style="display:none; margin-top:8px; font-size:0.78rem; font-weight:700; color:#059669;"></div>
                </div>
            </div>

            <div class="eq-ref-footer">
                <span><strong>${refEntries.length}</strong> referência(s) atualmente cadastrada(s) no projeto.</span>
                <button type="button" id="eq-btn-sort-refs" class="ws-btn-ui" style="height:34px; background:#0a192f; color:#fff; font-size:0.72rem;">
                    <i class="fas fa-arrow-down-a-z"></i> Ordenar Referências A–Z
                </button>
            </div>
        `;
    },

    bindReferencesModalEvents(
        app: any,
        modal: HTMLElement,
        insertCtx?: { insertSection: string; cursorPos: number }
    ) {
        const readManualInput = (): Nbr6023ManualInput => ({
            kind: ((document.getElementById("eq-ref-kind") as HTMLSelectElement)?.value || "livro") as Nbr6023ManualInput["kind"],
            author: (document.getElementById("eq-ref-author") as HTMLInputElement)?.value || "",
            title: (document.getElementById("eq-ref-title") as HTMLInputElement)?.value || "",
            year: (document.getElementById("eq-ref-year") as HTMLInputElement)?.value || "",
            city: (document.getElementById("eq-ref-city") as HTMLInputElement)?.value || "",
            publisherOrJournal: (document.getElementById("eq-ref-pub") as HTMLInputElement)?.value || "",
            url: (document.getElementById("eq-ref-url") as HTMLInputElement)?.value || "",
        });

        const previewEl = document.getElementById("eq-ref-preview");
        const activeCitationStyle = normalizeAbntCitationStyle(app.state?.citationStyle);
        const updatePreview = () => {
            const inp = readManualInput();
            if (!inp.author.trim() && !inp.title.trim()) {
                if (previewEl) previewEl.innerText = "Prévia NBR 6023 aparecerá aqui conforme você preenche...";
                return;
            }
            const formatted = formatNbr6023Reference(inp, activeCitationStyle);
            if (previewEl) {
                previewEl.innerText = `${formatted.reference}  |  Citação: ${formatted.parentheticalCall}`;
            }
        };

        ["eq-ref-kind", "eq-ref-author", "eq-ref-title", "eq-ref-year", "eq-ref-city", "eq-ref-pub", "eq-ref-url"].forEach(
            (id) => {
                const el = document.getElementById(id);
                if (el) el.addEventListener("input", updatePreview);
            }
        );

        const commitReference = (referenceText: string, citationCall?: string) => {
            if (!app.demoMode && typeof app.isPaidAutonomousWorkCompleted === "function" && !app.isPaidAutonomousWorkCompleted()) {
                app.showDemoBlockedModal("Aguarde os agentes escritores concluírem 100% do trabalho na Fase 3 antes de editar referências manualmente.");
                return;
            }
            const currentRefs = app.state.editorContent?.["Referências"] || app.state.editorContent?.["REFERÊNCIAS"] || "";
            app.state.editorContent["Referências"] = appendReferenceToContent(currentRefs, referenceText, true);

            if (citationCall && insertCtx?.insertSection) {
                const sec = insertCtx.insertSection;
                const oldText = String(app.state.editorContent[sec] || "");
                recordSectionSnapshot(app.state, sec, oldText, "Antes de inserir citação");
                const pos = Math.max(0, Math.min(oldText.length, insertCtx.cursorPos ?? oldText.length));
                const prefix = pos > 0 && !/\s$/.test(oldText.slice(0, pos)) ? " " : "";
                app.state.editorContent[sec] = `${oldText.slice(0, pos)}${prefix}${citationCall}${oldText.slice(pos)}`;
            }

            if (!app.demoMode && app.state?.paidWorkFinalizedSaved) {
                app.state.paidWorkFinalizedSaved = false;
            }
            app.save();
            app.syncEditorUI();
            const fb = document.getElementById("eq-manual-feedback");
            if (fb) {
                fb.innerText = citationCall
                    ? `Referência salva em ordem alfabética e citação ${citationCall} inserida na seção!`
                    : "Referência salva em ordem alfabética na lista de Referências!";
                fb.style.display = "block";
            }
            if (!citationCall) {
                this.renderModalContent(app, modal, "references", insertCtx);
            } else {
                this.closeQualityModal();
            }
        };

        const btnSaveManual = document.getElementById("eq-btn-save-manual-ref");
        if (btnSaveManual) {
            btnSaveManual.onclick = () => {
                const inp = readManualInput();
                if (!inp.author.trim() || !inp.title.trim()) {
                    const fb = document.getElementById("eq-manual-feedback");
                    if (fb) {
                        fb.innerText = "Informe pelo menos Autor e Título.";
                        fb.style.color = "#dc2626";
                        fb.style.display = "block";
                    }
                    return;
                }
                const formatted = formatNbr6023Reference(inp, activeCitationStyle);
                commitReference(formatted.reference);
            };
        }

        const btnSaveCite = document.getElementById("eq-btn-save-and-cite");
        if (btnSaveCite) {
            btnSaveCite.onclick = () => {
                const inp = readManualInput();
                if (!inp.author.trim() || !inp.title.trim()) return;
                const formatted = formatNbr6023Reference(inp, activeCitationStyle);
                commitReference(formatted.reference, formatted.parentheticalCall);
            };
        }

        const btnSort = document.getElementById("eq-btn-sort-refs");
        if (btnSort) {
            btnSort.onclick = () => {
                const current = app.state.editorContent?.["Referências"] || app.state.editorContent?.["REFERÊNCIAS"] || "";
                app.state.editorContent["Referências"] = sortAbntReferencesAlphabetically(current);
                app.save();
                app.syncEditorUI();
                this.renderModalContent(app, modal, "references", insertCtx);
            };
        }

        const btnRagSearch = document.getElementById("eq-btn-rag-search") as HTMLButtonElement | null;
        if (btnRagSearch) {
            btnRagSearch.onclick = async () => {
                if (app.demoMode) {
                    this.ragSearchResults = this.loadProjectAllocatedWorks(app);
                    this.ragSearchMessage = "Modo Teste (0 API): consulta em servidor desativada; utilize o cadastro manual NBR 6023 ao lado.";
                    this.renderModalContent(app, modal, "references", insertCtx);
                    return;
                }
                if (typeof app.isPaidAutonomousWorkCompleted === "function" && !app.isPaidAutonomousWorkCompleted()) {
                    this.ragSearchMessage = "Aguarde os agentes escritores concluírem 100% do trabalho na Fase 3.";
                    this.renderModalContent(app, modal, "references", insertCtx);
                    return;
                }
                const q = ((document.getElementById("eq-rag-query") as HTMLInputElement)?.value || "").trim() || app.state.theme || app.state.course;
                this.ragSearchQuery = q;
                if (!q) return;
                btnRagSearch.disabled = true;
                btnRagSearch.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Buscando...`;
                try {
                    const report = await BibliographicRagClient.searchTemaE(q, app.state.course || "Acadêmico");
                    if (report && Array.isArray(report.validatedWorks) && report.validatedWorks.length > 0) {
                        const citByWork = new Map(report.citationCards.map((c) => [c.workId, c]));
                        this.ragSearchResults = report.validatedWorks.map((w) => {
                            const cit = citByWork.get(w.workId);
                            const author = w.authors?.[0] || "AUTOR";
                            const calls = buildNbr10520Calls(author, String(w.year), undefined, activeCitationStyle);
                            return {
                                author,
                                year: w.year,
                                abntReference: w.abntReferenceNbr6023 || `${author.toUpperCase()}. ${w.title}. ${w.year}.`,
                                parentheticalCall: cit?.nbr10520Parenthetical || calls.parenthetical,
                                narrativeCall: cit?.nbr10520Narrative || calls.narrative,
                                excerpt: (cit?.supportingContentForTsacS || w.abstractOrExcerpt || "").slice(0, 180),
                                title: w.title,
                            };
                        });
                        this.ragSearchMessage = `${this.ragSearchResults.length} fonte(s) validada(s) encontrada(s) para "${q}".`;
                    } else {
                        this.ragSearchResults = this.loadProjectAllocatedWorks(app);
                        this.ragSearchMessage = this.ragSearchResults.length > 0
                            ? `Nenhuma nova obra externa para "${q}"; exibindo fontes auditadas do projeto.`
                            : `Nenhuma obra retornada para "${q}". Use o cadastro manual NBR 6023 ao lado.`;
                    }
                } catch {
                    this.ragSearchResults = this.loadProjectAllocatedWorks(app);
                    this.ragSearchMessage = "Consulta ao servidor indisponível neste modo; utilize o cadastro manual NBR 6023 ao lado.";
                } finally {
                    this.renderModalContent(app, modal, "references", insertCtx);
                }
            };
        }

        modal.querySelectorAll<HTMLButtonElement>(".eq-btn-add-rag").forEach((btn) => {
            btn.onclick = () => {
                const idx = Number(btn.getAttribute("data-rag-idx"));
                const item = this.ragSearchResults[idx];
                if (item) commitReference(item.abntReference);
            };
        });

        modal.querySelectorAll<HTMLButtonElement>(".eq-btn-cite-rag").forEach((btn) => {
            btn.onclick = () => {
                const idx = Number(btn.getAttribute("data-rag-idx"));
                const item = this.ragSearchResults[idx];
                if (item) commitReference(item.abntReference, item.parentheticalCall);
            };
        });
    },

    renderOriginalityTabHtml(origReport: ReturnType<typeof analyzeInternalOriginality>): string {
        const scoreColor =
            origReport.originalityScore >= 85 ? "#059669" : origReport.originalityScore >= 65 ? "#d97706" : "#dc2626";
        return `
            <div class="eq-summary-grid">
                <div class="eq-kpi">
                    <span class="eq-kpi-val" style="color:${scoreColor};">${origReport.originalityScore}%</span>
                    <span class="eq-kpi-lab">Originalidade Interna</span>
                </div>
                <div class="eq-kpi">
                    <span class="eq-kpi-val">${origReport.similarityRatePercent}%</span>
                    <span class="eq-kpi-lab">Taxa de Repetição</span>
                </div>
                <div class="eq-kpi">
                    <span class="eq-kpi-val">${origReport.duplicatePassages.length}</span>
                    <span class="eq-kpi-lab">Trechos Repetidos</span>
                </div>
                <div class="eq-kpi">
                    <span class="eq-kpi-val">${origReport.unattributedParagraphs.length}</span>
                    <span class="eq-kpi-lab">Blocos sem Citação</span>
                </div>
            </div>

            <div class="eq-context-banner" style="margin-bottom:14px;">
                <i class="fas fa-circle-info"></i> ${esc(origReport.summary)}
            </div>

            <h4 class="eq-subhead" style="margin-bottom:8px;">1. Trechos Repetidos entre ou dentro das Seções</h4>
            <div class="eq-items-list" style="margin-bottom:16px;">
                ${
                    origReport.duplicatePassages.length === 0
                        ? `<div class="eq-check-row eq-sev-ok"><div class="eq-check-icon"><i class="fas fa-circle-check"></i></div><div class="eq-check-content"><strong>Nenhuma repetição interna detectada</strong><div class="eq-check-detail">Não há blocos copiados ou duplicados entre as seções analisadas.</div></div></div>`
                        : origReport.duplicatePassages
                              .map(
                                  (dup) => `
                            <div class="eq-check-row eq-sev-warning">
                                <div class="eq-check-icon"><i class="fas fa-copy"></i></div>
                                <div class="eq-check-content">
                                    <div class="eq-check-head">
                                        <span class="eq-cat-badge">${dup.occurrences}x</span>
                                        <strong>Seções: ${esc(dup.sections.join(" · "))}</strong>
                                    </div>
                                    <div class="eq-check-detail">Trecho repetido: "...${esc(dup.shingleSample)}..."</div>
                                </div>
                                ${
                                    dup.sections[0]
                                        ? `<button type="button" class="ws-btn-ui btn-info eq-jump-btn" data-jump-section="${esc(dup.sections[0])}">Revisar seção</button>`
                                        : ""
                                }
                            </div>
                        `
                              )
                              .join("")
                }
            </div>

            <h4 class="eq-subhead" style="margin-bottom:8px;">2. Blocos Extensos no Desenvolvimento sem Atribuição de Fonte</h4>
            <div class="eq-items-list">
                ${
                    origReport.unattributedParagraphs.length === 0
                        ? `<div class="eq-check-row eq-sev-ok"><div class="eq-check-icon"><i class="fas fa-circle-check"></i></div><div class="eq-check-content"><strong>Atribuição bibliográfica consistente</strong><div class="eq-check-detail">Parágrafos longos com afirmações técnicas apresentam citações vinculadas.</div></div></div>`
                        : origReport.unattributedParagraphs
                              .map(
                                  (u) => `
                            <div class="eq-check-row eq-sev-warning">
                                <div class="eq-check-icon"><i class="fas fa-quote-left"></i></div>
                                <div class="eq-check-content">
                                    <div class="eq-check-head">
                                        <span class="eq-cat-badge">Parágrafo ${u.paragraphIndex} (${u.wordCount} pal.)</span>
                                        <strong>${esc(u.section)}</strong>
                                    </div>
                                    <div class="eq-check-detail">${esc(u.reason)}<br><em>"${esc(u.preview)}"</em></div>
                                </div>
                                <button type="button" class="ws-btn-ui btn-info eq-jump-btn" data-jump-section="${esc(u.section)}">Revisar seção</button>
                            </div>
                        `
                              )
                              .join("")
                }
            </div>
        `;
    },
};
