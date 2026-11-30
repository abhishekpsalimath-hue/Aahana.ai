import { readSecurityEventLedger } from "./security-event-ledger.mjs";

const TRUSTED_REVIEWS = new WeakSet();
const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const safeId = (value) => typeof value === "string" && SAFE_ID.test(value);
const CREATE_KEYS = new Set(["incidentId", "tenantId", "eventId", "createdBy", "createdAt"]);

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

function validIsoTimestamp(value) {
  const match = typeof value === "string"
    ? /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,3}))?Z$/.exec(value)
    : null;
  if (!match) return false;
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return false;
  const normalizedInput = match[1] + "." + (match[2] ?? "").padEnd(3, "0") + "Z";
  return new Date(parsed).toISOString() === normalizedInput;
}

function boundedNote(value, maxLength) {
  return typeof value === "string" && value.trim().length > 0 &&
    value.length <= maxLength && !/[\u0000-\u001f\u007f]/u.test(value);
}

function sealReview(fields) {
  const history = Object.freeze((fields.history ?? []).map((entry) => Object.freeze({ ...entry })));
  const review = Object.freeze({ ...fields, history });
  TRUSTED_REVIEWS.add(review);
  return review;
}

/**
 * Creates a review record only for an event in a trusted, tenant-filtered
 * ledger. Tenant identity must already have been resolved server-side.
 */
export function createSecurityIncidentReview(ledger, input = {}) {
  const values = readOwnDataRecord(input, CREATE_KEYS);
  if (!values || !safeId(values.incidentId) ||
      !safeId(values.tenantId) || !safeId(values.eventId) ||
      !safeId(values.createdBy) || !validIsoTimestamp(values.createdAt)) {
    return { ok: false, error: "Incident review metadata is malformed or incomplete.", review: null };
  }

  const snapshot = readSecurityEventLedger(ledger, { tenantId: values.tenantId });
  if (!snapshot.ok) return { ok: false, error: snapshot.error, review: null };
  const event = snapshot.events.find((item) => item.eventId === values.eventId);
  if (!event) return { ok: false, error: "The event is not present in this tenant's trusted ledger.", review: null };
  if (Date.parse(values.createdAt) < Date.parse(event.occurredAt)) {
    return { ok: false, error: "Incident review creation cannot predate its source event.", review: null };
  }

  return {
    ok: true,
    review: sealReview({
      incidentId: values.incidentId,
      tenantId: values.tenantId,
      eventId: event.eventId,
      eventType: event.type,
      severity: event.severity,
      status: "open",
      requiresHumanReview: true,
      automatedRemediation: false,
      createdBy: values.createdBy,
      createdAt: new Date(values.createdAt).toISOString(),
      acknowledgedBy: null,
      acknowledgedAt: null,
      acknowledgementNote: null,
      resolvedBy: null,
      resolvedAt: null,
      resolutionNote: null,
      evidenceReference: null,
      history: [{
        action: "opened",
        actorId: values.createdBy,
        occurredAt: new Date(values.createdAt).toISOString(),
        note: "Incident review opened from a trusted security event.",
        evidenceReference: null,
      }],
    }),
  };
}

/**
 * Human review transitions are immutable and monotonic:
 * open -> acknowledged -> resolved. No automated remediation is performed.
 */
export function transitionSecurityIncidentReview(review, action, evidence = {}) {
  if (!review || typeof review !== "object" || !TRUSTED_REVIEWS.has(review)) {
    return { ok: false, review: null, error: "Incident review is not a trusted snapshot." };
  }

  if (action === "acknowledge") {
    const values = readOwnDataRecord(evidence, new Set(["reviewerId", "reviewedAt", "note"]));
    if (!values || review.status !== "open" || !safeId(values.reviewerId) ||
        !validIsoTimestamp(values.reviewedAt) || !boundedNote(values.note, 500) ||
        Date.parse(values.reviewedAt) < Date.parse(review.createdAt)) {
      return { ok: false, review, error: "A valid human acknowledgement after incident creation is required." };
    }
    return {
      ok: true,
      review: sealReview({
        ...review,
        status: "acknowledged",
        acknowledgedBy: values.reviewerId,
        acknowledgedAt: new Date(values.reviewedAt).toISOString(),
        acknowledgementNote: values.note.trim(),
        history: [...review.history, {
          action: "acknowledged",
          actorId: values.reviewerId,
          occurredAt: new Date(values.reviewedAt).toISOString(),
          note: values.note.trim(),
          evidenceReference: null,
        }],
      }),
    };
  }

  if (action === "resolve") {
    const values = readOwnDataRecord(evidence, new Set(["reviewerId", "resolvedAt", "note", "evidenceReference"]));
    if (!values || review.status !== "acknowledged" || !safeId(values.reviewerId) ||
        !validIsoTimestamp(values.resolvedAt) || Date.parse(values.resolvedAt) < Date.parse(review.acknowledgedAt) ||
        !boundedNote(values.note, 1000) ||
        typeof values.evidenceReference !== "string" ||
        !/^evidence:[a-zA-Z0-9/_-]{1,160}$/.test(values.evidenceReference)) {
      return { ok: false, review, error: "Resolution requires an acknowledged incident, reviewer, note and evidence reference." };
    }
    return {
      ok: true,
      review: sealReview({
        ...review,
        status: "resolved",
        resolvedBy: values.reviewerId,
        resolvedAt: new Date(values.resolvedAt).toISOString(),
        resolutionNote: values.note.trim(),
        evidenceReference: values.evidenceReference,
        history: [...review.history, {
          action: "resolved",
          actorId: values.reviewerId,
          occurredAt: new Date(values.resolvedAt).toISOString(),
          note: values.note.trim(),
          evidenceReference: values.evidenceReference,
        }],
      }),
    };
  }

  return { ok: false, review, error: "Unsupported incident review transition." };
}
