import test from "node:test";
import assert from "node:assert/strict";
import { describeSpreadsheetCellValue } from "./spreadsheet-cell-value.mjs";

test("preserves literal values including zero and false", () => {
  assert.equal(describeSpreadsheetCellValue(0), "0");
  assert.equal(describeSpreadsheetCellValue(false), "false");
  assert.equal(describeSpreadsheetCellValue("SKU-01"), "SKU-01");
});

test("includes formula and cached result when present", () => {
  assert.equal(
    describeSpreadsheetCellValue({ formula: "SUM(B2:B4)", result: 18 }),
    "formula =SUM(B2:B4); cached value 18",
  );
});

test("does not invent a cached value for formulas without one", () => {
  assert.equal(
    describeSpreadsheetCellValue({ formula: "A1*B1" }),
    "formula =A1*B1; cached value unavailable",
  );
});

test("handles shared formulas, Excel errors, rich text and dates", () => {
  assert.equal(
    describeSpreadsheetCellValue({ sharedFormula: "C2", result: 12 }),
    "shared formula C2; cached value 12",
  );
  assert.equal(describeSpreadsheetCellValue({ error: "#DIV/0!" }), "Excel error #DIV/0!");
  assert.equal(
    describeSpreadsheetCellValue({ richText: [{ text: "Inventory " }, { text: "total" }] }),
    "Inventory total",
  );
  assert.equal(
    describeSpreadsheetCellValue(new Date("2026-01-02T00:00:00.000Z")),
    "2026-01-02T00:00:00.000Z",
  );
});
