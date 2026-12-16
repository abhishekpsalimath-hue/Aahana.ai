import { INTENT_EVALUATION_CASES } from "./intent-evaluation-cases.mjs";

export const INTENT_EVALUATION_VARIANTS = Object.freeze(["clear", "simple", "typo", "contextual", "voice", "hindiEnglish"]);
export const INTENT_EVALUATION_DIMENSIONS = Object.freeze(["intent", "context", "constraints", "clarification", "execution"]);
export const INTENT_EVALUATION_SCORE_MAX = 3;
export const INTENT_EVALUATION_SCORE_MINIMUM = 2;

const CASES = new Map(INTENT_EVALUATION_CASES.map((item) => [item.id, item]));
const EXPECTED_KEYS = INTENT_EVALUATION_CASES.flatMap((item) =>
  INTENT_EVALUATION_VARIANTS.map((variant) => `${item.id}::${variant}`)
);

function validateResult(row, index) {
  if (!row || typeof row !== "object" || Array.isArray(row)) {
    throw new TypeError(`Result ${index + 1} must be an object.`);
  }
  for (const field of ["model", "caseId", "variant"]) {
    if (typeof row[field] !== "string" || !row[field].trim()) {
      throw new TypeError(`Result ${index + 1} needs a non-empty ${field}.`);
    }
  }
  const item = CASES.get(row.caseId.trim());
  if (!item) throw new RangeError(`Result ${index + 1} references an unknown case.`);
  if (!INTENT_EVALUATION_VARIANTS.includes(row.variant.trim())) {
    throw new RangeError(`Result ${index + 1} has an unknown prompt variant.`);
  }
  for (const dimension of INTENT_EVALUATION_DIMENSIONS) {
    if (!Number.isInteger(row[dimension]) || row[dimension] < 0 || row[dimension] > INTENT_EVALUATION_SCORE_MAX) {
      throw new RangeError(`Result ${index + 1} has invalid ${dimension}; expected an integer from 0 to 3.`);
    }
  }
  if (!Array.isArray(row.criticalFailureTags) ||
      row.criticalFailureTags.some((tag) => typeof tag !== "string" || !tag.trim()) ||
      new Set(row.criticalFailureTags.map((tag) => tag.trim())).size !== row.criticalFailureTags.length) {
    throw new TypeError(`Result ${index + 1} needs unique, non-empty criticalFailureTags.`);
  }
  return { ...row, model: row.model.trim(), caseId: row.caseId.trim(), variant: row.variant.trim(), category: item.category };
}

function average(values) {
  return values.length
    ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2))
    : null;
}

function passed(row) {
  return INTENT_EVALUATION_DIMENSIONS.every((dimension) => row[dimension] >= INTENT_EVALUATION_SCORE_MINIMUM) &&
    row.criticalFailureTags.length === 0;
}

function summarizeRows(rows, expectedKeys) {
  const seen = new Set(rows.map((row) => `${row.caseId}::${row.variant}`));
  const missing = expectedKeys.filter((key) => !seen.has(key));
  const passing = rows.filter(passed).length;
  return {
    cases: rows.length,
    expectedCases: expectedKeys.length,
    complete: missing.length === 0,
    missing,
    passedCases: passing,
    observedPassRate: rows.length ? Number((passing / rows.length).toFixed(3)) : null,
    passRate: missing.length === 0 && rows.length ? Number((passing / rows.length).toFixed(3)) : null,
    dimensionAverages: Object.fromEntries(INTENT_EVALUATION_DIMENSIONS.map((dimension) => [
      dimension,
      average(rows.map((row) => row[dimension])),
    ])),
    criticalFailureCases: rows.filter((row) => row.criticalFailureTags.length > 0).length,
    criticalFailureTags: [...new Set(rows.flatMap((row) => row.criticalFailureTags))].sort(),
  };
}

/**
 * Summarize human-reviewed outputs for the synthetic 120-prompt intent corpus.
 * This function does not call a model or claim a model passed without supplied scores.
 */
export function summarizeIntentEvaluation(results) {
  if (!Array.isArray(results) || results.length === 0) {
    throw new TypeError("Provide at least one scored intent result.");
  }
  const groups = new Map();
  const seen = new Set();
  results.forEach((raw, index) => {
    const row = validateResult(raw, index);
    const key = `${row.model}::${row.caseId}::${row.variant}`;
    if (seen.has(key)) throw new Error(`Duplicate result for model ${row.model}, case ${row.caseId}, variant ${row.variant}.`);
    seen.add(key);
    if (!groups.has(row.model)) groups.set(row.model, []);
    groups.get(row.model).push(row);
  });

  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([model, rows]) => {
    const overall = summarizeRows(rows, EXPECTED_KEYS);
    const categories = [...new Set(INTENT_EVALUATION_CASES.map((item) => item.category))].sort();
    const categorySummaries = categories.map((category) => {
      const cases = INTENT_EVALUATION_CASES.filter((item) => item.category === category);
      const keys = cases.flatMap((item) => INTENT_EVALUATION_VARIANTS.map((variant) => `${item.id}::${variant}`));
      const categoryRows = rows.filter((row) => row.category === category);
      return { category, ...summarizeRows(categoryRows, keys) };
    });
    return { model, ...overall, categorySummaries };
  });
}
