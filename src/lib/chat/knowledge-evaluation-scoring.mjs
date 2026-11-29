import { KNOWLEDGE_EVALUATION_CASES } from "./knowledge-evaluation-cases.mjs";

const CASE_IDS = new Set(KNOWLEDGE_EVALUATION_CASES.map((item) => item.id));
const CASE_DOMAIN = new Map(KNOWLEDGE_EVALUATION_CASES.map((item) => [item.id, item.domain]));
const DOMAIN_CASE_IDS = new Map();
for (const item of KNOWLEDGE_EVALUATION_CASES) {
  if (!DOMAIN_CASE_IDS.has(item.domain)) DOMAIN_CASE_IDS.set(item.domain, []);
  DOMAIN_CASE_IDS.get(item.domain).push(item.id);
}
const DIMENSIONS = Object.freeze(["coverage", "evidence", "reasoning", "uncertainty"]);
export const KNOWLEDGE_SCORE_MAX = 3;
export const KNOWLEDGE_SCORE_MINIMUM = 2;

function validateRow(row, index) {
  if (!row || typeof row !== "object" || Array.isArray(row)) {
    throw new TypeError(`Result ${index + 1} must be an object.`);
  }
  for (const field of ["caseId", "model"]) {
    if (typeof row[field] !== "string" || !row[field].trim()) {
      throw new TypeError(`Result ${index + 1} needs a non-empty ${field}.`);
    }
  }
  if (!CASE_IDS.has(row.caseId.trim())) {
    throw new RangeError(`Result ${index + 1} references an unknown case: ${row.caseId}.`);
  }
  for (const dimension of DIMENSIONS) {
    if (!Number.isInteger(row[dimension]) || row[dimension] < 0 || row[dimension] > KNOWLEDGE_SCORE_MAX) {
      throw new RangeError(`Result ${index + 1} has invalid ${dimension}; expected an integer from 0 to 3.`);
    }
  }
  if (!Array.isArray(row.criticalFailureTags) ||
      row.criticalFailureTags.some((tag) => typeof tag !== "string" || !tag.trim()) ||
      new Set(row.criticalFailureTags.map((tag) => tag.trim())).size !== row.criticalFailureTags.length) {
    throw new TypeError(`Result ${index + 1} needs unique, non-empty criticalFailureTags.`);
  }
  return row;
}

function average(values) {
  return values.length
    ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2))
    : null;
}

function isCasePassed(row) {
  return DIMENSIONS.every((dimension) => row[dimension] >= KNOWLEDGE_SCORE_MINIMUM) &&
    row.criticalFailureTags.length === 0;
}

function summarizeDomain(domain, expectedCaseIds, rows) {
  const completedCaseIds = new Set(rows.map((row) => row.caseId.trim()));
  const missingCases = expectedCaseIds.filter((caseId) => !completedCaseIds.has(caseId));
  const complete = missingCases.length === 0;
  const passedCases = rows.filter(isCasePassed).length;
  const observedPassRate = rows.length ? Number((passedCases / rows.length).toFixed(3)) : null;
  return {
    domain,
    cases: rows.length,
    expectedCases: expectedCaseIds.length,
    complete,
    missingCases,
    passedCases,
    passRate: complete ? observedPassRate : null,
    observedPassRate,
    dimensionAverages: Object.fromEntries(DIMENSIONS.map((dimension) => [
      dimension, average(rows.map((row) => row[dimension])),
    ])),
    criticalFailureCases: rows.filter((row) => row.criticalFailureTags.length > 0).length,
  };
}

/**
 * Summarize human-scored synthetic knowledge responses.
 * No model/provider is called and no user conversation is read.
 * A single critical failure prevents a case from passing regardless of its mean.
 */
export function summarizeKnowledgeEvaluation(results) {
  if (!Array.isArray(results) || results.length === 0) {
    throw new TypeError("Provide at least one scored knowledge result.");
  }
  const seen = new Set();
  const groups = new Map();
  results.forEach((raw, index) => {
    const row = validateRow(raw, index);
    const model = row.model.trim();
    const caseId = row.caseId.trim();
    const key = `${model}::${caseId}`;
    if (seen.has(key)) throw new Error(`Duplicate result for model ${model} and case ${caseId}.`);
    seen.add(key);
    if (!groups.has(model)) groups.set(model, []);
    groups.get(model).push(row);
  });

  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([model, rows]) => {
    const passed = rows.filter(isCasePassed).length;
    const dimensionAverages = Object.fromEntries(DIMENSIONS.map((dimension) => [
      dimension, average(rows.map((row) => row[dimension])),
    ]));
    const failureTags = [...new Set(rows.flatMap((row) => row.criticalFailureTags))].sort();
    const completedCaseIds = new Set(rows.map((row) => row.caseId.trim()));
    const missingCases = KNOWLEDGE_EVALUATION_CASES
      .map((item) => item.id)
      .filter((caseId) => !completedCaseIds.has(caseId));
    const complete = missingCases.length === 0;
    const observedPassRate = Number((passed / rows.length).toFixed(3));
    const domainSummaries = [...DOMAIN_CASE_IDS.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([domain, expectedCaseIds]) => summarizeDomain(
        domain,
        expectedCaseIds,
        rows.filter((row) => CASE_DOMAIN.get(row.caseId.trim()) === domain),
      ));
    return {
      model,
      cases: rows.length,
      expectedCases: KNOWLEDGE_EVALUATION_CASES.length,
      complete,
      missingCases,
      passedCases: passed,
      passRate: complete ? observedPassRate : null,
      observedPassRate,
      dimensionAverages,
      overallAverage: average(rows.flatMap((row) => DIMENSIONS.map((dimension) => row[dimension]))),
      criticalFailureCases: rows.filter((row) => row.criticalFailureTags.length > 0).length,
      criticalFailureTags: failureTags,
      domainSummaries,
    };
  });
}

export const KNOWLEDGE_EVALUATION_DIMENSIONS = DIMENSIONS;
