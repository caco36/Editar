import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
    getAuth,
    GoogleAuthProvider,
    onAuthStateChanged,
    signInWithPopup,
    type Auth,
    type User,
} from "firebase/auth";
import firebaseConfig from "../../firebase-applet-config.json";
import { AuthClient, type BackupMetaInfo } from "./AuthClient.js";
import { ExternalDriveBackupClient } from "./ExternalDriveBackupClient.js";

export const BACKUP_GDRIVE_FOLDER_NAME = "EditorAlfa_Backup_Oficial";
const DRIVE_FILE_SCOPE = "https://www.googleapis.com/auth/drive.file";

export interface DriveFolderInfo {
    folderId: string;
    folderUrl: string;
}

export interface DriveBackupFileEntry {
    id: string;
    name: string;
    modifiedTime: string;
    size?: string;
    webViewLink?: string;
}

class GoogleDriveBackupManager {
    private app: FirebaseApp | null = null;
    private auth: Auth | null = null;
    private provider: GoogleAuthProvider | null = null;
    private listenerUnsubscribe: (() => void) | null = null;

    // Token OAuth mantido estritamente em memória JS (nunca em localStorage/sessionStorage)
    private cachedAccessToken: string | null = null;
    private connectedEmail: string | null = null;
    private isSigningIn = false;
    private lastUploadedChecksum: string | null = null;

    private ensureFirebaseAuth(): { app: FirebaseApp; auth: Auth; provider: GoogleAuthProvider } {
        if (!this.app) {
            this.app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
        }
        if (!this.auth) {
            this.auth = getAuth(this.app);
        }
        if (!this.provider) {
            this.provider = new GoogleAuthProvider();
            this.provider.addScope(DRIVE_FILE_SCOPE);
        }
        if (!this.listenerUnsubscribe) {
            this.listenerUnsubscribe = onAuthStateChanged(this.auth, (user: User | null) => {
                if (!user) {
                    this.cachedAccessToken = null;
                    this.connectedEmail = null;
                } else {
                    this.connectedEmail = user.email || this.connectedEmail;
                    if (!this.cachedAccessToken && !this.isSigningIn) {
                        this.cachedAccessToken = null;
                    }
                }
            });
        }
        return { app: this.app, auth: this.auth, provider: this.provider };
    }

    public isConnected(): boolean {
        return Boolean(this.cachedAccessToken);
    }

    public getConnectedEmail(): string | null {
        return this.connectedEmail;
    }

    public async connectGoogleDrive(): Promise<{ email: string; accessToken: string }> {
        const { auth, provider } = this.ensureFirebaseAuth();
        this.isSigningIn = true;
        try {
            const result = await signInWithPopup(auth, provider);
            const credential = GoogleAuthProvider.credentialFromResult(result);
            if (!credential?.accessToken) {
                throw new Error("O Google não retornou permissão para criar a pasta de backup no Drive.");
            }
            this.cachedAccessToken = credential.accessToken;
            this.connectedEmail = result.user.email || "";
            return {
                email: this.connectedEmail,
                accessToken: this.cachedAccessToken,
            };
        } finally {
            this.isSigningIn = false;
        }
    }

    public async signInGoogleForLogin(): Promise<{ idToken: string; email: string }> {
        const { auth } = this.ensureFirebaseAuth();
        const loginProvider = new GoogleAuthProvider();
        loginProvider.setCustomParameters({ prompt: "select_account" });
        this.isSigningIn = true;
        try {
            const result = await signInWithPopup(auth, loginProvider);
            const idToken = await result.user.getIdToken();
            if (!idToken) {
                throw new Error("Não foi possível obter a confirmação da conta Google.");
            }
            return {
                idToken,
                email: result.user.email || "",
            };
        } finally {
            this.isSigningIn = false;
        }
    }

    public async disconnectGoogleDrive(): Promise<void> {
        try {
            if (this.auth) {
                await this.auth.signOut();
            }
        } catch {}
        this.cachedAccessToken = null;
        this.connectedEmail = null;
    }

    private requireAccessToken(): string {
        if (!this.cachedAccessToken) {
            throw new Error("Conecte sua conta Google Drive primeiro para acessar a pasta de backups.");
        }
        return this.cachedAccessToken;
    }

