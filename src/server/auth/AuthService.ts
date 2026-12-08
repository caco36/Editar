import crypto from "node:crypto";
import fsSync from "node:fs";
import os from "node:os";
import path from "node:path";
import {
    getCurrentMonthKey,
    toPublicUser,
    type AppDataRepository,
    type UserPublicView,
    type UserRecord,
} from "../db/RepositoryTypes.ts";

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32);
let cachedPersistedSecret: Buffer | null = null;

function getOrCreatePersistedSecret(): Buffer {
    if (cachedPersistedSecret) return cachedPersistedSecret;
    const candidates = [
        path.resolve(process.cwd(), "data", ".session_secret"),
        path.join(os.tmpdir(), "editor_alfa_data", ".session_secret"),
    ];
    for (const secretPath of candidates) {
        try {
            if (fsSync.existsSync(secretPath)) {
                const rawHex = fsSync.readFileSync(secretPath, "utf-8").trim();
                if (rawHex.length >= 32) {
                    cachedPersistedSecret = crypto.createHash("sha256").update(rawHex).digest();
                    return cachedPersistedSecret;
                }
            }
            fsSync.mkdirSync(path.dirname(secretPath), { recursive: true });
            const generatedHex = crypto.randomBytes(32).toString("hex");
            fsSync.writeFileSync(secretPath, generatedHex, { encoding: "utf-8", mode: 0o600 });
            cachedPersistedSecret = crypto.createHash("sha256").update(generatedHex).digest();
            return cachedPersistedSecret;
        } catch {
            // tenta próximo diretório gravável
        }
    }
    return EPHEMERAL_FALLBACK_SECRET;
}

function getSigningSecret(): Buffer {
    const raw = (process.env.SESSION_SECRET || "").trim();
    if (raw.length >= 16) {
        return crypto.createHash("sha256").update(raw).digest();
    }
    return getOrCreatePersistedSecret();
}

export function getAdminEmail(): string {
    return (process.env.ADMIN_EMAIL || "hazimuthe@gmail.com").trim().toLowerCase();
}

export function isAdminEmail(email: string): boolean {
    return email.trim().toLowerCase() === getAdminEmail();
}

export function isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString("hex");
    const derived = crypto.scryptSync(password, salt, 64).toString("hex");
    return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null): boolean {
    if (!storedHash || !storedHash.startsWith("scrypt:")) return false;
    const parts = storedHash.split(":");
    if (parts.length !== 3) return false;
    const [, salt, hashHex] = parts;
    try {
        const expected = Buffer.from(hashHex, "hex");
        const actual = crypto.scryptSync(password, salt, 64);
        if (expected.length !== actual.length) return false;
        return crypto.timingSafeEqual(expected, actual);
    } catch {
        return false;
    }
}

export interface SessionTokenPayload {
    uid: string;
    email: string;
    role: "admin" | "student";
    iat: number;
    exp: number;
}

function base64UrlEncode(input: Buffer | string): string {
    return Buffer.from(input)
        .toString("base64")
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");
}

function base64UrlDecode(input: string): Buffer {
    const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
    const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
    return Buffer.from(normalized + pad, "base64");
}

export function signSessionToken(user: UserRecord, ttlSeconds = 60 * 60 * 24 * 30): string {
    const now = Math.floor(Date.now() / 1000);
    const payload: SessionTokenPayload = {
        uid: user.id,
        email: user.email,
        role: user.role,
        iat: now,
        exp: now + ttlSeconds,
    };
    const encodedPayload = base64UrlEncode(JSON.stringify(payload));
    const sig = crypto
        .createHmac("sha256", getSigningSecret())
        .update(encodedPayload)
        .digest();
    return `${encodedPayload}.${base64UrlEncode(sig)}`;
}

export function verifySignedTokenStructure(token: string): SessionTokenPayload | null {
    if (!token || typeof token !== "string") return null;
    const parts = token.trim().split(".");
    if (parts.length !== 2) return null;
    const [encodedPayload, encodedSig] = parts;
    if (!encodedPayload || !encodedSig) return null;

    const expectedSig = crypto
        .createHmac("sha256", getSigningSecret())
        .update(encodedPayload)
        .digest();

    try {
        const providedSig = base64UrlDecode(encodedSig);
        if (expectedSig.length !== providedSig.length) return null;
        if (!crypto.timingSafeEqual(expectedSig, providedSig)) return null;
        const parsed = JSON.parse(base64UrlDecode(encodedPayload).toString("utf-8")) as SessionTokenPayload;
        if (!parsed?.uid || !parsed?.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
            return null;
        }
        return parsed;
    } catch {
        return null;
    }
}

