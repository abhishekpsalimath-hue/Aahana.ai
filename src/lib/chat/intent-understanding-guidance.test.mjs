import test from "node:test";
import assert from "node:assert/strict";
import { getIntentUnderstandingGuidance } from "./intent-understanding-guidance.mjs";

test("general assistance understands imperfect everyday language and context", () => {
  const [guidance] = getIntentUnderstandingGuidance("solve");
  assert.match(guidance, /fragments, typos, missing punctuation/);
  assert.match(guidance, /Kannada-English and Hindi-English code-switching/);
  assert.match(guidance, /Preserve the user's language and script preference/);
  assert.match(guidance, /relevant conversation context/);
  assert.match(guidance, /latest explicit instruction/);
  assert.match(guidance, /safe, reversible assumptions/);
});

test("an explicit requested output language or script overrides detected input language", () => {
  const [guidance] = getIntentUnderstandingGuidance("write");
  assert.match(guidance, /unless the user explicitly requests a different response language or script/);
  assert.match(guidance, /explicit target-language or target-script instruction always takes precedence/);
});

test("consequential actions require clarification instead of guessed permission", () => {
  const [guidance] = getIntentUnderstandingGuidance("build");
  assert.match(guidance, /Never guess permission/);
  assert.match(guidance, /payment, publication or deletion/);
});

test("all Assistance modes receive guidance while Student Mode remains isolated", () => {
  for (const mode of ["solve", "create", "write", "build", "improve"]) {
    assert.equal(getIntentUnderstandingGuidance(mode).length, 1);
  }
  assert.deepEqual(getIntentUnderstandingGuidance("learn"), []);
});
