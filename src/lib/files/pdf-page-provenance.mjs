/**
 * Prefix extracted PDF text with its one-based source page number.
 * The marker is retained in the bounded extraction text sent to the assistant.
 */
export function formatPdfPageText(pageNumber, text) {
  if (!Number.isInteger(pageNumber) || pageNumber < 1) {
    throw new TypeError("PDF page number must be a positive integer.");
  }
  if (typeof text !== "string") {
    throw new TypeError("PDF page text must be a string.");
  }
  const normalized = text.replace(/\u0000/g, "").trim();
  return normalized ? `[PDF PAGE ${pageNumber}]\n${normalized}` : "";
}
