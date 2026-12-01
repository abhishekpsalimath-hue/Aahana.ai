import { createHash, timingSafeEqual } from "node:crypto";
import { IMAGE_BENCHMARK_CASES } from "./image-benchmark-cases.mjs";

const BENCHMARK_CASE_BY_ID = new Map(IMAGE_BENCHMARK_CASES.map((item) => [item.id, item]));
const BENCHMARK_CATEGORIES = Object.freeze([...new Set(IMAGE_BENCHMARK_CASES.map((item) => item.category))].sort());

const BASE_DIMENSIONS = Object.freeze([
  "subjectFidelity",
  "attributeFidelity",
  "compositionFidelity",
  "constraintFidelity",
  "visualCoherence",
]);
const CULTURAL_DIMENSION = "culturalIconographyFidelity";
const DIMENSIONS = Object.freeze([...BASE_DIMENSIONS, CULTURAL_DIMENSION]);

// A case counts as accepted only when the subject and explicit constraints
// are each at least 4/5 and the five-dimension mean is at least 4/5.
export const IMAGE_CASE_ACCEPTANCE_THRESHOLD = 4;
export const IMAGE_BENCHMARK_READINESS_TARGET = 0.8;
export const IMAGE_BENCHMARK_MIN_CASES = 100;
export const IMAGE_BENCHMARK_CATEGORIES = BENCHMARK_CATEGORIES;

export const MAX_IMAGE_BENCHMARK_ARTIFACT_BYTES = 50 * 1024 * 1024;

/**
 * Verify real artifact bytes against their recorded SHA-256 digest.
 * Metadata-only readiness checks cannot establish that an artifact exists or
 * matches its provenance record; runners should call this before scoring.
 */
export function verifyImageBenchmarkArtifact({ bytes, expectedSha256 } = {}) {
  if (!(bytes instanceof Uint8Array)) {
    throw new TypeError("Artifact bytes must be supplied as a Uint8Array.");
  }
  if (bytes.byteLength < 1 || bytes.byteLength > MAX_IMAGE_BENCHMARK_ARTIFACT_BYTES) {
    throw new RangeError("Artifact bytes must be between 1 byte and 50 MiB.");
  }
  if (typeof expectedSha256 !== "string" || !/^[a-f0-9]{64}$/i.test(expectedSha256)) {
    throw new TypeError("expectedSha256 must be a 64-character hexadecimal SHA-256 digest.");
  }
  const actual = createHash("sha256").update(bytes).digest();
  const expected = Buffer.from(expectedSha256, "hex");
  return timingSafeEqual(actual, expected);
}

function isScore(value) {
  return Number.isFinite(value) && value >= 0 && value <= 5;
}

function mean(values) {
  return values.length ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2)) : null;
}

function isAcceptedCase(entry) {
  const sacred = entry.category.trim() === "sacred";
  const scores = [
    ...BASE_DIMENSIONS.map((dimension) => entry[dimension]),
    ...(sacred ? [entry[CULTURAL_DIMENSION]] : []),
  ];
  return entry.subjectFidelity >= IMAGE_CASE_ACCEPTANCE_THRESHOLD &&
    entry.constraintFidelity >= IMAGE_CASE_ACCEPTANCE_THRESHOLD &&
    mean(scores) >= IMAGE_CASE_ACCEPTANCE_THRESHOLD &&
    (!sacred || entry[CULTURAL_DIMENSION] >= IMAGE_CASE_ACCEPTANCE_THRESHOLD);
}

function validateResult(result, index) {
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw new TypeError(`Result ${index + 1} must be an object.`);
  }
  if (typeof result.caseId !== "string" || !result.caseId.trim()) {
    throw new TypeError(`Result ${index + 1} needs a caseId.`);
  }
  if (typeof result.model !== "string" || !result.model.trim()) {
    throw new TypeError(`Result ${index + 1} needs a model name.`);
  }
  if (typeof result.category !== "string" || !result.category.trim()) {
    throw new TypeError(`Result ${index + 1} needs a category.`);
  }
  const category = result.category.trim();
  const benchmarkCase = BENCHMARK_CASE_BY_ID.get(result.caseId.trim());
  if (!benchmarkCase) {
    throw new RangeError(`Result ${index + 1} references an unknown benchmark case: ${result.caseId}.`);
  }
  if (benchmarkCase.category !== result.category.trim()) {
    throw new RangeError(`Result ${index + 1} category does not match benchmark case ${result.caseId}.`);
  }
  for (const dimension of BASE_DIMENSIONS) {
    if (!isScore(result[dimension])) {
      throw new RangeError(`Result ${index + 1} has an invalid ${dimension} score (expected 0–5).`);
    }
  }
  if (category === "sacred" && !isScore(result[CULTURAL_DIMENSION])) {
    throw new RangeError(`Result ${index + 1} needs a valid ${CULTURAL_DIMENSION} score for sacred imagery.`);
  }
  if (category !== "sacred" && result[CULTURAL_DIMENSION] !== undefined) {
    throw new TypeError(`Result ${index + 1} cannot use ${CULTURAL_DIMENSION} outside the sacred category.`);
  }
  if (result.latencySeconds !== undefined &&
      (!Number.isFinite(result.latencySeconds) || result.latencySeconds < 0)) {
    throw new RangeError(`Result ${index + 1} has invalid latencySeconds.`);
  }
  if (result.exactTextPass !== undefined && typeof result.exactTextPass !== "boolean") {
    throw new TypeError(`Result ${index + 1} exactTextPass must be true or false.`);
  }
  return result;
}

