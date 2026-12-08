import crypto from "node:crypto";
import fsSync from "node:fs";
import path from "node:path";
import type { Express, NextFunction, Request, Response } from "express";
import {
    getCurrentMonthKey,
    toPublicUser,
    type AppDataRepository,
    type UserPlan,
    type UserRecord,
    type PlanStatus,
} from "../db/RepositoryTypes.ts";
import {
    AuthService,
    getAdminEmail,
    hashPassword,
    isAdminEmail,
    signOAuthState,
    signSessionToken,
    verifyOAuthState,
} from "./AuthService.ts";
import {
    BACKUP_FORMAT_ID,
    CURRENT_BACKUP_SCHEMA_VERSION,
    buildStandardizedBackupEnvelope,
    migrateAndValidateBackup,
} from "../db/BackupSchemaMigrator.ts";
import {
    appendContractAcceptance,
    buildCatalogPayloadForUser,
    readCommercialSystemConfig,
    readContractAcceptances,
    writeCommercialSystemConfig,
    writeUserCommercialProfile,
} from "../commercial/CommercialStore.ts";
import type { ContractAcceptanceRecord } from "../../config/CommercialEngine.ts";

export interface AuthenticatedRequest extends Request {
    authUser?: UserRecord;
}

interface FirebaseWebConfig {
    apiKey: string;
    projectId: string;
    authDomain?: string;
}

let cachedFirebaseCfg: FirebaseWebConfig | null | undefined = undefined;
function getFirebaseWebConfig(): FirebaseWebConfig | null {
    if (cachedFirebaseCfg !== undefined) return cachedFirebaseCfg;
    try {
        const cfgPath = path.resolve(process.cwd(), "firebase-applet-config.json");
        if (fsSync.existsSync(cfgPath)) {
            const parsed = JSON.parse(fsSync.readFileSync(cfgPath, "utf-8"));
            const apiKey = String(parsed?.apiKey || "").trim();
            const projectId = String(parsed?.projectId || "").trim();
            if (apiKey && projectId) {
                cachedFirebaseCfg = {
                    apiKey,
                    projectId,
                    authDomain: String(parsed?.authDomain || "").trim() || undefined,
                };
                return cachedFirebaseCfg;
            }
        }
    } catch {
        // Ignora erro de leitura opcional
    }
    cachedFirebaseCfg = null;
    return null;
}

const authRateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkAuthRateLimit(req: Request, scope: string, maxAttempts = 25, windowMs = 10 * 60 * 1000): boolean {
    const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
    const ip = fwd || req.ip || req.socket?.remoteAddress || "unknown";
    const key = `${scope}:${ip}`;
    const now = Date.now();
    const current = authRateBuckets.get(key);
    if (!current || current.resetAt <= now) {
        if (authRateBuckets.size > 5000) {
            authRateBuckets.clear();
        }
        authRateBuckets.set(key, { count: 1, resetAt: now + windowMs });
        return true;
    }
    if (current.count >= maxAttempts) {
        return false;
    }
    current.count += 1;
    return true;
}

function sanitizeServerPublicAppUrl(rawUrl: string): string {
    const trimmed = String(rawUrl || "").trim().replace(/\/+$/, "");
    if (!trimmed) return "";
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
        const cleanedPath = parsed.pathname === "/" ? "" : parsed.pathname.replace(/\/+$/, "");
        return `${parsed.protocol}//${parsed.host}${cleanedPath}`;
    } catch {
        return "";
    }
}

function isLocalhostHost(host: string): boolean {
    const cleanHost = String(host || "").split(":")[0].trim().toLowerCase();
    return cleanHost === "localhost" || cleanHost === "127.0.0.1" || cleanHost === "::1";
}

async function resolveServerPublicAppUrl(req: Request, repo: AppDataRepository): Promise<string> {
    const saved = sanitizeServerPublicAppUrl((await repo.getMeta("public_app_url")) || "");
    if (saved) return saved;

    const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "http").split(",")[0].trim();
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
    if (host && !isLocalhostHost(host)) {
        const fromReq = sanitizeServerPublicAppUrl(`${proto}://${host}`);
        if (fromReq) return fromReq;
    }

    const fromAppUrl = sanitizeServerPublicAppUrl(process.env.APP_URL || "");
    if (fromAppUrl) return fromAppUrl;

    const fromSharedUrl = sanitizeServerPublicAppUrl(process.env.SHARED_APP_URL || "");
    if (fromSharedUrl) return fromSharedUrl;

    if (host) {
        const fromLocalReq = sanitizeServerPublicAppUrl(`${proto}://${host}`);
        if (fromLocalReq) return fromLocalReq;
    }
    return "https://editor.letralfa.com.br";
}

function getCallbackUrl(req: Request): string {
    const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "http").split(",")[0].trim();
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
    if (host && !isLocalhostHost(host)) {
        return `${proto}://${host}/api/auth/google/callback`;
    }
    const envUrl = (process.env.APP_URL || "").trim().replace(/\/+$/, "");
    if (envUrl) {
        return `${envUrl}/api/auth/google/callback`;
    }
    return `${proto}://${host || "localhost:3000"}/api/auth/google/callback`;
}

function getGoogleOAuthConfig() {
    const clientId = (process.env.GOOGLE_CLIENT_ID || "").trim();
    const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || "").trim();
    return {
        enabled: Boolean(clientId && clientSecret),
        clientId,
        clientSecret,
    };
}

