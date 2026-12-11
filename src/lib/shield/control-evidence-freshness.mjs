const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const SOURCES = new Set(["manual", "configuration", "audit-log", "provider-report", "policy-document"]);
const REVIEW_STATES = new Set(["pending", "accepted", "rejected"]);
const INPUT_KEYS = new Set(["tenantId", "scopeId", "requiredControls", "evidence", "now"]);
const EVIDENCE_KEYS = new Set([
  "evidenceId", "tenantId", "scopeId", "controlId", "source",
  "observedAt", "expiresAt", "reviewerId", "reviewedAt", "reviewStatus",
]);

function readOwnDataRecord(value, allowedKeys) {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some((key) => typeof key !== "string" || !allowedKeys.has(key))) return null;
    const result = Object.create(null);
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    return null;
  }
}

function readDenseArray(value, maxLength) {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
        value.length > maxLength) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return null;
    const result = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
      result.push(descriptor.value);
    }
    return result;
  } catch {
    return null;
  }
}

function validIsoTimestamp(value) {
  const match = typeof value === "string"
    ? /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,3}))?Z$/.exec(value)
    : null;
  if (!match) return false;
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return false;
  const normalized = match[1] + "." + (match[2] ?? "").padEnd(3, "0") + "Z";
  return new Date(parsed).toISOString() === normalized;
}

function validId(value) {
  return typeof value === "string" && SAFE_ID.test(value);
}

function normalizeEvidence(record, nowMs) {
  const values = readOwnDataRecord(record, EVIDENCE_KEYS);
  if (!values || Reflect.ownKeys(values).length !== EVIDENCE_KEYS.size) return null;
  if (!validId(values.evidenceId) || !validId(values.tenantId) ||
      !validId(values.scopeId) || !validId(values.controlId) ||
      !validId(values.reviewerId) || !SOURCES.has(values.source) ||
      !REVIEW_STATES.has(values.reviewStatus) ||
      !validIsoTimestamp(values.observedAt) || !validIsoTimestamp(values.expiresAt) ||
      !validIsoTimestamp(values.reviewedAt)) return null;

  const observedMs = Date.parse(values.observedAt);
  const expiresMs = Date.parse(values.expiresAt);
  const reviewedMs = Date.parse(values.reviewedAt);
  if (observedMs > nowMs || expiresMs <= observedMs ||
      reviewedMs < observedMs || reviewedMs > nowMs) return null;

  return Object.freeze({
    evidenceId: values.evidenceId,
    tenantId: values.tenantId,
    scopeId: values.scopeId,
    controlId: values.controlId,
    source: values.source,
    observedAt: new Date(observedMs).toISOString(),
    expiresAt: new Date(expiresMs).toISOString(),
    reviewerId: values.reviewerId,
    reviewedAt: new Date(reviewedMs).toISOString(),
    reviewStatus: values.reviewStatus,
  });
}

/**
 * Evaluates metadata-only control evidence for a caller-supplied scope.
 * This helper does not authenticate tenant membership, persist evidence,
 * collect control data, scan systems or grant access. The tenant and scope
 * must be resolved by a trusted server-side adapter before calling it.
 */
export function evaluateControlEvidence(input = {}) {
  const values = readOwnDataRecord(input, INPUT_KEYS);
  if (!values || Reflect.ownKeys(values).length !== INPUT_KEYS.size ||
      !validId(values.tenantId) || !validId(values.scopeId) ||
      !validIsoTimestamp(values.now)) {
    return { valid: false, error: "A valid tenant, scope and UTC evaluation time are required.", controls: [], gaps: [] };
  }

  const requiredControls = readDenseArray(values.requiredControls, 100);
  const rawEvidence = readDenseArray(values.evidence, 500);
  if (!requiredControls || requiredControls.length < 1 ||
      !rawEvidence || requiredControls.some((id) => !validId(id)) ||
      new Set(requiredControls).size !== requiredControls.length) {
    return { valid: false, error: "Required controls and evidence must be bounded, dense arrays with unique control IDs.", controls: [], gaps: [] };
  }

  const nowMs = Date.parse(values.now);
  const normalized = [];
  const evidenceIds = new Set();
  for (const raw of rawEvidence) {
    const item = normalizeEvidence(raw, nowMs);
    if (!item || evidenceIds.has(item.evidenceId)) {
      return { valid: false, error: "Evidence metadata is malformed, duplicated or outside the evaluation time.", controls: [], gaps: [] };
    }
    evidenceIds.add(item.evidenceId);
    if (item.tenantId === values.tenantId && item.scopeId === values.scopeId) normalized.push(item);
  }

  const controls = requiredControls.map((controlId) => {
    const candidates = normalized
      .filter((item) => item.controlId === controlId)
      .sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt));
    const latest = candidates[0];
    if (!latest) return Object.freeze({ controlId, freshness: "missing", evidenceId: null, source: null, expiresAt: null, reviewerId: null });
    if (latest.reviewStatus !== "accepted") {
      return Object.freeze({ controlId, freshness: "review-required", evidenceId: latest.evidenceId, source: latest.source, expiresAt: latest.expiresAt, reviewerId: latest.reviewerId });
    }
    if (nowMs >= Date.parse(latest.expiresAt)) {
      return Object.freeze({ controlId, freshness: "stale", evidenceId: latest.evidenceId, source: latest.source, expiresAt: latest.expiresAt, reviewerId: latest.reviewerId });
    }
    return Object.freeze({ controlId, freshness: "fresh", evidenceId: latest.evidenceId, source: latest.source, expiresAt: latest.expiresAt, reviewerId: latest.reviewerId });
  });

  const gaps = controls.filter((item) => item.freshness !== "fresh");
  return {
    valid: true,
    tenantId: values.tenantId,
    scopeId: values.scopeId,
    evaluatedAt: new Date(nowMs).toISOString(),
    controls: Object.freeze(controls),
    gaps: Object.freeze(gaps),
    complete: gaps.length === 0,
  };
}

export const CONTROL_EVIDENCE_LIMITS = Object.freeze({ requiredControls: 100, evidenceRecords: 500 });
