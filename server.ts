import express, { type Request, type Response } from "express";
import fs from "fs/promises";
import fsSync from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { registerBibliographicRagRoutes } from "./src/server/rag/RagRoutes.ts";
import { registerErrorRegistryRoutes } from "./src/server/errorRegistryStore.ts";
import { registerLaunchChecklistRoutes } from "./src/server/launchChecklistStore.ts";
import { createConfiguredRepository } from "./src/server/db/RepositoryFactory.ts";
import { getCurrentMonthKey } from "./src/server/db/RepositoryTypes.ts";
import { registerAuthAndCloudRoutes } from "./src/server/auth/AuthRoutes.ts";
import { readCommercialSystemConfig } from "./src/server/commercial/CommercialStore.ts";
import type { CommercialSystemConfig } from "./src/config/CommercialEngine.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DEFAULT_MODEL = "gemini-3-flash-preview";

// Contingência 100% gratuita (Free Tier) acionada SOMENTE quando o modelo principal atingir limite 429 ou indisponibilidade temporária
const FREE_FALLBACK_MODELS = [
    "gemini-3.5-flash",
    "gemini-flash-lite-latest",
    "gemini-3.5-flash-lite",
    "gemini-3.6-flash",
    "gemini-3.8-flash",
    "gemini-3.1-flash-lite",
    "gemini-flash-latest",
];

interface ServerModelAttemptRecord {
    attempt: number;
    model: string;
    status: "success" | "empty_response" | "error" | "cache_hit";
    durationMs: number;
    finishReason?: string;
    errorStatus?: number | null;
    errorMessage?: string;
}

interface CachedGeminiResponse {
    text: string;
    requestedModel: string;
    effectiveModel: string;
    expiresAt: number;
}

const modelQuotaCooldownUntil = new Map<string, number>();
const deterministicResponseCache = new Map<string, CachedGeminiResponse>();
const MAX_CACHE_ENTRIES = 80;
const CACHE_TTL_MS = 30 * 60 * 1000;

