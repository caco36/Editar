import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { JSDOM } from "jsdom";
import {
    analyzeInternalOriginality,
    appendReferenceToContent,
    formatNbr6023Reference,
    getSectionHistoryList,
    recordSectionSnapshot,
    restoreSectionSnapshot,
    runRigorousAbntChecklist,
    sortAbntReferencesAlphabetically,
} from "./src/logic/AbntQualityAudit.js";
import { Orchestrator } from "./src/services/Orchestrator.js";

console.log("=== INICIANDO BATERIA ETAPA 1 (CHECKLIST 1.1 A 1.5 · 0 TOKENS) ===");

// =========================================================================
// TESTE 1.1 — CHECKLIST RIGOROSO ABNT (0 TOKENS)
// =========================================================================
{
    const incompleteState = {
        theme: "GAMIFICAÇÃO NO ENSINO FUNDAMENTAL: impactos no engajamento",
        sumario: [
            "1 INTRODUÇÃO",
            "2 FUNDAMENTOS TEÓRICOS",
            "2.1 Conceitos iniciais",
            "3 CONCLUSÃO",
            "REFERÊNCIAS",
        ].join("\n"),
        activeStructure: ["Capa", "Folha de Rosto", "Ficha Catalográfica", "Folha de Aprovação", "Resumo (Vernáculo)", "Abstract (Inglês)", "Sumário"],
        editorContent: {
            meta_student: "Maria Silva",
            "Resumo (Vernáculo)": "Resumo curto demais.",
            "1 INTRODUÇÃO": "Segundo Santos (2021), a gamificação transforma o ensino. Além disso, \"a utilização sistemática de estratégias lúdicas estruturadas em ambiente escolar promove engajamento cognitivo contínuo, autonomia discente e consolidação significativa de competências curriculares em diferentes faixas etárias ao longo do ano letivo inteiro\".",
            "2 FUNDAMENTOS TEÓRICOS": "Conteúdo teórico segundo Pereira (2019).",
            "2.1 Conceitos iniciais": "Texto de apoio.",
            "3 CONCLUSÃO": "Considerações finais do estudo.",
            "Referências": "ZANELLA, L. Metodologia. 2018.\n\nPEREIRA, Carlos. Didática ativa. 2019.",
        },
    };

    const report = runRigorousAbntChecklist(incompleteState);
    assert.ok(report.criticalCount >= 2, "Deve apontar pendências críticas (Capa, Santos sem referência, Abstract vazio)");
    assert.ok(
        report.citationCrossCheck.citationsMissingInReferences.some((c) => c.author === "SANTOS" && c.year === "2021"),
        "Deve detectar SANTOS (2021) citado no texto sem entrada correspondente em Referências"
    );
    assert.ok(
        report.citationCrossCheck.referencesUncitedInText.some((r) => r.includes("ZANELLA")),
        "Deve alertar referência listada (ZANELLA) ainda não citada no texto"
    );
    assert.ok(
        report.citationCrossCheck.longDirectQuotes.length === 1,
        "Deve detectar citação direta > 3 linhas entre aspas corridas (>210 chars)"
    );
    assert.ok(
        report.items.some((i) => i.id === "nbr6028-resumo" && i.severity === "warning"),
        "Deve alertar extensão insuficiente no Resumo (<150 palavras)"
    );
    assert.ok(
        report.items.some((i) => i.id === "nbr6023-alpha-order" && i.severity === "warning"),
        "Deve detectar Referências fora de ordem alfabética (ZANELLA antes de PEREIRA)"
    );

    const longResumo = Array.from({ length: 165 }, (_, i) => `palavra${i}`).join(" ") + ".";
    const completeState = {
        ...incompleteState,
        editorContent: {
            meta_institution: "UFRGS",
            meta_student: "Maria Silva",
            meta_title: "GAMIFICAÇÃO NO ENSINO FUNDAMENTAL",
            meta_city: "Porto Alegre",
            meta_year: "2026",
            meta_advisor: "Prof. Dr. João Souza",
            meta_nature: "Trabalho de Conclusão de Curso apresentado como requisito parcial.",
            meta_cite_name: "SILVA, Maria",
            meta_approval_date: "10 de dezembro de 2026",
            meta_board_1: "Prof. Dr. João Souza",
            "Resumo (Vernáculo)": longResumo,
            "Resumo (Vernáculo)_keywords": "Gamificação. Educação. Pedagogia.",
            "Abstract (Inglês)": longResumo,
            "Abstract (Inglês)_keywords": "Gamification. Education. Pedagogy.",
            "1 INTRODUÇÃO": "Segundo Santos (2021), a gamificação favorece o engajamento escolar.",
            "2 FUNDAMENTOS TEÓRICOS": "Conforme Pereira (2019), a didática ativa amplia resultados.",
            "2.1 Conceitos iniciais": "Complemento conceitual em sala de aula.",
            "3 CONCLUSÃO": "Conclui-se que a proposta atingiu seus objetivos.",
            "Referências": "PEREIRA, Carlos. Didática ativa. 2019.\n\nSANTOS, Ana. Gamificação escolar. 2021.",
        },
    };
    const okReport = runRigorousAbntChecklist(completeState);
    assert.equal(okReport.criticalCount, 0, `Projeto completo não deve ter críticos (recebeu ${okReport.criticalCount})`);
    assert.ok(okReport.score >= 95, `Score ABNT completo esperado >= 95%, recebeu ${okReport.score}%`);
    console.log("[PASS] 1.1: Checklist Rigoroso ABNT (cruzamento citações×referências, diretas >3 linhas, NBR 6028/14724/6023).");
}

