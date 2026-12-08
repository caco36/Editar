import { type Express, type Request, type Response } from "express";
import fs from "fs/promises";
import path from "path";

export type ChecklistItemStatus = "pendente" | "em_andamento" | "concluido";
export type ChecklistStageStatus = "pendente" | "em_andamento" | "validada";

export interface LaunchChecklistItem {
    id: string;
    code: string;
    title: string;
    description: string;
    status: ChecklistItemStatus;
    evidenceNote: string;
    updatedAt: string;
}

export interface LaunchChecklistStage {
    id: string;
    order: number;
    title: string;
    objective: string;
    status: ChecklistStageStatus;
    verificationReport: string;
    verifiedAt: string | null;
    items: LaunchChecklistItem[];
}

export interface LaunchChecklistSnapshot {
    label: string;
    timestamp: string;
    stages: LaunchChecklistStage[];
}

export interface LaunchChecklistData {
    version: number;
    stages: LaunchChecklistStage[];
    undoStack: LaunchChecklistSnapshot[];
    updatedAt: string;
}

export interface LaunchChecklistOptions {
    rootDir: string;
    filePath?: string;
}

const MAX_UNDO_STEPS = 30;

function nowIso(): string {
    return new Date().toISOString();
}

function createDefaultStages(): LaunchChecklistStage[] {
    const ts = nowIso();
    return [
        {
            id: "etapa_1",
            order: 1,
            title: "ETAPA 1 — Qualidade ABNT, Citações e Refinamento no Editor",
            objective: "Garantir que o texto gerado, editado e conferido pelo aluno atenda à ABNT antes da exportação.",
            status: "em_andamento",
            verificationReport: "",
            verifiedAt: null,
            items: [
                {
                    id: "chk_1_1",
                    code: "1.1",
                    title: "Checklist Rigoroso ABNT (Automático / 0 tokens)",
                    description: "Cruzamento entre citações (AUTOR, ano) no texto e lista de Referências, alerta de citações diretas > 3 linhas, extensão do Resumo (150–500 palavras) e elementos obrigatórios NBR 14724.",
                    status: "pendente",
                    evidenceNote: "",
                    updatedAt: ts,
                },
                {
                    id: "chk_1_2",
                    code: "1.2",
                    title: "Busca e Inclusão Manual de Referências (NBR 6023)",
                    description: "Painel no Editor para pesquisar fontes adicionais ou cadastrar manualmente livro/artigo/site e inserir a citação no parágrafo.",
                    status: "pendente",
                    evidenceNote: "",
                    updatedAt: ts,
                },
                {
                    id: "chk_1_3",
                    code: "1.3",
                    title: "Refinamento Pontual pela Edithe",
                    description: "Ações por seção/trecho (Expandir, Resumir, Corrigir Tom Acadêmico e Gramática) com comparação Antes x Depois antes de aplicar.",
                    status: "pendente",
                    evidenceNote: "",
                    updatedAt: ts,
                },
                {
                    id: "chk_1_4",
                    code: "1.4",
                    title: "Histórico Automático de Versões por Seção",
                    description: "Snapshots automáticos antes de alterações assistidas e restauração de versão anterior com 1 clique.",
                    status: "pendente",
                    evidenceNote: "",
                    updatedAt: ts,
                },
                {
                    id: "chk_1_5",
                    code: "1.5",
                    title: "Checagem de Originalidade / Similaridade Interna",
                    description: "Detector determinístico de trechos repetidos ou sem atribuição de fonte antes da exportação final.",
                    status: "pendente",
                    evidenceNote: "",
                    updatedAt: ts,
                },
            ],
        },
        {
            id: "etapa_2",
            order: 2,
            title: "ETAPA 2 — Autenticação, Nuvem e Proteção Admin (PWA + Letra Alfa)",
            objective: "Conectar acesso real de assinantes do ecossistema Letra Alfa, persistência segura e bloqueio de ferramentas técnicas ao usuário final.",
            status: "validada",
            verificationReport: "Validado oficialmente por Antonio: Autenticação real scrypt, Bearer tokens em memória, persistência em nuvem por usuário, isolamento RBAC aluno vs admin, resgate de vouchers, cota de IA no servidor e Guia do Aluno & Agente SILA de Suporte Interativo validados.",
            verifiedAt: ts,
            items: [
                {
                    id: "chk_2_1",
                    code: "2.1",
                    title: "Autenticação Real de Usuários",
                    description: "Substituição do login simulado por sessão autenticada integrada ao portal Letra Alfa / provedor escolhido.",
                    status: "concluido",
                    evidenceNote: "Validado e aprovado pelo usuário.",
                    updatedAt: ts,
                },
                {
                    id: "chk_2_2",
                    code: "2.2",
                    title: "Persistência de Projetos em Nuvem",
                    description: "Sincronização segura dos projetos por usuário sem perder o funcionamento offline-first do PWA.",
                    status: "concluido",
                    evidenceNote: "Validado e aprovado pelo usuário.",
                    updatedAt: ts,
                },
                {
                    id: "chk_2_3",
                    code: "2.3",
                    title: "Separação de Perfil (Aluno vs. Administrador)",
                    description: "Ocultar abas internas de Configurações (Caderno de Erros, Auditoria, Logs, MPL/TSAC) para contas de alunos.",
                    status: "concluido",
                    evidenceNote: "Validado e aprovado pelo usuário.",
                    updatedAt: ts,
                },
                {
                    id: "chk_2_4",
                    code: "2.4",
                    title: "Controle de Plano e Cota de IA no Servidor",
                    description: "Autorização de consumo da API Gemini no backend vinculada ao plano ativo do usuário.",
                    status: "concluido",
                    evidenceNote: "Validado e aprovado pelo usuário.",
                    updatedAt: ts,
                },
            ],
        },
        {
            id: "etapa_3",
            order: 3,
            title: "ETAPA 3 — Homologação Final de Exportação e Liberação Comercial",
            objective: "Validar documentos finais PDF/DOCX, vitrine SILA e emitir relatório final de prontidão.",
            status: "em_andamento",
            verificationReport: "",
            verifiedAt: null,
            items: [
                {
                    id: "chk_3_1",
                    code: "3.1",
                    title: "Auditoria Completa de PDF e DOCX",
                    description: "Validação ponta a ponta com capa, logo institucional, ficha catalográfica, resumo/abstract, sumário, referências e Fase 4.",
                    status: "pendente",
                    evidenceNote: "",
                    updatedAt: ts,
                },
                {
                    id: "chk_3_2",
                    code: "3.2",
                    title: "Saneamento Final do Painel SILA",
                    description: "Conferência de navegação pública, badges de módulos futuros e ausência de links quebrados.",
                    status: "pendente",
                    evidenceNote: "",
                    updatedAt: ts,
                },
                {
                    id: "chk_3_3",
                    code: "3.3",
                    title: "Relatório Final de Liberação para Produção",
                    description: "Bateria integral aprovada e checklist 100% assinado antes de publicar em produção.",
                    status: "pendente",
                    evidenceNote: "",
                    updatedAt: ts,
                },
            ],
        },
    ];
}

