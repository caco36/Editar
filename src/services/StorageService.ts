import { LetraAlfaPortalUI } from "../ui/LetraAlfaPortalUI.js";

export const STORAGE_KEY = 'genesis_master_final_v11';
export const LAST_DRAFT_KEY = 'genesis_last_draft_v1';
export const LIBRARY_KEY = 'genesis_library_v1';
export const DEMO_TEST_KEY = 'letra_alfa_demo_test_project_v1';

function sanitizeLoadedState(loaded: any) {
    if (!loaded || typeof loaded !== 'object') return null;
    const copy = { ...loaded };
    if (Array.isArray(copy.activeStructure)) {
        copy.activeStructure = copy.activeStructure.filter((sec: string) => !String(sec).toUpperCase().includes('RELATÓRIO'));
    }
    if (copy.editorContent && typeof copy.editorContent === 'object') {
        Object.keys(copy.editorContent).forEach(key => {
            if (key.toUpperCase().includes('RELATÓRIO')) {
                delete copy.editorContent[key];
            }
        });
    }
    if (copy.currentSection && String(copy.currentSection).toUpperCase().includes('RELATÓRIO')) {
        copy.currentSection = 'Capa';
    }
    return copy;
}

export function safeDeepClone<T>(obj: T): T {
    if (!obj || typeof obj !== 'object') return obj;
    try {
        if (typeof structuredClone === 'function') {
            return structuredClone(obj);
        }
    } catch {
        // Fallback para objetos com propriedades não clonáveis nativamente
    }
    try {
        return JSON.parse(JSON.stringify(obj));
    } catch {
        return { ...obj };
    }
}

export const StorageService = {
    hasActiveWork(candidate: any): boolean {
        if (!candidate || typeof candidate !== 'object') return false;
        const sess = candidate.editheSession;
        const hasEditheProgress = Boolean(
            sess && (
                (sess.startedForCourse && String(sess.startedForCourse).trim()) ||
                (Array.isArray(sess.generatedThemes10) && sess.generatedThemes10.length > 0) ||
                sess.rechoiceUsed ||
                sess.rechoiceInProgress ||
                sess.definitiveAcceptance?.accepted ||
                candidate.editheLink?.rechoiceUsed ||
                candidate.editheLink?.definitiveAccepted
            )
        );
        return Boolean(
            (candidate.course && String(candidate.course).trim()) ||
            (candidate.theme && String(candidate.theme).trim()) ||
            (candidate.sumario && String(candidate.sumario).trim()) ||
            hasEditheProgress
        );
    },

    save(state: any) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        if (this.hasActiveWork(state)) {
            localStorage.setItem(LAST_DRAFT_KEY, JSON.stringify(state));
        }
    },

    saveDemoTest(state: any) {
        try {
            localStorage.setItem(DEMO_TEST_KEY, JSON.stringify({
                course: state?.course,
                theme: state?.theme,
                pages: state?.pages,
                docFont: state?.docFont,
                documentProfile: state?.documentProfile,
                citationStyle: state?.citationStyle,
                sumario: state?.sumario,
                activeStructure: state?.activeStructure,
                editorContent: state?.editorContent,
                currentSection: state?.currentSection
            }));
        } catch {}
    },

    loadDemoTest(): any | null {
        try {
            const raw = localStorage.getItem(DEMO_TEST_KEY);
            if (!raw) return null;
            return sanitizeLoadedState(JSON.parse(raw));
        } catch {
            return null;
        }
    },

    clearDemoTest() {
        try {
            localStorage.removeItem(DEMO_TEST_KEY);
        } catch {}
    },
    
    load(app: any) {
        // Inicia a sessão sempre limpa na tela de Boas-Vindas, guardando eventual rascunho anterior para retomada opcional
        const rawCurrent = localStorage.getItem(STORAGE_KEY);
        const rawLastDraft = localStorage.getItem(LAST_DRAFT_KEY);
        let candidate: any = null;

        try {
            if (rawCurrent) candidate = JSON.parse(rawCurrent);
            if (!this.hasActiveWork(candidate) && rawLastDraft) {
                candidate = JSON.parse(rawLastDraft);
            }
        } catch {
            candidate = null;
        }

        const cleaned = sanitizeLoadedState(candidate);
        if (this.hasActiveWork(cleaned)) {
            app.savedDraft = cleaned;
        } else {
            app.savedDraft = null;
        }

        if (app?.els?.viewDashboard) {
            app.switchView('dashboard');
        } else {
            app.switchView('home');
        }
    },

    loadLibrary(app: any) { 
        const lib = localStorage.getItem(LIBRARY_KEY); 
        app.library = lib ? JSON.parse(lib) : []; 
        this.renderLibrary(app); 
    },

    saveToLibrary(app: any) {
        const nameInput = app.els.libName as HTMLInputElement;
        const name = nameInput.value.trim();
        if(!name) return alert("Erro: Dê um nome ao backup!");
        app.library.unshift({ id: Date.now(), name, date: new Date().toLocaleDateString(), data: safeDeepClone(app.state) });
        localStorage.setItem(LIBRARY_KEY, JSON.stringify(app.library));
        nameInput.value = "";
        this.renderLibrary(app);
    },

    deleteFromLibrary(app: any, id: number) { 
        if(confirm("Excluir backup?")) { 
            app.library = app.library.filter((p: any) => p.id !== id); 
            localStorage.setItem(LIBRARY_KEY, JSON.stringify(app.library)); 
            this.renderLibrary(app); 
        } 
    },

    renderLibrary(app: any) {
        if(!app.els.libList) return;
        app.els.libList.innerHTML = app.library.length ? "" : "<p style='font-size:0.65rem; text-align:center; opacity:0.5; margin-top:10px;'>Vazio.</p>";
        app.library.forEach((p: any) => {
            const item = document.createElement('div');
            item.className = "project-item";
            item.innerHTML = `<div class="project-info"><span class="project-name">${p.name}</span><span class="project-meta">${p.date}</span></div><div class="project-actions"><button class="btn-mini btn-mini-del"><i class="fas fa-trash-alt"></i></button></div>`;
            (item.querySelector('.project-info') as HTMLElement).onclick = () => app.loadFromLibrary(p);
            (item.querySelector('.btn-mini-del') as HTMLElement).onclick = (e) => { e.stopPropagation(); this.deleteFromLibrary(app, p.id); };
            app.els.libList.appendChild(item);
        });
    }
};