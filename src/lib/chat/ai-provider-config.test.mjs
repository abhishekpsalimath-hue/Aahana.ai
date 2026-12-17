import test from "node:test";
import assert from "node:assert/strict";
import { getAiProviderConfig } from "./ai-provider-config.mjs";

test("keeps the existing Groq default unchanged", () => {
  assert.deepEqual(getAiProviderConfig({}), {
    provider: "groq",
    isValid: true,
    isGroq: true,
    isGemini: false,
    model: "openai/gpt-oss-120b",
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
  });
});

test("selects Gemini endpoint and model without changing Gateway model settings", () => {
  assert.deepEqual(getAiProviderConfig({ AAHANA_AI_PROVIDER: "gemini", AAHANA_MODEL: "openai/ignored-model" }), {
    provider: "gemini",
    isValid: true,
    isGroq: false,
    isGemini: true,
    model: "gemini-3.8-flash",
    endpoint: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
  });
});

test("allows a configured Gemini model", () => {
  const config = getAiProviderConfig({ AAHANA_AI_PROVIDER: "gemini", AAHANA_GEMINI_MODEL: "gemini-3.8-flash" });
  assert.equal(config.model, "gemini-3.8-flash");
});

test("preserves the explicit Vercel Gateway provider", () => {
  assert.deepEqual(getAiProviderConfig({ AAHANA_AI_PROVIDER: "vercel", AAHANA_MODEL: "openai/gpt-4.1-nano" }), {
    provider: "vercel",
    isValid: true,
    isGroq: false,
    isGemini: false,
    model: "openai/gpt-4.1-nano",
    endpoint: "https://ai-gateway.vercel.sh/v1/chat/completions",
  });
});

test("normalizes supported provider names", () => {
  const config = getAiProviderConfig({ AAHANA_AI_PROVIDER: " GEMINI " });
  assert.equal(config.provider, "gemini");
  assert.equal(config.isValid, true);
});

test("fails closed for unknown, empty and malformed provider values", () => {
  for (const value of ["gemnii", "gateway", "", "   ", null, 42, {}]) {
    if (value === null) continue;
    const config = getAiProviderConfig({ AAHANA_AI_PROVIDER: value });
    assert.equal(config.isValid, false, `expected ${String(value)} to be rejected`);
    assert.equal(config.endpoint, null);
    assert.equal(config.model, "");
  }
});
