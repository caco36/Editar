import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type {
    EditheModule1HandoffRecord,
    RagDrawerDefinition,
    RagDrawerId,
    ScalableRagSnapshot,
    ThemesVaultBatchRecord,
    TsacCitationCard,
    ValidatedWorkRecord,
} from "./RagTypes.ts";
import { extractNormalizedKeywords } from "./ZeroToleranceVerifier.ts";

const ENGINE_VERSION = "1.0.0-scalable-rag";

const INITIAL_3_DRAWERS: RagDrawerDefinition[] = [
    {
        id: "works_validated",
        title: "Gaveta 1 — Acervo de Obras e Normas Validadas",
        description: "Referências aprovadas no Checklist Tolerância Zero (NBR 6023 + vigência normativa).",
        schemaVersion: 1,
        createdAt: new Date().toISOString(),
        coreDrawer: true,
    },
    {
        id: "tsac_citations",
        title: "Gaveta 2 — Fichas de Citação para o 'S' do TSAC",
        description: "Citações diretas, indiretas e comparativas históricas (NBR 10520) prontas para injeção nos capítulos.",
        schemaVersion: 1,
        createdAt: new Date().toISOString(),
        coreDrawer: true,
    },
    {
        id: "themes_vault",
        title: "Gaveta 3 — Cofre de Temas-E e Temas-Filho",
        description: "Armazena o Tema-E, o tema escolhido e os 10 temas remanescentes já vinculados às referências para futuros trabalhos.",
        schemaVersion: 1,
        createdAt: new Date().toISOString(),
        coreDrawer: true,
    },
];

/**
 * Armazenamento RAG no Servidor com arquitetura modular escalável de N Gavetas.
 * Nasce com as 3 gavetas aprovadas e permite registrar novas gavetas (4, 5, 6...) sem retrabalho.
 */
export class ScalableRagStore {
    private filePath: string;
    private snapshot: ScalableRagSnapshot;

    constructor(customFilePath?: string) {
        this.filePath = customFilePath
            ? path.resolve(customFilePath)
            : path.resolve(process.cwd(), "data", "bibliographic_rag_store.json");
        this.snapshot = this.loadOrInitialize();
    }

    private loadOrInitialize(): ScalableRagSnapshot {
        try {
            if (fs.existsSync(this.filePath)) {
                const raw = fs.readFileSync(this.filePath, "utf-8");
                const parsed = JSON.parse(raw) as ScalableRagSnapshot;
                if (parsed && parsed.registeredDrawers && parsed.drawersData) {
                    this.ensureCoreDrawers(parsed);
                    return parsed;
                }
            }
        } catch (err) {
            console.warn("[ScalableRagStore] Inicializando novo banco RAG após falha de leitura:", err);
        }

        const fresh: ScalableRagSnapshot = {
            engineVersion: ENGINE_VERSION,
            updatedAt: new Date().toISOString(),
            registeredDrawers: {},
            drawersData: {
                works_validated: {},
                tsac_citations: {},
                themes_vault: {},
            },
        };
        this.ensureCoreDrawers(fresh);
        this.persist(fresh);
        return fresh;
    }

    private ensureCoreDrawers(target: ScalableRagSnapshot): void {
        for (const def of INITIAL_3_DRAWERS) {
            if (!target.registeredDrawers[def.id]) {
                target.registeredDrawers[def.id] = def;
            }
            if (!target.drawersData[def.id]) {
                target.drawersData[def.id] = {};
            }
        }
    }

    private persist(state: ScalableRagSnapshot = this.snapshot): void {
        state.updatedAt = new Date().toISOString();
        try {
            const dir = path.dirname(this.filePath);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(this.filePath, JSON.stringify(state, null, 2), "utf-8");
        } catch {
            try {
                const fallbackPath = path.join(os.tmpdir(), "editor_alfa_data", path.basename(this.filePath));
                fs.mkdirSync(path.dirname(fallbackPath), { recursive: true });
                fs.writeFileSync(fallbackPath, JSON.stringify(state, null, 2), "utf-8");
                this.filePath = fallbackPath;
            } catch {
                // Mantém em memória se o disco estiver totalmente bloqueado
            }
        }
    }

