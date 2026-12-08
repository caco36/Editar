import assert from "node:assert/strict";
import { StorageService, safeDeepClone } from "./src/services/StorageService.js";

// Mock minimal localStorage
const storageMap = new Map<string, string>();
const localStorageMock = {
    getItem(key: string) {
        return storageMap.get(key) || null;
    },
    setItem(key: string, val: string) {
        storageMap.set(key, val);
    },
    removeItem(key: string) {
        storageMap.delete(key);
    },
    clear() {
        storageMap.clear();
    }
};

(globalThis as any).localStorage = localStorageMock;
(globalThis as any).document = {
    createElement(tag: string) {
        return {
            className: "",
            innerHTML: "",
            querySelector() { return { onclick: null }; }
        };
    }
};

console.log("=== TESTE DE REGRESSÃO R39 — ISOLAMENTO PROFUNDO DE BACKUPS (STORAGE SERVICE) ===");

// 1. Simula app com editorContent 'Versão A'
const mockApp: any = {
    library: [],
    els: {
        libName: { value: "Backup A" },
        libList: { innerHTML: "", appendChild() {} }
    },
    state: {
        course: "Pedagogia",
        theme: "Educação Infantil",
        editorContent: {
            "Capa": "Versão A - Capa Original",
            "1 INTRODUÇÃO": "Texto A da introdução"
        },
        activeStructure: ["Capa", "1 INTRODUÇÃO"]
    }
};

// 2. Salva Backup A na Library
StorageService.saveToLibrary(mockApp);
assert.equal(mockApp.library.length, 1);
assert.equal(mockApp.library[0].name, "Backup A");
assert.equal(mockApp.library[0].data.editorContent["Capa"], "Versão A - Capa Original");

// 3. Modifica o estado ativo em memória para 'Versão B'
mockApp.state.editorContent["Capa"] = "Versão B - Capa Modificada";
mockApp.state.editorContent["1 INTRODUÇÃO"] = "Texto B alterado";
mockApp.els.libName.value = "Backup B";

// 4. Salva Backup B na Library
StorageService.saveToLibrary(mockApp);
assert.equal(mockApp.library.length, 2);

// 5. Verifica se o Backup A (agora no índice 1) permaneceu intacto com 'Versão A'
const backupA_inMemory = mockApp.library[1];
assert.equal(
    backupA_inMemory.data.editorContent["Capa"],
    "Versão A - Capa Original",
    "FALHA R39: Backup A em memória foi mutado por referência após alteração do estado!"
);

// 6. Recarrega a Library do localStorage persistido e verifica integridade
const persistedRaw = localStorageMock.getItem('genesis_library_v1');
assert.ok(persistedRaw, "genesis_library_v1 deve estar persistido no localStorage");
const persistedLibrary = JSON.parse(persistedRaw!);
const backupA_persisted = persistedLibrary.find((b: any) => b.name === "Backup A");
const backupB_persisted = persistedLibrary.find((b: any) => b.name === "Backup B");

assert.equal(
    backupA_persisted.data.editorContent["Capa"],
    "Versão A - Capa Original",
    "FALHA R39: Backup A persistido foi contaminado com Versão B!"
);
assert.equal(
    backupB_persisted.data.editorContent["Capa"],
    "Versão B - Capa Modificada",
    "Backup B deve conter Versão B"
);

console.log("[PASS] R39: Isolamento profundo comprovado! Backup A permaneceu intacto com 'Versão A' após modificações e salvamento de Backup B.");