function redactServerSecrets(input: string): string {
    if (!input) return "";
    let sanitized = String(input);
    const envKey = process.env.GEMINI_API_KEY;
    if (envKey && envKey.trim().length > 0) {
        sanitized = sanitized.split(envKey).join("[REDACTED]");
    }
    return sanitized
        .replace(/AIza[0-9A-Za-z_-]{16,}/g, "[REDACTED]")
        .replace(/([?&]key=)[^&\s"']+/gi, "$1[REDACTED]")
        .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]")
        .replace(/((?:api[_-]?key|x-goog-api-key|gemini_api_key)\s*[:=]\s*["']?)[^"'\s,}]+/gi, "$1[REDACTED]")
        .replace(/(authorization\s*[:=]\s*["']?)(?!Bearer\s+\[REDACTED\]|\[REDACTED\])[^"'\s,}]+/gi, "$1[REDACTED]");
}

function isQuotaOrTransientModelError(err: any): {
    retryableOnFallback: boolean;
    isDailyQuota: boolean;
    isQuota: boolean;
    isNotFound: boolean;
    isTransientOverload: boolean;
} {
    const status = Number(err?.status || err?.code || 0);
    const msg = String(err?.message || err || "");
    const lower = msg.toLowerCase();

    const isQuota =
        status === 429 ||
        lower.includes("429") ||
        lower.includes("resource_exhausted") ||
        lower.includes("quota exceeded") ||
        lower.includes("rate-limit") ||
        lower.includes("rate limit") ||
        lower.includes("too many requests");

    const isDailyQuota =
        isQuota &&
        (lower.includes("perday") ||
            lower.includes("per_day") ||
            lower.includes("per day") ||
            lower.includes("free_tier_requests"));

    const isNotFound =
        status === 404 ||
        lower.includes("404") ||
        lower.includes("not_found") ||
        lower.includes("not found") ||
        lower.includes("no longer available");

    const isTransientOverload =
        status === 503 ||
        status === 504 ||
        status === 502 ||
        status === 500 ||
        lower.includes("503") ||
        lower.includes("504") ||
        lower.includes("unavailable") ||
        lower.includes("service unavailable") ||
        lower.includes("overloaded") ||
        lower.includes("high demand") ||
        lower.includes("gateway timeout") ||
        lower.includes("deadline_exceeded") ||
        lower.includes("retryable http error") ||
        lower.includes("internal error");

    return {
        retryableOnFallback: isQuota || isNotFound || isTransientOverload,
        isDailyQuota,
        isQuota,
        isNotFound,
        isTransientOverload,
    };
}

function formatFriendlyServerError(error: any): { status: number; message: string } {
    const rawStatus = Number(error?.status || error?.code || 0);
    const rawMsg = String(error?.message || error || "");
    const lower = rawMsg.toLowerCase();

    if (
        rawStatus === 429 ||
        lower.includes("429") ||
        lower.includes("resource_exhausted") ||
        lower.includes("quota exceeded")
    ) {
        return {
            status: 429,
            message:
                "O limite gratuito momentâneo da API foi atingido em todos os modelos disponíveis. Aguarde alguns instantes e clique em \"Tentar novamente\".",
        };
    }

    if (
        rawStatus === 503 ||
        rawStatus === 504 ||
        lower.includes("overloaded") ||
        lower.includes("unavailable") ||
        lower.includes("high demand") ||
        lower.includes("gateway timeout") ||
        lower.includes("retryable http error")
    ) {
        return {
            status: 503,
            message:
                "O serviço gratuito de IA está com alta demanda neste instante. Aguarde alguns segundos e clique em \"Tentar novamente\".",
        };
    }

    if (rawMsg.trim().startsWith("{") && rawMsg.includes('"error"')) {
        return {
            status: rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500,
            message:
                "Não foi possível concluir a consulta à IA neste momento. Clique em \"Tentar novamente\" para prosseguir.",
        };
    }

    return {
        status: rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500,
        message: rawMsg || "Erro ao processar requisição na API Gemini.",
    };
}

function extractResponseText(response: any): string {
    let extractedText = typeof response?.text === "string" ? response.text : "";
    if (!extractedText.trim()) {
        const candidateParts = response?.candidates?.[0]?.content?.parts;
        if (Array.isArray(candidateParts)) {
            extractedText = candidateParts
                .filter((p: any) => !p?.thought && typeof p?.text === "string")
                .map((p: any) => p.text)
                .join("");
        }
    }
    return extractedText;
}

function createGeminiClient(): GoogleGenAI {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        throw new Error("Variável GEMINI_API_KEY ausente no ambiente do servidor.");
    }
    return new GoogleGenAI({
        apiKey,
        httpOptions: {
            headers: {
                "User-Agent": "aistudio-build",
            },
            retryOptions: {
                attempts: 1,
            },
        },
    });
}

export async function createAlfaExpressApp(options?: {
    customLocalDbPath?: string;
    customRootDir?: string;
    skipVite?: boolean;
}) {
    const rootDir = options?.customRootDir || __dirname;
    const app = express();
    app.use(express.json({ limit: "15mb" }));

    const { repository: appRepo, driverReason } = await createConfiguredRepository(
        rootDir,
        options?.customLocalDbPath
    );
    const authControl = registerAuthAndCloudRoutes(app, appRepo, driverReason);

    // Trava RBAC para rotas administrativas/técnicas (nunca acessível a alunos)
    const enforceAdminOnProtectedTechRoutes = async (req: any, res: Response, next: any) => {
        try {
            const caller = await authControl.authenticateRequest(req);
            if (caller) {
                if (caller.role !== "admin") {
                    res.status(403).json({ ok: false, error: "Recurso exclusivo da conta Administradora." });
                    return;
                }
                req.authUser = caller;
                next();
                return;
            }
            if (req.headers.authorization) {
                res.status(401).json({ ok: false, error: "Sessão expirada ou inválida." });
                return;
            }
            const isMutation = req.method !== "GET" && req.method !== "HEAD";
            if (process.env.NODE_ENV === "production" || (isMutation && req.path.startsWith("/api/launch-checklist"))) {
                // Em dev local sem header, permite automações existentes apenas se não houver enforcement explícito
                if (process.env.NODE_ENV === "production" || process.env.ADMIN_ENFORCE_HTTP_AUTH === "true") {
                    res.status(401).json({ ok: false, error: "Autenticação de Administrador obrigatória." });
                    return;
                }
            }
            next();
        } catch (err: any) {
            res.status(403).json({ ok: false, error: String(err?.message || "Acesso negado.") });
        }
    };

    app.use(["/api/launch-checklist", "/api/error-registry", "/api/dev"], enforceAdminOnProtectedTechRoutes);

    app.post("/api/gemini/generate", async (req: Request, res: Response) => {
        let requestedModel = DEFAULT_MODEL;
        const strictTestSingleAttempt = req.headers["x-div002-strict-test-mode"] === "1";
        const strictMetaFlag = strictTestSingleAttempt ? { strictTestSingleAttempt: true } : {};
        const internalAttempts: ServerModelAttemptRecord[] = [];
        try {
            const { model, contents, config } = req.body ?? {};
            requestedModel = typeof model === "string" && model.trim() ? model.trim() : DEFAULT_MODEL;
            if (strictTestSingleAttempt && requestedModel !== DEFAULT_MODEL) {
                res.status(400).json({
                    error: `Modo estrito de teste exige exclusivamente o modelo '${DEFAULT_MODEL}' (recebido: '${requestedModel}').`,
                    meta: {
                        requestedModel,
                        effectiveModel: null,
                        fromServerCache: false,
                        ...strictMetaFlag,
                        internalAttempts,
                    },
                });
                return;
            }
            if (!contents) {
                res.status(400).json({
                    error: "Parâmetro 'contents' é obrigatório.",
                    meta: {
                        requestedModel,
                        effectiveModel: null,
                        fromServerCache: false,
                        ...strictMetaFlag,
                        internalAttempts,
                    },
                });
                return;
            }

            // Item 2.4: Autenticação + Autorização de plano ativo + Cota mensal no servidor
            const caller = await authControl.authenticateRequest(req);
            if (!caller) {
                res.status(401).json({
                    error: "Autenticação obrigatória para usar a IA. Entre com sua conta de assinante.",
                    meta: {
                        requestedModel,
                        effectiveModel: null,
                        fromServerCache: false,
                        ...strictMetaFlag,
                        internalAttempts,
                    },
                });
                return;
            }
            const quota = await appRepo.consumeAiQuota(caller.id, getCurrentMonthKey());
            if (!quota.allowed) {
                const blockedStatus = caller.plan === "free" || caller.planStatus !== "active" ? 403 : 429;
                res.status(blockedStatus).json({
                    error: quota.reason || "Assinatura sem cota ativa para gerar com IA.",
                    meta: {
                        requestedModel,
                        effectiveModel: null,
                        fromServerCache: false,
                        quota,
                        ...strictMetaFlag,
                        internalAttempts,
                    },
                });
                return;
            }

            const temp = typeof config?.temperature === "number" ? config.temperature : undefined;
            const canUseCache = !strictTestSingleAttempt && temp !== undefined && temp <= 0.3;
            const cacheKey = canUseCache ? JSON.stringify({ requestedModel, contents, config }) : "";

            if (canUseCache && cacheKey) {
                const hit = deterministicResponseCache.get(cacheKey);
                if (hit && hit.expiresAt > Date.now()) {
                    res.json({
                        text: hit.text,
                        meta: {
                            requestedModel,
                            effectiveModel: hit.effectiveModel,
                            fromServerCache: true,
                            quota,
                            internalAttempts: [
                                {
                                    attempt: 1,
                                    model: hit.effectiveModel,
                                    status: "cache_hit",
                                    durationMs: 0,
                                    finishReason: "CACHE_HIT",
                                },
                            ],
                        },
                    });
                    return;
                }
                if (hit) deterministicResponseCache.delete(cacheKey);
            }

            const ai = createGeminiClient();
            const allCandidates = [
                requestedModel,
                ...FREE_FALLBACK_MODELS.filter((m) => m !== requestedModel),
            ];

            const now = Date.now();
            const activeCandidates = allCandidates.filter((m) => {
                const until = modelQuotaCooldownUntil.get(m) || 0;
                return until <= now;
            });
            const candidateOrder = strictTestSingleAttempt
                ? [DEFAULT_MODEL]
                : activeCandidates.length > 0
                  ? activeCandidates
                  : allCandidates;

            let lastError: any = null;
            let finalText = "";
            let effectiveModel: string | null = null;
            let lastFinishReason = "EMPTY_RESPONSE";

            for (const candidateModel of candidateOrder) {
                const attemptStart = Date.now();
                try {
                    const response = await ai.models.generateContent({
                        model: candidateModel,
                        contents,
                        config,
                    });

                    const extractedText = extractResponseText(response);
                    const finishReason =
                        (response as any)?.candidates?.[0]?.finishReason ||
                        (extractedText.trim() ? "STOP" : "EMPTY_RESPONSE");

                    if (extractedText.trim()) {
                        finalText = extractedText;
                        effectiveModel = candidateModel;
                        internalAttempts.push({
                            attempt: internalAttempts.length + 1,
                            model: candidateModel,
                            status: "success",
                            durationMs: Date.now() - attemptStart,
                            finishReason: String(finishReason),
                        });
                        if (candidateModel !== requestedModel) {
                            console.info(
                                `[Gemini Fallback Free Tier]: cota de ${requestedModel} atingida; atendido gratuitamente via ${candidateModel}.`
                            );
                        }
                        break;
                    }

                    lastFinishReason = String(finishReason);
                    internalAttempts.push({
                        attempt: internalAttempts.length + 1,
                        model: candidateModel,
                        status: "empty_response",
                        durationMs: Date.now() - attemptStart,
                        finishReason: lastFinishReason,
                    });
                } catch (err: any) {
                    lastError = err;
                    const errStatus = Number(err?.status || err?.code || 0) || null;
                    internalAttempts.push({
                        attempt: internalAttempts.length + 1,
                        model: candidateModel,
                        status: "error",
                        durationMs: Date.now() - attemptStart,
                        errorStatus: errStatus,
                        errorMessage: redactServerSecrets(String(err?.message || err || "")).slice(0, 300),
                    });

                    if (strictTestSingleAttempt) {
                        throw err;
                    }

                    const diag = isQuotaOrTransientModelError(err);
                    if (diag.isDailyQuota) {
                        modelQuotaCooldownUntil.set(candidateModel, Date.now() + 30 * 60 * 1000);
                    } else if (diag.isQuota) {
                        modelQuotaCooldownUntil.set(candidateModel, Date.now() + 25 * 1000);
                    } else if (diag.isNotFound) {
                        modelQuotaCooldownUntil.set(candidateModel, Date.now() + 60 * 60 * 1000);
                    } else if (diag.isTransientOverload) {
                        modelQuotaCooldownUntil.set(candidateModel, Date.now() + 20 * 1000);
                    }
                    if (diag.retryableOnFallback) {
                        console.warn(
                            `[Gemini Fallback]: modelo ${candidateModel} indisponível/cota atingida. Tentando próximo modelo gratuito...`
                        );
                        continue;
                    }
                    throw err;
                }
            }

            if (!finalText.trim()) {
                if (lastError) {
                    throw lastError;
                }
                console.warn("[Gemini Empty Response]: finishReason =", lastFinishReason);
                res.status(502).json({
                    error: `A IA retornou uma resposta vazia (${lastFinishReason}). Clique em "Tentar novamente".`,
                    meta: {
                        requestedModel,
                        effectiveModel: null,
                        fromServerCache: false,
                        ...strictMetaFlag,
                        internalAttempts,
                    },
                });
                return;
            }

            const resolvedEffectiveModel = effectiveModel || requestedModel;
            if (canUseCache && cacheKey) {
                if (deterministicResponseCache.size >= MAX_CACHE_ENTRIES) {
                    const oldestKey = deterministicResponseCache.keys().next().value;
                    if (oldestKey) deterministicResponseCache.delete(oldestKey);
                }
                deterministicResponseCache.set(cacheKey, {
                    text: finalText,
                    requestedModel,
                    effectiveModel: resolvedEffectiveModel,
                    expiresAt: Date.now() + CACHE_TTL_MS,
                });
            }

            res.json({
                text: finalText,
                meta: {
                    requestedModel,
                    effectiveModel: resolvedEffectiveModel,
                    fromServerCache: false,
                    quota,
                    ...strictMetaFlag,
                    internalAttempts,
                },
            });
        } catch (error: any) {
            console.error("[Gemini Server Error]:", redactServerSecrets(String(error?.message || error || "")));
            const friendly = formatFriendlyServerError(error);
            res.status(friendly.status).json({
                error: redactServerSecrets(friendly.message),
                meta: {
                    requestedModel,
                    effectiveModel: null,
                    fromServerCache: false,
                    ...strictMetaFlag,
                    internalAttempts,
                },
            });
        }
    });

    const silaSupportRateMap = new Map<string, { count: number; resetAt: number }>();

    function buildDeterministicSilaSupportReply(
        question: string,
        context: { isLoggedIn?: boolean; hasPaidAccess?: boolean; within24h?: boolean; cfg: CommercialSystemConfig }
    ): { reply: string; actions: Array<{ type: "demo" | "pix" | "whatsapp" | "social" | "voucher"; label: string }> } {
        const q = question.toLowerCase();
        const actions: Array<{ type: "demo" | "pix" | "whatsapp" | "social" | "voucher"; label: string }> = [];
        const mainCombo = context.cfg.combos.find((c) => c.active) || context.cfg.combos[0];
        const tccWork = context.cfg.profiles[0]?.workTypes.find((w) => w.id === "tcc_monografia") || context.cfg.profiles[0]?.workTypes[0];
        const normalBrl = (mainCombo?.normalPriceBrl ?? tccWork?.basePriceBrl ?? 180).toFixed(2).replace(".", ",");
        const comboBrl = (mainCombo?.comboPriceBrl ?? 120).toFixed(2).replace(".", ",");
        const cash24hNum = mainCombo?.cash24hPriceBrl ?? 99;
        const cash24hBrl = cash24hNum.toFixed(2).replace(".", ",");
        const socialOffBrl = context.cfg.discountRules.socialDiscountBrl.toFixed(2).replace(".", ",");
        const cash24hWithSocialBrl = Math.max(0, cash24hNum - context.cfg.discountRules.socialDiscountBrl).toFixed(2).replace(".", ",");
        const comboWithSocialBrl = Math.max(0, (mainCombo?.comboPriceBrl ?? 120) - context.cfg.discountRules.socialDiscountBrl).toFixed(2).replace(".", ",");
        const toolMonthlyBrl = (context.cfg.tools[0]?.monthlyPriceBrl ?? 9.99).toFixed(2).replace(".", ",");

        if (
            q.includes("divulg") ||
            q.includes("redes") ||
            q.includes("tiktok") ||
            q.includes("kwai") ||
            q.includes("youtube") ||
            q.includes("insta") ||
            q.includes("facebook") ||
            q.includes("twitter") ||
            (q.includes("desconto") && !q.includes("pix") && !q.includes("pagar"))
        ) {
            actions.push({ type: "social", label: `Ver Textos Prontos (-R$ ${socialOffBrl} OFF)` });
            actions.push({ type: "pix", label: "Solicitar Chave PIX no WhatsApp" });
            actions.push({ type: "whatsapp", label: "Enviar Print no WhatsApp (53) 98468-2663" });
            const priceNote =
                context.within24h !== false
                    ? `À vista em até 24h no PIX (R$ ${cash24hBrl}), com esse desconto cai para R$ ${cash24hWithSocialBrl}. `
                    : `Após 24h, na Oferta de Combo (R$ ${comboBrl}), com esse desconto cai para R$ ${comboWithSocialBrl}. `;
            return {
                reply:
                    `Você pode ganhar desconto de -R$ ${socialOffBrl} (ou liberar ferramentas) publicando nas redes sociais: ${priceNote}Escolha uma rede aqui no painel, copie o texto pronto e mande o print + link junto do pedido da chave PIX no WhatsApp (53) 98468-2663. Descontos de voucher, questionário, indicação e afiliação são calculados separadamente no seu Orçamento.`,
                actions,
            };
        }

        if (q.includes("ferramenta") || q.includes("grátis") || q.includes("gratis") || q.includes("9,99") || q.includes("30 dias") || q.includes("contrato")) {
            actions.push({ type: "demo", label: "Testar TCC Exemplo Agora (1 Clique)" });
            actions.push({ type: "whatsapp", label: "Falar no WhatsApp (53) 98468-2663" });
            return {
                reply:
                    `No lançamento, todas as ferramentas do Editor Alfa têm gratuidade controlada pelo Administrador (padrão 30 dias após o cadastro mediante assinatura do contrato digital). Além disso, ficam incluídas grátis nos Combos ou por divulgação nas redes, ou avulsas a partir de R$ ${toolMonthlyBrl}/mês.`,
                actions,
            };
        }

        if (
            q.includes("pagar") ||
            q.includes("pix") ||
            q.includes("valor") ||
            q.includes("preço") ||
            q.includes("preco") ||
            q.includes("quanto") ||
            q.includes("combo") ||
            q.includes("parcel") ||
            q.includes("comprovante")
        ) {
            actions.push({ type: "pix", label: "Solicitar Chave PIX no WhatsApp" });
            actions.push({ type: "whatsapp", label: "Enviar Comprovante no WhatsApp" });
            actions.push({ type: "social", label: `Desconto Divulgação (-R$ ${socialOffBrl})` });
            return {
                reply:
                    `Separamos as modalidades com transparência: Preço Normal R$ ${normalBrl}; Oferta de Combo R$ ${comboBrl}; À vista em até 24h no PIX R$ ${cash24hBrl}${context.within24h ? " (janela ativa)" : " (se a janela de 24h expirou, vale o Combo ou Parcelado)"}; e também Parcelamento ou descontos de divulgação (-R$ ${socialOffBrl}) e questionário no Meu Projeto. Peça a chave PIX no WhatsApp (53) 98468-2663.`,
                actions,
            };
        }

        if (q.includes("test") || q.includes("exempl") || q.includes("ver")) {
            actions.push({ type: "demo", label: "Testar TCC Exemplo Agora (1 Clique)" });
            return {
                reply:
                    "Você não precisa ter trabalho nenhum! Clique no botão 'Testar TCC Exemplo (1 Clique)' aqui em cima que eu já abro o Editor Alfa completo com Capa, Sumário, Capítulos e folha A4 prontos na sua tela sem gastar tokens.",
                actions,
            };
        }

        if (q.includes("voucher") || q.includes("código") || q.includes("codigo") || q.includes("ativar") || q.includes("liberar")) {
            actions.push({ type: "voucher", label: "Ir para Campo do Código" });
            actions.push({ type: "whatsapp", label: "Pedir / Enviar Comprovante no WhatsApp" });
            return {
                reply: context.isLoggedIn
                    ? "Depois da confirmação, você recebe o código (ex: ALFA-...) pelo WhatsApp (53) 98468-2663 — ou o Administrador já libera seu e-mail direto! Cole o código no painel para ativar."
                    : "Se você já recebeu um código ou quer escolher um Combo/Modalidade, monte seu pedido na aba Meu Projeto / Orçamento ou chame no WhatsApp (53) 98468-2663!",
                actions,
            };
        }

        if (q.includes("abnt") || q.includes("tcc") || q.includes("funciona") || q.includes("artigo") || q.includes("monografia")) {
            actions.push({ type: "demo", label: "Ver Exemplo ABNT em 1 Clique" });
            actions.push({ type: "pix", label: "Solicitar PIX no WhatsApp" });
            return {
                reply:
                    "O Editor Alfa permite trabalhar 100% no Editor Manual (0 tokens de API) ou com a Edithe IA, cobrindo TCC, Artigo, Projeto, Dissertação e Tese nas normas ABNT, APA e Vancouver, com exportação para PDF e DOCX.",
                actions,
            };
        }

        actions.push({ type: "demo", label: "Testar Exemplo (1 Clique)" });
        actions.push({ type: "pix", label: "Solicitar PIX no WhatsApp" });
        actions.push({ type: "whatsapp", label: "Falar no WhatsApp (53) 98468-2663" });
        return {
            reply:
                `Estou aqui para orientar sua jornada! Você pode testar o exemplo grátis (0 tokens), montar seu orçamento na aba Meu Projeto (Normal R$ ${normalBrl} · Combo R$ ${comboBrl} · 24h R$ ${cash24hBrl} · Parcelado) ou falar direto no WhatsApp (53) 98468-2663.`,
            actions,
        };
    }

    app.post("/api/sila/support", authControl.attachOptionalUser, async (req: any, res: Response) => {
        try {
            const clientIp = String(req.headers["x-forwarded-for"] || req.ip || "local").split(",")[0].trim();
            const now = Date.now();
            const bucket = silaSupportRateMap.get(clientIp);
            if (bucket && bucket.resetAt > now) {
                if (bucket.count >= 25) {
                    res.status(429).json({
                        ok: false,
                        error: "Muitas mensagens em sequência. Aguarde alguns segundos ou chame no WhatsApp (53) 98468-2663.",
                    });
                    return;
                }
                bucket.count += 1;
            } else {
                silaSupportRateMap.set(clientIp, { count: 1, resetAt: now + 60_000 });
            }

            const rawMessage = String(req.body?.message || "").trim().slice(0, 500);
            if (!rawMessage) {
                res.status(400).json({ ok: false, error: "Digite sua dúvida para o Agente SILA." });
                return;
            }

            const isLoggedIn = Boolean(req.authUser);
            const hasPaidAccess = Boolean(req.authUser && (req.authUser.role === "admin" || (req.authUser.plan !== "free" && req.authUser.planStatus === "active")));
            const within24h = req.body?.within24h !== false;
            const liveCfg = await readCommercialSystemConfig(appRepo);

            const deterministic = buildDeterministicSilaSupportReply(rawMessage, {
                isLoggedIn,
                hasPaidAccess,
                within24h,
                cfg: liveCfg,
            });

            const apiKey = (process.env.GEMINI_API_KEY || "").trim();
            if (!apiKey) {
                res.json({
                    ok: true,
                    reply: deterministic.reply,
                    actions: deterministic.actions,
                    source: "sila_kb",
                });
                return;
            }

            try {
                const ai = createGeminiClient();
                const mainCombo = liveCfg.combos.find((c) => c.active) || liveCfg.combos[0];
                const systemPrompt = [
                    "Você é o Agente SILA, assistente amigável e objetivo do sistema Letra Alfa / Editor Alfa.",
                    "Regras oficiais do negócio (responda sempre em português do Brasil, em no máximo 3 frases curtas):",
                    "- Teste grátis: o aluno pode clicar em 'Testar TCC Exemplo (1 Clique)' ou usar o Editor Manual sem gastar tokens.",
                    `- Modalidades de preço vigentes: Normal R$ ${(mainCombo?.normalPriceBrl ?? 180).toFixed(2)}, Combo R$ ${(mainCombo?.comboPriceBrl ?? 120).toFixed(2)}, À vista 24h no PIX R$ ${(mainCombo?.cash24hPriceBrl ?? 99).toFixed(2)} (somente se a janela de 24h estiver ativa), e Parcelado. Descontos de Divulgação (-R$ ${liveCfg.discountRules.socialDiscountBrl.toFixed(2)}), Voucher, Indicação, Afiliação e Questionário são canais separados.`,
                    "- Ferramentas do Editor Alfa: gratuitas no lançamento por 30 dias após cadastro mediante assinatura do contrato digital (ou grátis no Combo / Divulgação nas redes, ou R$ 9,99/mês avulsa).",
                    "- Pagamento via PIX: NÃO informe CPF; oriente solicitar a chave PIX ou link no WhatsApp oficial (53) 98468-2663.",
                    `Contexto atual do usuário: ${isLoggedIn ? `Logado (${req.authUser.email}), plano ${hasPaidAccess ? "ativo" : "gratuito aguardando ativação"}` : "Visitante ainda não logado"} · Janela 24h: ${within24h ? "ativa" : "encerrada"}.`,
                ].join("\n");

                const response = await ai.models.generateContent({
                    model: DEFAULT_MODEL,
                    contents: rawMessage,
                    config: {
                        systemInstruction: systemPrompt,
                        temperature: 0.3,
                        maxOutputTokens: 280,
                    },
                });
                const aiText = extractResponseText(response).trim();
                res.json({
                    ok: true,
                    reply: aiText || deterministic.reply,
                    actions: deterministic.actions,
                    source: aiText ? "sila_ai" : "sila_kb",
                });
            } catch {
                res.json({
                    ok: true,
                    reply: deterministic.reply,
                    actions: deterministic.actions,
                    source: "sila_kb",
                });
            }
        } catch (err: any) {
            res.status(500).json({ ok: false, error: redactServerSecrets(String(err?.message || err)) });
        }
    });

    registerBibliographicRagRoutes(app);
    registerErrorRegistryRoutes(app, { rootDir });
    registerLaunchChecklistRoutes(app, { rootDir });

    const stageAuditDir = path.join(rootDir, "artifacts", "stage_audits");

    app.get("/api/dev/stage-audit", async (_req: Request, res: Response) => {
        try {
            await fs.mkdir(stageAuditDir, { recursive: true });
            const entries = await fs.readdir(stageAuditDir);
            const jsonFiles = entries.filter((f) => f.endsWith(".json"));
            const runs: any[] = [];
            for (const fileName of jsonFiles) {
                try {
                    const raw = await fs.readFile(path.join(stageAuditDir, fileName), "utf-8");
                    runs.push(JSON.parse(raw));
                } catch {
                    // Ignora arquivo corrompido individual
                }
            }
            runs.sort((a, b) => String(b?.timestamp || "").localeCompare(String(a?.timestamp || "")));
            res.json({ ok: true, runs: runs.slice(0, 100) });
        } catch (err: any) {
            res.status(500).json({ error: redactServerSecrets(String(err?.message || err)) });
        }
    });

    app.post("/api/dev/stage-audit", async (req: Request, res: Response) => {
        try {
            const run = req.body?.run;
            if (!run || typeof run.runId !== "string" || typeof run.stageId !== "string") {
                res.status(400).json({ error: "Payload 'run' com 'runId' e 'stageId' é obrigatório." });
                return;
            }
            await fs.mkdir(stageAuditDir, { recursive: true });
            const safeRunId = run.runId.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 96);
            if (!safeRunId) {
                res.status(400).json({ error: "Identificador 'runId' inválido." });
                return;
            }
            const fileName = `${safeRunId}.json`;
            const targetPath = path.join(stageAuditDir, fileName);
            const sanitizedJson = redactServerSecrets(JSON.stringify(run, null, 2));
            await fs.writeFile(targetPath, sanitizedJson, "utf-8");
            res.json({
                ok: true,
                runId: safeRunId,
                artifactPath: `artifacts/stage_audits/${fileName}`,
            });
        } catch (err: any) {
            res.status(500).json({ error: redactServerSecrets(String(err?.message || err)) });
        }
    });

    app.delete("/api/dev/stage-audit", async (_req: Request, res: Response) => {
        try {
            await fs.mkdir(stageAuditDir, { recursive: true });
            const entries = await fs.readdir(stageAuditDir);
            let removed = 0;
            for (const fileName of entries) {
                if (fileName.endsWith(".json")) {
                    await fs.unlink(path.join(stageAuditDir, fileName));
                    removed++;
                }
            }
            res.json({ ok: true, removed });
        } catch (err: any) {
            res.status(500).json({ error: redactServerSecrets(String(err?.message || err)) });
        }
    });

    app.get("/api/health", (_req: Request, res: Response) => {
        res.json({ ok: true, status: "healthy" });
    });

    const publicToolsDir = path.join(rootDir, "public", "tools");
    const distToolsDir = path.join(rootDir, "dist", "tools");
    const activeToolsDir =
        process.env.NODE_ENV === "production" && fsSync.existsSync(distToolsDir)
            ? distToolsDir
            : publicToolsDir;
    if (fsSync.existsSync(activeToolsDir)) {
        app.use("/tools", express.static(activeToolsDir));
    }

    if (process.env.NODE_ENV === "production") {
        const distPath = path.join(rootDir, "dist");
        const docsPath = path.join(rootDir, "docs");
        const distIndexPath = path.join(distPath, "index.html");
        const fallbackIndexPath = path.join(rootDir, "index.html");
        if (fsSync.existsSync(docsPath)) {
            app.use("/docs", authControl.requireAdmin, express.static(docsPath));
        }
        if (fsSync.existsSync(distPath)) {
            app.use(express.static(distPath));
        }
        app.use((_req: Request, res: Response) => {
            if (fsSync.existsSync(distIndexPath)) {
                res.sendFile(distIndexPath);
            } else if (fsSync.existsSync(fallbackIndexPath)) {
                res.sendFile(fallbackIndexPath);
            } else {
                res.status(503).send("Build artifacts not found.");
            }
        });
    } else if (!options?.skipVite) {
        const { createServer: createViteServer } = await import("vite");
        const vite = await createViteServer({
            server: {
                middlewareMode: true,
                allowedHosts: true,
                hmr: process.env.DISABLE_HMR !== "true",
                watch: process.env.DISABLE_HMR === "true" ? null : {},
            },
            appType: "spa",
        });
        app.use(vite.middlewares);
    }

    return app;
}

export async function startServer() {
    const app = await createAlfaExpressApp();
    app.listen(PORT, "0.0.0.0", () => {
        console.log(`Server listening on http://0.0.0.0:${PORT}`);
    });
}

function resolveRealPathSafe(targetPath: string): string {
    const resolved = path.resolve(targetPath);
    try {
        return fsSync.realpathSync(resolved);
    } catch {
        return resolved;
    }
}

if (process.argv[1] && resolveRealPathSafe(process.argv[1]) === resolveRealPathSafe(__filename)) {
    startServer().catch((err) => {
        console.error("[Server Boot Fatal]:", err);
        process.exit(1);
    });
}
