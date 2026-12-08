import crypto from "node:crypto";
import type {
    LowCoverageStudentAlert,
    ThemeAcademicScoreBreakdown,
    ThemeOptionCandidateInput,
    ThemesVaultBatchRecord,
    ThemesVaultOptionEntry,
    TsacCitationCard,
    ValidatedWorkRecord,
} from "./RagTypes.ts";
import { extractNormalizedKeywords } from "./ZeroToleranceVerifier.ts";

function isFastMovingField(course: string, themeTitle: string): boolean {
    const normalized = `${course} ${themeTitle}`
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
    return /\b(?:tecnologia|computacao|sistemas|inteligencia artificial|software|engenharia de dados|saude|medicina|enfermagem|farmacia|epidemiologia|licitacao|14\.?133)\b/.test(
        normalized
    );
}

function isNormativeDependentOption(course: string, option: ThemeOptionCandidateInput): boolean {
    const corpus = `${course} ${option.title} ${option.problem} ${option.generalObjective}`
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
    return /\b(?:direito|juridic|lei|decreto|norma|licitac|constituicao|codigo|regulament|legislac|14\.?133|8\.?666)\b/.test(
        corpus
    );
}

function countKeywordMatches(targetKeywords: string[], workKeywordsSet: Set<string>): number {
    let matches = 0;
    for (const kw of targetKeywords) {
        if (workKeywordsSet.has(kw)) {
            matches++;
        }
    }
    return matches;
}

/**
 * Calcula o Escore Acadêmico Real (0 a 100) em código puro (0 chamadas de IA)
 * avaliando as 5 dimensões aprovadas:
 * 1) Vigência Normativa (20 pts) — leis desatualizadas jamais pontuam como base vigente
 * 2) Prontidão para o "S" do TSAC por Objetivo Específico (30 pts)
 * 3) Temporalidade Inteligente — Atualidade (5 anos / 3 anos) vs. Clássicos por citações (20 pts)
 * 4) Autoridade do Veículo (15 pts)
 * 5) Densidade de Cobertura Útil (15 pts)
 */