export function signOAuthState(payload: { nonce: string; origin: string; exp: number }): string {
    const enc = base64UrlEncode(JSON.stringify(payload));
    const sig = crypto.createHmac("sha256", getSigningSecret()).update(`oauth:${enc}`).digest();
    return `${enc}.${base64UrlEncode(sig)}`;
}

export function verifyOAuthState(state: string): { nonce: string; origin: string; exp: number } | null {
    const parts = String(state || "").split(".");
    if (parts.length !== 2) return null;
    const [enc, sig] = parts;
    try {
        const expected = crypto.createHmac("sha256", getSigningSecret()).update(`oauth:${enc}`).digest();
        const provided = base64UrlDecode(sig);
        if (expected.length !== provided.length || !crypto.timingSafeEqual(expected, provided)) {
            return null;
        }
        const parsed = JSON.parse(base64UrlDecode(enc).toString("utf-8"));
        if (!parsed?.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
        return parsed;
    } catch {
        return null;
    }
}

export class AuthService {
    private readonly repo: AppDataRepository;

    constructor(repo: AppDataRepository) {
        this.repo = repo;
    }

    public async isAdminNeedsSetup(): Promise<boolean> {
        const envPass = (process.env.ADMIN_BOOTSTRAP_PASSCODE || "").trim();
        if (envPass.length > 0) return false;
        const admin = await this.repo.getUserByEmail(getAdminEmail());
        if (!admin) return true;
        return !admin.passwordHash && !admin.googleSub;
    }

    public async authenticateToken(token: string | undefined | null): Promise<UserRecord | null> {
        if (!token) return null;
        const parsed = verifySignedTokenStructure(token);
        if (!parsed) return null;
        const user = await this.repo.getUserById(parsed.uid);
        if (!user) return null;
        return user;
    }

    public async authenticateBearer(authHeader: string | undefined): Promise<UserRecord | null> {
        if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
        const token = authHeader.slice("Bearer ".length).trim();
        return this.authenticateToken(token);
    }

    public async claimInitialAdmin(email: string, name: string, password: string): Promise<{ token: string; user: UserPublicView }> {
        const normEmail = email.trim().toLowerCase();
        if (!isAdminEmail(normEmail)) {
            throw new Error("Apenas o e-mail oficial de Administrador pode concluir a ativação inicial.");
        }
        if (password.length < 8) {
            throw new Error("A senha inicial do Administrador deve ter no mínimo 8 caracteres.");
        }
        const envPass = (process.env.ADMIN_BOOTSTRAP_PASSCODE || "").trim();
        if (envPass.length > 0) {
            throw new Error("Senha mestra já definida via variável de ambiente no servidor.");
        }
        const existing = await this.repo.getUserByEmail(normEmail);
        if (existing && (existing.passwordHash || existing.googleSub)) {
            throw new Error("A conta de Administrador já foi ativada anteriormente.");
        }

        const hash = hashPassword(password);
        let adminUser: UserRecord;
        if (existing) {
            const updated = await this.repo.updateUserProfile(existing.id, {
                name: name.trim() || existing.name || "Administrador Letra Alfa",
                passwordHash: hash,
                role: "admin",
            });
            adminUser = updated || existing;
        } else {
            adminUser = await this.repo.createUser({
                id: `usr_${crypto.randomUUID()}`,
                email: normEmail,
                name: name.trim() || "Administrador Letra Alfa",
                role: "admin",
                authProvider: "password",
                passwordHash: hash,
                googleSub: null,
                plan: "admin",
                planStatus: "active",
                monthlyAiQuota: 999999,
                quotaResetMonth: getCurrentMonthKey(),
            });
        }
        await this.repo.setMeta("admin_bootstrapped", "true");
        const token = signSessionToken(adminUser);
        return { token, user: toPublicUser(adminUser) };
    }

    public async registerStudent(email: string, name: string, password: string): Promise<{ token: string; user: UserPublicView }> {
        const normEmail = email.trim().toLowerCase();
        if (!isValidEmail(normEmail)) {
            throw new Error("Informe um endereço de e-mail válido.");
        }
        if (isAdminEmail(normEmail)) {
            throw new Error("Este e-mail pertence ao Administrador. Utilize o login administrativo ou ativação inicial.");
        }
        if (name.trim().length < 2) {
            throw new Error("Informe seu nome completo.");
        }
        if (password.length < 6) {
            throw new Error("A senha deve possuir no mínimo 6 caracteres.");
        }

        const created = await this.repo.createUser({
            id: `usr_${crypto.randomUUID()}`,
            email: normEmail,
            name: name.trim(),
            role: "student",
            authProvider: "password",
            passwordHash: hashPassword(password),
            googleSub: null,
            plan: "free",
            planStatus: "pending",
            monthlyAiQuota: 0,
            quotaResetMonth: getCurrentMonthKey(),
        });

        const token = signSessionToken(created);
        return { token, user: toPublicUser(created) };
    }

    public async adminCreateAndActivateUser(params: {
        email: string;
        name: string;
        password: string;
        plan?: "subscriber" | "vip";
        monthlyAiQuota?: number;
    }): Promise<UserPublicView> {
        const normEmail = String(params.email || "").trim().toLowerCase();
        const cleanName = String(params.name || "").trim();
        const password = String(params.password || "");

        if (!isValidEmail(normEmail)) {
            throw new Error("Informe um endereço de e-mail válido para o usuário.");
        }
        if (isAdminEmail(normEmail)) {
            throw new Error("Este e-mail pertence ao Administrador principal.");
        }
        if (cleanName.length < 2) {
            throw new Error("Informe o nome completo do usuário.");
        }
        if (password.length < 6) {
            throw new Error("A senha provisória deve ter no mínimo 6 caracteres.");
        }

        const existing = await this.repo.getUserByEmail(normEmail);
        if (existing) {
            throw new Error("Já existe uma conta cadastrada com este e-mail. Use os botões de liberação na lista abaixo.");
        }

        const resolvedPlan = params.plan === "vip" ? "vip" : "subscriber";
        const defaultQuota = resolvedPlan === "vip" ? 1000 : 300;
        const quota = Math.max(10, Math.min(50000, Number(params.monthlyAiQuota) || defaultQuota));

        const created = await this.repo.createUser({
            id: `usr_${crypto.randomUUID()}`,
            email: normEmail,
            name: cleanName,
            role: "student",
            authProvider: "password",
            passwordHash: hashPassword(password),
            googleSub: null,
            plan: resolvedPlan,
            planStatus: "active",
            monthlyAiQuota: quota,
            quotaResetMonth: getCurrentMonthKey(),
        });

        return toPublicUser(created);
    }

    public async changePasswordForUser(
        userId: string,
        currentPassword: string,
        newPassword: string
    ): Promise<{ token: string; user: UserPublicView }> {
        const user = await this.repo.getUserById(userId);
        if (!user) {
            throw new Error("Conta não encontrada.");
        }
        const minLen = user.role === "admin" || isAdminEmail(user.email) ? 8 : 6;
        if (!newPassword || newPassword.length < minLen || newPassword.length > 128) {
            throw new Error(`A nova senha deve ter entre ${minLen} e 128 caracteres.`);
        }

        const envAdminPass = (process.env.ADMIN_BOOTSTRAP_PASSCODE || "").trim();
        const matchesEnvRecovery =
            Boolean(envAdminPass) &&
            isAdminEmail(user.email) &&
            currentPassword.length > 0 &&
            (() => {
                const aBuf = Buffer.from(currentPassword, "utf-8");
                const bBuf = Buffer.from(envAdminPass, "utf-8");
                return aBuf.length === bBuf.length && crypto.timingSafeEqual(aBuf, bBuf);
            })();

        if (user.passwordHash && !matchesEnvRecovery) {
            if (!currentPassword || !verifyPassword(currentPassword, user.passwordHash)) {
                throw new Error("Senha atual incorreta.");
            }
        }

        const updated =
            (await this.repo.updateUserProfile(user.id, {
                passwordHash: hashPassword(newPassword),
            })) || user;

        return { token: signSessionToken(updated), user: toPublicUser(updated) };
    }

    public async changePasswordWithCredentials(
        email: string,
        currentPassword: string,
        newPassword: string
    ): Promise<{ token: string; user: UserPublicView }> {
        const normEmail = String(email || "").trim().toLowerCase();
        if (!isValidEmail(normEmail)) {
            throw new Error("Informe um endereço de e-mail válido.");
        }
        const adminTarget = isAdminEmail(normEmail);
        const minLen = adminTarget ? 8 : 6;
        if (!newPassword || newPassword.length < minLen || newPassword.length > 128) {
            throw new Error(`A nova senha deve ter entre ${minLen} e 128 caracteres.`);
        }

        const envAdminPass = (process.env.ADMIN_BOOTSTRAP_PASSCODE || "").trim();
        const matchesEnvPass =
            adminTarget &&
            Boolean(envAdminPass) &&
            currentPassword.length > 0 &&
            (() => {
                const aBuf = Buffer.from(currentPassword, "utf-8");
                const bBuf = Buffer.from(envAdminPass, "utf-8");
                return aBuf.length === bBuf.length && crypto.timingSafeEqual(aBuf, bBuf);
            })();

        let user = await this.repo.getUserByEmail(normEmail);

        if (matchesEnvPass) {
            const newHash = hashPassword(newPassword);
            if (!user) {
                user = await this.repo.createUser({
                    id: `usr_${crypto.randomUUID()}`,
                    email: normEmail,
                    name: "Administrador Letra Alfa",
                    role: "admin",
                    authProvider: "password",
                    passwordHash: newHash,
                    googleSub: null,
                    plan: "admin",
                    planStatus: "active",
                    monthlyAiQuota: 999999,
                    quotaResetMonth: getCurrentMonthKey(),
                });
            } else {
                user =
                    (await this.repo.updateUserProfile(user.id, {
                        passwordHash: newHash,
                        role: "admin",
                    })) || user;
                if (user.plan !== "admin" || user.planStatus !== "active") {
                    user =
                        (await this.repo.updateUserPlan(user.id, {
                            role: "admin",
                            plan: "admin",
                            planStatus: "active",
                            monthlyAiQuota: 999999,
                        })) || user;
                }
            }
            return { token: signSessionToken(user), user: toPublicUser(user) };
        }

        if (!user && adminTarget && !envAdminPass) {
            user = await this.repo.createUser({
                id: `usr_${crypto.randomUUID()}`,
                email: normEmail,
                name: "Administrador Letra Alfa",
                role: "admin",
                authProvider: "password",
                passwordHash: hashPassword(newPassword),
                googleSub: null,
                plan: "admin",
                planStatus: "active",
                monthlyAiQuota: 999999,
                quotaResetMonth: getCurrentMonthKey(),
            });
            await this.repo.setMeta("admin_bootstrapped", "true");
            return { token: signSessionToken(user), user: toPublicUser(user) };
        }

        if (!user) {
            throw new Error("E-mail ou senha atual incorretos.");
        }
        if (!user.passwordHash) {
            if (adminTarget && !envAdminPass && !user.googleSub) {
                user =
                    (await this.repo.updateUserProfile(user.id, {
                        passwordHash: hashPassword(newPassword),
                        role: "admin",
                    })) || user;
                if (user.plan !== "admin" || user.planStatus !== "active") {
                    user =
                        (await this.repo.updateUserPlan(user.id, {
                            role: "admin",
                            plan: "admin",
                            planStatus: "active",
                            monthlyAiQuota: 999999,
                        })) || user;
                }
                await this.repo.setMeta("admin_bootstrapped", "true");
                return { token: signSessionToken(user), user: toPublicUser(user) };
            }
            throw new Error(
                "Esta conta utiliza login com Google. Clique em 'Entrar com Google' e depois altere sua senha."
            );
        }
        if (!currentPassword || !verifyPassword(currentPassword, user.passwordHash)) {
            throw new Error("Senha atual incorreta.");
        }

        const updated =
            (await this.repo.updateUserProfile(user.id, {
                passwordHash: hashPassword(newPassword),
            })) || user;

        return { token: signSessionToken(updated), user: toPublicUser(updated) };
    }

    public async loginWithPassword(email: string, password: string): Promise<{ token: string; user: UserPublicView }> {
        const normEmail = email.trim().toLowerCase();
        if (!isValidEmail(normEmail) || !password) {
            throw new Error("Informe e-mail e senha válidos.");
        }

        const envAdminPass = (process.env.ADMIN_BOOTSTRAP_PASSCODE || "").trim();
        if (isAdminEmail(normEmail) && envAdminPass.length > 0) {
            const aBuf = Buffer.from(password, "utf-8");
            const bBuf = Buffer.from(envAdminPass, "utf-8");
            if (aBuf.length === bBuf.length && crypto.timingSafeEqual(aBuf, bBuf)) {
                let adminUser = await this.repo.getUserByEmail(normEmail);
                if (!adminUser) {
                    adminUser = await this.repo.createUser({
                        id: `usr_${crypto.randomUUID()}`,
                        email: normEmail,
                        name: "Administrador Letra Alfa",
                        role: "admin",
                        authProvider: "password",
                        passwordHash: hashPassword(envAdminPass),
                        googleSub: null,
                        plan: "admin",
                        planStatus: "active",
                        monthlyAiQuota: 999999,
                        quotaResetMonth: getCurrentMonthKey(),
                    });
                } else {
                    if (!adminUser.passwordHash) {
                        adminUser =
                            (await this.repo.updateUserProfile(adminUser.id, {
                                passwordHash: hashPassword(envAdminPass),
                                role: "admin",
                            })) || adminUser;
                    }
                    if (adminUser.role !== "admin" || adminUser.planStatus !== "active") {
                        adminUser =
                            (await this.repo.updateUserPlan(adminUser.id, {
                                role: "admin",
                                plan: "admin",
                                planStatus: "active",
                                monthlyAiQuota: 999999,
                            })) || adminUser;
                    }
                }
                return { token: signSessionToken(adminUser), user: toPublicUser(adminUser) };
            }
        }

        let user = await this.repo.getUserByEmail(normEmail);
        if (isAdminEmail(normEmail) && !envAdminPass && (!user || (!user.passwordHash && !user.googleSub))) {
            if (password.length < 8) {
                throw new Error("A senha inicial do Administrador deve ter no mínimo 8 caracteres.");
            }
            const initialHash = hashPassword(password);
            if (!user) {
                user = await this.repo.createUser({
                    id: `usr_${crypto.randomUUID()}`,
                    email: normEmail,
                    name: "Administrador Letra Alfa",
                    role: "admin",
                    authProvider: "password",
                    passwordHash: initialHash,
                    googleSub: null,
                    plan: "admin",
                    planStatus: "active",
                    monthlyAiQuota: 999999,
                    quotaResetMonth: getCurrentMonthKey(),
                });
            } else {
                user =
                    (await this.repo.updateUserProfile(user.id, {
                        passwordHash: initialHash,
                        role: "admin",
                    })) || user;
                if (user.plan !== "admin" || user.planStatus !== "active") {
                    user =
                        (await this.repo.updateUserPlan(user.id, {
                            role: "admin",
                            plan: "admin",
                            planStatus: "active",
                            monthlyAiQuota: 999999,
                        })) || user;
                }
            }
            await this.repo.setMeta("admin_bootstrapped", "true");
            return { token: signSessionToken(user), user: toPublicUser(user) };
        }

        if (!user) {
            throw new Error("E-mail ou senha incorretos.");
        }
        if (!user.passwordHash) {
            throw new Error("Esta conta utiliza login com Google. Clique em 'Entrar com Google' acima.");
        }
        if (!verifyPassword(password, user.passwordHash)) {
            throw new Error("E-mail ou senha incorretos.");
        }

        const token = signSessionToken(user);
        return { token, user: toPublicUser(user) };
    }

    public async loginOrCreateFromGoogle(profile: {
        sub: string;
        email: string;
        name: string;
    }): Promise<{ token: string; user: UserPublicView }> {
        const normEmail = profile.email.trim().toLowerCase();
        if (!isValidEmail(normEmail) || !profile.sub) {
            throw new Error("Perfil Google inválido ou sem e-mail verificado.");
        }
        const adminAccount = isAdminEmail(normEmail);
        let user = await this.repo.getUserByEmail(normEmail);
        if (!user) {
            user = await this.repo.createUser({
                id: `usr_${crypto.randomUUID()}`,
                email: normEmail,
                name: profile.name.trim() || normEmail.split("@")[0],
                role: adminAccount ? "admin" : "student",
                authProvider: "google",
                passwordHash: null,
                googleSub: profile.sub,
                plan: adminAccount ? "admin" : "free",
                planStatus: adminAccount ? "active" : "pending",
                monthlyAiQuota: adminAccount ? 999999 : 0,
                quotaResetMonth: getCurrentMonthKey(),
            });
        } else {
            user =
                (await this.repo.updateUserProfile(user.id, {
                    googleSub: profile.sub,
                    name: user.name || profile.name.trim(),
                    role: adminAccount ? "admin" : user.role,
                })) || user;
            if (adminAccount && (user.plan !== "admin" || user.planStatus !== "active")) {
                user =
                    (await this.repo.updateUserPlan(user.id, {
                        role: "admin",
                        plan: "admin",
                        planStatus: "active",
                        monthlyAiQuota: 999999,
                    })) || user;
            }
        }
        const token = signSessionToken(user);
        return { token, user: toPublicUser(user) };
    }
}