export interface RegisteredAuthMiddleware {
    authService: AuthService;
    authenticateRequest: (req: Request) => Promise<UserRecord | null>;
    requireAuth: (req: AuthenticatedRequest, res: Response, next: NextFunction) => void;
    requireAdmin: (req: AuthenticatedRequest, res: Response, next: NextFunction) => void;
    attachOptionalUser: (req: AuthenticatedRequest, _res: Response, next: NextFunction) => void;
}

const SESSION_COOKIE_NAME = "alfa_session";

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
    const out: Record<string, string> = {};
    if (!cookieHeader) return out;
    for (const part of cookieHeader.split(";")) {
        const idx = part.indexOf("=");
        if (idx <= 0) continue;
        const key = part.slice(0, idx).trim();
        const val = part.slice(idx + 1).trim();
        if (key) out[key] = decodeURIComponent(val);
    }
    return out;
}

function isHttpsRequest(req: Request): boolean {
    const xfProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
    return Boolean(req.secure || xfProto === "https");
}

function setSessionCookie(req: Request, res: Response, token: string): void {
    const maxAge = 60 * 60 * 24 * 30;
    const base = `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly`;
    const cookieVal = isHttpsRequest(req)
        ? `${base}; Secure; SameSite=None; Partitioned`
        : `${base}; SameSite=Lax`;
    res.setHeader("Set-Cookie", cookieVal);
}

function clearSessionCookie(req: Request, res: Response): void {
    const base = `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly`;
    const cookieVal = isHttpsRequest(req)
        ? `${base}; Secure; SameSite=None; Partitioned`
        : `${base}; SameSite=Lax`;
    res.setHeader("Set-Cookie", cookieVal);
}

function isCsrfSafeMutation(req: Request): boolean {
    const method = req.method.toUpperCase();
    if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;
    // Se veio Bearer explícito no header, não depende de envio implícito de cookie
    if (String(req.headers.authorization || "").startsWith("Bearer ")) return true;
    const xrw = String(req.headers["x-requested-with"] || "").trim();
    if (xrw === "XMLHttpRequest") return true;

    const expectedHost = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim().toLowerCase();
    const originHeader = String(req.headers.origin || "").trim();
    if (originHeader && expectedHost) {
        try {
            if (new URL(originHeader).host.toLowerCase() === expectedHost) return true;
        } catch {}
    }
    const refererHeader = String(req.headers.referer || "").trim();
    if (refererHeader && expectedHost) {
        try {
            if (new URL(refererHeader).host.toLowerCase() === expectedHost) return true;
        } catch {}
    }
    return false;
}

