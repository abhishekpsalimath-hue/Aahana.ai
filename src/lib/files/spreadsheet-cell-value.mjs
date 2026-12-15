/**
 * Render an ExcelJS cell value without silently losing formula provenance.
 * Formula results are included only when the workbook contains a cached result.
 */
export function describeSpreadsheetCellValue(value, formattedText = "") {
  if (value == null) return "";

  if (value instanceof Date) return value.toISOString();

  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  if (Array.isArray(value?.richText)) {
    return value.richText.map((run) => String(run?.text ?? "")).join("");
  }

  if (typeof value === "object" && typeof value.formula === "string") {
    const formula = value.formula.startsWith("=") ? value.formula : `=${value.formula}`;
    const hasCachedResult = Object.prototype.hasOwnProperty.call(value, "result") && value.result != null;
    const cached = hasCachedResult
      ? describeSpreadsheetCellValue(value.result)
      : "";
    return hasCachedResult
      ? `formula ${formula}; cached value ${cached}`
      : `formula ${formula}; cached value unavailable`;
  }

  if (typeof value === "object" && typeof value.sharedFormula === "string") {
    const formula = `shared formula ${value.sharedFormula}`;
    const hasCachedResult = Object.prototype.hasOwnProperty.call(value, "result") && value.result != null;
    return hasCachedResult
      ? `${formula}; cached value ${describeSpreadsheetCellValue(value.result)}`
      : `${formula}; cached value unavailable`;
  }

  if (typeof value === "object" && typeof value.error === "string") {
    return `Excel error ${value.error}`;
  }

  if (typeof value === "object" && typeof value.text === "string") {
    return value.text;
  }

  return String(formattedText || "");
}
