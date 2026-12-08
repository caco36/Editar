import crypto from "node:crypto";
import {
    getCurrentMonthKey,
    type DatabaseDriverName,
    type ProjectRecord,
    type UserRecord,
    type VoucherRecord,
    type VoucherRedemptionRecord,
} from "./RepositoryTypes.ts";

export const BACKUP_FORMAT_ID = "EDITOR_ALFA_DB_BACKUP" as const;
export const CURRENT_BACKUP_SCHEMA_VERSION = 2;

export interface DatabaseFullPayload {
    meta: Record<string, string>;
    users: UserRecord[];
    projects: ProjectRecord[];
    vouchers: VoucherRecord[];
    voucherRedemptions: VoucherRedemptionRecord[];
}

export interface StandardizedBackupEnvelope {
    format: typeof BACKUP_FORMAT_ID;
    schemaVersion: number;
    appName: string;
    exportedAt: string;
    sourceDriver: DatabaseDriverName;
    checksumSha256: string;
    stats: {
        usersCount: number;
        projectsCount: number;
        vouchersCount: number;
        redemptionsCount: number;
    };
    payload: DatabaseFullPayload;
}

export interface MigratedBackupResult {
    ok: boolean;
    error?: string;
    sourceSchemaVersion: number;
    targetSchemaVersion: number;
    migrated: boolean;
    warnings: string[];
    checksumVerified: boolean;
    envelope?: StandardizedBackupEnvelope;
}

function stableJsonStringify(value: unknown): string {
    if (value === null || typeof value !== "object") {
        return JSON.stringify(value);
    }
    if (Array.isArray(value)) {
        return `[${value.map((item) => stableJsonStringify(item)).join(",")}]`;
    }
    const keys = Object.keys(value as Record<string, unknown>).sort();
    const entries = keys.map(
        (k) => `${JSON.stringify(k)}:${stableJsonStringify((value as Record<string, unknown>)[k])}`
    );
    return `{${entries.join(",")}}`;
}

export function computePayloadChecksum(payload: DatabaseFullPayload): string {
    return crypto.createHash("sha256").update(stableJsonStringify(payload)).digest("hex");
}

export function buildStandardizedBackupEnvelope(
    payload: DatabaseFullPayload,
    sourceDriver: DatabaseDriverName
): StandardizedBackupEnvelope {
    const normalized = normalizePayload(payload, []);
    const checksumSha256 = computePayloadChecksum(normalized);
    return {
        format: BACKUP_FORMAT_ID,
        schemaVersion: CURRENT_BACKUP_SCHEMA_VERSION,
        appName: "Editor Alfa - Grupo Letra Alfa",
        exportedAt: new Date().toISOString(),
        sourceDriver,
        checksumSha256,
        stats: {
            usersCount: normalized.users.length,
            projectsCount: normalized.projects.length,
            vouchersCount: normalized.vouchers.length,
            redemptionsCount: normalized.voucherRedemptions.length,
        },
        payload: normalized,
    };
}

function normalizeUserRecord(raw: any, warnings: string[]): UserRecord | null {
    if (!raw || typeof raw !== "object") return null;
    const email = String(raw.email || "").trim().toLowerCase();
    if (!email || !email.includes("@")) {
        warnings.push("Registro de usuário sem e-mail válido ignorado na migração.");
        return null;
    }
    const now = new Date().toISOString();
    const role = raw.role === "admin" ? "admin" : "student";
    const authProvider = raw.authProvider === "google" ? "google" : "password";
    const plan =
        raw.plan === "admin" || raw.plan === "vip" || raw.plan === "subscriber" || raw.plan === "free"
            ? raw.plan
            : role === "admin"
            ? "admin"
            : "free";
    const planStatus =
        raw.planStatus === "active" || raw.planStatus === "suspended" || raw.planStatus === "pending"
            ? raw.planStatus
            : role === "admin"
            ? "active"
            : "pending";

    return {
        id: String(raw.id || `usr_${crypto.randomUUID()}`).slice(0, 64),
        email,
        name: String(raw.name || email.split("@")[0] || "Usuário").trim().slice(0, 200),
        role,
        authProvider,
        passwordHash: raw.passwordHash ? String(raw.passwordHash) : null,
        googleSub: raw.googleSub ? String(raw.googleSub) : null,
        plan,
        planStatus,
        monthlyAiQuota: Math.max(0, Math.floor(Number(raw.monthlyAiQuota ?? (role === "admin" ? 999999 : 0)) || 0)),
        aiCallsUsed: Math.max(0, Math.floor(Number(raw.aiCallsUsed ?? 0) || 0)),
        quotaResetMonth: String(raw.quotaResetMonth || getCurrentMonthKey()).slice(0, 16),
        createdAt: String(raw.createdAt || now),
        updatedAt: String(raw.updatedAt || now),
    };
}

