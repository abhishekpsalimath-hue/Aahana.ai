import test from "node:test";
import assert from "node:assert/strict";
import {
  BII_SHARED_IDENTITY,
  getBiiVentureAdapter,
  isBiiAdapterCapabilityListed,
  listBiiVentureAdapters,
} from "./venture-adapter-catalog.mjs";

const expected = ["aahana", "bandi", "butti", "saarth", "savora"];

test("one shared Bii identity remains a bee", () => {
  assert.deepEqual(BII_SHARED_IDENTITY, { id: "bii", displayName: "Bii", character: "bee" });
});

test("catalog contains exactly the five named SAARTH venture surfaces", () => {
  const adapters = listBiiVentureAdapters();
  assert.deepEqual(adapters.map((adapter) => adapter.ventureId).sort(), expected);
  assert.equal(new Set(adapters.map((adapter) => adapter.ventureId)).size, 5);
});

test("every venture adapter is inert until separately enabled and released", () => {
  for (const adapter of listBiiVentureAdapters()) {
    assert.equal(adapter.enabled, false);
    assert.equal(adapter.executionEnabled, false);
    assert.equal(Object.isFrozen(adapter), true);
    assert.equal(Object.isFrozen(adapter.capabilities), true);
  }
});

test("Aahana and BUTTI expose only their declared product-surface catalog entries", () => {
  assert.equal(isBiiAdapterCapabilityListed("aahana", "student-safe-assistance"), true);
  assert.equal(isBiiAdapterCapabilityListed("aahana", "ride-lifecycle-support"), false);
  assert.equal(isBiiAdapterCapabilityListed("butti", "publishing-workflows"), true);
  assert.equal(isBiiAdapterCapabilityListed("butti", "dispatch-operations-assistance"), false);
});

test("BANDI, SavorA and SAARTH have distinct declared capability packs", () => {
  assert.equal(isBiiAdapterCapabilityListed("bandi", "ride-lifecycle-support"), true);
  assert.equal(isBiiAdapterCapabilityListed("savora", "ordering-assistance"), true);
  assert.equal(isBiiAdapterCapabilityListed("saarth", "cross-venture-reporting"), true);
  assert.equal(isBiiAdapterCapabilityListed("saarth", "customer-and-driver"), false);
});

test("unknown ventures and capabilities fail closed", () => {
  assert.equal(getBiiVentureAdapter("unknown"), null);
  assert.equal(isBiiAdapterCapabilityListed("unknown", "assistant"), false);
  assert.equal(isBiiAdapterCapabilityListed("aahana", "admin.delete"), false);
  assert.equal(getBiiVentureAdapter(null), null);
});

test("catalog arrays cannot be mutated by consumers", () => {
  assert.throws(() => listBiiVentureAdapters().push({ ventureId: "rogue" }), TypeError);
  assert.throws(() => getBiiVentureAdapter("aahana").capabilities.push("admin.delete"), TypeError);
});
