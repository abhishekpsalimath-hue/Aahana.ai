import test from "node:test";
import assert from "node:assert/strict";
import { createSecurityEventLedger, ingestSecurityEvent } from "../src/lib/shield/security-event-ledger.mjs";
import { createSecurityIncidentReview, transitionSecurityIncidentReview } from "../src/lib/shield/security-incident-review.mjs";

function seededLedger() {
  const created = createSecurityEventLedger();
  const first = ingestSecurityEvent(created.ledger, {
    eventId: "evt_1", tenantId: "tenant_a", type: "unusual_data_export",
    occurredAt: "2026-11-30T10:00:00Z",
  });
  const second = ingestSecurityEvent(first.ledger, {
    eventId: "evt_2", tenantId: "tenant_b", type: "suspicious_sign_in",
    occurredAt: "2026-11-30T10:05:00Z",
  });
  return second.ledger;
}

function createReview(ledger = seededLedger()) {
  return createSecurityIncidentReview(ledger, {
    incidentId: "inc_1", tenantId: "tenant_a", eventId: "evt_1",
    createdBy: "owner_1", createdAt: "2026-11-30T10:10:00.000Z",
  });
}

test("creates a tenant-bound incident review from a trusted event ledger", () => {
  const result = createReview();
  assert.equal(result.ok, true);
  assert.equal(result.review.status, "open");
  assert.equal(result.review.severity, "critical");
  assert.equal(result.review.requiresHumanReview, true);
  assert.equal(result.review.automatedRemediation, false);
  assert.equal(Object.isFrozen(result.review), true);
});

test("incident creation rejects cross-tenant events and forged ledgers", () => {
  const ledger = seededLedger();
  assert.equal(createSecurityIncidentReview(ledger, {
    incidentId: "inc_2", tenantId: "tenant_b", eventId: "evt_1",
    createdBy: "owner_1", createdAt: "2026-11-30T10:10:00Z",
  }).ok, false);
  assert.equal(createSecurityIncidentReview({
    maxEvents: 10, events: [], dedupeKeys: [],
  }, {
    incidentId: "inc_3", tenantId: "tenant_a", eventId: "evt_1",
    createdBy: "owner_1", createdAt: "2026-11-30T10:10:00Z",
  }).ok, false);
});

test("incident identifiers must be strings rather than coercible values", () => {
  const ledger = seededLedger();
  assert.equal(createSecurityIncidentReview(ledger, {
    incidentId: 7, tenantId: "tenant_a", eventId: "evt_1",
    createdBy: "owner_1", createdAt: "2026-11-30T10:10:00Z",
  }).ok, false);
  const opened = createReview(ledger).review;
  assert.equal(transitionSecurityIncidentReview(opened, "acknowledge", {
    reviewerId: 7, reviewedAt: "2026-11-30T10:11:00Z", note: "Review",
  }).ok, false);
});

test("incident transition evidence rejects accessors and hostile proxies without invoking getters", () => {
  const opened = createReview().review;
  let invoked = false;
  const accessor = {
    reviewerId: "analyst_1", reviewedAt: "2026-11-30T10:11:00Z",
    get note() { invoked = true; return "Review"; },
  };
  assert.equal(transitionSecurityIncidentReview(opened, "acknowledge", accessor).ok, false);
  assert.equal(invoked, false);
  const hostile = new Proxy({}, { ownKeys() { throw new Error("blocked"); } });
  assert.equal(transitionSecurityIncidentReview(opened, "acknowledge", hostile).ok, false);
});

test("incident creation rejects accessor-backed, unsupported and hostile metadata", () => {
  let invoked = false;
  const accessor = {
    incidentId: "inc_4", tenantId: "tenant_a", eventId: "evt_1",
    createdBy: "owner_1", get createdAt() { invoked = true; return "2026-11-30T10:10:00Z"; },
  };
  assert.equal(createReview(seededLedger()).ok, true);
  assert.equal(createSecurityIncidentReview(seededLedger(), accessor).ok, false);
  assert.equal(invoked, false);
  assert.equal(createSecurityIncidentReview(seededLedger(), {
    incidentId: "inc_4", tenantId: "tenant_a", eventId: "evt_1",
    createdBy: "owner_1", createdAt: "2026-11-30T10:10:00Z", admin: true,
  }).ok, false);
  const hostile = new Proxy({}, { ownKeys() { throw new Error("blocked"); } });
  assert.equal(createSecurityIncidentReview(seededLedger(), hostile).ok, false);
});

