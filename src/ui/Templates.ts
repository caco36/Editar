import { AcademicEngine } from "../logic/AcademicEngine.js";
import { sortAbntReferencesAlphabetically } from "../logic/AbntQualityAudit.js";
import { getProfileMetadata, normalizeAbntDocumentProfile } from "../logic/AbntStructureCatalog.js";
import { Orchestrator } from "../services/Orchestrator.js";
import { EditorQualityToolsUI } from "./EditorQualityToolsUI.js";

const escapeAttr = (value: unknown): string =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

const escapeHtmlText = (value: unknown): string =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

export const Templates = {
    renderPageTitle(title: string, icon: string = 'fa-pen-nib', subtitle: string = 'Preenchimento normativo no padrão ABNT') {
        return `
            <div class="ed-paper-head">
                <div class="ed-paper-head-info">
                    <div class="ed-paper-head-title">
                        <i class="fas ${icon}" style="color:var(--g-accent); font-size:1rem;"></i>
                        <span>${escapeHtmlText(title)}</span>
                    </div>
                    <div class="ed-paper-head-sub">${escapeHtmlText(subtitle)}</div>
                </div>
            </div>
        `;
    },

    renderFormCapa(app: any) {
        const themeParts = (app.state.theme || "TÍTULO : Subtítulo").split(':');
        const mainTitle = app.state.editorContent['meta_title'] || themeParts[0].trim();
        const subTitle = app.state.editorContent['meta_subtitle'] || (themeParts[1] ? themeParts[1].trim() : "");
        const institution = app.state.editorContent['meta_institution'] || "";
        const headerText = app.state.editorContent['meta_header_text'] || "";
        const repeatHeader = app.state.editorContent['meta_header_repeat'] === '1';
        const logoDataUrl = app.state.editorContent['meta_logo_dataurl'] || "";
        const student = app.state.editorContent['meta_student'] || "";
        const city = app.state.editorContent['meta_city'] || "";
        const year = app.state.editorContent['meta_year'] || new Date().getFullYear().toString();
        const advisor = app.state.editorContent['meta_advisor'] || app.state.editorContent['meta_board_1'] || "";
        const nature = app.state.editorContent['meta_nature'] || "";
        const showInst = app.state.currentSection === 'Capa';
        const pageTitle = showInst ? 'Capa & Cabeçalho Institucional' : 'Folha de Rosto';

        app.els.edDynamicArea.innerHTML = `
            <div class="ed-paper-card">
                ${this.renderPageTitle(pageTitle, 'fa-id-card', 'Dados de identificação exibidos diretamente na folha A4, PDF e DOCX')}
                <div class="ed-form-box">
                    ${showInst ? `
                        <div style="padding:14px; border:1px dashed #cbd5e1; border-radius:12px; background:#f8fafc; display:flex; flex-direction:column; gap:12px;">
                            <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
                                <div>
                                    <div class="ed-label" style="margin-bottom:4px;">Cabeçalho com Logo da Instituição</div>
                                    <div style="font-size:0.75rem; color:#64748b;">Envie o brasão ou logotipo institucional (PNG/JPG) para exibição na Capa, PDF e DOCX.</div>
                                </div>
                                <div style="display:flex; align-items:center; gap:8px;">
                                    <input type="file" id="inp-logo-file" accept="image/png,image/jpeg,image/webp" style="max-width:215px; font-size:0.75rem;">
                                    ${logoDataUrl ? `<button type="button" id="btn-logo-clear" class="ws-btn-ui" style="background:#fee2e2; color:#b91c1c; padding:6px 10px;">Remover</button>` : ''}
                                </div>
                            </div>
                            ${logoDataUrl ? `
                                <div style="display:flex; align-items:center; gap:12px;">
                                    <img id="logo-preview-thumb" src="${escapeAttr(logoDataUrl)}" alt="Logo Institucional" style="max-height:56px; max-width:140px; border-radius:6px; border:1px solid #e2e8f0; background:#fff; padding:4px;">
                                    <span style="font-size:0.75rem; color:#059669; font-weight:700;"><i class="fas fa-check-circle"></i> Logo carregado no documento</span>
                                </div>
                            ` : ''}
                            <div class="ed-input-group">
                                <label class="ed-label">Texto de Cabeçalho Institucional (Opcional)</label>
                                <input type="text" class="ed-form-input" id="inp-header-text" value="${escapeAttr(headerText)}" placeholder="Ex: MINISTÉRIO DA EDUCAÇÃO · INSTITUTO FEDERAL · CURSO DE PEDAGOGIA">
                            </div>
                            <label style="display:flex; align-items:center; gap:8px; font-size:0.8rem; font-weight:700; color:#1e293b; cursor:pointer;">
                                <input type="checkbox" id="chk-header-repeat" ${repeatHeader ? 'checked' : ''} style="width:16px; height:16px; accent-color:#0a192f;">
                                <span>Exibir cabeçalho institucional também no topo das folhas textuais (modelo institucional)</span>
                            </label>
                        </div>
                        <div class="ed-input-group"><label class="ed-label">Nome da Instituição</label><input type="text" class="ed-form-input" id="inp-inst" value="${escapeAttr(institution)}" placeholder="Ex: Universidade Federal..."></div>
                    ` : ''}
                    <div class="ed-input-group"><label class="ed-label">Nome do Autor</label><input type="text" class="ed-form-input" id="inp-student" value="${escapeAttr(student)}" placeholder="Nome completo do autor"></div>
                    <div class="ed-input-group"><label class="ed-label">Título</label><input type="text" class="ed-form-input" id="inp-title" value="${escapeAttr(mainTitle)}"></div>
                    <div class="ed-input-group"><label class="ed-label">Subtítulo</label><input type="text" class="ed-form-input" id="inp-sub" value="${escapeAttr(subTitle)}"></div>
                    ${!showInst ? `
                        <div class="ed-input-group"><label class="ed-label">Orientador(a)</label><input type="text" class="ed-form-input" id="inp-advisor" value="${escapeAttr(advisor)}" placeholder="Ex: Prof. Dr. Fulano de Tal"></div>
                        <div class="ed-input-group"><label class="ed-label">Nota de Apresentação (Natureza e Objetivo · NBR 14724)</label><textarea class="ed-textarea" style="min-height:110px;" id="inp-nature" placeholder="Trabalho de Conclusão de Curso apresentado à instituição como requisito parcial para obtenção do título acadêmico...">${escapeHtmlText(nature)}</textarea></div>
                    ` : ''}
                    <div class="ed-form-row">
                        <div class="ed-input-group"><label class="ed-label">Cidade</label><input type="text" class="ed-form-input" id="inp-city" value="${escapeAttr(city)}" placeholder="Ex: São Paulo"></div>
                        <div class="ed-input-group"><label class="ed-label">Ano</label><input type="text" class="ed-form-input" id="inp-year" value="${escapeAttr(year)}"></div>
                    </div>
                </div>
            </div>
        `;
        const bind = (id: string, key: string) => {
            const el = document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement | null;
            if (el) el.oninput = () => {
                app.state.editorContent[key] = el.value;
                if (!app.demoMode && app.state?.paidWorkFinalizedSaved) app.state.paidWorkFinalizedSaved = false;
                app.update();
                app.save();
                app.syncEditorPreview();
                app.renderEditorSidebar?.();
            };
        };
        if (showInst) {
            bind('inp-inst', 'meta_institution');
            bind('inp-header-text', 'meta_header_text');
            const chkRepeat = document.getElementById('chk-header-repeat') as HTMLInputElement | null;
            if (chkRepeat) {
                chkRepeat.onchange = () => {
                    app.state.editorContent['meta_header_repeat'] = chkRepeat.checked ? '1' : '0';
                    app.save();
                    app.syncEditorPreview();
                };
            }
            const logoInp = document.getElementById('inp-logo-file') as HTMLInputElement | null;
            if (logoInp) {
                logoInp.onchange = () => {
                    const file = logoInp.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                        const dataUrl = String(reader.result || '');
                        if (dataUrl.startsWith('data:image/')) {
                            app.state.editorContent['meta_logo_dataurl'] = dataUrl;
                            app.save();
                            app.syncEditorUI();
                        }
                    };
                    reader.readAsDataURL(file);
                };
            }
            const clearBtn = document.getElementById('btn-logo-clear') as HTMLButtonElement | null;
            if (clearBtn) {
                clearBtn.onclick = () => {
                    delete app.state.editorContent['meta_logo_dataurl'];
                    app.save();
                    app.syncEditorUI();
                };
            }
        } else {
            bind('inp-advisor', 'meta_advisor');
            bind('inp-nature', 'meta_nature');
        }
        bind('inp-student', 'meta_student');
        bind('inp-title', 'meta_title');
        bind('inp-sub', 'meta_subtitle');
        bind('inp-city', 'meta_city');
        bind('inp-year', 'meta_year');
    },

    renderFormFichaCatalografica(app: any) {
        const ec = app.state.editorContent || {};
        const citeName = ec['meta_cite_name'] || '';
        const cdu = ec['meta_ficha_cdu'] || 'CDU 001.8';
        const crb = ec['meta_ficha_crb'] || 'Registro bibliográfico elaborado conforme padrão ABNT / AACR2';
        const fichaText = ec['Ficha Catalográfica'] || '';

        app.els.edDynamicArea.innerHTML = `
            <div class="ed-paper-card">
                <div class="ed-paper-head">
                    <div class="ed-paper-head-info">
                        <div class="ed-paper-head-title">
                            <i class="fas fa-book-bookmark" style="color:var(--g-accent); font-size:1rem;"></i>
                            <span>Ficha Catalográfica (Verso da Folha de Rosto)</span>
                        </div>
                        <div class="ed-paper-head-sub">Elemento obrigatório pela NBR 14724 — preenchimento automático ou com registro CRB da biblioteca</div>
                    </div>
                    <button type="button" id="btn-ficha-edithe" class="ed-ai-btn">
                        <i class="fas fa-wand-magic-sparkles"></i> Gerar / Ajustar com Edithe
                    </button>
                </div>
                <div id="ficha-feedback" class="eh-inline-alert" style="display:none; margin-top:0;"></div>
                <div class="ed-form-box">
                    <div class="ed-form-row">
                        <div class="ed-input-group"><label class="ed-label">Entrada do Autor (Sobrenome, Nome)</label><input type="text" class="ed-form-input" id="inp-ficha-cite" value="${escapeAttr(citeName)}" placeholder="Ex: SILVA, Maria Clara"></div>
                        <div class="ed-input-group"><label class="ed-label">Classificação CDU / CDD</label><input type="text" class="ed-form-input" id="inp-ficha-cdu" value="${escapeAttr(cdu)}" placeholder="Ex: CDU 371.3"></div>
                    </div>
                    <div class="ed-input-group"><label class="ed-label">Registro CRB / Nota do Bibliotecário</label><input type="text" class="ed-form-input" id="inp-ficha-crb" value="${escapeAttr(crb)}" placeholder="Ex: Bibliotecária Responsável — CRB-7/0000"></div>
                    <div class="ed-input-group"><label class="ed-label">Texto da Ficha Catalográfica (opcional — gera automático no PDF/DOCX se vazio)</label><textarea class="ed-textarea" style="min-height:240px;" id="inp-ficha-text" placeholder="Clique em 'Gerar / Ajustar com Edithe' ou cole a ficha emitida pela biblioteca da sua instituição...">${escapeHtmlText(fichaText)}</textarea></div>
                </div>
            </div>
        `;

        const bind = (id: string, key: string) => {
            const el = document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement | null;
            if (el) el.oninput = () => {
                app.state.editorContent[key] = el.value;
                if (!app.demoMode && app.state?.paidWorkFinalizedSaved) app.state.paidWorkFinalizedSaved = false;
                app.save();
                app.syncEditorPreview();
                app.renderEditorSidebar?.();
            };
        };
        bind('inp-ficha-cite', 'meta_cite_name');
        bind('inp-ficha-cdu', 'meta_ficha_cdu');
        bind('inp-ficha-crb', 'meta_ficha_crb');
        bind('inp-ficha-text', 'Ficha Catalográfica');

        const btnEdithe = document.getElementById('btn-ficha-edithe') as HTMLButtonElement | null;
        const feedbackEl = document.getElementById('ficha-feedback') as HTMLElement | null;
        if (btnEdithe) {
            btnEdithe.onclick = () => {
                const author = (ec['meta_student'] || 'AUTOR, Nome do').trim();
                const derivedCite = citeName || `${author.split(/\s+/).slice(-1)[0]?.toUpperCase() || 'AUTOR'}, ${author}`;
                const title = (ec['meta_title'] || app.state.theme?.split(':')[0] || 'TÍTULO DO TRABALHO').trim();
                const subtitle = (ec['meta_subtitle'] || app.state.theme?.split(':')[1] || '').trim();
                const city = (ec['meta_city'] || 'Cidade').trim();
                const year = (ec['meta_year'] || String(new Date().getFullYear())).trim();
                const inst = (ec['meta_institution'] || 'Instituição de Ensino').trim();
                const advisor = (ec['meta_advisor'] || ec['meta_board_1'] || 'Orientador(a)').trim();
                const keys = (ec['Resumo (Vernáculo)_keywords'] || `${app.state.course || 'Pesquisa Acadêmica'}.`).trim();
                const generatedFicha =
                    `${derivedCite}\n` +
                    `    ${title}${subtitle ? `: ${subtitle}` : ''} / ${author}. — ${city}, ${year}.\n` +
                    `    ${app.state.pages || 22} f.\n\n` +
                    `    Orientador(a): ${advisor}.\n` +
                    `    Trabalho de Conclusão de Curso (${app.state.course || 'Graduação'}) — ${inst}, ${city}, ${year}.\n\n` +
                    `    1. ${keys.replace(/\./g, '  ')}\n` +
                    `    I. Título.   ${cdu || 'CDU 001.8'}`;
                if (!ec['meta_cite_name']) {
                    app.state.editorContent['meta_cite_name'] = derivedCite;
                    const citeEl = document.getElementById('inp-ficha-cite') as HTMLInputElement | null;
                    if (citeEl) citeEl.value = derivedCite;
                }
                app.state.editorContent['Ficha Catalográfica'] = generatedFicha;
                const ta = document.getElementById('inp-ficha-text') as HTMLTextAreaElement | null;
                if (ta) ta.value = generatedFicha;
                app.save();
                app.syncEditorPreview();
                app.renderEditorSidebar?.();
                if (feedbackEl) {
                    feedbackEl.innerText = 'Ficha catalográfica estruturada no padrão ABNT/AACR2 (0 tokens gastos). Ajuste o número CRB quando emitido pela biblioteca.';
                    feedbackEl.style.display = 'block';
                }
            };
        }
    },

    renderFormAutores(app: any) {
        const student = app.state.editorContent['meta_student'] || "";
        const citeName = app.state.editorContent['meta_cite_name'] || "";
        const bio = app.state.editorContent['meta_bio'] || "";
        const isArtigo = normalizeAbntDocumentProfile(app.state?.documentProfile) === 'artigo_nbr6022';
        app.els.edDynamicArea.innerHTML = `
            <div class="ed-paper-card">
                ${this.renderPageTitle(
                    isArtigo ? 'Autores & Filiação (NBR 6022)' : 'Autoria & Biografia',
                    'fa-user-graduate',
                    isArtigo
                        ? 'Cabeçalho oficial de abertura do artigo científico: autoria, titulação, vínculo institucional, e-mail e ORCID'
                        : 'Página institucional/opcional de apresentação curricular do autor'
                )}
                <div class="ed-form-box">
                    <div class="ed-input-group"><label class="ed-label">Nome Completo</label><input type="text" class="ed-form-input" id="inp-student-aut" value="${escapeAttr(student)}"></div>
                    <div class="ed-input-group"><label class="ed-label">Nome em Citações</label><input type="text" class="ed-form-input" id="inp-cite-name" value="${escapeAttr(citeName)}" placeholder="Ex: SILVA, João"></div>
                    <div class="ed-input-group"><label class="ed-label">${isArtigo ? 'Filiação Institucional, E-mail e Minicurrículo' : 'Biografia'}</label><textarea class="ed-textarea" style="min-height:180px;" id="inp-bio" placeholder="${isArtigo ? 'Ex: Graduanda em Pedagogia pela Universidade Federal... E-mail: autora@universidade.edu.br · ORCID: 0000-0000-0000-0000' : 'Breve currículo ou nota biográfica...'}">${escapeHtmlText(bio)}</textarea></div>
                </div>
            </div>
        `;
        const bind = (id: string, key: string) => {
            const el = document.getElementById(id) as any;
            if (el) el.oninput = () => {
                app.state.editorContent[key] = el.value;
                if (!app.demoMode && app.state?.paidWorkFinalizedSaved) app.state.paidWorkFinalizedSaved = false;
                app.save();
                app.syncEditorPreview();
                app.renderEditorSidebar?.();
            };
        };
        bind('inp-student-aut', 'meta_student');
        bind('inp-cite-name', 'meta_cite_name');
        bind('inp-bio', 'meta_bio');
    },

    renderFormEpigrafe(app: any) {
        const quote = app.state.editorContent['Epígrafe'] || "";
        const author = app.state.editorContent['Epígrafe_Author'] || "";

        app.els.edDynamicArea.innerHTML = `
            <div class="ed-paper-card">
                <div class="ed-paper-head">
                    <div class="ed-paper-head-info">
                        <div class="ed-paper-head-title">
                            <i class="fas fa-quote-left" style="color:var(--g-accent); font-size:1rem;"></i>
                            <span>Epígrafe (Opcional · Fase 4)</span>
                        </div>
                        <div class="ed-paper-head-sub">Citação de abertura alinhada à norma ABNT — você pode redigir ou pedir sugestão à Edithe</div>
                    </div>
                    <button type="button" id="btn-epigrafe-edithe" class="ed-ai-btn">
                        <i class="fas fa-wand-magic-sparkles"></i> Sugerir com Edithe
                    </button>
                </div>
                <div id="epigrafe-feedback" class="eh-inline-alert" style="display:none; margin-top:0;"></div>
                <div class="ed-form-box">
                    <div class="ed-input-group">
                        <label class="ed-label">Citação (Epígrafe)</label>
                        <textarea class="ed-textarea" style="min-height:200px;" id="inp-epigrafe" placeholder="Insira a frase...">${escapeHtmlText(quote)}</textarea>
                    </div>
                    <div class="ed-input-group">
                        <label class="ed-label">Autor da Citação</label>
                        <input type="text" class="ed-form-input" id="inp-epigrafe-author" value="${escapeAttr(author)}" placeholder="Ex: Albert Einstein">
                    </div>
                </div>
            </div>
        `;

        const txtArea = document.getElementById('inp-epigrafe') as HTMLTextAreaElement;
        const autInput = document.getElementById('inp-epigrafe-author') as HTMLInputElement;
        const feedbackEl = document.getElementById('epigrafe-feedback') as HTMLElement | null;
        const btnEdithe = document.getElementById('btn-epigrafe-edithe') as HTMLButtonElement | null;

        if (txtArea) txtArea.oninput = () => { app.state.editorContent['Epígrafe'] = txtArea.value; if (!app.demoMode && app.state?.paidWorkFinalizedSaved) app.state.paidWorkFinalizedSaved = false; app.save(); app.syncEditorPreview(); app.renderEditorSidebar?.(); };
        if (autInput) autInput.oninput = () => { app.state.editorContent['Epígrafe_Author'] = autInput.value; if (!app.demoMode && app.state?.paidWorkFinalizedSaved) app.state.paidWorkFinalizedSaved = false; app.save(); app.syncEditorPreview(); app.renderEditorSidebar?.(); };

        if (btnEdithe) {
            btnEdithe.onclick = async () => {
                if (app.demoMode) {
                    app.showDemoBlockedModal('A sugestão da Edithe com IA está bloqueada no Modo Teste (0 API). Você pode editar manualmente, salvar e exportar PDF/DOCX normalmente.');
                    return;
                }
                if (typeof app.isPaidAutonomousWorkCompleted === 'function' && !app.isPaidAutonomousWorkCompleted()) {
                    app.showDemoBlockedModal('Aguarde os agentes escritores concluírem 100% do trabalho na Fase 3 antes de acionar a Edithe.');
                    return;
                }
                if (app.state?.paidWorkFinalizedSaved) {
                    app.showDemoBlockedModal('O trabalho completo já foi salvo para impressão. As chamadas à Edithe IA foram encerradas.');
                    return;
                }
                if (feedbackEl) feedbackEl.style.display = 'none';
                const orig = btnEdithe.innerHTML;
                btnEdithe.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Edithe escrevendo...';
                btnEdithe.disabled = true;
                try {
                    const orch = new Orchestrator();
                    const res = await orch.generateOptionalOrInstitutionalPage({
                        sectionTitle: 'Epígrafe',
                        course: app.state.course,
                        theme: app.state.theme,
                        editorContent: app.state.editorContent,
                        instruction: 'Sugira uma epígrafe acadêmica breve e pertinente ao tema, no formato "Citação" seguida do nome do autor na última linha.',
                    });
                    if (res.success && res.content) {
                        const lines = res.content.split(/\n+/).map((l) => l.trim()).filter(Boolean);
                        const last = lines.length > 1 ? lines[lines.length - 1].replace(/[()]/g, '') : '';
                        const body = lines.length > 1 ? lines.slice(0, -1).join(' ').replace(/^["“]|["”]$/g, '') : res.content;
                        app.state.editorContent['Epígrafe'] = body;
                        if (last) app.state.editorContent['Epígrafe_Author'] = last;
                        if (txtArea) txtArea.value = body;
                        if (autInput && last) autInput.value = last;
                        app.save();
                        app.syncEditorPreview();
                        app.renderEditorSidebar?.();
                    }
                } catch (err: any) {
                    if (feedbackEl) {
                        feedbackEl.innerText = String(err?.message || err || 'Erro ao consultar Edithe.');
                        feedbackEl.style.display = 'block';
                    }
                } finally {
                    btnEdithe.innerHTML = orig;
                    btnEdithe.disabled = false;
                }
            };
        }
    },

    renderSimplePage(app: any, section: string) {
        const isRef = section.toLowerCase() === 'referências' || section.toLowerCase() === 'referencias';
        const content = isRef
            ? (app.state.editorContent['Referências'] || app.state.editorContent['REFERÊNCIAS'] || "")
            : (app.state.editorContent[section] || "");
        const placeholder = isRef ? 'Cole suas referências aqui (padrão ABNT NBR 6023)...' : `Redija aqui sua seção "${section}" ou peça ajuda à Edithe...`;
        const subtitle = isRef
            ? 'Lista final de fontes citadas no trabalho (ABNT NBR 6023)'
            : `Edição de página opcional/institucional (${section}) · Assistência Edithe disponível`;

        app.els.edDynamicArea.innerHTML = `
            <div class="ed-paper-card">
                <div class="ed-paper-head">
                    <div class="ed-paper-head-info">
                        <div class="ed-paper-head-title">
                            <i class="fas ${isRef ? 'fa-bookmark' : 'fa-file-lines'}" style="color:var(--g-accent); font-size:1rem;"></i>
                            <span>${escapeHtmlText(section)}</span>
                        </div>
                        <div class="ed-paper-head-sub">${escapeHtmlText(subtitle)}</div>
                    </div>
                    ${
                        isRef
                            ? `<div class="ed-ai-actions">
                                <button type="button" id="btn-ref-open-modal" class="ed-ai-btn">
                                    <i class="fas fa-book-medical"></i> Buscar / Cadastrar NBR 6023
                                </button>
                                <button type="button" id="btn-ref-sort-az" class="ed-ai-btn ed-ai-btn-sec">
                                    <i class="fas fa-arrow-down-a-z"></i> Ordenar A–Z
                                </button>
                            </div>`
                            : `<button type="button" id="btn-optional-edithe-help" class="ed-ai-btn">
                                <i class="fas fa-wand-magic-sparkles"></i> Redigir / Ajustar com Edithe
                            </button>`
                    }
                </div>
                ${!isRef ? `
                    <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                        <input type="text" class="ed-form-input" id="inp-optional-edithe-note" style="height:40px; font-size:0.85rem; flex:1;" placeholder="Orientação opcional para a Edithe (ex: citar meus pais na dedicatória, termo da UFPR...)">
                    </div>
                    <div id="simple-edithe-feedback" class="eh-inline-alert" style="display:none; margin-top:0;"></div>
                ` : ''}
                <div class="ed-form-box">
                    <div class="ed-input-group">
                        <label class="ed-label">Conteúdo de ${escapeHtmlText(section)}</label>
                        <textarea class="ed-textarea" style="min-height:440px;" id="inp-simple-text" placeholder="${escapeAttr(placeholder)}">${escapeHtmlText(content)}</textarea>
                    </div>
                </div>
            </div>
        `;
        const txtArea = document.getElementById('inp-simple-text') as HTMLTextAreaElement;
        if (txtArea) txtArea.oninput = () => {
            app.state.editorContent[section] = txtArea.value;
            if (isRef && 'REFERÊNCIAS' in app.state.editorContent && section !== 'REFERÊNCIAS') {
                delete app.state.editorContent['REFERÊNCIAS'];
            }
            if (!app.demoMode && app.state?.paidWorkFinalizedSaved) app.state.paidWorkFinalizedSaved = false;
            app.save();
            app.syncEditorPreview();
            app.renderEditorSidebar?.();
        };

        const btnRefModal = document.getElementById('btn-ref-open-modal') as HTMLButtonElement | null;
        if (btnRefModal) {
            btnRefModal.onclick = () => {
                EditorQualityToolsUI.openQualityModal(app, 'references');
            };
        }
        const btnRefSort = document.getElementById('btn-ref-sort-az') as HTMLButtonElement | null;
        if (btnRefSort) {
            btnRefSort.onclick = () => {
                const raw = app.state.editorContent['Referências'] || app.state.editorContent['REFERÊNCIAS'] || txtArea?.value || '';
                const sorted = sortAbntReferencesAlphabetically(raw);
                app.state.editorContent['Referências'] = sorted;
                if ('REFERÊNCIAS' in app.state.editorContent) delete app.state.editorContent['REFERÊNCIAS'];
                if (txtArea) txtArea.value = sorted;
                app.save();
                app.syncEditorPreview();
                app.renderEditorSidebar?.();
            };
        }

        const btnEdithe = document.getElementById('btn-optional-edithe-help') as HTMLButtonElement | null;
        const noteInput = document.getElementById('inp-optional-edithe-note') as HTMLInputElement | null;
        const feedbackEl = document.getElementById('simple-edithe-feedback') as HTMLElement | null;
        if (btnEdithe) {
            btnEdithe.onclick = async () => {
                if (app.demoMode) {
                    app.showDemoBlockedModal('A edição assistida pela Edithe com IA está bloqueada no Modo Teste (0 API). Você pode editar manualmente, salvar e exportar PDF/DOCX normalmente.');
                    return;
                }
                if (typeof app.isPaidAutonomousWorkCompleted === 'function' && !app.isPaidAutonomousWorkCompleted()) {
                    app.showDemoBlockedModal('Aguarde os agentes escritores concluírem 100% do trabalho na Fase 3 antes de acionar a Edithe.');
                    return;
                }
                if (app.state?.paidWorkFinalizedSaved) {
                    app.showDemoBlockedModal('O trabalho completo já foi salvo para impressão. As chamadas à Edithe IA foram encerradas.');
                    return;
                }
                if (feedbackEl) feedbackEl.style.display = 'none';
                const orig = btnEdithe.innerHTML;
                btnEdithe.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Edithe redigindo...';
                btnEdithe.disabled = true;
                try {
                    const orch = new Orchestrator();
                    const res = await orch.generateOptionalOrInstitutionalPage({
                        sectionTitle: section,
                        course: app.state.course,
                        theme: app.state.theme,
                        editorContent: app.state.editorContent,
                        instruction: noteInput?.value?.trim() || undefined,
                    });
                    if (res.success && res.content) {
                        app.state.editorContent[section] = res.content;
                        if (txtArea) txtArea.value = res.content;
                        app.save();
                        app.syncEditorPreview();
                        app.renderEditorSidebar?.();
                        if (feedbackEl) {
                            feedbackEl.innerText = `Página "${section}" redigida/ajustada pela Edithe. Você pode revisar livremente antes de exportar.`;
                            feedbackEl.style.display = 'block';
                        }
                    } else if (feedbackEl) {
                        feedbackEl.innerText = `A Edithe não retornou conteúdo para "${section}".`;
                        feedbackEl.style.display = 'block';
                    }
                } catch (err: any) {
                    if (feedbackEl) {
                        feedbackEl.innerText = String(err?.message || err || 'Erro ao acionar Edithe nesta página.');
                        feedbackEl.style.display = 'block';
                    }
                } finally {
                    btnEdithe.innerHTML = orig;
                    btnEdithe.disabled = false;
                }
            };
        }
    },

    renderFormResumo(app: any) {
        const section = app.state.currentSection;
        const isAbstract = section.includes('Abstract');

        if (app.els.edTabsPlaceholder) {
            app.els.edTabsPlaceholder.innerHTML = `
                <div class="ws-hub-tabs">
                    <button type="button" class="ws-hub-tab ${!isAbstract ? 'active' : ''}" id="tab-resumo-pt">
                        <i class="fas fa-language"></i> Resumo (Vernáculo)
                    </button>
                    <button type="button" class="ws-hub-tab ${isAbstract ? 'active' : ''}" id="tab-resumo-en">
                        <i class="fas fa-globe"></i> Abstract (Inglês)
                    </button>
                </div>
            `;

            const tabPt = document.getElementById('tab-resumo-pt');
            const tabEn = document.getElementById('tab-resumo-en');

            if (tabPt) tabPt.onclick = () => {
                app.state.currentSection = 'Resumo (Vernáculo)';
                app.syncEditorUI();
                app.renderEditorSidebar();
            };

            if (tabEn) tabEn.onclick = () => {
                app.state.currentSection = 'Abstract (Inglês)';
                app.syncEditorUI();
                app.renderEditorSidebar();
            };
        }

        const content = app.state.editorContent[section] || "";
        const keywords = app.state.editorContent[section + '_keywords'] || "";
        const documentProfile = normalizeAbntDocumentProfile(app.state?.documentProfile);
        const profileMeta = getProfileMetadata(documentProfile);

        app.els.edDynamicArea.innerHTML = `
            <div class="ed-paper-card">
                <div class="ed-paper-head">
                    <div class="ed-paper-head-info">
                        <div class="ed-paper-head-title">
                            <i class="fas fa-language" style="color:var(--g-accent); font-size:1rem;"></i>
                            <span>${isAbstract ? 'Abstract (Inglês)' : 'Resumo (Português)'}</span>
                        </div>
                        <div class="ed-paper-head-sub">${isAbstract ? `Parágrafo único em língua estrangeira de ${profileMeta.resumoMinWords} a ${profileMeta.resumoMaxWords} palavras (${profileMeta.shortCode} · NBR 6028:2021)` : `Parágrafo único de ${profileMeta.resumoMinWords} a ${profileMeta.resumoMaxWords} palavras (${profileMeta.shortCode} · NBR 6028:2021)`}</div>
                    </div>
                    <button type="button" id="btn-resumo-ai-generate" class="ed-ai-btn">
                        <i class="fas fa-wand-magic-sparkles"></i> ${isAbstract ? 'Gerar Abstract com IA' : 'Gerar Resumo com IA'}
                    </button>
                </div>
                <div id="resumo-ai-feedback" class="eh-inline-alert" style="display:none; margin-top:0;"></div>
                <div class="ed-form-box">
                    <div class="ed-input-group">
                        <label class="ed-label">${isAbstract ? 'Abstract Content' : 'Texto do Resumo'}</label>
                        <textarea class="ed-textarea" style="min-height:300px;" id="inp-resumo-text" placeholder="${isAbstract ? 'Type your abstract here (single paragraph)...' : 'Redija seu resumo aqui (parágrafo único)...'}">${escapeHtmlText(content)}</textarea>
                    </div>
                    <div class="ed-input-group">
                        <label class="ed-label">${isAbstract ? 'Keywords (NBR 6028:2021 — separated by semicolon or period)' : 'Palavras-chave (NBR 6028:2021 — separadas por ponto e vírgula ou ponto)'}</label>
                        <input type="text" class="ed-form-input" id="inp-resumo-keys" value="${escapeAttr(keywords)}" placeholder="${isAbstract ? 'Keyword 1; Keyword 2; Keyword 3.' : 'Palavra 1; Palavra 2; Palavra 3.'}">
                    </div>
                </div>
            </div>
        `;

        const txtArea = document.getElementById('inp-resumo-text') as HTMLTextAreaElement;
        const keyInput = document.getElementById('inp-resumo-keys') as HTMLInputElement;
        const btnAiResumo = document.getElementById('btn-resumo-ai-generate') as HTMLButtonElement | null;
        const feedbackEl = document.getElementById('resumo-ai-feedback') as HTMLElement | null;

        if (txtArea) {
            txtArea.oninput = () => { app.state.editorContent[section] = txtArea.value; if (!app.demoMode && app.state?.paidWorkFinalizedSaved) app.state.paidWorkFinalizedSaved = false; app.save(); app.syncEditorPreview(); app.renderEditorSidebar?.(); };
        }
        if (keyInput) {
            keyInput.oninput = () => { app.state.editorContent[section + '_keywords'] = keyInput.value; if (!app.demoMode && app.state?.paidWorkFinalizedSaved) app.state.paidWorkFinalizedSaved = false; app.save(); app.syncEditorPreview(); app.renderEditorSidebar?.(); };
        }

        if (btnAiResumo) {
            btnAiResumo.onclick = async () => {
                if (app.demoMode) {
                    app.showDemoBlockedModal('A geração do Resumo/Abstract com IA real está bloqueada no Modo Teste (0 API). Você pode editar manualmente, salvar e exportar PDF/DOCX normalmente.');
                    return;
                }
                if (typeof app.isPaidAutonomousWorkCompleted === 'function' && !app.isPaidAutonomousWorkCompleted()) {
                    app.showDemoBlockedModal('Use o botão "Gerar Todo o Texto (1 Ordem)" para que os agentes concluam integralmente o trabalho antes de edições individuais.');
                    return;
                }
                if (app.state?.paidWorkFinalizedSaved) {
                    app.showDemoBlockedModal('O trabalho completo já foi salvo para impressão. As chamadas à IA foram encerradas.');
                    return;
                }
                if (feedbackEl) feedbackEl.style.display = 'none';
                const orig = btnAiResumo.innerHTML;
                btnAiResumo.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Redigindo NBR 6028...';
                btnAiResumo.disabled = true;
                try {
                    const orch = new Orchestrator();
                    const res = await orch.generateResumoOrAbstract(isAbstract ? 'abstract' : 'resumo', {
                        course: app.state.course || 'Acadêmico',
                        theme: app.state.theme,
                        sumario: app.state.sumario,
                        matriz: app.state.matrizAtiva,
                        editorContent: app.state.editorContent,
                        documentProfile,
                    });
                    if (res.success && res.text) {
                        app.state.editorContent[section] = res.text;
                        if (res.keywords) {
                            app.state.editorContent[section + '_keywords'] = res.keywords;
                        }
                        if (txtArea) txtArea.value = res.text;
                        if (keyInput && res.keywords) keyInput.value = res.keywords;
                        app.save();
                        app.syncEditorPreview();
                        app.renderEditorSidebar?.();
                    } else if (feedbackEl) {
                        feedbackEl.innerText = 'A IA não retornou conteúdo para esta seção.';
                        feedbackEl.style.display = 'block';
                    }
                } catch (err: any) {
                    if (feedbackEl) {
                        feedbackEl.innerText = String(err?.message || err || 'Erro ao gerar com IA.');
                        feedbackEl.style.display = 'block';
                    }
                } finally {
                    btnAiResumo.innerHTML = orig;
                    btnAiResumo.disabled = false;
                }
            };
        }
    },

    renderFormAprovacao(app: any) {
        const date = app.state.editorContent['meta_approval_date'] || "";
        const board1 = app.state.editorContent['meta_board_1'] || "";
        const board2 = app.state.editorContent['meta_board_2'] || "";
        const board3 = app.state.editorContent['meta_board_3'] || "";
        app.els.edDynamicArea.innerHTML = `
            <div class="ed-paper-card">
                ${this.renderPageTitle('Folha de Aprovação', 'fa-check-double', 'Registro da banca examinadora e data de defesa')}
                <div class="ed-form-box">
                    <div class="ed-input-group"><label class="ed-label">Data Aprovação</label><input type="text" class="ed-form-input" id="inp-aprov-date" value="${escapeAttr(date)}" placeholder="Ex: 15 de novembro de 2026"></div>
                    <div class="ed-input-group"><label class="ed-label">Orientador</label><input type="text" class="ed-form-input" id="inp-board-1" value="${escapeAttr(board1)}" placeholder="Prof. Dr. ..."></div>
                    <div class="ed-input-group"><label class="ed-label">Banca 1</label><input type="text" class="ed-form-input" id="inp-board-2" value="${escapeAttr(board2)}"></div>
                    <div class="ed-input-group"><label class="ed-label">Banca 2</label><input type="text" class="ed-form-input" id="inp-board-3" value="${escapeAttr(board3)}"></div>
                </div>
            </div>
        `;
        const bind = (id: string, key: string) => {
            const el = document.getElementById(id) as HTMLInputElement;
            if (el) el.oninput = () => { app.state.editorContent[key] = el.value; if (!app.demoMode && app.state?.paidWorkFinalizedSaved) app.state.paidWorkFinalizedSaved = false; app.update(); app.save(); app.syncEditorPreview(); app.renderEditorSidebar?.(); };
        };
        bind('inp-aprov-date', 'meta_approval_date');
        bind('inp-board-1', 'meta_board_1');
        bind('inp-board-2', 'meta_board_2');
        bind('inp-board-3', 'meta_board_3');
    },

    renderSumarioView(app: any) {
        const content = app.state.editorContent['Sumário'] || app.state.sumario || "";
        const activeFont = app.state.docFont || 'Arial';
        const pagination = AcademicEngine.computeConvertedDocumentPagination({
            activeStructure: app.state.activeStructure,
            editorContent: app.state.editorContent,
            sumarioRaw: content,
            totalPages: app.state.pages || 22,
            docFont: activeFont,
            documentProfile: app.state.documentProfile,
        });
        const renderedHTML = AcademicEngine.renderTOC(content, app.state.pages, activeFont, {
            mode: 'converted_final',
            paginationState: app.state,
        });
        const offset = pagination.preTextual.preTextualOffset;
        const subtitle =
            pagination.preTextual.documentProfile === 'artigo_nbr6022'
                ? 'Artigo Científico (NBR 6022): numeração contínua a partir da pág. 1'
                : `Sumário Final convertido (ABNT): Introdução na pág. ${pagination.preTextual.textualStartPage} (+${offset} pág(s). pré-textuais contadas sem Capa e sem Ficha Catalográfica). Atualiza automaticamente ao inserir páginas na Fase 4.`;
        app.els.edDynamicArea.innerHTML = `
            <div class="ed-paper-card">
                ${this.renderPageTitle('Sumário Final (Numeração Integral)', 'fa-list-ol', subtitle)}
                <div style="width:100%; flex:1; overflow-y:auto; padding-right:8px;">${renderedHTML}</div>
            </div>
        `;
    }
};