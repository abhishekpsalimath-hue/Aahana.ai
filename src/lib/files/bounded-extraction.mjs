export function createBoundedTextCollector(maxCharacters) {
  if (!Number.isInteger(maxCharacters) || maxCharacters < 1) {
    throw new TypeError("maxCharacters must be a positive integer.");
  }

  let text = "";
  let totalCharacters = 0;
  let truncated = false;

  function append(value) {
    const chunk = String(value ?? "");
    if (!chunk) return false;
    const separatorLength = text ? 1 : 0;
    const available = Math.max(0, maxCharacters - text.length - separatorLength);
    let accepted = chunk.slice(0, available);

    // JavaScript string length is measured in UTF-16 code units. Never
    // return a dangling surrogate when the limit splits a supplementary
    // Unicode character or malformed input contains an unpaired surrogate.
    const lastCodeUnit = accepted.charCodeAt(accepted.length - 1);
    if (accepted.length && lastCodeUnit >= 0xd800 && lastCodeUnit <= 0xdbff) {
      accepted = accepted.slice(0, -1);
    } else if (accepted.length && lastCodeUnit >= 0xdc00 && lastCodeUnit <= 0xdfff) {
      const previousCodeUnit = accepted.charCodeAt(accepted.length - 2);
      if (accepted.length === 1 || previousCodeUnit < 0xd800 || previousCodeUnit > 0xdbff) {
        accepted = accepted.slice(0, -1);
      }
    }

    if (accepted) text += (separatorLength ? "\n" : "") + accepted;
    totalCharacters += chunk.length + separatorLength;
    if (accepted.length < chunk.length || text.length >= maxCharacters) {
      truncated = accepted.length < chunk.length || totalCharacters > text.length;
    }
    return !truncated;
  }

  return {
    append,
    get text() { return text; },
    get length() { return text.length; },
    get totalCharacters() { return totalCharacters; },
    get truncated() { return truncated; },
  };
}
