const SAFE_PROVIDER_STATES = new Set(["queued", "processing", "running", "complete", "completed", "failed", "error", "cancelled"]);
const SAFE_ERROR_NAMES = new Set(["AbortError", "TimeoutError", "TypeError", "Error"]);

/** Return only a known provider lifecycle label; never log provider-controlled text. */
export function safeVideoProviderLogState(value) {
  if (typeof value !== "string") return "unknown";
  const normalized = value.trim().toLowerCase();
  return SAFE_PROVIDER_STATES.has(normalized) ? normalized : "other";
}

/** Keep exception metadata useful without logging arbitrary error-controlled names. */
export function safeVideoErrorName(value) {
  return typeof value === "string" && SAFE_ERROR_NAMES.has(value) ? value : "OtherError";
}
