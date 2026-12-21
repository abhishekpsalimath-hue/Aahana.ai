const SAFE_PROVIDER_STATES = new Set(["queued", "processing", "running", "complete", "completed", "failed", "error", "cancelled"]);

/** Return only a known provider lifecycle label; never log provider-controlled text. */
export function safeVideoProviderLogState(value) {
  if (typeof value !== "string") return "unknown";
  const normalized = value.trim().toLowerCase();
  return SAFE_PROVIDER_STATES.has(normalized) ? normalized : "other";
}
