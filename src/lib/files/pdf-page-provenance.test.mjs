import test from "node:test";
import assert from "node:assert/strict";
import { formatPdfPageText, joinPdfTextItems } from "./pdf-page-provenance.mjs";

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

test("preserves PDF line breaks using text-item baselines", () => {
  const items = [
    { str: "Quarterly", transform: [1, 0, 0, 1, 10, 700] },
    { str: "revenue", transform: [1, 0, 0, 1, 70, 700] },
    { str: "increased", transform: [1, 0, 0, 1, 10, 680] },
    { str: "by 12%", transform: [1, 0, 0, 1, 80, 680], hasEOL: true },
    { str: "year over year", transform: [1, 0, 0, 1, 10, 660] },
  ];
  assert.equal(joinPdfTextItems(items), "Quarterly revenue\nincreased by 12%\nyear over year");
});

test("handles missing PDF.js text-item coordinates safely", () => {
  assert.equal(joinPdfTextItems([{ str: "one" }, { str: "two" }]), "one two");
  assert.throws(() => joinPdfTextItems("not-an-array"), TypeError);
});

test("does not split a line for small PDF baseline rounding differences", () => {
  const items = [
    { str: "Gross", transform: [1, 0, 0, 1, 10, 700] },
    { str: "margin", transform: [1, 0, 0, 1, 50, 699.6] },
  ];
  assert.equal(joinPdfTextItems(items), "Gross margin");
});

test("preserves line boundaries carried by empty PDF.js text items", () => {
  const items = [
    { str: "Section heading", transform: [1, 0, 0, 1, 10, 700] },
    { str: "", transform: [1, 0, 0, 1, 10, 680], hasEOL: true },
    { str: "First paragraph", transform: [1, 0, 0, 1, 10, 660] },
  ];
  assert.equal(joinPdfTextItems(items), "Section heading\\nFirst paragraph");
});
