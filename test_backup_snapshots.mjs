import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { StorageService, LIBRARY_KEY } from './src/services/StorageService.ts';

const persisted = new Map();
globalThis.localStorage = {
    getItem: key => persisted.get(key) ?? null,
    setItem: (key, value) => persisted.set(key, value),
};
const app = {
    state: {
        course: 'Pedagogia',
        editorContent: { Capitulo: 'Versão A' },
        activeStructure: ['Capa', 'Capitulo'],
        editheSession: { history: [{ text: 'A' }], objectives: ['Objetivo A'] },
    },
    library: [],
    els: { libName: { value: 'Backup A' } },
};
StorageService.saveToLibrary(app);
const original = JSON.stringify(app.library[0].data);
app.state.editorContent.Capitulo = 'Versão B';
app.state.activeStructure.push('Conclusão');
app.state.editheSession.history[0].text = 'B';
app.state.editheSession.objectives.push('Objetivo B');
app.els.libName.value = 'Backup B';
StorageService.saveToLibrary(app);
assert.equal(JSON.stringify(app.library[1].data), original, 'Salvar B não pode modificar A em memória');
assert.equal(JSON.stringify(JSON.parse(persisted.get(LIBRARY_KEY))[1].data), original, 'A deve permanecer intacto no armazenamento');

// Executa o corpo real do método App sem inicializar a interface nem agentes externos.
const source = readFileSync(new URL('./index.tsx', import.meta.url), 'utf8');
const start = source.indexOf('    public loadFromLibrary(project: any) {');
const end = source.indexOf('\n}\n\nif (typeof window', start);
assert.ok(start >= 0 && end > start, 'Localizar o método real de restauração');
const method = source.slice(start, end).replace('public loadFromLibrary', 'loadFromLibrary');
const js = stripTypeScriptTypes('class BackupLoader {\n' + method + '\n}');
const Loader = new Function('StorageService', 'EditheAgent', 'reconcileRestoredEditheState', 'canAdvanceWithValidatedSummary', 'hasEditheJourneyTrace',
    js + '; return BackupLoader;')(
    StorageService,
    { createInitialState: () => ({}), purgeLegacyUnverifiedThemes10: session => { session.history.push({ text: 'migração' }); } },
    () => ({}), () => false, () => false,
);
const loader = new Loader();
Object.assign(loader, { state: {}, els: {}, applyBlurZones() {}, update() {}, render() {} });
loader.loadFromLibrary(app.library[1]);
assert.equal(JSON.stringify(app.library[1].data), original, 'Migrações de restauração não podem modificar o backup');
loader.state.editorContent.Capitulo = 'Versão C';
loader.state.editheSession.history[0].text = 'C';
loader.state.activeStructure.push('Referências');
app.state = loader.state;
app.els.libName.value = 'Backup C';
StorageService.saveToLibrary(app);
assert.equal(JSON.stringify(app.library[2].data), original, 'Editar o projeto restaurado e salvar C não pode modificar A');
assert.equal(JSON.stringify(JSON.parse(persisted.get(LIBRARY_KEY))[2].data), original);
const reloaded = { library: [], els: {} };
StorageService.loadLibrary(reloaded);
assert.equal(JSON.stringify(reloaded.library[2].data), original, 'Backups antigos continuam legíveis');
assert.deepEqual(reloaded.library[2].data.activeStructure, ['Capa', 'Capitulo']);
assert.deepEqual(reloaded.library[2].data.editheSession.objectives, ['Objetivo A']);
console.log('R39: preservação ao salvar, restaurar, migrar, editar e recarregar aprovada.');
