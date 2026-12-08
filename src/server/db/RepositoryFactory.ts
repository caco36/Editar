import fsSync from "node:fs";
import os from "node:os";
import path from "node:path";
import { LocalFileRepository } from "./LocalFileRepository.ts";
import { MysqlHostingerRepository } from "./MysqlHostingerRepository.ts";
import type { AppDataRepository } from "./RepositoryTypes.ts";

export interface RepositoryFactoryResult {
    repository: AppDataRepository;
    driverReason: string;
}

function resolveWritableDataDir(rootDir: string): string {
    const primaryDir = path.join(rootDir, "data");
    try {
        fsSync.mkdirSync(primaryDir, { recursive: true });
        fsSync.accessSync(primaryDir, fsSync.constants.W_OK);
        return primaryDir;
    } catch {
        const tmpDir = path.join(os.tmpdir(), "editor_alfa_data");
        fsSync.mkdirSync(tmpDir, { recursive: true });
        return tmpDir;
    }
}

export async function createConfiguredRepository(rootDir: string, customLocalFilePath?: string): Promise<RepositoryFactoryResult> {
    const driverPreference = (process.env.DB_DRIVER || "auto").trim().toLowerCase();
    const mysqlHost = (process.env.MYSQL_HOST || "").trim();
    const mysqlUser = (process.env.MYSQL_USER || "").trim();
    const mysqlDatabase = (process.env.MYSQL_DATABASE || "").trim();
    const mysqlPassword = process.env.MYSQL_PASSWORD || "";
    const mysqlPort = Number(process.env.MYSQL_PORT || 3306);

    const hasMysqlConfig = Boolean(mysqlHost && mysqlUser && mysqlDatabase);

    if (driverPreference !== "local" && hasMysqlConfig) {
        try {
            const mysqlRepo = new MysqlHostingerRepository({
                host: mysqlHost,
                port: Number.isFinite(mysqlPort) ? mysqlPort : 3306,
                user: mysqlUser,
                password: mysqlPassword,
                database: mysqlDatabase,
            });
            await mysqlRepo.init();
            return {
                repository: mysqlRepo,
                driverReason: "Conectado ao banco MySQL Hostinger via variáveis de ambiente.",
            };
        } catch (err: any) {
            if (driverPreference === "mysql") {
                throw new Error(`Falha ao inicializar MySQL Hostinger: ${String(err?.message || err)}`);
            }
            console.warn(
                `[DB Factory]: Falha ao conectar MySQL (${String(err?.message || err)}); usando armazenamento local de contingência.`
            );
        }
    }

    const fallbackFile = customLocalFilePath || path.join(resolveWritableDataDir(rootDir), "editor_alfa_db.json");
    const localRepo = new LocalFileRepository(fallbackFile);
    await localRepo.init();
    return {
        repository: localRepo,
        driverReason: hasMysqlConfig
            ? "Modo local ativo (fallback de contingência)."
            : "Armazenamento local ativo (MySQL Hostinger será assumido automaticamente assim que MYSQL_HOST/USER/DATABASE forem preenchidos).",
    };
}
