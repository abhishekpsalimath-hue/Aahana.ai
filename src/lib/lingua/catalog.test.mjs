import test from "node:test";
import assert from "node:assert/strict";
import { LINGUA_LANGUAGES, LINGUA_SECTIONS, getLinguaLanguage, getLinguaSection } from "./catalog.mjs";

test("Lingua publishes exactly the 15 approved launch languages", () => {
  assert.equal(LINGUA_LANGUAGES.length, 15);
  assert.equal(new Set(LINGUA_LANGUAGES.map((item) => item.id)).size, 15);
  for (const id of ["en", "kn", "hi", "te", "ta", "ml", "mr", "bn", "es", "fr", "de", "ja", "ko", "zh", "ar"]) {
    assert.ok(getLinguaLanguage(id));
  }
});

test("Lingua exposes all eight agreed learning sections", () => {
  assert.deepEqual(LINGUA_SECTIONS.map((item) => item.id), [
    "speaking", "lessons", "vocabulary", "grammar", "listening", "writing", "roleplay", "progress",
  ]);
  assert.equal(new Set(LINGUA_SECTIONS.map((item) => item.id)).size, 8);
});

test("unknown language and section identifiers are rejected", () => {
  assert.equal(getLinguaLanguage("xx"), null);
  assert.equal(getLinguaSection("unknown"), null);
});
