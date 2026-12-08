/** Normalize extracted document text without deleting ordinary letters. */
export function normalizeExtractedDocumentText(value) {
  return typeof value === "string" ? value.replace(/\u0000/g, "").trim() : "";
}

/** Keep spreadsheet cell values on one line while preserving their text. */
export function normalizeSpreadsheetCellText(value) {
  return String(value ?? "").replace(/[\t\r\n]+/g, " ").trim();
}
