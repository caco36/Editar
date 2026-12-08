import express, { type Express, type Request, type Response } from "express";
import fs from "fs/promises";
import path from "path";

export type ErrorUrgency = "critica" | "alta" | "media" | "baixa";
export type ErrorStatus = "aberto" | "em_discussao" | "corrigido";
export type ErrorAuthor = "usuario" | "agente";

export const DEFAULT_ERROR_CATEGORIES = [
    "Layout e Interface",
    "Edithe e Fluxo",
    "Estrutura ABNT e Paginação",
    "Geração de Texto",
    "Exportação PDF/DOCX",
    "Outros",
] as const;

export interface ErrorRegistryItem {
    id: string;
    seq: number;
    code: string;
    category: string;
    urgency: ErrorUrgency;
    status: ErrorStatus;
    author: ErrorAuthor;
    title: string;
    description: string;
    location: string;
    discussionNote: string;
    createdAt: string;
    updatedAt: string;
}

export interface ErrorRegistrySnapshot {
    label: string;
    timestamp: string;
    nextSeq: number;
    items: ErrorRegistryItem[];
}

export interface ErrorRegistryData {
    version: number;
    nextSeq: number;
    categories: string[];
    items: ErrorRegistryItem[];
    undoStack: ErrorRegistrySnapshot[];
    redoStack: ErrorRegistrySnapshot[];
    updatedAt: string;
}

export interface ErrorRegistryOptions {
    rootDir: string;
    registryFilePath?: string;
    standaloneHtmlPath?: string;
}

const MAX_UNDO_STEPS = 40;

const URGENCY_ORDER: Record<ErrorUrgency, number> = {
    critica: 0,
    alta: 1,
    media: 2,
    baixa: 3,
};

function sanitizeUrgency(val: unknown): ErrorUrgency {
    const raw = String(val || "").toLowerCase().trim();
    if (raw === "critica" || raw === "alta" || raw === "media" || raw === "baixa") {
        return raw;
    }
    return "media";
}

function sanitizeStatus(val: unknown): ErrorStatus {
    const raw = String(val || "").toLowerCase().trim();
    if (raw === "aberto" || raw === "em_discussao" || raw === "corrigido") {
        return raw;
    }
    return "aberto";
}

function sanitizeAuthor(val: unknown): ErrorAuthor {
    return String(val || "").toLowerCase().trim() === "agente" ? "agente" : "usuario";
}

function sanitizeCategory(val: unknown, categories: string[]): string {
    const raw = String(val || "").trim();
    if (!raw) return "Outros";
    const match = categories.find((c) => c.toLowerCase() === raw.toLowerCase());
    return match || raw;
}

function formatCode(seq: number): string {
    return `ERR-${String(Math.max(1, seq)).padStart(3, "0")}`;
}

function cloneItems(items: ErrorRegistryItem[]): ErrorRegistryItem[] {
    return items.map((item) => ({ ...item }));
}

function createEmptyRegistry(): ErrorRegistryData {
    return {
        version: 1,
        nextSeq: 1,
        categories: [...DEFAULT_ERROR_CATEGORIES],
        items: [],
        undoStack: [],
        redoStack: [],
        updatedAt: new Date().toISOString(),
    };
}