function cloneStages(stages: LaunchChecklistStage[]): LaunchChecklistStage[] {
    return stages.map((st) => ({
        ...st,
        items: st.items.map((it) => ({ ...it })),
    }));
}

function sanitizeItemStatus(val: unknown): ChecklistItemStatus {
    const raw = String(val || "").toLowerCase().trim();
    if (raw === "concluido" || raw === "em_andamento" || raw === "pendente") return raw;
    return "pendente";
}

function normalizeData(raw: any): LaunchChecklistData {
    const defaults = createDefaultStages();
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.stages) || raw.stages.length === 0) {
        return {
            version: 1,
            stages: defaults,
            undoStack: [],
            updatedAt: nowIso(),
        };
    }

    const stages: LaunchChecklistStage[] = defaults.map((defStage) => {
        const found = raw.stages.find((s: any) => s?.id === defStage.id);
        if (!found) return defStage;
        const stStatus = String(found.status || "").toLowerCase();
        const validStatus: ChecklistStageStatus =
            stStatus === "validada" || stStatus === "em_andamento" || stStatus === "pendente"
                ? (stStatus as ChecklistStageStatus)
                : defStage.status;

        const items = defStage.items.map((defItem) => {
            const rawItem = Array.isArray(found.items)
                ? found.items.find((i: any) => i?.id === defItem.id)
                : null;
            if (!rawItem) return defItem;
            return {
                ...defItem,
                status: sanitizeItemStatus(rawItem.status),
                evidenceNote: String(rawItem.evidenceNote || "").trim(),
                updatedAt: String(rawItem.updatedAt || defItem.updatedAt),
            };
        });

        return {
            ...defStage,
            status: validStatus,
            verificationReport: String(found.verificationReport || "").trim(),
            verifiedAt: found.verifiedAt ? String(found.verifiedAt) : null,
            items,
        };
    });

    const undoStack: LaunchChecklistSnapshot[] = Array.isArray(raw.undoStack)
        ? raw.undoStack.slice(-MAX_UNDO_STEPS)
        : [];

    return {
        version: 1,
        stages,
        undoStack,
        updatedAt: String(raw.updatedAt || nowIso()),
    };
}