    private async driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
        const token = this.requireAccessToken();
        const headers = new Headers(init.headers || {});
        headers.set("Authorization", `Bearer ${token}`);
        const res = await fetch(url, { ...init, headers });
        if (res.status === 401) {
            this.cachedAccessToken = null;
            throw new Error("A autorização temporária do Google Drive expirou. Clique novamente em Conectar Google Drive.");
        }
        return res;
    }

    public async ensureBackupFolder(knownFolderId?: string): Promise<DriveFolderInfo> {
        const cleanKnownId = String(knownFolderId || "").trim();
        if (cleanKnownId) {
            const checkRes = await this.driveFetch(
                `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(cleanKnownId)}?fields=id,name,trashed,webViewLink`
            );
            if (checkRes.ok) {
                const existing = await checkRes.json().catch(() => null);
                if (existing?.id && !existing.trashed) {
                    return {
                        folderId: String(existing.id),
                        folderUrl: String(existing.webViewLink || `https://drive.google.com/drive/folders/${existing.id}`),
                    };
                }
            }
        }

        const query = `mimeType='application/vnd.google-apps.folder' and name='${BACKUP_GDRIVE_FOLDER_NAME}' and trashed=false`;
        const searchRes = await this.driveFetch(
            `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name,webViewLink)&orderBy=modifiedTime desc&pageSize=5`
        );
        if (searchRes.ok) {
            const searchData = await searchRes.json().catch(() => ({}));
            const first = Array.isArray(searchData?.files) ? searchData.files[0] : null;
            if (first?.id) {
                return {
                    folderId: String(first.id),
                    folderUrl: String(first.webViewLink || `https://drive.google.com/drive/folders/${first.id}`),
                };
            }
        }

        const createRes = await this.driveFetch(
            "https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink",
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: BACKUP_GDRIVE_FOLDER_NAME,
                    mimeType: "application/vnd.google-apps.folder",
                }),
            }
        );
        const created = await createRes.json().catch(() => ({}));
        if (!createRes.ok || !created?.id) {
            throw new Error(String(created?.error?.message || "Não foi possível criar a pasta oficial no Google Drive."));
        }
        return {
            folderId: String(created.id),
            folderUrl: String(created.webViewLink || `https://drive.google.com/drive/folders/${created.id}`),
        };
    }

    public async uploadStandardizedBackup(
        backupEnvelope: any,
        knownFolderId?: string
    ): Promise<{ file: DriveBackupFileEntry; folder: DriveFolderInfo }> {
        const folder = await this.ensureBackupFolder(knownFolderId);
        const fileName = ExternalDriveBackupClient.formatBackupFilename(backupEnvelope);
        const metadata = {
            name: fileName,
            parents: [folder.folderId],
            mimeType: "application/json",
        };
        const boundary = `alfa_drive_${Date.now().toString(36)}`;
        const body = [
            `--${boundary}`,
            "Content-Type: application/json; charset=UTF-8",
            "",
            JSON.stringify(metadata),
            `--${boundary}`,
            "Content-Type: application/json; charset=UTF-8",
            "",
            JSON.stringify(backupEnvelope, null, 2),
            `--${boundary}--`,
        ].join("\r\n");

        const uploadRes = await this.driveFetch(
            "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,size,webViewLink",
            {
                method: "POST",
                headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
                body,
            }
        );
        const fileData = await uploadRes.json().catch(() => ({}));
        if (!uploadRes.ok || !fileData?.id) {
            throw new Error(String(fileData?.error?.message || "Falha ao enviar arquivo de backup para o Google Drive."));
        }
        if (typeof backupEnvelope?.checksumSha256 === "string") {
            this.lastUploadedChecksum = backupEnvelope.checksumSha256;
        }
        return {
            folder,
            file: {
                id: String(fileData.id),
                name: String(fileData.name || fileName),
                modifiedTime: String(fileData.modifiedTime || new Date().toISOString()),
                size: fileData.size ? String(fileData.size) : undefined,
                webViewLink: fileData.webViewLink ? String(fileData.webViewLink) : undefined,
            },
        };
    }

    public async listBackupFiles(folderId?: string): Promise<{ folder: DriveFolderInfo | null; files: DriveBackupFileEntry[] }> {
        let targetFolder: DriveFolderInfo | null = null;
        let q = "trashed=false and mimeType='application/json' and name contains 'editor_alfa_backup'";
        if (folderId || this.isConnected()) {
            try {
                targetFolder = await this.ensureBackupFolder(folderId);
                q = `'${targetFolder.folderId}' in parents and trashed=false and mimeType='application/json'`;
            } catch {
                targetFolder = null;
            }
        }
        const res = await this.driveFetch(
            `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,modifiedTime,size,webViewLink)&orderBy=modifiedTime desc&pageSize=20`
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(String(data?.error?.message || "Erro ao listar backups no Google Drive."));
        }
        const files = Array.isArray(data?.files)
            ? data.files.map((f: any) => ({
                  id: String(f.id),
                  name: String(f.name || "backup.json"),
                  modifiedTime: String(f.modifiedTime || ""),
                  size: f.size ? String(f.size) : undefined,
                  webViewLink: f.webViewLink ? String(f.webViewLink) : undefined,
              }))
            : [];
        return { folder: targetFolder, files };
    }

    public async downloadBackupFile(fileId: string): Promise<unknown> {
        const res = await this.driveFetch(
            `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`
        );
        if (!res.ok) {
            throw new Error("Não foi possível baixar o arquivo selecionado do Google Drive.");
        }
        return await res.json();
    }

    public async maybeAutoBackup(meta?: BackupMetaInfo): Promise<{
        driveUploaded: boolean;
        externalUpdated: boolean;
        backupMeta?: BackupMetaInfo;
    }> {
        const driveEnabled = Boolean(meta?.gdriveAutoEnabled) && this.isConnected();
        const hasBoundExternal = Boolean(ExternalDriveBackupClient.getBoundFileName());
        if (!driveEnabled && !hasBoundExternal) {
            return { driveUploaded: false, externalUpdated: false };
        }

        const backupEnvelope = await AuthClient.exportAdminBackup();
        const checksum = String(backupEnvelope?.checksumSha256 || "");
        let externalUpdated = false;
        let driveUploaded = false;
        let updatedMeta: BackupMetaInfo | undefined;

        if (hasBoundExternal) {
            const extRes = await ExternalDriveBackupClient.writeToBoundExternalHdIfReady(backupEnvelope);
            if (extRes) {
                externalUpdated = true;
                updatedMeta = await AuthClient.saveBackupMeta({ externalLastBackupAt: extRes.savedAt });
            }
        }

        if (driveEnabled && (!checksum || checksum !== this.lastUploadedChecksum)) {
            const { folder } = await this.uploadStandardizedBackup(backupEnvelope, meta?.gdriveFolderId);
            driveUploaded = true;
            updatedMeta = await AuthClient.saveBackupMeta({
                gdriveFolderId: folder.folderId,
                gdriveFolderUrl: folder.folderUrl,
                gdriveLastBackupAt: new Date().toISOString(),
            });
        }

        return { driveUploaded, externalUpdated, backupMeta: updatedMeta };
    }
}

export const GoogleDriveBackupClient = new GoogleDriveBackupManager();
