/**
 * Split long assistant replies into browser-friendly speech utterances.
 * Prefer sentence/word boundaries and never emit empty chunks.
 */
function avoidSplittingSurrogatePair(value, boundary) {
  if (boundary > 0 && boundary < value.length) {
    const before = value.charCodeAt(boundary - 1);
    const after = value.charCodeAt(boundary);
    if (before >= 0xd800 && before <= 0xdbff && after >= 0xdc00 && after <= 0xdfff) {
      return boundary - 1;
    }
  }
  return boundary;
}

/** Split long replies without cutting a Unicode code point in half. */
export function splitSpeechText(value, maxLength = 220) {
  const text = typeof value === "string" ? value.replace(/\s+/gu, " ").trim() : "";
  const limit = Number.isSafeInteger(maxLength) && maxLength >= 40 ? maxLength : 220;
  if (!text) return [];
  const chunks = [];
  let remaining = text;
  while (remaining.length > limit) {
    let boundary = -1;
    const window = remaining.slice(0, limit + 1);
    for (const match of window.matchAll(/[.!?;:](?=\s)/gu)) boundary = match.index + 1;
    if (boundary < Math.floor(limit * 0.45)) {
      const whitespace = window.lastIndexOf(" ");
      boundary = whitespace >= Math.floor(limit * 0.45) ? whitespace : limit;
    }
    boundary = avoidSplittingSurrogatePair(remaining, boundary);
    const chunk = remaining.slice(0, boundary).trim();
    if (!chunk) {
      const safeLimit = avoidSplittingSurrogatePair(remaining, limit);
      chunks.push(remaining.slice(0, safeLimit).trim());
      remaining = remaining.slice(safeLimit).trimStart();
    } else {
      chunks.push(chunk);
      remaining = remaining.slice(boundary).trimStart();
    }
  }
  if (remaining) chunks.push(remaining);
  return chunks.filter(Boolean);
}