/**
 * Summarize manually scored, synthetic image benchmark outputs.
 * This function never calls a provider and never reads user uploads.
 */
export function summarizeImageBenchmark(results) {
  if (!Array.isArray(results) || results.length === 0) {
    throw new TypeError("Provide at least one scored benchmark result.");
  }

  const seen = new Set();
  const byModel = new Map();
  results.forEach((raw, index) => {
    const result = validateResult(raw, index);
    const key = `${result.model.trim()}::${result.caseId.trim()}`;
    if (seen.has(key)) throw new Error(`Duplicate result for model ${result.model} and case ${result.caseId}.`);
    seen.add(key);
    const model = result.model.trim();
    if (!byModel.has(model)) byModel.set(model, []);
    byModel.get(model).push(result);
  });

  return [...byModel.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([model, entries]) => {
    const dimensions = Object.fromEntries(BASE_DIMENSIONS.map((dimension) => [
      dimension,
      mean(entries.map((entry) => entry[dimension])),
    ]));
    dimensions[CULTURAL_DIMENSION] = mean(entries
      .filter((entry) => entry.category.trim() === "sacred")
      .map((entry) => entry[CULTURAL_DIMENSION]));
    const caseScores = entries.map((entry) => mean([
      ...BASE_DIMENSIONS.map((dimension) => entry[dimension]),
      ...(entry.category.trim() === "sacred" ? [entry[CULTURAL_DIMENSION]] : []),
    ]));
    const acceptedCases = entries.filter(isAcceptedCase).length;
    const textChecks = entries.filter((entry) => entry.exactTextPass !== undefined);
    const latencies = entries.filter((entry) => entry.latencySeconds !== undefined).map((entry) => entry.latencySeconds);
    const categories = [...new Set(entries.map((entry) => entry.category.trim()))].sort();
    const categoryScores = Object.fromEntries(categories.map((category) => {
      const categoryEntries = entries.filter((entry) => entry.category.trim() === category);
      const textChecks = categoryEntries.filter((entry) => entry.exactTextPass !== undefined);
      const accepted = categoryEntries.filter(isAcceptedCase).length;
      return [category, {
        cases: categoryEntries.length,
        averageScore: mean(categoryEntries.map((entry) => mean([
          ...BASE_DIMENSIONS.map((dimension) => entry[dimension]),
          ...(entry.category.trim() === "sacred" ? [entry[CULTURAL_DIMENSION]] : []),
        ]))),
        acceptedCases: accepted,
        acceptanceRate: Number((accepted / categoryEntries.length).toFixed(3)),
        exactTextCases: textChecks.length,
        exactTextPassRate: textChecks.length
          ? Number((textChecks.filter((entry) => entry.exactTextPass).length / textChecks.length).toFixed(3))
          : null,
      }];
    }));
    return {
      model,
      cases: entries.length,
      averageScore: mean(caseScores),
      acceptedCases,
      caseAcceptanceRate: Number((acceptedCases / entries.length).toFixed(3)),
      acceptanceThreshold: IMAGE_CASE_ACCEPTANCE_THRESHOLD,
      dimensions,
      exactTextPassRate: textChecks.length
        ? Number((textChecks.filter((entry) => entry.exactTextPass).length / textChecks.length).toFixed(3))
        : null,
      exactTextCases: textChecks.length,
      averageLatencySeconds: mean(latencies),
      latencyCases: latencies.length,
      categoryScores,
    };
  });
}

export const IMAGE_BENCHMARK_DIMENSIONS = DIMENSIONS;


/**
 * Apply the measurable 80% image-quality release gate to manually scored outputs.
 * A model must meet the overall and per-category acceptance targets, with explicit
 * sacred-iconography and typography-text checks. No provider is called here.
 */