export function registerAuthAndCloudRoutes(
    app: Express,
    repo: AppDataRepository,
    driverReason: string
): RegisteredAuthMiddleware {
    const authService = new AuthService(repo);

    const authenticateRequest = async (req: Request): Promise<UserRecord | null> => {
        const bearerUser = await authService.authenticateBearer(req.headers.authorization);
        if (bearerUser) return bearerUser;
        const cookies = parseCookies(req.headers.cookie);
        const cookieToken = cookies[SESSION_COOKIE_NAME];
        if (!cookieToken) return null;
        if (!isCsrfSafeMutation(req)) return null;
        return authService.authenticateToken(cookieToken);
    };

    const attachOptionalUser = async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
        try {
            const user = await authenticateRequest(req);
            if (user) req.authUser = user;
        } catch {
            // Ignora token malformado em middleware opcional
        }
        next();
    };

    const requireAuth = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const user = await authenticateRequest(req);
            if (!user) {
                res.status(401).json({ ok: false, error: "Sessão expirada ou não autenticada. Faça login para continuar." });
                return;
            }
            req.authUser = user;
            next();
        } catch (err: any) {
            res.status(401).json({ ok: false, error: String(err?.message || "Falha de autenticação.") });
        }
    };

    const requireAdmin = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const user = await authenticateRequest(req);
            if (!user) {
                res.status(401).json({ ok: false, error: "Autenticação de Administrador necessária." });
                return;
            }
            if (user.role !== "admin") {
                res.status(403).json({ ok: false, error: "Acesso restrito exclusivamente à conta Administradora." });
                return;
            }
            req.authUser = user;
            next();
        } catch (err: any) {
            res.status(403).json({ ok: false, error: String(err?.message || "Acesso negado.") });
        }
    };

    // Status público mínimo (nunca expõe senhas ou dados de outros usuários)
    app.get("/api/auth/status", async (req: Request, res: Response) => {
        try {
            const [adminNeedsSetup, publicAppUrl] = await Promise.all([
                authService.isAdminNeedsSetup(),
                resolveServerPublicAppUrl(req, repo),
            ]);
            const googleCfg = getGoogleOAuthConfig();
            const firebaseCfg = getFirebaseWebConfig();
            res.json({
                ok: true,
                dbDriver: repo.driverName,
                googleOAuthEnabled: googleCfg.enabled || Boolean(firebaseCfg),
                googleServerOAuthEnabled: googleCfg.enabled,
                firebaseGoogleAuthEnabled: Boolean(firebaseCfg),
                googleCallbackUrl: getCallbackUrl(req),
                adminNeedsSetup,
                adminEmailHint: adminNeedsSetup ? getAdminEmail() : undefined,
                publicAppUrl,
            });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || err) });
        }
    });

    app.get("/api/auth/me", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
        res.json({ ok: true, user: toPublicUser(req.authUser!) });
    });

    app.post("/api/auth/admin/claim", async (req: Request, res: Response) => {
        if (!checkAuthRateLimit(req, "claim", 20)) {
            res.status(429).json({ ok: false, error: "Muitas tentativas. Aguarde alguns minutos e tente novamente." });
            return;
        }
        try {
            const email = String(req.body?.email || "");
            const name = String(req.body?.name || "Administrador Letra Alfa");
            const password = String(req.body?.password || "");
            const out = await authService.claimInitialAdmin(email, name, password);
            setSessionCookie(req, res, out.token);
            res.status(201).json({ ok: true, ...out });
        } catch (err: any) {
            res.status(400).json({ ok: false, error: String(err?.message || "Erro na ativação administrativa.") });
        }
    });

    app.post("/api/auth/register", async (req: Request, res: Response) => {
        if (!checkAuthRateLimit(req, "register", 30)) {
            res.status(429).json({ ok: false, error: "Muitas tentativas. Aguarde alguns minutos e tente novamente." });
            return;
        }
        try {
            const email = String(req.body?.email || "");
            const name = String(req.body?.name || "");
            const password = String(req.body?.password || "");
            const out = await authService.registerStudent(email, name, password);
            setSessionCookie(req, res, out.token);
            res.status(201).json({ ok: true, ...out });
        } catch (err: any) {
            res.status(400).json({ ok: false, error: String(err?.message || "Erro no cadastro.") });
        }
    });

    app.post("/api/auth/login", async (req: Request, res: Response) => {
        if (!checkAuthRateLimit(req, "login", 35)) {
            res.status(429).json({ ok: false, error: "Muitas tentativas de login. Aguarde alguns minutos e tente novamente." });
            return;
        }
        try {
            const email = String(req.body?.email || "");
            const password = String(req.body?.password || "");
            const out = await authService.loginWithPassword(email, password);
            setSessionCookie(req, res, out.token);
            res.json({ ok: true, ...out });
        } catch (err: any) {
            res.status(401).json({ ok: false, error: String(err?.message || "Credenciais inválidas.") });
        }
    });

    app.post("/api/auth/change-password", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const currentPassword = String(req.body?.currentPassword || "");
            const newPassword = String(req.body?.newPassword || "");
            const out = await authService.changePasswordForUser(req.authUser!.id, currentPassword, newPassword);
            setSessionCookie(req, res, out.token);
            res.json({ ok: true, ...out });
        } catch (err: any) {
            res.status(400).json({ ok: false, error: String(err?.message || "Não foi possível alterar a senha.") });
        }
    });

    app.post("/api/auth/change-password-direct", async (req: Request, res: Response) => {
        if (!checkAuthRateLimit(req, "change_pw", 20)) {
            res.status(429).json({ ok: false, error: "Muitas tentativas de alteração de senha. Aguarde alguns minutos." });
            return;
        }
        try {
            const email = String(req.body?.email || "");
            const currentPassword = String(req.body?.currentPassword || "");
            const newPassword = String(req.body?.newPassword || "");
            const out = await authService.changePasswordWithCredentials(email, currentPassword, newPassword);
            setSessionCookie(req, res, out.token);
            res.json({ ok: true, ...out });
        } catch (err: any) {
            res.status(400).json({ ok: false, error: String(err?.message || "Não foi possível alterar a senha.") });
        }
    });

    app.post("/api/auth/google/firebase", async (req: Request, res: Response) => {
        const firebaseCfg = getFirebaseWebConfig();
        if (!firebaseCfg) {
            res.status(400).json({ ok: false, error: "Autenticação Google via Firebase não configurada neste servidor." });
            return;
        }
        const idToken = String(req.body?.idToken || "").trim();
        if (!idToken || idToken.split(".").length !== 3) {
            res.status(400).json({ ok: false, error: "Token Google inválido." });
            return;
        }
        try {
            const payloadSegment = idToken.split(".")[1];
            const pad = payloadSegment.length % 4 === 0 ? "" : "=".repeat(4 - (payloadSegment.length % 4));
            const claims = JSON.parse(
                Buffer.from(payloadSegment.replace(/-/g, "+").replace(/_/g, "/") + pad, "base64").toString("utf-8")
            );
            const nowSec = Math.floor(Date.now() / 1000);
            if (claims?.aud !== firebaseCfg.projectId || !claims?.exp || Number(claims.exp) < nowSec) {
                throw new Error("Token Google expirado ou pertence a outro projeto.");
            }

            const verifyRes = await fetch(
                `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseCfg.apiKey)}`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ idToken }),
                }
            );
            const verifyJson: any = await verifyRes.json().catch(() => ({}));
            const fbUser = Array.isArray(verifyJson?.users) ? verifyJson.users[0] : null;
            if (!verifyRes.ok || !fbUser || fbUser.disabled === true || fbUser.emailVerified !== true || !fbUser.email || !fbUser.localId) {
                throw new Error("Não foi possível validar o e-mail verificado desta conta Google.");
            }

            const session = await authService.loginOrCreateFromGoogle({
                sub: String(fbUser.localId),
                email: String(fbUser.email),
                name: String(fbUser.displayName || fbUser.email),
            });
            setSessionCookie(req, res, session.token);
            res.json({ ok: true, ...session });
        } catch (err: any) {
            res.status(401).json({ ok: false, error: String(err?.message || "Falha ao entrar com Google.") });
        }
    });

    app.post("/api/auth/logout", (req: Request, res: Response) => {
        clearSessionCookie(req, res);
        res.json({ ok: true });
    });

    app.post("/api/auth/redeem-voucher", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const code = String(req.body?.code || "").trim();
            if (!code) {
                res.status(400).json({ ok: false, error: "Informe o código de ativação (voucher)." });
                return;
            }
            const result = await repo.redeemVoucher(code, req.authUser!.id, getCurrentMonthKey());
            if (!result.ok || !result.user) {
                res.status(400).json({ ok: false, error: result.error || "Não foi possível resgatar o código." });
                return;
            }
            res.json({ ok: true, user: toPublicUser(result.user) });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || err) });
        }
    });

    // OAuth 2.0 Google (Popup + postMessage — compatível com iframe e Hostinger)
    app.get("/api/auth/google/url", (req: Request, res: Response) => {
        const cfg = getGoogleOAuthConfig();
        const callbackUrl = getCallbackUrl(req);
        if (!cfg.enabled) {
            res.json({
                ok: true,
                enabled: false,
                callbackUrl,
                message:
                    "Configure GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET nas variáveis do servidor para ativar o Login Google em 1 clique.",
            });
            return;
        }
        const origin = String(req.headers.origin || "");
        const state = signOAuthState({
            nonce: crypto.randomBytes(12).toString("hex"),
            origin,
            exp: Math.floor(Date.now() / 1000) + 600,
        });
        const params = new URLSearchParams({
            client_id: cfg.clientId,
            redirect_uri: callbackUrl,
            response_type: "code",
            scope: "openid email profile",
            prompt: "select_account",
            state,
        });
        res.json({
            ok: true,
            enabled: true,
            url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
            callbackUrl,
        });
    });

    const handleGoogleCallback = async (req: Request, res: Response) => {
        const cfg = getGoogleOAuthConfig();
        if (!cfg.enabled) {
            res.status(400).send("<p>Google OAuth não configurado neste servidor.</p>");
            return;
        }
        const code = String(req.query?.code || "");
        const stateRaw = String(req.query?.state || "");
        const stateData = verifyOAuthState(stateRaw);
        if (!code || !stateData) {
            res.status(400).send("<p>Solicitação OAuth inválida ou expirada. Feche esta janela e tente novamente.</p>");
            return;
        }
        try {
            const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: new URLSearchParams({
                    code,
                    client_id: cfg.clientId,
                    client_secret: cfg.clientSecret,
                    redirect_uri: getCallbackUrl(req),
                    grant_type: "authorization_code",
                }),
            });
            const tokenData: any = await tokenRes.json();
            if (!tokenRes.ok || !tokenData?.access_token) {
                throw new Error("Falha ao validar código com o Google.");
            }

            const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
                headers: { Authorization: `Bearer ${tokenData.access_token}` },
            });
            const profile: any = await userRes.json();
            if (!userRes.ok || !profile?.sub || !profile?.email || profile?.email_verified !== true) {
                throw new Error("Conta Google sem e-mail verificado.");
            }

            const session = await authService.loginOrCreateFromGoogle({
                sub: String(profile.sub),
                email: String(profile.email),
                name: String(profile.name || profile.email),
            });

            const safePayload = JSON.stringify({
                type: "ALFA_GOOGLE_AUTH_SUCCESS",
                token: session.token,
                user: session.user,
            }).replace(/</g, "\\u003c");

            const callbackOrigin = new URL(getCallbackUrl(req)).origin;
            let targetOrigin = callbackOrigin;
            if (stateData.origin) {
                try {
                    const parsedOrigin = new URL(stateData.origin);
                    const host = parsedOrigin.hostname.toLowerCase();
                    const isTrustedHost =
                        parsedOrigin.origin === callbackOrigin ||
                        host === "localhost" ||
                        host === "127.0.0.1" ||
                        host.endsWith(".run.app") ||
                        host === "letralfa.com.br" ||
                        host.endsWith(".letralfa.com.br");
                    if (isTrustedHost) {
                        targetOrigin = parsedOrigin.origin;
                    }
                } catch {
                    targetOrigin = callbackOrigin;
                }
            }

            setSessionCookie(req, res, session.token);
            res.send(`<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><title>Login Google Concluído</title></head>
<body style="font-family:sans-serif; padding:24px; text-align:center;">
<p>Autenticação concluída! Retornando ao Editor Alfa...</p>
<script>
(function(){
  try {
    var data = ${safePayload};
    if (window.opener) {
      window.opener.postMessage(data, ${JSON.stringify(targetOrigin)});
      window.close();
    }
  } catch (e) {}
})();
</script>
</body>
</html>`);
        } catch (err: any) {
            res.status(400).send(`<p>Não foi possível concluir o login Google: ${String(err?.message || err).replace(/</g, "&lt;")}</p>`);
        }
    };

    app.get(["/api/auth/google/callback", "/api/auth/google/callback/"], handleGoogleCallback);

    // =========================================================================
    // PERSISTÊNCIA DE PROJETOS EM NUVEM POR USUÁRIO (ITEM 2.2)
    // =========================================================================
    app.get("/api/projects", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const projects = await repo.listProjectsByUser(req.authUser!.id);
            res.json({ ok: true, projects });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || err) });
        }
    });

    app.get("/api/projects/:projectId", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const projectId = String(req.params.projectId || "");
            const proj = await repo.getProjectById(projectId, req.authUser!.id);
            if (!proj) {
                res.status(404).json({ ok: false, error: "Projeto não encontrado na sua nuvem." });
                return;
            }
            res.json({
                ok: true,
                project: {
                    id: proj.id,
                    title: proj.title,
                    course: proj.course,
                    theme: proj.theme,
                    pages: proj.pages,
                    state: JSON.parse(proj.stateJson),
                    updatedAt: proj.updatedAt,
                },
            });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || err) });
        }
    });

    app.post("/api/projects", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const { id, title, state } = req.body ?? {};
            if (!state || typeof state !== "object") {
                res.status(400).json({ ok: false, error: "Dados do projeto inválidos." });
                return;
            }
            const stateJson = JSON.stringify(state);
            if (stateJson.length > 4 * 1024 * 1024) {
                res.status(413).json({ ok: false, error: "Projeto excede o limite de 4MB para sincronização." });
                return;
            }
            const cleanTitle =
                String(title || state.theme || state.course || "Projeto Editor Alfa")
                    .trim()
                    .slice(0, 200) || "Projeto Editor Alfa";
            const summary = await repo.upsertProject(req.authUser!.id, {
                id: typeof id === "string" ? id.slice(0, 80) : undefined,
                title: cleanTitle,
                course: String(state.course || "").slice(0, 200),
                theme: String(state.theme || "").slice(0, 400),
                pages: Math.max(1, Math.min(300, Number(state.pages) || 20)),
                stateJson,
            });
            res.json({ ok: true, project: summary });
        } catch (err: any) {
            const msg = String(err?.message || err);
            res.status(msg.includes("permissão") ? 403 : 400).json({ ok: false, error: msg });
        }
    });

    app.delete("/api/projects/:projectId", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const projectId = String(req.params.projectId || "");
            const deleted = await repo.deleteProject(projectId, req.authUser!.id);
            if (!deleted) {
                res.status(404).json({ ok: false, error: "Projeto não encontrado." });
                return;
            }
            res.json({ ok: true });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || err) });
        }
    });

    async function readBackupMeta() {
        const [
            gdriveFolderId,
            gdriveFolderUrl,
            gdriveAutoEnabled,
            gdriveLastBackupAt,
            externalLastBackupAt,
        ] = await Promise.all([
            repo.getMeta("gdrive_folder_id"),
            repo.getMeta("gdrive_folder_url"),
            repo.getMeta("gdrive_auto_enabled"),
            repo.getMeta("gdrive_last_backup_at"),
            repo.getMeta("external_last_backup_at"),
        ]);
        return {
            formatId: BACKUP_FORMAT_ID,
            schemaVersion: CURRENT_BACKUP_SCHEMA_VERSION,
            gdriveFolderId: String(gdriveFolderId || ""),
            gdriveFolderUrl: String(gdriveFolderUrl || ""),
            gdriveAutoEnabled: gdriveAutoEnabled === "true",
            gdriveLastBackupAt: String(gdriveLastBackupAt || ""),
            externalLastBackupAt: String(externalLastBackupAt || ""),
        };
    }

    // =========================================================================
    // PAINEL ADMIN: ASSINANTES, PLANOS, VOUCHERS & COTAS (ITENS 2.3 & 2.4)
    // =========================================================================
    app.get("/api/admin/overview", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const [users, vouchers, publicAppUrl, backupMeta] = await Promise.all([
                repo.listUsers(),
                repo.listVouchers(),
                resolveServerPublicAppUrl(req, repo),
                readBackupMeta(),
            ]);
            res.json({
                ok: true,
                dbDriver: repo.driverName,
                driverNote: driverReason,
                adminEmail: getAdminEmail(),
                publicAppUrl,
                backupMeta,
                users: users.map(toPublicUser),
                vouchers,
            });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || err) });
        }
    });

    // =========================================================================
    // COFRE DE BACKUP DUPLO (HD EXTERNO + GOOGLE DRIVE) & MIGRAÇÃO ANTI-CORRUPÇÃO
    // =========================================================================
    app.get("/api/admin/backup/export", requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
        try {
            const snapshot = await repo.exportFullSnapshot();
            const backup = buildStandardizedBackupEnvelope(snapshot, repo.driverName);
            res.json({ ok: true, backup });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || "Erro ao exportar backup do banco.") });
        }
    });

    app.post("/api/admin/backup/preview", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const rawBackup = req.body?.backup ?? req.body;
            const migrated = migrateAndValidateBackup(rawBackup);
            if (!migrated.ok || !migrated.envelope) {
                res.status(400).json({
                    ok: false,
                    error: migrated.error || "Backup inválido ou corrompido.",
                    sourceSchemaVersion: migrated.sourceSchemaVersion,
                    targetSchemaVersion: migrated.targetSchemaVersion,
                    checksumVerified: migrated.checksumVerified,
                    warnings: migrated.warnings,
                });
                return;
            }
            res.json({
                ok: true,
                preview: {
                    format: migrated.envelope.format,
                    sourceSchemaVersion: migrated.sourceSchemaVersion,
                    targetSchemaVersion: migrated.targetSchemaVersion,
                    migrated: migrated.migrated,
                    checksumVerified: migrated.checksumVerified,
                    checksumSha256: migrated.envelope.checksumSha256,
                    exportedAt: migrated.envelope.exportedAt,
                    sourceDriver: migrated.envelope.sourceDriver,
                    stats: migrated.envelope.stats,
                    warnings: migrated.warnings,
                },
            });
        } catch (err: any) {
            res.status(400).json({ ok: false, error: String(err?.message || "Falha ao validar arquivo de backup.") });
        }
    });

    app.post("/api/admin/backup/restore", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
        try {
            if (req.body?.confirmRestore !== true) {
                res.status(400).json({
                    ok: false,
                    error: "Confirmação explícita obrigatória (confirmRestore: true) antes de substituir o banco atual.",
                });
                return;
            }
            const rawBackup = req.body?.backup ?? req.body;
            const migrated = migrateAndValidateBackup(rawBackup);
            if (!migrated.ok || !migrated.envelope) {
                res.status(400).json({
                    ok: false,
                    error: migrated.error || "Backup inválido ou corrompido. Banco atual preservado.",
                });
                return;
            }
            const adminEmail = getAdminEmail();
            const hasValidAdmin = migrated.envelope.payload.users.some(
                (u) => u.email.toLowerCase() === adminEmail && u.role === "admin" && (Boolean(u.passwordHash) || Boolean(u.googleSub))
            );
            if (!hasValidAdmin) {
                res.status(400).json({
                    ok: false,
                    error: `O backup não contém a conta oficial de Administrador (${adminEmail}) ativada. Restauração bloqueada para evitar bloqueio de acesso.`,
                });
                return;
            }

            const rollbackSnapshot = await repo.exportFullSnapshot();
            try {
                await repo.restoreFullSnapshot(migrated.envelope.payload);
            } catch (restoreErr: any) {
                try {
                    await repo.restoreFullSnapshot(rollbackSnapshot);
                } catch {}
                throw restoreErr;
            }

            const backupMeta = await readBackupMeta();
            res.json({
                ok: true,
                backupMeta,
                migration: {
                    sourceSchemaVersion: migrated.sourceSchemaVersion,
                    targetSchemaVersion: migrated.targetSchemaVersion,
                    migrated: migrated.migrated,
                    checksumVerified: migrated.checksumVerified,
                    warnings: migrated.warnings,
                    stats: migrated.envelope.stats,
                },
            });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || "Erro ao restaurar backup.") });
        }
    });

    app.post("/api/admin/backup/meta", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const body = req.body ?? {};
            if (typeof body.gdriveFolderId === "string") {
                const cleanId = body.gdriveFolderId.trim();
                if (cleanId && !/^[a-zA-Z0-9_-]{3,128}$/.test(cleanId)) {
                    res.status(400).json({ ok: false, error: "Identificador da pasta do Google Drive inválido." });
                    return;
                }
                await repo.setMeta("gdrive_folder_id", cleanId);
            }
            if (typeof body.gdriveFolderUrl === "string") {
                const cleanUrl = body.gdriveFolderUrl.trim();
                if (cleanUrl && !cleanUrl.startsWith("https://drive.google.com/")) {
                    res.status(400).json({ ok: false, error: "Link da pasta do Google Drive deve iniciar com https://drive.google.com/." });
                    return;
                }
                await repo.setMeta("gdrive_folder_url", cleanUrl);
            }
            if (typeof body.gdriveAutoEnabled === "boolean") {
                await repo.setMeta("gdrive_auto_enabled", body.gdriveAutoEnabled ? "true" : "false");
            }
            if (typeof body.gdriveLastBackupAt === "string") {
                await repo.setMeta("gdrive_last_backup_at", body.gdriveLastBackupAt.trim().slice(0, 64));
            }
            if (typeof body.externalLastBackupAt === "string") {
                await repo.setMeta("external_last_backup_at", body.externalLastBackupAt.trim().slice(0, 64));
            }
            const backupMeta = await readBackupMeta();
            res.json({ ok: true, backupMeta });
        } catch (err: any) {
            res.status(400).json({ ok: false, error: String(err?.message || "Erro ao salvar configurações de backup.") });
        }
    });

    app.post("/api/auth/admin/restore-bootstrap", async (req: Request, res: Response) => {
        try {
            const [adminNeedsSetup, existingUsers] = await Promise.all([
                authService.isAdminNeedsSetup(),
                repo.listUsers(),
            ]);
            if (!adminNeedsSetup || existingUsers.length > 0) {
                res.status(403).json({
                    ok: false,
                    error: "A restauração inicial só é permitida quando o banco está vazio (0 usuários). Entre como Administrador e restaure nas Configurações.",
                });
                return;
            }
            if (req.body?.confirmRestore !== true) {
                res.status(400).json({
                    ok: false,
                    error: "Confirme explicitamente a restauração do backup para inicializar o banco.",
                });
                return;
            }
            const rawBackup = req.body?.backup ?? req.body;
            const migrated = migrateAndValidateBackup(rawBackup);
            if (!migrated.ok || !migrated.envelope) {
                res.status(400).json({
                    ok: false,
                    error: migrated.error || "Backup inválido ou corrompido.",
                });
                return;
            }
            const adminEmail = getAdminEmail();
            const candidateAdmin = migrated.envelope.payload.users.find(
                (u) => u.email.toLowerCase() === adminEmail && u.role === "admin" && (Boolean(u.passwordHash) || Boolean(u.googleSub))
            );
            if (!candidateAdmin) {
                res.status(400).json({
                    ok: false,
                    error: `Este backup não possui a conta oficial de Administrador (${adminEmail}) ativada.`,
                });
                return;
            }

            await repo.restoreFullSnapshot(migrated.envelope.payload);
            await repo.setMeta("admin_bootstrapped", "true");
            const restoredAdmin = (await repo.getUserByEmail(adminEmail)) || candidateAdmin;
            const token = signSessionToken(restoredAdmin);
            setSessionCookie(req, res, token);

            res.json({
                ok: true,
                token,
                user: toPublicUser(restoredAdmin),
                migration: {
                    sourceSchemaVersion: migrated.sourceSchemaVersion,
                    targetSchemaVersion: migrated.targetSchemaVersion,
                    migrated: migrated.migrated,
                    checksumVerified: migrated.checksumVerified,
                    warnings: migrated.warnings,
                    stats: migrated.envelope.stats,
                },
            });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || "Falha ao restaurar backup inicial.") });
        }
    });

    app.post("/api/admin/settings/public-url", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const rawUrl = String(req.body?.publicAppUrl || "").trim();
            if (!rawUrl) {
                await repo.setMeta("public_app_url", "");
                const resolved = await resolveServerPublicAppUrl(req, repo);
                res.json({
                    ok: true,
                    publicAppUrl: resolved,
                    normalizedFromDev: false,
                    isAiStudioDevOrigin: /^https?:\/\/ais-dev-/i.test(resolved),
                    isAiStudioPreOrigin: /^https?:\/\/ais-pre-/i.test(resolved),
                });
                return;
            }
            const sanitized = sanitizeServerPublicAppUrl(rawUrl);
            if (!sanitized) {
                res.status(400).json({
                    ok: false,
                    error: "Informe uma URL pública válida iniciando com https:// ou http://.",
                });
                return;
            }
            await repo.setMeta("public_app_url", sanitized);
            res.json({
                ok: true,
                publicAppUrl: sanitized,
                normalizedFromDev: false,
                isAiStudioDevOrigin: /^https?:\/\/ais-dev-/i.test(sanitized),
                isAiStudioPreOrigin: /^https?:\/\/ais-pre-/i.test(sanitized),
            });
        } catch (err: any) {
            res.status(400).json({ ok: false, error: String(err?.message || "Erro ao salvar link público.") });
        }
    });

    app.post("/api/admin/users", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const email = String(req.body?.email || "");
            const name = String(req.body?.name || "");
            const password = String(req.body?.password || "");
            const plan = req.body?.plan === "vip" ? "vip" : "subscriber";
            const monthlyAiQuota =
                typeof req.body?.monthlyAiQuota === "number" ? req.body.monthlyAiQuota : undefined;

            const user = await authService.adminCreateAndActivateUser({
                email,
                name,
                password,
                plan,
                monthlyAiQuota,
            });
            res.status(201).json({ ok: true, user });
        } catch (err: any) {
            res.status(400).json({ ok: false, error: String(err?.message || "Erro ao pré-cadastrar usuário.") });
        }
    });

    app.patch("/api/admin/users/:userId", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const userId = String(req.params.userId || "");
            const target = await repo.getUserById(userId);
            if (!target) {
                res.status(404).json({ ok: false, error: "Usuário não encontrado." });
                return;
            }
            if (isAdminEmail(target.email) && req.body?.planStatus === "suspended") {
                res.status(400).json({ ok: false, error: "Não é permitido suspender a conta principal de Administrador." });
                return;
            }
            const allowedPlans: UserPlan[] = ["free", "subscriber", "vip", "admin"];
            const allowedStatuses: PlanStatus[] = ["active", "pending", "suspended"];
            const plan = allowedPlans.includes(req.body?.plan) ? (req.body.plan as UserPlan) : undefined;
            const planStatus = allowedStatuses.includes(req.body?.planStatus)
                ? (req.body.planStatus as PlanStatus)
                : undefined;
            const monthlyAiQuota =
                typeof req.body?.monthlyAiQuota === "number" ? req.body.monthlyAiQuota : undefined;
            const aiCallsUsed =
                req.body?.resetQuota === true ? 0 : undefined;
            const newPassword = typeof req.body?.password === "string" ? req.body.password : "";
            if (newPassword && newPassword.length < 6) {
                res.status(400).json({ ok: false, error: "A nova senha deve ter no mínimo 6 caracteres." });
                return;
            }

            if (newPassword) {
                await repo.updateUserProfile(userId, {
                    passwordHash: hashPassword(newPassword),
                    authProvider: "password",
                });
            }

            const updated = await repo.updateUserPlan(userId, {
                plan,
                planStatus,
                monthlyAiQuota,
                aiCallsUsed,
            });
            res.json({ ok: true, user: updated ? toPublicUser(updated) : null });
        } catch (err: any) {
            res.status(400).json({ ok: false, error: String(err?.message || err) });
        }
    });

    app.delete("/api/admin/users/:userId", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const userId = String(req.params.userId || "");
            const target = await repo.getUserById(userId);
            if (!target) {
                res.status(404).json({ ok: false, error: "Usuário não encontrado." });
                return;
            }
            if (isAdminEmail(target.email) || target.role === "admin") {
                res.status(400).json({ ok: false, error: "Não é permitido excluir a conta de Administrador." });
                return;
            }
            const deleted = await repo.deleteUser(userId);
            if (!deleted) {
                res.status(404).json({ ok: false, error: "Usuário não encontrado." });
                return;
            }
            res.json({ ok: true });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || "Erro ao excluir usuário.") });
        }
    });

    app.post("/api/admin/vouchers", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const rawCode = String(req.body?.code || "").trim().toUpperCase();
            const generatedCode =
                rawCode || `ALFA-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
            if (!/^[A-Z0-9_-]{4,40}$/.test(generatedCode)) {
                res.status(400).json({ ok: false, error: "Código deve conter apenas letras, números, hífen ou underline (4–40 caracteres)." });
                return;
            }
            const plan = req.body?.plan === "vip" ? "vip" : "subscriber";
            const monthlyAiQuota = Math.max(10, Math.min(50000, Number(req.body?.monthlyAiQuota) || 300));
            const maxUses = Math.max(1, Math.min(10000, Number(req.body?.maxUses) || 1));

            const voucher = await repo.createVoucher({
                code: generatedCode,
                plan,
                monthlyAiQuota,
                maxUses,
                createdByEmail: req.authUser!.email,
            });
            res.status(201).json({ ok: true, voucher });
        } catch (err: any) {
            res.status(400).json({ ok: false, error: String(err?.message || err) });
        }
    });

    app.delete("/api/admin/vouchers/:code", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const code = decodeURIComponent(String(req.params.code || ""));
            const ok = await repo.deactivateVoucher(code);
            if (!ok) {
                res.status(404).json({ ok: false, error: "Voucher não encontrado." });
                return;
            }
            res.json({ ok: true });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || err) });
        }
    });

    // Rotas Comerciais Dinâmicas: Catálogo, Ferramentas 30d/R$9,99, Combos, Questionário e Contrato Digital
    app.get("/api/commercial/catalog", attachOptionalUser, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const payload = await buildCatalogPayloadForUser(repo, req.authUser || null);
            res.json({ ok: true, ...payload });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || "Erro ao carregar catálogo comercial.") });
        }
    });

    app.post("/api/commercial/questionnaire", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const config = await readCommercialSystemConfig(repo);
            if (!config.discountRules.questionnaireEnabled) {
                res.status(400).json({ ok: false, error: "Questionário de descontos desativado pela Administração." });
                return;
            }
            const rawAnswers = req.body?.answers;
            if (!rawAnswers || typeof rawAnswers !== "object" || Array.isArray(rawAnswers)) {
                res.status(400).json({ ok: false, error: "Respostas do questionário inválidas." });
                return;
            }
            const cleanAnswers: Record<string, string> = {};
            for (const q of config.discountRules.questionnaireQuestions) {
                const val = String((rawAnswers as Record<string, unknown>)[q.id] ?? "").trim().slice(0, 300);
                if (q.required && !val) {
                    res.status(400).json({ ok: false, error: `Responda à pergunta obrigatória: "${q.label}".` });
                    return;
                }
                if (val) cleanAnswers[q.id] = val;
            }
            const questionnaire = {
                answers: cleanAnswers,
                completedAt: new Date().toISOString(),
                unlockedPercent: config.discountRules.questionnaireDiscountPercent,
            };
            await writeUserCommercialProfile(repo, req.authUser!.id, { questionnaire });
            res.json({ ok: true, questionnaire });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || "Erro ao salvar questionário.") });
        }
    });

    app.post("/api/commercial/contract/accept", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const signedFullName = String(req.body?.signedFullName || "").trim().slice(0, 120);
            if (signedFullName.length < 3) {
                res.status(400).json({ ok: false, error: "Informe seu nome completo (mínimo 3 letras) para assinar o contrato digital." });
                return;
            }
            const allowedGrants: ContractAcceptanceRecord["grantedVia"][] = [
                "launch_30d",
                "combo",
                "social_media",
                "monthly",
                "admin",
            ];
            const grantedVia = allowedGrants.includes(req.body?.grantedVia)
                ? (req.body.grantedVia as ContractAcceptanceRecord["grantedVia"])
                : "launch_30d";

            const config = await readCommercialSystemConfig(repo);
            const activeIds = new Set(config.tools.filter((t) => t.active).map((t) => t.id));
            const rawToolIds = Array.isArray(req.body?.toolIds) ? req.body.toolIds.map(String) : [];
            const toolIds = rawToolIds.filter((id) => activeIds.has(id));
            const finalToolIds = toolIds.length > 0 ? toolIds : Array.from(activeIds);

            const acceptance: ContractAcceptanceRecord = {
                id: crypto.randomUUID(),
                userId: req.authUser!.id,
                userEmail: req.authUser!.email,
                signedFullName,
                contractVersion: config.contract.version,
                grantedVia,
                toolIds: finalToolIds,
                acceptedAt: new Date().toISOString(),
            };
            await appendContractAcceptance(repo, acceptance);
            const payload = await buildCatalogPayloadForUser(repo, req.authUser!);
            res.json({ ok: true, acceptance, ...payload });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || "Erro ao registrar assinatura do contrato.") });
        }
    });

    app.get("/api/admin/commercial/config", requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
        try {
            const config = await readCommercialSystemConfig(repo);
            res.json({ ok: true, config });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || "Erro ao ler configuração comercial.") });
        }
    });

    app.put("/api/admin/commercial/config", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
        try {
            const rawCfg = req.body?.config ?? req.body;
            if (!rawCfg || typeof rawCfg !== "object") {
                res.status(400).json({ ok: false, error: "Payload de configuração comercial inválido." });
                return;
            }
            const config = await writeCommercialSystemConfig(repo, rawCfg);
            res.json({ ok: true, config });
        } catch (err: any) {
            res.status(400).json({ ok: false, error: String(err?.message || "Erro ao salvar configuração comercial.") });
        }
    });

    app.get("/api/admin/commercial/contracts", requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
        try {
            const contracts = await readContractAcceptances(repo);
            res.json({ ok: true, contracts });
        } catch (err: any) {
            res.status(500).json({ ok: false, error: String(err?.message || "Erro ao listar contratos assinados.") });
        }
    });

    return { authService, authenticateRequest, requireAuth, requireAdmin, attachOptionalUser };
}
