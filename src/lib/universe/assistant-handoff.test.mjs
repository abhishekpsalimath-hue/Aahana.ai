import test from "node:test";
import assert from "node:assert/strict";
import { buildUniverseAssistantHref, readUniverseAssistantPrompt, MAX_UNIVERSE_HANDOFF_LENGTH } from "./assistant-handoff.mjs";

test("builds a safe Assistant handoff URL and round-trips Unicode and reserved characters", () => {
  const prompt = "Explain black holes & space-time — what about 50%?";
  const href = buildUniverseAssistantHref(prompt);
  assert.ok(href.startsWith("/?universePrompt="));
  assert.equal(readUniverseAssistantPrompt(href.slice(1)), prompt);
});

test("rejects blank, non-string, and over-limit handoff prompts", () => {
  assert.equal(buildUniverseAssistantHref("  "), null);
  assert.equal(buildUniverseAssistantHref(null), null);
  assert.equal(buildUniverseAssistantHref("x".repeat(MAX_UNIVERSE_HANDOFF_LENGTH + 1)), null);
});

test("ignores absent and oversized query parameters", () => {
  assert.equal(readUniverseAssistantPrompt("?other=value"), null);
  assert.equal(readUniverseAssistantPrompt("?universePrompt=" + "x".repeat(MAX_UNIVERSE_HANDOFF_LENGTH + 1)), null);
});
