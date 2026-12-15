import ExcelJS from "exceljs";
import { createBoundedTextCollector } from "./bounded-extraction.mjs";
import { normalizeSpreadsheetCellText } from "./document-text-normalization.mjs";
import { formatSpreadsheetRow } from "./spreadsheet-row-format.mjs";

const DEFAULT_MAX_CHARACTERS = 14000;
const DEFAULT_MAX_WORKSHEETS = 8;
const DEFAULT_MAX_ROWS = 200;
const DEFAULT_MAX_COLUMNS = 30;

/**
 * Extract a bounded, worksheet-aware text representation from an XLSX buffer.
 * Each non-empty value retains its original cell coordinate for answer grounding.
 */
export async function extractSpreadsheetText(buffer, options = {}) {
  if (!Buffer.isBuffer(buffer) && !(buffer instanceof Uint8Array)) {
    throw new TypeError("buffer must be a Buffer or Uint8Array.");
  }
  const maxCharacters = options.maxCharacters ?? DEFAULT_MAX_CHARACTERS;
  const maxWorksheets = options.maxWorksheets ?? DEFAULT_MAX_WORKSHEETS;
  const maxRows = options.maxRows ?? DEFAULT_MAX_ROWS;
  const maxColumns = options.maxColumns ?? DEFAULT_MAX_COLUMNS;
  for (const [name, value] of Object.entries({ maxCharacters, maxWorksheets, maxRows, maxColumns })) {
    if (!Number.isInteger(value) || value < 1) throw new TypeError(`${name} must be a positive integer.`);
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const output = createBoundedTextCollector(maxCharacters);
  const sheets = workbook.worksheets.slice(0, maxWorksheets);

  for (const sheet of sheets) {
    if (!output.append(`SHEET: ${sheet.name}`)) break;
    const rowLimit = Math.min(sheet.rowCount || 0, maxRows);
    const columnLimit = Math.min(sheet.columnCount || 0, maxColumns);
    for (let rowNumber = 1; rowNumber <= rowLimit; rowNumber++) {
      const row = sheet.getRow(rowNumber);
      const cells = [];
      for (let columnNumber = 1; columnNumber <= columnLimit; columnNumber++) {
        const cell = row.getCell(columnNumber);
        const value = cell.text || (cell.value == null ? "" : String(cell.value));
        cells.push({ columnNumber, value: normalizeSpreadsheetCellText(value) });
      }
      const formattedRow = formatSpreadsheetRow(rowNumber, cells);
      if (formattedRow && !output.append(formattedRow)) break;
    }
    if (output.truncated) break;
  }

  if (workbook.worksheets.length > maxWorksheets && !output.truncated) {
    output.append(`[Only the first ${maxWorksheets} worksheets were included.]`);
  }

  return {
    text: output.text,
    truncated: output.truncated || workbook.worksheets.length > maxWorksheets,
    extractedCharacters: output.totalCharacters,
  };
}
