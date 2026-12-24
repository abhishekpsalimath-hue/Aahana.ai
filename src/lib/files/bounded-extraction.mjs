function removeUnpairedSurrogates(value) {
  let result = "";
  for (let index = 0; index < value.length; index += 1) {
    const codeUnit = value.charCodeAt(index);
    if (codeUnit >= 0xd800 && codeUnit <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        result += value[index] + value[index + 1];
        index += 1;
      }
      continue;
    }
    if (codeUnit >= 0xdc00 && codeUnit <= 0xdfff) continue;
    result += value[index];
  }
  return result;
}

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
    const accepted = removeUnpairedSurrogates(chunk.slice(0, available));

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
