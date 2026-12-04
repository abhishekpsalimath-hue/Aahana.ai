export const MAX_AGENT_UPSTREAM_JSON_BYTES = 1024 * 1024;

function upstreamError(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

async function readWithAbort(reader, signal) {
  if (!signal) return { result: await reader.read(), aborted: false };
  if (signal.aborted) return { aborted: true };
  let onAbort;
  const aborted = new Promise((resolve) => {
    onAbort = () => {
      reader.cancel(signal.reason).catch(() => {});
      resolve({ aborted: true });
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
  try {
    return await Promise.race([
      reader.read().then((result) => ({ result, aborted: false })),
      aborted,
    ]);
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
}

export async function readBoundedUpstreamJson(response, maxBytes = MAX_AGENT_UPSTREAM_JSON_BYTES, signal) {
  if (!response || typeof response !== "object" || !response.body ||
      !Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw upstreamError("Invalid upstream response or byte limit.", "INVALID_RESPONSE");
  }

  const declaredLength = response.headers?.get?.("content-length");
  if (declaredLength != null) {
    if (!/^\d+$/.test(declaredLength.trim())) {
      throw upstreamError("Invalid upstream content length.", "INVALID_LENGTH");
    }
    if (Number(declaredLength) > maxBytes) {
      try { await response.body.cancel(); } catch {}
      throw upstreamError("Upstream response exceeded the byte limit.", "TOO_LARGE");
    }
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const decode = (bytes, options) => {
    try {
      return decoder.decode(bytes, options);
    } catch {
      throw upstreamError("Upstream response contained invalid UTF-8.", "INVALID_UTF8");
    }
  };
  let totalBytes = 0;
  let raw = "";
  try {
    while (true) {
      const outcome = await readWithAbort(reader, signal);
      if (outcome.aborted) throw upstreamError("Upstream response was cancelled.", "ABORTED");
      const { done, value } = outcome.result;
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        try { await reader.cancel(); } catch {}
        throw upstreamError("Upstream response exceeded the byte limit.", "TOO_LARGE");
      }
      raw += decode(value, { stream: true });
    }
    raw += decode();
  } catch (error) {
    try { await reader.cancel(); } catch {}
    if (error?.code) throw error;
    throw upstreamError("Could not read upstream response.", "READ_FAILED");
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw upstreamError("Upstream response was not valid JSON.", "INVALID_JSON");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw upstreamError("Upstream response must be a JSON object.", "INVALID_SHAPE");
  }
  return parsed;
}
