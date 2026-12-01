import test from "node:test";
import assert from "node:assert/strict";
import {
  summarizeImageBenchmark,
  evaluateImageBenchmarkReadiness,
  IMAGE_BENCHMARK_DIMENSIONS,
  IMAGE_CASE_ACCEPTANCE_THRESHOLD,
  IMAGE_BENCHMARK_READINESS_TARGET,
  IMAGE_BENCHMARK_MIN_CASES,
  verifyImageBenchmarkArtifact,
} from "./image-benchmark.mjs";
import { IMAGE_BENCHMARK_CASES } from "./image-benchmark-cases.mjs";

function result(overrides = {}) {
  return {
    caseId: "IMG-001",
    model: "flux-test",
    category: "people",
    subjectFidelity: 4,
    attributeFidelity: 5,
    compositionFidelity: 3,
    constraintFidelity: 4,
    visualCoherence: 4,
    latencySeconds: 2,
    exactTextPass: true,
    ...overrides,
  };
}

test("defines a strict case-level acceptance threshold", () => {
  assert.equal(IMAGE_CASE_ACCEPTANCE_THRESHOLD, 4);
  const summary = summarizeImageBenchmark([
    result({ caseId: "IMG-001", subjectFidelity: 4, attributeFidelity: 4, compositionFidelity: 4, constraintFidelity: 4, visualCoherence: 4 }),
    result({ caseId: "IMG-002", subjectFidelity: 5, attributeFidelity: 5, compositionFidelity: 5, constraintFidelity: 3, visualCoherence: 5 }),
  ])[0];
  assert.equal(summary.acceptedCases, 1);
  assert.equal(summary.caseAcceptanceRate, 0.5);
  assert.equal(summary.acceptanceThreshold, 4);
});

test("exposes the five general dimensions and the sacred iconography dimension", () => {
  assert.deepEqual(IMAGE_BENCHMARK_DIMENSIONS, [
    "subjectFidelity", "attributeFidelity", "compositionFidelity",
    "constraintFidelity", "visualCoherence", "culturalIconographyFidelity",
  ]);
});

test("summarizes per-model dimensions, text pass rate, latency and categories", () => {
  const summaries = summarizeImageBenchmark([
    result(),
    result({
      caseId: "IMG-011",
      category: "products",
      subjectFidelity: 2,
      attributeFidelity: 3,
      compositionFidelity: 4,
      constraintFidelity: 3,
      visualCoherence: 4,
      latencySeconds: 4,
      exactTextPass: false,
    }),
    result({ model: "other-model", latencySeconds: undefined, exactTextPass: undefined }),
  ]);

  assert.equal(summaries.length, 2);
  const first = summaries.find((item) => item.model === "flux-test");
  assert.equal(first.cases, 2);
  assert.equal(first.averageScore, 3.6);
  assert.deepEqual(first.dimensions, {
    subjectFidelity: 3,
    attributeFidelity: 4,
    compositionFidelity: 3.5,
    constraintFidelity: 3.5,
    visualCoherence: 4,
    culturalIconographyFidelity: null,
  });
  assert.equal(first.exactTextPassRate, 0.5);
  assert.equal(first.exactTextCases, 2);
  assert.equal(first.averageLatencySeconds, 3);
  assert.equal(first.categoryScores.people.cases, 1);
  assert.equal(first.categoryScores.products.averageScore, 3.2);
  const second = summaries.find((item) => item.model === "other-model");
  assert.equal(second.exactTextPassRate, null);
  assert.equal(second.averageLatencySeconds, null);
});

test("sorts model names and does not mutate input rows", () => {
  const rows = [result({ model: "z-model" }), result({ model: "a-model" })];
  const before = structuredClone(rows);
  const summary = summarizeImageBenchmark(rows);
  assert.deepEqual(summary.map((item) => item.model), ["a-model", "z-model"]);
  assert.deepEqual(rows, before);
});

test("rejects empty input, missing identifiers and invalid scores", () => {
  assert.throws(() => summarizeImageBenchmark([]), /at least one/);
  assert.throws(() => summarizeImageBenchmark([{}]), /caseId/);
  assert.throws(() => summarizeImageBenchmark([result({ subjectFidelity: 6 })]), /subjectFidelity/);
  assert.throws(() => summarizeImageBenchmark([result({ compositionFidelity: -1 })]), /compositionFidelity/);
  assert.throws(() => summarizeImageBenchmark([result({ visualCoherence: NaN })]), /visualCoherence/);
});

test("rejects unknown case IDs and category mismatches against the synthetic case catalog", () => {
  assert.throws(() => summarizeImageBenchmark([result({ caseId: "IMG-999" })]), /unknown benchmark case/);
  assert.throws(() => summarizeImageBenchmark([result({ caseId: "IMG-001", category: "products" })]), /category does not match/);
});

