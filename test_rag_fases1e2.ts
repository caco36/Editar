import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { executeUnifiedBibliographicSearch } from "./src/server/rag/AcademicSearchService.ts";
import type { RawBibliographicCandidate, ThemeOptionCandidateInput } from "./src/server/rag/RagTypes.ts";
import { ScalableRagStore } from "./src/server/rag/ScalableRagStore.ts";
import { scoreOptions11AndBuildVaultBatch } from "./src/server/rag/ThemeScoringEngine.ts";
import { Orchestrator } from "./src/services/Orchestrator.ts";
import type { NormalizedVerifiedCitationItem } from "./src/services/SearchAgent.ts";

async function runVerificationSuite() {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "editor-alfa-rag-test-"));
    const tempStoreFile = path.join(tempDir, "test_rag_store.json");

    try {
        // 1. Inicialização das 3 Gavetas e Escalabilidade para Gaveta 4+
        const store = new ScalableRagStore(tempStoreFile);
        assert.equal(store.getStatusSummary().totalDrawersRegistered, 3);

        store.registerDrawer({
            id: "jurisprudencia_tribunais",
            title: "Gaveta 4 — Jurisprudência Superior",
            description: "Acórdãos e súmulas vinculantes para expansão futura.",
        });
        assert.equal(store.getStatusSummary().totalDrawersRegistered, 4);

        // 2. Checklist Tolerância Zero (1 falso em N = descarte total) + Vigência Legal (Lei 14.133 vs Lei 8.666)
        const testCandidates: RawBibliographicCandidate[] = [
            {
                sourceApi: "LEXML_BRASIL",
                workType: "LEGISLATION_NORM",
                identifierType: "URN_LEX",
                identifierValue: "urn:lex:br:federal:lei:2021-04-01;14133",
                officialUrl: "https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14133.htm",
                title: "Lei nº 14.133, de 1º de abril de 2021 — Lei de Licitações e Contratos Administrativos",
                authors: ["BRASIL"],
                year: 2021,
                venue: "Diário Oficial da União",
                isPeerReviewed: true,
                isRetracted: false,
                citationCount: 950,
                abstractOrExcerpt:
                    "Estabelece normas gerais de licitação e contratação para as Administrações Públicas diretas, autárquicas e fundacionais da União, dos Estados, do Distrito Federal e dos Municípios, instituindo governança, planejamento e gestão de riscos nas contratações públicas.",
                registryConfirmedAllFields: true,
            },
            {
                sourceApi: "LEXML_BRASIL",
                workType: "LEGISLATION_NORM",
                identifierType: "URN_LEX",
                identifierValue: "urn:lex:br:federal:lei:1993-06-21;8666",
                officialUrl: "https://www.planalto.gov.br/ccivil_03/leis/l8666cons.htm",
                title: "Lei nº 8.666, de 21 de junho de 1993 — Antiga Lei de Licitações",
                authors: ["BRASIL"],
                year: 1993,
                venue: "Diário Oficial da União",
                isPeerReviewed: true,
                isRetracted: false,
                citationCount: 1500,
                abstractOrExcerpt:
                    "Regulamentava normas históricas para licitações e contratos da Administração Pública, posteriormente revogada pela Lei nº 14.133/2021.",
                explicitRevocationNotice: "Revogada pela Lei nº 14.133, de 2021.",
                registryConfirmedAllFields: true,
            },
            {
                sourceApi: "OPENALEX",
                workType: "JOURNAL_ARTICLE",
                identifierType: "DOI",
                identifierValue: "10.1590/0034-761220250101",
                officialUrl: "https://doi.org/10.1590/0034-761220250101",
                title: "Governança e planejamento das contratações públicas sob a Lei 14.133/2021 nos municípios",
                authors: ["SILVA, Marcos Antônio", "OLIVEIRA, Helena Costa"],
                year: 2025,
                venue: "Revista de Administração Pública",
                isPeerReviewed: true,
                isRetracted: false,
                citationCount: 18,
                abstractOrExcerpt:
                    "Analisa a implementação da governança, do estudo técnico preliminar e da matriz de gestão de riscos nas licitações municipais regidas pela Lei 14.133/2021, demonstrando ganhos de eficiência e transparência.",
                verbatimQuote:
                    "O estudo técnico preliminar e a matriz de riscos constituem o núcleo preventivo da governança contratual na Lei 14.133/2021.",
                verbatimPageLocator: "p. 14",
                registryConfirmedAllFields: true,
            },
            {
                sourceApi: "CROSSREF",
                workType: "BOOK_OR_CHAPTER",
                identifierType: "DOI",
                identifierValue: "10.1590/classico-governanca-2010",
                officialUrl: "https://doi.org/10.1590/classico-governanca-2010",
                title: "Teoria institucional da eficiência e transparência na administração pública contemporânea",
                authors: ["PEREIRA, Luiz Carlos"],
                year: 2010,
                venue: "Editora FGV",
                isPeerReviewed: true,
                isRetracted: false,
                citationCount: 320,
                abstractOrExcerpt:
                    "Obra clássica sobre eficiência administrativa, mecanismos de transparência, controle institucional e prevenção de falhas em contratações governamentais.",
                registryConfirmedAllFields: true,
            },
            {
                sourceApi: "CROSSREF",
                workType: "JOURNAL_ARTICLE",
                identifierType: "DOI",
                identifierValue: "10.1590/quimera-2024-999",
                officialUrl: "https://doi.org/10.1590/quimera-2024-999",
                title: "Artigo aparentemente real sobre licitações digitais",
                authors: ["SOUZA, Roberto"],
                year: 2024,
                venue: "Revista Jurídica Nacional",
                isPeerReviewed: true,
                isRetracted: false,
                citationCount: 10,
                abstractOrExcerpt:
                    "Resumo aparentemente completo, mas com divergência detectada no cruzamento oficial de autoria/ano.",
                registryConfirmedAllFields: false,
            },
            {
                sourceApi: "OPENALEX",
                workType: "JOURNAL_ARTICLE",
                identifierType: "DOI",
                identifierValue: "10.1000/retracted-2023-001",
                officialUrl: "https://doi.org/10.1000/retracted-2023-001",
                title: "Fraude em métricas de compras governamentais",
                authors: ["MENDES, Carlos"],
                year: 2023,
                venue: "Journal of Public Procurement",
                isPeerReviewed: true,
                isRetracted: true,
                citationCount: 45,
                abstractOrExcerpt:
                    "Estudo posteriormente retratado por inconsistência grave nos dados empíricos coletados nos pregões eletrônicos.",
                registryConfirmedAllFields: true,
            },
        ];

        const searchReport = await executeUnifiedBibliographicSearch({
            temaE: "GOVERNANÇA NAS LICITAÇÕES PÚBLICAS: gestão de riscos e transparência na Lei 14.133/2021",
            course: "Direito",
            ragStore: store,
            injectedCandidatesForTest: testCandidates,
        });

        assert.equal(searchReport.approvedNewWorksCount, 4);
        assert.equal(searchReport.discardedZeroToleranceCount, 2);

        // 3. Escore das 11 opções + Cofre RAG (Gaveta 3)
        const temaE: ThemeOptionCandidateInput = {
            optionId: "TEMA-E",
            isMatrixTemaE: true,
            title: "GOVERNANÇA NAS LICITAÇÕES PÚBLICAS: gestão de riscos e transparência na Lei 14.133/2021",
            problem: "Como a governança e a gestão de riscos fortalecem a transparência nas licitações sob a Lei 14.133/2021?",
            generalObjective: "Analisar a governança, a gestão de riscos e a transparência nas licitações públicas regidas pela Lei 14.133/2021.",
            specificObjectives: [
                "Examinar as normas gerais de governança e planejamento na Lei 14.133/2021",
                "Avaliar o estudo técnico preliminar e a matriz de gestão de riscos nas contratações municipais",
                "Investigar os mecanismos de eficiência institucional e transparência na administração pública",
            ],
        };

        const childThemes10: ThemeOptionCandidateInput[] = Array.from({ length: 10 }, (_, idx) => ({
            optionId: `OPT-${String(idx + 1).padStart(2, "0")}`,
            isMatrixTemaE: false,
            title: `CONTRATAÇÕES PÚBLICAS E CONTROLE INSTITUCIONAL: recorte derivado número ${idx + 1}`,
            problem: "Qual o impacto nas contratações públicas?",
            generalObjective: "Analisar o recorte derivado nas contratações públicas.",
            specificObjectives: [
                "Verificar o planejamento nas licitações públicas",
                "Identificar práticas de transparência na administração",
                "Mapear indicadores setoriais específicos",
            ],
        }));

        const vaultBatch = scoreOptions11AndBuildVaultBatch({
            course: "Direito",
            temaE,
            childThemes10,
            validatedWorks: searchReport.validatedWorks,
            citationCards: searchReport.citationCards,
        });

        assert.equal(vaultBatch.options11.length, 11);
        store.saveThemesVaultBatch(vaultBatch);
        const confirmedVault = store.confirmStudentThemeSelection(vaultBatch.vaultBatchId, "TEMA-E");
        assert.equal(
            confirmedVault.options11.filter((o) => o.selectionStatus === "SAVED_FOR_FUTURE_WORKS").length,
            10
        );

        // 4. Alocação Real no Orquestrador para o Sumário e o "S" do TSAC (Etapa 3.4)
        const workById = new Map(searchReport.validatedWorks.map((w) => [w.workId, w]));
        const normalizedCitations: NormalizedVerifiedCitationItem[] = searchReport.citationCards.map((c) => {
            const w = workById.get(c.workId)!;
            return {
                id: c.citationId,
                workId: c.workId,
                citationId: c.citationId,
                text: c.supportingContentForTsacS,
                author: w.authors[0],
                year: c.year,
                page: c.pageLocator,
                type: c.citationKind.toLowerCase(),
                citationKind: c.citationKind,
                nbr10520Parenthetical: c.nbr10520Parenthetical,
                nbr10520Narrative: c.nbr10520Narrative,
                abntReferenceNbr6023: w.abntReferenceNbr6023,
                officialUrl: w.officialUrl,
                normativeStatus: c.normativeStatus,
                allowedInTsacSAsPrimaryBasis: c.allowedInTsacSAsPrimaryBasis,
                usageGuidance: c.usageGuidance,
                keywords: c.keywords,
            };
        });

        const sampleSumario = [
            "1 INTRODUÇÃO",
            "2 GOVERNANÇA E PLANEJAMENTO: normas gerais na lei 14.133/2021",
            "2.1 TRANSIÇÃO LEGISLATIVA: histórico das licitações e contratos",
            "3 MATRIZ DE GESTÃO DE RISCOS: estudo técnico preliminar nos municípios",
            "4 EFICIÊNCIA E TRANSPARÊNCIA: controle institucional na administração pública",
            "5 CONCLUSÃO",
            "REFERÊNCIAS",
        ].join("\n");

        const orchestrator = new Orchestrator();
        const alloc = await orchestrator.allocateCitations(sampleSumario, normalizedCitations);

        assert.equal(Object.keys(alloc.sectionsAllocation).length, 4, "As 4 seções de Desenvolvimento devem receber alocação");
        assert.equal(alloc.allocatedPrimaryCount, 3, "Apenas as 3 fontes vigentes/primárias contam como base primária");
        assert.equal(alloc.comparativeRestrictedCount, 1, "A Lei 8.666/93 fica isolada como fonte comparativa restrita");

        for (const slot of Object.values(alloc.sectionsAllocation)) {
            assert.ok(slot.primaryCitationsForTsacS.length >= 1, `Seção '${slot.sectionKey}' deve ter citação primária pronta para o 'S' do TSAC`);
            for (const prim of slot.primaryCitationsForTsacS) {
                assert.notEqual(
                    prim.normativeStatus,
                    "COMPARATIVE_ONLY_OUTDATED",
                    "Nenhuma lei revogada pode entrar como citação primária do 'S' do TSAC"
                );
            }
        }

        assert.ok(alloc.abntReferencesNbr6023.length >= 3, "Deve consolidar as referências ABNT NBR 6023");

        console.log("SUCESSO PONTA A PONTA (ETAPAS 1 A 4): RAG Escalável, Tolerância Zero, Vigência Legal, 11 Opções Pontuadas e Alocação TSAC 100% aprovados!");
    } finally {
        fs.rmSync(tempDir, { recursive: true, force: true });
    }
}

runVerificationSuite().catch((err) => {
    console.error("FALHA NOS TESTES:", err);
    process.exit(1);
});