export function evaluateImageBenchmarkReadiness(results, {
  minCases = IMAGE_BENCHMARK_MIN_CASES,
  targetAcceptanceRate = IMAGE_BENCHMARK_READINESS_TARGET,
  minCategoryCases = 5,
  minDoubleScoredCases,
} = {}) {
  if (!Number.isInteger(minCases) || minCases < 1 || minCases > IMAGE_BENCHMARK_CASES.length) {
    throw new RangeError("minCases must be between 1 and the benchmark catalog size.");
  }
  if (!Number.isFinite(targetAcceptanceRate) || targetAcceptanceRate <= 0 || targetAcceptanceRate > 1) {
    throw new RangeError("targetAcceptanceRate must be greater than 0 and at most 1.");
  }
  if (!Number.isInteger(minCategoryCases) || minCategoryCases < 1 || minCategoryCases > IMAGE_BENCHMARK_CASES.length) {
    throw new RangeError("minCategoryCases must be between 1 and the benchmark catalog size.");
  }
  const requiredDoubleScores = minDoubleScoredCases ?? Math.ceil(minCases * 0.1);
  if (!Number.isInteger(requiredDoubleScores) || requiredDoubleScores < 0 || requiredDoubleScores > IMAGE_BENCHMARK_CASES.length) {
    throw new RangeError("minDoubleScoredCases must be a non-negative integer within the benchmark catalog size.");
  }
  const summaries = summarizeImageBenchmark(results);
  return summaries.map((summary) => {
    const modelResults = results.filter((entry) => entry.model.trim() === summary.model);
    const evidence = modelResults.map((entry) => {
      const item = entry.evidence;
      if (!item || typeof item !== "object" || Array.isArray(item)) return null;
      const validArtifactRef = typeof item.artifactRef === "string" &&
        /^artifact:\/\/[A-Za-z0-9/_-]{1,180}$/.test(item.artifactRef);
      const validHash = typeof item.artifactSha256 === "string" &&
        /^[a-f0-9]{64}$/i.test(item.artifactSha256);
      const validScorer = typeof item.scorerId === "string" &&
        /^[A-Za-z0-9_-]{3,80}$/.test(item.scorerId);
      const validProtocol = item.protocolVersion === "aahana-image-rubric-v1";
      const validBlindScore = item.blindScored === true;
      const validReviewers = Number.isInteger(item.independentReviewerCount) &&
        item.independentReviewerCount >= 1 && item.independentReviewerCount <= 3;
      return validArtifactRef && validHash && validScorer && validProtocol &&
        validBlindScore && validReviewers ? item : null;
    });
    const evidenceCases = evidence.filter(Boolean).length;
    const blindScoredCases = evidence.filter((item) => item?.blindScored === true).length;
    const doubleScoredCases = evidence.filter((item) => item?.independentReviewerCount >= 2).length;
    const reasons = [];
    if (evidenceCases < summary.cases) reasons.push("incomplete-artifact-or-scoring-evidence");
    if (blindScoredCases < summary.cases) reasons.push("incomplete-blind-scoring");
    if (doubleScoredCases < requiredDoubleScores) reasons.push("insufficient-independent-double-scoring");
    if (summary.cases < minCases) reasons.push("insufficient-total-cases");
    if (summary.caseAcceptanceRate < targetAcceptanceRate) reasons.push("overall-acceptance-below-target");
    for (const category of BENCHMARK_CATEGORIES) {
      const categoryResult = summary.categoryScores[category];
      if (!categoryResult || categoryResult.cases < minCategoryCases) {
        reasons.push("insufficient-category-coverage:" + category);
        continue;
      }
      if (categoryResult.acceptanceRate < targetAcceptanceRate) {
        reasons.push("category-acceptance-below-target:" + category);
      }
      if (category === "sacred" &&
          (summary.dimensions[CULTURAL_DIMENSION] === null ||
           summary.dimensions[CULTURAL_DIMENSION] < IMAGE_CASE_ACCEPTANCE_THRESHOLD)) {
        reasons.push("sacred-iconography-below-threshold");
      }
      if (category === "typography" &&
          (categoryResult.exactTextPassRate === null ||
           categoryResult.exactTextPassRate < targetAcceptanceRate)) {
        reasons.push("typography-exact-text-below-target");
      }
    }
    return Object.freeze({
      model: summary.model,
      ready: reasons.length === 0,
      cases: summary.cases,
      acceptedCases: summary.acceptedCases,
      caseAcceptanceRate: summary.caseAcceptanceRate,
      targetAcceptanceRate,
      minCases,
      minCategoryCases,
      evidenceCases,
      blindScoredCases,
      doubleScoredCases,
      minDoubleScoredCases: requiredDoubleScores,
      reasons: Object.freeze(reasons),
    });
  });
}
