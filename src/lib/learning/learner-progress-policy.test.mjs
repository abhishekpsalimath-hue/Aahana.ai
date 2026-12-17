import test from "node:test";
import assert from "node:assert/strict";
import { summarizeLearningProgress, validateLearningOutcomes } from "./learner-progress-policy.mjs";

const outcome = (conceptId, correct, overrides = {}) => ({
  conceptId,
  correct,
  ...overrides,
});

test("normalizes bounded concept identifiers and defaults optional outcome fields", () => {
  const result = validateLearningOutcomes([
    outcome("  MATH.Addition  ", true, { extraPrivateText: "must not persist" }),
  ]);
  assert.deepEqual(result, [{
    conceptId: "math.addition",
    correct: true,
    misconceptionId: null,
    hintUsed: false,
    attempt: 1,
  }]);
  assert.ok(Object.isFrozen(result));
  assert.ok(Object.isFrozen(result[0]));
});

test("rejects malformed arrays, outcomes, identifiers and attempt flags", () => {
  const invalid = [
    null,
    {},
    [],
    [null],
    [outcome("", true)],
    [outcome("has spaces", true)],
    [outcome("bad/id", true)],
    [outcome("x".repeat(81), true)],
    [outcome("math.addition", "true")],
    [outcome("math.addition", true, { hintUsed: "yes" })],
    [outcome("math.addition", true, { attempt: 0 })],
    [outcome("math.addition", true, { attempt: 11 })],
    [outcome("math.addition", true, { attempt: 1.5 })],
    [outcome("math.addition", false, { misconceptionId: "bad id" })],
    [outcome("math.addition", false, { misconceptionId: "x".repeat(81) })],
  ];
  for (const value of invalid) assert.equal(validateLearningOutcomes(value), null);
  assert.equal(validateLearningOutcomes(Array.from({ length: 101 }, (_, i) => outcome("c" + i, true))), null);
});

test("aggregates outcomes by concept and returns bounded, deterministic summaries", () => {
  const result = summarizeLearningProgress([
    outcome("math.addition", true),
    outcome("math.addition", false, { hintUsed: true, attempt: 2, misconceptionId: "addition.carry" }),
    outcome("math.addition", true, { attempt: 3 }),
    outcome("math.fractions", false, { misconceptionId: "fraction.denominator" }),
  ]);
  assert.equal(result.version, "aahana_learner_progress_v1");
  assert.equal(result.outcomeCount, 4);
  assert.deepEqual(result.concepts, [
    {
      conceptId: "math.addition",
      attempts: 3,
      correct: 2,
      accuracy: 0.667,
      hintsUsed: 1,
      repeatedMisconceptions: [],
      status: "developing",
      nextStep: "continue-guided-practice",
    },
    {
      conceptId: "math.fractions",
      attempts: 1,
      correct: 0,
      accuracy: 0,
      hintsUsed: 0,
      repeatedMisconceptions: [],
      status: "developing",
      nextStep: "continue-guided-practice",
    },
  ]);
});

test("marks repeated identical misconceptions for review at the exact count of two", () => {
  const result = summarizeLearningProgress([
    outcome("math.carry", false, { misconceptionId: "carry.place-value" }),
    outcome("math.carry", false, { misconceptionId: "carry.place-value", attempt: 2, hintUsed: true }),
    outcome("math.carry", true, { attempt: 3 }),
  ]);
  assert.equal(result.concepts[0].status, "needs-review");
  assert.equal(result.concepts[0].nextStep, "re-explain-with-a-different-example");
  assert.deepEqual(result.concepts[0].repeatedMisconceptions, [
    { id: "carry.place-value", count: 2 },
  ]);
});

test("applies needs-review, developing and secure thresholds at exact boundaries", () => {
  const needsReview = summarizeLearningProgress([
    outcome("concept.low", true),
    outcome("concept.low", false),
    outcome("concept.low", false),
  ]);
  const developing = summarizeLearningProgress([
    outcome("concept.mid", true),
    outcome("concept.mid", true),
    outcome("concept.mid", false),
  ]);
  const secure = summarizeLearningProgress([
    outcome("concept.high", true),
    outcome("concept.high", true),
    outcome("concept.high", true),
    outcome("concept.high", true),
    outcome("concept.high", false),
  ]);
  const tooFew = summarizeLearningProgress([
    outcome("concept.short", true),
    outcome("concept.short", true),
  ]);
  assert.equal(needsReview.concepts[0].status, "needs-review");
  assert.equal(developing.concepts[0].status, "developing");
  assert.equal(secure.concepts[0].status, "secure");
  assert.equal(secure.concepts[0].nextStep, "offer-a-transfer-challenge");
  assert.equal(tooFew.concepts[0].status, "developing");
});

test("rejects more than 50 concepts while accepting exactly 50", () => {
  const fifty = Array.from({ length: 50 }, (_, i) => outcome("concept." + i, true));
  const fiftyOne = [...fifty, outcome("concept.50", true)];
  assert.equal(summarizeLearningProgress(fifty)?.concepts.length, 50);
  assert.equal(summarizeLearningProgress(fiftyOne), null);
});

test("summary objects and nested concept/misconception arrays are immutable", () => {
  const result = summarizeLearningProgress([
    outcome("science.ecology", false, { misconceptionId: "ecology.energy" }),
    outcome("science.ecology", false, { misconceptionId: "ecology.energy" }),
    outcome("science.ecology", true),
  ]);
  assert.ok(Object.isFrozen(result));
  assert.ok(Object.isFrozen(result.concepts));
  assert.ok(Object.isFrozen(result.concepts[0]));
  assert.ok(Object.isFrozen(result.concepts[0].repeatedMisconceptions));
});
