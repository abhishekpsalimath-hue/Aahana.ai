import test from "node:test";
import assert from "node:assert/strict";
import {
  extractBoundedPdfText,
  MAX_PDF_PAGES_FOR_ANALYSIS,
  MAX_PDF_EXTRACTED_CHARACTERS,
} from "./pdf-extraction.mjs";

const samplePdf = Buffer.from("%PDF-1.7\nfixture");

test("passes the configured page ceiling to the parser", async () => {
  let receivedOptions;
  const result = await extractBoundedPdfText(samplePdf, {
    parsePdf: async (buffer, options) => {
      assert.deepEqual(buffer, samplePdf);
      receivedOptions = options;
      return { text: "First page\nSecond page", numpages: 2 };
    },
    maxPages: 2,
  });
  assert.deepEqual(receivedOptions, { max: 2 });
  assert.equal(result.text, "First page\nSecond page");
  assert.equal(result.pageCount, 2);
  assert.equal(result.truncated, false);
});

test("marks a document truncated when its page count exceeds the parse ceiling", async () => {
  const result = await extractBoundedPdfText(samplePdf, {
    parsePdf: async (_buffer, options) => {
      assert.equal(options.max, 3);
      return { text: "Only bounded page text", numpages: 12 };
    },
    maxPages: 3,
  });
  assert.equal(result.pageCount, 12);
  assert.equal(result.truncated, true);
});

test("caps extracted characters and reports the original extracted length", async () => {
  const result = await extractBoundedPdfText(samplePdf, {
    parsePdf: async () => ({ text: "abcdefghij", numpages: 1 }),
    maxCharacters: 6,
  });
  assert.equal(result.text, "abcdef");
  assert.equal(result.extractedCharacters, 10);
  assert.equal(result.truncated, true);
});

test("keeps an exact-boundary extraction untruncated", async () => {
  const result = await extractBoundedPdfText(samplePdf, {
    parsePdf: async () => ({ text: "123456", numpages: 1 }),
    maxCharacters: 6,
  });
  assert.equal(result.text, "123456");
  assert.equal(result.truncated, false);
});

test("treats missing parser text as an empty extraction", async () => {
  const result = await extractBoundedPdfText(samplePdf, {
    parsePdf: async () => ({ numpages: 0 }),
  });
  assert.equal(result.text, "");
  assert.equal(result.extractedCharacters, 0);
  assert.equal(result.truncated, false);
});

test("rejects empty buffers, missing parsers and invalid bounds before parsing", async () => {
  const parser = async () => { throw new Error("must not be called"); };
  await assert.rejects(extractBoundedPdfText(Buffer.alloc(0), { parsePdf: parser }), /non-empty PDF/);
  await assert.rejects(extractBoundedPdfText(samplePdf), /parser function/);
  await assert.rejects(extractBoundedPdfText(samplePdf, { parsePdf: parser, maxPages: 0 }), /maxPages/);
  await assert.rejects(extractBoundedPdfText(samplePdf, { parsePdf: parser, maxCharacters: 0 }), /maxCharacters/);
});

test("propagates malformed and password-protected parser failures to the route boundary", async () => {
  const failure = new Error("Invalid PDF structure or password required");
  await assert.rejects(
    extractBoundedPdfText(samplePdf, { parsePdf: async () => { throw failure; } }),
    error => error === failure,
  );
});

test("production defaults impose finite page and character budgets", () => {
  assert.equal(MAX_PDF_PAGES_FOR_ANALYSIS, 50);
  assert.equal(MAX_PDF_EXTRACTED_CHARACTERS, 14_000);
});

test("does not split a supplementary Unicode character at the text boundary", async () => {
  const value = "a".repeat(5) + "🚀tail";
  const result = await extractBoundedPdfText(samplePdf, {
    parsePdf: async () => ({ text: value, numpages: 1 }),
    maxCharacters: 6,
  });
  assert.equal(result.text, "aaaaa");
  assert.equal(result.extractedCharacters, value.length);
  assert.equal(result.truncated, true);
  assert.doesNotMatch(result.text, /[\\uD800-\\uDBFF]$/u);
});
