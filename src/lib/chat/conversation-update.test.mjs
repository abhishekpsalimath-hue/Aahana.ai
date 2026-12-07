import test from "node:test";
import assert from "node:assert/strict";
import { runConversationUpdate } from "./conversation-update.mjs";

test("reports a successful conversation update", async () => {
  const result = await runConversationUpdate(async () => ({ data: { id: "conversation-1" }, error: null }));
  assert.deepEqual(result, { ok: true, error: null });
});

test("reports a database error without treating the update as successful", async () => {
  const failure = new Error("database unavailable");
  const result = await runConversationUpdate(async () => ({ data: null, error: failure }));
  assert.equal(result.ok, false);
  assert.equal(result.error, failure);
});

test("converts a rejected update into a failed result", async () => {
  const failure = new Error("network failure");
  const result = await runConversationUpdate(async () => { throw failure; });
  assert.equal(result.ok, false);
  assert.equal(result.error, failure);
});

test("rejects a missing update callback", async () => {
  await assert.rejects(runConversationUpdate(null), /must be a function/);
});
