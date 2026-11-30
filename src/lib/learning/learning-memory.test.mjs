import test from "node:test";
import assert from "node:assert/strict";
import {
  LEARNING_MEMORY_PREFIX,
  parseLearningJourney,
  serializeLearningJourney,
  validateLearningJourney,
} from "./learning-memory.js";

const validJourney = {
  title: "The water cycle",
  subject: "Science",
  gradeBand: "primary",
  curriculum: "Not specified",
  language: "Use my language",
  sceneCount: 2,
  attempts: 3,
  adaptedScenes: 1,
  exploredScenes: 2,
  scenes: [
    { caption: "Evaporation", alternateExplanationUsed: false },
    { caption: "Condensation", alternateExplanationUsed: true },
  ],
};

test("validates and round-trips completed learning journeys", () => {
  const journey = validateLearningJourney(validJourney);
  assert.equal(journey.sceneCount, 2);
  assert.equal(journey.exploredScenes, 2);
  const parsed = parseLearningJourney(serializeLearningJourney(journey));
  assert.equal(parsed.title, journey.title);
  assert.equal(parsed.completedAt, journey.completedAt);
});

test("rejects incomplete, excessive, or malformed learning journey payloads", () => {
  assert.equal(validateLearningJourney(null), null);
  assert.equal(validateLearningJourney({ ...validJourney, exploredScenes: 1 }), null);
  assert.equal(validateLearningJourney({ ...validJourney, sceneCount: 7 }), null);
  assert.equal(validateLearningJourney({ ...validJourney, scenes: [{ caption: "", alternateExplanationUsed: false }] }), null);
});

test("rejects invalid, impossible, and non-canonical stored completion timestamps", () => {
  const journey = validateLearningJourney(validJourney);
  for (const completedAt of ["not-a-date", "2026-02-30T12:00:00.000Z", "2026-12-01T12:00:00Z", "x".repeat(31)]) {
    const content = LEARNING_MEMORY_PREFIX + JSON.stringify({ ...journey, completedAt });
    assert.equal(parseLearningJourney(content), null);
  }
});

test("rejects records outside the learning journey namespace", () => {
  assert.equal(parseLearningJourney("other:" + JSON.stringify(validJourney)), null);
});
