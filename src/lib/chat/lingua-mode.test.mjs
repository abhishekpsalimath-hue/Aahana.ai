import test from "node:test";
import assert from "node:assert/strict";
import { getLinguaSpeechCapabilities, isLinguaLanguage, LINGUA_LANGUAGES } from "./lingua-mode.mjs";

test("Lingua exposes the initial multilingual practice language set", () => {
  assert.equal(LINGUA_LANGUAGES.length, 15);
  assert.ok(isLinguaLanguage("kn-IN"));
  assert.ok(isLinguaLanguage("ja-JP"));
  assert.ok(isLinguaLanguage("mr-IN"));
  assert.ok(isLinguaLanguage("bn-IN"));
  assert.equal(isLinguaLanguage("xx-XX"), false);
});

test("Lingua detects browser speech support without assuming it exists", () => {
  assert.deepEqual(getLinguaSpeechCapabilities({}), { recognition: false, synthesis: false });
  assert.deepEqual(getLinguaSpeechCapabilities({
    SpeechRecognition: function SpeechRecognition() {},
    speechSynthesis: {},
    SpeechSynthesisUtterance: function SpeechSynthesisUtterance() {},
  }), { recognition: true, synthesis: true });
  assert.deepEqual(getLinguaSpeechCapabilities({
    webkitSpeechRecognition: function SpeechRecognition() {},
  }), { recognition: true, synthesis: false });
});
