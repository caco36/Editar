// Entrada JavaScript para plataformas que exigem extensao .js.
// Requer Node.js 22.18+ / 24.x com suporte nativo a TypeScript.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAlfaExpressApp, startServer } from './server.ts';

export { createAlfaExpressApp, startServer };

const __filename = fileURLToPath(import.meta.url);
function resolveRealPathSafe(targetPath) {
    const resolved = path.resolve(targetPath);
    try {
        return fs.realpathSync(resolved);
    } catch {
        return resolved;
    }
}

if (process.argv[1] && resolveRealPathSafe(process.argv[1]) === resolveRealPathSafe(__filename)) {
    startServer().catch((err) => {
        console.error('[Server Boot Fatal]:', err);
        process.exit(1);
    });
}