function normalizeRegistry(raw: any): ErrorRegistryData {
    const base = createEmptyRegistry();
    if (!raw || typeof raw !== "object") return base;

    const categories: string[] = Array.isArray(raw.categories) && raw.categories.length > 0
        ? Array.from(new Set<string>(raw.categories.map((c: any) => String(c || "").trim()).filter(Boolean)))
        : [...DEFAULT_ERROR_CATEGORIES];

    const items: ErrorRegistryItem[] = Array.isArray(raw.items)
        ? raw.items.map((it: any, idx: number) => {
              const seq = Math.max(1, Number(it?.seq) || idx + 1);
              return {
                  id: String(it?.id || `err-${seq}-${Date.now()}`),
                  seq,
                  code: String(it?.code || formatCode(seq)),
                  category: sanitizeCategory(it?.category, categories),
                  urgency: sanitizeUrgency(it?.urgency),
                  status: sanitizeStatus(it?.status),
                  author: sanitizeAuthor(it?.author),
                  title: String(it?.title || "Sem título").trim(),
                  description: String(it?.description || "").trim(),
                  location: String(it?.location || "").trim(),
                  discussionNote: String(it?.discussionNote || "").trim(),
                  createdAt: String(it?.createdAt || new Date().toISOString()),
                  updatedAt: String(it?.updatedAt || new Date().toISOString()),
              };
          })
        : [];

    const maxSeqInItems = items.reduce((mx, it) => Math.max(mx, it.seq), 0);
    const nextSeq = Math.max(Number(raw.nextSeq) || 1, maxSeqInItems + 1);

    const undoStack: ErrorRegistrySnapshot[] = Array.isArray(raw.undoStack)
        ? raw.undoStack.slice(-MAX_UNDO_STEPS).map((snap: any) => ({
              label: String(snap?.label || "Ação anterior"),
              timestamp: String(snap?.timestamp || new Date().toISOString()),
              nextSeq: Math.max(1, Number(snap?.nextSeq) || nextSeq),
              items: Array.isArray(snap?.items) ? cloneItems(snap.items) : [],
          }))
        : [];

    const redoStack: ErrorRegistrySnapshot[] = Array.isArray(raw.redoStack)
        ? raw.redoStack.slice(-MAX_UNDO_STEPS).map((snap: any) => ({
              label: String(snap?.label || "Ação refeita"),
              timestamp: String(snap?.timestamp || new Date().toISOString()),
              nextSeq: Math.max(1, Number(snap?.nextSeq) || nextSeq),
              items: Array.isArray(snap?.items) ? cloneItems(snap.items) : [],
          }))
        : [];

    return {
        version: 1,
        nextSeq,
        categories,
        items,
        undoStack,
        redoStack,
        updatedAt: String(raw.updatedAt || new Date().toISOString()),
    };
}

function buildPublicPayload(data: ErrorRegistryData) {
    const lastUndo = data.undoStack.length > 0 ? data.undoStack[data.undoStack.length - 1] : null;
    const lastRedo = data.redoStack.length > 0 ? data.redoStack[data.redoStack.length - 1] : null;
    return {
        version: data.version,
        nextSeq: data.nextSeq,
        categories: data.categories,
        items: data.items,
        updatedAt: data.updatedAt,
        canUndo: data.undoStack.length > 0,
        undoCount: data.undoStack.length,
        lastUndoLabel: lastUndo?.label || null,
        canRedo: data.redoStack.length > 0,
        redoCount: data.redoStack.length,
        lastRedoLabel: lastRedo?.label || null,
    };
}

export class ErrorRegistryStore {
    private filePath: string;
    private writeLock: Promise<void> = Promise.resolve();

    constructor(filePath: string) {
        this.filePath = filePath;
    }

    private runExclusive<T>(fn: () => Promise<T>): Promise<T> {
        const next = this.writeLock.then(fn, fn);
        this.writeLock = next.then(
            () => undefined,
            () => undefined
        );
        return next;
    }

    private async readUnlocked(): Promise<ErrorRegistryData> {
        try {
            const raw = await fs.readFile(this.filePath, "utf-8");
            return normalizeRegistry(JSON.parse(raw));
        } catch (err: any) {
            if (err?.code === "ENOENT") {
                const fresh = createEmptyRegistry();
                await this.writeUnlocked(fresh);
                return fresh;
            }
            throw err;
        }
    }

    private async writeUnlocked(data: ErrorRegistryData): Promise<void> {
        await fs.mkdir(path.dirname(this.filePath), { recursive: true });
        data.updatedAt = new Date().toISOString();
        await fs.writeFile(this.filePath, JSON.stringify(data, null, 2), "utf-8");
    }

    private pushUndoSnapshot(data: ErrorRegistryData, label: string) {
        data.undoStack.push({
            label,
            timestamp: new Date().toISOString(),
            nextSeq: data.nextSeq,
            items: cloneItems(data.items),
        });
        if (data.undoStack.length > MAX_UNDO_STEPS) {
            data.undoStack = data.undoStack.slice(-MAX_UNDO_STEPS);
        }
        data.redoStack = [];
    }

