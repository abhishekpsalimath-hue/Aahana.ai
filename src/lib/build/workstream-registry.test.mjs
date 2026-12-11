import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  AAHANA_WORKSTREAM_IDS, AAHANA_WORKSTREAM_REGISTRY,
  AAHANA_CANONICAL_WORKSTREAM_MAP, resolveAahanaCanonicalWorkstream,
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


test("canonical ten-workstream ledger has an explicit fail-closed runtime mapping", () => {
  assert.deepEqual(Object.keys(AAHANA_CANONICAL_WORKSTREAM_MAP), [
    "Core Assistant",
    "Creative Intelligence",
    "Sign-in and account journeys",
    "Files and documents",
    "Multilingual and voice",
    "Aahana self-build",
    "Assistance experience",
    "Universe",
    "Aahana Flow",
    "Aahana Shield",
  ]);
  const claimable = Object.entries(AAHANA_CANONICAL_WORKSTREAM_MAP)
    .filter(([, entry]) => entry.claimable)
    .map(([, entry]) => entry.runtimeWorkstreamId);
  assert.deepEqual(claimable, [
    "core-assistant", "creative-intelligence", "autonomous-agent", "flow", "shield",
  ]);
  for (const [label, entry] of Object.entries(AAHANA_CANONICAL_WORKSTREAM_MAP)) {
    assert.equal(resolveAahanaCanonicalWorkstream(label).claimable, entry.claimable);
    if (!entry.claimable) assert.equal(entry.runtimeWorkstreamId, null);
  }
  assert.equal(resolveAahanaCanonicalWorkstream("Student Mode"), null);
  assert.equal(resolveAahanaCanonicalWorkstream("unknown"), null);
});

test("SQL draft-claim allowlist exactly matches writable runtime registry IDs", async () => {
  const migration = await readFile(
    new URL("../../../supabase/migrations/20261210020000_aahana_claim_draft_change_agent_task_v1.sql", import.meta.url),
    "utf8",
  );
  const allowlistBlock = migration.match(/p_workstream in\s*\(([\s\S]*?)\)/);
  assert.ok(allowlistBlock, "SQL draft-claim allowlist must exist");
  const sqlIds = [...allowlistBlock[1].matchAll(/'([^']+)'/g)].map((match) => match[1]).sort();
  const runtimeWritableIds = AAHANA_WORKSTREAM_REGISTRY
    .filter((entry) => entry.allowedActionScopes.includes("draft-change"))
    .map((entry) => entry.id)
    .sort();
  assert.deepEqual(sqlIds, runtimeWritableIds);
  assert.ok(!sqlIds.includes("student-mode"));
});


test("canonical active and reserve ledgers reconcile to the explicit runtime map", async () => {
  const readLedger = async (path) => readFile(new URL(path, import.meta.url), "utf8");
  const parseAssignments = (source) => {
    const lines = source.split(/\r?\n/);
    const headerIndex = lines.findIndex((line) => line.includes("| Stable ID | Workstream |"));
    assert.notEqual(headerIndex, -1, "assignment table header must exist");
    const headers = lines[headerIndex].split("|").map((value) => value.trim());
    const idIndex = headers.indexOf("Stable ID");
    const workstreamIndex = headers.indexOf("Workstream");
    assert.ok(idIndex > 0 && workstreamIndex > 0, "ID and workstream columns must exist");
    const rows = [];
    for (let index = headerIndex + 1; index < lines.length; index += 1) {
      const line = lines[index].trim();
      if (!line) continue;
      if (!line.startsWith("|")) break;
      if (/^\|\s*:?-{3,}/.test(line)) continue;
      const cells = line.split("|").map((value) => value.trim());
      if (/^[A-Z]+-\d{2}$/.test(cells[idIndex] ?? "")) {
        rows.push({ id: cells[idIndex], workstream: cells[workstreamIndex] });
      }
    }
    return rows;
  };

  const active = parseAssignments(await readLedger("../../../docs/AAHANA_50_ISOLATED_DAILY_ASSIGNMENTS_2026-12-10.md"));
  const reserve = parseAssignments(await readLedger("../../../docs/AAHANA_NEXT_50_QUEUED_ASSIGNMENTS.md"));
  const activeIds = active.map((row) => row.id);
  const reserveIds = reserve.map((row) => row.id);
  assert.equal(active.length, 50);
  assert.equal(reserve.length, 50);
  assert.equal(new Set(activeIds).size, 50, "active IDs must be unique");
  assert.equal(new Set(reserveIds).size, 50, "reserve IDs must be unique");
  assert.equal(activeIds.some((id) => reserveIds.includes(id)), false, "active and reserve IDs must be disjoint");

  const permittedLabels = Object.keys(AAHANA_CANONICAL_WORKSTREAM_MAP).sort();
  const allRows = [...active, ...reserve];
  assert.deepEqual([...new Set(allRows.map((row) => row.workstream))].sort(), permittedLabels);
  for (const { workstream } of allRows) {
    const resolved = resolveAahanaCanonicalWorkstream(workstream);
    assert.ok(resolved, `unknown canonical workstream: ${workstream}`);
    if (resolved.claimable) {
      assert.ok(getAahanaWorkstream(resolved.runtimeWorkstreamId), `missing runtime workstream: ${workstream}`);
      assert.equal(isAahanaWorkstreamActionAllowed(resolved.runtimeWorkstreamId, "draft-change"), true);
    } else {
      assert.equal(resolved.runtimeWorkstreamId, null);
      assert.equal(resolved.claimable, false);
    }
  }

  const activeText = await readLedger("../../../docs/AAHANA_50_ISOLATED_DAILY_ASSIGNMENTS_2026-12-10.md");
  assert.ok(activeText.includes("STUDENT-01") && activeText.includes("Archived only to preserve history"));
  assert.equal(activeIds.includes("STUDENT-01"), false);
  assert.equal(reserveIds.includes("STUDENT-01"), false);
});
