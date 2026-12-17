import test from "node:test";
import assert from "node:assert/strict";
import { splitSpeechText } from "./speech-utterance-chunks.mjs";

test("splits long replies at sentence boundaries when practical", () => {
  const chunks = splitSpeechText("First sentence ends here. Second sentence continues with useful detail. Third sentence closes the thought.", 55);
  assert.deepEqual(chunks, ["First sentence ends here.", "Second sentence continues with useful detail.", "Third sentence closes the thought."]);
});

test("keeps every chunk bounded and preserves all words", () => {
  const input = Array.from({ length: 90 }, (_, index) => `word${index}`).join(" ");
  const chunks = splitSpeechText(input, 80);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((chunk) => chunk.length <= 80 && chunk.length > 0));
  assert.equal(chunks.join("").replace(/\\s/gu, ""), input.replace(/\\s/gu, ""));
});

test("handles empty input, invalid limits, and a single oversized token", () => {
  assert.deepEqual(splitSpeechText("   "), []);
  assert.deepEqual(splitSpeechText("short", 10), ["short"]);
  assert.deepEqual(splitSpeechText("x".repeat(500), 50).map((chunk) => chunk.length), Array(10).fill(50));
});

test("normalizes whitespace without losing spoken words", () => {
  assert.deepEqual(splitSpeechText("  Hello\n\tthere.   How are you? "), ["Hello there. How are you?"]);
});



function hasUnpairedSurrogate(value) {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
      index += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

test("never splits a supplementary Unicode character at a hard chunk boundary", () => {
  const input = "a".repeat(39) + "😀" + " rest of the sentence continues beyond the chunk limit";
  const chunks = splitSpeechText(input, 40);
  assert.ok(chunks.every((chunk) => !hasUnpairedSurrogate(chunk)));
  assert.equal(chunks.join(""), input);
  assert.ok(chunks.some((chunk) => chunk.includes("😀")));
});

test("keeps emoji and other supplementary characters intact in long single tokens", () => {
  const input = "x".repeat(39) + "🚀" + "y".repeat(90);
  const chunks = splitSpeechText(input, 40);
  assert.equal(chunks.join(""), input);
  assert.ok(chunks.every((chunk) => !hasUnpairedSurrogate(chunk)));
  assert.ok(chunks.every((chunk) => chunk.length <= 40));
});
