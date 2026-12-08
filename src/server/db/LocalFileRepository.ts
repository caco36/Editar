import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { hashPassword } from "../auth/AuthService.ts";
import {
    getCurrentMonthKey,
    type AppDataRepository,
    type CreateUserInput,
    type CreateVoucherInput,
    type ProjectRecord,
    type ProjectSummary,
    type QuotaReservationResult,
    type RepositoryFullSnapshot,
    type UpdateUserPlanInput,
    type UpsertProjectInput,
    type UserRecord,
    type VoucherRecord,
} from "./RepositoryTypes.ts";

interface LocalStoreSchema {
    version: number;
    meta: Record<string, string>;
    users: UserRecord[];
    projects: ProjectRecord[];
    vouchers: VoucherRecord[];
    voucherRedemptions: Array<{ code: string; userId: string; redeemedAt: string }>;
}

function createEmptyStore(): LocalStoreSchema {
    return {
        version: 1,
        meta: {},
        users: [],
        projects: [],
        vouchers: [],
        voucherRedemptions: [],
    };
}

function createSeededStore(): LocalStoreSchema {
    const now = new Date().toISOString();
    const currentMonth = getCurrentMonthKey();
    const adminEmail = (process.env.ADMIN_EMAIL || "hazimuthe@gmail.com").trim().toLowerCase();
    const envPass = (process.env.ADMIN_BOOTSTRAP_PASSCODE || "").trim();
    return {
        version: 1,
        meta: {},
        users: [
            {
                id: "usr_admin_default",
                email: adminEmail,
                name: "Antônio (Admin)",
                role: "admin",
                authProvider: "password",
                passwordHash: envPass ? hashPassword(envPass) : null,
                googleSub: null,
                plan: "vip",
                planStatus: "active",
                monthlyAiQuota: 1000,
                aiCallsUsed: 0,
                quotaResetMonth: currentMonth,
                createdAt: now,
                updatedAt: now,
            }
        ],
        projects: [],
        vouchers: [
            {
                code: "ALFA-VIP-2026",
                plan: "vip",
                monthlyAiQuota: 1000,
                maxUses: 99,
                usedCount: 0,
                active: true,
                createdByEmail: "hazimuthe@gmail.com",
                createdAt: now,
            }
        ],
        voucherRedemptions: [],
    };
}

export class LocalFileRepository implements AppDataRepository {
    public readonly driverName = "local_file" as const;
    private readonly filePath: string;
    private lockChain: Promise<unknown> = Promise.resolve();

    constructor(filePath: string) {
        this.filePath = path.resolve(filePath);
    }

    private withLock<T>(fn: () => Promise<T>): Promise<T> {
        const next = this.lockChain.then(fn, fn);
        this.lockChain = next.catch(() => {});
        return next;
    }

    private async readData(): Promise<LocalStoreSchema> {
        try {
            const raw = await fs.readFile(this.filePath, "utf-8");
            const parsed = JSON.parse(raw);
            const store: LocalStoreSchema = {
                version: 1,
                meta: parsed?.meta && typeof parsed.meta === "object" ? parsed.meta : {},
                users: Array.isArray(parsed?.users) ? parsed.users : [],
                projects: Array.isArray(parsed?.projects) ? parsed.projects : [],
                vouchers: Array.isArray(parsed?.vouchers) ? parsed.vouchers : [],
                voucherRedemptions: Array.isArray(parsed?.voucherRedemptions) ? parsed.voucherRedemptions : [],
            };
            if (store.users.length === 0 && this.filePath.endsWith("editor_alfa_db.json")) {
                return createSeededStore();
            }
            return store;
        } catch (err: any) {
            if (err?.code === "ENOENT") {
                if (this.filePath.endsWith("editor_alfa_db.json")) {
                    return createSeededStore();
                }
                return createEmptyStore();
            }
            throw err;
        }
    }

    private async writeData(data: LocalStoreSchema): Promise<void> {
        const dir = path.dirname(this.filePath);
        await fs.mkdir(dir, { recursive: true });
        const tempFile = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
        await fs.writeFile(tempFile, JSON.stringify(data, null, 2), "utf-8");
        await fs.rename(tempFile, this.filePath);
    }

