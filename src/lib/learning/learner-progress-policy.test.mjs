import test from "node:test";
import assert from "node:assert/strict";
import { validateLearningOutcomes, summarizeLearningProgress } from "./learner-progress-policy.mjs";

test("accepts compact learning outcome records and derives progress", () => {
  const outcomes = validateLearningOutcomes([
    { conceptId: "math.fractions", correct: true, hintUsed: false, attempt: 1 },
    { conceptId: "math.fractions", correct: false, misconceptionId: "whole-number-bias", hintUsed: true, attempt: 2 },
  ]);
  assert.equal(outcomes.length, 2);
  assert.equal(summarizeLearningProgress(outcomes).concepts[0].attempts, 2);
});

test("rejects extra learner fields instead of silently accepting free-text payloads", () => {
  assert.equal(validateLearningOutcomes([
    { conceptId: "math.fractions", correct: true, freeText: "private learner note" },
  ]), null);
});

test("rejects accessors without invoking them", () => {
  let reads = 0;
  const outcome = { correct: true };
  Object.defineProperty(outcome, "conceptId", {
    enumerable: true,
    get() { reads += 1; return "math.fractions"; },
  });
  assert.equal(validateLearningOutcomes([outcome]), null);
  assert.equal(reads, 0);
});

test("rejects sparse, accessor-backed and non-standard arrays", () => {
  const sparse = [];
  sparse.length = 1;
  assert.equal(validateLearningOutcomes(sparse), null);

  const accessorArray = [];
  Object.defineProperty(accessorArray, "0", {
    enumerable: true,
    get() { throw new Error("must not execute"); },
  });
  accessorArray.length = 1;
  assert.equal(validateLearningOutcomes(accessorArray), null);

  const unusual = [{ conceptId: "math.fractions", correct: true }];
  Object.setPrototypeOf(unusual, null);
  assert.equal(validateLearningOutcomes(unusual), null);
});

test("rejects symbol and unsupported properties on outcome records", () => {
  const withSymbol = { conceptId: "math.fractions", correct: true };
  withSymbol[Symbol("metadata")] = "ignored";
  assert.equal(validateLearningOutcomes([withSymbol]), null);
});

test("rejects decorated arrays with named or symbol metadata", () => {
  const named = [{ conceptId: "math.fractions", correct: true }];
  named.source = "untrusted";
  assert.equal(validateLearningOutcomes(named), null);

  const symbolized = [{ conceptId: "math.fractions", correct: true }];
  symbolized[Symbol("source")] = "untrusted";
  assert.equal(validateLearningOutcomes(symbolized), null);
});

test("returns immutable normalized outcomes without retaining input objects", () => {
  const source = { conceptId: "math.fractions", correct: true };
  const outcomes = validateLearningOutcomes([source]);
  assert.ok(Object.isFrozen(outcomes));
  assert.ok(Object.isFrozen(outcomes[0]));
  assert.notEqual(outcomes[0], source);
  assert.equal(Object.hasOwn(outcomes[0], "freeText"), false);
});

test("rejects proxies whose reflection traps throw without propagating the trap error", () => {
  const throwingArray = new Proxy(
    [{ conceptId: "math.fractions", correct: true }],
    { getPrototypeOf() { throw new Error("untrusted array proxy"); } },
  );
  assert.equal(validateLearningOutcomes(throwingArray), null);

  const throwingRecord = new Proxy(
    { conceptId: "math.fractions", correct: true },
    { ownKeys() { throw new Error("untrusted record proxy"); } },
  );
  assert.equal(validateLearningOutcomes([throwingRecord]), null);
});
