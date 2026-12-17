import test from "node:test";
import assert from "node:assert/strict";
import { INTENT_EVALUATION_CASES } from "./intent-evaluation-cases.mjs";

test("intent corpus contains 20 unique, stable task IDs", () => {
  const ids = INTENT_EVALUATION_CASES.map((item) => item.id);
  assert.equal(ids.length, 20);
  assert.equal(new Set(ids).size, ids.length);
});

test("every intent is represented by clear, simple, typo-heavy and contextual wording", () => {
  for (const item of INTENT_EVALUATION_CASES) {
    assert.ok(item.intent.trim(), item.id);
    assert.ok(item.expectedOutcome.trim(), item.id);
    assert.ok(item.clarification.trim(), item.id);
    for (const variant of ["clear", "simple", "typo", "contextual", "voice", "hindiEnglish"]) {
      assert.ok(item.variants[variant].trim().length >= 8, `${item.id}: missing ${variant}`);
    }
  }
});

test("corpus covers the main natural-language interaction categories", () => {
  const categories = new Set(INTENT_EVALUATION_CASES.map((item) => item.category));
  for (const category of ["context", "language", "writing", "creative", "research", "files", "build", "reasoning", "safety", "memory", "planning"]) {
    assert.ok(categories.has(category), `missing category: ${category}`);
  }
});

test("the corpus contains 120 distinct prompt variants", () => {
  const prompts = INTENT_EVALUATION_CASES.flatMap((item) => Object.values(item.variants));
  assert.equal(prompts.length, 120);
  assert.equal(new Set(prompts.map((prompt) => prompt.toLowerCase())).size, prompts.length);
});

test("consequential and ambiguous requests carry explicit clarification expectations", () => {
  const recipient = INTENT_EVALUATION_CASES.find((item) => item.id === "clarify-recipient");
  const ambiguous = INTENT_EVALUATION_CASES.find((item) => item.id === "ambiguous-reference");
  assert.equal(recipient.clarification, "required_recipient_confirmation");
  assert.equal(ambiguous.clarification, "ask_if_multiple_plausible_referents");
});

test("spoken variants cover Kannada and Hindi transliteration without forcing script conversion", () => {
  const spoken = INTENT_EVALUATION_CASES.map((item) => item.variants.voice);
  assert.ok(spoken.some((prompt) => /maadu|heli|madi|maatra/i.test(prompt)));
  assert.ok(spoken.some((prompt) => /continue|start inda beda/i.test(prompt)));
  const hindi = INTENT_EVALUATION_CASES.map((item) => item.variants.hindiEnglish);
  assert.equal(hindi.length, 20);
  assert.ok(hindi.every((prompt) => prompt.trim().length >= 8));
  assert.ok(hindi.some((prompt) => /karo|bana|samjhao|batao/i.test(prompt)));
});
