export function spreadsheetColumnLabel(columnNumber) {
  if (!Number.isInteger(columnNumber) || columnNumber < 1) {
    throw new TypeError("columnNumber must be a positive integer.");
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
  if (!Array.isArray(cells)) throw new TypeError("cells must be an array.");

  const entries = cells
    .filter((cell) => cell && Number.isInteger(cell.columnNumber) && cell.columnNumber > 0 && String(cell.value ?? "").trim())
    .map((cell) => `${spreadsheetColumnLabel(cell.columnNumber)}${rowNumber}=${String(cell.value).trim()}`);

  return entries.length ? entries.join(" | ") : "";
}