// =========================================================================
// TESTE 1.2 — BUSCA E INCLUSÃO MANUAL NBR 6023
// =========================================================================
{
    const book = formatNbr6023Reference({
        kind: "livro",
        author: "Paulo Freire",
        title: "Pedagogia da Autonomia",
        year: "2019",
        city: "São Paulo",
        publisherOrJournal: "Paz e Terra",
    });
    assert.ok(book.reference.startsWith("FREIRE, Paulo. Pedagogia da Autonomia."), "Deve formatar sobrenome em caixa alta");
    assert.equal(book.parentheticalCall, "(FREIRE, 2019)");
    assert.equal(book.narrativeCall, "Freire (2019)");

    const leg = formatNbr6023Reference({
        kind: "legislacao",
        author: "BRASIL",
        title: "Lei nº 9.394, de 20 de dezembro de 1996 (LDB)",
        year: "1996",
        city: "Brasília",
        url: "https://www.planalto.gov.br",
    });
    assert.ok(leg.reference.includes("BRASIL.") && leg.reference.includes("Disponível em:"), "Legislação deve incluir Disponível em");

    let refText = appendReferenceToContent("", book.reference, true);
    refText = appendReferenceToContent(refText, "AUSUBEL, David. Psicologia educacional. 2003.", true);
    refText = appendReferenceToContent(refText, book.reference, true); // duplicata ignorada
    const lines = refText.split("\n\n");
    assert.equal(lines.length, 2, "Não deve duplicar referência idêntica");
    assert.ok(lines[0].startsWith("AUSUBEL"), "Ordenação alfabética A-Z deve colocar AUSUBEL antes de FREIRE");

    const sortedManual = sortAbntReferencesAlphabetically("ZANELLA, L. A.\nBARDIN, L. B.");
    assert.ok(sortedManual.startsWith("BARDIN"), "Ordenador A-Z deve reorganizar corretamente");
    console.log("[PASS] 1.2: Formatação NBR 6023 (Livro/Artigo/Site/Legislação), deduplicação e ordenação alfabética.");
}

