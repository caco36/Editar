import {
    EditheAttachment,
    EditheGuidanceState,
    EditheMessage,
    EditheRecordItem,
    EditheSessionState,
    buildStageHelpGuidance
} from "../services/EditheAgent.js";
import {
    DEFINITIVE_ACCEPTANCE_LOCKED_MESSAGE,
    DEFINITIVE_CONFIRM_BUTTON_LABEL,
    DEFINITIVE_DECLARATION_CHECKBOX_LABEL,
    DEFINITIVE_WARNING_HEADING,
    LATERAL_CHAT_LOCKED_MESSAGE,
    LATERAL_CHAT_TECH_SUPPORT_NOTICE,
    RECHOICE_AVAILABLE_MESSAGE,
    RECHOICE_TRIGGERED_MESSAGE,
    RECHOICE_USED_MESSAGE,
    isCourseLengthValid,
    isDefinitiveAcceptanceCompleted,
    isLateralChatUnlocked,
    isRechoiceUsedInWork
} from "../logic/EditheMatrixBridge.js";
import {
    DIV002_PRESERVED_ARTIFACT_PATH,
    DIV002_V6_PRESERVED_BATCH,
    buildDiv002EngineHandoffDemonstration,
    getDiv002PrecisionObservation,
    isSessionUsingPreservedDiv002Batch
} from "../config/Div002PreservedV6Fixture.js";

function escapeHtml(val: string): string {
    return String(val || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function expandInlineListMarkers(raw: string): string {
    const lines = String(raw || '').replace(/\r\n/g, '\n').split('\n');
    const expanded: string[] = [];

    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) {
            expanded.push('');
            continue;
        }

        // 1. Verifica sequência numerada inline (ex.: "1. ...; 2. ...; 3. ..." ou "1) ... 2) ...")
        const numRegex = /(^|[\s;:.—–\-("“])(\d{1,2})([.)])\s+(?=[A-Za-zÀ-ÖØ-öø-ÿ“"(\[])/g;
        const numMatches: Array<{ markerStart: number; num: number }> = [];
        let m: RegExpExecArray | null;
        while ((m = numRegex.exec(trimmed)) !== null) {
            const prefixLen = m[1] ? m[1].length : 0;
            numMatches.push({
                markerStart: m.index + prefixLen,
                num: Number(m[2])
            });
        }

        const isSequentialNumbered =
            numMatches.length >= 2 &&
            numMatches[0].num === 1 &&
            numMatches.every((item, idx) => idx === 0 || item.num === numMatches[idx - 1].num + 1);

        if (isSequentialNumbered) {
            let rebuilt = '';
            let cursor = 0;
            for (const match of numMatches) {
                const before = trimmed.slice(cursor, match.markerStart).trimEnd();
                if (before) {
                    rebuilt += (rebuilt ? '\n' : '') + before;
                }
                cursor = match.markerStart;
            }
            const tail = trimmed.slice(cursor).trim();
            if (tail) {
                rebuilt += (rebuilt ? '\n' : '') + tail;
            }
            expanded.push(...rebuilt.split('\n'));
            continue;
        }

        // 2. Verifica bullets inline (ex.: "• Item 1 • Item 2" ou "- Item 1; - Item 2")
        const strongBulletRegex = /(^|[\s;:])([•●▪▸])\s+(?=\S)/g;
        const strongBullets: number[] = [];
        while ((m = strongBulletRegex.exec(trimmed)) !== null) {
            strongBullets.push(m.index + (m[1] ? m[1].length : 0));
        }
        if (strongBullets.length >= 2) {
            let rebuilt = '';
            let cursor = 0;
            for (const pos of strongBullets) {
                const before = trimmed.slice(cursor, pos).trimEnd();
                if (before) rebuilt += (rebuilt ? '\n' : '') + before;
                cursor = pos;
            }
            const tail = trimmed.slice(cursor).trim();
            if (tail) rebuilt += (rebuilt ? '\n' : '') + tail;
            expanded.push(...rebuilt.split('\n'));
            continue;
        }

        const dashBulletRegex = /(^|;\s+|:\s+)([-*])\s+(?=[A-Za-zÀ-ÖØ-öø-ÿ“"(\[])/g;
        const dashBullets: number[] = [];
        while ((m = dashBulletRegex.exec(trimmed)) !== null) {
            dashBullets.push(m.index + (m[1] ? m[1].length : 0));
        }
        if (dashBullets.length >= 2) {
            let rebuilt = '';
            let cursor = 0;
            for (const pos of dashBullets) {
                const before = trimmed.slice(cursor, pos).trimEnd();
                if (before) rebuilt += (rebuilt ? '\n' : '') + before;
                cursor = pos;
            }
            const tail = trimmed.slice(cursor).trim();
            if (tail) rebuilt += (rebuilt ? '\n' : '') + tail;
            expanded.push(...rebuilt.split('\n'));
            continue;
        }

        expanded.push(trimmed);
    }

    return expanded.join('\n');
}

export function formatStructuredListHtml(
    rawText: string,
    options?: { quoteSingle?: boolean }
): string {
    const trimmed = String(rawText || '').trim();
    if (!trimmed || trimmed === '—') {
        return escapeHtml(trimmed || rawText || '');
    }

    // Caso 1: Array JSON serializado (ex.: Objetivos específicos confirmados em records)
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
        try {
            const arr = JSON.parse(trimmed);
            if (Array.isArray(arr) && arr.length > 0 && arr.every(x => typeof x === 'string')) {
                const cleanItems = arr
                    .map(x => String(x).replace(/^\d{1,2}[.)]\s+/, '').trim())
                    .filter(Boolean);
                if (cleanItems.length > 0) {
                    return `<ol class="eh-formatted-list eh-formatted-list--ordered" style="margin:4px 0; padding-left:22px; list-style-type:decimal; display:flex; flex-direction:column; gap:6px; line-height:1.48;">${cleanItems
                        .map(it => `<li>${escapeHtml(it)}</li>`)
                        .join('')}</ol>`;
                }
            }
        } catch {
            // Segue processamento textual normal
        }
    }

    const normalizedText = expandInlineListMarkers(trimmed);
    const lines = normalizedText.split('\n');

    type Run =
        | { kind: 'ol'; start: number; items: string[]; rawLines: string[] }
        | { kind: 'ul'; items: string[]; rawLines: string[] }
        | { kind: 'text'; lines: string[] };

    const runs: Run[] = [];
    const pushTextLine = (textLine: string) => {
        const last = runs[runs.length - 1];
        if (last && last.kind === 'text') {
            last.lines.push(textLine);
        } else {
            runs.push({ kind: 'text', lines: [textLine] });
        }
    };

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) {
            pushTextLine('');
            continue;
        }
        const numMatch = line.match(/^(\d{1,2})[.)]\s+(.+)$/);
        if (numMatch) {
            const num = Number(numMatch[1]);
            const body = numMatch[2].trim();
            const last = runs[runs.length - 1];
            if (last && last.kind === 'ol') {
                last.items.push(body);
                last.rawLines.push(line);
            } else {
                runs.push({ kind: 'ol', start: num, items: [body], rawLines: [line] });
            }
            continue;
        }
        const bulletMatch = line.match(/^(?:[•●▪▸]|[-*–])\s+(.+)$/);
        if (bulletMatch) {
            const body = bulletMatch[1].trim();
            const last = runs[runs.length - 1];
            if (last && last.kind === 'ul') {
                last.items.push(body);
                last.rawLines.push(line);
            } else {
                runs.push({ kind: 'ul', items: [body], rawLines: [line] });
            }
            continue;
        }
        pushTextLine(line);
    }

    // Evita converter em <ol> um único item numerado isolado (ex.: "1. Escrito pelo aluno")
    const mergedRuns: Run[] = [];
    for (const run of runs) {
        const normalizedRun: Run =
            run.kind === 'ol' && run.items.length < 2
                ? { kind: 'text', lines: [...run.rawLines] }
                : run;
        const prev = mergedRuns[mergedRuns.length - 1];
        if (normalizedRun.kind === 'text' && prev && prev.kind === 'text') {
            prev.lines.push(...normalizedRun.lines);
        } else {
            mergedRuns.push(normalizedRun);
        }
    }

    const hasList = mergedRuns.some(r => r.kind === 'ol' || r.kind === 'ul');
    if (!hasList) {
        if (mergedRuns.length === 1 && mergedRuns[0].kind === 'text') {
            const nonEmpty = mergedRuns[0].lines.filter(Boolean);
            if (nonEmpty.length <= 1) {
                return options?.quoteSingle
                    ? `“${escapeHtml(trimmed)}”`
                    : escapeHtml(trimmed);
            }
        }
        return escapeHtml(trimmed).replace(/\n/g, '<br>');
    }

    return mergedRuns
        .map(run => {
            if (run.kind === 'ol') {
                const startAttr = run.start !== 1 ? ` start="${run.start}"` : '';
                return `<ol class="eh-formatted-list eh-formatted-list--ordered"${startAttr} style="margin:4px 0; padding-left:22px; list-style-type:decimal; display:flex; flex-direction:column; gap:6px; line-height:1.48;">${run.items
                    .map(it => `<li>${escapeHtml(it.replace(/;\s*$/, ''))}</li>`)
                    .join('')}</ol>`;
            }
            if (run.kind === 'ul') {
                return `<ul class="eh-formatted-list eh-formatted-list--unordered" style="margin:4px 0; padding-left:22px; list-style-type:disc; display:flex; flex-direction:column; gap:6px; line-height:1.48;">${run.items
                    .map(it => `<li>${escapeHtml(it.replace(/;\s*$/, ''))}</li>`)
                    .join('')}</ul>`;
            }
            const cleanLines = run.lines.filter(l => l.length > 0);
            if (cleanLines.length === 0) return '';
            return `<div style="margin:2px 0; line-height:1.48;">${cleanLines.map(l => escapeHtml(l)).join('<br>')}</div>`;
        })
        .filter(Boolean)
        .join('');
}

function getStatusBadgeStyle(situacao: EditheRecordItem['situacao']): string {
    switch (situacao) {
        case 'Confirmado pelo aluno':
            return 'background:#dcfce7; color:#166534; border:1px solid #86efac;';
        case 'Ajustado pela EDITHE':
            return 'background:#e0f2fe; color:#0369a1; border:1px solid #7dd3fc;';
        case 'Proposto pela EDITHE':
            return 'background:#fef3c7; color:#92400e; border:1px solid #fcd34d;';
        case 'Dependente de verificação externa':
            return 'background:#ede9fe; color:#5b21b6; border:1px solid #c4b5fd;';
        case 'Informação desconhecida':
            return 'background:#f1f5f9; color:#475569; border:1px solid #cbd5e1;';
        case 'Informado pelo aluno':
        default:
            return 'background:#dbeafe; color:#1e40af; border:1px solid #93c5fd;';
    }
}

function renderLoadingFeedback(isGenerating10: boolean, variant: 'central' | 'chat'): string {
    const title = isGenerating10
        ? 'Aguarde, a EDITHE está desenvolvendo e validando as 10 opções de pesquisa...'
        : 'Aguarde, a EDITHE está analisando sua resposta...';
    const desc = isGenerating10
        ? 'Elaborando e auditando 10 opções de pesquisa a partir do Tema-E confirmado, preservando sua origem.'
        : 'Verificando escrita, sentido acadêmico e coerência com o andamento da pesquisa.';
    const subTag = variant === 'central' ? 'PROCESSANDO NO CARD PRINCIPAL' : 'PROCESSANDO NO CHAT';

    return `
        <div class="eh-loading-stack ${variant === 'chat' ? 'eh-loading-stack--chat' : ''}" role="status" aria-live="polite">
            <!-- ELEMENTO 1: AVISO DE CARREGAMENTO -->
            <div class="eh-loading-notice">
                <div class="eh-loading-notice-left">
                    <span class="eh-loading-dot"></span>
                    <span class="eh-loading-notice-tag">LOADING...</span>
                    <span>Aguarde a conclusão da leitura da EDITHE</span>
                </div>
                <span class="eh-loading-notice-sub">${subTag}</span>
            </div>

            <!-- ELEMENTO 2: CAIXA DE CARREGAMENTO -->
            <div class="eh-loading-box">
                <div class="eh-loading-box-head">
                    <div class="eh-loading-spinner-badge">
                        <i class="fas fa-circle-notch fa-spin"></i>
                    </div>
                    <div style="min-width:0; flex:1;">
                        <div class="eh-loading-box-title">${title}</div>
                        <div class="eh-loading-box-desc">${desc}</div>
                    </div>
                </div>
                <div class="eh-loading-bar-track">
                    <div class="eh-loading-bar-fill"></div>
                </div>
            </div>
        </div>
    `;
}

