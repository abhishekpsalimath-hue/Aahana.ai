import test from "node:test";
import assert from "node:assert/strict";
import { BII_SPECIALIST_ROLE_CONTRACTS, areBiiSpecialistRolesDisjoint, getBiiSpecialistRole } from "./bii-specialist-role-contract.mjs";

test("defines the two complementary Bii roles in slots four and five", () => {
  assert.deepEqual(BII_SPECIALIST_ROLE_CONTRACTS.map(({ id, slot }) => ({ id, slot })), [
    { id: "bii-experience-specialist", slot: 4 },
    { id: "bii-intelligence-specialist", slot: 5 },
  ]);
  assert.ok(BII_SPECIALIST_ROLE_CONTRACTS.every((role) => role.productIdentity === "bii"));
});
test("keeps experience and intelligence responsibilities disjoint", () => {
  assert.equal(areBiiSpecialistRolesDisjoint(), true);
});
test("contracts are immutable, read-only by default and unknown roles fail closed", () => {
  assert.ok(Object.isFrozen(BII_SPECIALIST_ROLE_CONTRACTS));
  for (const role of BII_SPECIALIST_ROLE_CONTRACTS) {
    assert.ok(Object.isFrozen(role));
    assert.ok(Object.isFrozen(role.responsibilities));
    assert.ok(Object.isFrozen(role.excludedResponsibilities));
    assert.equal(role.defaultActionScope, "read-only");
    assert.equal(role.requiresOwnerApprovalForWrites, true);
    assert.equal(role.autonomousExecutionEnabled, false);
    assert.ok(role.excludedResponsibilities.includes("production-release-approval"));
  }
  assert.equal(getBiiSpecialistRole("unknown"), null);
});
