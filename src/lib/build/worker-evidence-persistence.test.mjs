import test from "node:test";
import assert from "node:assert/strict";
import {
  AAHANA_WORKER_EVIDENCE_BUCKET,
  MAX_AAHANA_WORKER_EVIDENCE_BYTES,
  persistAahanaWorkerEvidenceArtifact,
  removeAahanaWorkerEvidenceArtifact,
} from "./worker-evidence-persistence.mjs";

function fakeStorage() {
  const calls = [];
  return {
    calls,
    from(bucket) {
      assert.equal(bucket, AAHANA_WORKER_EVIDENCE_BUCKET);
      return {
        async upload(path, bytes, options) {
          calls.push({ method: "upload", path, bytes, options });
          return { error: null };
        },
        async remove(paths) {
          calls.push({ method: "remove", paths });
          return { error: null };
        },
      };
    },
  };
}

test("persists bounded worker output to private storage and returns an opaque artifact reference", async () => {
  const storage = fakeStorage();
  const result = await persistAahanaWorkerEvidenceArtifact({
    storage,
    ownerId: "owner-123",
    taskId: "task-456",
    checkpointId: "worker-1:task-456:2",
    handlerId: "agent.workstream.inventory",
    output: { status: "inventory-ready", workstreams: ["flow", "shield"] },
    now: 1000,
  });
  assert.match(result.evidenceRef, /^artifact:\/\/aahana-private\/owner-123\/agent-evidence\/task-456\//);
  assert.equal(result.evidenceRef.includes("?"), false);
  assert.equal(storage.calls[0].method, "upload");
  assert.equal(storage.calls[0].options.upsert, false);
  assert.equal(storage.calls[0].options.contentType, "application/json");
  assert.ok(storage.calls[0].bytes.byteLength <= MAX_AAHANA_WORKER_EVIDENCE_BYTES);
  assert.equal(typeof result.remove, "function");
  await result.remove();
  assert.equal(storage.calls[1].method, "remove");
});

test("rejects missing storage, unsafe identifiers, and oversized output before upload", async () => {
  const storage = fakeStorage();
  const base = {
    storage, ownerId: "owner-123", taskId: "task-456",
    checkpointId: "checkpoint-1", handlerId: "agent.workstream.inventory",
    output: { ok: true }, now: 1000,
  };
  await assert.rejects(persistAahanaWorkerEvidenceArtifact({ ...base, storage: null }), /server-side private storage/);
  await assert.rejects(persistAahanaWorkerEvidenceArtifact({ ...base, ownerId: "../other" }), /stable opaque identifier/);
  await assert.rejects(persistAahanaWorkerEvidenceArtifact({ ...base, output: { value: "x".repeat(MAX_AAHANA_WORKER_EVIDENCE_BYTES) } }), /64 KB/);
  assert.equal(storage.calls.length, 0);
});

test("surfaces storage upload failure and validates cleanup paths", async () => {
  const failing = { from: () => ({ upload: async () => ({ error: new Error("denied") }) }) };
  await assert.rejects(persistAahanaWorkerEvidenceArtifact({
    storage: failing, ownerId: "owner-123", taskId: "task-456",
    checkpointId: "checkpoint-1", handlerId: "agent.workstream.inventory",
    output: { ok: true }, now: 1000,
  }), /upload failed/);
  await assert.rejects(removeAahanaWorkerEvidenceArtifact({ storage: fakeStorage(), objectPath: "../escape" }), /valid private worker evidence/);
});
