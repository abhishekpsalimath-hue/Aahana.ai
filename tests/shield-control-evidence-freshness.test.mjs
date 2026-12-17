import test from "node:test";
import assert from "node:assert/strict";
import { evaluateControlEvidence, CONTROL_EVIDENCE_LIMITS } from "../src/lib/shield/control-evidence-freshness.mjs";

const now = "2026-12-10T12:00:00.000Z";
const evidence = (overrides = {}) => ({
  evidenceId: "ev-1",
  tenantId: "tenant-a",
  scopeId: "workspace-a",
  controlId: "mfa",
  source: "configuration",
  observedAt: "2026-12-10T10:00:00.000Z",
  expiresAt: "2026-12-11T10:00:00.000Z",
  reviewerId: "reviewer-a",
  reviewedAt: "2026-12-10T11:00:00.000Z",
  reviewStatus: "accepted",
  ...overrides,
});
const input = (overrides = {}) => ({
  tenantId: "tenant-a",
  scopeId: "workspace-a",
  requiredControls: ["mfa", "audit-log"],
  evidence: [evidence()],
  now,
  ...overrides,
});

test("fresh accepted evidence satisfies only the matching tenant, scope and control", () => {
  const result = evaluateControlEvidence(input());
  assert.equal(result.valid, true);
  assert.equal(result.complete, false);
  assert.deepEqual(result.controls.map((item) => item.freshness), ["fresh", "missing"]);
  assert.equal(result.controls[0].reviewerId, "reviewer-a");
  assert.equal(Object.isFrozen(result.controls), true);
  assert.equal(Object.isFrozen(result.gaps), true);
});

test("expired evidence is reported as stale instead of silently accepted", () => {
  const result = evaluateControlEvidence(input({
    evidence: [evidence({ expiresAt: "2026-12-10T11:59:59.000Z" })],
  }));
  assert.equal(result.controls[0].freshness, "stale");
  assert.equal(result.gaps[0].evidenceId, "ev-1");
});

test("pending and rejected evidence remain visible as review gaps", () => {
  for (const reviewStatus of ["pending", "rejected"]) {
    const result = evaluateControlEvidence(input({ evidence: [evidence({ reviewStatus })] }));
    assert.equal(result.controls[0].freshness, "review-required");
  }
});

test("cross-tenant and cross-scope records cannot satisfy a required control", () => {
  const result = evaluateControlEvidence(input({
    evidence: [
      evidence({ tenantId: "tenant-b" }),
      evidence({ evidenceId: "ev-2", scopeId: "workspace-b" }),
    ],
  }));
  assert.equal(result.controls[0].freshness, "missing");
});

test("the newest observation controls freshness when multiple records exist", () => {
  const result = evaluateControlEvidence(input({
    evidence: [
      evidence({ expiresAt: "2026-12-10T11:00:00.000Z" }),
      evidence({
        evidenceId: "ev-2",
        observedAt: "2026-12-10T11:30:00.000Z",
        reviewedAt: "2026-12-10T11:45:00.000Z",
        expiresAt: "2026-12-12T11:30:00.000Z",
      }),
    ],
  }));
  assert.equal(result.controls[0].evidenceId, "ev-2");
  assert.equal(result.controls[0].freshness, "fresh");
});

test("malformed dates, future observations, invalid sources and duplicate IDs fail closed", () => {
  assert.equal(evaluateControlEvidence(input({ evidence: [evidence({ observedAt: "yesterday" })] })).valid, false);
  assert.equal(evaluateControlEvidence(input({ evidence: [evidence({ observedAt: "2026-12-10T13:00:00.000Z" })] })).valid, false);
  assert.equal(evaluateControlEvidence(input({ evidence: [evidence({ source: "unknown" })] })).valid, false);
  assert.equal(evaluateControlEvidence(input({ evidence: [evidence(), evidence()] })).valid, false);
});

test("accessor-backed, hostile and unsupported objects are rejected without invoking getters", () => {
  let invoked = false;
  const accessor = evidence();
  Object.defineProperty(accessor, "reviewerId", { enumerable: true, get() { invoked = true; return "reviewer-a"; } });
  assert.equal(evaluateControlEvidence(input({ evidence: [accessor] })).valid, false);
  assert.equal(invoked, false);
  const hostile = new Proxy({}, { ownKeys() { throw new Error("blocked"); } });
  assert.equal(evaluateControlEvidence(input({ evidence: [hostile] })).valid, false);
  assert.equal(evaluateControlEvidence(input({ extra: true })).valid, false);
});

test("bounded dense arrays and unique required controls are enforced", () => {
  assert.deepEqual(CONTROL_EVIDENCE_LIMITS, { requiredControls: 100, evidenceRecords: 500 });
  const sparse = [];
  sparse.length = 1;
  assert.equal(evaluateControlEvidence(input({ requiredControls: sparse })).valid, false);
  assert.equal(evaluateControlEvidence(input({ requiredControls: ["mfa", "mfa"] })).valid, false);
  assert.equal(evaluateControlEvidence(input({ evidence: Array(501).fill(evidence()) })).valid, false);
});
