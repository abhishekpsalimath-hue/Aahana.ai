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


test("never splits a supplementary Unicode character at a hard chunk boundary", () => {
  const input = "a".repeat(39) + "😀" + " rest of the sentence continues beyond the chunk limit";
  const chunks = splitSpeechText(input, 40);
  assert.ok(chunks.every((chunk) => !/[\\uD800-\\uDBFF]$/.test(chunk)));
  assert.ok(chunks.every((chunk) => !/^[\\uDC00-\\uDFFF]/.test(chunk)));
  assert.equal(chunks.join(""), input);
  assert.equal(chunks.join("").includes("😀"), true);
});

test("keeps emoji and other supplementary characters intact in long single tokens", () => {
  const input = "x".repeat(39) + "🚀" + "y".repeat(90);
  const chunks = splitSpeechText(input, 40);
  assert.equal(chunks.join(" "), input);
  assert.ok(chunks.every((chunk) => !/[\\uD800-\\uDBFF]$/.test(chunk)));
  assert.ok(chunks.every((chunk) => !/^[\\uDC00-\\uDFFF]/.test(chunk)));
});
