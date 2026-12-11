import test from "node:test";
import assert from "node:assert/strict";
import { createSupabaseAgentTaskAdapter, AAHANA_AGENT_TASK_V2_RPC_NAMES } from "./supabase-agent-task-adapter.mjs";

function makeClient(responses = {}) {
  const calls = [];
  return {
    calls,
    async rpc(name, args) {
      calls.push({ name, args });
      const value = responses[name];
      return typeof value === "function"
        ? await value(args)
        : { data: value ?? null, error: null };
    },
  };
}

test("requires a Supabase RPC client and server-authenticated owner verifier", () => {
  assert.throws(() => createSupabaseAgentTaskAdapter(), /server-side Supabase client/);
  assert.throws(() => createSupabaseAgentTaskAdapter({ client: { rpc() {} } }), /owner decision verifier/);
});

test("enqueue passes owner-scoped idempotency and canonical task record to v2 RPC", async () => {
  const record = { revision: 1, task: { taskId: "t1", ownerId: "o1" } };
  const client = makeClient({ [AAHANA_AGENT_TASK_V2_RPC_NAMES.enqueue]: { inserted: true, record } });
  const adapter = createSupabaseAgentTaskAdapter({ client, verifyOwnerDecision: async () => true });
  const input = {
    ownerId: "o1", idempotencyKey: "k1", revision: 1, task: record.task,
    auditEvent: { event: "task.enqueued" },
  };
  assert.deepEqual(await adapter.insertIfAbsent(input), { inserted: true, record });
  assert.equal(client.calls[0].name, "aahana_enqueue_agent_task_v2");
  assert.equal(client.calls[0].args.p_owner_user_id, "o1");
  assert.equal(client.calls[0].args.p_idempotency_key, "k1");
});

test("lists only the requested owner's bounded canonical task records", async () => {
  const records = [{ revision: 2, task: { taskId: "t1", ownerId: "owner-1" } }];
  const client = makeClient({ [AAHANA_AGENT_TASK_V2_RPC_NAMES.listOwned]: records });
  const adapter = createSupabaseAgentTaskAdapter({ client, verifyOwnerDecision: async () => true });
  assert.deepEqual(await adapter.listOwned("owner-1", 25), records);
  assert.equal(client.calls[0].name, "aahana_list_owned_agent_tasks_v2");
  assert.equal(client.calls[0].args.p_owner_user_id, "owner-1");
  assert.equal(client.calls[0].args.p_limit, 25);
});

test("claim is explicitly owner- and workstream-scoped and returns no claim unchanged", async () => {
  const client = makeClient({ [AAHANA_AGENT_TASK_V2_RPC_NAMES.claim]: null });
  const adapter = createSupabaseAgentTaskAdapter({ client, verifyOwnerDecision: async () => true });
  const result = await adapter.claimNextAtomic({
    ownerId: "o1", workerId: "w1", workstream: "core-assistant",
    now: 1000, leaseExpiresAt: 61000, auditEvent: { event: "task.claimed" },
  });
  assert.equal(result, null);
  assert.equal(client.calls[0].args.p_owner_user_id, "o1");
  assert.equal(client.calls[0].args.p_workstream, "core-assistant");
  assert.equal(client.calls[0].args.p_worker_id, "w1");
});

test("owner decisions are delegated to the server-authenticated verifier", async () => {
  const client = makeClient();
  let received;
  const adapter = createSupabaseAgentTaskAdapter({
    client,
    verifyOwnerDecision: async (input) => { received = input; return input.ownerId === input.approverId; },
  });
  assert.equal(await adapter.verifyOwnerDecision({ ownerId: "o1", approverId: "o1" }), true);
  assert.equal(await adapter.verifyOwnerDecision({ ownerId: "o1", approverId: "o2" }), false);
  assert.deepEqual(received, { ownerId: "o1", approverId: "o2" });
});

test("rejects malformed RPC responses and surfaces database errors", async () => {
  const malformed = makeClient({ [AAHANA_AGENT_TASK_V2_RPC_NAMES.enqueue]: { inserted: "yes" } });
  const adapter = createSupabaseAgentTaskAdapter({ client: malformed, verifyOwnerDecision: async () => true });
  await assert.rejects(adapter.insertIfAbsent({
    ownerId: "o1", idempotencyKey: "k", revision: 1, task: {}, auditEvent: {},
  }), /must return inserted/);

  const failed = {
    async rpc() { return { data: null, error: { message: "permission denied" } }; },
  };
  const failingAdapter = createSupabaseAgentTaskAdapter({ client: failed, verifyOwnerDecision: async () => true });
  await assert.rejects(failingAdapter.getOwned("o1", "t1"), /permission denied/);
});

test("draft-change claims use a separate owner/workstream-scoped RPC", async () => {
  const client = makeClient({ [AAHANA_AGENT_TASK_V2_RPC_NAMES.claimDraftChange]: null });
  const adapter = createSupabaseAgentTaskAdapter({ client, verifyOwnerDecision: async () => true });
  const result = await adapter.claimNextDraftChangeAtomic({
    ownerId: "o1", workerId: "coding-worker", workstream: "core-assistant",
    now: 1000, leaseExpiresAt: 61000, auditEvent: { event: "task.claimed", executionScope: "draft-change" },
  });
  assert.equal(result, null);
  assert.equal(client.calls[0].name, "aahana_claim_draft_change_agent_task_v1");
  assert.equal(client.calls[0].args.p_owner_user_id, "o1");
  assert.equal(client.calls[0].args.p_workstream, "core-assistant");
  assert.equal(client.calls[0].args.p_worker_id, "coding-worker");
});