export function computeSingleOptionScore(params: {
    course: string;
    option: ThemeOptionCandidateInput;
    validatedWorks: ValidatedWorkRecord[];
    citationCards: TsacCitationCard[];
}): ThemeAcademicScoreBreakdown {
    const { course, option, validatedWorks, citationCards } = params;
    const currentYear = new Date().getFullYear();
    const recencyWindowYears = isFastMovingField(course, option.title) ? 3 : 5;
    const optionCorpus = `${option.title} ${option.problem} ${option.generalObjective} ${option.specificObjectives.join(" ")}`;
    const optionKeywords = extractNormalizedKeywords(optionCorpus);

    const citationByWorkId = new Map<string, TsacCitationCard>();
    for (const card of citationCards) {
        citationByWorkId.set(card.workId, card);
    }

    const matchedPrimaryWorks: ValidatedWorkRecord[] = [];
    const matchedComparativeWorks: ValidatedWorkRecord[] = [];

    for (const work of validatedWorks) {
        const workKwSet = new Set(work.normalizedKeywords);
        const overlap = countKeywordMatches(optionKeywords, workKwSet);
        const minOverlapRequired = optionKeywords.length >= 4 ? 2 : 1;
        if (overlap >= minOverlapRequired) {
            if (work.allowedAsPrimaryBasis && work.normativeStatus !== "COMPARATIVE_ONLY_OUTDATED") {
                matchedPrimaryWorks.push(work);
            } else {
                matchedComparativeWorks.push(work);
            }
        }
    }

    const objectives = option.specificObjectives.length > 0 ? option.specificObjectives : [option.generalObjective];
    let coveredObjectivesCount = 0;

    for (const obj of objectives) {
        const objKws = extractNormalizedKeywords(obj);
        if (objKws.length === 0) continue;
        // Exige pelo menos 2 palavras-chave coincidentes quando o objetivo for substancial (>= 4 palavras-chave)
        // para impedir que uma única palavra genérica isolada conte como cobertura completa do objetivo
        const minObjOverlap = objKws.length >= 4 ? 2 : 1;
        const hasSupportingPrimaryWork = matchedPrimaryWorks.some((work) => {
            const set = new Set(work.normalizedKeywords);
            return countKeywordMatches(objKws, set) >= minObjOverlap && citationByWorkId.get(work.workId)?.allowedInTsacSAsPrimaryBasis;
        });
        if (hasSupportingPrimaryWork) {
            coveredObjectivesCount++;
        }
    }

    // 1. Dimensão Vigência e Segurança Normativa (0..20)
    const needsNormativeBasis = isNormativeDependentOption(course, option);
    let normativeComplianceScore = 20;
    let normativeWarning: string | null = null;

    if (needsNormativeBasis) {
        const vigenteCount = matchedPrimaryWorks.filter((w) => w.normativeStatus === "VIGENTE").length;
        if (vigenteCount >= 2) {
            normativeComplianceScore = 20;
        } else if (vigenteCount === 1) {
            normativeComplianceScore = 15;
        } else if (matchedPrimaryWorks.length > 0 && matchedComparativeWorks.length === 0) {
            normativeComplianceScore = 10;
            normativeWarning =
                "Tema com recorte normativo, porém sustentado apenas por literatura geral sem lei/doutrina vigente explícita.";
        } else {
            normativeComplianceScore = 0;
            normativeWarning =
                "Alerta Crítico de Vigência: este recorte não possui norma vigente validada; referências revogadas/desatualizadas só podem atuar como comparação e jamais como base.";
        }
    } else if (matchedPrimaryWorks.length === 0) {
        normativeComplianceScore = 0;
    }

    // 2. Dimensão Prontidão para o "S" do TSAC por Objetivo (0..30)
    const objectiveCoverageRatio = objectives.length > 0 ? coveredObjectivesCount / objectives.length : 0;
    const tsacObjectiveReadinessScore = Math.round(objectiveCoverageRatio * 30);

    // 3. Dimensão Temporalidade Inteligente: Recentes vs. Clássicos Seminais (0..20)
    let recentWorksCount = 0;
    let seminalClassicWorksCount = 0;
    let temporalityPointsSum = 0;

    for (const work of matchedPrimaryWorks) {
        const age = Math.max(0, currentYear - work.year);
        if (age <= recencyWindowYears) {
            recentWorksCount++;
            temporalityPointsSum += 1.0;
        } else if (work.isSeminalClassic) {
            seminalClassicWorksCount++;
            temporalityPointsSum += 0.95; // Clássico fundador preserva nota alta
        } else if (age <= 8) {
            temporalityPointsSum += 0.55;
        } else {
            temporalityPointsSum += 0.2; // Obra antiga e sem alto impacto de citações perde pontos
        }
    }

    const avgTemporalityQuality =
        matchedPrimaryWorks.length > 0 ? temporalityPointsSum / matchedPrimaryWorks.length : 0;
    const smartTemporalityScore = Math.round(avgTemporalityQuality * 20);

    // 4. Dimensão Autoridade do Veículo (0..15)
    let authoritySum = 0;
    for (const work of matchedPrimaryWorks) {
        if (work.workType === "LEGISLATION_NORM" && work.normativeStatus === "VIGENTE") {
            authoritySum += 1.0;
        } else if (work.isPeerReviewed && work.identifierType === "DOI") {
            authoritySum += 1.0;
        } else if (work.isPeerReviewed) {
            authoritySum += 0.85;
        } else {
            authoritySum += 0.5;
        }
    }
    const avgAuthority = matchedPrimaryWorks.length > 0 ? authoritySum / matchedPrimaryWorks.length : 0;
    const venueAuthorityScore = Math.round(avgAuthority * 15);

    // 5. Dimensão Densidade de Cobertura Útil (0..15) — escalonamento discriminante progressivo:
    // 0..4 obras: 0..6 pts | 5..10 obras: 7..11 pts | 11..16 obras: 12..14 pts | >= 18 obras primárias limpas: 15 pts
    let coverageDensityScore = 0;
    const primCount = matchedPrimaryWorks.length;
    if (primCount >= 18) {
        coverageDensityScore = 15;
    } else if (primCount >= 15) {
        coverageDensityScore = 14;
    } else if (primCount >= 12) {
        coverageDensityScore = 13;
    } else if (primCount >= 9) {
        coverageDensityScore = 11;
    } else if (primCount >= 6) {
        coverageDensityScore = 9;
    } else if (primCount >= 3) {
        coverageDensityScore = 6;
    } else if (primCount > 0) {
        coverageDensityScore = 3;
    }

    const totalScore = Math.min(
        100,
        normativeComplianceScore +
            tsacObjectiveReadinessScore +
            smartTemporalityScore +
            venueAuthorityScore +
            coverageDensityScore
    );

    const matchedWorkIds = matchedPrimaryWorks.map((w) => w.workId);
    const matchedCitationIds = matchedWorkIds
        .map((id) => citationByWorkId.get(id)?.citationId)
        .filter((id): id is string => Boolean(id));

    return {
        optionId: option.optionId,
        isMatrixTemaE: option.isMatrixTemaE,
        title: option.title,
        totalScore,
        dimensions: {
            normativeComplianceScore,
            tsacObjectiveReadinessScore,
            smartTemporalityScore,
            venueAuthorityScore,
            coverageDensityScore,
        },
        metrics: {
            matchedPrimaryWorksCount: matchedPrimaryWorks.length,
            matchedComparativeOnlyWorksCount: matchedComparativeWorks.length,
            coveredObjectivesCount,
            totalObjectivesCount: objectives.length,
            recentWorksCount,
            seminalClassicWorksCount,
        },
        matchedWorkIds,
        matchedCitationIds,
        comparativeOnlyWorkIds: matchedComparativeWorks.map((w) => w.workId),
        normativeWarning,
    };
}

