import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

const originalNow = Date.now;
let tick = originalNow();
Date.now = () => ++tick;
const temporary = mkdtempSync(join(tmpdir(), 'editor-alfa-r39-dom-'));
try {
    const bundle = join(temporary, 'app.mjs');
    await build({ entryPoints: [fileURLToPath(new URL('./index.tsx', import.meta.url))],
        bundle: true, platform: 'node', format: 'esm', outfile: bundle });
    const { App } = await import(pathToFileURL(bundle).href);
    const dom = new JSDOM(readFileSync(new URL('./index.html', import.meta.url), 'utf8'), { url: 'https://editor-alfa.test' });
    Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, confirm: () => true });
    let calls = 0;
    globalThis.fetch = async () => { calls++; throw new Error('Rede proibida neste teste'); };
    const app = Object.create(App.prototype);
    Object.assign(app, { state: { course: 'Pedagogia', theme: 'IA na escola pública',
        editorContent: { Capitulo: 'Versão A' }, activeStructure: ['Capa', 'Capitulo'] },
        library: [], els: {
            libName: document.getElementById('lib-project-name'),
            libBtnSave: document.getElementById('btn-lib-save'),
            libList: document.getElementById('lib-projects-list'),
        }, applyBlurZones() {}, update() {}, render() {}, unlockEditheTabs() {} });
    app.setup();
    app.els.libName.value = 'Backup A';
    app.els.libBtnSave.click();
    assert.equal(app.els.libList.querySelector('.project-name').textContent, 'Backup A');
    assert.equal(app.els.libName.value, '');
    const first = JSON.stringify(app.library[0].data);
    app.state.editorContent.Capitulo = 'Versão B';
    app.els.libName.value = 'Backup B';
    app.els.libBtnSave.click();
    assert.equal(app.els.libList.querySelectorAll('.project-item').length, 2);
    app.els.libList.querySelectorAll('.project-info')[1].click();
    assert.equal(app.state.editorContent.Capitulo, 'Versão A');
    app.state.editorContent.Capitulo = 'Versão C';
    assert.equal(JSON.stringify(app.library[1].data), first);
    app.els.libList.querySelector('.btn-mini-del').click();
    assert.equal(app.library.length, 1);
    assert.equal(app.library[0].name, 'Backup A');
    assert.equal(app.els.libList.querySelectorAll('.project-item').length, 1);
    assert.equal(JSON.stringify(JSON.parse(localStorage.getItem('genesis_library_v1'))[0].data), first);
    assert.equal(calls, 0);
    dom.window.close();
    console.log('R39 DOM: salvar, listar, carregar, editar e excluir por cliques aprovados; zero chamadas de rede.');
} finally {
    Date.now = originalNow;
    rmSync(temporary, { recursive: true, force: true });
}
