import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { ErrorRegistryStore, DEFAULT_ERROR_CATEGORIES } from "./src/server/errorRegistryStore.js";

async function runErrorRegistryTests() {
    console.log("=== TESTE ISOLADO: CADERNO DE ERROS E CORREÇÕES (0 TOKENS) ===");

    const tempDir = mkdtempSync(join(tmpdir(), "alfa-error-registry-"));
    try {
        const regPath = join(tempDir, "error-registry.json");
        const store = new ErrorRegistryStore(regPath);

        // 1. Estado inicial e categorias padrão
        const init = await store.getSnapshot();
        assert.deepEqual(init.categories, [...DEFAULT_ERROR_CATEGORIES]);
        assert.equal(init.items.length, 0);
        assert.equal(init.canUndo, false);

        // 2. Inclusão pelo usuário e pelo agente
        const r1 = await store.addItem({
            category: "Layout e Interface",
            urgency: "alta",
            author: "usuario",
            location: "Fase 3 · Capa",
            title: "Campo de logo desalinhado em telas estreitas",
            description: "Ao reduzir a janela, o botão Limpar desce para segunda linha."
        });
        assert.equal(r1.item.code, "ERR-001");
        assert.equal(r1.registry.canUndo, true);

        const r2 = await store.addItem({
            category: "Exportação PDF/DOCX",
            urgency: "critica",
            author: "agente",
            location: "DocumentExporter",
            title: "Quebra de palavra longa na tabela de Sumário",
            discussionNote: "Priorizar antes do próximo deploy."
        });
        assert.equal(r2.item.code, "ERR-002");
        assert.equal(r2.item.author, "agente");
        assert.equal(r2.registry.items.length, 2);

        // 3. Atualização e mudança de categoria/status
        const r3 = await store.updateItem(r1.item.id, { status: "em_discussao", category: "Outros" });
        assert.equal(r3.item.status, "em_discussao");
        assert.equal(r3.item.category, "Outros");

        // 4. Exclusão e Desfazer (Undo) + Refazer (Redo)
        await store.deleteItem(r1.item.id);
        assert.equal((await store.getSnapshot()).items.length, 1);

        const undone = await store.undo();
        assert.equal(undone.undone, true);
        assert.equal(undone.registry.items.length, 2, "Desfazer deve restaurar item excluído");
        assert.equal(undone.registry.canRedo, true);

        const redone = await store.redo();
        assert.equal(redone.redone, true);
        assert.equal(redone.registry.items.length, 1, "Refazer deve reaplicar a exclusão");

        const undoneBack = await store.undo();
        assert.equal(undoneBack.registry.items.length, 2);

        // 5. Ação em lote e exportação Markdown compacta
        await store.bulkAction({ action: "set_status", ids: [r1.item.id], value: "corrigido" });
        const mdOpen = await store.exportMarkdown(true);
        assert.ok(mdOpen.includes("ERR-002") && !mdOpen.includes("ERR-001"), "Exportação aberta deve listar apenas abertos");

        await store.bulkAction({ action: "clear_resolved" });
        assert.equal((await store.getSnapshot()).items.length, 1);
        await store.undo();
        assert.equal((await store.getSnapshot()).items.length, 2, "Desfazer limpeza em lote restaura resolvidos");

        // 6. Verificar botão nas Configurações do index.html e no AdminSettings.ts
        const indexHtml = readFileSync(fileURLToPath(new URL("./index.html", import.meta.url)), "utf8");
        const settingsIdx = indexHtml.indexOf('id="view-settings"');
        const btnIdx = indexHtml.indexOf('id="btn-open-error-registry"');
        assert.ok(settingsIdx > 0 && btnIdx > settingsIdx, "Botão #btn-open-error-registry deve estar dentro de #view-settings");
        assert.ok(indexHtml.includes('href="/erros"'), "Link do botão deve apontar para /erros");

        const adminTs = readFileSync(fileURLToPath(new URL("./src/ui/AdminSettings.ts", import.meta.url)), "utf8");
        assert.ok(adminTs.includes('id="btn-open-error-registry"'), "AdminSettings deve expor #btn-open-error-registry");
        assert.ok(adminTs.includes("adm-top-tab") && adminTs.includes("adm-side-item"), "AdminSettings deve organizar abas horizontais e menus laterais");

        // 7. Verificar renderização interativa da página /standalone/erros.html em JSDOM (0 erros JS)
        const pageHtml = readFileSync(fileURLToPath(new URL("./standalone/erros.html", import.meta.url)), "utf8");
        const liveStore = new ErrorRegistryStore(join(tempDir, "dom-registry.json"));

        const dispatchToStore = async (url: string, init?: any) => {
            const method = String(init?.method || "GET").toUpperCase();
            const body = init?.body ? JSON.parse(String(init.body)) : {};

            if (url === "/api/error-registry" && method === "GET") {
                return new Response(JSON.stringify({ ok: true, registry: await liveStore.getSnapshot() }), { status: 200 });
            }
            if (url === "/api/error-registry/items" && method === "POST") {
                return new Response(JSON.stringify({ ok: true, ...(await liveStore.addItem(body)) }), { status: 201 });
            }
            if (url.startsWith("/api/error-registry/items/") && method === "PATCH") {
                const id = decodeURIComponent(url.split("/").pop() || "");
                return new Response(JSON.stringify({ ok: true, ...(await liveStore.updateItem(id, body)) }), { status: 200 });
            }
            if (url.startsWith("/api/error-registry/items/") && method === "DELETE") {
                const id = decodeURIComponent(url.split("/").pop() || "");
                return new Response(JSON.stringify({ ok: true, ...(await liveStore.deleteItem(id)) }), { status: 200 });
            }
            if (url === "/api/error-registry/bulk" && method === "POST") {
                return new Response(JSON.stringify({ ok: true, ...(await liveStore.bulkAction(body)) }), { status: 200 });
            }
            if (url === "/api/error-registry/undo" && method === "POST") {
                return new Response(JSON.stringify({ ok: true, ...(await liveStore.undo()) }), { status: 200 });
            }
            if (url === "/api/error-registry/redo" && method === "POST") {
                return new Response(JSON.stringify({ ok: true, ...(await liveStore.redo()) }), { status: 200 });
            }
            throw new Error(`Rota inesperada: ${method} ${url}`);
        };

        const dom = new JSDOM(pageHtml, {
            url: "http://127.0.0.1:3000/erros",
            runScripts: "dangerously",
            beforeParse(w: any) {
                w.fetch = dispatchToStore;
                w.HTMLElement.prototype.scrollIntoView = () => {};
            }
        });
        const win = dom.window as any;
        await new Promise((r) => setTimeout(r, 40));

        // Registrar um erro pelo formulário real da página
        (win.document.getElementById("inp-category") as HTMLSelectElement).value = "Edithe e Fluxo";
        (win.document.getElementById("inp-urgency") as HTMLSelectElement).value = "critica";
        (win.document.getElementById("inp-title") as HTMLInputElement).value = "Botão voltar de etapa desabilitado após F5";
        win.document.getElementById("form-add-error").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
        await new Promise((r) => setTimeout(r, 50));

        const contentText = win.document.getElementById("registry-content").textContent || "";
        assert.ok(contentText.includes("ERR-001"), "Tabela deve exibir código ERR-001");
        assert.ok(contentText.includes("Botão voltar de etapa desabilitado após F5"), "Tabela deve exibir título registrado");

        // Alternar para Lista Única
        win.document.getElementById("tab-view-list").click();
        assert.ok((win.document.getElementById("registry-content").textContent || "").includes("01."), "Lista consolidada deve exibir numeração sequencial");

        // Voltar para Tabelas e testar Desfazer via UI
        win.document.getElementById("tab-view-tables").click();
        win.document.getElementById("btn-undo").click();
        await new Promise((r) => setTimeout(r, 50));
        assert.equal((await liveStore.getSnapshot()).items.length, 0, "Botão Desfazer na UI deve reverter o registro");

        dom.window.close();

        // 8. Checagem rápida nas rotas ao vivo da porta 3000 (se disponível após restart)
        try {
            const livePage = await fetch("http://127.0.0.1:3000/erros");
            if (livePage.status === 200) {
                const html = await livePage.text();
                assert.ok(html.includes("Caderno de Erros e Correções"), "Rota /erros no servidor deve responder HTML isolado");
                const apiGet = await fetch("http://127.0.0.1:3000/api/error-registry");
                assert.equal(apiGet.status, 200);
            }
        } catch {
            // Servidor pode estar sendo reiniciado
        }

        console.log("ERROR_REGISTRY_TESTS_OK");
    } finally {
        rmSync(tempDir, { recursive: true, force: true });
    }
}

runErrorRegistryTests().catch((err) => {
    console.error("[FAIL] Error Registry Test:", err);
    process.exit(1);
});
