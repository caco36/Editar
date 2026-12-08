import { SystemConfig } from "../config/SystemConfig.js";

export interface RagAuditSearchEntry {
    searchId: string;
    timestamp: string;
    theme: string;
    course: string;
    normalizedQuery: string;
    fetchedRawCount: number;
    approvedCount: number;
    discardedCount: number;
    validatedWorks: Array<{
        workId: string;
        title: string;
        authors: string[];
        year: number | null;
        sourceApi: string;
        normativeStatus: string;
        officialUrl: string;
    }>;
    discardedAudits: Array<{
        sourceApi: string;
        rawTitle: string;
        rejectionReason: string | null;
        gates: Record<string, boolean>;
    }>;
}

export class RagAuditLogger {
    private static recentSearches: RagAuditSearchEntry[] = [];
    private static maxHistory = 30;

    public static recordSearch(entry: RagAuditSearchEntry): void {
        this.recentSearches.unshift(entry);
        if (this.recentSearches.length > this.maxHistory) {
            this.recentSearches.pop();
        }
        SystemConfig.log(
            "RagAudit",
            entry.approvedCount > 0 ? "SUCCESS" : "WARN",
            `[BUSCA RAG] Tema: "${entry.theme.slice(0, 40)}..." · Brutos=${entry.fetchedRawCount} | Aprovados=${entry.approvedCount} | Bloqueados/Descartados=${entry.discardedCount}`
        );
    }

    public static getRecentSearches(): RagAuditSearchEntry[] {
        return [...this.recentSearches];
    }

    public static clear(): void {
        this.recentSearches = [];
    }
}
