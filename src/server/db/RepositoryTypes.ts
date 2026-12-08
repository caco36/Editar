export type UserRole = "admin" | "student";
export type UserPlan = "free" | "subscriber" | "vip" | "admin";
export type PlanStatus = "active" | "pending" | "suspended";
export type AuthProvider = "password" | "google";
export type DatabaseDriverName = "mysql_hostinger" | "local_file";

export interface UserRecord {
    id: string;
    email: string;
    name: string;
    role: UserRole;
    authProvider: AuthProvider;
    passwordHash: string | null;
    googleSub: string | null;
    plan: UserPlan;
    planStatus: PlanStatus;
    monthlyAiQuota: number;
    aiCallsUsed: number;
    quotaResetMonth: string;
    createdAt: string;
    updatedAt: string;
}

export interface UserPublicView {
    id: string;
    email: string;
    name: string;
    role: UserRole;
    authProvider: AuthProvider;
    plan: UserPlan;
    planStatus: PlanStatus;
    monthlyAiQuota: number;
    aiCallsUsed: number;
    quotaResetMonth: string;
    aiRemaining: number;
    hasPaidAccess: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface ProjectRecord {
    id: string;
    userId: string;
    title: string;
    course: string;
    theme: string;
    pages: number;
    stateJson: string;
    createdAt: string;
    updatedAt: string;
}

export interface ProjectSummary {
    id: string;
    userId: string;
    title: string;
    course: string;
    theme: string;
    pages: number;
    createdAt: string;
    updatedAt: string;
}

export interface VoucherRecord {
    code: string;
    plan: Exclude<UserPlan, "free" | "admin">;
    monthlyAiQuota: number;
    maxUses: number;
    usedCount: number;
    active: boolean;
    createdByEmail: string;
    createdAt: string;
}

export interface VoucherRedemptionRecord {
    code: string;
    userId: string;
    redeemedAt: string;
}

export interface RepositoryFullSnapshot {
    meta: Record<string, string>;
    users: UserRecord[];
    projects: ProjectRecord[];
    vouchers: VoucherRecord[];
    voucherRedemptions: VoucherRedemptionRecord[];
}

export interface QuotaReservationResult {
    allowed: boolean;
    reason?: string;
    used: number;
    limit: number;
    remaining: number;
}

export interface UpsertProjectInput {
    id?: string;
    title: string;
    course: string;
    theme: string;
    pages: number;
    stateJson: string;
}

export interface CreateUserInput {
    id: string;
    email: string;
    name: string;
    role: UserRole;
    authProvider: AuthProvider;
    passwordHash: string | null;
    googleSub: string | null;
    plan: UserPlan;
    planStatus: PlanStatus;
    monthlyAiQuota: number;
    quotaResetMonth: string;
}

export interface UpdateUserPlanInput {
    plan?: UserPlan;
    planStatus?: PlanStatus;
    monthlyAiQuota?: number;
    aiCallsUsed?: number;
    role?: UserRole;
}

export interface CreateVoucherInput {
    code: string;
    plan: Exclude<UserPlan, "free" | "admin">;
    monthlyAiQuota: number;
    maxUses: number;
    createdByEmail: string;
}

export interface AppDataRepository {
    readonly driverName: DatabaseDriverName;
    init(): Promise<void>;
    getMeta(key: string): Promise<string | null>;
    setMeta(key: string, value: string): Promise<void>;
    getUserById(id: string): Promise<UserRecord | null>;
    getUserByEmail(email: string): Promise<UserRecord | null>;
    createUser(input: CreateUserInput): Promise<UserRecord>;
    updateUserProfile(
        id: string,
        patch: Partial<Pick<UserRecord, "name" | "passwordHash" | "googleSub" | "authProvider" | "role">>
    ): Promise<UserRecord | null>;
    updateUserPlan(id: string, patch: UpdateUserPlanInput): Promise<UserRecord | null>;
    deleteUser(id: string): Promise<boolean>;
    listUsers(): Promise<UserRecord[]>;
    consumeAiQuota(userId: string, currentMonth: string): Promise<QuotaReservationResult>;
    listProjectsByUser(userId: string): Promise<ProjectSummary[]>;
    getProjectById(projectId: string, userId: string): Promise<ProjectRecord | null>;
    upsertProject(userId: string, input: UpsertProjectInput): Promise<ProjectSummary>;
    deleteProject(projectId: string, userId: string): Promise<boolean>;
    listVouchers(): Promise<VoucherRecord[]>;
    createVoucher(input: CreateVoucherInput): Promise<VoucherRecord>;
    deactivateVoucher(code: string): Promise<boolean>;
    redeemVoucher(
        code: string,
        userId: string,
        currentMonth: string
    ): Promise<{ ok: boolean; error?: string; user?: UserRecord }>;
    exportFullSnapshot(): Promise<RepositoryFullSnapshot>;
    restoreFullSnapshot(snapshot: RepositoryFullSnapshot): Promise<void>;
}

export function getCurrentMonthKey(date = new Date()): string {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
}

export function toPublicUser(user: UserRecord): UserPublicView {
    const currentMonth = getCurrentMonthKey();
    const used = user.quotaResetMonth === currentMonth ? Math.max(0, user.aiCallsUsed) : 0;
    const limit = Math.max(0, user.monthlyAiQuota);
    const remaining = user.role === "admin" ? 999999 : Math.max(0, limit - used);
    const hasPaidAccess =
        user.role === "admin" ||
        ((user.plan === "subscriber" || user.plan === "vip") && user.planStatus === "active");

    return {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        authProvider: user.authProvider,
        plan: user.plan,
        planStatus: user.planStatus,
        monthlyAiQuota: user.role === "admin" ? 999999 : limit,
        aiCallsUsed: used,
        quotaResetMonth: currentMonth,
        aiRemaining: remaining,
        hasPaidAccess,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
    };
}
