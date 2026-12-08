import type { Express, Request, Response } from "express";
import { executeUnifiedBibliographicSearch } from "./AcademicSearchService.ts";
import type { EditheModule1HandoffRecord, ThemeOptionCandidateInput } from "./RagTypes.ts";
import { ScalableRagStore } from "./ScalableRagStore.ts";
import { scoreOptions11AndBuildVaultBatch } from "./ThemeScoringEngine.ts";

export function registerBibliographicRagRoutes(app: Express, customStore?: ScalableRagStore): ScalableRagStore {
    const ragStore = customStore ?? new ScalableRagStore();

    app.get("/api/rag/status", (_req: Request, res: Response) => {
        res.json({
            ok: true,
            rag: ragStore.getStatusSummary(),
        });
    });

    app.post("/api/rag/drawers/register", (req: Request, res: Response) => {
        try {
            const { id, title, description, schemaVersion } = req.body ?? {};
            if (!id || !title || !description) {
                res.status(400).json({
                    error: "Campos 'id', 'title' e 'description' são obrigatórios para registrar nova gaveta.",
                });
                return;
            }
            const drawer = ragStore.registerDrawer({ id, title, description, schemaVersion });
            res.json({ ok: true, drawer, rag: ragStore.getStatusSummary() });
        } catch (err: any) {
            res.status(400).json({ error: String(err?.message || err) });
        }
    });

    app.post("/api/rag/search-tema-e", async (req: Request, res: Response) => {
        try {
            const { temaE, course } = req.body ?? {};
            if (typeof temaE !== "string" || temaE.trim().length < 5) {
                res.status(400).json({ error: "Parâmetro 'temaE' válido é obrigatório." });
                return;
            }
            const report = await executeUnifiedBibliographicSearch({
                temaE: temaE.trim(),
                course: typeof course === "string" ? course.trim() : "",
                ragStore,
            });
            res.json({ ok: true, report });
        } catch (err: any) {
            res.status(500).json({ error: String(err?.message || err) });
        }
    });

    app.post("/api/rag/score-and-vault", (req: Request, res: Response) => {
        try {
            const { course, temaE, childThemes10, minimumRequiredPrimaryWorks } = req.body ?? {};
            if (!temaE || typeof temaE.title !== "string" || !Array.isArray(childThemes10)) {
                res.status(400).json({
                    error: "Parâmetros 'temaE' (objeto) e 'childThemes10' (lista) são obrigatórios.",
                });
                return;
            }
            const works = ragStore.getAllValidatedWorks();
            const citations = ragStore.getAllCitations();

            const vaultBatch = scoreOptions11AndBuildVaultBatch({
                course: typeof course === "string" ? course : "",
                temaE: temaE as ThemeOptionCandidateInput,
                childThemes10: childThemes10 as ThemeOptionCandidateInput[],
                validatedWorks: works,
                citationCards: citations,
                minimumRequiredPrimaryWorks:
                    typeof minimumRequiredPrimaryWorks === "number" ? minimumRequiredPrimaryWorks : undefined,
            });

            ragStore.saveThemesVaultBatch(vaultBatch);
            res.json({ ok: true, vaultBatch });
        } catch (err: any) {
            res.status(500).json({ error: String(err?.message || err) });
        }
    });

    app.post("/api/rag/vault/select", (req: Request, res: Response) => {
        try {
            const { vaultBatchId, selectedOptionId } = req.body ?? {};
            if (typeof vaultBatchId !== "string" || typeof selectedOptionId !== "string") {
                res.status(400).json({
                    error: "Parâmetros 'vaultBatchId' e 'selectedOptionId' são obrigatórios.",
                });
                return;
            }
            const updatedBatch = ragStore.confirmStudentThemeSelection(
                vaultBatchId.trim(),
                selectedOptionId.trim()
            );
            res.json({ ok: true, vaultBatch: updatedBatch });
        } catch (err: any) {
            res.status(400).json({ error: String(err?.message || err) });
        }
    });

    app.post("/api/rag/handoff", (req: Request, res: Response) => {
        try {
            const body = req.body as Partial<EditheModule1HandoffRecord> | undefined;
            if (
                !body ||
                typeof body.handoffId !== "string" ||
                typeof body.course !== "string" ||
                typeof body.readyThemeTitle !== "string" ||
                typeof body.problemaPesquisa !== "string" ||
                typeof body.objetivoGeral !== "string" ||
                !Array.isArray(body.objetivosEspecificos) ||
                body.objetivosEspecificos.length < 1
            ) {
                res.status(400).json({
                    error: "Pacote de entrega do Módulo 1 incompleto (curso, tema pronto, problema, objetivo geral e objetivos específicos são obrigatórios).",
                });
                return;
            }

            const objectives = body.objetivosEspecificos
                .map((o) => String(o || "").trim())
                .filter((o) => o.length > 0);
            const count = objectives.length;
            const devChapters = Array.from({ length: count }, (_, idx) => idx + 2);
            const docFont =
                String(body.docFont || "").includes("Times") ? "Times New Roman" : "Arial";

            const record: EditheModule1HandoffRecord = {
                handoffId: body.handoffId.trim(),
                status: "PRONTO_PARA_SUMARIO",
                course: body.course.trim(),
                docFont,
                charsPerPage: docFont === "Times New Roman" ? 2500 : 2300,
                selectedOptionId: String(body.selectedOptionId || "OPT-01").trim(),
                isMatrixTemaE: Boolean(body.isMatrixTemaE),
                readyThemeTitle: body.readyThemeTitle.trim(),
                problemaPesquisa: body.problemaPesquisa.trim(),
                objetivoGeral: body.objetivoGeral.trim(),
                objetivosEspecificos: objectives,
                specificObjectivesCount: count,
                requiredDevelopmentChaptersCount: count,
                chapterNumberingPlan: {
                    introChapter: 1,
                    developmentChapters: devChapters,
                    conclusionChapter: count + 2,
                },
                originTemaETitle: String(body.originTemaETitle || body.readyThemeTitle).trim(),
                originTemaEBaseFingerprint: String(body.originTemaEBaseFingerprint || ""),
                confirmedOptionFingerprint: String(body.confirmedOptionFingerprint || ""),
                ragVaultBatchId: body.ragVaultBatchId ? String(body.ragVaultBatchId) : null,
                academicScore:
                    typeof body.academicScore === "number" ? body.academicScore : null,
                deliveredAt: body.deliveredAt || new Date().toISOString(),
            };

            const saved = ragStore.saveEditheModule1Handoff(record);
            res.json({ ok: true, handoff: saved });
        } catch (err: any) {
            res.status(500).json({ error: String(err?.message || err) });
        }
    });

    app.get("/api/rag/handoff/latest", (req: Request, res: Response) => {
        try {
            const course = typeof req.query.course === "string" ? req.query.course : undefined;
            const handoff = ragStore.getLatestEditheModule1Handoff(course);
            res.json({ ok: true, handoff });
        } catch (err: any) {
            res.status(500).json({ error: String(err?.message || err) });
        }
    });

    app.get("/api/rag/handoff/:handoffId", (req: Request, res: Response) => {
        try {
            const handoffId = String(req.params.handoffId || "").trim();
            const handoff = ragStore.getEditheModule1HandoffById(handoffId);
            if (!handoff) {
                res.status(404).json({ error: "Entrega do Módulo 1 não localizada no servidor." });
                return;
            }
            res.json({ ok: true, handoff });
        } catch (err: any) {
            res.status(500).json({ error: String(err?.message || err) });
        }
    });

    return ragStore;
}

