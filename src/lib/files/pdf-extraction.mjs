export const MAX_PDF_PAGES_FOR_ANALYSIS = 50;
export const MAX_PDF_EXTRACTED_CHARACTERS = 14_000;

/**
 * Parse a PDF with a page ceiling and return bounded, plain-text extraction.
 * The parser is injected so page-limit and malformed-document behavior can
 * be verified without opening real files or requiring a PDF service.
 */
export async function extractBoundedPdfText(
  buffer,
  {
    parsePdf,
    maxPages = MAX_PDF_PAGES_FOR_ANALYSIS,
    maxCharacters = MAX_PDF_EXTRACTED_CHARACTERS,
  } = {},
) {
  if (!(buffer instanceof Uint8Array) || buffer.byteLength < 1) {
    throw new TypeError("A non-empty PDF byte buffer is required.");
  }
  if (typeof parsePdf !== "function") {
    throw new TypeError("A PDF parser function is required.");
  }
  if (!Number.isInteger(maxPages) || maxPages < 1) {
    throw new TypeError("maxPages must be a positive integer.");
  }
  if (!Number.isInteger(maxCharacters) || maxCharacters < 1) {
    throw new TypeError("maxCharacters must be a positive integer.");
  }

  const parsed = await parsePdf(Buffer.from(buffer), { max: maxPages });
  const rawText = typeof parsed?.text === "string" ? parsed.text : "";
  const pageCount = Number.isInteger(parsed?.numpages) && parsed.numpages >= 0
    ? parsed.numpages
    : null;
  const text = rawText.slice(0, maxCharacters);

  return {
    text,
    pageCount,
    extractedCharacters: rawText.length,
    truncated: rawText.length > maxCharacters || (pageCount !== null && pageCount > maxPages),
  };
}
