import crypto from "node:crypto";
import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";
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
    type VoucherRedemptionRecord,
} from "./RepositoryTypes.ts";

export interface MysqlConfig {
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
}

function mapUserRow(row: RowDataPacket): UserRecord {
    return {
        id: String(row.id),
        email: String(row.email),
        name: String(row.name),
        role: row.role === "admin" ? "admin" : "student",
        authProvider: row.auth_provider === "google" ? "google" : "password",
        passwordHash: row.password_hash ? String(row.password_hash) : null,
        googleSub: row.google_sub ? String(row.google_sub) : null,
        plan:
            row.plan === "admin" || row.plan === "vip" || row.plan === "subscriber"
                ? row.plan
                : "free",
        planStatus:
            row.plan_status === "active" || row.plan_status === "suspended"
                ? row.plan_status
                : "pending",
        monthlyAiQuota: Number(row.monthly_ai_quota || 0),
        aiCallsUsed: Number(row.ai_calls_used || 0),
        quotaResetMonth: String(row.quota_reset_month || getCurrentMonthKey()),
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
    };
}

function mapProjectSummaryRow(row: RowDataPacket): ProjectSummary {
    return {
        id: String(row.id),
        userId: String(row.user_id),
        title: String(row.title),
        course: String(row.course || ""),
        theme: String(row.theme || ""),
        pages: Number(row.pages || 20),
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
    };
}

function mapVoucherRow(row: RowDataPacket): VoucherRecord {
    return {
        code: String(row.code),
        plan: row.plan === "vip" ? "vip" : "subscriber",
        monthlyAiQuota: Number(row.monthly_ai_quota || 0),
        maxUses: Number(row.max_uses || 1),
        usedCount: Number(row.used_count || 0),
        active: Boolean(Number(row.active)),
        createdByEmail: String(row.created_by_email || ""),
        createdAt: String(row.created_at),
    };
}

export class MysqlHostingerRepository implements AppDataRepository {
    public readonly driverName = "mysql_hostinger" as const;
    private readonly pool: Pool;

    constructor(config: MysqlConfig) {
        this.pool = mysql.createPool({
            host: config.host,
            port: config.port,
            user: config.user,
            password: config.password,
            database: config.database,
            waitForConnections: true,
            connectionLimit: 10,
            queueLimit: 0,
            charset: "utf8mb4",
        });
    }

