import test from "node:test";
import assert from "node:assert/strict";
import { createBoundedTextCollector } from "./bounded-extraction.mjs";

test("collects lines with separators while remaining within the exact character budget", () => {
  const output = createBoundedTextCollector(12);
  assert.equal(output.append("alpha"), true);
  assert.equal(output.append("beta"), true);
  assert.equal(output.text, "alpha\nbeta");
  assert.equal(output.length, 10);
  assert.equal(output.truncated, false);
});

test("truncates a line at the configured boundary and records the original size", () => {
  const output = createBoundedTextCollector(8);
  assert.equal(output.append("12345"), true);
  assert.equal(output.append("abcdef"), false);
  assert.equal(output.text, "12345\nab");
  assert.equal(output.length, 8);
  assert.equal(output.totalCharacters, 12);
  assert.equal(output.truncated, true);
});

test("does not grow after the limit is reached", () => {
  const output = createBoundedTextCollector(4);
  assert.equal(output.append("1234"), true);
  assert.equal(output.append("later"), false);
  assert.equal(output.text, "1234");
  assert.equal(output.truncated, true);
  assert.equal(output.length, 4);
});

test("rejects invalid limits", () => {
  for (const value of [0, -1, 1.5, "10", null]) {
    assert.throws(() => createBoundedTextCollector(value), TypeError);
  }
});

test("ignores empty, null and undefined chunks without adding separators", () => {
  const output = createBoundedTextCollector(8);
  assert.equal(output.append(""), false);
  assert.equal(output.append(null), false);
  assert.equal(output.append(undefined), false);
  assert.equal(output.text, "");
  assert.equal(output.totalCharacters, 0);
  assert.equal(output.truncated, false);
  assert.equal(output.append("ok"), true);
  assert.equal(output.text, "ok");
  assert.equal(output.totalCharacters, 2);
});

test("counts separator characters in the original size across multiple chunks", () => {
  const output = createBoundedTextCollector(20);
  output.append("one");
  output.append("two");
  output.append("three");
  assert.equal(output.text, "one\ntwo\nthree");
  assert.equal(output.totalCharacters, 13);
  assert.equal(output.length, 13);
  assert.equal(output.truncated, false);
});

test("does not split a supplementary Unicode character at the extraction boundary", () => {
  const output = createBoundedTextCollector(1);
  assert.equal(output.append("😀x"), false);
  assert.equal(output.text, "");
  assert.equal(output.length, 0);
  assert.equal(output.totalCharacters, 3);
  assert.equal(output.truncated, true);
});

test("preserves complete Unicode characters when truncation follows them", () => {
  const output = createBoundedTextCollector(3);
  assert.equal(output.append("a😀x"), false);
  assert.equal(output.text, "a😀");
  assert.equal(output.length, 3);
  assert.equal([...output.text].length, 2);
  assert.equal(output.truncated, true);
});

test("does not emit an isolated low surrogate at the extraction boundary", () => {
  const output = createBoundedTextCollector(1);
  assert.equal(output.append("\uDC00x"), false);
  assert.equal(output.text, "");
  assert.equal(output.length, 0);
  assert.equal(output.totalCharacters, 2);
  assert.equal(output.truncated, true);
});

test("removes an unpaired low surrogate after otherwise valid text", () => {
  const output = createBoundedTextCollector(2);
  assert.equal(output.append("a\uDC00x"), false);
  assert.equal(output.text, "a");
  assert.equal(output.length, 1);
  assert.equal(output.truncated, true);
});

test("removes unpaired high surrogates inside accepted text", () => {
  const output = createBoundedTextCollector(3);
  assert.equal(output.append("a\uD800b"), false);
  assert.equal(output.text, "ab");
  assert.equal(output.length, 2);
  assert.equal(output.totalCharacters, 3);
  assert.equal(output.truncated, true);
});

test("preserves valid surrogate pairs beside malformed surrogate code units", () => {
  const output = createBoundedTextCollector(6);
  assert.equal(output.append("a\uD800😀\uDC00b"), false);
  assert.equal(output.text, "a😀b");
  assert.equal(output.length, 4);
  assert.equal(output.truncated, true);
});
