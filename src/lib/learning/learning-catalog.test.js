import test from "node:test";
import assert from "node:assert/strict";
import { learningSubjectIndex } from "./learning-catalog.js";

test("every learning catalogue destination has a non-empty unique stable id", () => {
  const ids = learningSubjectIndex.map((item) => item.id);

  assert.ok(ids.length > 0, "the learning catalogue should expose destinations");
  assert.equal(ids.length, new Set(ids).size, "duplicate learning destination ids are not allowed");

  for (const item of learningSubjectIndex) {
    assert.equal(typeof item.id, "string");
    assert.ok(item.id.length > 0, "every destination needs an id");
    assert.ok(item.category.length > 0, "every destination needs a category");
    assert.ok(item.subject.length > 0, "every destination needs a subject");
  }
});

test("repeated subject names in different categories remain distinct destinations", () => {
  const repeatedSubjects = new Map();

  for (const item of learningSubjectIndex) {
    const previous = repeatedSubjects.get(item.subject) ?? [];
    previous.push(item);
    repeatedSubjects.set(item.subject, previous);
  }

  for (const items of repeatedSubjects.values()) {
    if (items.length < 2) continue;
    assert.equal(new Set(items.map((item) => item.id)).size, items.length);
  }
});
