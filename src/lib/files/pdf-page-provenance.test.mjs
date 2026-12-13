import test from "node:test";
import assert from "node:assert/strict";
import { formatPdfPageText } from "./pdf-page-provenance.mjs";

test("adds a stable one-based page marker to extracted text", () => {
  assert.equal(formatPdfPageText(3, "  Revenue increased.  "), "[PDF PAGE 3]\nRevenue increased.");
});

test("returns an empty string for pages with no readable text", () => {
  assert.equal(formatPdfPageText(1, " \u0000 "), "");
});

test("rejects invalid page numbers and non-string page text", () => {
  for (const pageNumber of [0, -1, 1.5, "1", null]) {
    assert.throws(() => formatPdfPageText(pageNumber, "text"), TypeError);
  }
  assert.throws(() => formatPdfPageText(1, null), TypeError);
});