    public async init(): Promise<void> {
        await this.withLock(async () => {
            try {
                await fs.access(this.filePath);
            } catch {
                const initialStore = this.filePath.endsWith("editor_alfa_db.json")
                    ? createSeededStore()
                    : createEmptyStore();
                await this.writeData(initialStore);
            }
        });
    }

    public async getMeta(key: string): Promise<string | null> {
        const data = await this.readData();
        return Object.prototype.hasOwnProperty.call(data.meta, key) ? data.meta[key] : null;
    }

    public async setMeta(key: string, value: string): Promise<void> {
        await this.withLock(async () => {
            const data = await this.readData();
            data.meta[key] = String(value);
            await this.writeData(data);
        });
    }

    public async getUserById(id: string): Promise<UserRecord | null> {
        const data = await this.readData();
        return data.users.find((u) => u.id === id) || null;
    }

    public async getUserByEmail(email: string): Promise<UserRecord | null> {
        const norm = email.trim().toLowerCase();
        const data = await this.readData();
        return data.users.find((u) => u.email.toLowerCase() === norm) || null;
    }

    public async createUser(input: CreateUserInput): Promise<UserRecord> {
        return this.withLock(async () => {
            const data = await this.readData();
            const norm = input.email.trim().toLowerCase();
            if (data.users.some((u) => u.email.toLowerCase() === norm)) {
                throw new Error("Já existe uma conta cadastrada com este e-mail.");
            }
            const now = new Date().toISOString();
            const rec: UserRecord = {
                id: input.id,
                email: norm,
                name: input.name.trim(),
                role: input.role,
                authProvider: input.authProvider,
                passwordHash: input.passwordHash,
                googleSub: input.googleSub,
                plan: input.plan,
                planStatus: input.planStatus,
                monthlyAiQuota: input.monthlyAiQuota,
                aiCallsUsed: 0,
                quotaResetMonth: input.quotaResetMonth || getCurrentMonthKey(),
                createdAt: now,
                updatedAt: now,
            };
            data.users.push(rec);
            await this.writeData(data);
            return rec;
        });
    }

    public async updateUserProfile(
        id: string,
        patch: Partial<Pick<UserRecord, "name" | "passwordHash" | "googleSub" | "authProvider" | "role">>
    ): Promise<UserRecord | null> {
        return this.withLock(async () => {
            const data = await this.readData();
            const user = data.users.find((u) => u.id === id);
            if (!user) return null;
            if (typeof patch.name === "string" && patch.name.trim()) user.name = patch.name.trim();
            if (patch.passwordHash !== undefined) user.passwordHash = patch.passwordHash;
            if (patch.googleSub !== undefined) user.googleSub = patch.googleSub;
            if (patch.authProvider !== undefined) user.authProvider = patch.authProvider;
            if (patch.role !== undefined) user.role = patch.role;
            user.updatedAt = new Date().toISOString();
            await this.writeData(data);
            return user;
        });
    }

    public async updateUserPlan(id: string, patch: UpdateUserPlanInput): Promise<UserRecord | null> {
        return this.withLock(async () => {
            const data = await this.readData();
            const user = data.users.find((u) => u.id === id);
            if (!user) return null;
            if (patch.plan !== undefined) user.plan = patch.plan;
            if (patch.planStatus !== undefined) user.planStatus = patch.planStatus;
            if (typeof patch.monthlyAiQuota === "number" && Number.isFinite(patch.monthlyAiQuota)) {
                user.monthlyAiQuota = Math.max(0, Math.floor(patch.monthlyAiQuota));
            }
            if (typeof patch.aiCallsUsed === "number" && Number.isFinite(patch.aiCallsUsed)) {
                user.aiCallsUsed = Math.max(0, Math.floor(patch.aiCallsUsed));
            }
            if (patch.role !== undefined) user.role = patch.role;
            user.updatedAt = new Date().toISOString();
            await this.writeData(data);
            return user;
        });
    }

