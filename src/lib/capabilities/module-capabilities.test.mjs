import test from "node:test";
import assert from "node:assert/strict";
import { AAHANA_MODULE_IDS, getModuleCapabilitySnapshot, resolveModuleCapability } from "./module-capabilities.mjs";

test("unknown modules are rejected", () => {
  assert.throws(() => resolveModuleCapability("made-up"), /Unknown Aahana module/);
});

test("unfinished modules resolve to preview or queued, never ready by default", () => {
  const snapshot = getModuleCapabilitySnapshot();
  assert.deepEqual(AAHANA_MODULE_IDS, ["bii", "universe", "image", "video", "student", "flow", "shield", "agents"]);
  for (const capability of Object.values(snapshot)) {
    assert.ok(["preview", "queued"].includes(capability.state));
    assert.equal(capability.available, false);
  }
});

test("a module becomes ready only when enabled, configured and verified", () => {
  const capability = resolveModuleCapability("image", {
    enabled: true, configured: true, verified: true,
  });
  assert.equal(capability.state, "ready");
  assert.equal(capability.available, true);
});

test("enabled but unconfigured or unverified modules remain queued", () => {
  assert.equal(resolveModuleCapability("video", { enabled: true, configured: false, verified: true }).state, "queued");
  assert.equal(resolveModuleCapability("video", { enabled: true, configured: true, verified: false }).state, "queued");
});

test("explicit disabled state overrides otherwise-ready configuration", () => {
  const capability = resolveModuleCapability("flow", {
    enabled: true, configured: true, verified: true, state: "disabled",
  });
  assert.equal(capability.state, "disabled");
  assert.equal(capability.available, false);
});

test("explicit error state is represented without throwing", () => {
  assert.equal(resolveModuleCapability("shield", { state: "error", reason: "backend unavailable" }).state, "error");
});

test("explicit preview and queued states cannot be promoted by positive readiness facts", () => {
  const facts = { enabled: true, configured: true, verified: true };
  assert.equal(resolveModuleCapability("flow", { ...facts, state: "preview" }).state, "preview");
  assert.equal(resolveModuleCapability("flow", { ...facts, state: "queued" }).state, "queued");
});

test("a requested ready state cannot bypass missing verification", () => {
  assert.equal(resolveModuleCapability("bii", {
    enabled: true, configured: true, verified: false, state: "ready",
  }).state, "queued");
});

test("snapshot is immutable and sanitizes reason length", () => {
  const snapshot = getModuleCapabilitySnapshot({ bii: { reason: "x".repeat(300) } });
  assert.equal(Object.isFrozen(snapshot), true);
  assert.equal(snapshot.bii.reason.length, 240);
});
