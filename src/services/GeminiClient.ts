import { AuthClient } from "./AuthClient.js";

export enum Type {
    TYPE_UNSPECIFIED = "TYPE_UNSPECIFIED",
    STRING = "STRING",
    NUMBER = "NUMBER",
    INTEGER = "INTEGER",
    BOOLEAN = "BOOLEAN",
    ARRAY = "ARRAY",
    OBJECT = "OBJECT",
    NULL = "NULL",
}

export interface GenerateContentParams {
    model: string;
    contents: unknown;
    config?: Record<string, unknown>;
}

export interface GeminiInternalAttemptRecord {
    attempt: number;
    model: string;
    status: "success" | "empty_response" | "error" | "cache_hit" | "mock";
    durationMs: number;
    finishReason?: string;
    errorStatus?: number | null;
    errorMessage?: string;
}

export interface GenerateContentMeta {
    requestedModel: string;
    effectiveModel: string | null;
    fromServerCache: boolean;
    strictTestSingleAttempt?: boolean;
    internalAttempts: GeminiInternalAttemptRecord[];
}

export interface GenerateContentResult {
    text: string;
    rawText?: string;
    meta?: GenerateContentMeta;
}

export interface GeminiCallTraceEvent {
    endpointUrl: string;
    requestHeaders: Record<string, string>;
    params: GenerateContentParams;
    httpStatus?: number;
    ok: boolean;
    result?: GenerateContentResult;
    errorMessage?: string;
    meta?: GenerateContentMeta;
}

export interface GeminiBrowserClientOptions {
    endpointUrl?: string;
    strictSingleAttempt?: boolean;
    maxRequests?: number;
    onCallTrace?: (event: GeminiCallTraceEvent) => void;
}

