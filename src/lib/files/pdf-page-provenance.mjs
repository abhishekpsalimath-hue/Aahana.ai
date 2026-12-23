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

/**
 * Reconstruct line boundaries from PDF.js text items before page provenance
 * is attached. PDF text items are commonly emitted in reading order, with
 * their baseline Y coordinate in transform[5].
 */
export function joinPdfTextItems(items) {
  if (!Array.isArray(items)) {
    throw new TypeError("PDF text items must be an array.");
  }

  let text = "";
  let previousY = null;
  let previousHasEol = false;

  for (const item of items) {
    const value = typeof item?.str === "string" ? item.str : "";
    if (!value) {
      // PDF.js may emit empty text items carrying the end-of-line marker.
      // Preserve that boundary so the next visible item starts on a new line.
      if (item?.hasEOL) previousHasEol = true;
      continue;
    }

    const y = Array.isArray(item.transform) && Number.isFinite(item.transform[5])
      ? item.transform[5]
      : null;

    if (text) {
      const lineBreak = previousHasEol || (y !== null && previousY !== null && Math.abs(y - previousY) > 1.5);
      if (lineBreak) {
        text += "\n";
      } else if (!/\s$/.test(text) && !/^\s/.test(value)) {
        text += " ";
      }
    }

    text += value;
    previousY = y;
    previousHasEol = Boolean(item.hasEOL);
  }

  return text.trim();
}