export class LaunchChecklistStore {
    private readonly filePath: string;
    private writeQueue: Promise<void> = Promise.resolve();

    constructor(filePath: string) {
        this.filePath = filePath;
    }

    private async withLock<T>(fn: () => Promise<T>): Promise<T> {
        const prev = this.writeQueue;
        let release!: () => void;
        this.writeQueue = new Promise<void>((res) => {
            release = res;
        });
        await prev;
        try {
            return await fn();
        } finally {
            release();
        }
    }

    private async readOrInit(): Promise<LaunchChecklistData> {
        await fs.mkdir(path.dirname(this.filePath), { recursive: true });
        try {
            const raw = await fs.readFile(this.filePath, "utf-8");
            return normalizeData(JSON.parse(raw));
        } catch {
            const fresh = normalizeData(null);
            await fs.writeFile(this.filePath, JSON.stringify(fresh, null, 2), "utf-8");
            return fresh;
        }
    }

    private async write(data: LaunchChecklistData): Promise<void> {
        data.updatedAt = nowIso();
        await fs.mkdir(path.dirname(this.filePath), { recursive: true });
        await fs.writeFile(this.filePath, JSON.stringify(data, null, 2), "utf-8");
    }

    private pushUndo(data: LaunchChecklistData, label: string): void {
        data.undoStack.push({
            label,
            timestamp: nowIso(),
            stages: cloneStages(data.stages),
        });
        if (data.undoStack.length > MAX_UNDO_STEPS) {
            data.undoStack = data.undoStack.slice(-MAX_UNDO_STEPS);
        }
    }

    public isStageUnlocked(data: LaunchChecklistData, stageId: string): boolean {
        const sorted = [...data.stages].sort((a, b) => a.order - b.order);
        const idx = sorted.findIndex((s) => s.id === stageId);
        if (idx <= 0) return idx === 0;
        return sorted.slice(0, idx).every((prev) => prev.status === "validada");
    }

    private buildPublicSnapshot(data: LaunchChecklistData) {
        const sorted = [...data.stages].sort((a, b) => a.order - b.order);
        const totalItems = sorted.reduce((acc, st) => acc + st.items.length, 0);
        const doneItems = sorted.reduce(
            (acc, st) => acc + st.items.filter((i) => i.status === "concluido").length,
            0
        );
        const validatedStages = sorted.filter((st) => st.status === "validada").length;

        return {
            version: data.version,
            updatedAt: data.updatedAt,
            canUndo: data.undoStack.length > 0,
            lastUndoLabel: data.undoStack.length > 0 ? data.undoStack[data.undoStack.length - 1].label : null,
            summary: {
                totalStages: sorted.length,
                validatedStages,
                totalItems,
                doneItems,
            },
            stages: sorted.map((st) => ({
                ...st,
                unlocked: this.isStageUnlocked(data, st.id),
            })),
        };
    }

    public async getSnapshot() {
        return this.withLock(async () => {
            const data = await this.readOrInit();
            return this.buildPublicSnapshot(data);
        });
    }

    public async updateItem(
        itemId: string,
        patch: { status?: ChecklistItemStatus; evidenceNote?: string }
    ) {
        return this.withLock(async () => {
            const data = await this.readOrInit();
            let targetStage: LaunchChecklistStage | undefined;
            let targetItem: LaunchChecklistItem | undefined;

            for (const st of data.stages) {
                const found = st.items.find((i) => i.id === itemId);
                if (found) {
                    targetStage = st;
                    targetItem = found;
                    break;
                }
            }
            if (!targetStage || !targetItem) {
                throw new Error("Item do checklist não encontrado.");
            }
            if (!this.isStageUnlocked(data, targetStage.id)) {
                throw new Error(
                    `A ${targetStage.title} está bloqueada até a validação com relatório verificado da etapa anterior.`
                );
            }

            this.pushUndo(data, `Atualizar item ${targetItem.code}`);
            if (patch.status !== undefined) {
                targetItem.status = sanitizeItemStatus(patch.status);
            }
            if (patch.evidenceNote !== undefined) {
                targetItem.evidenceNote = String(patch.evidenceNote || "").trim().slice(0, 1200);
            }
            targetItem.updatedAt = nowIso();

            if (targetStage.status === "validada" && targetItem.status !== "concluido") {
                targetStage.status = "em_andamento";
                targetStage.verifiedAt = null;
            } else if (targetStage.status === "pendente" && targetItem.status !== "pendente") {
                targetStage.status = "em_andamento";
            }

            await this.write(data);
            return this.buildPublicSnapshot(data);
        });
    }

