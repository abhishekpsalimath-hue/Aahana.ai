import test from "node:test";
import assert from "node:assert/strict";
import {
  AAHANA_WORKSTREAM_IDS, AAHANA_WORKSTREAM_REGISTRY,
  getAahanaWorkstream, isAahanaWorkstreamActionAllowed,
  isAahanaWorkstreamPathAllowed,
} from "./workstream-registry.mjs";

test("registers eleven founder-approved workstreams and reconciles exactly 500 tasks", () => {
  assert.deepEqual(AAHANA_WORKSTREAM_IDS, [
    "core-assistant", "files-documents", "creative-intelligence", "multilingual-voice",
    "autonomous-agent", "assistance-experience", "universe", "sign-in-account",
    "flow", "shield", "student-mode",
  ]);
  assert.equal(new Set(AAHANA_WORKSTREAM_IDS).size, AAHANA_WORKSTREAM_IDS.length);
  assert.equal(Object.isFrozen(AAHANA_WORKSTREAM_REGISTRY), true);
  const expectedAllocation = {
    "core-assistant": 44, "files-documents": 44, "creative-intelligence": 44,
    "multilingual-voice": 44, "autonomous-agent": 44, "assistance-experience": 44,
    "universe": 44, "sign-in-account": 44, "flow": 44, "shield": 44,
    "student-mode": 60,
  };
  assert.deepEqual(
    Object.fromEntries(AAHANA_WORKSTREAM_REGISTRY.map((entry) => [entry.id, entry.taskAllocation])),
    expectedAllocation,
  );
  assert.equal(AAHANA_WORKSTREAM_REGISTRY.reduce((total, entry) => total + entry.taskAllocation, 0), 500);
});

test("newly separated product areas remain read-only until their write gates are approved", () => {
  for (const id of ["files-documents", "multilingual-voice", "assistance-experience", "universe", "sign-in-account"]) {
    assert.equal(isAahanaWorkstreamActionAllowed(id, "read-only"), true);
    assert.equal(isAahanaWorkstreamActionAllowed(id, "draft-change"), false);
    assert.deepEqual(getAahanaWorkstream(id).writablePathPrefixes, []);
    assert.equal(isAahanaWorkstreamPathAllowed(id, "src/lib/files/example.mjs"), false);
  }
});

test("Student Mode is allocated exactly 60 tasks but remains read-only with no writable paths", () => {
  const student = getAahanaWorkstream("student-mode");
  assert.equal(student.taskAllocation, 60);
  assert.equal(isAahanaWorkstreamActionAllowed("student-mode", "read-only"), true);
  assert.equal(isAahanaWorkstreamActionAllowed("student-mode", "draft-change"), false);
  assert.deepEqual(student.writablePathPrefixes, []);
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
