import test from "node:test";
import assert from "node:assert/strict";
import { validateFlowTriggerPolicy } from "./trigger-policy.mjs";

const base = (overrides = {}) => ({
  type: "manual",
  approvalRequired: true,
  retry: { maxAttempts: 2, backoffSeconds: 30 },
  ...overrides,
});

test("manual trigger policy is declarative, frozen and keeps external actions disabled", () => {
  const result = validateFlowTriggerPolicy(base());
  assert.equal(result.valid, true);
  assert.equal(result.policy.type, "manual");
  assert.equal(result.policy.approvalRequired, true);
  assert.equal(result.policy.externalActionsEnabled, false);
  assert.equal(Object.isFrozen(result.policy), true);
  assert.equal(Object.isFrozen(result.policy.retry), true);
});

test("event trigger accepts only catalogued event names", () => {
  assert.equal(validateFlowTriggerPolicy(base({ type: "event", event: "record.created" })).valid, true);
  assert.equal(validateFlowTriggerPolicy(base({ type: "event", event: "email.sent" })).valid, false);
  assert.equal(validateFlowTriggerPolicy(base({ type: "event", event: "record.created", schedule: "daily" })).valid, false);
});

test("schedule trigger requires an allowlisted schedule and valid IANA time zone", () => {
  const result = validateFlowTriggerPolicy(base({
    type: "schedule", schedule: "weekday-daily", timeZone: "Asia/Kolkata",
  }));
  assert.equal(result.valid, true);
  assert.equal(result.policy.timeZone, "Asia/Kolkata");
  assert.equal(validateFlowTriggerPolicy(base({
    type: "schedule", schedule: "every-minute", timeZone: "Asia/Kolkata",
  })).valid, false);
  assert.equal(validateFlowTriggerPolicy(base({
    type: "schedule", schedule: "daily", timeZone: "Not/AZone",
  })).valid, false);
});

test("approval is mandatory and retry limits are bounded", () => {
  for (const input of [
    base({ approvalRequired: false }),
    base({ retry: { maxAttempts: 0, backoffSeconds: 10 } }),
    base({ retry: { maxAttempts: 4, backoffSeconds: 10 } }),
    base({ retry: { maxAttempts: 2, backoffSeconds: 3601 } }),
  ]) assert.equal(validateFlowTriggerPolicy(input).valid, false);
});

test("trigger type settings cannot be mixed", () => {
  assert.equal(validateFlowTriggerPolicy(base({ type: "manual", event: "record.created" })).valid, false);
  assert.equal(validateFlowTriggerPolicy(base({ type: "event", event: "record.updated", timeZone: "UTC" })).valid, false);
  assert.equal(validateFlowTriggerPolicy(base({ type: "schedule", schedule: "daily", timeZone: "UTC", event: "record.created" })).valid, false);
});

test("malformed, inherited, accessor and proxy inputs fail closed", () => {
  const inherited = Object.assign(Object.create({ injected: true }), base());
  const accessor = base();
  Object.defineProperty(accessor, "approvalRequired", { enumerable: true, get() { return true; } });
  const hostile = new Proxy({}, { ownKeys() { throw new Error("blocked"); } });
  assert.equal(validateFlowTriggerPolicy(null).valid, false);
  assert.equal(validateFlowTriggerPolicy(inherited).valid, false);
  assert.equal(validateFlowTriggerPolicy(accessor).valid, false);
  assert.equal(validateFlowTriggerPolicy(hostile).valid, false);
  assert.equal(validateFlowTriggerPolicy(base({ retry: new Proxy({}, { ownKeys() { throw new Error("blocked"); } }) })).valid, false);
});

test("unknown properties are rejected instead of silently changing policy", () => {
  assert.equal(validateFlowTriggerPolicy(base({ executeImmediately: true })).valid, false);
});
