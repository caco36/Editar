import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const temporary = mkdtempSync(join(tmpdir(), 'editor-alfa-r39-'));
try {
    const bundle = join(temporary, 'app.mjs');
    await build({
        entryPoints: [fileURLToPath(new URL('./index.tsx', import.meta.url))],
        bundle: true, platform: 'node', format: 'esm', outfile: bundle,
    });
    // Sem window/document, o módulo não inicializa a interface.
    const { App } = await import(pathToFileURL(bundle).href);
    const project = { data: {
        course: 'Pedagogia', theme: 'Inteligência artificial na educação pública',
        editorContent: { Capitulo: 'Versão A' }, activeStructure: ['Capa', 'Capitulo'],
    } };
    const original = JSON.stringify(project);
    const app = Object.create(App.prototype);
    Object.assign(app, { state: {}, els: {}, applyBlurZones() {}, update() {}, render() {}, unlockEditheTabs() {} });
    app.loadFromLibrary(project);
    app.state.editorContent.Capitulo = 'Versão B';
    app.state.activeStructure.push('Conclusão');
    assert.equal(JSON.stringify(project), original);
    assert.equal(app.state.view, 'home');
    assert.ok(app.state.editheSession);
    console.log('R39 integração: método real preserva backup e inicializa sessão legada.');
} finally {
    rmSync(temporary, { recursive: true, force: true });
}
