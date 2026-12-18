import test from "node:test";
import assert from "node:assert/strict";
import { findLearningSubjects } from "./learning-catalog.js";

test("subject-prefix matches rank ahead of subject-substring matches", () => {
  const results = findLearningSubjects("science", 50);
  const prefixIndex = results.findIndex((item) => item.subject === "Science projects");
  const substringIndex = results.findIndex((item) => item.subject === "General science");

  assert.notEqual(prefixIndex, -1, "expected a known subject-prefix fixture");
  assert.notEqual(substringIndex, -1, "expected a known subject-substring fixture");
  assert.ok(prefixIndex < substringIndex, "prefix match must rank before substring match");
});

test("equal-score search results have deterministic alphabetical ordering", () => {
  const first = findLearningSubjects("ology", 50);
  const second = findLearningSubjects("ology", 50);
  const subjects = first.map((item) => item.subject);

  assert.ok(first.length > 1, "fixture should include multiple same-score matches");
  assert.deepEqual(second, first, "repeated searches should return the same order");
  assert.deepEqual(subjects, [...subjects].sort((a, b) => a.localeCompare(b)));
});