export function redactSensitiveText(input: string): string {
    if (!input) return "";
    return String(input)
        .replace(/AIza[0-9A-Za-z_-]{16,}/g, "[REDACTED]")
        .replace(/([?&]key=)[^&\s"']+/gi, "$1[REDACTED]")
        .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]")
        .replace(
            /((?:api[_-]?key|x-goog-api-key|gemini_api_key)\s*[:=]\s*["']?)[^"'\s,}]+/gi,
            "$1[REDACTED]"
        )
        .replace(
            /(authorization\s*[:=]\s*["']?)(?!Bearer\s+\[REDACTED\]|\[REDACTED\])[^"'\s,}]+/gi,
            "$1[REDACTED]"
        );
}

function normalizeGenerateMeta(rawMeta: any, fallbackRequestedModel: string): GenerateContentMeta {
    const requestedModel =
        typeof rawMeta?.requestedModel === "string" && rawMeta.requestedModel.trim()
            ? rawMeta.requestedModel.trim()
            : fallbackRequestedModel;
    const effectiveModel =
        typeof rawMeta?.effectiveModel === "string" && rawMeta.effectiveModel.trim()
            ? rawMeta.effectiveModel.trim()
            : null;
    const fromServerCache = Boolean(rawMeta?.fromServerCache);
    const strictTestSingleAttempt =
        rawMeta?.strictTestSingleAttempt === true ? true : undefined;
    const internalAttempts: GeminiInternalAttemptRecord[] = Array.isArray(rawMeta?.internalAttempts)
        ? rawMeta.internalAttempts.map((att: any, idx: number) => ({
              attempt: typeof att?.attempt === "number" ? att.attempt : idx + 1,
              model: typeof att?.model === "string" ? att.model : requestedModel,
              status:
                  att?.status === "success" ||
                  att?.status === "empty_response" ||
                  att?.status === "error" ||
                  att?.status === "cache_hit" ||
                  att?.status === "mock"
                      ? att.status
                      : "error",
              durationMs: typeof att?.durationMs === "number" ? att.durationMs : 0,
              ...(typeof att?.finishReason === "string" ? { finishReason: att.finishReason } : {}),
              ...(att?.errorStatus !== undefined ? { errorStatus: att.errorStatus } : {}),
              ...(typeof att?.errorMessage === "string"
                  ? { errorMessage: redactSensitiveText(att.errorMessage) }
                  : {}),
          }))
        : [];

    return {
        requestedModel,
        effectiveModel,
        fromServerCache,
        ...(strictTestSingleAttempt ? { strictTestSingleAttempt: true } : {}),
        internalAttempts,
    };
}

function sanitizeApiError(rawMsg: string, httpStatus?: number): string {
    const clean = redactSensitiveText(String(rawMsg || "").trim());
    const lower = clean.toLowerCase();

    if (
        httpStatus === 429 ||
        lower.includes("429") ||
        lower.includes("resource_exhausted") ||
        lower.includes("quota exceeded")
    ) {
        return 'O limite gratuito momentâneo da API foi atingido. Aguarde alguns instantes e clique em "Tentar novamente".';
    }

    if (httpStatus === 503 || lower.includes("overloaded") || lower.includes("unavailable")) {
        return 'O serviço gratuito da IA está com alta demanda no momento. Aguarde alguns segundos e clique em "Tentar novamente".';
    }

    if (clean.startsWith("{") && clean.includes('"error"')) {
        return 'Não foi possível concluir a consulta à IA neste momento. Clique em "Tentar novamente".';
    }

    return clean || `Falha HTTP ${httpStatus || 500} ao consultar a IA.`;
}

export class GeminiBrowserClient {
    private requestCount = 0;

    constructor(private readonly options: GeminiBrowserClientOptions = {}) {}

    public getRequestCount(): number {
        return this.requestCount;
    }

    public models = {
        generateContent: async (params: GenerateContentParams): Promise<GenerateContentResult> => {
            if (
                typeof this.options.maxRequests === "number" &&
                this.requestCount >= this.options.maxRequests
            ) {
                throw new Error(
                    `Teto estrito de ${this.options.maxRequests} tentativa(s) ao provedor atingido.`
                );
            }

            const maxAttempts = this.options.strictSingleAttempt ? 1 : 2;
            const endpointUrl = this.options.endpointUrl || "/api/gemini/generate";
            const authToken = AuthClient.getToken();
            const requestHeaders: Record<string, string> = {
                "Content-Type": "application/json",
                ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
                ...(this.options.strictSingleAttempt ? { "x-div002-strict-test-mode": "1" } : {}),
            };

            let lastErr: Error | null = null;
            for (let attempt = 1; attempt <= maxAttempts; attempt++) {
                this.requestCount += 1;
                let response: Response;
                try {
                    response = await fetch(endpointUrl, {
                        method: "POST",
                        headers: requestHeaders,
                        body: JSON.stringify(params),
                    });
                } catch (networkErr: any) {
                    const msg = redactSensitiveText(String(networkErr?.message || networkErr || "Erro de rede."));
                    this.options.onCallTrace?.({
                        endpointUrl,
                        requestHeaders: { ...requestHeaders },
                        params,
                        ok: false,
                        errorMessage: msg,
                    });
                    const rawNetworkMsg = String(networkErr?.message || networkErr || "");
                    const canRetryNetwork =
                        attempt < maxAttempts &&
                        (typeof this.options.maxRequests !== "number" ||
                            this.requestCount < this.options.maxRequests) &&
                        !/orçamento global|teto estrito|abort/i.test(rawNetworkMsg);
                    if (canRetryNetwork) {
                        lastErr = networkErr;
                        await new Promise((r) => setTimeout(r, 700));
                        continue;
                    }
                    throw networkErr;
                }

                const rawBody = await response.text();
                let data: any = null;
                try {
                    data = rawBody ? JSON.parse(rawBody) : null;
                } catch {
                    const fallbackMeta = normalizeGenerateMeta(null, params.model);
                    const errMsg = response.ok
                        ? "Resposta inválida recebida do servidor da IA (formato não-JSON)."
                        : sanitizeApiError(rawBody, response.status);
                    const parseErr = new Error(errMsg);
                    (parseErr as any).geminiMeta = fallbackMeta;
                    this.options.onCallTrace?.({
                        endpointUrl,
                        requestHeaders: { ...requestHeaders },
                        params,
                        httpStatus: response.status,
                        ok: false,
                        errorMessage: errMsg,
                        meta: fallbackMeta,
                    });
                    const shouldRetry = attempt < maxAttempts && (response.ok || response.status === 502 || response.status === 503 || response.status === 504);
                    if (shouldRetry) {
                        lastErr = parseErr;
                        await new Promise((r) => setTimeout(r, 700));
                        continue;
                    }
                    throw parseErr;
                }

                const meta = normalizeGenerateMeta(data?.meta, params.model);
                if (data?.meta?.quota) {
                    AuthClient.updateQuotaFromMeta(data.meta.quota);
                }
                const canRetryAttempt =
                    attempt < maxAttempts &&
                    meta.strictTestSingleAttempt !== true &&
                    (typeof this.options.maxRequests !== "number" ||
                        this.requestCount < this.options.maxRequests);

                if (!response.ok) {
                    const errMsg = sanitizeApiError(data?.error || "", response.status);
                    const httpErr = new Error(errMsg);
                    (httpErr as any).geminiMeta = meta;
                    this.options.onCallTrace?.({
                        endpointUrl,
                        requestHeaders: { ...requestHeaders },
                        params,
                        httpStatus: response.status,
                        ok: false,
                        errorMessage: errMsg,
                        meta,
                    });
                    const shouldRetry = canRetryAttempt && (response.status === 502 || response.status === 503 || response.status === 504);
                    if (shouldRetry) {
                        lastErr = httpErr;
                        await new Promise((r) => setTimeout(r, 700));
                        continue;
                    }
                    throw httpErr;
                }

                const rawText = typeof data?.text === "string" ? data.text : "";
                const text = rawText.trim();
                if (!text) {
                    const errMsg = 'A resposta da IA veio vazia. Clique em "Tentar novamente".';
                    const emptyErr = new Error(errMsg);
                    (emptyErr as any).geminiMeta = meta;
                    this.options.onCallTrace?.({
                        endpointUrl,
                        requestHeaders: { ...requestHeaders },
                        params,
                        httpStatus: response.status,
                        ok: false,
                        errorMessage: errMsg,
                        meta,
                    });
                    if (canRetryAttempt) {
                        lastErr = emptyErr;
                        await new Promise((r) => setTimeout(r, 700));
                        continue;
                    }
                    throw emptyErr;
                }

                const result: GenerateContentResult = { text, rawText, meta };
                this.options.onCallTrace?.({
                    endpointUrl,
                    requestHeaders: { ...requestHeaders },
                    params,
                    httpStatus: response.status,
                    ok: true,
                    result,
                    meta,
                });
                return result;
            }
            throw lastErr || new Error("Falha ao consultar a IA.");
        },
    };
}

