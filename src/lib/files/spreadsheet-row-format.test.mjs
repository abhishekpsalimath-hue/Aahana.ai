import test from "node:test";
import assert from "node:assert/strict";
import { formatSpreadsheetRow, spreadsheetColumnLabel } from "./spreadsheet-row-format.mjs";

test("converts spreadsheet column numbers to Excel labels", () => {
  assert.equal(spreadsheetColumnLabel(1), "A");
  assert.equal(spreadsheetColumnLabel(26), "Z");
  assert.equal(spreadsheetColumnLabel(27), "AA");
  assert.equal(spreadsheetColumnLabel(30), "AD");
  assert.equal(spreadsheetColumnLabel(702), "ZZ");
});

test("formats non-empty cells with stable worksheet coordinates", () => {
  assert.equal(formatSpreadsheetRow(4, [
    { columnNumber: 1, value: "SKU-01" },
    { columnNumber: 2, value: " 12 " },
    { columnNumber: 3, value: "" },
    { columnNumber: 30, value: "In stock" },
  ]), "A4=SKU-01 | B4=12 | AD4=In stock");
});

test("omits empty rows and rejects invalid row/cell inputs", () => {
  assert.equal(formatSpreadsheetRow(1, [{ columnNumber: 1, value: " " }]), "");
  assert.throws(() => formatSpreadsheetRow(0, []), TypeError);
  assert.throws(() => formatSpreadsheetRow(1, null), TypeError);
  assert.throws(() => spreadsheetColumnLabel(0), TypeError);
});

test("enforces Excel worksheet row and column limits", () => {
  assert.equal(spreadsheetColumnLabel(16384), "XFD");
  assert.throws(() => spreadsheetColumnLabel(16385), RangeError);
  assert.throws(() => formatSpreadsheetRow(1048577, []), RangeError);
  assert.throws(() => formatSpreadsheetRow(1, [
    { columnNumber: 16385, value: "outside worksheet" },
  ]), RangeError);
});
