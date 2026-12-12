import test from "node:test";
import assert from "node:assert/strict";
import {
  AAHANA_WORKSTREAM_IDS, AAHANA_WORKSTREAM_REGISTRY,
  getAahanaWorkstream, isAahanaWorkstreamActionAllowed,
  isAahanaWorkstreamPathAllowed,
} from "./workstream-registry.mjs";

test("registers the ten founder workstreams plus protected Student Mode exactly once", () => {
  assert.deepEqual(AAHANA_WORKSTREAM_IDS, [
    "core-assistant", "files-documents", "creative-intelligence", "multilingual-voice",
    "autonomous-agent", "assistance-experience", "universe", "sign-in-account",
    "flow", "shield", "student-mode",
  ]);
  assert.equal(new Set(AAHANA_WORKSTREAM_IDS).size, AAHANA_WORKSTREAM_IDS.length);
  assert.equal(Object.isFrozen(AAHANA_WORKSTREAM_REGISTRY), true);
});

test("newly separated product areas remain read-only until their write gates are approved", () => {
  for (const id of ["files-documents", "multilingual-voice", "assistance-experience", "universe", "sign-in-account"]) {
    assert.equal(isAahanaWorkstreamActionAllowed(id, "read-only"), true);
    assert.equal(isAahanaWorkstreamActionAllowed(id, "draft-change"), false);
    assert.deepEqual(getAahanaWorkstream(id).writablePathPrefixes, []);
    assert.equal(isAahanaWorkstreamPathAllowed(id, "src/lib/files/example.mjs"), false);
  }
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
