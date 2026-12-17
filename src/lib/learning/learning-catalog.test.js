import test from "node:test";
import assert from "node:assert/strict";
import {
  allLearningSubjects,
  findLearningSubjects,
  learningCategories,
  learningSubjectIndex,
} from "./learning-catalog.js";

test("catalogue discovery index covers every category-subject pair exactly once", () => {
  const expectedCount = learningCategories.reduce((count, category) => count + category.subjects.length, 0);
  assert.equal(learningSubjectIndex.length, expectedCount);
  assert.equal(new Set(learningSubjectIndex.map((item) => item.id)).size, expectedCount);
  for (const category of learningCategories) {
    for (const subject of category.subjects) {
      assert.equal(
        learningSubjectIndex.filter((item) => item.category === category.name && item.subject === subject).length,
        1,
      );
    }
  }
});

test("allLearningSubjects is a stable unique list even when a subject appears in multiple categories", () => {
  assert.equal(allLearningSubjects.length, new Set(allLearningSubjects).size);
  assert.ok(allLearningSubjects.includes("Sports science"));
});

test("discovery ignores one-character and whitespace-only queries", () => {
  assert.deepEqual(findLearningSubjects(""), []);
  assert.deepEqual(findLearningSubjects("  "), []);
  assert.deepEqual(findLearningSubjects("a"), []);
});

test("discovery is case-insensitive and normalizes punctuation and spacing", () => {
  const upper = findLearningSubjects("ARTIFICIAL INTELLIGENCE");
  const punctuated = findLearningSubjects("artificial---intelligence");
  assert.ok(upper.some((item) => item.subject === "Artificial intelligence"));
  assert.deepEqual(punctuated, upper);
});

test("subject-prefix matches rank ahead of category-only matches", () => {
  const results = findLearningSubjects("science", 50);
  const firstCategoryOnly = results.findIndex((item) => !item.subject.toLowerCase().startsWith("science"));
  const lastSubjectPrefix = results.reduce((last, item, index) =>
    item.subject.toLowerCase().startsWith("science") ? index : last, -1);
  assert.ok(lastSubjectPrefix < 0 || firstCategoryOnly < 0 || lastSubjectPrefix < firstCategoryOnly);
});

test("discovery caps result limits and returns the documented result shape", () => {
  const capped = findLearningSubjects("ma", 500);
  assert.ok(capped.length <= 50);
  const results = findLearningSubjects("math", 3);
  assert.ok(results.length <= 3);
  for (const item of results) {
    assert.deepEqual(Object.keys(item).sort(), ["category", "id", "status", "subject"]);
    assert.equal(item.status, "discoverable");
  }
});

test("discovery safely handles non-string query values and invalid limits", () => {
  assert.deepEqual(findLearningSubjects(null), []);
  assert.deepEqual(findLearningSubjects(undefined), []);
  const results = findLearningSubjects("math", Number.NaN);
  assert.ok(results.length <= 12);
});