export const EditheJourneyUI = {
    renderRightHub(app: any, focusInput: boolean = false) {
        const container = document.getElementById('right-pane-edithe');
        if (!container) return;

        const session: EditheSessionState = app.state.editheSession;
        const activeRightTab: 'audit' | 'suporte' | 'acoes' = app.rightTab || 'suporte';
        const isBusy: boolean = Boolean(app.editheBusy);
        const isGenerating10: boolean = Boolean(app.generating10Themes);
        const anyBusy: boolean = isBusy || isGenerating10;
        const activeSource: 'central' | 'edithe_help' | 'chat' = app.editheInteractionSource || 'central';
        const errorMsg: string = app.editheError || '';

        const isPreservedBatch = isSessionUsingPreservedDiv002Batch(session);
        const isDefAccepted = isDefinitiveAcceptanceCompleted(app.state);
        const rechoiceUsed = isRechoiceUsedInWork(app.state);
        const rechoiceInProgress = Boolean(
            session.rechoiceInProgress || app.state.editheLink?.rechoiceInProgress
        );
        const hasThemesBatch =
            Array.isArray(session.generatedThemes10) && session.generatedThemes10.length > 0;
        const isEditheLocked = isDefAccepted || (rechoiceUsed && !rechoiceInProgress && hasThemesBatch);
        const techChatUnlocked = isLateralChatUnlocked(app.state);
        const techBusy: boolean = Boolean(app.techChatBusy);
        const techError: string = app.techChatError || '';
        const techMessages: EditheMessage[] = Array.isArray(session.technicalMessages)
            ? session.technicalMessages
            : [];
        const chatAndInputLocked = anyBusy || isEditheLocked;

        const canGenerate10 =
            !isPreservedBatch &&
            !isEditheLocked &&
            isCourseLengthValid(app.state?.course) &&
            Boolean(session.baseConfirmedByStudent) &&
            !session.pendingVerification?.awaitingConfirmation &&
            Boolean(session.consolidatedBase?.problemaPesquisa?.trim()) &&
            Boolean(session.consolidatedBase?.objetivoGeral?.trim()) &&
            Array.isArray(session.consolidatedBase?.objetivosEspecificos) &&
            session.consolidatedBase.objetivosEspecificos.length > 0 &&
            session.consolidatedBase.objetivosEspecificos.every(o => Boolean(o && o.trim()));

        container.innerHTML = `
            <div class="eh-hub-card">
                <div class="eh-hub-header" style="border-bottom:1px solid #f1f5f9;">
                    <div class="eh-brain-badge"><i class="fas fa-brain"></i></div>
                    <div style="flex:1;">
                        <div class="eh-hub-title">${techChatUnlocked ? 'Assistência Técnica · EDITHE' : 'Chat Lateral · EDITHE'}</div>
                        <div class="eh-hub-status">
                            <span class="eh-dot ${techChatUnlocked ? 'online' : 'paused'}"></span>
                            ${techChatUnlocked
                                ? 'Desbloqueado pós-sumário · Auditoria DEFERIDA'
                                : `Bloqueado na criação do sumário · Passo ${escapeHtml(session.currentStep)}`}
                        </div>
                    </div>
                </div>

                ${activeRightTab === 'suporte' ? (
                    !techChatUnlocked ? `
                        <div class="eh-chat-feed" id="eh-chat-feed">
                            <div id="eh-lateral-chat-locked-notice" class="eh-locked-chat-card" role="status">
                                <div style="font-weight:900; margin-bottom:6px;">
                                    <i class="fas fa-lock"></i> Chat lateral bloqueado durante a criação do sumário
                                </div>
                                <p style="margin:0 0 8px 0;">${escapeHtml(LATERAL_CHAT_LOCKED_MESSAGE)}</p>
                                <p style="margin:0; font-size:0.77rem;">
                                    Durante esta etapa, a aba <strong>Auditoria</strong> permanece acessível e todas as dúvidas, pedidos de ajuda e envios de citação/material (Passo H) acontecem diretamente na <strong>área central da EDITHE</strong> ao lado do card da etapa.
                                </p>
                            </div>
                        </div>

                        <div class="eh-input-bar">
                            <button type="button" id="eh-btn-attach" class="eh-attach-btn" title="Envio de citação/material concentrado na área central da EDITHE" disabled>
                                <i class="fas fa-paperclip"></i>
                            </button>
                            <input
                                type="text"
                                id="edithe-chat-input"
                                class="eh-chat-input"
                                value=""
                                placeholder="Chat lateral bloqueado até sumário + auditoria aprovada"
                                disabled
                            />
                            <button type="button" id="eh-btn-send" class="eh-send-btn" disabled title="${escapeHtml(LATERAL_CHAT_LOCKED_MESSAGE)}">
                                <i class="fas fa-lock"></i>
                            </button>
                        </div>
                    ` : `
                        <div id="eh-tech-support-notice" style="margin:10px 12px 0 12px; padding:9px 11px; border-radius:9px; background:#ecfdf5; border:1px solid #86efac; color:#065f46; font-size:0.74rem; font-weight:800; line-height:1.4;">
                            <i class="fas fa-shield-check"></i> ${escapeHtml(LATERAL_CHAT_TECH_SUPPORT_NOTICE)}
                        </div>
                        <div class="eh-chat-feed" id="eh-chat-feed">
                            ${techMessages.length === 0 ? `
                                <div class="eh-msg eh-msg-bot">
                                    <div class="eh-msg-author">EDITHE · ASSISTÊNCIA TÉCNICA</div>
                                    <div class="eh-msg-text">Sumário gerado e auditoria aprovada! Posso ajudar com dúvidas técnicas de redação acadêmica, normas ABNT e desenvolvimento dos capítulos, respeitando integralmente a base confirmada.</div>
                                </div>
                            ` : techMessages.map(m => {
                                const isEdithe = m.role === 'edithe';
                                return `
                                    <div class="eh-msg ${isEdithe ? 'eh-msg-bot' : 'eh-msg-user'}">
                                        <div class="eh-msg-author">${isEdithe ? 'EDITHE · TÉCNICO' : 'VOCÊ'} <span style="opacity:0.6; font-weight:500;">${escapeHtml(m.timestamp)}</span></div>
                                        <div class="eh-msg-text" style="white-space:pre-wrap;">${formatStructuredListHtml(m.text)}</div>
                                    </div>
                                `;
                            }).join('')}

                            ${techBusy ? renderLoadingFeedback(false, 'chat') : ''}

                            ${techError ? `
                                <div class="eh-error-banner">
                                    <i class="fas fa-triangle-exclamation"></i> ${escapeHtml(techError)}
                                </div>
                            ` : ''}
                        </div>

                        <div class="eh-input-bar">
                            <input
                                type="text"
                                id="edithe-chat-input"
                                class="eh-chat-input"
                                placeholder="Tire uma dúvida técnica ou de norma ABNT..."
                                ${techBusy ? 'disabled' : ''}
                            />
                            <button type="button" id="eh-btn-send" class="eh-send-btn" ${techBusy ? 'disabled' : ''}>
                                <i class="fas ${techBusy ? 'fa-spinner fa-spin' : 'fa-paper-plane'}"></i>
                            </button>
                        </div>
                    `
                ) : `
                    <div class="eh-actions-list">
                        <button type="button" class="eh-action-card" id="eh-act-material" ${chatAndInputLocked ? 'disabled' : ''}>
                            <i class="fas fa-file-lines eh-act-icon"></i>
                            <div>
                                <div class="eh-act-title">Enviar Material Complementar</div>
                                <div class="eh-act-desc">Anexe citação, orientação do professor, trecho ou imagem na área central da EDITHE (Passo H).</div>
                            </div>
                        </button>

                        <button type="button" class="eh-action-card highlight" id="eh-act-load-preserved-v6" ${(anyBusy || isDefAccepted) ? 'disabled' : ''}>
                            <i class="fas fa-box-archive eh-act-icon"></i>
                            <div>
                                <div class="eh-act-title">Conferir Lote Real Preservado (DIV-002 v6)</div>
                                <div class="eh-act-desc">Disponibiliza as 10 opções já geradas em ${escapeHtml(DIV002_PRESERVED_ARTIFACT_PATH)} sem novas chamadas à IA.</div>
                            </div>
                        </button>

                        <button type="button" class="eh-action-card ${canGenerate10 ? 'highlight' : ''}" id="eh-act-gen10" ${(!canGenerate10 || anyBusy) ? 'disabled' : ''}>
                            <i class="fas ${(isPreservedBatch || isEditheLocked) ? 'fa-lock' : 'fa-layer-group'} eh-act-icon"></i>
                            <div>
                                <div class="eh-act-title">${isDefAccepted ? 'Geração Bloqueada (Base Confirmada)' : (isPreservedBatch ? 'Regeneração Bloqueada (Lote Preservado)' : (isEditheLocked ? 'Recriação Bloqueada (Reescolha Utilizada)' : 'Gerar 10 Opções de Pesquisa'))}</div>
                                <div class="eh-act-desc">${isDefAccepted ? DEFINITIVE_ACCEPTANCE_LOCKED_MESSAGE : (isPreservedBatch ? 'Protegido para manter intactas as 10 opções reais sem chamadas à IA.' : (isEditheLocked ? RECHOICE_USED_MESSAGE : 'Desenvolve 10 opções de pesquisa coerentes a partir do Tema-E confirmado, preservando a base original.'))}</div>
                            </div>
                        </button>

                        <button type="button" class="eh-action-card" id="eh-act-pause" ${isBusy ? 'disabled' : ''}>
                            <i class="fas fa-pause-circle eh-act-icon"></i>
                            <div>
                                <div class="eh-act-title">Pausar Teste (PAUSAR TESTE)</div>
                                <div class="eh-act-desc">Exibe ponto atual, dados informados, propostas, confirmações e pendências.</div>
                            </div>
                        </button>

                        <button type="button" class="eh-action-card" id="eh-act-resume" ${isBusy ? 'disabled' : ''}>
                            <i class="fas fa-play-circle eh-act-icon"></i>
                            <div>
                                <div class="eh-act-title">Retomar Teste (RETOMAR TESTE)</div>
                                <div class="eh-act-desc">Retorna ao papel da Edithe exatamente do ponto pausado.</div>
                            </div>
                        </button>

                        <button type="button" class="eh-action-card danger" id="eh-act-reset" ${isBusy ? 'disabled' : ''}>
                            <i class="fas fa-rotate-left eh-act-icon"></i>
                            <div>
                                <div class="eh-act-title">Reiniciar Teste (REINICIAR TESTE)</div>
                                <div class="eh-act-desc">Descarta os dados da simulação atual da Edithe e recomeça do zero.</div>
                            </div>
                        </button>

                        <button type="button" class="eh-action-card" id="eh-act-exit-blur" ${isBusy ? 'disabled' : ''}>
                            <i class="fas fa-eye eh-act-icon"></i>
                            <div>
                                <div class="eh-act-title">Desativar Blur (Tela Normal)</div>
                                <div class="eh-act-desc">Restaura a nitidez em todas as colunas da tela inicial.</div>
                            </div>
                        </button>
                    </div>
                `}
            </div>
        `;

        const feed = document.getElementById('eh-chat-feed');
        if (feed) {
            feed.scrollTop = feed.scrollHeight;
        }

        const chatInp = document.getElementById('edithe-chat-input') as HTMLInputElement | null;
        const btnSend = document.getElementById('eh-btn-send');
        const triggerTechChatSend = () => {
            if (!techChatUnlocked || !chatInp || techBusy) return;
            const val = chatInp.value.trim();
            if (!val) return;
            if (typeof app.handleTechnicalChatMessage === 'function') {
                app.handleTechnicalChatMessage(val);
            }
        };

        if (chatInp && techChatUnlocked) {
            chatInp.onkeydown = (e: KeyboardEvent) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    triggerTechChatSend();
                }
            };
            if (focusInput && !techBusy) {
                setTimeout(() => chatInp.focus(), 45);
            }
        }
        if (btnSend && techChatUnlocked) {
            btnSend.onclick = triggerTechChatSend;
        }

        // Botões da aba Ações
        const actMat = document.getElementById('eh-act-material');
        if (actMat) {
            actMat.onclick = () => {
                if (typeof app.openCentralMaterialDrawer === 'function') {
                    app.openCentralMaterialDrawer();
                } else {
                    app.editheInteractionSource = 'edithe_help';
                    app.showMaterialBox = true;
                    app.centerMode = 'edithe';
                    app.setFocusPhase('edithe_active');
                }
            };
        }
        const actLoadPreserved = document.getElementById('eh-act-load-preserved-v6');
        if (actLoadPreserved) {
            actLoadPreserved.onclick = () => {
                if (typeof app.loadPreservedDiv002V6Batch === 'function') {
                    app.loadPreservedDiv002V6Batch();
                }
            };
        }
        const actGen10 = document.getElementById('eh-act-gen10');
        if (actGen10) {
            actGen10.onclick = () => {
                if (isSessionUsingPreservedDiv002Batch(app.state?.editheSession)) return;
                app.handleGenerate10ThemesFromEdithe('central');
            };
        }
        const actPause = document.getElementById('eh-act-pause');
        if (actPause) {
            actPause.onclick = () => {
                app.editheInteractionSource = 'edithe_help';
                app.handleEditheMessage('PAUSAR TESTE', undefined, false, 'edithe_help');
            };
        }
        const actResume = document.getElementById('eh-act-resume');
        if (actResume) {
            actResume.onclick = () => {
                app.editheInteractionSource = 'edithe_help';
                app.handleEditheMessage('RETOMAR TESTE', undefined, false, 'edithe_help');
            };
        }
        const actReset = document.getElementById('eh-act-reset');
        if (actReset) {
            actReset.onclick = () => {
                app.resetEditheSession();
            };
        }
        const actExitBlur = document.getElementById('eh-act-exit-blur');
        if (actExitBlur) {
            actExitBlur.onclick = () => {
                app.setFocusPhase('normal');
            };
        }
    },

    renderEditorTechnicalChat(app: any) {
        const container = document.getElementById('ed-tech-chat-container');
        if (!container) return;

        const session: EditheSessionState = app.state.editheSession;
        const isDemo = Boolean(app.demoMode);
        const paidWorkDone = typeof app.isPaidAutonomousWorkCompleted === 'function' ? app.isPaidAutonomousWorkCompleted() : true;
        const paidFinalized = Boolean(!isDemo && app.state?.paidWorkFinalizedSaved);
        const unlocked = !isDemo && paidWorkDone && !paidFinalized && isLateralChatUnlocked(app.state);
        const techBusy: boolean = Boolean(app.techChatBusy);
        const techError: string = app.techChatError || '';
        const techMessages: EditheMessage[] = Array.isArray(session?.technicalMessages)
            ? session.technicalMessages
            : [];

        if (!unlocked) {
            const lockTitle = isDemo
                ? 'Edithe IA desativada no Modo Teste (0 API)'
                : !paidWorkDone
                ? 'Aguardando conclusão integral pelos Agentes (Fase 3)'
                : paidFinalized
                ? 'Edithe encerrada após salvamento para impressão'
                : 'Assistência técnica bloqueada';
            const lockDesc = isDemo
                ? 'No Modo Teste gratuito (0 tokens), o chat com IA fica bloqueado, mas você pode editar textos, salvar e exportar PDF/DOCX normalmente.'
                : !paidWorkDone
                ? 'No pacote completo, o trabalho permanece bloqueado até os agentes escritores concluírem 100% da redação na Fase 3 e entregarem à Edithe.'
                : paidFinalized
                ? 'Seu trabalho completo já foi salvo e a impressão PDF/DOCX está liberada. As chamadas à Edithe IA foram encerradas para preservar o texto final.'
                : LATERAL_CHAT_LOCKED_MESSAGE;
            container.innerHTML = `
                <div class="eh-chat-feed" id="ed-tech-chat-feed">
                    <div id="ed-tech-chat-locked-notice" class="eh-locked-chat-card" role="status">
                        <div style="font-weight:900; margin-bottom:6px;">
                            <i class="fas fa-lock"></i> ${escapeHtml(lockTitle)}
                        </div>
                        <p style="margin:0;">${escapeHtml(lockDesc)}</p>
                    </div>
                </div>
                <div class="eh-input-bar">
                    <input type="text" id="ed-tech-chat-input" class="eh-chat-input" placeholder="${escapeHtml(lockTitle)}" disabled />
                    <button type="button" id="ed-tech-chat-send" class="eh-send-btn" disabled><i class="fas fa-lock"></i></button>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div style="margin:10px 12px 0 12px; padding:9px 11px; border-radius:9px; background:#ecfdf5; border:1px solid #86efac; color:#065f46; font-size:0.74rem; font-weight:800; line-height:1.4;">
                <i class="fas fa-shield-check"></i> ${escapeHtml(LATERAL_CHAT_TECH_SUPPORT_NOTICE)}
            </div>
            <div class="eh-chat-feed" id="ed-tech-chat-feed">
                ${techMessages.length === 0 ? `
                    <div class="eh-msg eh-msg-bot">
                        <div class="eh-msg-author">EDITHE · ASSISTÊNCIA TÉCNICA NO EDITOR</div>
                        <div class="eh-msg-text">Estou disponível nesta coluna para assistência técnica (estrutura dos capítulos, coesão, citações e normas ABNT NBR 14724 / NBR 6023), mantendo intacta a base da Fase I já confirmada definitivamente.</div>
                    </div>
                ` : techMessages.map(m => {
                    const isEdithe = m.role === 'edithe';
                    return `
                        <div class="eh-msg ${isEdithe ? 'eh-msg-bot' : 'eh-msg-user'}">
                            <div class="eh-msg-author">${isEdithe ? 'EDITHE · TÉCNICO' : 'VOCÊ'} <span style="opacity:0.6; font-weight:500;">${escapeHtml(m.timestamp)}</span></div>
                            <div class="eh-msg-text" style="white-space:pre-wrap;">${formatStructuredListHtml(m.text)}</div>
                        </div>
                    `;
                }).join('')}

                ${techBusy ? renderLoadingFeedback(false, 'chat') : ''}
                ${techError ? `
                    <div class="eh-error-banner">
                        <i class="fas fa-triangle-exclamation"></i> ${escapeHtml(techError)}
                    </div>
                ` : ''}
            </div>
            <div class="eh-input-bar">
                <input type="text" id="ed-tech-chat-input" class="eh-chat-input" placeholder="Dúvida técnica sobre esta seção ou normas ABNT..." ${techBusy ? 'disabled' : ''} />
                <button type="button" id="ed-tech-chat-send" class="eh-send-btn" ${techBusy ? 'disabled' : ''}>
                    <i class="fas ${techBusy ? 'fa-spinner fa-spin' : 'fa-paper-plane'}"></i>
                </button>
            </div>
        `;

        const feed = document.getElementById('ed-tech-chat-feed');
        if (feed) feed.scrollTop = feed.scrollHeight;

        const inp = document.getElementById('ed-tech-chat-input') as HTMLInputElement | null;
        const btn = document.getElementById('ed-tech-chat-send');
        const submit = () => {
            if (!inp || techBusy) return;
            const val = inp.value.trim();
            if (!val) return;
            if (typeof app.handleTechnicalChatMessage === 'function') {
                app.handleTechnicalChatMessage(val);
            }
        };
        if (inp) {
            inp.onkeydown = (e: KeyboardEvent) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    submit();
                }
            };
        }
        if (btn) btn.onclick = submit;
    },

    renderCentralJourney(app: any) {
        const previewEl = app.els.preview as HTMLElement | null;
        if (!previewEl) return;

        const session: EditheSessionState = app.state.editheSession;
        const isBusy: boolean = Boolean(app.editheBusy);
        const isGenerating10: boolean = Boolean(app.generating10Themes);
        const anyBusy: boolean = isBusy || isGenerating10;
        const activeSource: 'central' | 'edithe_help' | 'chat' = app.editheInteractionSource || 'central';
        const showCentralLoading: boolean = anyBusy && activeSource === 'central';
        const showHelpLoading: boolean = anyBusy && activeSource === 'edithe_help';
        const errorMsg: string = app.editheError || '';
        const pendingAtt: EditheAttachment | null = app.pendingAttachment || null;
        const showMaterialBox: boolean = Boolean(app.showMaterialBox);
        const hasSumario = Boolean(app.state.sumario);
        const phase: string = app.focusPhase || 'normal';

        // Regras de Blur interno na Coluna Central conforme onde está a ação imediata
        const isPicking10 = phase === 'edithe_pick_10' && session.generatedThemes10.length > 0;
        const isReviewStep = session.currentStep === 'I' || session.currentStep === 'CONFIRMED';

        const questionCardBlurClass = isPicking10 ? 'is-blurred' : (phase === 'edithe_active' ? 'is-spotlight' : '');
        const themes10CardBlurClass = isPicking10 ? 'is-spotlight' : '';
        const recordsCardBlurClass =
            isPicking10
                ? 'is-blurred'
                : (phase === 'edithe_active' && !isReviewStep && !app.peekRecords)
                ? 'is-blurred'
                : (phase === 'edithe_active' && isReviewStep ? 'is-spotlight' : '');

        const stepsOrder = [
            { key: 'A', label: 'Contexto' },
            { key: 'B', label: 'Partida' },
            { key: 'C', label: 'Condições' },
            { key: 'D', label: 'Recorte' },
            { key: 'E', label: 'Problema' },
            { key: 'F', label: 'Objetivos' },
            { key: 'I', label: 'Revisão' }
        ];

        const mapStepIdx = (s: string) => {
            if (s === 'A') return 0;
            if (s === 'B') return 1;
            if (s === 'C') return 2;
            if (s === 'D' || s === 'H') return 3;
            if (s === 'E') return 4;
            if (s === 'F' || s === 'G') return 5;
            return 6;
        };
        const activeIdx = mapStepIdx(session.currentStep);

        const confirmedBaseProblem =
            typeof session.consolidatedBase?.problemaPesquisa === 'string' &&
            session.consolidatedBase.problemaPesquisa.length > 0
                ? session.consolidatedBase.problemaPesquisa
                : '';
        const originTemaETitle =
            typeof session.consolidatedBase?.temaDelimitado === 'string' &&
            session.consolidatedBase.temaDelimitado.trim().length > 0
                ? session.consolidatedBase.temaDelimitado.trim()
                : '';
        const originTemaEObjGeral =
            typeof session.consolidatedBase?.objetivoGeral === 'string' &&
            session.consolidatedBase.objetivoGeral.trim().length > 0
                ? session.consolidatedBase.objetivoGeral.trim()
                : '';

        const isPreservedBatch = isSessionUsingPreservedDiv002Batch(session);
        const isDefAccepted = isDefinitiveAcceptanceCompleted(app.state);
        const rechoiceUsed = isRechoiceUsedInWork(app.state);
        const rechoiceInProgress = Boolean(
            session.rechoiceInProgress || app.state.editheLink?.rechoiceInProgress
        );
        const hasThemesBatch =
            Array.isArray(session.generatedThemes10) && session.generatedThemes10.length > 0;
        const isEditheLocked = isDefAccepted || (rechoiceUsed && !rechoiceInProgress && hasThemesBatch);
        const centralLocked = anyBusy || isEditheLocked;

        const auditByOptionId = new Map<string, string>();
        if (Array.isArray(session.generatedThemes10Audit?.approvedDetails)) {
            for (const detail of session.generatedThemes10Audit!.approvedDetails) {
                if (detail?.optionId && detail?.motivo) {
                    auditByOptionId.set(detail.optionId, detail.motivo);
                }
            }
        }
        const handoffDemo =
            session.generatedThemes10.length > 0 && session.consolidatedBase
                ? buildDiv002EngineHandoffDemonstration(app.state)
                : null;

        const handoffDemoHtml = handoffDemo ? (() => {
            if (handoffDemo.stage === 'OPCAO_CONFIRMADA_PRONTA_PARA_MOTOR' && handoffDemo.confirmedOption && handoffDemo.matrizEntregueAoMotor && handoffDemo.rastreabilidadeMotor) {
                const cOpt = handoffDemo.confirmedOption;
                const mat = handoffDemo.matrizEntregueAoMotor;
                const rast = handoffDemo.rastreabilidadeMotor;
                const prec = handoffDemo.precisionObservation;
                return `
                    <div id="eh-div002-handoff-demo" style="background:#f0fdf4; border:2px solid #16a34a; border-radius:12px; padding:14px 16px; margin-bottom:18px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                            <div>
                                <span style="background:#166534; color:#fff; font-size:0.68rem; font-weight:900; padding:3px 9px; border-radius:6px; letter-spacing:0.03em;">
                                    <i class="fas fa-diagram-next"></i> BASE EFETIVA CONFIRMADA PARA O MOTOR · ${escapeHtml(cOpt.id)}
                                </span>
                                <span style="font-size:0.72rem; font-weight:800; color:#166534; margin-left:6px;">
                                    Modo: ${escapeHtml(handoffDemo.pipelineMode)} · 0 chamadas à IA na entrega
                                </span>
                            </div>
                            <button type="button" id="eh-btn-open-div002-errors" class="ws-btn-ui" style="background:#0f172a; color:#fff; font-size:0.72rem; padding:6px 11px;">
                                <i class="fas fa-clipboard-list"></i> Ver Conferência na DIV-002 (Aceite Pendente)
                            </button>
                        </div>

                        ${prec ? `
                            <div style="background:#fffbeb; border:1px solid #f59e0b; border-left:4px solid #d97706; border-radius:8px; padding:9px 12px; margin-bottom:12px; font-size:0.76rem; color:#78350f;">
                                <div style="font-weight:900; margin-bottom:3px;"><i class="fas fa-magnifying-glass-chart"></i> ${escapeHtml(prec.badgeLabel)} (mantida na conferência sem edição silenciosa)</div>
                                <div>${escapeHtml(prec.summary)}</div>
                            </div>
                        ` : ''}

                        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:12px;">
                            <div style="background:#ffffff; border:1px solid #cbd5e1; border-left:4px solid #0f172a; border-radius:9px; padding:11px 13px;">
                                <div style="font-size:0.7rem; font-weight:900; text-transform:uppercase; color:#0f172a; margin-bottom:6px;">
                                    1. Origem Preservada Intacta · Tema-E (consolidatedBase)
                                </div>
                                <div style="font-size:0.78rem; color:#1e293b; margin-bottom:4px;"><strong>Tema-E:</strong> ${escapeHtml(handoffDemo.temaEOriginal.temaDelimitado)}</div>
                                <div style="font-size:0.76rem; color:#334155; margin-bottom:4px;"><strong>Problema original:</strong> ${escapeHtml(handoffDemo.temaEOriginal.problemaPesquisa)}</div>
                                <div style="font-size:0.76rem; color:#334155; margin-bottom:4px;"><strong>Objetivo geral original:</strong> ${escapeHtml(handoffDemo.temaEOriginal.objetivoGeral)}</div>
                                <div style="font-size:0.74rem; color:#475569; margin-bottom:6px;">
                                    <strong>Objetivos específicos originais (${handoffDemo.temaEOriginal.objetivosEspecificos.length}):</strong>
                                    <ol style="margin:3px 0 0; padding-left:17px;">
                                        ${handoffDemo.temaEOriginal.objetivosEspecificos.map(o => `<li>${escapeHtml(o)}</li>`).join('')}
                                    </ol>
                                </div>
                                <div style="font-size:0.69rem; font-family:'JetBrains Mono', monospace; color:${handoffDemo.temaEPreservedIntact ? '#166534' : '#b91c1c'}; background:#f8fafc; padding:5px 7px; border-radius:6px; word-break:break-all;">
                                    Tema-E inalterado: ${handoffDemo.temaEPreservedIntact ? 'SIM (verificado)' : 'DIVERGENTE'} · ${escapeHtml(handoffDemo.temaEFingerprintAtual.slice(0, 26))}...
                                </div>
                            </div>

                            <div style="background:#ffffff; border:1px solid #86efac; border-left:4px solid #16a34a; border-radius:9px; padding:11px 13px;">
                                <div style="font-size:0.7rem; font-weight:900; text-transform:uppercase; color:#166534; margin-bottom:6px;">
                                    2. Base que Segue ao Motor (MatrizMetodologica · 1:1 Literal)
                                </div>
                                <div style="font-size:0.78rem; color:#0f172a; margin-bottom:4px;"><strong>matriz.tema (${escapeHtml(cOpt.id)}):</strong> ${escapeHtml(mat.tema)}</div>
                                <div style="font-size:0.76rem; color:#1e293b; margin-bottom:4px;"><strong>matriz.problema:</strong> ${escapeHtml(mat.problema)}</div>
                                <div style="font-size:0.76rem; color:#1e293b; margin-bottom:4px;"><strong>matriz.objetivo_geral:</strong> ${escapeHtml(mat.objetivo_geral)}</div>
                                <div style="font-size:0.74rem; color:#334155; margin-bottom:6px;">
                                    <strong>matriz.objetivos_especificos (${mat.objetivos_especificos.length}):</strong>
                                    <ol style="margin:3px 0 0; padding-left:17px;">
                                        ${mat.objetivos_especificos.map(o => `<li>${escapeHtml(o)}</li>`).join('')}
                                    </ol>
                                </div>
                                <div style="font-size:0.69rem; font-family:'JetBrains Mono', monospace; color:#166534; background:#f0fdf4; padding:5px 7px; border-radius:6px; word-break:break-all;">
                                    origem=${escapeHtml(rast.origem)} · generateMatrizAiCalls=${handoffDemo.aiCallsDuringConference} · ${escapeHtml((rast.confirmedOptionFingerprint || '').slice(0, 28))}...
                                </div>
                            </div>
                        </div>

                        <div style="margin-top:10px; font-size:0.74rem; color:#166534; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                            <span><i class="fas fa-check-circle"></i> Conferência registrada em <strong>Configurações → Gerenciamento de Erros (DIV-002)</strong> mantendo situação <strong>Aguardando validação</strong> e <strong>Aceite pendente</strong>.</span>
                            ${!isDefAccepted ? `
                                <button type="button" id="eh-btn-clear-selection-demo" class="ws-btn-ui" style="background:#ffffff; color:#334155; border:1px solid #cbd5e1; font-size:0.71rem; padding:4px 10px;">
                                    <i class="fas fa-rotate-left"></i> Examinar outra opção do mesmo lote
                                </button>
                            ` : ''}
                        </div>
                    </div>
                `;
            }

            if (handoffDemo.stage === 'SELECAO_PROVISORIA_BLOQUEADA' && handoffDemo.provisionalOption) {
                const pOpt = handoffDemo.provisionalOption;
                const prec = handoffDemo.precisionObservation;
                return `
                    <div id="eh-div002-handoff-demo" style="background:#fffbeb; border:1.5px solid #f59e0b; border-radius:12px; padding:13px 15px; margin-bottom:18px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                            <div>
                                <span style="background:#d97706; color:#fff; font-size:0.68rem; font-weight:900; padding:3px 9px; border-radius:6px;">
                                    <i class="fas fa-magnifying-glass"></i> EM EXAME PROVISÓRIO · ${escapeHtml(pOpt.id)}
                                </span>
                                <span style="font-size:0.74rem; font-weight:800; color:#92400e; margin-left:6px;">
                                    Motor bloqueado (${escapeHtml(handoffDemo.pendingReasons.join(', ') || 'OPCAO_NAO_CONFIRMADA')}) · Tema-E intacto
                                </span>
                            </div>
                            <span style="font-size:0.72rem; font-weight:800; color:#92400e;">
                                <i class="fas fa-arrow-down"></i> Revise e confirme no quadro abaixo
                            </span>
                        </div>
                        <div style="font-size:0.78rem; color:#78350f; margin-top:7px;">
                            A seleção destaca <strong>${escapeHtml(pOpt.id)} — ${escapeHtml(pOpt.titulo)}</strong> no Módulo II apenas para revisão integral: ela <strong>não altera o Tema-E original</strong> e <strong>não libera Processar Estrutura</strong> antes da leitura declarada e da confirmação definitiva no quadro único abaixo.
                        </div>
                        ${prec ? `
                            <div style="margin-top:7px; padding:7px 10px; background:#fef3c7; border-left:3px solid #b45309; border-radius:6px; font-size:0.75rem; color:#78350f;">
                                <strong>${escapeHtml(prec.badgeLabel)}:</strong> ${escapeHtml(prec.summary)}
                            </div>
                        ` : ''}
                    </div>
                `;
            }

            return `
                <div id="eh-div002-handoff-demo" style="background:#f8fafc; border:1px dashed #94a3b8; border-radius:10px; padding:11px 14px; margin-bottom:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                    <div style="font-size:0.77rem; color:#334155;">
                        <i class="fas fa-shield-halved" style="color:#0f172a;"></i>
                        <strong>Demonstração da Base do Motor:</strong> nenhuma opção confirmada ainda (bloqueio ativo: <code>OPCAO_NAO_CONFIRMADA</code>). Selecione uma opção para revisar os quatro elementos no quadro único e concluir a confirmação definitiva.
                    </div>
                    ${isPreservedBatch ? `
                        <button type="button" id="eh-btn-open-div002-errors" class="ws-btn-ui" style="background:#e2e8f0; color:#0f172a; font-size:0.71rem; padding:5px 10px;">
                            <i class="fas fa-clipboard-check"></i> DIV-002 · Aceite Pendente
                        </button>
                    ` : ''}
                </div>
            `;
        })() : '';

        const rechoiceStatusMessage = isDefAccepted
            ? DEFINITIVE_ACCEPTANCE_LOCKED_MESSAGE
            : (rechoiceUsed ? RECHOICE_USED_MESSAGE : RECHOICE_AVAILABLE_MESSAGE);
        const rechoiceBannerModifier = isDefAccepted
            ? 'eh-rechoice-banner--locked'
            : (rechoiceUsed ? 'eh-rechoice-banner--used' : 'eh-rechoice-banner--available');
        const rechoiceDisabled = isDefAccepted || rechoiceUsed || isPreservedBatch || anyBusy;
        const rechoiceBtnLabel = isDefAccepted
            ? 'Retorno bloqueado (Base confirmada)'
            : (rechoiceUsed ? 'Reescolha única já utilizada' : 'Voltar à Edithe (1 reescolha)');

        const activeSelectedReviewId =
            session.confirmedOptionFrom10?.optionId ||
            session.provisionalOptionId ||
            app.state.editheLink?.provisionalOptionId ||
            null;
        const selectedReviewOpt = activeSelectedReviewId
            ? session.generatedThemes10.find(o => (o.id || '') === activeSelectedReviewId) || null
            : null;
        const isReviewDeclChecked = Boolean(
            isDefAccepted ||
            (selectedReviewOpt &&
                session.definitiveAcceptance?.optionId === selectedReviewOpt.id &&
                session.definitiveAcceptance?.declarationChecked)
        );
        const reviewConfirmedTitle =
            selectedReviewOpt?.titulo || session.confirmedOptionFrom10?.titulo || '';
        const reviewConfirmedProblem =
            selectedReviewOpt?.problema ||
            session.confirmedOptionFrom10?.problema ||
            confirmedBaseProblem;
        const reviewConfirmedObjGeral =
            selectedReviewOpt?.objetivoGeral ||
            session.confirmedOptionFrom10?.objetivoGeral ||
            '';
        const reviewConfirmedSpecifics = Array.isArray(selectedReviewOpt?.objetivosEspecificos)
            ? selectedReviewOpt!.objetivosEspecificos
            : (Array.isArray(session.confirmedOptionFrom10?.objetivosEspecificos)
                ? session.confirmedOptionFrom10!.objetivosEspecificos
                : []);

        const themes10Html = session.generatedThemes10.length > 0 ? `
            <div id="eh-themes10-card" class="eh-central-card focus-zone ${themes10CardBlurClass}" style="border-color:#d97706; margin-top:24px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
                    <div style="flex:1;">
                        <span class="eh-pill eh-pill-gold">${isPreservedBatch ? 'CONFERÊNCIA DO LOTE REAL PRESERVADO · 0 NOVAS CHAMADAS À IA' : (isDefAccepted ? 'BASE CONFIRMADA DEFINITIVAMENTE · SOMENTE LEITURA' : 'AÇÃO ATUAL · SELEÇÃO, REVISÃO INTEGRAL E ACEITE DEFINITIVO')}</span>
                        <h3 style="font-size:1.25rem; font-weight:900; color:#0f172a; margin-top:8px;">
                            ${isDefAccepted ? 'Opção de Pesquisa Confirmada Definitivamente' : 'Escolha e Revise Integralmente 1 Opção de Pesquisa'}
                        </h3>
                        <p style="font-size:0.85rem; color:#475569; margin-top:4px;">
                            ${isDefAccepted
                                ? 'Sua base foi confirmada definitivamente e fixada para gerar o Sumário. Alterações, trocas ou retorno pela EDITHE permanecem bloqueados.'
                                : 'Você pode comparar e alternar entre as opções já geradas neste lote sem consumir sua oportunidade de reescolha. Ao definir sua escolha, revise todos os elementos no quadro único abaixo antes da confirmação definitiva.'}
                        </p>
                    </div>
                    <button type="button" id="eh-back-to-chat-from-10" class="ws-btn-ui" ${rechoiceDisabled ? 'disabled' : ''} style="background:${rechoiceDisabled ? '#e2e8f0' : '#f1f5f9'}; color:${rechoiceDisabled ? '#64748b' : '#1e293b'}; cursor:${rechoiceDisabled ? 'not-allowed' : 'pointer'};">
                        <i class="fas ${rechoiceDisabled ? 'fa-lock' : 'fa-rotate-left'}"></i> ${escapeHtml(rechoiceBtnLabel)}
                    </button>
                </div>

                <div id="eh-rechoice-status-banner" class="eh-rechoice-banner ${rechoiceBannerModifier}">
                    <span><i class="fas ${isDefAccepted ? 'fa-lock' : (rechoiceUsed ? 'fa-circle-exclamation' : 'fa-clock-rotate-left')}"></i> ${escapeHtml(rechoiceStatusMessage)}</span>
                </div>

                ${isPreservedBatch ? `
                    <div id="eh-preserved-v6-banner" style="background:#eff6ff; border:1px solid #93c5fd; border-left:4px solid #1d4ed8; border-radius:10px; padding:11px 14px; margin-bottom:14px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:5px;">
                            <span style="font-size:0.71rem; font-weight:900; text-transform:uppercase; color:#1e3a8a; letter-spacing:0.03em;">
                                <i class="fas fa-lock"></i> Execução Real Preservada · ${escapeHtml(DIV002_PRESERVED_ARTIFACT_PATH)}
                            </span>
                            <span style="font-size:0.7rem; font-weight:800; color:#1d4ed8;">
                                Modelo original: ${escapeHtml(DIV002_V6_PRESERVED_BATCH.strictModelOnly)} · 2/4 tentativas · 0 reparos · Novas chamadas IA: 0
                            </span>
                        </div>
                        <div style="font-size:0.78rem; color:#1e293b; line-height:1.45;">
                            Lote carregado diretamente das evidências preservadas, com <strong>regeneração bloqueada</strong>. As observações de precisão solicitadas para <strong>OPT-03</strong>, <strong>OPT-08</strong> e <strong>OPT-10</strong> estão sinalizadas nos respectivos cartões abaixo <strong>sem modificar silenciosamente nenhum elemento apresentado</strong>.
                        </div>
                    </div>
                ` : ''}

                ${(originTemaETitle || confirmedBaseProblem) ? `
                    <div id="eh-tema-e-origin-banner" style="background:#f8fafc; border:1px solid #cbd5e1; border-left:4px solid #0f172a; border-radius:10px; padding:12px 14px; margin-bottom:14px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:4px;">
                            <span style="font-size:0.7rem; font-weight:900; text-transform:uppercase; color:#0f172a; letter-spacing:0.03em;">
                                <i class="fas fa-anchor"></i> Origem Preservada · Tema-E Confirmado na EDITHE
                            </span>
                            <span style="font-size:0.68rem; font-weight:700; color:#059669;">
                                Base original preservada sem substituição automática
                            </span>
                        </div>
                        ${originTemaETitle ? `<div style="font-size:0.84rem; font-weight:800; color:#1e293b;"><strong>Tema-E:</strong> ${escapeHtml(originTemaETitle)}</div>` : ''}
                        ${confirmedBaseProblem ? `<div style="font-size:0.78rem; color:#475569; margin-top:3px;"><strong>Problema original (Tema-E):</strong> ${escapeHtml(confirmedBaseProblem)}</div>` : ''}
                        ${originTemaEObjGeral ? `<div style="font-size:0.78rem; color:#475569; margin-top:2px;"><strong>Objetivo geral original (Tema-E):</strong> ${escapeHtml(originTemaEObjGeral)}</div>` : ''}
                    </div>
                ` : ''}

                ${handoffDemoHtml}

                <div style="display:flex; flex-direction:column; gap:12px;">
                    ${session.generatedThemes10.map((t, idx) => {
                        const optId = t.id || `OPT-${String(idx + 1).padStart(2, '0')}`;
                        const isCompleteOption = Boolean(
                            t.id &&
                            t.objetivoGeral &&
                            Array.isArray(t.objetivosEspecificos) &&
                            t.objetivosEspecificos.length > 0 &&
                            t.originBaseFingerprint
                        );
                        const isConfirmed = isCompleteOption
                            ? session.confirmedOptionFrom10?.optionId === optId &&
                              app.state.editheLink?.confirmedOptionId === optId
                            : (session.selectedThemeFrom10 === t.titulo || app.state.theme === t.titulo);
                        const isProvisional = isCompleteOption && session.provisionalOptionId === optId && !isConfirmed;
                        const colonPos = t.titulo.indexOf(':');
                        const hasVerifiedFormatAndLen =
                            colonPos > 0 &&
                            colonPos < t.titulo.length - 1 &&
                            t.titulo.length >= 34 &&
                            t.titulo.length <= 84;
                        const variationDesc = t.descricaoVariacao || t.enfoqueVariacao || '';
                        const displayedProblem = t.problema || confirmedBaseProblem;
                        const specificObjs = Array.isArray(t.objetivosEspecificos) ? t.objetivosEspecificos : [];
                        const preservesOriginal = Boolean(t.preservaElementosOriginais);
                        const auditMotivo = auditByOptionId.get(optId) || '';
                        const belongsToPreservedV6 =
                            isPreservedBatch ||
                            t.originThemesFingerprint === DIV002_V6_PRESERVED_BATCH.themesGenerationFingerprint;
                        const precisionObs = belongsToPreservedV6 ? getDiv002PrecisionObservation(optId) : null;

                        return `
                            <div class="eh-theme10-item ${(isConfirmed || isProvisional) ? 'selected' : ''}" data-option-card-id="${escapeHtml(optId)}" style="${isProvisional ? 'border-color:#d97706; background:#fffbeb;' : (precisionObs && !isConfirmed ? 'border-color:#f59e0b;' : '')}">
                                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap;">
                                    <div style="flex:1; min-width:260px;">
                                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
                                            <span style="background:${idx === 0 ? '#0a192f' : '#e2e8f0'}; color:${idx === 0 ? '#f59e0b' : '#334155'}; font-size:0.68rem; font-weight:900; padding:3px 8px; border-radius:6px;">
                                                ${escapeHtml(optId)} · ${isCompleteOption ? (preservesOriginal ? 'MANTÉM PROBLEMA/OBJETIVOS DO TEMA-E' : 'VARIAÇÃO DE ENFOQUE E ELEMENTOS') : `OPÇÃO #${idx + 1}`}
                                            </span>
                                            <span style="font-size:0.68rem; font-weight:700; color:${hasVerifiedFormatAndLen ? '#059669' : '#b45309'};">
                                                <i class="fas ${hasVerifiedFormatAndLen ? 'fa-check-circle' : 'fa-exclamation-circle'}"></i> ${t.titulo.length} caracteres · ${hasVerifiedFormatAndLen ? 'Formato ":" e extensão (34–84) verificados' : 'Requer revisão de formato ":" ou extensão (34–84)'}
                                            </span>
                                            ${precisionObs ? `
                                                <span data-precision-badge="${escapeHtml(optId)}" style="background:#fef3c7; color:#92400e; border:1px solid #f59e0b; font-size:0.67rem; font-weight:900; padding:2px 8px; border-radius:6px;">
                                                    <i class="fas fa-triangle-exclamation"></i> ${escapeHtml(precisionObs.badgeLabel)}
                                                </span>
                                            ` : ''}
                                            ${isConfirmed ? `
                                                <span style="background:#dcfce7; color:#166534; border:1px solid #86efac; font-size:0.68rem; font-weight:900; padding:2px 8px; border-radius:6px;">
                                                    <i class="fas fa-shield-check"></i> OPÇÃO CONFIRMADA PARA O SUMÁRIO
                                                </span>
                                            ` : (isProvisional ? `
                                                <span style="background:#fef3c7; color:#92400e; border:1px solid #fcd34d; font-size:0.68rem; font-weight:900; padding:2px 8px; border-radius:6px;">
                                                    <i class="fas fa-magnifying-glass"></i> EM EXAME PROVISÓRIO · FALTA CONFIRMAR
                                                </span>
                                            ` : '')}
                                        </div>
                                        <div style="font-size:0.98rem; font-weight:900; color:#0f172a; line-height:1.35;">
                                            ${escapeHtml(t.titulo)}
                                        </div>
                                        ${variationDesc ? `
                                            <div style="font-size:0.8rem; color:#334155; margin-top:6px;">
                                                <strong>Enfoque / Variação a partir do Tema-E:</strong> ${escapeHtml(variationDesc)}
                                            </div>
                                        ` : ''}
                                        ${displayedProblem ? `
                                            <div style="font-size:0.79rem; color:#1e293b; margin-top:5px;">
                                                <strong>Problema de pesquisa:</strong> ${escapeHtml(displayedProblem)}
                                            </div>
                                        ` : ''}
                                        ${t.objetivoGeral ? `
                                            <div style="font-size:0.79rem; color:#1e293b; margin-top:4px;">
                                                <strong>Objetivo geral:</strong> ${escapeHtml(t.objetivoGeral)}
                                            </div>
                                        ` : ''}
                                        ${specificObjs.length > 0 ? `
                                            <div style="font-size:0.77rem; color:#475569; margin-top:5px;">
                                                <strong>Objetivos específicos (${specificObjs.length}):</strong>
                                                <ol style="margin:4px 0 0; padding-left:18px; line-height:1.4;">
                                                    ${specificObjs.map(obj => `<li>${escapeHtml(obj)}</li>`).join('')}
                                                </ol>
                                            </div>
                                        ` : ''}
                                        ${auditMotivo ? `
                                            <div style="font-size:0.74rem; color:#475569; margin-top:6px; padding:6px 10px; background:#f8fafc; border-left:3px solid #64748b; border-radius:6px;">
                                                <strong>Parecer preservado da auditoria:</strong> ${escapeHtml(auditMotivo)}
                                            </div>
                                        ` : ''}
                                        ${precisionObs ? `
                                            <div data-precision-obs-for="${escapeHtml(optId)}" style="margin-top:8px; padding:9px 11px; background:#fffbeb; border:1px solid #fcd34d; border-left:4px solid #d97706; border-radius:8px; font-size:0.75rem; color:#78350f;">
                                                <div style="font-weight:900; margin-bottom:4px;">
                                                    <i class="fas fa-clipboard-check"></i> Observações de Precisão na Revisão (${escapeHtml(optId)})
                                                </div>
                                                <ul style="margin:0; padding-left:18px; line-height:1.42;">
                                                    ${precisionObs.points.map(pt => `<li>${escapeHtml(pt)}</li>`).join('')}
                                                </ul>
                                                <div style="margin-top:5px; font-size:0.7rem; font-style:italic; color:#92400e;">
                                                    ${escapeHtml(precisionObs.nonModificationNote)}
                                                </div>
                                            </div>
                                        ` : ''}
                                    </div>
                                    ${isCompleteOption ? `
                                        <div style="display:flex; flex-direction:column; gap:6px; align-self:center; min-width:190px;">
                                            <button type="button" class="ws-btn-ui eh-select-provisional-btn" data-option-id="${escapeHtml(optId)}" data-theme-idx="${idx}" ${(anyBusy || isDefAccepted) ? 'disabled' : ''} style="background:${isConfirmed ? '#dcfce7' : (isProvisional ? '#f59e0b' : '#f1f5f9')}; color:${isConfirmed ? '#166534' : (isProvisional ? '#0f172a' : '#1e293b')}; font-size:0.74rem; white-space:nowrap; ${(anyBusy || isDefAccepted) ? 'opacity:0.7; cursor:not-allowed;' : ''}">
                                                <i class="fas ${isConfirmed ? 'fa-lock' : (isProvisional ? 'fa-eye' : 'fa-magnifying-glass')}"></i>
                                                ${isConfirmed ? 'BASE CONFIRMADA' : (isDefAccepted ? 'TROCA BLOQUEADA' : (isProvisional ? 'SELECIONADA PARA REVISÃO' : 'SELECIONAR PARA REVISÃO'))}
                                            </button>
                                        </div>
                                    ` : `
                                        <button type="button" class="ws-btn-ui ${isConfirmed ? 'btn-success' : 'btn-info'} eh-pick-theme-btn" data-theme-idx="${idx}" ${(anyBusy || isDefAccepted) ? 'disabled' : ''} style="align-self:center; white-space:nowrap;">
                                            <i class="fas ${isConfirmed ? 'fa-check-double' : 'fa-arrow-right'}"></i>
                                            ${isConfirmed ? 'TEMA SELECIONADO' : 'ESCOLHER ESTE TEMA'}
                                        </button>
                                    `}
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>

                ${(selectedReviewOpt || (isDefAccepted && session.confirmedOptionFrom10)) ? `
                    <div id="eh-definitive-review-box" class="eh-definitive-review-box" role="region" aria-label="Quadro único de revisão integral da base antes do aceite definitivo">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
                            <div>
                                <span style="background:${isDefAccepted ? '#059669' : '#0f172a'}; color:#ffffff; font-size:0.7rem; font-weight:900; padding:3px 10px; border-radius:6px; letter-spacing:0.03em;">
                                    ${isDefAccepted ? 'BASE CONFIRMADA DEFINITIVAMENTE' : `REVISÃO INTEGRAL DA BASE · ${escapeHtml(selectedReviewOpt?.id || session.confirmedOptionFrom10?.optionId || '')}`}
                                </span>
                                <h4 style="font-size:1.05rem; font-weight:900; color:#0f172a; margin-top:7px;">
                                    Quadro Completo da Pesquisa Selecionada
                                </h4>
                            </div>
                        </div>

                        <div style="display:flex; flex-direction:column; gap:10px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:14px;">
                            <div style="font-size:0.86rem; color:#0f172a;">
                                <strong>Tema:</strong> ${escapeHtml(reviewConfirmedTitle)}
                            </div>
                            <div style="font-size:0.84rem; color:#1e293b;">
                                <strong>Problema de pesquisa:</strong> ${escapeHtml(reviewConfirmedProblem)}
                            </div>
                            <div style="font-size:0.84rem; color:#1e293b;">
                                <strong>Objetivo geral:</strong> ${escapeHtml(reviewConfirmedObjGeral)}
                            </div>
                            <div style="font-size:0.82rem; color:#1e293b;">
                                <strong>Objetivos específicos (${reviewConfirmedSpecifics.length}):</strong>
                                <ol style="margin:6px 0 0; padding-left:20px; line-height:1.45;">
                                    ${reviewConfirmedSpecifics.map(obj => `<li>${escapeHtml(obj)}</li>`).join('')}
                                </ol>
                            </div>
                        </div>

                        <div id="eh-definitive-warning-box" class="eh-definitive-warning-box">
                            <div style="font-weight:900; font-size:0.84rem;">
                                <i class="fas fa-triangle-exclamation"></i> ${escapeHtml(DEFINITIVE_WARNING_HEADING)}
                            </div>
                            <p>Leia integralmente o tema, o problema de pesquisa, o objetivo geral e todos os objetivos específicos apresentados acima.</p>
                            <p>Eles serão a base para a estruturação e o desenvolvimento do seu trabalho. Após confirmar, você não poderá voltar, trocar o tema ou alterar essa base pela EDITHE.</p>
                            <p>Alterações posteriores feitas por outros meios podem deixar o tema, os objetivos e o conteúdo do trabalho incoerentes entre si.</p>
                            <p>Confirme somente depois de conferir todos os elementos.</p>
                        </div>

                        <label class="eh-definitive-checkbox-row" for="eh-definitive-read-checkbox">
                            <input type="checkbox" id="eh-definitive-read-checkbox" ${isReviewDeclChecked ? 'checked' : ''} ${(isDefAccepted || anyBusy) ? 'disabled' : ''}>
                            <span>${escapeHtml(DEFINITIVE_DECLARATION_CHECKBOX_LABEL)}</span>
                        </label>

                        <button type="button" id="eh-btn-definitive-confirm" class="eh-definitive-confirm-btn" data-option-id="${escapeHtml(selectedReviewOpt?.id || session.confirmedOptionFrom10?.optionId || '')}" ${(!isReviewDeclChecked || isDefAccepted || anyBusy) ? 'disabled' : ''}>
                            <i class="fas ${isDefAccepted ? 'fa-lock' : 'fa-check-double'}"></i>
                            <span>${isDefAccepted ? 'Base confirmada definitivamente' : DEFINITIVE_CONFIRM_BUTTON_LABEL}</span>
                        </button>
                    </div>
                ` : `
                    <div id="eh-definitive-review-pending-notice" style="margin-top:16px; padding:13px 15px; border-radius:10px; background:#f8fafc; border:1px dashed #94a3b8; color:#475569; font-size:0.82rem; font-weight:700;">
                        <i class="fas fa-hand-pointer"></i> Selecione uma opção acima para preencher o Módulo II automaticamente, visualizar o quadro completo (tema, problema, objetivo geral e objetivos específicos) e realizar o aceite definitivo.
                    </div>
                `}
            </div>
        ` : '';

        const fallbackRecordProposal = (!isReviewStep && Array.isArray(session.records))
            ? [...session.records].reverse().find(r => r.situacao === 'Proposto pela EDITHE')
            : null;
        const activeProposal = (!isReviewStep && session.centralProposal && session.centralProposal.text)
            ? session.centralProposal
            : (fallbackRecordProposal ? { label: `${fallbackRecordProposal.item} sugerido pela Edithe`, text: fallbackRecordProposal.proposta } : null);

        const optCount = session.quickOptions.length;
        const quickGridColsClass =
            optCount === 1 ? 'eh-quick-grid--1' :
            optCount === 3 ? 'eh-quick-grid--3' :
            'eh-quick-grid--2';

        previewEl.innerHTML = `
            <div class="eh-journey-wrap">
                <div class="eh-journey-topbar">
                    <div style="min-width:0;">
                        <div class="eh-kicker">
                            <span>Fase 1 · Identidade</span>
                            <span aria-hidden="true">·</span>
                            <span>${escapeHtml(session.pathwayBadge)}</span>
                        </div>
                        <h2 class="eh-main-heading">${escapeHtml(session.stepLabel || 'Jornada de Orientação com a Edithe')}</h2>
                    </div>
                    <div class="eh-topbar-actions">
                        ${phase !== 'normal' ? `
                            <button type="button" id="eh-toggle-records-peek" class="eh-top-btn eh-top-btn--light" title="Ver ou ocultar nitidez da tabela de registros">
                                <i class="fas fa-table"></i>
                                <span>${app.peekRecords ? 'Focar Pergunta' : 'Ver Registros'}</span>
                            </button>
                            <button type="button" id="eh-exit-focus-top" class="eh-top-btn eh-top-btn--dark" title="Restaurar nitidez e colunas">
                                <i class="fas fa-expand"></i>
                                <span>Tela Normal</span>
                            </button>
                        ` : ''}
                        ${hasSumario ? `
                            <button type="button" id="eh-switch-to-a4" class="eh-top-btn eh-top-btn--green">
                                <i class="fas fa-file-lines"></i>
                                <span>Sumário A4</span>
                            </button>
                        ` : ''}
                    </div>
                </div>

                <!-- Barra de progresso compacta em linha única -->
                <div class="eh-stepper ${isPicking10 ? 'focus-zone is-blurred' : ''}">
                    ${stepsOrder.map((st, idx) => {
                        const cls = idx < activeIdx ? 'done' : idx === activeIdx ? 'current' : '';
                        return `
                            <div class="eh-step-chip ${cls}" title="Passo ${escapeHtml(st.key)}: ${escapeHtml(st.label)}">
                                <span class="eh-step-num">${idx < activeIdx ? '✓' : st.key}</span>
                                <span class="eh-step-text">${escapeHtml(st.label)}</span>
                            </div>
                        `;
                    }).join('')}
                    <div class="eh-step-chip ${session.generatedThemes10.length > 0 ? 'current' : ''}" title="Examine e confirme 1 das 10 opções de pesquisa">
                        <span class="eh-step-num">★</span>
                        <span class="eh-step-text">10 Opções</span>
                    </div>
                </div>

                <!-- Card Central Único: somente Card da Etapa no fluxo normal (inclusive pendências resolvíveis pelo card); Card (contexto) + EDITHE (foco verde) somente sob ajuda/orientação adicional -->
                ${(() => {
                    const isEdithePanelOpen =
                        session.interactionMode === 'edithe_help' ||
                        showMaterialBox ||
                        showHelpLoading ||
                        (Boolean(errorMsg) && activeSource === 'edithe_help');
                    const courseCorrectionUsed = Boolean(
                        session.courseCorrectionUsed || app.state?.editheLink?.courseCorrectionUsed
                    );
                    const stepBackMap = session.stepBackUsedMap || app.state?.editheLink?.stepBackUsedMap || {};
                    const stepBackUsed = Boolean(
                        stepBackMap[session.currentStep] || session.stepBackUsed
                    );
                    const canStepBackOneStage =
                        Boolean(session.previousStepSnapshot) &&
                        !stepBackUsed &&
                        !session.baseConfirmedByStudent &&
                        (!Array.isArray(session.generatedThemes10) || session.generatedThemes10.length === 0) &&
                        !isEditheLocked;
                    const canCorrectCourseAtEnd =
                        session.currentStep === 'I' &&
                        !session.baseConfirmedByStudent &&
                        (!Array.isArray(session.generatedThemes10) || session.generatedThemes10.length === 0) &&
                        !courseCorrectionUsed &&
                        !isEditheLocked;
                    const stageFallbackHelp = buildStageHelpGuidance(
                        session.currentStep,
                        app.state?.course || session.startedForCourse || session.consolidatedBase?.contextoAcademico || ''
                    );
                    const guidance: EditheGuidanceState =
                        session.editheGuidance && session.editheGuidance.message
                            ? session.editheGuidance
                            : {
                                  mode: 'contextual_help',
                                  title: `EDITHE · Orientação da Etapa (${session.currentStep})`,
                                  message: stageFallbackHelp.message,
                                  examples: stageFallbackHelp.examples,
                                  nextActionCue: stageFallbackHelp.nextActionCue,
                                  stageStep: session.currentStep
                              };
                    const cardPaneCue = isEdithePanelOpen
                        ? 'Card mantido como contexto · responda na EDITHE ao lado ou confirme uma opção abaixo.'
                        : (session.quickOptions.length > 0
                            ? 'Próxima ação: escolha uma opção abaixo ou peça ajuda à EDITHE.'
                            : (session.currentStep === 'I'
                                ? 'Próxima ação: revise os registros e confirme o Tema-E.'
                                : 'Próxima ação: preencha o campo abaixo e clique em Responder.'));
                    const editheExamples = Array.isArray(guidance.examples) ? guidance.examples : [];

                    return `
                        <div id="eh-split-workspace-card" class="eh-split-card focus-zone ${questionCardBlurClass}">
                            <div class="eh-split-grid ${isEdithePanelOpen ? 'eh-split-grid--split' : 'eh-split-grid--single'}">
                                <!-- CARD DA ETAPA (100% no fluxo normal; contexto quando EDITHE abre) -->
                                <div id="eh-stage-card-pane" class="eh-split-pane eh-split-pane--card ${isEdithePanelOpen ? 'is-pane-standby' : 'is-pane-solo'}">
                                    <div class="eh-pane-head">
                                        <span class="eh-pane-title-group">
                                            <i class="fas fa-list-check" style="color:#d97706;"></i>
                                            <span>Card da Etapa · Passo ${escapeHtml(session.currentStep)}</span>
                                        </span>
                                        <span id="eh-card-focus-badge" class="eh-pane-badge ${isEdithePanelOpen ? 'eh-pane-badge--standby' : 'eh-pane-badge--active'}">
                                            ${isEdithePanelOpen ? 'CONTEXTO · ETAPA' : 'ETAPA ATUAL · DECISÃO'}
                                        </span>
                                    </div>

                                    <div id="eh-card-next-cue" class="eh-next-action-cue eh-next-action-cue--card">
                                        <i class="fas ${isEdithePanelOpen ? 'fa-circle-info' : 'fa-hand-pointer'}"></i>
                                        <span>${escapeHtml(cardPaneCue)}</span>
                                    </div>

                                    ${session.simulatedAction ? `
                                        <div class="eh-central-sim-banner">
                                            <i class="fas fa-wand-magic-sparkles"></i>
                                            <span>Edithe na Coluna Central: ${escapeHtml(session.simulatedAction)}</span>
                                        </div>
                                    ` : ''}

                                    <h3 class="eh-card-question">${escapeHtml(session.centralHeadline)}</h3>
                                    <p class="eh-card-helper">${escapeHtml(session.centralHelper)}</p>

                                    ${isEditheLocked ? `
                                        <div class="eh-rechoice-banner ${isDefAccepted ? 'eh-rechoice-banner--locked' : 'eh-rechoice-banner--used'}" style="margin-top:12px;">
                                            <span><i class="fas fa-lock"></i> ${escapeHtml(isDefAccepted ? DEFINITIVE_ACCEPTANCE_LOCKED_MESSAGE : RECHOICE_USED_MESSAGE)}</span>
                                        </div>
                                    ` : (rechoiceInProgress ? `
                                        <div class="eh-rechoice-banner eh-rechoice-banner--used" style="margin-top:12px;">
                                            <span><i class="fas fa-rotate-left"></i> ${escapeHtml(RECHOICE_TRIGGERED_MESSAGE)}</span>
                                        </div>
                                    ` : '')}

                                    ${showCentralLoading ? renderLoadingFeedback(isGenerating10, 'central') : ''}

                                    ${(errorMsg && activeSource === 'central') ? `
                                        <div class="eh-error-banner" style="margin:12px 0;">
                                            <div style="margin-bottom:${(app.lastFailedEditheTurn || app.lastFailedGen10) ? '8px' : '0'};"><i class="fas fa-triangle-exclamation"></i> ${escapeHtml(errorMsg)}</div>
                                            ${(app.lastFailedEditheTurn || app.lastFailedGen10) ? `
                                                <button type="button" id="eh-btn-retry-central" class="ws-btn-ui" style="background:#0f172a; color:#fff; font-size:0.75rem; padding:6px 12px;">
                                                    <i class="fas fa-rotate-right"></i> Tentar novamente
                                                </button>
                                            ` : ''}
                                        </div>
                                    ` : ''}

                                    <div class="${showCentralLoading ? 'eh-interaction-locked' : ''}" style="display:flex; flex-direction:column; flex:1;">
                                        ${session.pendingVerification && session.pendingVerification.awaitingConfirmation ? `
                                            <div class="eh-proposal-spotlight" role="region" aria-label="Revisão de escrita e sentido aguardando confirmação">
                                                <div class="eh-proposal-header">
                                                    <span class="eh-proposal-tag">
                                                        <i class="fas fa-spell-check"></i> ${escapeHtml(activeProposal?.label || 'Revisão da Edithe · Confirme o sentido pretendido')}
                                                    </span>
                                                    <div style="display:flex; gap:6px; align-items:center;">
                                                        <button type="button" id="eh-btn-accept-proposal" class="eh-proposal-accept-btn" ${centralLocked ? 'disabled' : ''} title="Aceitar esta proposta diretamente com 1 clique" style="background:#059669; color:#fff; border:none; padding:4px 10px; border-radius:6px; font-size:0.75rem; font-weight:700; cursor:pointer;">
                                                            <i class="fas fa-check"></i> Sim, aceitar
                                                        </button>
                                                        <button type="button" id="eh-btn-copy-proposal" class="eh-proposal-edit-btn" ${centralLocked ? 'disabled' : ''} title="Escrever manualmente como você prefere">
                                                            <i class="fas fa-pen-to-square"></i> Ajustar
                                                        </button>
                                                    </div>
                                                </div>
                                                <div class="eh-proposal-body" style="display:flex; flex-direction:column; gap:6px;">
                                                    <div style="font-size:0.86rem; font-weight:600; color:#64748b;">
                                                        <strong style="color:#0f172a;">1. Você escreveu:</strong> ${formatStructuredListHtml(session.pendingVerification.studentOriginal, { quoteSingle: true })}
                                                    </div>
                                                    ${session.pendingVerification.editheCorrection ? `
                                                        <div style="font-size:0.96rem; font-weight:800; color:#0f172a;">
                                                            <strong style="color:#b45309;">2. Proposta da EDITHE:</strong> ${formatStructuredListHtml(session.pendingVerification.editheCorrection, { quoteSingle: true })}
                                                        </div>
                                                    ` : ''}
                                                    ${session.pendingVerification.explanation ? `
                                                        <div style="font-size:0.8rem; font-weight:500; color:#475569;">
                                                            ${formatStructuredListHtml(session.pendingVerification.explanation)}
                                                        </div>
                                                    ` : ''}
                                                </div>
                                            </div>
                                        ` : (activeProposal ? `
                                            <div class="eh-proposal-spotlight" role="region" aria-label="Recorte ou proposta em avaliação">
                                                <div class="eh-proposal-header">
                                                    <span class="eh-proposal-tag">
                                                        <i class="fas fa-bullseye"></i> ${escapeHtml(activeProposal.label)}
                                                    </span>
                                                    <div style="display:flex; gap:6px; align-items:center;">
                                                        <button type="button" id="eh-btn-accept-proposal" class="eh-proposal-accept-btn" ${centralLocked ? 'disabled' : ''} title="Aceitar esta proposta diretamente com 1 clique" style="background:#059669; color:#fff; border:none; padding:4px 10px; border-radius:6px; font-size:0.75rem; font-weight:700; cursor:pointer;">
                                                            <i class="fas fa-check"></i> Sim, aceitar
                                                        </button>
                                                        <button type="button" id="eh-btn-copy-proposal" class="eh-proposal-edit-btn" ${centralLocked ? 'disabled' : ''} title="Copiar esta proposta para o campo abaixo e editar com suas palavras">
                                                            <i class="fas fa-pen-to-square"></i> Editar
                                                        </button>
                                                    </div>
                                                </div>
                                                <div class="eh-proposal-body">
                                                    ${formatStructuredListHtml(activeProposal.text, { quoteSingle: true })}
                                                </div>
                                            </div>
                                        ` : '')}

                                        ${session.quickOptions.length > 0 ? `
                                            <div class="eh-quick-grid ${quickGridColsClass}">
                                                ${session.quickOptions.map((opt, idx) => `
                                                    <button type="button" class="eh-quick-btn" data-quick-opt="${idx}" ${centralLocked ? 'disabled' : ''}>
                                                        <span class="eh-quick-icon"><i class="fas fa-chevron-right"></i></span>
                                                        <span class="eh-quick-label">${escapeHtml(opt)}</span>
                                                    </button>
                                                `).join('')}
                                            </div>
                                        ` : ''}

                                        ${session.activeField ? `
                                            <div class="eh-central-field-box">
                                                <label class="field-label" style="margin-bottom:8px;">${escapeHtml(session.activeField.label)}</label>
                                                <div class="eh-input-action-row">
                                                    <input
                                                        type="text"
                                                        id="eh-central-input"
                                                        class="ws-input eh-central-text-input"
                                                        value="${escapeHtml(session.activeField.value)}"
                                                        placeholder="${escapeHtml(session.activeField.placeholder)}"
                                                        ${centralLocked ? 'disabled' : ''}
                                                    />
                                                    <button type="button" id="eh-central-submit" class="eh-submit-btn" ${centralLocked ? 'disabled' : ''}>
                                                        <i class="fas ${showCentralLoading ? 'fa-spinner fa-spin' : (isEditheLocked ? 'fa-lock' : 'fa-check')}"></i>
                                                        <span>${showCentralLoading ? 'ANALISANDO...' : (isEditheLocked ? 'BLOQUEADO' : 'RESPONDER')}</span>
                                                    </button>
                                                </div>
                                            </div>
                                        ` : ''}
                                    </div>

                                    <!-- Barra de Ações Padronizada e Alinhada (fora da trava para permitir agendar EDITHE sem abortar) -->
                                    ${(() => {
                                        const helpScheduled = Boolean(app.openEditheHelpAfterTurn);
                                        const askHelpDisabled = isEditheLocked || isGenerating10;
                                        const askHelpLabel = helpScheduled
                                            ? 'Conversa agendada p/ próximo passo ✓'
                                            : (showCentralLoading ? 'Falar com a EDITHE (após concluir)' : 'Pedir ajuda à EDITHE');
                                        const askHelpTitle = helpScheduled
                                            ? 'A conversa com a EDITHE abrirá automaticamente assim que esta etapa terminar'
                                            : (showCentralLoading ? 'Não aborta o processamento atual: agenda a conversa com a EDITHE para abrir no próximo passo' : 'Pedir explicação ou exemplos da EDITHE para esta etapa');
                                        const askHelpInlineStyle = helpScheduled
                                            ? 'border-color:#059669; background:#ecfdf5; color:#065f46;'
                                            : (showCentralLoading ? 'border-color:#2563eb; background:#eff6ff; color:#1e40af;' : '');
                                        return `
                                            <div class="eh-footer-bar" style="margin-top:auto;">
                                                <div class="eh-footer-secondary">
                                                    ${canStepBackOneStage ? `
                                                        <button type="button" id="eh-btn-step-back" class="eh-sec-btn" ${centralLocked ? 'disabled' : ''} title="Voltar apenas 1 etapa para refazer a resposta anterior (1 única vez)">
                                                            <i class="fas fa-arrow-rotate-left"></i>
                                                            <span>Voltar 1 etapa (1 vez)</span>
                                                        </button>
                                                    ` : ''}
                                                    ${canCorrectCourseAtEnd ? `
                                                        <button type="button" id="eh-btn-change-course" class="eh-sec-btn" ${centralLocked ? 'disabled' : ''} title="Corrigir curso / fonte antes de validar os temas (1 única vez)">
                                                            <i class="fas fa-graduation-cap"></i>
                                                            <span>Corrigir curso / fonte (1 vez)</span>
                                                        </button>
                                                    ` : ''}
                                                    <button type="button" id="eh-btn-ask-help" class="eh-sec-btn" ${askHelpDisabled ? 'disabled' : ''} style="${askHelpInlineStyle}" title="${escapeHtml(askHelpTitle)}">
                                                        <i class="fas ${helpScheduled ? 'fa-clock' : 'fa-circle-question'}" style="color:${helpScheduled ? '#059669' : '#2563eb'};"></i>
                                                        <span>${escapeHtml(askHelpLabel)}</span>
                                                    </button>
                                                    <button type="button" id="eh-btn-open-material-central" class="eh-sec-btn" ${centralLocked ? 'disabled' : ''}>
                                                        <i class="fas fa-paperclip"></i>
                                                        <span>Enviar citação / material (Passo H)</span>
                                                    </button>
                                                </div>

                                                <div class="eh-footer-primary">
                                                    ${(session.currentStep === 'I' && !session.baseConfirmedByStudent) ? `
                                                        <button type="button" id="eh-btn-adjust-base" class="eh-sec-btn" ${centralLocked ? 'disabled' : ''}>
                                                            <i class="fas fa-pen"></i>
                                                            <span>Ajustar item</span>
                                                        </button>
                                                        <button type="button" id="eh-btn-confirm-base" class="eh-pri-cta eh-pri-cta--green" ${centralLocked ? 'disabled' : ''}>
                                                            <i class="fas fa-check-double"></i>
                                                            <span>Confirmar Tema-E e Gerar 10 Opções</span>
                                                        </button>
                                                    ` : ''}

                                                    ${(session.baseConfirmedByStudent || session.currentStep === 'CONFIRMED') ? (
                                                        (isPreservedBatch || isEditheLocked) ? `
                                                            <button type="button" id="eh-btn-gen10-central" class="eh-pri-cta" disabled style="background:#e2e8f0; color:#475569; cursor:not-allowed;">
                                                                <i class="fas fa-lock"></i>
                                                                <span>${isDefAccepted ? 'Recriação Bloqueada · Base Confirmada' : (isPreservedBatch ? 'Lote Preservado · Regeneração Bloqueada (0 chamadas IA)' : 'Recriação Bloqueada · Reescolha Utilizada')}</span>
                                                            </button>
                                                        ` : `
                                                            <button type="button" id="eh-btn-gen10-central" class="eh-pri-cta eh-pri-cta--gold" ${anyBusy ? 'disabled' : ''}>
                                                                <i class="fas ${(isGenerating10 && (activeSource === 'central' || activeSource === 'edithe_help')) ? 'fa-spinner fa-spin' : 'fa-gem'}"></i>
                                                                <span>${(isGenerating10 && (activeSource === 'central' || activeSource === 'edithe_help')) ? 'Gerando 10 Opções...' : 'Gerar 10 Opções de Pesquisa'}</span>
                                                            </button>
                                                        `
                                                    ) : ''}
                                                </div>
                                            </div>
                                        `;
                                    })()}
                                </div>

                                ${isEdithePanelOpen ? `
                                    <!-- METADE DIREITA: ORIENTAÇÃO CENTRAL DA EDITHE (aberta sob demanda / esclarecimento, foco em verde) -->
                                    <div id="eh-edithe-guidance-pane" class="eh-split-pane eh-split-pane--edithe is-pane-active">
                                        <div class="eh-pane-head">
                                            <span class="eh-pane-title-group">
                                                <i class="fas fa-brain" style="color:#065f46;"></i>
                                                <span id="eh-guidance-pane-title">${escapeHtml(guidance.title)}</span>
                                            </span>
                                            <span style="display:inline-flex; align-items:center; gap:6px;">
                                                <span id="eh-edithe-focus-badge" class="eh-pane-badge eh-pane-badge--active">
                                                    FOCO ATUAL · ORIENTAÇÃO
                                                </span>
                                                <button type="button" id="eh-btn-close-edithe-help" class="eh-sec-btn" style="height:26px; padding:0 8px; font-size:0.68rem;" title="Ocultar orientação da EDITHE">
                                                    <i class="fas fa-times"></i>
                                                </button>
                                            </span>
                                        </div>

                                        <div id="eh-edithe-next-cue" class="eh-next-action-cue eh-next-action-cue--edithe">
                                            <i class="fas fa-compass"></i>
                                            <span>${escapeHtml(guidance.nextActionCue)}</span>
                                        </div>

                                        ${showHelpLoading ? renderLoadingFeedback(isGenerating10, 'central') : ''}

                                        ${(errorMsg && activeSource === 'edithe_help') ? `
                                            <div class="eh-error-banner" style="margin:0 0 12px 0;">
                                                <div style="margin-bottom:${(app.lastFailedEditheTurn || app.lastFailedGen10) ? '8px' : '0'};"><i class="fas fa-triangle-exclamation"></i> ${escapeHtml(errorMsg)}</div>
                                                ${(app.lastFailedEditheTurn || app.lastFailedGen10) ? `
                                                    <button type="button" id="eh-btn-retry-help" class="ws-btn-ui" style="background:#0f172a; color:#fff; font-size:0.75rem; padding:6px 12px;">
                                                        <i class="fas fa-rotate-right"></i> Tentar novamente
                                                    </button>
                                                ` : ''}
                                            </div>
                                        ` : ''}

                                        <div id="eh-edithe-guidance-message" class="eh-guidance-box">
                                            <div>${formatStructuredListHtml(guidance.message)}</div>
                                        </div>

                                        ${editheExamples.length > 0 ? `
                                            <div id="eh-edithe-examples-list" class="eh-examples-list">
                                                <div class="eh-examples-label">
                                                    <i class="fas fa-lightbulb"></i> Exemplos concretos para esta etapa (clique para aplicar):
                                                </div>
                                                ${editheExamples.map((ex, idx) => `
                                                    <button type="button" class="eh-example-chip" data-example-idx="${idx}" ${(centralLocked || showHelpLoading) ? 'disabled' : ''}>
                                                        <i class="fas fa-arrow-up-right-from-square" style="color:#2563eb; margin-top:2px; flex-shrink:0;"></i>
                                                        <span>${escapeHtml(ex)}</span>
                                                    </button>
                                                `).join('')}
                                            </div>
                                        ` : ''}

                                        ${showMaterialBox ? `
                                            <div id="eh-central-material-drawer" class="eh-central-material-drawer">
                                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                                                    <span style="font-size:0.72rem; font-weight:900; color:#78350f;">
                                                        <i class="fas fa-file-circle-plus"></i> Material Complementar na EDITHE (Passo H)
                                                    </span>
                                                    <button type="button" id="eh-close-material-central" style="background:none; border:none; cursor:pointer; color:#78350f; font-weight:900;" title="Fechar">&times;</button>
                                                </div>
                                                <textarea id="eh-material-text-central" class="eh-material-textarea" placeholder="Cole aqui citação, orientação do professor, trecho ou rascunho para a etapa atual...">${escapeHtml(pendingAtt?.textContent || '')}</textarea>
                                                <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-top:8px;">
                                                    <label class="eh-file-label">
                                                        <i class="fas fa-upload"></i> Anexar arquivo/imagem
                                                        <input type="file" id="eh-material-file-central" accept=".txt,.md,.csv,.json,image/*,application/pdf" style="display:none;">
                                                    </label>
                                                    ${pendingAtt ? `<span style="font-size:0.68rem; color:#059669; font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:160px;">${escapeHtml(pendingAtt.name)}</span>` : ''}
                                                    <button type="button" id="eh-material-send-central" class="eh-help-send-btn" ${(centralLocked || showHelpLoading) ? 'disabled' : ''}>
                                                        <i class="fas fa-paper-plane"></i> Enviar material
                                                    </button>
                                                </div>
                                            </div>
                                        ` : ''}

                                        <div class="eh-help-input-box">
                                            <label for="eh-edithe-help-input" style="display:block; font-size:0.71rem; font-weight:900; color:#334155; text-transform:uppercase; letter-spacing:0.03em;">
                                                <i class="fas fa-comments"></i> Dúvida ou esclarecimento desta etapa
                                            </label>
                                            <div class="eh-help-input-row">
                                                <input
                                                    type="text"
                                                    id="eh-edithe-help-input"
                                                    class="eh-help-input"
                                                    value="${escapeHtml(activeSource === 'edithe_help' ? (app.lastFailedEditheTurn?.text || '') : '')}"
                                                    placeholder="${isEditheLocked ? 'Orientação encerrada após aceite' : 'Tire uma dúvida ou descreva com suas palavras...'}"
                                                    ${(centralLocked || showHelpLoading) ? 'disabled' : ''}
                                                />
                                                <button type="button" id="eh-edithe-help-send" class="eh-help-send-btn" ${(centralLocked || showHelpLoading) ? 'disabled' : ''}>
                                                    <i class="fas ${showHelpLoading ? 'fa-spinner fa-spin' : 'fa-paper-plane'}"></i>
                                                    <span>Enviar</span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ` : ''}
                            </div>
                        </div>
                    `;
                })()}

                ${themes10Html}

                <!-- Tabela viva: O que ficou registrado / Revisão da Base (Passo I) -->
                <div id="eh-records-card" class="eh-central-card focus-zone ${recordsCardBlurClass}" style="margin-top:24px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; flex-wrap:wrap; gap:8px;">
                        <div>
                            <h4 style="font-size:1rem; font-weight:900; color:#0f172a;">
                                ${session.currentStep === 'I' || session.currentStep === 'CONFIRMED' ? 'Revisão Final da Base da Pesquisa (Passo I)' : 'O que ficou registrado até agora'}
                            </h4>
                            <p style="font-size:0.78rem; color:#64748b; margin-top:2px;">
                                Registro separado em 3 camadas: (1) o que o aluno escreveu, (2) a análise/correção da EDITHE e (3) o que foi confirmado pelo aluno.
                            </p>
                        </div>
                        ${session.baseConfirmedByStudent ? `
                            <span style="background:#dcfce7; color:#166534; font-weight:900; font-size:0.72rem; padding:6px 12px; border-radius:8px; border:1px solid #86efac;">
                                <i class="fas fa-shield-check"></i> BASE CONFIRMADA PELO ALUNO
                            </span>
                        ` : ''}
                    </div>

                    ${(() => {
                        const autoAdjustedRecords = isReviewStep
                            ? session.records.filter(r => r.situacao === 'Ajustado pela EDITHE')
                            : [];
                        if (autoAdjustedRecords.length === 0) return '';
                        return `
                            <div id="eh-edithe-autocorrections-list" style="background:#f0f9ff; border:1px solid #7dd3fc; border-left:4px solid #0284c7; border-radius:10px; padding:12px 14px; margin-bottom:16px;">
                                <div style="font-size:0.76rem; font-weight:900; color:#0369a1; text-transform:uppercase; letter-spacing:0.03em; margin-bottom:6px;">
                                    <i class="fas fa-wand-magic-sparkles"></i> Correções automáticas aplicadas pela EDITHE (${autoAdjustedRecords.length}) — confira e valide antes de gerar os temas
                                </div>
                                <ul style="margin:0; padding-left:18px; display:flex; flex-direction:column; gap:6px; font-size:0.82rem; color:#0f172a;">
                                    ${autoAdjustedRecords.map(r => `
                                        <li>
                                            <strong>${escapeHtml(r.item)}:</strong>
                                            <span style="color:#475569;">Você escreveu “${escapeHtml(r.textoOriginal || '—')}”</span>
                                            <span style="color:#0369a1; font-weight:800;"> → EDITHE corrigiu para “${escapeHtml(r.propostaEdithe || r.proposta)}”</span>
                                        </li>
                                    `).join('')}
                                </ul>
                            </div>
                        `;
                    })()}

                    ${session.records.length === 0 ? `
                        <div style="padding:18px; background:#f8fafc; border-radius:10px; color:#64748b; font-size:0.85rem;">
                            Nenhum item registrado ainda. Informe seu curso, disciplina ou área para iniciar o registro.
                        </div>
                    ` : `
                        <div style="overflow-x:auto;">
                            <table class="eh-records-table">
                                <thead>
                                    <tr>
                                        <th style="width:16%;">Item</th>
                                        <th style="width:26%;">1. Escrito pelo Aluno (Original / Erro)</th>
                                        <th style="width:28%;">2. Correção / Proposta da EDITHE</th>
                                        <th style="width:30%;">3. Corrigido / Confirmado pelo Aluno</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${session.records.map(r => {
                                        const origLayer = r.textoOriginal || (r.situacao === 'Informado pelo aluno' ? r.proposta : '') || '—';
                                        const editheLayer = r.propostaEdithe || (r.situacao === 'Proposto pela EDITHE' || r.situacao === 'Ajustado pela EDITHE' ? r.proposta : '') || '—';
                                        const confirmedLayer = r.situacao === 'Confirmado pelo aluno'
                                            ? (r.confirmadoAluno || r.proposta || origLayer)
                                            : '';
                                        const isSystemAdjusted = r.situacao === 'Ajustado pela EDITHE';
                                        return `
                                            <tr>
                                                <td style="font-weight:800; color:#1e293b;">${escapeHtml(r.item)}</td>
                                                <td style="color:#475569; line-height:1.45;">${formatStructuredListHtml(origLayer)}</td>
                                                <td style="color:#334155; line-height:1.45;">
                                                    ${formatStructuredListHtml(editheLayer)}
                                                    ${isSystemAdjusted ? `<div style="font-size:0.73rem; color:#0369a1; font-weight:700; margin-top:3px;">Ajuste automático realizado pela EDITHE</div>` : ''}
                                                </td>
                                                <td style="line-height:1.45;">
                                                    ${confirmedLayer ? `
                                                        <div style="font-weight:800; color:#065f46; margin-bottom:5px;">${formatStructuredListHtml(confirmedLayer)}</div>
                                                    ` : (isSystemAdjusted ? `
                                                        <div style="font-size:0.76rem; color:#0369a1; font-style:italic; margin-bottom:5px;">Ajustado pela EDITHE (sem confirmação manual atribuída ao aluno)</div>
                                                    ` : `
                                                        <div style="font-size:0.76rem; color:#92400e; font-style:italic; margin-bottom:5px;">Aguardando confirmação do aluno</div>
                                                    `)}
                                                    <span style="display:inline-block; padding:3px 9px; border-radius:6px; font-size:0.7rem; font-weight:800; ${getStatusBadgeStyle(r.situacao)}">
                                                        ${escapeHtml(r.situacao)}
                                                    </span>
                                                </td>
                                            </tr>
                                        `;
                                    }).join('')}
                                </tbody>
                            </table>
                        </div>
                    `}
                </div>
            </div>
        `;

        // Eventos da Coluna Central
        const btnSwitchA4 = document.getElementById('eh-switch-to-a4');
        if (btnSwitchA4) {
            btnSwitchA4.onclick = () => {
                app.centerMode = 'a4';
                app.setFocusPhase('normal');
                app.render();
            };
        }

        const btnTogglePeek = document.getElementById('eh-toggle-records-peek');
        if (btnTogglePeek) {
            btnTogglePeek.onclick = () => {
                app.peekRecords = !app.peekRecords;
                this.renderCentralJourney(app);
            };
        }

        const btnExitFocusTop = document.getElementById('eh-exit-focus-top');
        if (btnExitFocusTop) {
            btnExitFocusTop.onclick = () => {
                if (typeof app.restoreNormalWorkspace === 'function') {
                    app.restoreNormalWorkspace();
                } else {
                    app.setFocusPhase('normal');
                }
            };
        }

        const btnBackToChatFrom10 = document.getElementById('eh-back-to-chat-from-10');
        if (btnBackToChatFrom10) {
            btnBackToChatFrom10.onclick = () => {
                if (isDefAccepted || rechoiceUsed || isPreservedBatch || anyBusy) return;
                if (typeof app.useSingleRechoiceToEdithe === 'function') {
                    app.useSingleRechoiceToEdithe();
                } else {
                    app.setFocusPhase('edithe_active');
                    app.setRightTab('suporte', true);
                }
            };
        }

        previewEl.querySelectorAll('.eh-quick-btn').forEach(btn => {
            (btn as HTMLButtonElement).onclick = () => {
                const idx = Number((btn as HTMLElement).getAttribute('data-quick-opt'));
                const chosen = session.quickOptions[idx];
                if (chosen) app.handleEditheMessage(chosen, undefined, false, 'central');
            };
        });

        const btnRetryCentral = document.getElementById('eh-btn-retry-central');
        if (btnRetryCentral) {
            btnRetryCentral.onclick = () => {
                if (typeof app.retryLastEditheTurn === 'function') {
                    app.retryLastEditheTurn('central');
                }
            };
        }

        const centralInput = document.getElementById('eh-central-input') as HTMLInputElement | null;
        const centralSubmit = document.getElementById('eh-central-submit');
        const submitCentralField = () => {
            if (!centralInput || app.editheBusy || app.generating10Themes) return;
            const val = centralInput.value.trim();
            if (!val) return;
            app.handleEditheMessage(val, undefined, false, 'central');
        };
        if (centralInput) {
            centralInput.onfocus = () => {
                app.editheInteractionSource = 'central';
            };
            centralInput.onkeydown = (e: KeyboardEvent) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    submitCentralField();
                }
            };
        }
        if (centralSubmit) centralSubmit.onclick = submitCentralField;

        const btnAcceptProposal = document.getElementById('eh-btn-accept-proposal');
        if (btnAcceptProposal && (session.pendingVerification || activeProposal)) {
            btnAcceptProposal.onclick = async () => {
                app.editheInteractionSource = 'central';
                if (session.pendingVerification && session.pendingVerification.awaitingConfirmation) {
                    const correction = session.pendingVerification.editheCorrection || session.pendingVerification.studentOriginal;
                    if (correction) {
                        await app.handleEditheMessage(`Sim, confirmo a sugestão apresentada: ${correction}`, undefined, false, 'central');
                    }
                } else if (activeProposal) {
                    await app.handleEditheMessage(`Sim, aceito e confirmo integralmente esta proposta: ${activeProposal.text}`, undefined, false, 'central');
                }
            };
        }

        const btnCopyProposal = document.getElementById('eh-btn-copy-proposal');
        if (btnCopyProposal && (session.pendingVerification || activeProposal)) {
            btnCopyProposal.onclick = () => {
                app.editheInteractionSource = 'central';
                if (centralInput) {
                    if (session.pendingVerification && session.pendingVerification.awaitingConfirmation) {
                        centralInput.value = `Quis dizer: ${session.pendingVerification.studentOriginal}`;
                    } else if (activeProposal) {
                        centralInput.value = `Gostaria de ajustar o recorte para: ${activeProposal.text}`;
                    }
                    centralInput.focus();
                    centralInput.setSelectionRange(centralInput.value.length, centralInput.value.length);
                }
            };
        }

        const btnConfirmBase = document.getElementById('eh-btn-confirm-base');
        if (btnConfirmBase) {
            btnConfirmBase.onclick = async () => {
                await app.handleEditheMessage('Confirmo integralmente a base apresentada na tabela de revisão.', undefined, false, 'central');
                if (
                    (app.state.editheSession.baseConfirmedByStudent || app.state.editheSession.currentStep === 'CONFIRMED') &&
                    app.state.editheSession.generatedThemes10.length === 0 &&
                    !app.editheError
                ) {
                    await app.handleGenerate10ThemesFromEdithe('central');
                }
            };
        }

        const btnAdjustBase = document.getElementById('eh-btn-adjust-base');
        if (btnAdjustBase) {
            btnAdjustBase.onclick = () => {
                app.editheInteractionSource = 'central';
                if (app.state?.editheSession) {
                    app.state.editheSession.interactionMode = 'card_choice';
                }
                app.setFocusPhase('edithe_active');
                if (centralInput) {
                    centralInput.value = '';
                    centralInput.placeholder = 'Conte o que você deseja corrigir ou ajustar na tabela...';
                    centralInput.focus();
                }
            };
        }

        const btnAskHelp = document.getElementById('eh-btn-ask-help');
        if (btnAskHelp) {
            btnAskHelp.onclick = () => {
                if (isEditheLocked || isGenerating10) return;
                if (typeof app.queueOrOpenCentralEditheHelp === 'function') {
                    app.queueOrOpenCentralEditheHelp();
                } else if (typeof app.openCentralEditheHelp === 'function') {
                    if (anyBusy) return;
                    app.openCentralEditheHelp();
                } else {
                    if (anyBusy) return;
                    const helpData = buildStageHelpGuidance(
                        session.currentStep,
                        app.state?.course || session.startedForCourse || ''
                    );
                    session.interactionMode = 'edithe_help';
                    session.editheGuidance = {
                        mode: 'contextual_help',
                        title: `EDITHE · Orientação da Etapa (${session.currentStep})`,
                        message: helpData.message,
                        examples: helpData.examples,
                        nextActionCue: helpData.nextActionCue,
                        stageStep: session.currentStep
                    };
                    app.editheInteractionSource = 'edithe_help';
                    this.renderCentralJourney(app);
                    const helpInp = document.getElementById('eh-edithe-help-input') as HTMLInputElement | null;
                    if (helpInp && !helpInp.disabled) helpInp.focus();
                }
            };
        }

        const btnRetryHelp = document.getElementById('eh-btn-retry-help');
        if (btnRetryHelp) {
            btnRetryHelp.onclick = () => {
                if (typeof app.retryLastEditheTurn === 'function') {
                    app.retryLastEditheTurn('edithe_help');
                }
            };
        }

        const helpInput = document.getElementById('eh-edithe-help-input') as HTMLInputElement | null;
        const helpSend = document.getElementById('eh-edithe-help-send');
        const submitCentralHelp = () => {
            if (!helpInput || app.editheBusy || app.generating10Themes || isEditheLocked) return;
            const matTxtCentral = document.getElementById('eh-material-text-central') as HTMLTextAreaElement | null;
            if (matTxtCentral && matTxtCentral.value.trim()) {
                app.pendingAttachment = {
                    name: app.pendingAttachment?.name || 'Trecho colado pelo aluno',
                    mimeType: 'text/plain',
                    textContent: matTxtCentral.value.trim()
                };
            }
            const val = helpInput.value.trim() || (app.pendingAttachment ? 'Enviei um material complementar para análise.' : '');
            if (!val) return;
            app.handleEditheMessage(val, app.pendingAttachment || undefined, false, 'edithe_help');
        };
        if (helpInput) {
            helpInput.onfocus = () => {
                app.editheInteractionSource = 'edithe_help';
            };
            helpInput.onkeydown = (e: KeyboardEvent) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    submitCentralHelp();
                }
            };
        }
        if (helpSend) helpSend.onclick = submitCentralHelp;

        previewEl.querySelectorAll('.eh-example-chip').forEach(chip => {
            (chip as HTMLButtonElement).onclick = () => {
                if (isEditheLocked || anyBusy) return;
                const exIdx = Number((chip as HTMLElement).getAttribute('data-example-idx'));
                const activeEx = session.editheGuidance?.examples?.[exIdx];
                if (activeEx) {
                    app.handleEditheMessage(activeEx, undefined, false, 'edithe_help');
                }
            };
        });

        const btnCloseEditheHelp = document.getElementById('eh-btn-close-edithe-help');
        if (btnCloseEditheHelp) {
            btnCloseEditheHelp.onclick = () => {
                session.interactionMode = 'card_choice';
                app.showMaterialBox = false;
                app.pendingAttachment = null;
                app.editheInteractionSource = 'central';
                if (typeof app.save === 'function') app.save();
                this.renderCentralJourney(app);
            };
        }

        const btnCloseMatCentral = document.getElementById('eh-close-material-central');
        if (btnCloseMatCentral) {
            btnCloseMatCentral.onclick = () => {
                app.showMaterialBox = false;
                app.pendingAttachment = null;
                if (session.editheGuidance?.mode === 'material_analysis') {
                    session.interactionMode = 'card_choice';
                    app.editheInteractionSource = 'central';
                }
                this.renderCentralJourney(app);
            };
        }
        const btnMatSendCentral = document.getElementById('eh-material-send-central');
        if (btnMatSendCentral) {
            btnMatSendCentral.onclick = () => {
                if (isEditheLocked || anyBusy) return;
                const matTxtCentral = document.getElementById('eh-material-text-central') as HTMLTextAreaElement | null;
                if (matTxtCentral && matTxtCentral.value.trim()) {
                    app.pendingAttachment = {
                        name: app.pendingAttachment?.name || 'Trecho colado pelo aluno',
                        mimeType: 'text/plain',
                        textContent: matTxtCentral.value.trim()
                    };
                }
                if (!app.pendingAttachment) return;
                const msgText = (helpInput && helpInput.value.trim())
                    ? helpInput.value.trim()
                    : 'Enviei um material complementar para análise.';
                app.handleEditheMessage(msgText, app.pendingAttachment, false, 'edithe_help');
            };
        }
        const fileInpCentral = document.getElementById('eh-material-file-central') as HTMLInputElement | null;
        if (fileInpCentral) {
            fileInpCentral.onchange = () => {
                const file = fileInpCentral.files?.[0];
                if (!file) return;
                if (file.type.startsWith('text/') || /\.(txt|md|csv|json)$/i.test(file.name)) {
                    const reader = new FileReader();
                    reader.onload = () => {
                        app.pendingAttachment = {
                            name: file.name,
                            mimeType: file.type || 'text/plain',
                            textContent: String(reader.result || '')
                        };
                        this.renderCentralJourney(app);
                    };
                    reader.readAsText(file);
                } else {
                    const reader = new FileReader();
                    reader.onload = () => {
                        const dataUrl = String(reader.result || '');
                        const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
                        app.pendingAttachment = {
                            name: file.name,
                            mimeType: file.type || 'application/octet-stream',
                            base64Data: base64
                        };
                        this.renderCentralJourney(app);
                    };
                    reader.readAsDataURL(file);
                }
            };
        }

        const btnGen10Central = document.getElementById('eh-btn-gen10-central');
        if (btnGen10Central) {
            btnGen10Central.onclick = () => {
                if (isSessionUsingPreservedDiv002Batch(app.state?.editheSession)) return;
                app.handleGenerate10ThemesFromEdithe('central');
            };
        }

        const btnOpenDiv002Errors = document.getElementById('eh-btn-open-div002-errors');
        if (btnOpenDiv002Errors) {
            btnOpenDiv002Errors.onclick = () => {
                if (typeof app.openDiv002ErrorManagement === 'function') {
                    app.openDiv002ErrorManagement();
                }
            };
        }

        const btnClearSelectionDemo = document.getElementById('eh-btn-clear-selection-demo');
        if (btnClearSelectionDemo) {
            btnClearSelectionDemo.onclick = () => {
                if (typeof app.clearConfirmedOptionInPreservedConference === 'function') {
                    app.clearConfirmedOptionInPreservedConference();
                }
            };
        }

        const btnStepBack = document.getElementById('eh-btn-step-back');
        if (btnStepBack) {
            btnStepBack.onclick = () => {
                if (typeof app.stepBackOneEditheStage === 'function') {
                    app.stepBackOneEditheStage();
                }
            };
        }

        const btnChangeCourse = document.getElementById('eh-btn-change-course');
        if (btnChangeCourse) {
            btnChangeCourse.onclick = () => {
                if (typeof app.openIdentityModuleForEdit === 'function') {
                    app.openIdentityModuleForEdit();
                } else {
                    app.setFocusPhase('editing_identity');
                    if (app.els.course) (app.els.course as HTMLInputElement).focus();
                }
            };
        }

        const btnOpenMatCentral = document.getElementById('eh-btn-open-material-central');
        if (btnOpenMatCentral) {
            btnOpenMatCentral.onclick = () => {
                if (isEditheLocked || anyBusy) return;
                if (typeof app.openCentralMaterialDrawer === 'function') {
                    app.openCentralMaterialDrawer();
                } else {
                    app.editheInteractionSource = 'edithe_help';
                    app.showMaterialBox = true;
                    session.interactionMode = 'edithe_help';
                    app.setFocusPhase('edithe_active');
                    const matArea = document.getElementById('eh-material-text-central') as HTMLTextAreaElement | null;
                    if (matArea) matArea.focus();
                }
            };
        }

        previewEl.querySelectorAll('.eh-select-provisional-btn').forEach(btn => {
            (btn as HTMLButtonElement).onclick = () => {
                if (isDefAccepted || anyBusy) return;
                const optId = (btn as HTMLElement).getAttribute('data-option-id') || '';
                if (optId && typeof app.selectProvisionalOptionFromEdithe10 === 'function') {
                    app.selectProvisionalOptionFromEdithe10(optId);
                }
            };
        });

        const defReadCheckbox = document.getElementById('eh-definitive-read-checkbox') as HTMLInputElement | null;
        if (defReadCheckbox) {
            defReadCheckbox.onchange = () => {
                if (isDefAccepted || anyBusy) return;
                if (typeof app.toggleDefinitiveDeclaration === 'function') {
                    app.toggleDefinitiveDeclaration(Boolean(defReadCheckbox.checked));
                }
            };
        }

        const btnDefinitiveConfirm = document.getElementById('eh-btn-definitive-confirm') as HTMLButtonElement | null;
        if (btnDefinitiveConfirm) {
            btnDefinitiveConfirm.onclick = () => {
                if (isDefAccepted || anyBusy) return;
                const optId = btnDefinitiveConfirm.getAttribute('data-option-id') || '';
                if (optId && typeof app.confirmOptionFromEdithe10 === 'function') {
                    app.confirmOptionFromEdithe10(optId);
                }
            };
        }

        previewEl.querySelectorAll('.eh-pick-theme-btn').forEach(btn => {
            (btn as HTMLButtonElement).onclick = () => {
                if (isDefAccepted || anyBusy) return;
                const idx = Number((btn as HTMLElement).getAttribute('data-theme-idx'));
                const picked = session.generatedThemes10[idx];
                if (picked) {
                    app.selectThemeFromEdithe10(picked);
                }
            };
        });
    }
};
