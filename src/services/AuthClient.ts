export interface AuthUserView {
    id: string;
    email: string;
    name: string;
    role: "admin" | "student";
    authProvider: "password" | "google";
    plan: "free" | "subscriber" | "vip" | "admin";
    planStatus: "active" | "pending" | "suspended";
    monthlyAiQuota: number;
    aiCallsUsed: number;
    quotaResetMonth: string;
    aiRemaining: number;
    hasPaidAccess: boolean;
}

export interface AuthServerStatus {
    dbDriver: "mysql_hostinger" | "local_file";
    googleOAuthEnabled: boolean;
    googleServerOAuthEnabled?: boolean;
    firebaseGoogleAuthEnabled?: boolean;
    googleCallbackUrl: string;
    adminNeedsSetup: boolean;
    adminEmailHint?: string;
    publicAppUrl?: string;
}

export interface PortalAuthSummary {
    loggedIn: boolean;
    paid: boolean;
    isAdmin: boolean;
    name: string;
    email: string;
    plan: AuthUserView["plan"];
    planStatus: AuthUserView["planStatus"];
    aiCallsUsed: number;
    monthlyAiQuota: number;
    aiRemaining: number;
}

type AuthListener = () => void;

class AuthClientManager {
    private token: string | null = (() => {
        try {
            return localStorage.getItem("editor_alfa_token");
        } catch {
            return null;
        }
    })();
    private cookieAuthenticated = false;
    private user: AuthUserView | null = null;
    private serverStatus: AuthServerStatus | null = null;
    private listeners = new Set<AuthListener>();

    public subscribe(fn: AuthListener): () => void {
        this.listeners.add(fn);
        return () => this.listeners.delete(fn);
    }

    private notify() {
        this.listeners.forEach((fn) => {
            try {
                fn();
            } catch {}
        });
    }

    public getToken(): string | null {
        return this.token;
    }

    public getUser(): AuthUserView | null {
        return this.user;
    }

    public getServerStatus(): AuthServerStatus | null {
        return this.serverStatus;
    }

    public isLoggedIn(): boolean {
        return Boolean((this.token || this.cookieAuthenticated) && this.user);
    }

    public isAdmin(): boolean {
        return Boolean((this.token || this.cookieAuthenticated) && this.user?.role === "admin");
    }

    public hasPaidAccess(): boolean {
        return Boolean((this.token || this.cookieAuthenticated) && this.user?.hasPaidAccess);
    }

    public getPortalAuthSummary(): PortalAuthSummary {
        if ((!this.token && !this.cookieAuthenticated) || !this.user) {
            return {
                loggedIn: false,
                paid: false,
                isAdmin: false,
                name: "",
                email: "",
                plan: "free",
                planStatus: "pending",
                aiCallsUsed: 0,
                monthlyAiQuota: 0,
                aiRemaining: 0,
            };
        }
        return {
            loggedIn: true,
            paid: Boolean(this.user.hasPaidAccess),
            isAdmin: this.user.role === "admin",
            name: this.user.name,
            email: this.user.email,
            plan: this.user.plan,
            planStatus: this.user.planStatus,
            aiCallsUsed: this.user.aiCallsUsed,
            monthlyAiQuota: this.user.monthlyAiQuota,
            aiRemaining: this.user.aiRemaining,
        };
    }

    public setSessionInMemory(token: string, user: AuthUserView) {
        this.token = token;
        this.cookieAuthenticated = true;
        this.user = user;
        try {
            localStorage.setItem("editor_alfa_token", token);
        } catch {}
        this.notify();
    }

    public updateQuotaFromMeta(quota: any) {
        if (!this.user || !quota || typeof quota !== "object") return;
        if (typeof quota.used === "number") this.user.aiCallsUsed = quota.used;
        if (typeof quota.limit === "number") this.user.monthlyAiQuota = quota.limit;
        if (typeof quota.remaining === "number") this.user.aiRemaining = quota.remaining;
        this.notify();
    }

    public clearSessionInMemory() {
        this.token = null;
        this.cookieAuthenticated = false;
        this.user = null;
        try {
            localStorage.removeItem("editor_alfa_token");
        } catch {}
        this.notify();
    }

