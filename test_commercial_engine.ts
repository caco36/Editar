import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import express from "express";
import {
    calculateCommercialQuote,
    createDefaultCommercialSystemConfig,
    evaluateToolAccessForUser,
} from "./src/config/CommercialEngine.ts";
import { LocalFileRepository } from "./src/server/db/LocalFileRepository.ts";
import { getAdminEmail } from "./src/server/auth/AuthService.ts";
import { registerAuthAndCloudRoutes } from "./src/server/auth/AuthRoutes.ts";

async function reqJson(baseUrl: string, method: string, urlPath: string, body?: any, token?: string) {
    const res = await fetch(`${baseUrl}${urlPath}`, {
        method,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    return { status: res.status, body: json };
}

async function runTests() {
    const cfg = createDefaultCommercialSystemConfig();

    // 1. Calculo de orcamento sem contradicao e 0 tokens no modo manual
    const manualQuoteWithin24h = calculateCommercialQuote(cfg, {
        workTypeId: "tcc_monografia",
        workMode: "manual",
        norma: "abnt",
        educationLevel: "graduacao",
        depth: "raso",
        pages: 25,
        selectedStructureItems: [
            "Capa",
            "Folha de Rosto",
            "Resumo (Vernáculo)",
            "Sumário",
            "Introdução",
            "Desenvolvimento",
            "Conclusão",
            "Referências",
        ],
        contentQuantities: {},
        urgentDelivery: false,
        includePlagiarismCheck: false,
        selectedComboId: "combo_tcc_manual_abnt",
        selectedExtraToolIds: ["tool_editor_abnt", "tool_audit_abnt"],
        paymentMethod: "cash_24h",
        applySocialDiscount: true,
        applyQuestionnaireDiscount: false,
        isWithin24h: true,
    });
    assert.equal(manualQuoteWithin24h.isZeroApiMode, true, "Modo manual deve ter 0 tokens IA");
    assert.equal(manualQuoteWithin24h.estimatedAiTokens, 0, "Tokens estimados no modo manual deve ser 0");
    assert.equal(manualQuoteWithin24h.toolsMonthlyTotalBrl, 0, "Ferramentas inclusas no combo não devem cobrar mensalidade");
    assert.equal(manualQuoteWithin24h.cash24hPriceAvailableBrl, 99, "24h ativo deve mostrar R$ 99");
    assert.equal(manualQuoteWithin24h.finalPriceBrl, 79, "R$ 99 - R$ 20 divulgação = R$ 79");

    const manualQuoteExpired24h = calculateCommercialQuote(cfg, {
        workTypeId: "tcc_monografia",
        workMode: "manual",
        norma: "abnt",
        educationLevel: "graduacao",
        depth: "raso",
        pages: 25,
        selectedStructureItems: [],
        contentQuantities: {},
        urgentDelivery: false,
        includePlagiarismCheck: false,
        selectedComboId: "combo_tcc_manual_abnt",
        selectedExtraToolIds: [],
        paymentMethod: "cash_24h",
        applySocialDiscount: true,
        applyQuestionnaireDiscount: false,
        isWithin24h: false,
    });
    assert.equal(manualQuoteExpired24h.cash24hPriceAvailableBrl, null, "Quando 24h expira, cash24hPriceAvailableBrl deve ser null");
    assert.equal(manualQuoteExpired24h.selectedModePriceBeforeDiscountsBrl, 120, "Após 24h aplica valor do Combo R$ 120");
    assert.equal(manualQuoteExpired24h.finalPriceBrl, 100, "R$ 120 - R$ 20 = R$ 100 sem contradição com 99");
    assert.ok(manualQuoteExpired24h.warnings.length > 0, "Deve avisar que o prazo de 24h encerrou");

    // 2. Regra de gratuidade de 30 dias no lancamento vs expirado + R$ 9,99/mes vs combo
    const editorTool = cfg.tools.find((t) => t.id === "tool_editor_abnt")!;
    const now = Date.now();
    const tenDaysAgo = new Date(now - 10 * 24 * 60 * 60 * 1000).toISOString();
    const fortyDaysAgo = new Date(now - 40 * 24 * 60 * 60 * 1000).toISOString();

    const freeAtLaunch = evaluateToolAccessForUser({
        tool: editorTool,
        userCreatedAtIso: tenDaysAgo,
        requiredContractVersion: cfg.contract.version,
        signedContractVersion: cfg.contract.version,
        nowMs: now,
    });
    assert.equal(freeAtLaunch.isFreeNow, true);
    assert.equal(freeAtLaunch.grantSource, "launch_30d");
    assert.equal(freeAtLaunch.contractSigned, true);

    const expiredAfter30d = evaluateToolAccessForUser({
        tool: editorTool,
        userCreatedAtIso: fortyDaysAgo,
        requiredContractVersion: cfg.contract.version,
        signedContractVersion: null,
        nowMs: now,
    });
    assert.equal(expiredAfter30d.isFreeNow, false);
    assert.equal(expiredAfter30d.grantSource, "locked");
    assert.equal(expiredAfter30d.monthlyPriceBrl, 9.99);

    const unlockedByCombo = evaluateToolAccessForUser({
        tool: editorTool,
        userCreatedAtIso: fortyDaysAgo,
        userHasPaidCombo: true,
        activeComboToolIds: ["tool_editor_abnt"],
        requiredContractVersion: cfg.contract.version,
        signedContractVersion: cfg.contract.version,
        nowMs: now,
    });
    assert.equal(unlockedByCombo.isFreeNow, true);
    assert.equal(unlockedByCombo.grantSource, "combo");

    // 3. Teste de API Express real (catalogo, admin config, questionario e contrato digital)
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "editor_alfa_com_test_"));
    const repo = new LocalFileRepository(path.join(tmpDir, "db.json"));
    const app = express();
    app.use(express.json({ limit: "2mb" }));
    registerAuthAndCloudRoutes(app, repo, "test_local");

    const server = await new Promise<import("node:http").Server>((resolve) => {
        const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    const addr = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    try {
        const adminRes = await reqJson(baseUrl, "POST", "/api/auth/login", {
            email: getAdminEmail(),
            password: "AdminPass2026",
        });
        assert.equal(adminRes.status, 200);
        const adminToken = adminRes.body.token;

        const studentRes = await reqJson(baseUrl, "POST", "/api/auth/register", {
            name: "Aluno Teste",
            email: "alunocom@teste.com",
            password: "Password123",
        });
        assert.equal(studentRes.status, 201);
        const studentToken = studentRes.body.token;

        const forbiddenRes = await reqJson(baseUrl, "GET", "/api/admin/commercial/config", undefined, studentToken);
        assert.equal(forbiddenRes.status, 403);

        const updatedCfg = createDefaultCommercialSystemConfig();
        updatedCfg.combos.push({
            id: "combo_teste_custom",
            name: "Combo Artigo VIP",
            badge: "Custom",
            description: "Teste",
            active: true,
            workTypeIds: ["artigo_cientifico"],
            allowedModes: ["manual"],
            includedStructureItems: ["Abstract (Inglês)"],
            includedToolIds: ["tool_editor_abnt"],
            includedAiQuota: 0,
            normalPriceBrl: 120,
            comboPriceBrl: 89,
            cash24hPriceBrl: 75,
            installmentsEnabled: true,
            maxInstallments: 4,
            installmentTotalBrl: 92,
            externalPaymentLink: "https://pay.exemplo.com/artigo",
        });

        const putAdmin = await reqJson(baseUrl, "PUT", "/api/admin/commercial/config", { config: updatedCfg }, adminToken);
        assert.equal(putAdmin.status, 200);
        assert.ok(putAdmin.body.config.combos.some((c: any) => c.id === "combo_teste_custom"));

        const qRes = await reqJson(
            baseUrl,
            "POST",
            "/api/commercial/questionnaire",
            {
                answers: {
                    q_nivel_atual: "Graduação / Tecnólogo",
                    q_maior_dificuldade: "Formatar nas normas ABNT",
                    q_prazo_entrega: "Entre 15 e 30 dias",
                    q_como_conheceu: "Instagram / TikTok / YouTube",
                },
            },
            studentToken
        );
        assert.equal(qRes.status, 200);
        assert.equal(qRes.body.questionnaire.unlockedPercent, 15);

        const contractRes = await reqJson(
            baseUrl,
            "POST",
            "/api/commercial/contract/accept",
            {
                signedFullName: "Aluno Teste Silva",
                grantedVia: "launch_30d",
                toolIds: ["tool_editor_abnt", "tool_audit_abnt"],
            },
            studentToken
        );
        assert.equal(contractRes.status, 200);
        assert.equal(contractRes.body.acceptance.signedFullName, "Aluno Teste Silva");
        assert.equal(contractRes.body.toolAccessStatuses[0].contractSigned, true);

        const adminContractsRes = await reqJson(baseUrl, "GET", "/api/admin/commercial/contracts", undefined, adminToken);
        assert.equal(adminContractsRes.status, 200);
        assert.equal(adminContractsRes.body.contracts.length, 1);
    } finally {
        server.close();
        await fs.rm(tmpDir, { recursive: true, force: true });
    }

    console.log("COMMERCIAL_ENGINE_TESTS_OK");
    process.exit(0);
}

runTests().catch((err) => {
    console.error("COMMERCIAL_ENGINE_TEST_FAILED:", err);
    process.exit(1);
});