    /**
     * Registra uma nova gaveta no servidor (escalabilidade para Gaveta 4, 5, 6... no futuro).
     */
    public registerDrawer(input: {
        id: RagDrawerId;
        title: string;
        description: string;
        schemaVersion?: number;
    }): RagDrawerDefinition {
        const cleanId = input.id.trim();
        if (!/^[a-z0-9_]{3,64}$/.test(cleanId)) {
            throw new Error("Identificador de gaveta inválido. Use letras minúsculas, números e sublinhado.");
        }
        const existing = this.snapshot.registeredDrawers[cleanId];
        if (existing) {
            return existing;
        }
        const created: RagDrawerDefinition = {
            id: cleanId,
            title: input.title.trim(),
            description: input.description.trim(),
            schemaVersion: input.schemaVersion ?? 1,
            createdAt: new Date().toISOString(),
            coreDrawer: false,
        };
        this.snapshot.registeredDrawers[cleanId] = created;
        if (!this.snapshot.drawersData[cleanId]) {
            this.snapshot.drawersData[cleanId] = {};
        }
        this.persist();
        return created;
    }

    public putCustomDrawerRecord<T extends Record<string, unknown>>(
        drawerId: RagDrawerId,
        recordId: string,
        payload: T
    ): void {
        if (!this.snapshot.registeredDrawers[drawerId]) {
            throw new Error(`Gaveta '${drawerId}' ainda não está registrada no RAG.`);
        }
        if (!this.snapshot.drawersData[drawerId]) {
            this.snapshot.drawersData[drawerId] = {};
        }
        this.snapshot.drawersData[drawerId][recordId] = payload;
        this.persist();
    }

    public getCustomDrawerRecords<T = unknown>(drawerId: RagDrawerId): T[] {
        const drawer = this.snapshot.drawersData[drawerId];
        if (!drawer) return [];
        return Object.values(drawer) as T[];
    }

    public saveValidatedWorkAndCitation(work: ValidatedWorkRecord, citation: TsacCitationCard): void {
        if (!work.audit.approved) {
            throw new Error("Violação Tolerância Zero: tentativa de salvar obra reprovada no RAG.");
        }
        this.snapshot.drawersData.works_validated[work.workId] = work;
        this.snapshot.drawersData.tsac_citations[citation.citationId] = citation;
        this.persist();
    }

    public saveValidatedBatch(pairs: Array<{ work: ValidatedWorkRecord; citation: TsacCitationCard }>): {
        savedWorks: number;
        savedCitations: number;
    } {
        let savedWorks = 0;
        let savedCitations = 0;
        for (const { work, citation } of pairs) {
            if (!work.audit.approved) continue;
            this.snapshot.drawersData.works_validated[work.workId] = work;
            this.snapshot.drawersData.tsac_citations[citation.citationId] = citation;
            savedWorks++;
            savedCitations++;
        }
        if (savedWorks > 0) {
            this.persist();
        }
        return { savedWorks, savedCitations };
    }

    public searchCachedWorksByTheme(queryText: string, minKeywordOverlap = 2): {
        works: ValidatedWorkRecord[];
        citations: TsacCitationCard[];
    } {
        const queryKeywords = new Set(extractNormalizedKeywords(queryText));
        if (queryKeywords.size === 0) {
            return { works: [], citations: [] };
        }

        const matchedWorks: ValidatedWorkRecord[] = [];
        for (const work of Object.values(this.snapshot.drawersData.works_validated)) {
            let overlap = 0;
            for (const kw of work.normalizedKeywords) {
                if (queryKeywords.has(kw)) overlap++;
            }
            if (overlap >= Math.min(minKeywordOverlap, queryKeywords.size)) {
                matchedWorks.push({
                    ...work,
                    sourceApi: "SERVER_RAG_CACHE",
                });
            }
        }

        const workIds = new Set(matchedWorks.map((w) => w.workId));
        const matchedCitations = Object.values(this.snapshot.drawersData.tsac_citations).filter((c) =>
            workIds.has(c.workId)
        );

        return { works: matchedWorks, citations: matchedCitations };
    }

