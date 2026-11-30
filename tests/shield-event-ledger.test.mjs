import test from "node:test";
import assert from "node:assert/strict";
import { createSecurityEventLedger, ingestSecurityEvent, readSecurityEventLedger } from "../src/lib/shield/security-event-ledger.mjs";

const event = (eventId, tenantId = "tenant_a") => ({
  eventId, tenantId, type: "suspicious_sign_in", occurredAt: "2026-11-30T10:00:00Z",
});

test("Shield ledger deduplicates event IDs within a tenant", () => {
  const created = createSecurityEventLedger();
  assert.equal(created.ok, true);
  const first = ingestSecurityEvent(created.ledger, event("evt_1"));
  assert.equal(first.accepted, true);
  const duplicate = ingestSecurityEvent(first.ledger, event("evt_1"));
  assert.equal(duplicate.accepted, false);
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.ledger, first.ledger);
});

test("Shield ledger keeps identical provider IDs isolated across tenants", () => {
  const created = createSecurityEventLedger();
  const first = ingestSecurityEvent(created.ledger, event("evt_1", "tenant_a"));
  const second = ingestSecurityEvent(first.ledger, event("evt_1", "tenant_b"));
  assert.equal(second.accepted, true);
  assert.deepEqual(second.ledger.events.map((item) => item.tenantId), ["tenant_a", "tenant_b"]);
});

test("Shield ledger bounds retained history and evicts dedupe keys with events", () => {
  const created = createSecurityEventLedger({ maxEvents: 2 });
  const first = ingestSecurityEvent(created.ledger, event("evt_1"));
  const second = ingestSecurityEvent(first.ledger, event("evt_2"));
  const third = ingestSecurityEvent(second.ledger, event("evt_3"));
  assert.deepEqual(third.ledger.events.map((item) => item.eventId), ["evt_2", "evt_3"]);
  assert.equal(ingestSecurityEvent(third.ledger, event("evt_1")).accepted, true);
});

test("Shield ledger rejects invalid capacity, malformed events and invalid ledger state", () => {
  assert.equal(createSecurityEventLedger({ maxEvents: 0 }).ok, false);
  const created = createSecurityEventLedger();
  assert.equal(ingestSecurityEvent(created.ledger, { ...event("evt_2"), rawPayload: "secret" }).accepted, false);
  assert.equal(ingestSecurityEvent({ maxEvents: 2, events: [], dedupeKeys: ["orphan"] }, event("evt_3")).accepted, false);
});

test("Shield ledger fails closed on hostile proxy metadata", () => {
  const created = createSecurityEventLedger();
  const hostile = new Proxy({}, { getPrototypeOf() { throw new Error("blocked"); } });
  const result = ingestSecurityEvent(created.ledger, hostile);
  assert.equal(result.accepted, false);
  assert.equal(result.ledger, created.ledger);
});

test("Shield ledger reader returns immutable tenant-only snapshots", () => {
  const created = createSecurityEventLedger();
  const first = ingestSecurityEvent(created.ledger, event("evt_1", "tenant_a"));
  const second = ingestSecurityEvent(first.ledger, event("evt_2", "tenant_b"));
  const snapshot = readSecurityEventLedger(second.ledger, { tenantId: "tenant_a" });
  assert.equal(snapshot.ok, true);
  assert.deepEqual(snapshot.events.map((item) => item.eventId), ["evt_1"]);
  assert.equal(Object.isFrozen(snapshot.events), true);
  assert.equal(readSecurityEventLedger(second.ledger, { tenantId: "tenant_missing" }).events.length, 0);
});

test("Shield ledger reader rejects accessor-backed, hostile and unsupported tenant scopes", () => {
  const created = createSecurityEventLedger();
  let invoked = false;
  const accessor = { get tenantId() { invoked = true; return "tenant_a"; } };
  assert.equal(readSecurityEventLedger(created.ledger, accessor).ok, false);
  assert.equal(invoked, false);
  const hostile = new Proxy({}, { ownKeys() { throw new Error("blocked"); } });
  assert.equal(readSecurityEventLedger(created.ledger, hostile).ok, false);
  assert.equal(readSecurityEventLedger(created.ledger, { tenantId: "tenant_a", role: "admin" }).ok, false);
  assert.equal(readSecurityEventLedger(created.ledger, { tenantId: 12 }).ok, false);
});

test("Shield ledger rejects forged snapshots and preserves trusted immutable lineage", () => {
  const created = createSecurityEventLedger({ maxEvents: 3 });
  const forged = Object.freeze({ maxEvents: 3, events: Object.freeze([]), dedupeKeys: Object.freeze([]) });
  const forgedResult = ingestSecurityEvent(forged, event("evt_forged"));
  assert.equal(forgedResult.accepted, false);
  assert.equal(forgedResult.ledger, null);

  const first = ingestSecurityEvent(created.ledger, event("evt_1"));
  assert.equal(first.accepted, true);
  assert.equal(Object.isFrozen(first.ledger), true);
  assert.equal(Object.isFrozen(first.ledger.events), true);
  assert.equal(Object.isFrozen(first.ledger.events[0]), true);
  const next = ingestSecurityEvent(first.ledger, event("evt_2"));
  assert.equal(next.accepted, true);
  assert.deepEqual(next.ledger.events.map((item) => item.eventId), ["evt_1", "evt_2"]);
});
