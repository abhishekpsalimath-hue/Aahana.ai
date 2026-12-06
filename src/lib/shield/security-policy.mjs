const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const MAX_PATH_LENGTH = 300;
const SECRET_PATTERNS = [
  /\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi,
  /\b(?:sk|rk|pk)_[A-Za-z0-9_-]{12,}\b/g,
  /\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  /((?:api[_-]?key|secret|token|password)\s*[:=]\s*)["']?[^\s"',;]+/gi,
];
const freeze = (value) => Object.freeze(value);

function boundedText(value, name, max) {
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw new TypeError(name + " must be non-empty text of at most " + max + " characters.");
  }
  return value.trim();
}

/**
 * Evaluate a request against a route policy. Missing policy defaults to deny;
 * this is a pure decision function and does not replace server authentication,
 * database RLS, CSRF protections or infrastructure rate limiting.
 */
export function evaluateShieldRequest({ request, policy } = {}) {
  if (!request || typeof request !== "object" || Array.isArray(request) ||
      !policy || typeof policy !== "object" || Array.isArray(policy)) {
    throw new TypeError("A request and explicit Shield policy are required.");
  }
  const method = boundedText(request.method, "method", 12).toUpperCase();
  const path = boundedText(request.path, "path", MAX_PATH_LENGTH);
  if (!path.startsWith("/") || path.includes("..") ||
      path.includes(String.fromCharCode(92)) || /[\s?#]/.test(path)) {
    return freeze({ allowed: false, status: 400, reason: "invalid-path" });
  }
  const allowedMethods = Array.isArray(policy.allowedMethods) ? policy.allowedMethods.map((item) => String(item).toUpperCase()) : [];
  if (!allowedMethods.includes(method)) return freeze({ allowed: false, status: 405, reason: "method-not-allowed" });
  if (policy.authenticationRequired !== false && request.authenticated !== true) {
    return freeze({ allowed: false, status: 401, reason: "authentication-required" });
  }
  if (!SAFE_METHODS.has(method)) {
    const expectedOrigin = typeof request.expectedOrigin === "string" ? request.expectedOrigin : "";
    const origin = typeof request.origin === "string" ? request.origin : "";
    if (!expectedOrigin || !origin || origin !== expectedOrigin) {
      return freeze({ allowed: false, status: 403, reason: "origin-not-allowed" });
    }
  }
  const maxBodyBytes = policy.maxBodyBytes === undefined ? 0 : policy.maxBodyBytes;
  if (!Number.isSafeInteger(maxBodyBytes) || maxBodyBytes < 0 || maxBodyBytes > 10 * 1024 * 1024) {
    throw new RangeError("maxBodyBytes must be between 0 and 10 MiB.");
  }
  const bodyBytes = request.bodyBytes === undefined ? 0 : request.bodyBytes;
  if (!Number.isSafeInteger(bodyBytes) || bodyBytes < 0) {
    return freeze({ allowed: false, status: 400, reason: "invalid-body-length" });
  }
  if (bodyBytes > maxBodyBytes) return freeze({ allowed: false, status: 413, reason: "body-too-large" });
  if (request.rateLimitRemaining !== undefined &&
      (!Number.isSafeInteger(request.rateLimitRemaining) || request.rateLimitRemaining <= 0)) {
    return freeze({ allowed: false, status: 429, reason: "rate-limit-exhausted" });
  }
  return freeze({
    allowed: true,
    status: 200,
    reason: "policy-allowed",
    headers: freeze({ "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" }),
  });
}

export function redactShieldSecrets(value, replacement = "[REDACTED]") {
  if (typeof value !== "string") throw new TypeError("value must be text.");
  if (value.length > 100_000) throw new RangeError("value exceeds the 100 KB redaction limit.");
  let output = value;
  for (const pattern of SECRET_PATTERNS) {
    output = output.replace(pattern, (match, prefix) => prefix ? prefix + replacement : replacement);
  }
  return output;
}