function normalizeProjectRecord(raw: any, validUserIds: Set<string>, warnings: string[]): ProjectRecord | null {
    if (!raw || typeof raw !== "object") return null;
    const userId = String(raw.userId || "").trim();
    if (!userId || !validUserIds.has(userId)) {
        warnings.push(`Projeto '${String(raw.title || raw.id || "sem título")}' sem usuário associado ignorado.`);
        return null;
    }
    const now = new Date().toISOString();
    const stateJson =
        typeof raw.stateJson === "string"
            ? raw.stateJson
            : raw.state && typeof raw.state === "object"
            ? JSON.stringify(raw.state)
            : "{}";
    return {
        id: String(raw.id || `proj_${crypto.randomUUID()}`).slice(0, 80),
        userId,
        title: String(raw.title || "Projeto Editor Alfa").trim().slice(0, 255) || "Projeto Editor Alfa",
        course: String(raw.course || "").slice(0, 255),
        theme: String(raw.theme || "").slice(0, 500),
        pages: Math.max(1, Math.min(300, Math.floor(Number(raw.pages) || 20))),
        stateJson,
        createdAt: String(raw.createdAt || now),
        updatedAt: String(raw.updatedAt || now),
    };
}

function normalizeVoucherRecord(raw: any): VoucherRecord | null {
    if (!raw || typeof raw !== "object") return null;
    const code = String(raw.code || "").trim().toUpperCase();
    if (!code) return null;
    return {
        code: code.slice(0, 64),
        plan: raw.plan === "vip" ? "vip" : "subscriber",
        monthlyAiQuota: Math.max(1, Math.floor(Number(raw.monthlyAiQuota) || 300)),
        maxUses: Math.max(1, Math.floor(Number(raw.maxUses) || 1)),
        usedCount: Math.max(0, Math.floor(Number(raw.usedCount) || 0)),
        active: Boolean(raw.active ?? true),
        createdByEmail: String(raw.createdByEmail || "").trim().toLowerCase(),
        createdAt: String(raw.createdAt || new Date().toISOString()),
    };
}

function normalizePayload(rawPayload: any, warnings: string[]): DatabaseFullPayload {
    const metaOut: Record<string, string> = {};
    if (rawPayload?.meta && typeof rawPayload.meta === "object") {
        for (const [k, v] of Object.entries(rawPayload.meta)) {
            if (typeof k === "string" && k.trim() && v !== undefined && v !== null) {
                metaOut[k.trim().slice(0, 120)] = String(v);
            }
        }
    }

    const usersByEmail = new Map<string, UserRecord>();
    const rawUsers = Array.isArray(rawPayload?.users) ? rawPayload.users : [];
    for (const item of rawUsers) {
        const u = normalizeUserRecord(item, warnings);
        if (!u) continue;
        if (!usersByEmail.has(u.email)) {
            usersByEmail.set(u.email, u);
        } else {
            warnings.push(`E-mail duplicado (${u.email}) deduplicado com segurança.`);
        }
    }
    const users = Array.from(usersByEmail.values());
    const validUserIds = new Set(users.map((u) => u.id));

    const projectsById = new Map<string, ProjectRecord>();
    const rawProjects = Array.isArray(rawPayload?.projects) ? rawPayload.projects : [];
    for (const item of rawProjects) {
        const p = normalizeProjectRecord(item, validUserIds, warnings);
        if (!p) continue;
        if (!projectsById.has(p.id)) {
            projectsById.set(p.id, p);
        }
    }

    const vouchersByCode = new Map<string, VoucherRecord>();
    const rawVouchers = Array.isArray(rawPayload?.vouchers) ? rawPayload.vouchers : [];
    for (const item of rawVouchers) {
        const v = normalizeVoucherRecord(item);
        if (v && !vouchersByCode.has(v.code)) {
            vouchersByCode.set(v.code, v);
        }
    }

    const redemptions: VoucherRedemptionRecord[] = [];
    const seenRedemptions = new Set<string>();
    const rawRedemptions = Array.isArray(rawPayload?.voucherRedemptions) ? rawPayload.voucherRedemptions : [];
    for (const item of rawRedemptions) {
        const code = String(item?.code || "").trim().toUpperCase();
        const userId = String(item?.userId || "").trim();
        if (!code || !userId || !validUserIds.has(userId)) continue;
        const key = `${code}::${userId}`;
        if (seenRedemptions.has(key)) continue;
        seenRedemptions.add(key);
        redemptions.push({
            code,
            userId,
            redeemedAt: String(item?.redeemedAt || new Date().toISOString()),
        });
    }

    return {
        meta: metaOut,
        users,
        projects: Array.from(projectsById.values()),
        vouchers: Array.from(vouchersByCode.values()),
        voucherRedemptions: redemptions,
    };
}

