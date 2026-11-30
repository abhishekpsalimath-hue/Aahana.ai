import { classifySecurityEvent } from "./security-event-triage.mjs";

const DEFAULT_MAX_EVENTS = 500;
const MAX_EVENTS_LIMIT = 5000;

export function createSecurityEventLedger({ maxEvents = DEFAULT_MAX_EVENTS } = {}) {
  if (!Number.isInteger(maxEvents) || maxEvents < 1 || maxEvents > MAX_EVENTS_LIMIT) {
    return { ok: false, error: "Ledger capacity must be an integer between 1 and 5000.", ledger: null };
  }
  return {
    ok: true,
    ledger: Object.freeze({ maxEvents, events: Object.freeze([]), dedupeKeys: Object.freeze([]) }),
  };
}

/**
 * Ingests already-authorized event metadata into a bounded immutable ledger.
 * Deduplication is tenant-scoped; the same provider event ID in another tenant
 * remains independent. This adapter-neutral contract performs no persistence,
 * polling, provider access, alert delivery or remediation.
 */
export function ingestSecurityEvent(ledger, input) {
  if (!ledger || typeof ledger !== "object" ||
      !Number.isInteger(ledger.maxEvents) || ledger.maxEvents < 1 ||
      ledger.maxEvents > MAX_EVENTS_LIMIT || !Array.isArray(ledger.events) ||
      !Array.isArray(ledger.dedupeKeys) || ledger.events.length !== ledger.dedupeKeys.length ||
      ledger.events.length > ledger.maxEvents) {
    return { accepted: false, duplicate: false, error: "Ledger state is invalid.", ledger: null };
  }

  let classified;
  try {
    classified = classifySecurityEvent(input);
  } catch {
    return { accepted: false, duplicate: false, error: "Event metadata could not be safely inspected.", ledger };
  }
  if (!classified.accepted) {
    return { accepted: false, duplicate: false, error: classified.error, ledger };
  }

  const event = classified.event;
  const dedupeKey = event.tenantId + ":" + event.eventId;
  if (ledger.dedupeKeys.includes(dedupeKey)) {
    return { accepted: false, duplicate: true, error: "This tenant-scoped event was already ingested.", ledger };
  }

  const events = [...ledger.events, event].slice(-ledger.maxEvents);
  const dedupeKeys = [...ledger.dedupeKeys, dedupeKey].slice(-ledger.maxEvents);
  return {
    accepted: true,
    duplicate: false,
    event,
    ledger: Object.freeze({
      maxEvents: ledger.maxEvents,
      events: Object.freeze(events),
      dedupeKeys: Object.freeze(dedupeKeys),
    }),
  };
}

export const SHIELD_LEDGER_LIMITS = Object.freeze({
  defaultMaxEvents: DEFAULT_MAX_EVENTS,
  maxEvents: MAX_EVENTS_LIMIT,
});