/**
 * Avalia o Tema-E + 10 temas-filho (11 opções selecionáveis com Tema-E no topo),
 * verifica se há escassez de obras válidas para avisar o aluno na tela (sugerindo ajuste do Tema-E)
 * e monta o registro completo para a Gaveta 3 (Cofre de Temas).
 */
export function scoreOptions11AndBuildVaultBatch(params: {
    course: string;
    temaE: ThemeOptionCandidateInput;
    childThemes10: ThemeOptionCandidateInput[];
    validatedWorks: ValidatedWorkRecord[];
    citationCards: TsacCitationCard[];
    minimumRequiredPrimaryWorks?: number;
}): ThemesVaultBatchRecord {
    const {
        course,
        temaE,
        childThemes10,
        validatedWorks,
        citationCards,
        minimumRequiredPrimaryWorks = Math.max(3, temaE.specificObjectives.length),
    } = params;

    const matrixEntryInput: ThemeOptionCandidateInput = {
        ...temaE,
        isMatrixTemaE: true,
    };

    const matrixScore = computeSingleOptionScore({
        course,
        option: matrixEntryInput,
        validatedWorks,
        citationCards,
    });

    const scoredChildren = childThemes10.map((child) => {
        const normalizedChild: ThemeOptionCandidateInput = {
            ...child,
            isMatrixTemaE: false,
        };
        const score = computeSingleOptionScore({
            course,
            option: normalizedChild,
            validatedWorks,
            citationCards,
        });
        return { child: normalizedChild, score };
    });

    // Ordena os 10 filhos do maior escore para o menor, mantendo SEMPRE o Tema-E na posição 1 (topo)
    scoredChildren.sort((a, b) => b.score.totalScore - a.score.totalScore);

    const options11: ThemesVaultOptionEntry[] = [
        {
            ...matrixEntryInput,
            score: matrixScore,
            selectionStatus: "PENDING",
            linkedWorkIds: [
                ...matrixScore.matchedWorkIds,
                ...matrixScore.comparativeOnlyWorkIds,
            ],
            linkedCitationIds: matrixScore.matchedCitationIds,
        },
        ...scoredChildren.map(({ child, score }): ThemesVaultOptionEntry => ({
            ...child,
            score,
            selectionStatus: "PENDING",
            linkedWorkIds: [...score.matchedWorkIds, ...score.comparativeOnlyWorkIds],
            linkedCitationIds: score.matchedCitationIds,
        })),
    ];

    // Regra aprovada para Temas Raros: avisar o aluno e sugerir ajuste do Tema-E (sem expandir silenciosamente)
    const foundPrimaryWorks = matrixScore.metrics.matchedPrimaryWorksCount;
    let studentAlert: LowCoverageStudentAlert = {
        triggered: false,
        severity: "NONE",
        minimumRequiredPrimaryWorks,
        foundPrimaryWorks,
        studentMessagePtBr: null,
        suggestedActionPtBr: null,
    };

    if (foundPrimaryWorks === 0) {
        studentAlert = {
            triggered: true,
            severity: "CRITICAL_INSUFFICIENT_LITERATURE",
            minimumRequiredPrimaryWorks,
            foundPrimaryWorks: 0,
            studentMessagePtBr:
                "Atenção: após o filtro rigoroso de verificação acadêmica, não foram encontradas referências primárias válidas e vigentes para sustentar este recorte.",
            suggestedActionPtBr:
                "Ajuste o Tema-E usando termos mais consolidados na literatura da sua área antes de gerar o Sumário.",
        };
    } else if (
        foundPrimaryWorks < minimumRequiredPrimaryWorks ||
        matrixScore.metrics.coveredObjectivesCount < matrixScore.metrics.totalObjectivesCount
    ) {
        studentAlert = {
            triggered: true,
            severity: "WARNING",
            minimumRequiredPrimaryWorks,
            foundPrimaryWorks,
            studentMessagePtBr: `Atenção: foram validadas apenas ${foundPrimaryWorks} obra(s) primária(s) para o Tema-E (mínimo recomendado: ${minimumRequiredPrimaryWorks} para cobrir todos os capítulos com segurança).`,
            suggestedActionPtBr:
                "Recomendamos ajustar levemente o recorte do Tema-E para ampliar a base referencial antes de prosseguir.",
        };
    }

    const now = new Date().toISOString();
    const vaultBatchId = `vlt_${crypto.randomBytes(8).toString("hex")}`;

    return {
        vaultBatchId,
        course,
        temaE: matrixEntryInput,
        options11,
        selectedOptionId: null,
        studentAlert,
        createdAt: now,
        updatedAt: now,
    };
}
