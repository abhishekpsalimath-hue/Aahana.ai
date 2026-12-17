import test from "node:test";
import assert from "node:assert/strict";
import { getAiProviderConfig } from "./ai-provider-config.mjs";

test("keeps the existing Groq default unchanged", () => {
  assert.deepEqual(getAiProviderConfig({}), {
    provider: "groq",
    isGroq: true,
    isGemini: false,
    model: "openai/gpt-oss-120b",
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
  });
});

test("selects Gemini API endpoint and model without changing Gateway model settings", () => {
  assert.deepEqual(getAiProviderConfig({
    AAHANA_AI_PROVIDER: "gemini",
    AAHANA_MODEL: "openai/ignored-model",
  }), {
    provider: "gemini",
    isGroq: false,
    isGemini: true,
    model: "gemini-4-hydrogen",
    endpoint: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
  });
});

test("allows a configured Gemini model", () => {
  const config = getAiProviderConfig({
    AAHANA_AI_PROVIDER: "gemini",
    AAHANA_GEMINI_MODEL: "gemini-3.8-flash",
  });
  assert.equal(config.model, "gemini-3.8-flash");
});

test("preserves the existing Vercel Gateway path for non-Groq, non-Gemini providers", () => {
  assert.deepEqual(getAiProviderConfig({
    AAHANA_AI_PROVIDER: "vercel",
    AAHANA_MODEL: "openai/gpt-4.1-nano",
  }), {
    provider: "vercel",
    isGroq: false,
    isGemini: false,
    model: "openai/gpt-4.1-nano",
    endpoint: "https://ai-gateway.vercel.sh/v1/chat/completions",
  });
});
