import { readBoundedRequestBody } from "./bounded-request-body.mjs";

/** Parse a small JSON object without allowing unbounded request-body buffering. */
export async function readBoundedJsonRequest(request, maxBytes = 16 * 1024) {
  const contentType = request?.headers?.get?.("content-type") || "";
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    return { ok: false, status: 415, error: "Send a valid JSON request." };
  }
  const body = await readBoundedRequestBody(request, maxBytes);
  if (!body.ok) {
    return {
      ok: false,
      status: body.reason === "too-large" ? 413 : 400,
      error: body.reason === "too-large" ? "Request body is too large." : "Invalid JSON.",
    };
  }
  try {
    const value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body.bytes));
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return { ok: false, status: 400, error: "Invalid JSON object." };
    }
    return { ok: true, value };
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON." };
  }
}
