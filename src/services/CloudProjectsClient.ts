import { AuthClient } from "./AuthClient.js";

export interface CloudProjectSummary {
    id: string;
    userId: string;
    title: string;
    course: string;
    theme: string;
    pages: number;
    createdAt: string;
    updatedAt: string;
}

const ACTIVE_CLOUD_PROJECT_KEY = "alfa_active_cloud_project_id_v1";
const PENDING_CLOUD_SYNC_KEY = "alfa_pending_cloud_sync_v1";

class CloudProjectsManager {
    private syncStatus: "idle" | "syncing" | "synced" | "offline" | "error" = "idle";
    private lastSyncAt: string | null = null;
    private syncTimer: any = null;
    private onlineListenerBound = false;

    public getActiveCloudProjectId(): string | null {
        try {
            return localStorage.getItem(ACTIVE_CLOUD_PROJECT_KEY) || null;
        } catch {
            return null;
        }
    }

    public setActiveCloudProjectId(id: string | null) {
        try {
            if (id) localStorage.setItem(ACTIVE_CLOUD_PROJECT_KEY, id);
            else localStorage.removeItem(ACTIVE_CLOUD_PROJECT_KEY);
        } catch {}
    }

    public getStatus(): { status: string; lastSyncAt: string | null; hasPendingOfflineSync: boolean } {
        let hasPendingOfflineSync = false;
        try {
            hasPendingOfflineSync = Boolean(localStorage.getItem(PENDING_CLOUD_SYNC_KEY));
        } catch {}
        return {
            status: this.syncStatus,
            lastSyncAt: this.lastSyncAt,
            hasPendingOfflineSync,
        };
    }

    public bindOnlineReconnectSync(getStateFn: () => any) {
        if (this.onlineListenerBound || typeof window === "undefined") return;
        this.onlineListenerBound = true;
        window.addEventListener("online", () => {
            if (!AuthClient.isLoggedIn()) return;
            try {
                if (localStorage.getItem(PENDING_CLOUD_SYNC_KEY)) {
                    const state = getStateFn();
                    if (state) void this.saveProject(state);
                }
            } catch {}
        });
    }

    public scheduleDebouncedSync(state: any) {
        if (!AuthClient.isLoggedIn()) return;
        if (!state || (!String(state.course || "").trim() && !String(state.theme || "").trim() && !String(state.sumario || "").trim())) {
            return;
        }
        if (this.syncTimer) clearTimeout(this.syncTimer);
        this.syncTimer = setTimeout(() => {
            void this.saveProject(state);
        }, 1600);
        if (typeof this.syncTimer?.unref === "function") {
            this.syncTimer.unref();
        }
    }

    public async listProjects(): Promise<CloudProjectSummary[]> {
        if (!AuthClient.isLoggedIn()) return [];
        const res = await AuthClient.authFetch("/api/projects");
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok) {
            throw new Error(String(data?.error || "Não foi possível carregar projetos da nuvem."));
        }
        return Array.isArray(data.projects) ? data.projects : [];
    }

    public async loadProject(projectId: string): Promise<any> {
        const res = await AuthClient.authFetch(`/api/projects/${encodeURIComponent(projectId)}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok || !data?.project?.state) {
            throw new Error(String(data?.error || "Não foi possível abrir o projeto na nuvem."));
        }
        this.setActiveCloudProjectId(data.project.id);
        return data.project;
    }

    public async saveProject(state: any, explicitTitle?: string): Promise<CloudProjectSummary | null> {
        if (!AuthClient.isLoggedIn()) return null;
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
            this.syncStatus = "offline";
            try {
                localStorage.setItem(PENDING_CLOUD_SYNC_KEY, "1");
            } catch {}
            return null;
        }

        this.syncStatus = "syncing";
        try {
            const existingId = this.getActiveCloudProjectId();
            const title =
                explicitTitle?.trim() ||
                String(state?.theme || "").trim() ||
                String(state?.course || "").trim() ||
                "Projeto Editor Alfa";

            const res = await AuthClient.authFetch("/api/projects", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    id: existingId || undefined,
                    title,
                    state,
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data?.ok || !data?.project) {
                throw new Error(String(data?.error || "Falha ao salvar na nuvem."));
            }
            this.setActiveCloudProjectId(data.project.id);
            this.syncStatus = "synced";
            this.lastSyncAt = new Date().toISOString();
            try {
                localStorage.removeItem(PENDING_CLOUD_SYNC_KEY);
            } catch {}
            return data.project as CloudProjectSummary;
        } catch {
            this.syncStatus = typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : "error";
            try {
                localStorage.setItem(PENDING_CLOUD_SYNC_KEY, "1");
            } catch {}
            return null;
        }
    }

    public async deleteProject(projectId: string): Promise<boolean> {
        const res = await AuthClient.authFetch(`/api/projects/${encodeURIComponent(projectId)}`, {
            method: "DELETE",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok) {
            throw new Error(String(data?.error || "Erro ao excluir projeto na nuvem."));
        }
        if (this.getActiveCloudProjectId() === projectId) {
            this.setActiveCloudProjectId(null);
        }
        return true;
    }
}

export const CloudProjectsClient = new CloudProjectsManager();
