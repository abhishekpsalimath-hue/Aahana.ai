import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeExtractedDocumentText,
  normalizeSpreadsheetCellText,
} from "./document-text-normalization.mjs";

test("removes actual NUL characters from extracted document text", () => {
  assert.equal(normalizeExtractedDocumentText("Aahana\u0000 AI"), "Aahana AI");
});

test("trims extracted text but preserves literal backslash-u sequences", () => {
  assert.equal(normalizeExtractedDocumentText("  Aahana\\u0000 AI  "), "Aahana\\u0000 AI");
});

test("normalizes spreadsheet line breaks and tabs without deleting letters", () => {
  assert.equal(normalizeSpreadsheetCellText("Inventory\tturnover\r\nrate"), "Inventory turnover rate");
  assert.equal(normalizeSpreadsheetCellText("Returns and replenishment"), "Returns and replenishment");
});

test("handles empty and non-string extracted values safely", () => {
  assert.equal(normalizeExtractedDocumentText(null), "");
  assert.equal(normalizeExtractedDocumentText(" \u0000 "), "");
});


test("preserves multilingual text, punctuation and emoji while removing only NUL bytes", () => {
  const nul = String.fromCharCode(0);
  const input = "  ಕನ್ನಡ — हिंदी, 中文; punctuation! 😀" + nul + "  ";
  assert.equal(normalizeExtractedDocumentText(input), "ಕನ್ನಡ — हिंदी, 中文; punctuation! 😀");
});
