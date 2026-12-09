import test from "node:test";
import assert from "node:assert/strict";
import { DATA_CLASSIFICATIONS, getDataProtectionRequirements, evaluateDataAccess } from "../src/lib/shield/data-protection-policy.mjs";

const allControls = { encryptionAtRest: true, encryptionInTransit: true, mfa: true, audit: true };

test("Shield data classifications expose bounded immutable requirements", () => {
  assert.deepEqual(DATA_CLASSIFICATIONS, ["public", "internal", "confidential", "restricted"]);
  const result = getDataProtectionRequirements("restricted");
  assert.equal(result.valid, true);
  assert.equal(result.requirements.mfa, true);
  assert.equal(Object.isFrozen(result.requirements), true);
  assert.equal(getDataProtectionRequirements("top-secret").valid, false);
});

test("sensitive reads and writes require their declared protection controls", () => {
  const denied = evaluateDataAccess({ classification: "confidential", action: "read", controls: {} });
  assert.equal(denied.allowed, false);
  assert.deepEqual(denied.missingControls, ["encryptionAtRest", "encryptionInTransit", "mfa", "audit"]);
  const allowed = evaluateDataAccess({ classification: "confidential", action: "write", controls: allControls });
  assert.equal(allowed.allowed, true);
  assert.match(allowed.reason, /server-side authorization/u);
});

test("client-supplied approval booleans never authorize confidential exports", () => {
  const result = evaluateDataAccess({
    classification: "restricted",
    action: "export",
    controls: allControls,
    humanApproval: true,
  });
  assert.equal(result.allowed, false);
  const serverGate = evaluateDataAccess({ classification: "restricted", action: "export", controls: allControls });
  assert.equal(serverGate.allowed, false);
  assert.match(serverGate.reason, /server-verified approval record/u);
});

test("rejects malformed, accessor-backed and unsupported policy input", () => {
  let invoked = false;
  const accessor = Object.defineProperty({}, "classification", { enumerable: true, get() { invoked = true; return "public"; } });
  assert.equal(evaluateDataAccess(accessor).allowed, false);
  assert.equal(invoked, false);
  assert.equal(evaluateDataAccess({ classification: "public", action: "delete", controls: {} }).allowed, false);
  assert.equal(evaluateDataAccess({ classification: "public", action: "read", controls: { mfa: "yes" } }).allowed, false);
});