    async getSnapshot() {
        return this.runExclusive(async () => {
            const data = await this.readUnlocked();
            return buildPublicPayload(data);
        });
    }

    async addItem(input: {
        title: string;
        description?: string;
        category?: string;
        urgency?: ErrorUrgency | string;
        status?: ErrorStatus | string;
        author?: ErrorAuthor | string;
        location?: string;
        discussionNote?: string;
    }) {
        return this.runExclusive(async () => {
            const title = String(input.title || "").trim();
            if (!title) {
                throw new Error("Título do erro é obrigatório.");
            }
            const data = await this.readUnlocked();
            const category = sanitizeCategory(input.category, data.categories);
            if (!data.categories.includes(category)) {
                data.categories.push(category);
            }

            const seq = data.nextSeq;
            const code = formatCode(seq);
            this.pushUndoSnapshot(data, `Registrar ${code}`);

            const now = new Date().toISOString();
            const item: ErrorRegistryItem = {
                id: `err-${seq}-${Date.now().toString(36)}`,
                seq,
                code,
                category,
                urgency: sanitizeUrgency(input.urgency),
                status: sanitizeStatus(input.status),
                author: sanitizeAuthor(input.author),
                title,
                description: String(input.description || "").trim(),
                location: String(input.location || "").trim(),
                discussionNote: String(input.discussionNote || "").trim(),
                createdAt: now,
                updatedAt: now,
            };

            data.items.push(item);
            data.nextSeq = seq + 1;
            await this.writeUnlocked(data);
            return { item, registry: buildPublicPayload(data) };
        });
    }

    async updateItem(
        id: string,
        patch: Partial<{
            title: string;
            description: string;
            category: string;
            urgency: ErrorUrgency | string;
            status: ErrorStatus | string;
            author: ErrorAuthor | string;
            location: string;
            discussionNote: string;
        }>
    ) {
        return this.runExclusive(async () => {
            const data = await this.readUnlocked();
            const idx = data.items.findIndex((it) => it.id === id);
            if (idx === -1) {
                throw new Error("Registro de erro não encontrado.");
            }
            const current = data.items[idx];
            this.pushUndoSnapshot(data, `Alterar ${current.code}`);

            const nextCategory =
                patch.category !== undefined
                    ? sanitizeCategory(patch.category, data.categories)
                    : current.category;
            if (!data.categories.includes(nextCategory)) {
                data.categories.push(nextCategory);
            }

            const updated: ErrorRegistryItem = {
                ...current,
                title: patch.title !== undefined ? String(patch.title).trim() || current.title : current.title,
                description: patch.description !== undefined ? String(patch.description).trim() : current.description,
                category: nextCategory,
                urgency: patch.urgency !== undefined ? sanitizeUrgency(patch.urgency) : current.urgency,
                status: patch.status !== undefined ? sanitizeStatus(patch.status) : current.status,
                author: patch.author !== undefined ? sanitizeAuthor(patch.author) : current.author,
                location: patch.location !== undefined ? String(patch.location).trim() : current.location,
                discussionNote: patch.discussionNote !== undefined ? String(patch.discussionNote).trim() : current.discussionNote,
                updatedAt: new Date().toISOString(),
            };

            data.items[idx] = updated;
            await this.writeUnlocked(data);
            return { item: updated, registry: buildPublicPayload(data) };
        });
    }

    async deleteItem(id: string) {
        return this.runExclusive(async () => {
            const data = await this.readUnlocked();
            const idx = data.items.findIndex((it) => it.id === id);
            if (idx === -1) {
                throw new Error("Registro de erro não encontrado.");
            }
            const removed = data.items[idx];
            this.pushUndoSnapshot(data, `Excluir ${removed.code}`);
            data.items.splice(idx, 1);
            await this.writeUnlocked(data);
            return { removed, registry: buildPublicPayload(data) };
        });
    }

