import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { LaunchChecklistStore } from "./src/server/launchChecklistStore.js";

async function runChecklistTests() {
    console.log("=== TESTE ISOLADO: CHECKLIST MESTRE DE LANÇAMENTO (0 TOKENS) ===");
    const tempDir = mkdtempSync(join(tmpdir(), "alfa-launch-checklist-"));

    try {
        const store = new LaunchChecklistStore(join(tempDir, "launch-checklist.json"));

        // 1. Estrutura inicial com 3 etapas e trava de bloqueio na Etapa 2 e Etapa 3
        const init = await store.getSnapshot();
        assert.equal(init.stages.length, 3);
        assert.equal(init.stages[0].unlocked, true, "Etapa 1 deve iniciar desbloqueada");
        assert.equal(init.stages[1].unlocked, false, "Etapa 2 deve iniciar bloqueada até validação da Etapa 1");
        assert.equal(init.stages[2].unlocked, false, "Etapa 3 deve iniciar bloqueada");

        // 2. Bloqueio de validação sem itens concluídos e sem relatório verificado
        await assert.rejects(
            () => store.validateStage("etapa_1", "Relatório teste"),
            /Conclua todos os itens/i
        );
        await assert.rejects(
            () => store.updateItem("chk_2_1", { status: "concluido" }),
            /bloqueada/i
        );

        // 3. Concluir todos os itens da Etapa 1, tentar validar sem relatório e depois com relatório verificado
        for (const item of init.stages[0].items) {
            await store.updateItem(item.id, {
                status: "concluido",
                evidenceNote: `Validado em teste determinístico (${item.code})`
            });
        }
        await assert.rejects(
            () => store.validateStage("etapa_1", "ok"),
            /relatório verificado/i
        );

        const beforeVal1Count = init.summary.validatedStages;
        const afterVal1 = await store.validateStage(
            "etapa_1",
            "Build, lint e suíte 0-tokens da Etapa 1 aprovados integralmente sem regressões."
        );
        assert.equal(afterVal1.stages[0].status, "validada");
        assert.equal(afterVal1.stages[1].unlocked, true, "Etapa 2 deve desbloquear após relatório verificado da Etapa 1");
        assert.equal(afterVal1.summary.validatedStages, beforeVal1Count + 1);

        // 4. Desfazer (Undo) reverte a validação e rebloqueia a Etapa 2
        const undone = await store.undo();
        assert.equal(undone.undone, true);
        assert.equal(undone.checklist.stages[0].status, "em_andamento");
        assert.equal(undone.checklist.stages[1].unlocked, false);

        // 5. Conferir integração da aba no AdminSettings
        const adminTs = readFileSync(fileURLToPath(new URL("./src/ui/AdminSettings.ts", import.meta.url)), "utf8");
        assert.ok(adminTs.includes("'checklist'") && adminTs.includes("Checklist de Lançamento"), "AdminSettings deve conter submenu Checklist de Lançamento");
        assert.ok(adminTs.includes("/api/launch-checklist"), "AdminSettings deve consumir /api/launch-checklist");

        console.log("LAUNCH_CHECKLIST_TESTS_OK");
    } finally {
        rmSync(tempDir, { recursive: true, force: true });
    }
}

runChecklistTests().catch((err) => {
    console.error("[FAIL] Launch Checklist Test:", err);
    process.exit(1);
});