// =========================================================================
// TESTE 1.4 — HISTÓRICO DE VERSÕES POR SEÇÃO (SNAPSHOT & RESTORE)
// =========================================================================
{
    const mockState: any = { editorContent: { "1 INTRODUÇÃO": "Versão inicial do texto." } };
    const v1 = recordSectionSnapshot(mockState, "1 INTRODUÇÃO", "Versão inicial do texto.", "Rascunho inicial");
    assert.ok(v1, "Deve criar primeiro snapshot");
    const dup = recordSectionSnapshot(mockState, "1 INTRODUÇÃO", "Versão inicial do texto.", "Duplicado");
    assert.equal(getSectionHistoryList(mockState, "1 INTRODUÇÃO").length, 1, "Não deve duplicar conteúdo idêntico consecutivo");
    assert.equal(dup?.id, v1?.id);

    mockState.editorContent["1 INTRODUÇÃO"] = "Texto alterado posteriormente com novo parágrafo.";
    recordSectionSnapshot(mockState, "1 INTRODUÇÃO", mockState.editorContent["1 INTRODUÇÃO"], "Edição 2");
    assert.equal(getSectionHistoryList(mockState, "1 INTRODUÇÃO").length, 2);

    const restored = restoreSectionSnapshot(mockState, "1 INTRODUÇÃO", v1!.id);
    assert.equal(restored.restored, true);
    assert.equal(mockState.editorContent["1 INTRODUÇÃO"], "Versão inicial do texto.");
    console.log("[PASS] 1.4: Histórico de versões por seção (snapshots sem duplicata + restauração com 1 clique).");
}

// =========================================================================
// TESTE 1.5 — CHECAGEM DE ORIGINALIDADE / SIMILARIDADE INTERNA
// =========================================================================
{
    const dupParagraph = "A metodologia ativa transforma profundamente o protagonismo estudantil nas escolas públicas brasileiras contemporâneas mediante projetos interdisciplinares integrados ao currículo escolar vigente.";
    const longUnattributed =
        "Estudos demonstram que 78% das instituições de ensino enfrentam desafios estruturais severos relacionados à formação continuada de professores e à disponibilidade de recursos pedagógicos digitais adequados para atender estudantes de diferentes perfis socioeconômicos em regiões metropolitanas e rurais conforme levantamentos recentes realizados ao longo da última década em diversos estados da federação brasileira sem exceção alguma no cenário atual.";

    const simState = {
        sumario: "1 INTRODUÇÃO\n2 CAPÍTULO UM\n2.1 Primeiro eixo\n3 CAPÍTULO DOIS\n4 CONCLUSÃO\nREFERÊNCIAS",
        editorContent: {
            "1 INTRODUÇÃO": `Introdução geral.\n\n${dupParagraph}`,
            "2.1 Primeiro eixo": `${longUnattributed}`,
            "3 CAPÍTULO DOIS": `Retomada conceitual.\n\n${dupParagraph}`,
            "4 CONCLUSÃO": "Síntese final.",
        },
    };

    const orig = analyzeInternalOriginality(simState);
    assert.ok(orig.duplicatePassages.length >= 1, "Deve detectar trecho repetido entre 1 INTRODUÇÃO e 3 CAPÍTULO DOIS");
    assert.ok(
        orig.unattributedParagraphs.some((u) => u.section === "2.1 Primeiro eixo"),
        "Deve sinalizar bloco extenso com estatística (78%) no Desenvolvimento sem atribuição de fonte"
    );
    assert.ok(orig.originalityScore < 95, "Score deve refletir repetição/ausência de fonte");
    console.log("[PASS] 1.5: Detector determinístico de similaridade interna e blocos densos sem citação.");
}