test("incident review history is immutable, ordered and includes human evidence", () => {
  const opened = createReview().review;
  assert.equal(opened.history.length, 1);
  assert.equal(opened.history[0].action, "opened");
  assert.equal(Object.isFrozen(opened.history), true);
  assert.equal(Object.isFrozen(opened.history[0]), true);

  const acknowledged = transitionSecurityIncidentReview(opened, "acknowledge", {
    reviewerId: "analyst_1", reviewedAt: "2026-11-30T10:11:00Z", note: "Reviewed export context",
  }).review;
  const resolved = transitionSecurityIncidentReview(acknowledged, "resolve", {
    reviewerId: "analyst_1", resolvedAt: "2026-11-30T10:20:00Z",
    note: "Export confirmed as authorized",
    evidenceReference: "evidence:case/3",
  }).review;
  assert.deepEqual(resolved.history.map(entry => entry.action), ["opened", "acknowledged", "resolved"]);
  assert.equal(resolved.history[2].evidenceReference, "evidence:case/3");
  assert.equal(Object.isFrozen(resolved.history), true);
  assert.equal(resolved.history.every(Object.isFrozen), true);
  assert.equal(opened.history.length, 1);
  assert.equal(acknowledged.history.length, 2);
});

test("incident review creation cannot predate the source event", () => {
  const ledger = seededLedger();
  assert.equal(createSecurityIncidentReview(ledger, {
    incidentId: "inc_early", tenantId: "tenant_a", eventId: "evt_1",
    createdBy: "owner_1", createdAt: "2026-11-30T09:59:59Z",
  }).ok, false);
  assert.equal(createSecurityIncidentReview(ledger, {
    incidentId: "inc_on_time", tenantId: "tenant_a", eventId: "evt_1",
    createdBy: "owner_1", createdAt: "2026-11-30T10:00:00Z",
  }).ok, true);
});

test("incident review requires acknowledgement before resolution", () => {
  const opened = createReview().review;
  const premature = transitionSecurityIncidentReview(opened, "resolve", {
    reviewerId: "analyst_1", resolvedAt: "2026-11-30T10:20:00Z",
    note: "Resolved", evidenceReference: "evidence:case/1",
  });
  assert.equal(premature.ok, false);
  assert.equal(premature.review, opened);
});

test("acknowledgement requires a human reviewer, note and monotonic timestamp", () => {
  const opened = createReview().review;
  assert.equal(transitionSecurityIncidentReview(opened, "acknowledge", {
    reviewerId: "analyst_1", reviewedAt: "2026-11-30T10:09:59Z", note: "Reviewed",
  }).ok, false);
  assert.equal(transitionSecurityIncidentReview(opened, "acknowledge", {
    reviewerId: "analyst_1", reviewedAt: "2026-11-30T10:11:00Z", note: "",
  }).ok, false);
  const acknowledged = transitionSecurityIncidentReview(opened, "acknowledge", {
    reviewerId: "analyst_1", reviewedAt: "2026-11-30T10:11:00Z", note: "Investigating export purpose",
  });
  assert.equal(acknowledged.ok, true);
  assert.equal(acknowledged.review.status, "acknowledged");
  assert.equal(opened.status, "open");
  assert.equal(Object.isFrozen(acknowledged.review), true);
});

test("resolution requires evidence and cannot predate acknowledgement", () => {
  const opened = createReview().review;
  const acknowledged = transitionSecurityIncidentReview(opened, "acknowledge", {
    reviewerId: "analyst_1", reviewedAt: "2026-11-30T10:11:00Z", note: "Investigation started",
  }).review;
  assert.equal(transitionSecurityIncidentReview(acknowledged, "resolve", {
    reviewerId: "analyst_2", resolvedAt: "2026-11-30T10:10:59Z",
    note: "Resolved", evidenceReference: "evidence:case/1",
  }).ok, false);
  assert.equal(transitionSecurityIncidentReview(acknowledged, "resolve", {
    reviewerId: "analyst_2", resolvedAt: "2026-11-30T10:20:00Z",
    note: "Export confirmed as approved business activity",
    evidenceReference: "evidence:case/1",
  }).ok, true);
});

test("resolved incidents are terminal and forged review snapshots are rejected", () => {
  const opened = createReview().review;
  const acknowledged = transitionSecurityIncidentReview(opened, "acknowledge", {
    reviewerId: "analyst_1", reviewedAt: "2026-11-30T10:11:00Z", note: "Reviewed",
  }).review;
  const resolved = transitionSecurityIncidentReview(acknowledged, "resolve", {
    reviewerId: "analyst_1", resolvedAt: "2026-11-30T10:20:00Z",
    note: "Closed with evidence", evidenceReference: "evidence:case/2",
  }).review;
  assert.equal(transitionSecurityIncidentReview(resolved, "acknowledge", {}).ok, false);
  assert.equal(transitionSecurityIncidentReview({ ...opened }, "acknowledge", {}).ok, false);
});