    public async validateStage(stageId: string, verificationReport: string) {
        return this.withLock(async () => {
            const data = await this.readOrInit();
            const stage = data.stages.find((s) => s.id === stageId);
            if (!stage) {
                throw new Error("Etapa do checklist não encontrada.");
            }
            if (!this.isStageUnlocked(data, stage.id)) {
                throw new Error("Não é possível validar esta etapa antes de validar a etapa anterior.");
            }
            const pendingItems = stage.items.filter((i) => i.status !== "concluido");
            if (pendingItems.length > 0) {
                const codes = pendingItems.map((p) => p.code).join(", ");
                throw new Error(`Conclua todos os itens da etapa antes de validar (pendentes: ${codes}).`);
            }
            const cleanReport = String(verificationReport || "").trim();
            if (cleanReport.length < 10) {
                throw new Error("Informe um relatório verificado objetivo (mínimo 10 caracteres) para validar a etapa.");
            }

            this.pushUndo(data, `Validar ${stage.id}`);
            stage.status = "validada";
            stage.verificationReport = cleanReport.slice(0, 4000);
            stage.verifiedAt = nowIso();

            const nextStage = data.stages.find((s) => s.order === stage.order + 1);
            if (nextStage && nextStage.status === "pendente") {
                nextStage.status = "em_andamento";
            }

            await this.write(data);
            return this.buildPublicSnapshot(data);
        });
    }

    public async reopenStage(stageId: string) {
        return this.withLock(async () => {
            const data = await this.readOrInit();
            const stage = data.stages.find((s) => s.id === stageId);
            if (!stage) {
                throw new Error("Etapa do checklist não encontrada.");
            }

            this.pushUndo(data, `Reabrir ${stage.id}`);
            stage.status = "em_andamento";
            stage.verifiedAt = null;
            // Etapas posteriores que estavam validadas voltam a aguardar revalidação
            data.stages.forEach((s) => {
                if (s.order > stage.order && s.status === "validada") {
                    s.status = "pendente";
                    s.verifiedAt = null;
                }
            });

            await this.write(data);
            return this.buildPublicSnapshot(data);
        });
    }

    public async undo() {
        return this.withLock(async () => {
            const data = await this.readOrInit();
            const snap = data.undoStack.pop();
            if (!snap) {
                return { undone: false, checklist: this.buildPublicSnapshot(data) };
            }
            data.stages = cloneStages(snap.stages);
            await this.write(data);
            return { undone: true, label: snap.label, checklist: this.buildPublicSnapshot(data) };
        });
    }
}

export function registerLaunchChecklistRoutes(app: Express, options: LaunchChecklistOptions) {
    const filePath = options.filePath || path.join(options.rootDir, "docs", "launch-checklist.json");
    const store = new LaunchChecklistStore(filePath);

    app.get("/api/launch-checklist", async (_req: Request, res: Response) => {
        try {
            const checklist = await store.getSnapshot();
            res.json({ ok: true, checklist });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || err) });
        }
    });

    app.patch("/api/launch-checklist/items/:itemId", async (req: Request, res: Response) => {
        try {
            const itemId = decodeURIComponent(String(req.params.itemId || ""));
            const checklist = await store.updateItem(itemId, req.body || {});
            res.json({ ok: true, checklist });
        } catch (err: any) {
            const msg = String(err?.message || err);
            const status = msg.includes("não encontrado") ? 404 : msg.includes("bloqueada") ? 409 : 400;
            res.status(status).json({ ok: false, error: msg });
        }
    });

    app.post("/api/launch-checklist/stages/:stageId/validate", async (req: Request, res: Response) => {
        try {
            const stageId = decodeURIComponent(String(req.params.stageId || ""));
            const report = String(req.body?.verificationReport || "");
            const checklist = await store.validateStage(stageId, report);
            res.json({ ok: true, checklist });
        } catch (err: any) {
            const msg = String(err?.message || err);
            const status = msg.includes("não encontrada") ? 404 : 400;
            res.status(status).json({ ok: false, error: msg });
        }
    });

    app.post("/api/launch-checklist/stages/:stageId/reopen", async (req: Request, res: Response) => {
        try {
            const stageId = decodeURIComponent(String(req.params.stageId || ""));
            const checklist = await store.reopenStage(stageId);
            res.json({ ok: true, checklist });
        } catch (err: any) {
            res.status(404).json({ ok: false, error: String(err?.message || err) });
        }
    });

    app.post("/api/launch-checklist/undo", async (_req: Request, res: Response) => {
        try {
            const out = await store.undo();
            res.json({ ok: true, ...out });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || err) });
        }
    });

    return store;
}