// =========================================================================
// TESTE E2E JSDOM — INTEGRAÇÃO NO EDITOR ALFA (1.1 A 1.5 · MOCK 0 TOKENS)
// =========================================================================
{
    const htmlContent = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf-8");
    const dom = new JSDOM(htmlContent, {
        url: "http://localhost:3000/",
        pretendToBeVisual: true,
    });

    (globalThis as any).window = dom.window;
    (globalThis as any).document = dom.window.document;
    (globalThis as any).localStorage = dom.window.localStorage;
    (globalThis as any).HTMLElement = dom.window.HTMLElement;
    (globalThis as any).HTMLInputElement = dom.window.HTMLInputElement;
    (globalThis as any).HTMLTextAreaElement = dom.window.HTMLTextAreaElement;
    (globalThis as any).HTMLSelectElement = dom.window.HTMLSelectElement;
    (globalThis as any).HTMLButtonElement = dom.window.HTMLButtonElement;
    dom.window.scrollTo = () => {};

    let capturedGeminiPrompt = "";
    const mockResponse = (payload: any) => ({
        ok: true,
        status: 200,
        text: async () => JSON.stringify(payload),
        json: async () => payload,
    } as any);

    (globalThis as any).fetch = async (url: string, init?: any) => {
        const u = String(url);
        if (u.includes("/api/gemini/generate")) {
            const body = JSON.parse(String(init?.body || "{}"));
            capturedGeminiPrompt = String(body.contents || "");
            return mockResponse({
                text: "A gamificação constitui estratégia pedagógica estruturada que potencializa o engajamento discente e consolida aprendizagens significativas na educação básica (AUSUBEL, 2003).",
                meta: { requestedModel: "gemini-3-flash-preview", effectiveModel: "gemini-3-flash-preview", fromServerCache: false },
            });
        }
        if (u.includes("/api/rag/search-tema-e")) {
            return mockResponse({
                ok: true,
                report: {
                    validatedWorks: [
                        {
                            workId: "w_rag_1",
                            authors: ["MORAN"],
                            year: 2018,
                            title: "Metodologias ativas para uma educação inovadora",
                            abntReferenceNbr6023: "MORAN, José. Metodologias ativas para uma educação inovadora. Porto Alegre: Penso, 2018.",
                            abstractOrExcerpt: "Metodologias ativas colocam o estudante no centro do processo formativo.",
                            normativeStatus: "VIGENTE",
                            allowedAsPrimaryBasis: true,
                        },
                    ],
                    citationCards: [
                        {
                            workId: "w_rag_1",
                            nbr10520Parenthetical: "(MORAN, 2018)",
                            nbr10520Narrative: "Moran (2018)",
                            supportingContentForTsacS: "Metodologias ativas colocam o estudante no centro do processo formativo.",
                        },
                    ],
                },
            });
        }
        return mockResponse({ ok: true });
    };

    const { App } = await import("./index.js");
    const app = new App();
    app.state.course = "Pedagogia";
    app.state.theme = "GAMIFICAÇÃO NO ENSINO FUNDAMENTAL: engajamento discente";
    app.state.sumario = "1 INTRODUÇÃO\n2 FUNDAMENTOS DA GAMIFICAÇÃO\n3 CONCLUSÃO\nREFERÊNCIAS";
    app.state.sumarioReady = true;
    app.state.structureValidated = true;
    app.state.currentSection = "1 INTRODUÇÃO";
    app.state.editorContent["1 INTRODUÇÃO"] = "Texto inicial sobre gamificação na escola pública (AUSUBEL, 2003).";
    app.state.editorContent["Referências"] = "AUSUBEL, David. Psicologia cognitiva. Lisboa: Plátano, 2003.";
    (app as any).switchView("step2");

    // Verificar barra inline de refinamento & versões (1.3 / 1.4)
    const doc = dom.window.document;
    assert.ok(doc.getElementById("ed-quality-bar"), "Barra de qualidade #ed-quality-bar deve renderizar no Editor textual");
    assert.ok(doc.getElementById("btn-ed-abnt-audit"), "Botão lateral #btn-ed-abnt-audit deve existir");
    assert.ok(doc.getElementById("btn-ed-references"), "Botão lateral #btn-ed-references deve existir");
    assert.ok(doc.getElementById("btn-ed-originality"), "Botão lateral #btn-ed-originality deve existir");

    // Acionar 1.3 (Tom Acadêmico) -> verificar Antes x Depois -> Aplicar -> Snapshot automático (1.4)
    const btnTone = doc.querySelector('[data-refine-action="academic_tone"]') as HTMLButtonElement;
    assert.ok(btnTone, "Botão Tom Acadêmico deve existir");
    btnTone.click();

    await new Promise((r) => setTimeout(r, 30));
    assert.ok(capturedGeminiPrompt.includes("Texto inicial sobre gamificação"), "Prompt de refinamento deve carregar texto original");
    const diffBox = doc.getElementById("ed-refine-diff-box");
    assert.ok(diffBox, "Painel Antes x Depois (#ed-refine-diff-box) deve aparecer após resposta da Edithe");

    const btnApply = doc.getElementById("btn-refine-apply") as HTMLButtonElement;
    assert.ok(btnApply, "Botão Aplicar Alteração deve existir");
    btnApply.click();

    assert.ok(
        app.state.editorContent["1 INTRODUÇÃO"].includes("estratégia pedagógica estruturada"),
        "Texto refinado deve ser aplicado na seção após confirmação"
    );
    assert.equal(
        getSectionHistoryList(app.state, "1 INTRODUÇÃO").length,
        1,
        "Aplicação do refinamento deve criar snapshot automático da versão anterior (1.4)"
    );

    // Restaurar versão anterior via UI (1.4)
    const btnToggleHist = doc.getElementById("btn-ed-toggle-history") as HTMLButtonElement;
    btnToggleHist.click();
    const restoreBtn = doc.querySelector(".ed-btn-restore-ver") as HTMLButtonElement;
    assert.ok(restoreBtn, "Botão Restaurar versão anterior deve existir no histórico");
    restoreBtn.click();
    assert.equal(
        app.state.editorContent["1 INTRODUÇÃO"],
        "Texto inicial sobre gamificação na escola pública (AUSUBEL, 2003).",
        "Restauração com 1 clique deve devolver o texto original"
    );

    // Acionar modal 1.2 (+ Citação / Ref.) -> Buscar no RAG -> Citar no texto
    const btnInsertRef = doc.getElementById("btn-ed-insert-ref") as HTMLButtonElement;
    btnInsertRef.click();
    const ragBtn = doc.getElementById("eq-btn-rag-search") as HTMLButtonElement;
    assert.ok(ragBtn, "Botão buscar no RAG deve aparecer no modal de Referências");
    ragBtn.click();
    await new Promise((r) => setTimeout(r, 30));

    const citeRagBtn = doc.querySelector(".eq-btn-cite-rag") as HTMLButtonElement;
    assert.ok(citeRagBtn, "Botão Citar fonte do RAG deve aparecer após busca");
    citeRagBtn.click();

    assert.ok(
        app.state.editorContent["Referências"].includes("MORAN, José"),
        "Referência encontrada no RAG deve ser adicionada à lista de Referências em A-Z"
    );
    assert.ok(
        app.state.editorContent["1 INTRODUÇÃO"].includes("(MORAN, 2018)"),
        "Chamada parentética (MORAN, 2018) deve ser inserida na seção ativa"
    );

    // Acionar modal 1.1 e 1.5 via botões laterais
    (doc.getElementById("btn-ed-abnt-audit") as HTMLButtonElement).click();
    assert.ok(doc.getElementById("eq-modal-body")?.innerHTML.includes("Conformidade ABNT"), "Modal 1.1 deve abrir com conformidade ABNT");
    (doc.getElementById("btn-ed-originality") as HTMLButtonElement).click();
    assert.ok(doc.getElementById("eq-modal-body")?.innerHTML.includes("Originalidade Interna"), "Modal 1.5 deve abrir com análise de originalidade");
    (doc.getElementById("eq-modal-close") as HTMLButtonElement).click();

    console.log("[PASS] E2E JSDOM Etapa 1: Todos os fluxos de interface 1.1 a 1.5 validados com 0 tokens reais!");
}

console.log("=== BATERIA ETAPA 1 CONCLUÍDA COM SUCESSO (100%) ===");
