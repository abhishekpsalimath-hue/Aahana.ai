import test from "node:test";
import assert from "node:assert/strict";
import { learningCategories, learningSubjectIndex } from "./learning-catalog.js";

test("every discovery record has a valid category, subject and explicit status", () => {
  assert.ok(learningSubjectIndex.length > 0, "catalogue should expose discovery records");

  const categories = new Map(learningCategories.map((category) => [category.name, new Set(category.subjects)]));

  for (const item of learningSubjectIndex) {
    assert.equal(typeof item.category, "string");
    assert.ok(item.category.trim().length > 0, "discovery record needs a category");
    assert.equal(typeof item.subject, "string");
    assert.ok(item.subject.trim().length > 0, "discovery record needs a subject");
    assert.ok(categories.has(item.category), `unknown category: ${item.category}`);
    assert.ok(categories.get(item.category).has(item.subject), `subject is not in its category: ${item.subject}`);
    assert.equal(item.status, "discoverable", "every record must declare its discovery status");
  }
});
