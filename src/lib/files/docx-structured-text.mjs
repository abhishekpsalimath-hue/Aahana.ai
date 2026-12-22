const NAMED_ENTITIES = {
  amp: "&",
  apos: "'",
  gt: ">",
  lt: "<",
  nbsp: " ",
  quot: '"',
};

/** Convert Mammoth-generated HTML into plain text while retaining table row boundaries. */
export function htmlToStructuredDocumentText(html) {
  if (typeof html !== "string" || !html.trim()) return "";

  const text = html
    .replace(/(<t[dh]\b[^>]*>)([\s\S]*?)(<\/t[dh]\s*>)/gi, (_, open, cell, close) =>
      open + cell
        .replace(/<p\b[^>]*>/gi, "")
        .replace(/<\/p\s*>/gi, "<br>") + close)
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<tr\b[^>]*>/gi, "\n[TABLE ROW] ")
    .replace(/<\/t[dh]\s*>/gi, " | ")
    .replace(/<\/(?:p|h[1-6]|li|div|tr|table)\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    // Collapse whitespace before a cell separator without consuming the
    // newline after the separator; that newline may mark the next table row.
    .replace(/\n[ \t]*\|[ \t]*/g, " | ")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, code) => {
      if (code[0] !== "#") return NAMED_ENTITIES[code.toLowerCase()] ?? entity;
      const hex = code[1]?.toLowerCase() === "x";
      const number = Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
      if (!Number.isInteger(number) || number <= 0 || number > 0x10ffff || (number >= 0xd800 && number <= 0xdfff)) return entity;
      try {
        return String.fromCodePoint(number);
      } catch {
        return entity;
      }
    });

  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s*\|\s*$/, "").trim())
    .filter(Boolean)
    .join("\n");
}
