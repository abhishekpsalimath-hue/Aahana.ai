import test from "node:test";
import assert from "node:assert/strict";
import { LINGUA_LANGUAGES, LINGUA_SECTIONS, getLinguaLanguage, isLinguaLanguageCode } from "./lingua-catalog.mjs";

test("Lingua exposes exactly the 15 founder-approved launch languages", () => {
  assert.equal(LINGUA_LANGUAGES.length, 15);
  assert.deepEqual(LINGUA_LANGUAGES.map(({ code }) => code), [
    "en", "kn", "hi", "te", "ta", "ml", "mr", "bn", "es", "fr", "de", "ja", "ko", "zh", "ar",
  ]);
  assert.equal(new Set(LINGUA_LANGUAGES.map(({ code }) => code)).size, 15);
});

test("every launch language has a display name and native-script label", () => {
  for (const language of LINGUA_LANGUAGES) {
    assert.ok(language.name.trim());
    assert.ok(language.nativeName.trim());
  }
});

test("Lingua presents all eight agreed starter learning areas", () => {
  assert.deepEqual(LINGUA_SECTIONS.map(({ id }) => id), [
    "speaking", "lessons", "vocabulary", "grammar", "listening", "writing", "roleplay", "progress",
  ]);
  assert.equal(LINGUA_SECTIONS.length, 8);
});

test("language lookup rejects unknown and malformed codes", () => {
  assert.equal(getLinguaLanguage("kn")?.name, "Kannada");
  assert.equal(isLinguaLanguageCode("ar"), true);
  assert.equal(LINGUA_LANGUAGES.find(({ code }) => code === "ar")?.direction, "rtl");
  assert.ok(LINGUA_LANGUAGES.every(({ direction }) => direction === "ltr" || direction === "rtl"));
  assert.ok(LINGUA_LANGUAGES.filter(({ code }) => code !== "ar").every(({ direction }) => direction !== "rtl"));
  assert.equal(getLinguaLanguage("xx"), null);
  assert.equal(isLinguaLanguageCode(""), false);
  assert.equal(isLinguaLanguageCode(null), false);
});

test("Lingua catalog arrays and entries are immutable", () => {
  assert.equal(Object.isFrozen(LINGUA_LANGUAGES), true);
  assert.equal(Object.isFrozen(LINGUA_SECTIONS), true);
  assert.ok(LINGUA_LANGUAGES.every((language) => Object.isFrozen(language)));
  assert.ok(LINGUA_SECTIONS.every((section) => Object.isFrozen(section)));
});
