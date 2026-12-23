const MAX_EXCEL_COLUMN = 16384; // XFD
const MAX_EXCEL_ROW = 1048576;

export function spreadsheetColumnLabel(columnNumber) {
  if (!Number.isInteger(columnNumber) || columnNumber < 1) {
    throw new TypeError("columnNumber must be a positive integer.");
  }
  if (columnNumber > MAX_EXCEL_COLUMN) {
    throw new RangeError("columnNumber exceeds the Excel worksheet limit (XFD).");
  }

  let value = columnNumber;
  let label = "";
  while (value > 0) {
    value -= 1;
    label = String.fromCharCode(65 + (value % 26)) + label;
    value = Math.floor(value / 26);
  }
  return label;
}

/**
 * Format non-empty spreadsheet cells with their worksheet coordinates so
 * downstream answers can point to a concrete row and cell instead of an
 * untraceable flattened value list.
 */
export function formatSpreadsheetRow(rowNumber, cells) {
  if (!Number.isInteger(rowNumber) || rowNumber < 1) {
    throw new TypeError("rowNumber must be a positive integer.");
  }
  if (rowNumber > MAX_EXCEL_ROW) {
    throw new RangeError("rowNumber exceeds the Excel worksheet limit.");
  }
  if (!Array.isArray(cells)) throw new TypeError("cells must be an array.");
  if (cells.some((cell) => cell && Number.isInteger(cell.columnNumber) && cell.columnNumber > MAX_EXCEL_COLUMN)) {
    throw new RangeError("A cell column exceeds the Excel worksheet limit (XFD).");
  }

  const entries = cells
    .filter((cell) => cell && Number.isInteger(cell.columnNumber) && cell.columnNumber > 0 && String(cell.value ?? "").trim())
    .map((cell) => `${spreadsheetColumnLabel(cell.columnNumber)}${rowNumber}=${String(cell.value).trim()}`);

  return entries.length ? entries.join(" | ") : "";
}
