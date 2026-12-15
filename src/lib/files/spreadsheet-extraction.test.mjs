import test from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { extractSpreadsheetText } from "./spreadsheet-extraction.mjs";

async function makeWorkbook() {
  const workbook = new ExcelJS.Workbook();
  const inventory = workbook.addWorksheet("Inventory");
  inventory.getCell("A1").value = "SKU";
  inventory.getCell("B1").value = "Quantity";
  inventory.getCell("A4").value = "SKU-01";
  inventory.getCell("B4").value = 12;
  inventory.getCell("AD4").value = "In stock";
  const summary = workbook.addWorksheet("Summary");
  summary.getCell("C2").value = "Total";
  summary.getCell("D2").value = 12;
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

test("extracts worksheet names and original cell coordinates from sparse workbooks", async () => {
  const result = await extractSpreadsheetText(await makeWorkbook());
  assert.match(result.text, /SHEET: Inventory/);
  assert.match(result.text, /A4=SKU-01 \| B4=12 \| AD4=In stock/);
  assert.match(result.text, /SHEET: Summary/);
  assert.match(result.text, /C2=Total \| D2=12/);
  assert.equal(result.truncated, false);
});

test("reports truncation when the extracted workbook exceeds configured bounds", async () => {
  const result = await extractSpreadsheetText(await makeWorkbook(), { maxCharacters: 35 });
  assert.equal(result.truncated, true);
  assert.ok(result.text.length <= 35);
});

test("limits worksheet count and records that later sheets were omitted", async () => {
  const result = await extractSpreadsheetText(await makeWorkbook(), { maxWorksheets: 1 });
  assert.equal(result.truncated, true);
  assert.match(result.text, /Only the first 1 worksheets were included/);
  assert.doesNotMatch(result.text, /SHEET: Summary/);
});

test("rejects invalid input and extraction limits", async () => {
  await assert.rejects(() => extractSpreadsheetText("not a buffer"), TypeError);
  await assert.rejects(() => extractSpreadsheetText(Buffer.from("x"), { maxRows: 0 }), TypeError);
});