    public async init(): Promise<void> {
        await this.pool.query(`
            CREATE TABLE IF NOT EXISTS alfa_meta (
                meta_key VARCHAR(120) PRIMARY KEY,
                meta_value TEXT NOT NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);
        await this.pool.query(`
            CREATE TABLE IF NOT EXISTS alfa_users (
                id VARCHAR(64) PRIMARY KEY,
                email VARCHAR(255) NOT NULL UNIQUE,
                name VARCHAR(255) NOT NULL,
                role VARCHAR(24) NOT NULL DEFAULT 'student',
                auth_provider VARCHAR(24) NOT NULL DEFAULT 'password',
                password_hash TEXT NULL,
                google_sub VARCHAR(128) NULL,
                plan VARCHAR(24) NOT NULL DEFAULT 'free',
                plan_status VARCHAR(24) NOT NULL DEFAULT 'pending',
                monthly_ai_quota INT NOT NULL DEFAULT 0,
                ai_calls_used INT NOT NULL DEFAULT 0,
                quota_reset_month VARCHAR(16) NOT NULL,
                created_at VARCHAR(40) NOT NULL,
                updated_at VARCHAR(40) NOT NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);
        await this.pool.query(`
            CREATE TABLE IF NOT EXISTS alfa_projects (
                id VARCHAR(80) PRIMARY KEY,
                user_id VARCHAR(64) NOT NULL,
                title VARCHAR(255) NOT NULL,
                course VARCHAR(255) NOT NULL DEFAULT '',
                theme TEXT NOT NULL,
                pages INT NOT NULL DEFAULT 20,
                state_json LONGTEXT NOT NULL,
                created_at VARCHAR(40) NOT NULL,
                updated_at VARCHAR(40) NOT NULL,
                INDEX idx_alfa_projects_user (user_id, updated_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);
        await this.pool.query(`
            CREATE TABLE IF NOT EXISTS alfa_vouchers (
                code VARCHAR(64) PRIMARY KEY,
                plan VARCHAR(24) NOT NULL DEFAULT 'subscriber',
                monthly_ai_quota INT NOT NULL DEFAULT 300,
                max_uses INT NOT NULL DEFAULT 1,
                used_count INT NOT NULL DEFAULT 0,
                active TINYINT(1) NOT NULL DEFAULT 1,
                created_by_email VARCHAR(255) NOT NULL,
                created_at VARCHAR(40) NOT NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);
        await this.pool.query(`
            CREATE TABLE IF NOT EXISTS alfa_voucher_redemptions (
                code VARCHAR(64) NOT NULL,
                user_id VARCHAR(64) NOT NULL,
                redeemed_at VARCHAR(40) NOT NULL,
                PRIMARY KEY (code, user_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);
    }

    public async getMeta(key: string): Promise<string | null> {
        const [rows] = await this.pool.execute<RowDataPacket[]>(
            "SELECT meta_value FROM alfa_meta WHERE meta_key = ? LIMIT 1",
            [key]
        );
        return rows.length > 0 ? String(rows[0].meta_value) : null;
    }

    public async setMeta(key: string, value: string): Promise<void> {
        await this.pool.execute(
            "INSERT INTO alfa_meta (meta_key, meta_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE meta_value = VALUES(meta_value)",
            [key, String(value)]
        );
    }

    public async getUserById(id: string): Promise<UserRecord | null> {
        const [rows] = await this.pool.execute<RowDataPacket[]>(
            "SELECT * FROM alfa_users WHERE id = ? LIMIT 1",
            [id]
        );
        return rows.length > 0 ? mapUserRow(rows[0]) : null;
    }

    public async getUserByEmail(email: string): Promise<UserRecord | null> {
        const [rows] = await this.pool.execute<RowDataPacket[]>(
            "SELECT * FROM alfa_users WHERE LOWER(email) = LOWER(?) LIMIT 1",
            [email.trim()]
        );
        return rows.length > 0 ? mapUserRow(rows[0]) : null;
    }

    public async createUser(input: CreateUserInput): Promise<UserRecord> {
        const normEmail = input.email.trim().toLowerCase();
        const existing = await this.getUserByEmail(normEmail);
        if (existing) {
            throw new Error("Já existe uma conta cadastrada com este e-mail.");
        }
        const now = new Date().toISOString();
        const month = input.quotaResetMonth || getCurrentMonthKey();
        await this.pool.execute(
            `INSERT INTO alfa_users
            (id, email, name, role, auth_provider, password_hash, google_sub, plan, plan_status, monthly_ai_quota, ai_calls_used, quota_reset_month, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
            [
                input.id,
                normEmail,
                input.name.trim(),
                input.role,
                input.authProvider,
                input.passwordHash,
                input.googleSub,
                input.plan,
                input.planStatus,
                input.monthlyAiQuota,
                month,
                now,
                now,
            ]
        );
        const created = await this.getUserById(input.id);
        if (!created) throw new Error("Falha ao criar conta no MySQL.");
        return created;
    }

    public async updateUserProfile(
        id: string,
        patch: Partial<Pick<UserRecord, "name" | "passwordHash" | "googleSub" | "authProvider" | "role">>
    ): Promise<UserRecord | null> {
        const existing = await this.getUserById(id);
        if (!existing) return null;
        const now = new Date().toISOString();
        await this.pool.execute(
            `UPDATE alfa_users SET name = ?, password_hash = ?, google_sub = ?, auth_provider = ?, role = ?, updated_at = ? WHERE id = ?`,
            [
                typeof patch.name === "string" && patch.name.trim() ? patch.name.trim() : existing.name,
                patch.passwordHash !== undefined ? patch.passwordHash : existing.passwordHash,
                patch.googleSub !== undefined ? patch.googleSub : existing.googleSub,
                patch.authProvider !== undefined ? patch.authProvider : existing.authProvider,
                patch.role !== undefined ? patch.role : existing.role,
                now,
                id,
            ]
        );
        return this.getUserById(id);
    }

    public async updateUserPlan(id: string, patch: UpdateUserPlanInput): Promise<UserRecord | null> {
        const existing = await this.getUserById(id);
        if (!existing) return null;
        const now = new Date().toISOString();
        const nextQuota =
            typeof patch.monthlyAiQuota === "number" && Number.isFinite(patch.monthlyAiQuota)
                ? Math.max(0, Math.floor(patch.monthlyAiQuota))
                : existing.monthlyAiQuota;
        const nextUsed =
            typeof patch.aiCallsUsed === "number" && Number.isFinite(patch.aiCallsUsed)
                ? Math.max(0, Math.floor(patch.aiCallsUsed))
                : existing.aiCallsUsed;

        await this.pool.execute(
            `UPDATE alfa_users SET plan = ?, plan_status = ?, monthly_ai_quota = ?, ai_calls_used = ?, role = ?, updated_at = ? WHERE id = ?`,
            [
                patch.plan ?? existing.plan,
                patch.planStatus ?? existing.planStatus,
                nextQuota,
                nextUsed,
                patch.role ?? existing.role,
                now,
                id,
            ]
        );
        return this.getUserById(id);
    }

    public async listUsers(): Promise<UserRecord[]> {
        const [rows] = await this.pool.execute<RowDataPacket[]>(
            "SELECT * FROM alfa_users ORDER BY created_at DESC LIMIT 5000"
        );
        return rows.map(mapUserRow);
    }

    public async deleteUser(id: string): Promise<boolean> {
        const conn = await this.pool.getConnection();
        try {
            await conn.beginTransaction();
            await conn.execute("DELETE FROM alfa_voucher_redemptions WHERE user_id = ?", [id]);
            await conn.execute("DELETE FROM alfa_projects WHERE user_id = ?", [id]);
            const [res]: any = await conn.execute("DELETE FROM alfa_users WHERE id = ?", [id]);
            await conn.commit();
            return Number(res?.affectedRows || 0) > 0;
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }

    public async consumeAiQuota(userId: string, currentMonth: string): Promise<QuotaReservationResult> {
        const conn = await this.pool.getConnection();
        try {
            await conn.beginTransaction();
            const [rows] = await conn.execute<RowDataPacket[]>(
                "SELECT * FROM alfa_users WHERE id = ? FOR UPDATE",
                [userId]
            );
            if (rows.length === 0) {
                await conn.rollback();
                return { allowed: false, reason: "Conta não encontrada.", used: 0, limit: 0, remaining: 0 };
            }
            const user = mapUserRow(rows[0]);
            let used = user.quotaResetMonth === currentMonth ? user.aiCallsUsed : 0;

            if (user.role !== "admin") {
                if (user.planStatus === "suspended") {
                    await conn.rollback();
                    return {
                        allowed: false,
                        reason: "Assinatura suspensa. Entre em contato com o suporte Letra Alfa.",
                        used,
                        limit: user.monthlyAiQuota,
                        remaining: 0,
                    };
                }
                if (user.plan === "free" || user.planStatus !== "active") {
                    await conn.rollback();
                    return {
                        allowed: false,
                        reason: "Plano gratuito ou pendente de ativação. Ative um código de assinante ou aguarde liberação para gerar com IA.",
                        used,
                        limit: user.monthlyAiQuota,
                        remaining: 0,
                    };
                }
                if (used >= user.monthlyAiQuota) {
                    await conn.rollback();
                    return {
                        allowed: false,
                        reason: `Cota mensal de ${user.monthlyAiQuota} chamadas de IA atingida neste ciclo.`,
                        used,
                        limit: user.monthlyAiQuota,
                        remaining: 0,
                    };
                }
            }

            used += 1;
            const now = new Date().toISOString();
            await conn.execute(
                "UPDATE alfa_users SET ai_calls_used = ?, quota_reset_month = ?, updated_at = ? WHERE id = ?",
                [used, currentMonth, now, userId]
            );
            await conn.commit();
            return {
                allowed: true,
                used,
                limit: user.role === "admin" ? 999999 : user.monthlyAiQuota,
                remaining: user.role === "admin" ? 999999 : Math.max(0, user.monthlyAiQuota - used),
            };
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }

    public async listProjectsByUser(userId: string): Promise<ProjectSummary[]> {
        const [rows] = await this.pool.execute<RowDataPacket[]>(
            "SELECT id, user_id, title, course, theme, pages, created_at, updated_at FROM alfa_projects WHERE user_id = ? ORDER BY updated_at DESC LIMIT 100",
            [userId]
        );
        return rows.map(mapProjectSummaryRow);
    }

    public async getProjectById(projectId: string, userId: string): Promise<ProjectRecord | null> {
        const [rows] = await this.pool.execute<RowDataPacket[]>(
            "SELECT * FROM alfa_projects WHERE id = ? AND user_id = ? LIMIT 1",
            [projectId, userId]
        );
        if (rows.length === 0) return null;
        const row = rows[0];
        return {
            ...mapProjectSummaryRow(row),
            stateJson: String(row.state_json),
        };
    }

    public async upsertProject(userId: string, input: UpsertProjectInput): Promise<ProjectSummary> {
        const now = new Date().toISOString();
        const targetId = input.id && input.id.trim() ? input.id.trim() : `proj_${crypto.randomUUID()}`;
        const [existingRows] = await this.pool.execute<RowDataPacket[]>(
            "SELECT id, user_id, created_at FROM alfa_projects WHERE id = ? LIMIT 1",
            [targetId]
        );

        if (existingRows.length > 0) {
            if (String(existingRows[0].user_id) !== userId) {
                throw new Error("Você não tem permissão para alterar este projeto.");
            }
            await this.pool.execute(
                "UPDATE alfa_projects SET title = ?, course = ?, theme = ?, pages = ?, state_json = ?, updated_at = ? WHERE id = ? AND user_id = ?",
                [input.title, input.course, input.theme, input.pages, input.stateJson, now, targetId, userId]
            );
            return {
                id: targetId,
                userId,
                title: input.title,
                course: input.course,
                theme: input.theme,
                pages: input.pages,
                createdAt: String(existingRows[0].created_at),
                updatedAt: now,
            };
        }

        await this.pool.execute(
            "INSERT INTO alfa_projects (id, user_id, title, course, theme, pages, state_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [targetId, userId, input.title, input.course, input.theme, input.pages, input.stateJson, now, now]
        );
        return {
            id: targetId,
            userId,
            title: input.title,
            course: input.course,
            theme: input.theme,
            pages: input.pages,
            createdAt: now,
            updatedAt: now,
        };
    }

    public async deleteProject(projectId: string, userId: string): Promise<boolean> {
        const [res]: any = await this.pool.execute(
            "DELETE FROM alfa_projects WHERE id = ? AND user_id = ?",
            [projectId, userId]
        );
        return Number(res?.affectedRows || 0) > 0;
    }

    public async listVouchers(): Promise<VoucherRecord[]> {
        const [rows] = await this.pool.execute<RowDataPacket[]>(
            "SELECT * FROM alfa_vouchers ORDER BY created_at DESC LIMIT 200"
        );
        return rows.map(mapVoucherRow);
    }

    public async createVoucher(input: CreateVoucherInput): Promise<VoucherRecord> {
        const code = input.code.trim().toUpperCase();
        const now = new Date().toISOString();
        const quota = Math.max(1, Math.floor(input.monthlyAiQuota));
        const maxUses = Math.max(1, Math.floor(input.maxUses));
        await this.pool.execute(
            `INSERT INTO alfa_vouchers (code, plan, monthly_ai_quota, max_uses, used_count, active, created_by_email, created_at)
             VALUES (?, ?, ?, ?, 0, 1, ?, ?)`,
            [code, input.plan, quota, maxUses, input.createdByEmail, now]
        );
        return {
            code,
            plan: input.plan,
            monthlyAiQuota: quota,
            maxUses,
            usedCount: 0,
            active: true,
            createdByEmail: input.createdByEmail,
            createdAt: now,
        };
    }

    public async deactivateVoucher(code: string): Promise<boolean> {
        const [res]: any = await this.pool.execute(
            "UPDATE alfa_vouchers SET active = 0 WHERE code = ?",
            [code.trim().toUpperCase()]
        );
        return Number(res?.affectedRows || 0) > 0;
    }

    public async redeemVoucher(
        code: string,
        userId: string,
        currentMonth: string
    ): Promise<{ ok: boolean; error?: string; user?: UserRecord }> {
        const normCode = code.trim().toUpperCase();
        const conn = await this.pool.getConnection();
        try {
            await conn.beginTransaction();
            const [vRows] = await conn.execute<RowDataPacket[]>(
                "SELECT * FROM alfa_vouchers WHERE code = ? FOR UPDATE",
                [normCode]
            );
            if (vRows.length === 0 || !Boolean(Number(vRows[0].active))) {
                await conn.rollback();
                return { ok: false, error: "Código de ativação inválido ou desativado." };
            }
            const voucher = mapVoucherRow(vRows[0]);
            if (voucher.usedCount >= voucher.maxUses) {
                await conn.rollback();
                return { ok: false, error: "Este código atingiu o limite máximo de ativações." };
            }
            const [rRows] = await conn.execute<RowDataPacket[]>(
                "SELECT code FROM alfa_voucher_redemptions WHERE code = ? AND user_id = ? LIMIT 1",
                [normCode, userId]
            );
            if (rRows.length > 0) {
                await conn.rollback();
                return { ok: false, error: "Você já utilizou este código anteriormente." };
            }
            const [uRows] = await conn.execute<RowDataPacket[]>(
                "SELECT * FROM alfa_users WHERE id = ? FOR UPDATE",
                [userId]
            );
            if (uRows.length === 0) {
                await conn.rollback();
                return { ok: false, error: "Usuário não encontrado." };
            }
            const user = mapUserRow(uRows[0]);
            const now = new Date().toISOString();
            await conn.execute("UPDATE alfa_vouchers SET used_count = used_count + 1 WHERE code = ?", [normCode]);
            await conn.execute(
                "INSERT INTO alfa_voucher_redemptions (code, user_id, redeemed_at) VALUES (?, ?, ?)",
                [normCode, userId, now]
            );
            const nextQuota = Math.max(user.monthlyAiQuota, voucher.monthlyAiQuota);
            const nextUsed = user.quotaResetMonth === currentMonth ? user.aiCallsUsed : 0;
            await conn.execute(
                "UPDATE alfa_users SET plan = ?, plan_status = 'active', monthly_ai_quota = ?, ai_calls_used = ?, quota_reset_month = ?, updated_at = ? WHERE id = ?",
                [voucher.plan, nextQuota, nextUsed, currentMonth, now, userId]
            );
            await conn.commit();
            const updated = await this.getUserById(userId);
            return { ok: true, user: updated || user };
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }

    public async exportFullSnapshot(): Promise<RepositoryFullSnapshot> {
        const [metaRows] = await this.pool.query<RowDataPacket[]>("SELECT meta_key, meta_value FROM alfa_meta");
        const [userRows] = await this.pool.query<RowDataPacket[]>("SELECT * FROM alfa_users");
        const [projRows] = await this.pool.query<RowDataPacket[]>("SELECT * FROM alfa_projects");
        const [voucherRows] = await this.pool.query<RowDataPacket[]>("SELECT * FROM alfa_vouchers");
        const [redRows] = await this.pool.query<RowDataPacket[]>(
            "SELECT code, user_id, redeemed_at FROM alfa_voucher_redemptions"
        );

        const meta: Record<string, string> = {};
        for (const row of metaRows) {
            meta[String(row.meta_key)] = String(row.meta_value);
        }
        const projects: ProjectRecord[] = projRows.map((row) => ({
            id: String(row.id),
            userId: String(row.user_id),
            title: String(row.title),
            course: String(row.course || ""),
            theme: String(row.theme || ""),
            pages: Number(row.pages || 20),
            stateJson: String(row.state_json || "{}"),
            createdAt: String(row.created_at),
            updatedAt: String(row.updated_at),
        }));
        const voucherRedemptions: VoucherRedemptionRecord[] = redRows.map((row) => ({
            code: String(row.code),
            userId: String(row.user_id),
            redeemedAt: String(row.redeemed_at),
        }));

        return {
            meta,
            users: userRows.map(mapUserRow),
            projects,
            vouchers: voucherRows.map(mapVoucherRow),
            voucherRedemptions,
        };
    }

    public async restoreFullSnapshot(snapshot: RepositoryFullSnapshot): Promise<void> {
        const conn = await this.pool.getConnection();
        try {
            await conn.beginTransaction();
            await conn.query("DELETE FROM alfa_voucher_redemptions");
            await conn.query("DELETE FROM alfa_projects");
            await conn.query("DELETE FROM alfa_vouchers");
            await conn.query("DELETE FROM alfa_users");
            await conn.query("DELETE FROM alfa_meta");

            for (const [k, v] of Object.entries(snapshot.meta || {})) {
                await conn.execute("INSERT INTO alfa_meta (meta_key, meta_value) VALUES (?, ?)", [k, String(v)]);
            }
            for (const u of snapshot.users || []) {
                await conn.execute(
                    `INSERT INTO alfa_users (id, email, name, role, auth_provider, password_hash, google_sub, plan, plan_status, monthly_ai_quota, ai_calls_used, quota_reset_month, created_at, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        u.id,
                        u.email,
                        u.name,
                        u.role,
                        u.authProvider,
                        u.passwordHash,
                        u.googleSub,
                        u.plan,
                        u.planStatus,
                        u.monthlyAiQuota,
                        u.aiCallsUsed,
                        u.quotaResetMonth,
                        u.createdAt,
                        u.updatedAt,
                    ]
                );
            }
            for (const p of snapshot.projects || []) {
                await conn.execute(
                    `INSERT INTO alfa_projects (id, user_id, title, course, theme, pages, state_json, created_at, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [p.id, p.userId, p.title, p.course, p.theme, p.pages, p.stateJson, p.createdAt, p.updatedAt]
                );
            }
            for (const v of snapshot.vouchers || []) {
                await conn.execute(
                    `INSERT INTO alfa_vouchers (code, plan, monthly_ai_quota, max_uses, used_count, active, created_by_email, created_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        v.code,
                        v.plan,
                        v.monthlyAiQuota,
                        v.maxUses,
                        v.usedCount,
                        v.active ? 1 : 0,
                        v.createdByEmail,
                        v.createdAt,
                    ]
                );
            }
            for (const r of snapshot.voucherRedemptions || []) {
                await conn.execute(
                    "INSERT INTO alfa_voucher_redemptions (code, user_id, redeemed_at) VALUES (?, ?, ?)",
                    [r.code, r.userId, r.redeemedAt]
                );
            }
            await conn.commit();
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }
}
