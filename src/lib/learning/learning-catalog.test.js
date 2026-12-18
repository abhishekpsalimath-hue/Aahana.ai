import test from "node:test";
import assert from "node:assert/strict";
import { allLearningSubjects, findLearningSubjects, learningCategories, learningSubjectIndex } from "./learning-catalog.js";

test("catalogue index contains one stable discovery record for every category-subject pair", () => {
  const expectedCount = learningSubjectIndex.length;
  assert.ok(expectedCount > 0);
  assert.equal(new Set(learningSubjectIndex.map((item) => item.id)).size, expectedCount);
  assert.equal(learningSubjectIndex.length, learningCategories.reduce((total, category) => total + category.subjects.length, 0));
  for (const item of learningSubjectIndex) {
    assert.ok(item.id);
    assert.ok(item.category);
    assert.ok(allLearningSubjects.includes(item.subject));
    assert.equal(item.status, "discoverable");
  }
});

test("subject discovery is case-insensitive and returns the canonical subject", () => {
  const lower = findLearningSubjects("astronomy");
  const upper = findLearningSubjects("ASTRONOMY");
  assert.deepEqual(upper, lower);
  assert.ok(lower.some((item) => item.subject === "Astronomy"));
  assert.ok(lower.every((item) => item.status === "discoverable"));
});

test("discovery rejects short queries and bounds caller-supplied result limits", () => {
  assert.deepEqual(findLearningSubjects("a"), []);
  assert.deepEqual(findLearningSubjects(""), []);
  assert.ok(findLearningSubjects("science", 0).length <= 1);
  assert.ok(findLearningSubjects("science", 500).length <= 50);
  assert.equal(findLearningSubjects("astronomy", 1).length, 1);
});

test("discovery returns no records for unrelated queries", () => {
  assert.deepEqual(findLearningSubjects("zzqv-not-a-subject"), []);
});

test("category discovery returns only canonical subjects from that category in stable order", () => {
  const results = findLearningSubjects("mathematics", 50);
  assert.ok(results.length > 0);
  assert.ok(results.every((item) => item.category === "Mathematics"));
  assert.ok(results.every((item) => item.subject));
  assert.deepEqual(results, findLearningSubjects("mathematics", 50));
});


test("search normalization treats punctuation as word separators", () => {
  const results = findLearningSubjects("ui ux design");
  assert.ok(results.some((item) => item.subject === "UI/UX design"));
});

test("the same subject may appear in distinct canonical categories without ID collisions", () => {
  const matches = learningSubjectIndex.filter((item) => item.subject === "International relations");
  assert.ok(matches.length >= 2);
  assert.equal(new Set(matches.map((item) => item.id)).size, matches.length);
  assert.equal(new Set(matches.map((item) => item.category)).size, matches.length);
});