test("rejects duplicate model and case pairs and malformed optional metrics", () => {
  assert.throws(() => summarizeImageBenchmark([result(), result()]), /Duplicate result/);
  assert.throws(() => summarizeImageBenchmark([result({ latencySeconds: -1 })]), /latencySeconds/);
  assert.throws(() => summarizeImageBenchmark([result({ exactTextPass: "yes" })]), /exactTextPass/);
});

test("requires a separate cultural-iconography score for sacred imagery", () => {
  assert.throws(() => summarizeImageBenchmark([
    result({ caseId: "IMG-061", category: "sacred" }),
  ]), /needs a valid culturalIconographyFidelity/);
  assert.throws(() => summarizeImageBenchmark([
    result({ caseId: "IMG-061", category: " sacred " }),
  ]), /needs a valid culturalIconographyFidelity/);
  assert.throws(() => summarizeImageBenchmark([
    result({ culturalIconographyFidelity: 4 }),
  ]), /cannot use culturalIconographyFidelity outside the sacred category/);
  assert.throws(() => summarizeImageBenchmark([
    result({ caseId: "IMG-064", category: "sacred", culturalIconographyFidelity: 6 }),
  ]), /needs a valid culturalIconographyFidelity/);
});

test("does not let high general image scores hide inaccurate sacred iconography", () => {
  const summaries = summarizeImageBenchmark([
    result({
      caseId: "IMG-061",
      category: "sacred",
      subjectFidelity: 5,
      attributeFidelity: 5,
      compositionFidelity: 5,
      constraintFidelity: 5,
      visualCoherence: 5,
      culturalIconographyFidelity: 5,
    }),
    result({
      caseId: "IMG-064",
      category: "sacred",
      subjectFidelity: 5,
      attributeFidelity: 5,
      compositionFidelity: 5,
      constraintFidelity: 5,
      visualCoherence: 5,
      culturalIconographyFidelity: 2,
    }),
  ]);
  assert.equal(summaries[0].cases, 2);
  assert.equal(summaries[0].acceptedCases, 1);
  assert.equal(summaries[0].caseAcceptanceRate, 0.5);
  assert.equal(summaries[0].dimensions.culturalIconographyFidelity, 3.5);
});

test("includes cultural iconography in case and sacred-category averages only", () => {
  const summaries = summarizeImageBenchmark([
    result({
      caseId: "IMG-061", category: "sacred",
      subjectFidelity: 4, attributeFidelity: 4, compositionFidelity: 4,
      constraintFidelity: 4, visualCoherence: 4, culturalIconographyFidelity: 2,
    }),
    result({
      caseId: "IMG-011", category: "products",
      subjectFidelity: 4, attributeFidelity: 4, compositionFidelity: 4,
      constraintFidelity: 4, visualCoherence: 4,
    }),
  ]);
  assert.equal(summaries[0].dimensions.culturalIconographyFidelity, 2);
  assert.equal(summaries[0].categoryScores.sacred.averageScore, 3.67);
  assert.equal(summaries[0].categoryScores.products.averageScore, 4);
  assert.equal(summaries[0].acceptedCases, 1);
});

test("keeps sacred benchmark coverage for the user's named visual failure cases", () => {
  const sacred = IMAGE_BENCHMARK_CASES.filter((item) => item.category === "sacred");
  assert.equal(sacred.length, 10);
  assert.match(sacred.find((item) => item.id === "IMG-061").prompt, /Ardhanarishvara/);
  assert.match(sacred.find((item) => item.id === "IMG-062").prompt, /Lord Shiva/);
  assert.match(sacred.find((item) => item.id === "IMG-064").prompt, /Lord Hanuman/);
  assert.match(sacred.find((item) => item.id === "IMG-064").prompt, /vanara face/);
});

function scoredCatalog({ underperformingCategory = null, failuresPerCategory = 2 } = {}) {
  return IMAGE_BENCHMARK_CASES.map((item, index) => {
    const position = index % 10;
    const failedCategory = item.category === underperformingCategory;
    const failed = position < (failedCategory ? failuresPerCategory : 2);
    const row = {
      caseId: item.id,
      model: "readiness-model",
      category: item.category,
      subjectFidelity: failed ? 3 : 5,
      attributeFidelity: 5,
      compositionFidelity: 5,
      constraintFidelity: 5,
      visualCoherence: 5,
      latencySeconds: 2,
      evidence: {
        artifactRef: "artifact://bench/readiness-model/" + item.id,
        artifactSha256: String(index + 1).padStart(64, "0"),
        scorerId: "reviewer-primary",
        protocolVersion: "aahana-image-rubric-v1",
        blindScored: true,
        independentReviewerCount: index % 11 === 0 ? 2 : 1,
      },
    };
    if (item.category === "sacred") row.culturalIconographyFidelity = position === 0 ? 2 : 5;
    if (item.category === "typography") row.exactTextPass = position >= 2;
    return row;
  });
}

