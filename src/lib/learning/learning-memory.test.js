import test from "node:test";
import assert from "node:assert/strict";
import {
  LEARNING_MEMORY_PREFIX,
  parseLearningJourney,
  serializeLearningJourney,
  validateLearningJourney,
} from "./learning-memory.js";

const validJourney = {
  title: "Fractions in the kitchen",
  subject: "Fractions",
  gradeBand: "Grade 5",
  curriculum: "CBSE",
  language: "English",
  sceneCount: 2,
  attempts: 3,
  adaptedScenes: 1,
  exploredScenes: 2,
  scenes: [
    { caption: "A whole pizza split into equal parts", alternateExplanationUsed: false },
    { caption: "Compare one half and one quarter", alternateExplanationUsed: true },
  ],
};

test("accepts and round-trips a valid completed learning journey", () => {
  const validated = validateLearningJourney(validJourney);
  assert.ok(validated);
  const parsed = parseLearningJourney(serializeLearningJourney(validated));
  assert.equal(parsed.title, validJourney.title);
  assert.equal(parsed.sceneCount, 2);
  assert.equal(parsed.scenes.length, 2);
});

test("rejects stored journeys with invalid counters or incomplete exploration", () => {
  const invalidCases = [
    { ...validJourney, sceneCount: -1 },
    { ...validJourney, attempts: 1 },
    { ...validJourney, attempts: 501 },
    { ...validJourney, adaptedScenes: 3 },
    { ...validJourney, exploredScenes: 1 },
    { ...validJourney, scenes: [{ caption: "Only one scene", alternateExplanationUsed: false }] },
    { ...validJourney, scenes: [{ caption: "", alternateExplanationUsed: false }, validJourney.scenes[1]] },
    { ...validJourney, scenes: [{ caption: "Scene one", alternateExplanationUsed: "yes" }, validJourney.scenes[1]] },
  ];
  const labels = ["negative scene count", "too few attempts", "excessive attempts", "too many adapted scenes", "incomplete exploration", "scene count mismatch", "empty scene caption", "non-boolean scene flag"];
  for (const [index, value] of invalidCases.entries()) {
    const stored = { ...value, completedAt: "2026-12-17T00:00:00.000Z" };
    assert.equal(
      parseLearningJourney(LEARNING_MEMORY_PREFIX + JSON.stringify(stored)),
      null,
      `rejects persisted journey with ${labels[index]}`,
    );
  }
});

test("rejects malformed stored journey envelopes", () => {
  assert.equal(parseLearningJourney(null), null);
  assert.equal(parseLearningJourney("{}"), null);
  assert.equal(parseLearningJourney(LEARNING_MEMORY_PREFIX + "{"), null);
  assert.equal(parseLearningJourney(LEARNING_MEMORY_PREFIX + JSON.stringify({ ...validJourney, completedAt: 4 })), null);
});


test("rejects non-canonical, impossible, and missing completion timestamps", () => {
  for (const completedAt of [
    "yesterday",
    "2026-02-30T12:00:00.000Z",
    "2026-12-17",
    "",
    null,
  ]) {
    const stored = { ...validJourney, completedAt };
    assert.equal(
      parseLearningJourney(LEARNING_MEMORY_PREFIX + JSON.stringify(stored)),
      null,
    );
  }
});

test("accepts only canonical UTC ISO completion timestamps", () => {
  const completedAt = "2026-12-17T00:00:00.000Z";
  const stored = { ...validJourney, completedAt };
  assert.equal(
    parseLearningJourney(LEARNING_MEMORY_PREFIX + JSON.stringify(stored)).completedAt,
    completedAt,
  );
});