    async bulkAction(params: {
        action: "set_status" | "set_urgency" | "delete" | "clear_resolved";
        ids?: string[];
        value?: string;
    }) {
        return this.runExclusive(async () => {
            const data = await this.readUnlocked();
            const idSet = new Set(Array.isArray(params.ids) ? params.ids : []);

            if (params.action === "clear_resolved") {
                const resolvedCount = data.items.filter((it) => it.status === "corrigido").length;
                if (resolvedCount === 0) {
                    return { affected: 0, registry: buildPublicPayload(data) };
                }
                this.pushUndoSnapshot(data, `Limpar ${resolvedCount} corrigido(s)`);
                data.items = data.items.filter((it) => it.status !== "corrigido");
                await this.writeUnlocked(data);
                return { affected: resolvedCount, registry: buildPublicPayload(data) };
            }

            const targets = data.items.filter((it) => idSet.has(it.id));
            if (targets.length === 0) {
                return { affected: 0, registry: buildPublicPayload(data) };
            }

            if (params.action === "delete") {
                this.pushUndoSnapshot(data, `Excluir ${targets.length} erro(s)`);
                data.items = data.items.filter((it) => !idSet.has(it.id));
                await this.writeUnlocked(data);
                return { affected: targets.length, registry: buildPublicPayload(data) };
            }

            if (params.action === "set_status") {
                const nextStatus = sanitizeStatus(params.value);
                this.pushUndoSnapshot(data, `Alterar status de ${targets.length} erro(s)`);
                const now = new Date().toISOString();
                data.items = data.items.map((it) =>
                    idSet.has(it.id) ? { ...it, status: nextStatus, updatedAt: now } : it
                );
                await this.writeUnlocked(data);
                return { affected: targets.length, registry: buildPublicPayload(data) };
            }

            if (params.action === "set_urgency") {
                const nextUrgency = sanitizeUrgency(params.value);
                this.pushUndoSnapshot(data, `Alterar urgência de ${targets.length} erro(s)`);
                const now = new Date().toISOString();
                data.items = data.items.map((it) =>
                    idSet.has(it.id) ? { ...it, urgency: nextUrgency, updatedAt: now } : it
                );
                await this.writeUnlocked(data);
                return { affected: targets.length, registry: buildPublicPayload(data) };
            }

            throw new Error("Ação em lote inválida.");
        });
    }

    async undo() {
        return this.runExclusive(async () => {
            const data = await this.readUnlocked();
            if (data.undoStack.length === 0) {
                return { undone: false, label: null, registry: buildPublicPayload(data) };
            }
            const snap = data.undoStack.pop()!;
            data.redoStack.push({
                label: snap.label,
                timestamp: new Date().toISOString(),
                nextSeq: data.nextSeq,
                items: cloneItems(data.items),
            });
            if (data.redoStack.length > MAX_UNDO_STEPS) {
                data.redoStack = data.redoStack.slice(-MAX_UNDO_STEPS);
            }
            data.items = cloneItems(snap.items);
            data.nextSeq = snap.nextSeq;
            await this.writeUnlocked(data);
            return { undone: true, label: snap.label, registry: buildPublicPayload(data) };
        });
    }

    async redo() {
        return this.runExclusive(async () => {
            const data = await this.readUnlocked();
            if (data.redoStack.length === 0) {
                return { redone: false, label: null, registry: buildPublicPayload(data) };
            }
            const snap = data.redoStack.pop()!;
            data.undoStack.push({
                label: snap.label,
                timestamp: new Date().toISOString(),
                nextSeq: data.nextSeq,
                items: cloneItems(data.items),
            });
            if (data.undoStack.length > MAX_UNDO_STEPS) {
                data.undoStack = data.undoStack.slice(-MAX_UNDO_STEPS);
            }
            data.items = cloneItems(snap.items);
            data.nextSeq = snap.nextSeq;
            await this.writeUnlocked(data);
            return { redone: true, label: snap.label, registry: buildPublicPayload(data) };
        });
    }