test("defines the 80 percent target and requires a broad benchmark sample", () => {
  assert.equal(IMAGE_BENCHMARK_READINESS_TARGET, 0.8);
  assert.equal(IMAGE_BENCHMARK_MIN_CASES, 100);
  const readiness = evaluateImageBenchmarkReadiness(scoredCatalog());
  assert.deepEqual(readiness, [{
    model: "readiness-model",
    ready: true,
    cases: 110,
    acceptedCases: 88,
    caseAcceptanceRate: 0.8,
    targetAcceptanceRate: 0.8,
    minCases: 100,
    minCategoryCases: 5,
    evidenceCases: 110,
    blindScoredCases: 110,
    doubleScoredCases: 10,
    minDoubleScoredCases: 10,
    reasons: [],
  }]);
});

test("blocks release readiness when one category misses the target despite overall score", () => {
  const readiness = evaluateImageBenchmarkReadiness(scoredCatalog({
    underperformingCategory: "sacred",
    failuresPerCategory: 4,
  }));
  assert.equal(readiness[0].ready, false);
  assert.ok(readiness[0].reasons.includes("category-acceptance-below-target:sacred"));
});

test("blocks readiness for insufficient sample size and invalid thresholds", () => {
  const readiness = evaluateImageBenchmarkReadiness(scoredCatalog().slice(0, 99));
  assert.equal(readiness[0].ready, false);
  assert.ok(readiness[0].reasons.includes("insufficient-total-cases"));
  assert.throws(() => evaluateImageBenchmarkReadiness(scoredCatalog(), { targetAcceptanceRate: 0 }), /greater than 0/);
  assert.throws(() => evaluateImageBenchmarkReadiness(scoredCatalog(), { minCases: 111 }), /benchmark catalog size/);
});

test("requires typography exact-text pass rate to meet the same quality target", () => {
  const rows = scoredCatalog().map((row) => row.category === "typography"
    ? { ...row, exactTextPass: row.caseId.endsWith("9") }
    : row);
  const readiness = evaluateImageBenchmarkReadiness(rows);
  assert.equal(readiness[0].ready, false);
  assert.ok(readiness[0].reasons.includes("typography-exact-text-below-target"));
});


test("blocks readiness when artifact provenance or blind scoring evidence is missing", () => {
  const rows = scoredCatalog();
  delete rows[0].evidence;
  rows[1].evidence.artifactSha256 = "not-a-sha256";
  rows[2].evidence.blindScored = false;
  const readiness = evaluateImageBenchmarkReadiness(rows)[0];
  assert.equal(readiness.ready, false);
  assert.equal(readiness.evidenceCases, 107);
  assert.equal(readiness.blindScoredCases, 107);
  assert.ok(readiness.reasons.includes("incomplete-artifact-or-scoring-evidence"));
  assert.ok(readiness.reasons.includes("incomplete-blind-scoring"));
});

test("requires independent double-scoring for at least ten percent of the minimum sample", () => {
  const rows = scoredCatalog().map((row) => ({
    ...row,
    evidence: { ...row.evidence, independentReviewerCount: 1 },
  }));
  const readiness = evaluateImageBenchmarkReadiness(rows)[0];
  assert.equal(readiness.ready, false);
  assert.equal(readiness.doubleScoredCases, 0);
  assert.ok(readiness.reasons.includes("insufficient-independent-double-scoring"));
  const enough = scoredCatalog().map((row) => ({
    ...row,
    evidence: { ...row.evidence, independentReviewerCount: 2 },
  }));
  assert.equal(evaluateImageBenchmarkReadiness(enough)[0].ready, true);
});

test("validates the minimum independent review count option", () => {
  assert.throws(
    () => evaluateImageBenchmarkReadiness(scoredCatalog(), { minDoubleScoredCases: -1 }),
    /non-negative integer/,
  );
  assert.throws(
    () => evaluateImageBenchmarkReadiness(scoredCatalog(), { minDoubleScoredCases: 111 }),
    /benchmark catalog size/,
  );
});


test("verifies actual benchmark artifact bytes against the recorded SHA-256 digest", () => {
  const bytes = new TextEncoder().encode("synthetic benchmark image bytes");
  const { createHash } = await import("node:crypto");
  const expectedSha256 = createHash("sha256").update(bytes).digest("hex");
  assert.equal(verifyImageBenchmarkArtifact({ bytes, expectedSha256 }), true);
  assert.equal(verifyImageBenchmarkArtifact({ bytes, expectedSha256: "0".repeat(64) }), false);
  assert.throws(() => verifyImageBenchmarkArtifact({ bytes: "not-bytes", expectedSha256 }), /Uint8Array/);
  assert.throws(() => verifyImageBenchmarkArtifact({ bytes, expectedSha256: "bad" }), /64-character/);
  assert.throws(() => verifyImageBenchmarkArtifact({ bytes: new Uint8Array(), expectedSha256 }), /between 1 byte/);
});
