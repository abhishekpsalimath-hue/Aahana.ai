export function createSseContentParser(onDelta, { maxEventChars = 256_000 } = {}) {
  if (typeof onDelta !== "function") {
    throw new TypeError("A stream delta handler is required.");
  }
  if (!Number.isSafeInteger(maxEventChars) || maxEventChars < 1) {
    throw new RangeError("The SSE event limit must be a positive safe integer.");
  }

  let buffer = "";
  let dataLines = [];
  let eventChars = 0;
  let firstChunk = true;
  let closed = false;

  const dispatchEvent = () => {
    if (!dataLines.length) {
      eventChars = 0;
      return;
    }
    const data = dataLines.join("\n");
    dataLines = [];
    eventChars = 0;
    if (!data || data === "[DONE]") return;
    try {
      const payload = JSON.parse(data);
      const delta = payload?.choices?.[0]?.delta?.content;
      if (typeof delta === "string" && delta) onDelta(delta);
    } catch {
      // Ignore provider keepalives, comments, and non-JSON metadata frames.
    }
  };

  const handleLine = (line) => {
    if (line === "") {
      dispatchEvent();
      return;
    }
    if (line.startsWith(":")) return;
    const separator = line.indexOf(":");
    const field = separator === -1 ? line : line.slice(0, separator);
    if (field !== "data") return;
    let value = separator === -1 ? "" : line.slice(separator + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    eventChars += value.length;
    if (eventChars > maxEventChars) {
      closed = true;
      buffer = "";
      dataLines = [];
      eventChars = 0;
      throw new RangeError("The SSE event exceeds the configured size limit.");
    }
    dataLines.push(value);
  };

  const consumeLines = (final = false) => {
    let lineStart = 0;
    for (let index = 0; index < buffer.length; index += 1) {
      const character = buffer[index];
      if (character === "\n") {
        handleLine(buffer.slice(lineStart, index));
        lineStart = index + 1;
      } else if (character === "\r") {
        // Hold a trailing CR until the next chunk determines whether it is
        // a standalone line ending or the first half of CRLF.
        if (index === buffer.length - 1 && !final) break;
        handleLine(buffer.slice(lineStart, index));
        if (buffer[index + 1] === "\n") index += 1;
        lineStart = index + 1;
      }
    }
    buffer = buffer.slice(lineStart);
  };

  return {
    push(chunk) {
      if (closed) throw new Error("The stream parser is already closed.");
      if (typeof chunk !== "string") throw new TypeError("Stream chunks must be strings.");
      if (firstChunk && chunk.length > 0) {
        firstChunk = false;
        if (chunk.charCodeAt(0) === 0xfeff) chunk = chunk.slice(1);
      }
      buffer += chunk;
      consumeLines();
      if (buffer.length > maxEventChars + 6) {
        closed = true;
        buffer = "";
        dataLines = [];
        eventChars = 0;
        throw new RangeError("The SSE event exceeds the configured size limit.");
      }
    },
    finish() {
      if (closed) return;
      closed = true;
      consumeLines(true);
      if (buffer) handleLine(buffer);
      buffer = "";
      dispatchEvent();
    },
  };
}