export function migrateAndValidateBackup(rawInput: unknown): MigratedBackupResult {
    const warnings: string[] = [];
    let parsed: any = rawInput;
    if (typeof rawInput === "string") {
        try {
            parsed = JSON.parse(rawInput);
        } catch {
            return {
                ok: false,
                error: "Arquivo inválido: não é um JSON de backup legível.",
                sourceSchemaVersion: 0,
                targetSchemaVersion: CURRENT_BACKUP_SCHEMA_VERSION,
                migrated: false,
                warnings,
                checksumVerified: false,
            };
        }
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return {
            ok: false,
            error: "Estrutura de backup inválida ou corrompida.",
            sourceSchemaVersion: 0,
            targetSchemaVersion: CURRENT_BACKUP_SCHEMA_VERSION,
            migrated: false,
            warnings,
            checksumVerified: false,
        };
    }

    // Formato v2+ padronizado (EDITOR_ALFA_DB_BACKUP)
    if (parsed.format === BACKUP_FORMAT_ID && parsed.payload && typeof parsed.payload === "object") {
        const srcVer = Math.max(1, Math.floor(Number(parsed.schemaVersion) || 2));
        let checksumVerified = false;
        if (typeof parsed.checksumSha256 === "string" && parsed.checksumSha256.trim()) {
            const actualHash = computePayloadChecksum(normalizePayload(parsed.payload, []));
            const rawDirectHash = crypto
                .createHash("sha256")
                .update(stableJsonStringify(parsed.payload))
                .digest("hex");
            if (parsed.checksumSha256 !== actualHash && parsed.checksumSha256 !== rawDirectHash) {
                return {
                    ok: false,
                    error: "Falha de integridade (SHA-256 divergente): o arquivo foi alterado ou está corrompido. Restauração bloqueada para proteger o banco atual.",
                    sourceSchemaVersion: srcVer,
                    targetSchemaVersion: CURRENT_BACKUP_SCHEMA_VERSION,
                    migrated: false,
                    warnings,
                    checksumVerified: false,
                };
            }
            checksumVerified = true;
        } else {
            warnings.push("Backup sem assinatura SHA-256 explícita; normalizado com validação estrutural.");
        }

        const normalizedPayload = normalizePayload(parsed.payload, warnings);
        if (srcVer < CURRENT_BACKUP_SCHEMA_VERSION) {
            warnings.push(`Banco migrado automaticamente da versão v${srcVer} para v${CURRENT_BACKUP_SCHEMA_VERSION}.`);
        }
        const envelope = buildStandardizedBackupEnvelope(
            normalizedPayload,
            parsed.sourceDriver === "mysql_hostinger" ? "mysql_hostinger" : "local_file"
        );
        return {
            ok: true,
            sourceSchemaVersion: srcVer,
            targetSchemaVersion: CURRENT_BACKUP_SCHEMA_VERSION,
            migrated: srcVer !== CURRENT_BACKUP_SCHEMA_VERSION || warnings.length > 0,
            warnings,
            checksumVerified,
            envelope,
        };
    }

    // Formato legado v0 / v1 (exportação bruta de editor_alfa_db.json)
    const looksLikeLegacyStore =
        Array.isArray(parsed.users) ||
        Array.isArray(parsed.projects) ||
        Array.isArray(parsed.vouchers) ||
        (parsed.meta && typeof parsed.meta === "object");

    if (!looksLikeLegacyStore) {
        return {
            ok: false,
            error: "O arquivo selecionado não é um backup reconhecido do Editor Alfa / Grupo Letra Alfa.",
            sourceSchemaVersion: 0,
            targetSchemaVersion: CURRENT_BACKUP_SCHEMA_VERSION,
            migrated: false,
            warnings,
            checksumVerified: false,
        };
    }

    const srcVer = Math.max(0, Math.floor(Number(parsed.version) || 1));
    warnings.push(
        `Backup legado (versão v${srcVer}) detectado e atualizado automaticamente para o padrão v${CURRENT_BACKUP_SCHEMA_VERSION} antes da gravação.`
    );
    const normalizedPayload = normalizePayload(parsed, warnings);
    const envelope = buildStandardizedBackupEnvelope(normalizedPayload, "local_file");

    return {
        ok: true,
        sourceSchemaVersion: srcVer,
        targetSchemaVersion: CURRENT_BACKUP_SCHEMA_VERSION,
        migrated: true,
        warnings,
        checksumVerified: false,
        envelope,
    };
}
