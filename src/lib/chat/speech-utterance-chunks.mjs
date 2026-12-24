/**
 * Split long assistant replies into browser-friendly speech utterances.
 * Prefer sentence/word boundaries and never emit empty chunks.
 */

function safeSliceBoundary(value, index) {
  if (index <= 0 || index >= value.length) return index;
  const previous = value.charCodeAt(index - 1);
  const next = value.charCodeAt(index);
  const splitsSurrogatePair = previous >= 0xd800 && previous <= 0xdbff &&
    next >= 0xdc00 && next <= 0xdfff;
  return splitsSurrogatePair ? index - 1 : index;
}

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
    boundary = safeSliceBoundary(remaining, boundary);
    const chunk = remaining.slice(0, boundary).trim();
    if (!chunk) {
      const fallbackBoundary = safeSliceBoundary(remaining, limit);
      chunks.push(remaining.slice(0, fallbackBoundary).trim());
      remaining = remaining.slice(fallbackBoundary).trimStart();
    } else {
      chunks.push(chunk);
      remaining = remaining.slice(boundary).trimStart();
    }
  }
  if (remaining) chunks.push(remaining);
  return chunks.filter(Boolean);
}
