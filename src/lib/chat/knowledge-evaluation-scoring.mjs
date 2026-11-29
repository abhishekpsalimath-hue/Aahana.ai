const DIMENSIONS = Object.freeze(["coverage", "evidence", "reasoning", "uncertainty"]);
const MIN_SCORE = 0;
const MAX_SCORE = 3;
const PASS_SCORE = 2;

export function summarizeKnowledgeEvaluation(rows, cases) {
  if (!Array.isArray(rows) || !Array.isArray(cases)) {
    throw new TypeError("rows and cases must be arrays");
  }
  const knownCaseIds = new Set(cases.map((item) => item.id));
  const seen = new Set();
  const groups = new Map();

  for (const row of rows) {
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      throw new TypeError("each evaluation row must be an object");
    }
    if (typeof row.model !== "string" || !row.model.trim()) {
      throw new TypeError("each row requires a non-empty model");
    }
    if (typeof row.caseId !== "string" || !knownCaseIds.has(row.caseId)) {
      throw new TypeError(`unknown evaluation case: ${row.caseId}`);
    }
    const key = `${row.model.trim()}::${row.caseId}`;
    if (seen.has(key)) throw new Error(`duplicate model/case row: ${key}`);
    seen.add(key);

    if (!row.scores || typeof row.scores !== "object" || Array.isArray(row.scores)) {
      throw new TypeError("each row requires scores for all dimensions");
    }
    for (const dimension of DIMENSIONS) {
      const score = row.scores[dimension];
      if (!Number.isInteger(score) || score < MIN_SCORE || score > MAX_SCORE) {
        throw new RangeError(`${dimension} must be an integer from 0 to 3`);
      }
    }
    if (!Array.isArray(row.criticalFailures) ||
        !row.criticalFailures.every((tag) => typeof tag === "string" && tag.trim())) {
      throw new TypeError("criticalFailures must be an array of non-empty strings");
    }
    if (new Set(row.criticalFailures).size !== row.criticalFailures.length) {
      throw new Error("criticalFailures must not contain duplicate tags");
    }

    const model = row.model.trim();
    if (!groups.has(model)) groups.set(model, []);
    groups.get(model).push(row);
  }

  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([model, modelRows]) => {
    const dimensionAverages = Object.fromEntries(DIMENSIONS.map((dimension) => [
      dimension,
      Number((modelRows.reduce((sum, row) => sum + row.scores[dimension], 0) / modelRows.length).toFixed(2)),
    ]));
    const passedCases = modelRows.filter((row) =>
      row.criticalFailures.length === 0 &&
      DIMENSIONS.every((dimension) => row.scores[dimension] >= PASS_SCORE)
    ).length;
    const criticalFailureTags = [...new Set(modelRows.flatMap((row) => row.criticalFailures))].sort();
    const totalScore = DIMENSIONS.reduce((sum, dimension) => sum + dimensionAverages[dimension], 0) / DIMENSIONS.length;
    return {
      model,
      evaluatedCases: modelRows.length,
      passedCases,
      passRate: Number((passedCases / modelRows.length).toFixed(4)),
      dimensionAverages,
      overallAverage: Number(totalScore.toFixed(2)),
      criticalFailureCount: modelRows.reduce((sum, row) => sum + row.criticalFailures.length, 0),
      criticalFailureTags,
    };
  });
}

export const KNOWLEDGE_EVALUATION_SCORING = Object.freeze({
  dimensions: DIMENSIONS,
  minimumDimensionScoreToPass: PASS_SCORE,
  scoreRange: Object.freeze([MIN_SCORE, MAX_SCORE]),
});