    public getAllValidatedWorks(): ValidatedWorkRecord[] {
        return Object.values(this.snapshot.drawersData.works_validated);
    }

    public getAllCitations(): TsacCitationCard[] {
        return Object.values(this.snapshot.drawersData.tsac_citations);
    }

    public saveThemesVaultBatch(batch: ThemesVaultBatchRecord): ThemesVaultBatchRecord {
        this.snapshot.drawersData.themes_vault[batch.vaultBatchId] = batch;
        this.persist();
        return batch;
    }

    public confirmStudentThemeSelection(
        vaultBatchId: string,
        selectedOptionId: string
    ): ThemesVaultBatchRecord {
        const batch = this.snapshot.drawersData.themes_vault[vaultBatchId];
        if (!batch) {
            throw new Error(`Lote de temas '${vaultBatchId}' não encontrado na Gaveta 3.`);
        }
        const exists = batch.options11.some((opt) => opt.optionId === selectedOptionId);
        if (!exists) {
            throw new Error(`Opção '${selectedOptionId}' não pertence ao lote '${vaultBatchId}'.`);
        }

        batch.selectedOptionId = selectedOptionId;
        batch.updatedAt = new Date().toISOString();
        batch.options11 = batch.options11.map((opt) => ({
            ...opt,
            selectionStatus:
                opt.optionId === selectedOptionId
                    ? "SELECTED_BY_STUDENT"
                    : "SAVED_FOR_FUTURE_WORKS",
        }));

        this.persist();
        return batch;
    }

    public ensureEditheModule1HandoffsDrawer(): void {
        this.registerDrawer({
            id: "edithe_module1_handoffs",
            title: "Gaveta 4 — Entregas Oficiais da EDITHE (Módulo 1)",
            description:
                "Guarda no servidor o pacote fechado na última alça da EDITHE (Curso, Fonte, Tema pronto para Módulo 2, Problema, Objetivo Geral e N Objetivos Específicos = N Capítulos do Desenvolvimento) até o sistema criar o Sumário.",
            schemaVersion: 1,
        });
    }

    public saveEditheModule1Handoff(
        record: EditheModule1HandoffRecord
    ): EditheModule1HandoffRecord {
        this.ensureEditheModule1HandoffsDrawer();
        this.putCustomDrawerRecord(
            "edithe_module1_handoffs",
            record.handoffId,
            record as unknown as Record<string, unknown>
        );
        return record;
    }

    public getEditheModule1HandoffById(handoffId: string): EditheModule1HandoffRecord | null {
        this.ensureEditheModule1HandoffsDrawer();
        const records = this.getCustomDrawerRecords<EditheModule1HandoffRecord>(
            "edithe_module1_handoffs"
        );
        return records.find((r) => r.handoffId === handoffId) || null;
    }

    public getLatestEditheModule1Handoff(courseFilter?: string): EditheModule1HandoffRecord | null {
        this.ensureEditheModule1HandoffsDrawer();
        const records = this.getCustomDrawerRecords<EditheModule1HandoffRecord>(
            "edithe_module1_handoffs"
        );
        if (records.length === 0) return null;
        const normFilter = (courseFilter || "").trim().toLowerCase();
        const filtered = normFilter
            ? records.filter((r) => (r.course || "").trim().toLowerCase() === normFilter)
            : records;
        if (filtered.length === 0) return null;
        return [...filtered].sort((a, b) =>
            String(b.deliveredAt || "").localeCompare(String(a.deliveredAt || ""))
        )[0];
    }

    public getStatusSummary() {
        const drawersSummary = Object.values(this.snapshot.registeredDrawers).map((def) => ({
            ...def,
            recordsCount: Object.keys(this.snapshot.drawersData[def.id] || {}).length,
        }));
        return {
            engineVersion: this.snapshot.engineVersion,
            updatedAt: this.snapshot.updatedAt,
            totalDrawersRegistered: drawersSummary.length,
            drawers: drawersSummary,
        };
    }
}

