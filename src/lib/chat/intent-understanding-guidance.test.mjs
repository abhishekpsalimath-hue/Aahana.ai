import test from "node:test";
import assert from "node:assert/strict";
import { getIntentUnderstandingGuidance } from "./intent-understanding-guidance.mjs";

test("general assistance receives everyday-language and context guidance", () => {
  const [guidance] = getIntentUnderstandingGuidance("solve");
  assert.match(guidance, /typos/);
  assert.match(guidance, /relevant conversation context/);
  assert.match(guidance, /latest explicit instruction/);
  assert.match(guidance, /safe, reversible assumptions/);
});

test("consequential actions require clarification rather than guessed permission", () => {
  const [guidance] = getIntentUnderstandingGuidance("build");
  assert.match(guidance, /Never guess permission/);
  assert.match(guidance, /publication or deletion/);
});

test("Student Mode receives no added general-assistant guidance", () => {
  assert.deepEqual(getIntentUnderstandingGuidance("learn"), []);
});
