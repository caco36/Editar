import type { AppDataRepository, UserRecord } from "../db/RepositoryTypes.ts";
import {
    createDefaultCommercialSystemConfig,
    evaluateToolAccessForUser,
    normalizeCommercialSystemConfig,
    type CommercialSystemConfig,
    type ContractAcceptanceRecord,
    type StudentQuestionnaireResponse,
    type ToolEffectiveAccessStatus,
} from "../../config/CommercialEngine.ts";

export const COMMERCIAL_CONFIG_META_KEY = "commercial_engine_config_v2";
export const TOOL_CONTRACTS_META_KEY = "tool_contract_acceptances_v1";
export const USER_COMMERCIAL_PROFILES_META_KEY = "user_commercial_profiles_v1";

export interface UserCommercialProfile {
    questionnaire?: StudentQuestionnaireResponse;
    socialUnlockedUntil?: string;
    activeComboId?: string;
    unlockedToolIds?: string[];
    updatedAt: string;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
    if (!raw) return fallback;
    try {
        const parsed = JSON.parse(raw);
        return (parsed ?? fallback) as T;
    } catch {
        return fallback;
    }
}

export async function readCommercialSystemConfig(repo: AppDataRepository): Promise<CommercialSystemConfig> {
    const raw = await repo.getMeta(COMMERCIAL_CONFIG_META_KEY);
    if (!raw) return createDefaultCommercialSystemConfig();
    return normalizeCommercialSystemConfig(safeJsonParse<any>(raw, null));
}

export async function writeCommercialSystemConfig(
    repo: AppDataRepository,
    rawInput: unknown
): Promise<CommercialSystemConfig> {
    const normalized = normalizeCommercialSystemConfig(rawInput);
    normalized.updatedAt = new Date().toISOString();
    await repo.setMeta(COMMERCIAL_CONFIG_META_KEY, JSON.stringify(normalized));
    return normalized;
}

export async function readContractAcceptances(repo: AppDataRepository): Promise<ContractAcceptanceRecord[]> {
    const raw = await repo.getMeta(TOOL_CONTRACTS_META_KEY);
    const list = safeJsonParse<ContractAcceptanceRecord[]>(raw, []);
    return Array.isArray(list) ? list : [];
}

export async function appendContractAcceptance(
    repo: AppDataRepository,
    record: ContractAcceptanceRecord
): Promise<ContractAcceptanceRecord[]> {
    const current = await readContractAcceptances(repo);
    const next = [record, ...current].slice(0, 1000);
    await repo.setMeta(TOOL_CONTRACTS_META_KEY, JSON.stringify(next));
    return next;
}

export async function readUserCommercialProfilesMap(
    repo: AppDataRepository
): Promise<Record<string, UserCommercialProfile>> {
    const raw = await repo.getMeta(USER_COMMERCIAL_PROFILES_META_KEY);
    const parsed = safeJsonParse<Record<string, UserCommercialProfile>>(raw, {});
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
}

export async function readUserCommercialProfile(
    repo: AppDataRepository,
    userId: string
): Promise<UserCommercialProfile> {
    if (!userId) return { updatedAt: new Date().toISOString() };
    const map = await readUserCommercialProfilesMap(repo);
    return map[userId] || { updatedAt: new Date().toISOString() };
}

export async function writeUserCommercialProfile(
    repo: AppDataRepository,
    userId: string,
    patch: Partial<UserCommercialProfile>
): Promise<UserCommercialProfile> {
    const map = await readUserCommercialProfilesMap(repo);
    const current = map[userId] || { updatedAt: new Date().toISOString() };
    const next: UserCommercialProfile = {
        ...current,
        ...patch,
        updatedAt: new Date().toISOString(),
    };
    map[userId] = next;
    await repo.setMeta(USER_COMMERCIAL_PROFILES_META_KEY, JSON.stringify(map));
    return next;
}

export async function buildCatalogPayloadForUser(
    repo: AppDataRepository,
    user?: UserRecord | null
): Promise<{
    config: CommercialSystemConfig;
    toolAccessStatuses: ToolEffectiveAccessStatus[];
    userQuestionnaire: StudentQuestionnaireResponse | null;
    userContracts: ContractAcceptanceRecord[];
    userCommercialProfile: UserCommercialProfile | null;
}> {
    const [config, allContracts] = await Promise.all([
        readCommercialSystemConfig(repo),
        readContractAcceptances(repo),
    ]);

    const profile = user ? await readUserCommercialProfile(repo, user.id) : null;
    const userContracts = user ? allContracts.filter((c) => c.userId === user.id) : [];

    const signedVersionsMatch = userContracts.find((c) => c.contractVersion === config.contract.version);
    const signedContractVersion = signedVersionsMatch?.contractVersion || null;

    const isAdmin = Boolean(user?.role === "admin");
    const hasPaidPlan = Boolean(user && user.plan !== "free" && user.planStatus === "active");
    const activeCombo = profile?.activeComboId
        ? config.combos.find((c) => c.id === profile.activeComboId)
        : undefined;
    const activeComboToolIds = activeCombo
        ? activeCombo.includedToolIds
        : hasPaidPlan
        ? config.tools.map((t) => t.id)
        : profile?.unlockedToolIds || [];

    const socialUntilMs = profile?.socialUnlockedUntil ? Date.parse(profile.socialUnlockedUntil) : 0;
    const hasSocialUnlock = Boolean(Number.isFinite(socialUntilMs) && socialUntilMs > Date.now());

    const toolAccessStatuses = config.tools
        .filter((t) => t.active)
        .map((tool) =>
            evaluateToolAccessForUser({
                tool,
                userCreatedAtIso: user?.createdAt || new Date().toISOString(),
                userHasPaidCombo: hasPaidPlan || Boolean(profile?.activeComboId),
                activeComboToolIds,
                hasSocialUnlock,
                isAdmin,
                signedContractVersion,
                requiredContractVersion: config.contract.version,
            })
        );

    return {
        config,
        toolAccessStatuses,
        userQuestionnaire: profile?.questionnaire || null,
        userContracts,
        userCommercialProfile: profile,
    };
}
