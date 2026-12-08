export interface ExternalSaveResult {
    method: "file_handle" | "download";
    fileName: string;
    savedAt: string;
}

class ExternalDriveBackupManager {
    private boundFileHandle: any = null;
    private boundFileName: string | null = null;

    public supportsDirectFileSystemAccess(): boolean {
        return typeof window !== "undefined" && typeof (window as any).showSaveFilePicker === "function";
    }

    public getBoundFileName(): string | null {
        return this.boundFileName;
    }

    public formatBackupFilename(backup: any): string {
        const version = Number(backup?.schemaVersion) || 2;
        const now = new Date();
        const pad = (n: number) => String(n).padStart(2, "0");
        const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}`;
        return `editor_alfa_backup_v${version}_${stamp}.json`;
    }

    public downloadBackupJson(backup: any, customName?: string): ExternalSaveResult {
        const fileName = customName || this.formatBackupFilename(backup);
        const content = JSON.stringify(backup, null, 2);
        const blob = new Blob([content], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = fileName;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return {
            method: "download",
            fileName,
            savedAt: new Date().toISOString(),
        };
    }

    public async pickAndSaveToExternalHd(backup: any): Promise<ExternalSaveResult> {
        const suggestedName = this.formatBackupFilename(backup);
        const content = JSON.stringify(backup, null, 2);

        if (this.supportsDirectFileSystemAccess()) {
            try {
                const handle = await (window as any).showSaveFilePicker({
                    suggestedName,
                    types: [
                        {
                            description: "Banco de Dados Editor Alfa (.json)",
                            accept: { "application/json": [".json"] },
                        },
                    ],
                });
                const writable = await handle.createWritable();
                await writable.write(content);
                await writable.close();
                this.boundFileHandle = handle;
                this.boundFileName = String(handle.name || suggestedName);
                return {
                    method: "file_handle",
                    fileName: this.boundFileName,
                    savedAt: new Date().toISOString(),
                };
            } catch (err: any) {
                if (err?.name === "AbortError") {
                    throw new Error("Seleção de arquivo no HD Externo cancelada.");
                }
                // Dentro de iframes restritos, showSaveFilePicker pode lançar SecurityError — usa download direto compatível
            }
        }

        return this.downloadBackupJson(backup, suggestedName);
    }

    public async writeToBoundExternalHdIfReady(backup: any): Promise<ExternalSaveResult | null> {
        if (!this.boundFileHandle) return null;
        try {
            const content = JSON.stringify(backup, null, 2);
            const writable = await this.boundFileHandle.createWritable();
            await writable.write(content);
            await writable.close();
            return {
                method: "file_handle",
                fileName: this.boundFileName || this.formatBackupFilename(backup),
                savedAt: new Date().toISOString(),
            };
        } catch {
            return null;
        }
    }

    public pickAndReadBackupFile(): Promise<{ fileName: string; parsed: unknown }> {
        return new Promise((resolve, reject) => {
            if (typeof document === "undefined") {
                reject(new Error("Seletor de arquivo indisponível fora do navegador."));
                return;
            }
            const input = document.createElement("input");
            input.type = "file";
            input.accept = ".json,application/json";
            input.style.display = "none";

            let settled = false;
            const cleanup = () => {
                input.remove();
            };

            input.onchange = async () => {
                if (settled) return;
                settled = true;
                const file = input.files?.[0];
                cleanup();
                if (!file) {
                    reject(new Error("Nenhum arquivo de backup foi selecionado."));
                    return;
                }
                try {
                    const text = await file.text();
                    const parsed = JSON.parse(text);
                    resolve({ fileName: file.name, parsed });
                } catch {
                    reject(new Error(`O arquivo "${file.name}" não contém um JSON de backup válido.`));
                }
            };

            document.body.appendChild(input);
            input.click();
        });
    }
}

export const ExternalDriveBackupClient = new ExternalDriveBackupManager();