    public async authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
        const headers = new Headers(init.headers || {});
        if (!headers.has("X-Requested-With")) {
            headers.set("X-Requested-With", "XMLHttpRequest");
        }
        if (this.token) {
            headers.set("Authorization", `Bearer ${this.token}`);
        }
        return fetch(input, { ...init, credentials: "include", headers });
    }

    public async refreshServerStatus(): Promise<AuthServerStatus | null> {
        try {
            const res = await fetch("/api/auth/status");
            const data = await res.json();
            if (res.ok && data?.ok) {
                this.serverStatus = {
                    dbDriver: data.dbDriver === "mysql_hostinger" ? "mysql_hostinger" : "local_file",
                    googleOAuthEnabled: Boolean(data.googleOAuthEnabled),
                    googleServerOAuthEnabled: Boolean(data.googleServerOAuthEnabled),
                    firebaseGoogleAuthEnabled: Boolean(data.firebaseGoogleAuthEnabled),
                    googleCallbackUrl: String(data.googleCallbackUrl || ""),
                    adminNeedsSetup: Boolean(data.adminNeedsSetup),
                    adminEmailHint: data.adminEmailHint ? String(data.adminEmailHint) : undefined,
                    publicAppUrl: data.publicAppUrl ? String(data.publicAppUrl) : undefined,
                };
                this.notify();
                return this.serverStatus;
            }
        } catch {}
        return this.serverStatus;
    }

    public async restoreSession(): Promise<AuthUserView | null> {
        try {
            const res = await this.authFetch("/api/auth/me");
            const data = await res.json().catch(() => ({}));
            if (res.ok && data?.ok && data.user) {
                this.cookieAuthenticated = true;
                this.user = data.user;
                this.notify();
                return this.user;
            }
            if (res.status === 401) {
                this.clearSessionInMemory();
            }
        } catch {}
        return null;
    }

    public async refreshCurrentUser(): Promise<AuthUserView | null> {
        if (!this.token && !this.cookieAuthenticated) return null;
        try {
            const res = await this.authFetch("/api/auth/me");
            const data = await res.json();
            if (res.ok && data?.ok && data.user) {
                this.cookieAuthenticated = true;
                this.user = data.user;
                this.notify();
                return this.user;
            }
            if (res.status === 401) {
                this.clearSessionInMemory();
            }
        } catch {}
        return this.user;
    }

    private async parseJsonSafe(res: Response): Promise<any> {
        const contentType = String(res.headers.get("content-type") || "").toLowerCase();
        if (!contentType.includes("application/json")) {
            return null;
        }
        return res.json().catch(() => null);
    }

    private async postAuthPayload(
        url: string,
        body: Record<string, unknown>,
        fallbackErr: string,
        useAuthFetch = false
    ): Promise<any> {
        let res: Response;
        try {
            res = useAuthFetch
                ? await this.authFetch(url, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify(body),
                  })
                : await fetch(url, {
                      method: "POST",
                      credentials: "include",
                      headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
                      body: JSON.stringify(body),
                  });
        } catch {
            throw new Error("Sem conexão com o servidor de login. Verifique sua internet ou aguarde alguns segundos.");
        }

        const data = await this.parseJsonSafe(res);
        if (data === null) {
            throw new Error("Servidor reiniciando ou indisponível no momento. Aguarde alguns segundos e tente novamente.");
        }
        if (!res.ok || !data?.ok || !data?.token || !data?.user) {
            throw new Error(String(data?.error || fallbackErr));
        }
        return data;
    }

    public async login(email: string, password: string): Promise<AuthUserView> {
        const data = await this.postAuthPayload(
            "/api/auth/login",
            { email, password },
            "E-mail ou senha incorretos."
        );
        this.setSessionInMemory(data.token, data.user);
        if (this.serverStatus) this.serverStatus.adminNeedsSetup = false;
        this.notify();
        return data.user;
    }

    public async register(email: string, name: string, password: string): Promise<AuthUserView> {
        const data = await this.postAuthPayload(
            "/api/auth/register",
            { email, name, password },
            "Não foi possível concluir seu cadastro."
        );
        this.setSessionInMemory(data.token, data.user);
        return data.user;
    }

    public async claimAdmin(email: string, name: string, password: string): Promise<AuthUserView> {
        const data = await this.postAuthPayload(
            "/api/auth/admin/claim",
            { email, name, password },
            "Falha ao ativar conta de Administrador."
        );
        this.setSessionInMemory(data.token, data.user);
        if (this.serverStatus) this.serverStatus.adminNeedsSetup = false;
        this.notify();
        return data.user;
    }

    public async changePassword(currentPassword: string, newPassword: string): Promise<AuthUserView> {
        const data = await this.postAuthPayload(
            "/api/auth/change-password",
            { currentPassword, newPassword },
            "Não foi possível alterar sua senha.",
            true
        );
        this.setSessionInMemory(data.token, data.user);
        return data.user;
    }

    public async changePasswordDirect(
        email: string,
        currentPassword: string,
        newPassword: string
    ): Promise<AuthUserView> {
        const data = await this.postAuthPayload(
            "/api/auth/change-password-direct",
            { email, currentPassword, newPassword },
            "Não foi possível alterar a senha."
        );
        this.setSessionInMemory(data.token, data.user);
        if (this.serverStatus) this.serverStatus.adminNeedsSetup = false;
        this.notify();
        return data.user;
    }

    public async loginWithFirebaseGoogleIdToken(idToken: string): Promise<AuthUserView> {
        const data = await this.postAuthPayload(
            "/api/auth/google/firebase",
            { idToken },
            "Falha ao autenticar com o Google."
        );
        this.setSessionInMemory(data.token, data.user);
        if (this.serverStatus) this.serverStatus.adminNeedsSetup = false;
        this.notify();
        return data.user;
    }

    public async redeemVoucher(code: string): Promise<AuthUserView> {
        const res = await this.authFetch("/api/auth/redeem-voucher", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok || !data?.user) {
            throw new Error(String(data?.error || "Código inválido ou já utilizado."));
        }
        this.user = data.user;
        this.notify();
        return data.user;
    }

    public async adminPreRegisterUser(payload: {
        name: string;
        email: string;
        password: string;
        plan: "subscriber" | "vip";
        monthlyAiQuota?: number;
    }): Promise<AuthUserView> {
        const res = await this.authFetch("/api/admin/users", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok || !data?.user) {
            throw new Error(String(data?.error || "Não foi possível pré-cadastrar o usuário."));
        }
        return data.user as AuthUserView;
    }

    public async adminUpdateUser(
        userId: string,
        patch: {
            plan?: "free" | "subscriber" | "vip" | "admin";
            planStatus?: "active" | "pending" | "suspended";
            monthlyAiQuota?: number;
            resetQuota?: boolean;
            password?: string;
        }
    ): Promise<AuthUserView | null> {
        const res = await this.authFetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(patch),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok) {
            throw new Error(String(data?.error || "Não foi possível atualizar a conta."));
        }
        return (data.user as AuthUserView) || null;
    }

    public async adminDeleteUser(userId: string): Promise<void> {
        const res = await this.authFetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
            method: "DELETE",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok) {
            throw new Error(String(data?.error || "Não foi possível excluir a conta."));
        }
    }

    public async savePublicAppUrl(publicAppUrl: string): Promise<{
        publicAppUrl: string;
        normalizedFromDev: boolean;
        isAiStudioDevOrigin?: boolean;
        isAiStudioPreOrigin?: boolean;
    }> {
        const res = await this.authFetch("/api/admin/settings/public-url", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ publicAppUrl }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok || !data?.publicAppUrl) {
            throw new Error(String(data?.error || "Não foi possível salvar o link público do sistema."));
        }
        const saved = String(data.publicAppUrl);
        if (this.serverStatus) {
            this.serverStatus.publicAppUrl = saved;
        }
        this.notify();
        return {
            publicAppUrl: saved,
            normalizedFromDev: Boolean(data.normalizedFromDev),
            isAiStudioDevOrigin: Boolean(data.isAiStudioDevOrigin),
            isAiStudioPreOrigin: Boolean(data.isAiStudioPreOrigin),
        };
    }

    public async requestGoogleAuthUrl(): Promise<{ enabled: boolean; url?: string; callbackUrl?: string; message?: string }> {
        const res = await fetch("/api/auth/google/url");
        const data = await res.json().catch(() => ({}));
        return {
            enabled: Boolean(data?.enabled),
            url: data?.url ? String(data.url) : undefined,
            callbackUrl: data?.callbackUrl ? String(data.callbackUrl) : undefined,
            message: data?.message ? String(data.message) : undefined,
        };
    }

    public async exportAdminBackup(): Promise<any> {
        const res = await this.authFetch("/api/admin/backup/export");
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok || !data?.backup) {
            throw new Error(String(data?.error || "Não foi possível exportar o backup do banco."));
        }
        return data.backup;
    }

    public async previewAdminBackup(rawBackup: unknown): Promise<BackupMigrationPreview> {
        const res = await this.authFetch("/api/admin/backup/preview", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ backup: rawBackup }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok || !data?.preview) {
            throw new Error(String(data?.error || "O arquivo de backup falhou na verificação de integridade."));
        }
        return data.preview as BackupMigrationPreview;
    }

    public async restoreAdminBackup(
        rawBackup: unknown,
        confirmRestore: true
    ): Promise<{ backupMeta: BackupMetaInfo; migration: BackupMigrationSummary }> {
        const res = await this.authFetch("/api/admin/backup/restore", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ backup: rawBackup, confirmRestore }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok) {
            throw new Error(String(data?.error || "Não foi possível restaurar o backup selecionado."));
        }
        return {
            backupMeta: data.backupMeta as BackupMetaInfo,
            migration: data.migration as BackupMigrationSummary,
        };
    }

    public async saveBackupMeta(patch: {
        gdriveFolderId?: string;
        gdriveFolderUrl?: string;
        gdriveAutoEnabled?: boolean;
        gdriveLastBackupAt?: string;
        externalLastBackupAt?: string;
    }): Promise<BackupMetaInfo> {
        const res = await this.authFetch("/api/admin/backup/meta", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(patch),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok || !data?.backupMeta) {
            throw new Error(String(data?.error || "Não foi possível salvar a configuração de backup."));
        }
        return data.backupMeta as BackupMetaInfo;
    }

    public async restoreBootstrapBackup(
        rawBackup: unknown,
        confirmRestore: true
    ): Promise<{ user: AuthUserView; migration: BackupMigrationSummary }> {
        const res = await fetch("/api/auth/admin/restore-bootstrap", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
            body: JSON.stringify({ backup: rawBackup, confirmRestore }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok || !data?.token || !data?.user) {
            throw new Error(String(data?.error || "Não foi possível restaurar o backup inicial."));
        }
        this.setSessionInMemory(data.token, data.user);
        if (this.serverStatus) this.serverStatus.adminNeedsSetup = false;
        this.notify();
        return {
            user: data.user as AuthUserView,
            migration: data.migration as BackupMigrationSummary,
        };
    }

    public async logout(): Promise<void> {
        try {
            await this.authFetch("/api/auth/logout", { method: "POST" });
        } catch {}
        this.clearSessionInMemory();
    }
}

export interface BackupMetaInfo {
    formatId: string;
    schemaVersion: number;
    gdriveFolderId: string;
    gdriveFolderUrl: string;
    gdriveAutoEnabled: boolean;
    gdriveLastBackupAt: string;
    externalLastBackupAt: string;
}

export interface BackupStatsSummary {
    usersCount: number;
    projectsCount: number;
    vouchersCount: number;
    redemptionsCount: number;
}

export interface BackupMigrationSummary {
    sourceSchemaVersion: number;
    targetSchemaVersion: number;
    migrated: boolean;
    checksumVerified: boolean;
    warnings: string[];
    stats: BackupStatsSummary;
}

export interface BackupMigrationPreview extends BackupMigrationSummary {
    format: string;
    checksumSha256: string;
    exportedAt: string;
    sourceDriver: string;
}

export const AuthClient = new AuthClientManager();