    public async listUsers(): Promise<UserRecord[]> {
        const data = await this.readData();
        return [...data.users].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    public async deleteUser(id: string): Promise<boolean> {
        return this.withLock(async () => {
            const data = await this.readData();
            const idx = data.users.findIndex((u) => u.id === id);
            if (idx < 0) return false;
            data.users.splice(idx, 1);
            data.projects = data.projects.filter((p) => p.userId !== id);
            data.voucherRedemptions = data.voucherRedemptions.filter((r) => r.userId !== id);
            await this.writeData(data);
            return true;
        });
    }

    public async consumeAiQuota(userId: string, currentMonth: string): Promise<QuotaReservationResult> {
        return this.withLock(async () => {
            const data = await this.readData();
            const user = data.users.find((u) => u.id === userId);
            if (!user) {
                return { allowed: false, reason: "Conta não encontrada.", used: 0, limit: 0, remaining: 0 };
            }
            if (user.quotaResetMonth !== currentMonth) {
                user.aiCallsUsed = 0;
                user.quotaResetMonth = currentMonth;
            }
            if (user.role === "admin") {
                user.aiCallsUsed += 1;
                user.updatedAt = new Date().toISOString();
                await this.writeData(data);
                return { allowed: true, used: user.aiCallsUsed, limit: 999999, remaining: 999999 };
            }
            if (user.planStatus === "suspended") {
                return {
                    allowed: false,
                    reason: "Assinatura suspensa. Entre em contato com o suporte Letra Alfa.",
                    used: user.aiCallsUsed,
                    limit: user.monthlyAiQuota,
                    remaining: 0,
                };
            }
            if (user.plan === "free" || user.planStatus !== "active") {
                return {
                    allowed: false,
                    reason: "Plano gratuito ou pendente de ativação. Ative um código de assinante ou aguarde liberação para gerar com IA.",
                    used: user.aiCallsUsed,
                    limit: user.monthlyAiQuota,
                    remaining: 0,
                };
            }
            if (user.aiCallsUsed >= user.monthlyAiQuota) {
                return {
                    allowed: false,
                    reason: `Cota mensal de ${user.monthlyAiQuota} chamadas de IA atingida neste ciclo.`,
                    used: user.aiCallsUsed,
                    limit: user.monthlyAiQuota,
                    remaining: 0,
                };
            }
            user.aiCallsUsed += 1;
            user.updatedAt = new Date().toISOString();
            await this.writeData(data);
            return {
                allowed: true,
                used: user.aiCallsUsed,
                limit: user.monthlyAiQuota,
                remaining: Math.max(0, user.monthlyAiQuota - user.aiCallsUsed),
            };
        });
    }

    public async listProjectsByUser(userId: string): Promise<ProjectSummary[]> {
        const data = await this.readData();
        return data.projects
            .filter((p) => p.userId === userId)
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
            .map(({ stateJson: _omit, ...summary }) => summary);
    }

    public async getProjectById(projectId: string, userId: string): Promise<ProjectRecord | null> {
        const data = await this.readData();
        return data.projects.find((p) => p.id === projectId && p.userId === userId) || null;
    }

    public async upsertProject(userId: string, input: UpsertProjectInput): Promise<ProjectSummary> {
        return this.withLock(async () => {
            const data = await this.readData();
            const now = new Date().toISOString();
            const targetId = input.id && input.id.trim() ? input.id.trim() : `proj_${crypto.randomUUID()}`;
            const existing = data.projects.find((p) => p.id === targetId);
            if (existing && existing.userId !== userId) {
                throw new Error("Você não tem permissão para alterar este projeto.");
            }
            if (existing) {
                existing.title = input.title;
                existing.course = input.course;
                existing.theme = input.theme;
                existing.pages = input.pages;
                existing.stateJson = input.stateJson;
                existing.updatedAt = now;
                await this.writeData(data);
                const { stateJson: _omit, ...summary } = existing;
                return summary;
            }
            const created: ProjectRecord = {
                id: targetId,
                userId,
                title: input.title,
                course: input.course,
                theme: input.theme,
                pages: input.pages,
                stateJson: input.stateJson,
                createdAt: now,
                updatedAt: now,
            };
            data.projects.unshift(created);
            await this.writeData(data);
            const { stateJson: _omit, ...summary } = created;
            return summary;
        });
    }

    public async deleteProject(projectId: string, userId: string): Promise<boolean> {
        return this.withLock(async () => {
            const data = await this.readData();
            const idx = data.projects.findIndex((p) => p.id === projectId && p.userId === userId);
            if (idx < 0) return false;
            data.projects.splice(idx, 1);
            await this.writeData(data);
            return true;
        });
    }

    public async listVouchers(): Promise<VoucherRecord[]> {
        const data = await this.readData();
        return [...data.vouchers].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    public async createVoucher(input: CreateVoucherInput): Promise<VoucherRecord> {
        return this.withLock(async () => {
            const data = await this.readData();
            const code = input.code.trim().toUpperCase();
            if (data.vouchers.some((v) => v.code === code)) {
                throw new Error("Já existe um voucher com este código.");
            }
            const rec: VoucherRecord = {
                code,
                plan: input.plan,
                monthlyAiQuota: Math.max(1, Math.floor(input.monthlyAiQuota)),
                maxUses: Math.max(1, Math.floor(input.maxUses)),
                usedCount: 0,
                active: true,
                createdByEmail: input.createdByEmail,
                createdAt: new Date().toISOString(),
            };
            data.vouchers.unshift(rec);
            await this.writeData(data);
            return rec;
        });
    }

    public async deactivateVoucher(code: string): Promise<boolean> {
        return this.withLock(async () => {
            const data = await this.readData();
            const v = data.vouchers.find((item) => item.code === code.trim().toUpperCase());
            if (!v) return false;
            v.active = false;
            await this.writeData(data);
            return true;
        });
    }

    public async redeemVoucher(
        code: string,
        userId: string,
        currentMonth: string
    ): Promise<{ ok: boolean; error?: string; user?: UserRecord }> {
        return this.withLock(async () => {
            const data = await this.readData();
            const normCode = code.trim().toUpperCase();
            const voucher = data.vouchers.find((v) => v.code === normCode);
            if (!voucher || !voucher.active) {
                return { ok: false, error: "Código de ativação inválido ou desativado." };
            }
            if (voucher.usedCount >= voucher.maxUses) {
                return { ok: false, error: "Este código atingiu o limite máximo de ativações." };
            }
            const alreadyUsed = data.voucherRedemptions.some(
                (r) => r.code === normCode && r.userId === userId
            );
            if (alreadyUsed) {
                return { ok: false, error: "Você já utilizou este código anteriormente." };
            }
            const user = data.users.find((u) => u.id === userId);
            if (!user) {
                return { ok: false, error: "Usuário não encontrado." };
            }
            voucher.usedCount += 1;
            data.voucherRedemptions.push({
                code: normCode,
                userId,
                redeemedAt: new Date().toISOString(),
            });
            user.plan = voucher.plan;
            user.planStatus = "active";
            user.monthlyAiQuota = Math.max(user.monthlyAiQuota, voucher.monthlyAiQuota);
            if (user.quotaResetMonth !== currentMonth) {
                user.aiCallsUsed = 0;
                user.quotaResetMonth = currentMonth;
            }
            user.updatedAt = new Date().toISOString();
            await this.writeData(data);
            return { ok: true, user };
        });
    }

    public async exportFullSnapshot(): Promise<RepositoryFullSnapshot> {
        const data = await this.readData();
        return {
            meta: { ...data.meta },
            users: data.users.map((u) => ({ ...u })),
            projects: data.projects.map((p) => ({ ...p })),
            vouchers: data.vouchers.map((v) => ({ ...v })),
            voucherRedemptions: data.voucherRedemptions.map((r) => ({ ...r })),
        };
    }

    public async restoreFullSnapshot(snapshot: RepositoryFullSnapshot): Promise<void> {
        await this.withLock(async () => {
            const nextStore: LocalStoreSchema = {
                version: 1,
                meta: { ...(snapshot.meta || {}) },
                users: Array.isArray(snapshot.users) ? snapshot.users.map((u) => ({ ...u })) : [],
                projects: Array.isArray(snapshot.projects) ? snapshot.projects.map((p) => ({ ...p })) : [],
                vouchers: Array.isArray(snapshot.vouchers) ? snapshot.vouchers.map((v) => ({ ...v })) : [],
                voucherRedemptions: Array.isArray(snapshot.voucherRedemptions)
                    ? snapshot.voucherRedemptions.map((r) => ({ ...r }))
                    : [],
            };
            await this.writeData(nextStore);
        });
    }
}
