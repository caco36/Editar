import type {
    EditheModule1HandoffRecord,
    ThemeOptionCandidateInput,
    ThemesVaultBatchRecord,
    TsacCitationCard,
    ValidatedWorkRecord,
} from "../server/rag/RagTypes.js";
import type { UnifiedSearchExecutionReport } from "../server/rag/AcademicSearchService.js";

function resolveApiBaseUrl(): string | null {
    if (typeof window !== "undefined" && window.location?.origin) {
        return window.location.origin;
    }
    const envBase =
        typeof process !== "undefined" ? process.env?.EDITOR_ALFA_RAG_BASE_URL?.trim() : "";
    return envBase || null;
}

export class BibliographicRagClient {
    public static isLiveServerAvailable(): boolean {
        return resolveApiBaseUrl() !== null;
    }

    public static async searchTemaE(
        temaE: string,
        course: string
    ): Promise<UnifiedSearchExecutionReport | null> {
        const baseUrl = resolveApiBaseUrl();
        if (!baseUrl) return null;

        const response = await fetch(`${baseUrl}/api/rag/search-tema-e`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ temaE, course }),
        });

        if (!response.ok) {
            const payload = await response.json().catch(() => ({}));
            throw new Error(payload?.error || `Falha na busca bibliográfica (${response.status}).`);
        }

        const data = await response.json();
        return (data?.report as UnifiedSearchExecutionReport) || null;
    }

    public static async scoreAndVaultOptions(params: {
        course: string;
        temaE: ThemeOptionCandidateInput;
        childThemes10: ThemeOptionCandidateInput[];
        minimumRequiredPrimaryWorks?: number;
    }): Promise<ThemesVaultBatchRecord | null> {
        const baseUrl = resolveApiBaseUrl();
        if (!baseUrl) return null;

        const response = await fetch(`${baseUrl}/api/rag/score-and-vault`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(params),
        });

        if (!response.ok) {
            const payload = await response.json().catch(() => ({}));
            throw new Error(payload?.error || `Falha ao calcular escore bibliográfico (${response.status}).`);
        }

        const data = await response.json();
        return (data?.vaultBatch as ThemesVaultBatchRecord) || null;
    }

    public static async confirmSelectionInVault(
        vaultBatchId: string,
        selectedOptionId: string
    ): Promise<ThemesVaultBatchRecord | null> {
        const baseUrl = resolveApiBaseUrl();
        if (!baseUrl || !vaultBatchId || !selectedOptionId) return null;

        const response = await fetch(`${baseUrl}/api/rag/vault/select`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ vaultBatchId, selectedOptionId }),
        });

        if (!response.ok) {
            return null;
        }

        const data = await response.json();
        return (data?.vaultBatch as ThemesVaultBatchRecord) || null;
    }

    /**
     * Salva no banco do servidor o Pacote Oficial da Última Alça da EDITHE (Módulo 1),
     * contendo o tema pronto entregue ao Módulo 2 e a quantidade/lista exata de Objetivos
     * Específicos para o cálculo dos capítulos do Sumário.
     */
    public static async saveModule1Handoff(
        record: EditheModule1HandoffRecord
    ): Promise<EditheModule1HandoffRecord | null> {
        const baseUrl = resolveApiBaseUrl();
        if (!baseUrl) return null;

        const response = await fetch(`${baseUrl}/api/rag/handoff`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(record),
        });

        if (!response.ok) {
            return null;
        }

        const data = await response.json();
        return (data?.handoff as EditheModule1HandoffRecord) || null;
    }

    public static async getLatestModule1Handoff(
        course?: string
    ): Promise<EditheModule1HandoffRecord | null> {
        const baseUrl = resolveApiBaseUrl();
        if (!baseUrl) return null;

        const qs = course && course.trim() ? `?course=${encodeURIComponent(course.trim())}` : "";
        const response = await fetch(`${baseUrl}/api/rag/handoff/latest${qs}`);
        if (!response.ok) {
            return null;
        }

        const data = await response.json();
        return (data?.handoff as EditheModule1HandoffRecord) || null;
    }

    public static async getModule1HandoffById(
        handoffId: string
    ): Promise<EditheModule1HandoffRecord | null> {
        const baseUrl = resolveApiBaseUrl();
        if (!baseUrl || !handoffId.trim()) return null;

        const response = await fetch(
            `${baseUrl}/api/rag/handoff/${encodeURIComponent(handoffId.trim())}`
        );
        if (!response.ok) {
            return null;
        }

        const data = await response.json();
        return (data?.handoff as EditheModule1HandoffRecord) || null;
    }

    /**
     * Resume de forma compacta as obras validadas para orientar a EDITHE na derivação
     * dos 10 temas-filho com lastro real (economizando tokens no prompt).
     */
    public static buildCompactDossierForEdithe(
        works: ValidatedWorkRecord[],
        citations: TsacCitationCard[]
    ): Array<{
        chamada: string;
        titulo: string;
        ano: number;
        vigencia: string;
        usoPermitido: string;
        sinteseVerificada: string;
    }> {
        const citByWork = new Map(citations.map((c) => [c.workId, c]));
        return works.slice(0, 12).map((w) => {
            const cit = citByWork.get(w.workId);
            return {
                chamada: cit?.nbr10520Parenthetical || `(${w.authors[0] || "AUTOR"}, ${w.year})`,
                titulo: w.title,
                ano: w.year,
                vigencia: w.normativeStatus,
                usoPermitido: w.allowedAsPrimaryBasis
                    ? "BASE_PRIMARIA_TSAC_S"
                    : "APENAS_COMPARACAO_HISTORICA_PROIBIDO_COMO_BASE",
                sinteseVerificada: w.abstractOrExcerpt.slice(0, 220),
            };
        });
    }
}