    async exportMarkdown(onlyOpen: boolean = true): Promise<string> {
        const data = await this.readUnlocked();
        const filtered = onlyOpen
            ? data.items.filter((it) => it.status !== "corrigido")
            : data.items;
        const sorted = [...filtered].sort((a, b) => {
            const u = URGENCY_ORDER[a.urgency] - URGENCY_ORDER[b.urgency];
            return u !== 0 ? u : a.seq - b.seq;
        });

        const lines: string[] = [
            `# Lista de Erros para Correção em Lote (${sorted.length} registro(s))`,
            "",
        ];
        sorted.forEach((it, idx) => {
            const urgMap: Record<ErrorUrgency, string> = {
                critica: "CRÍTICA",
                alta: "ALTA",
                media: "MÉDIA",
                baixa: "BAIXA",
            };
            const auth = it.author === "agente" ? "Agente" : "Usuário";
            lines.push(
                `${idx + 1}. [${it.code}] [${urgMap[it.urgency]}] (${it.category}${it.location ? ` · ${it.location}` : ""} · ${auth}) — **${it.title}**`
            );
            if (it.description) lines.push(`   - Detalhes: ${it.description}`);
            if (it.discussionNote) lines.push(`   - Discussão/Urgência: ${it.discussionNote}`);
        });
        return lines.join("\n");
    }
}

export function registerErrorRegistryRoutes(app: Express, options: ErrorRegistryOptions) {
    const registryFilePath =
        options.registryFilePath || path.join(options.rootDir, "docs", "error-registry.json");
    const standaloneHtmlPath =
        options.standaloneHtmlPath || path.join(options.rootDir, "standalone", "erros.html");

    const store = new ErrorRegistryStore(registryFilePath);
    const router = express.Router();

    router.get("/erros", async (_req: Request, res: Response) => {
        try {
            res.sendFile(standaloneHtmlPath);
        } catch (err: any) {
            res.status(500).send(`Erro ao abrir página de erros: ${String(err?.message || err)}`);
        }
    });

    router.get("/erros.html", async (_req: Request, res: Response) => {
        try {
            res.sendFile(standaloneHtmlPath);
        } catch (err: any) {
            res.status(500).send(`Erro ao abrir página de erros: ${String(err?.message || err)}`);
        }
    });

    router.get("/api/error-registry", async (_req: Request, res: Response) => {
        try {
            const registry = await store.getSnapshot();
            res.json({ ok: true, registry });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || err) });
        }
    });

    router.post("/api/error-registry/items", async (req: Request, res: Response) => {
        try {
            const result = await store.addItem(req.body || {});
            res.status(201).json({ ok: true, ...result });
        } catch (err: any) {
            res.status(400).json({ ok: false, error: String(err?.message || err) });
        }
    });

    router.patch("/api/error-registry/items/:id", async (req: Request, res: Response) => {
        try {
            const result = await store.updateItem(String(req.params.id || ""), req.body || {});
            res.json({ ok: true, ...result });
        } catch (err: any) {
            const status = String(err?.message || "").includes("não encontrado") ? 404 : 400;
            res.status(status).json({ ok: false, error: String(err?.message || err) });
        }
    });

    router.delete("/api/error-registry/items/:id", async (req: Request, res: Response) => {
        try {
            const result = await store.deleteItem(String(req.params.id || ""));
            res.json({ ok: true, ...result });
        } catch (err: any) {
            const status = String(err?.message || "").includes("não encontrado") ? 404 : 400;
            res.status(status).json({ ok: false, error: String(err?.message || err) });
        }
    });

    router.post("/api/error-registry/bulk", async (req: Request, res: Response) => {
        try {
            const result = await store.bulkAction(req.body || {});
            res.json({ ok: true, ...result });
        } catch (err: any) {
            res.status(400).json({ ok: false, error: String(err?.message || err) });
        }
    });

    router.post("/api/error-registry/undo", async (_req: Request, res: Response) => {
        try {
            const result = await store.undo();
            res.json({ ok: true, ...result });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || err) });
        }
    });

    router.post("/api/error-registry/redo", async (_req: Request, res: Response) => {
        try {
            const result = await store.redo();
            res.json({ ok: true, ...result });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || err) });
        }
    });

    router.get("/api/error-registry/export", async (req: Request, res: Response) => {
        try {
            const onlyOpen = req.query.all !== "1";
            const markdown = await store.exportMarkdown(onlyOpen);
            res.type("text/markdown; charset=utf-8").send(markdown);
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || err) });
        }
    });

    app.use(router);
    return store;
}
