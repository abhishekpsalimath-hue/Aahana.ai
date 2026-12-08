const PDF = "application/pdf";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const TEXT_TYPES = new Set(["text/plain", "text/markdown", "text/csv"]);
const IMAGE_SIGNATURES = Object.freeze({
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  "image/jpeg": [0xff, 0xd8, 0xff],
});

function startsWith(bytes, signature) {
  return signature.every((value, index) => bytes[index] === value);
}

/**
 * Check stored bytes against the declared analysis MIME type before handing
 * them to a document parser or returning image bytes to the browser.
 */
export function hasExpectedFileSignature(value, mimeType) {
  if (!(value instanceof Uint8Array) || value.byteLength < 1 || typeof mimeType !== "string") return false;

  if (mimeType === PDF) return startsWith(value, [0x25, 0x50, 0x44, 0x46, 0x2d]);
  if (mimeType === DOCX || mimeType === XLSX) {
    // Office Open XML documents are ZIP containers. The document parser
    // performs the deeper package/relationship validation after this check.
    return startsWith(value, [0x50, 0x4b, 0x03, 0x04]);
  }
  if (IMAGE_SIGNATURES[mimeType]) return startsWith(value, IMAGE_SIGNATURES[mimeType]);
  if (mimeType === "image/webp") {
    return value.byteLength >= 12 &&
      startsWith(value, [0x52, 0x49, 0x46, 0x46]) &&
      value[8] === 0x57 && value[9] === 0x45 && value[10] === 0x42 && value[11] === 0x50;
  }
  if (TEXT_TYPES.has(mimeType)) {
    if (value.includes(0)) return false;
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(value);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}
