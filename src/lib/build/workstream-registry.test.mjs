import test from "node:test";
import assert from "node:assert/strict";
import {
  AAHANA_WORKSTREAM_IDS, AAHANA_WORKSTREAM_REGISTRY,
  getAahanaWorkstream, isAahanaWorkstreamActionAllowed,
  isAahanaWorkstreamPathAllowed, isAahanaAutonomousCodingPathAllowed,
} from "./workstream-registry.mjs";

test("registers all current Aahana workstreams exactly once", () => {
  assert.deepEqual(AAHANA_WORKSTREAM_IDS, [
    "core-assistant", "creative-intelligence", "autonomous-agent", "flow",
    "shield", "student-mode", "graphicx", "learning-videos", "games",
  ]);
  assert.equal(new Set(AAHANA_WORKSTREAM_IDS).size, AAHANA_WORKSTREAM_IDS.length);
  assert.equal(Object.isFrozen(AAHANA_WORKSTREAM_REGISTRY), true);
});

test("Student Mode is read-only and has no writable path prefixes", () => {
  assert.equal(isAahanaWorkstreamActionAllowed("student-mode", "read-only"), true);
  assert.equal(isAahanaWorkstreamActionAllowed("student-mode", "draft-change"), false);
  assert.deepEqual(getAahanaWorkstream("student-mode").writablePathPrefixes, []);
});

test("path checks fail closed and require an explicit registered prefix", () => {
  assert.equal(isAahanaWorkstreamPathAllowed("core-assistant", "src/lib/chat/route.mjs"), true);
  assert.equal(isAahanaWorkstreamPathAllowed("core-assistant", "src/app/assistant-workspace.jsx"), true);
  assert.equal(isAahanaWorkstreamPathAllowed("core-assistant", "src/app/assistant-workspace.jsx.bak"), false);
  assert.equal(isAahanaWorkstreamPathAllowed("student-mode", "src/app/student/page.jsx"), false);
  assert.equal(isAahanaWorkstreamPathAllowed("unknown", "src/lib/chat/route.mjs"), false);
  assert.equal(isAahanaWorkstreamPathAllowed("core-assistant", "../secrets.env"), false);
  assert.equal(isAahanaWorkstreamPathAllowed("core-assistant", "/src/lib/chat/route.mjs"), false);
  assert.equal(isAahanaWorkstreamPathAllowed("core-assistant", "src\\lib\\chat\\route.mjs"), false);
  assert.equal(isAahanaWorkstreamPathAllowed("core-assistant", "src//lib/chat/route.mjs"), false);
});

test("autonomous agent can update build modules but not API routes", () => {
  assert.equal(isAahanaWorkstreamPathAllowed("autonomous-agent", "src/lib/build/aahana-coding-worker.mjs"), true);
  assert.equal(isAahanaWorkstreamPathAllowed("autonomous-agent", "src/app/api/agent/worker/coding/claim/route.js"), false);
  assert.equal(isAahanaWorkstreamPathAllowed("autonomous-agent", "src/app/api/agent/worker/coding/generate/route.js"), false);
  assert.equal(isAahanaWorkstreamPathAllowed("autonomous-agent", "src/app/api/agent/worker/coding/finalize/route.js"), false);
  assert.equal(isAahanaWorkstreamPathAllowed("autonomous-agent", "src/app/api/agent/worker/coding/fail/route.js"), false);
  assert.equal(isAahanaWorkstreamPathAllowed("autonomous-agent", "src/app/api/agent/tasks/daily-enqueue/route.js"), false);
  assert.equal(isAahanaWorkstreamPathAllowed("autonomous-agent", "src/app/api/agent/worker/coding/route.js"), false);
  assert.equal(isAahanaWorkstreamPathAllowed("autonomous-agent", "src/app/api/agent/worker/route.js"), false);
  assert.equal(isAahanaWorkstreamPathAllowed("autonomous-agent", "src/app/api/agent/tasks/decision/route.js"), false);
});

test("autonomous coding cannot modify its authentication, queue, or policy enforcement files", () => {
  for (const path of [
    "src/lib/build/github-actions-oidc.mjs",
    "src/lib/build/aahana-worker-route-runtime.mjs",
    "src/lib/build/sandbox-policy.mjs",
    "src/lib/build/workstream-registry.mjs",
    "src/lib/build/aahana-coding-codegen.mjs",
    "src/lib/build/aahana-coding-worker-engine.mjs",
    "src/lib/build/aahana-coding-worker-engine.test.mjs",
    "src/lib/build/aahana-coding-worker-route.test.mjs",
    "src/lib/build/aahana-coding-codegen.test.mjs",
    "src/lib/build/github-actions-oidc.test.mjs",
    "src/lib/build/workstream-registry.test.mjs",
    "src/app/api/agent/worker/coding/claim/route.js",
    "src/app/api/agent/worker/coding/finalize/route.js",
  ]) {
    assert.equal(isAahanaAutonomousCodingPathAllowed("autonomous-agent", path), false);
  }
  assert.equal(isAahanaAutonomousCodingPathAllowed("autonomous-agent", "src/lib/build/aahana-coding-worker-engine.mjs"), false);
  assert.equal(isAahanaAutonomousCodingPathAllowed("autonomous-agent", "src/lib/build/feature-module.mjs"), true);
});
