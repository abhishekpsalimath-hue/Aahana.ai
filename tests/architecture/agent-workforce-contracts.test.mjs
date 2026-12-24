import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const readJson = (relativePath) => JSON.parse(readFileSync(
  fileURLToPath(new URL(relativePath, import.meta.url)), "utf8"
));

const aahana = readJson("../../config/agents/aahana-five-seat-contract.v1.json");
const workforce = readJson("../../config/workforce/company-workforce-registry.v1.json");

test("Aahana contract defines exactly five unique seats and exactly two Bii specialists", () => {
  assert.equal(aahana.registryId, "aahana-agent-seats");
  assert.equal(aahana.requiredSeatCount, 5);
  assert.equal(aahana.seats.length, 5);
  assert.equal(new Set(aahana.seats.map(({ seatId }) => seatId)).size, 5);
  assert.equal(aahana.seats.filter(({ tags = [] }) => tags.includes("bii-specialist")).length, 2);
  assert.deepEqual(
    aahana.seats.filter(({ tags = [] }) => tags.includes("bii-specialist")).map(({ seatId }) => seatId),
    ["AA-A4", "AA-A5"]
  );
});

test("legacy seats cannot be registered until all three identities are reconciled", () => {
  const legacySeats = aahana.seats.filter(({ seatId }) => ["AA-A1", "AA-A2", "AA-A3"].includes(seatId));
  assert.equal(legacySeats.length, 3);
  for (const seat of legacySeats) {
    assert.equal(seat.legacyIdentity, "unresolved");
    assert.equal(seat.preserveLegacyCharter, true);
    assert.equal(seat.preserveLegacySchedule, true);
  }
  assert.equal(aahana.runtimeEnabled, false);
});

test("company workforce has an independent registry and is not counted as Aahana seats", () => {
  assert.equal(workforce.registryId, "company-virtual-workforce");
  assert.equal(workforce.separation, "independent-of-aahana-agent-seats");
  assert.equal(workforce.runtimeEnabled, false);
  assert.notEqual(workforce.registryId, aahana.registryId);
  assert.ok(workforce.executiveRoles.some(({ roleId }) => roleId === "EXEC-COO"));
  assert.ok(workforce.departments.includes("engineering"));
});

test("junior workforce roles default to read-only or draft-only and cannot elevate themselves", () => {
  assert.equal(workforce.defaultJuniorPolicy.actionTier, "read-only-or-draft-only");
  assert.equal(workforce.defaultJuniorPolicy.maySelfElevate, false);
  assert.equal(workforce.delegationPolicy.wideningAllowed, false);
  assert.equal(workforce.delegationPolicy.selfAppointmentAllowed, false);
  assert.equal(workforce.delegationPolicy.selfCharterMutationAllowed, false);
});

test("both systems remain design-only until separate release gates are approved", () => {
  assert.equal(aahana.status, "design-only");
  assert.equal(aahana.runtimeEnabled, false);
  assert.equal(workforce.status, "design-only");
  assert.equal(workforce.runtimeEnabled, false);
});
