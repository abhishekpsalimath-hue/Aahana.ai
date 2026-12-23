import test from "node:test";
import assert from "node:assert/strict";
import { summarizeLearningProgress } from "./learner-progress-policy.mjs";

const outcome = (conceptId, correct, overrides = {}) => ({
  conceptId,
  correct,
  ...overrides,
});

test("STU-038 aggregates attempts, accuracy, hints and concepts deterministically", () => {
  const summary = summarizeLearningProgress([
    outcome("fractions", true, { hintUsed: true }),
    outcome("algebra", false),
    outcome("fractions", true),
    outcome("algebra", true, { hintUsed: true }),
    outcome("fractions", true),
  ]);
  assert.equal(summary.version, "aahana_learner_progress_v1");
  assert.equal(summary.outcomeCount, 5);
  assert.deepEqual(summary.concepts.map((item) => item.conceptId), ["fractions", "algebra"]);
  assert.deepEqual(summary.concepts[0], {
    conceptId: "fractions",
    attempts: 3,
    correct: 3,
    accuracy: 1,
    hintsUsed: 1,
    repeatedMisconceptions: [],
    status: "secure",
    nextStep: "offer-a-transfer-challenge",
  });
  assert.deepEqual(summary.concepts[1], {
    conceptId: "algebra",
    attempts: 2,
    correct: 1,
    accuracy: 0.5,
    hintsUsed: 1,
    repeatedMisconceptions: [],
    status: "developing",
    nextStep: "continue-guided-practice",
  });
});

test("STU-038 applies the exact mastery boundaries without rounding across thresholds", () => {
  const summary = summarizeLearningProgress([
    ...Array.from({ length: 5 }, (_, i) => outcome("secure-boundary", i < 4)),
    ...Array.from({ length: 5 }, (_, i) => outcome("developing-boundary", i < 3)),
    ...Array.from({ length: 5 }, (_, i) => outcome("review-boundary", i < 2)),
  ]);
  const byId = Object.fromEntries(summary.concepts.map((item) => [item.conceptId, item]));
  assert.equal(byId["secure-boundary"].accuracy, 0.8);
  assert.equal(byId["secure-boundary"].status, "secure");
  assert.equal(byId["developing-boundary"].accuracy, 0.6);
  assert.equal(byId["developing-boundary"].status, "developing");
  assert.equal(byId["review-boundary"].accuracy, 0.4);
  assert.equal(byId["review-boundary"].status, "needs-review");
  assert.equal(byId["review-boundary"].nextStep, "re-explain-with-a-different-example");
});

test("STU-038 flags repeated misconceptions independently of overall accuracy", () => {
  const summary = summarizeLearningProgress([
    outcome("geometry", false, { misconceptionId: "angle-sign" }),
    outcome("geometry", false, { misconceptionId: "angle-sign" }),
    outcome("geometry", true),
    outcome("geometry", true),
    outcome("geometry", true),
  ]);
  assert.equal(summary.concepts[0].accuracy, 0.6);
  assert.deepEqual(summary.concepts[0].repeatedMisconceptions, [{ id: "angle-sign", count: 2 }]);
  assert.equal(summary.concepts[0].status, "needs-review");
  assert.equal(summary.concepts[0].nextStep, "re-explain-with-a-different-example");
});

test("STU-038 rejects invalid input and summaries exceeding 50 distinct concepts", () => {
  assert.equal(summarizeLearningProgress(null), null);
  assert.equal(summarizeLearningProgress([]), null);
  assert.equal(summarizeLearningProgress([outcome("math", "yes")]), null);
  const tooManyConcepts = Array.from({ length: 51 }, (_, i) => outcome(`concept-${i}`, true));
  assert.equal(summarizeLearningProgress(tooManyConcepts), null);
});

test("STU-038 returns immutable summary containers and concept records", () => {
  const summary = summarizeLearningProgress([
    outcome("science", true),
    outcome("science", false),
  ]);
  assert.equal(Object.isFrozen(summary), true);
  assert.equal(Object.isFrozen(summary.concepts), true);
  assert.equal(Object.isFrozen(summary.concepts[0]), true);
  assert.equal(Object.isFrozen(summary.concepts[0].repeatedMisconceptions), true);
});
