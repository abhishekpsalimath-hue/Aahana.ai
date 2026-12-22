/**
 * Server-side persistence adapter for Aahana's existing agent-task queue.
 *
 * This adapter targets the owner- and workstream-scoped v2 RPC contract.
 * Keep worker activation disabled until the deployed function definitions and
 * the full claim/CAS lifecycle are independently verified against this adapter.
 * In particular, the CAS database predicate must reject worker-owned writes for
 * non-running rows even when the caller has service-role access.
 *
 * Never import this module from a client component. Supply a server-only Supabase
 * client (service_role key stays on the server) and an owner-verification callback
 * derived from the authenticated server session.
 */
const RPC = Object.freeze({
  enqueue: "aahana_enqueue_agent_task_v2",
  getOwned: "aahana_get_owned_agent_task_v2",
  listOwned: "aahana_list_owned_agent_tasks_v2",
  claim: "aahana_claim_agent_task_v2",
  recover: "aahana_recover_expired_agent_tasks_v2",
  compareAndSwap: "aahana_compare_and_swap_agent_task_v2",
});

function requireRpcClient(client) {
  if (!client || typeof client.rpc !== "function") {
    throw new TypeError("A server-side Supabase client with rpc() is required.");
  }
}
function unwrap(result, label) {
  if (!result || result.error) {
    const message = result?.error?.message || "Unknown Supabase RPC error.";
    throw new Error(label + " failed: " + message);
  }
  return result.data;
}
async function call(client, name, args) {
  return unwrap(await client.rpc(name, args), name);
}
function one(value, label) {
  if (Array.isArray(value)) {
    if (value.length > 1) throw new Error(label + " returned more than one record.");
    return value[0] ?? null;
  }
  return value ?? null;
}
function requireObject(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(label + " must return an object.");
  }
  return value;
}

/**
 * The v2 RPCs return the app's canonical { revision, task } record shape.
 * Keeping conversion in SQL avoids lossy state mapping between the DB queue
 * and the app lifecycle (checkpointed / awaiting-owner-review / completed).
 */
export function createSupabaseAgentTaskAdapter({ client, verifyOwnerDecision } = {}) {
  requireRpcClient(client);
  if (typeof verifyOwnerDecision !== "function") {
    throw new TypeError("A server-authenticated owner decision verifier is required.");
  }

  return Object.freeze({
    async insertIfAbsent(input) {
      const data = requireObject(await call(client, RPC.enqueue, {
        p_owner_user_id: input.ownerId,
        p_idempotency_key: input.idempotencyKey,
        p_record: { revision: input.revision, task: input.task },
        p_audit_event: input.auditEvent,
      }), "enqueue RPC");
      if (typeof data.inserted !== "boolean") throw new TypeError("enqueue RPC must return inserted.");
      return { inserted: data.inserted, record: requireObject(data.record, "enqueue record") };
    },

    async getOwned(ownerId, taskId) {
      const data = one(await call(client, RPC.getOwned, {
        p_owner_user_id: ownerId,
        p_task_id: taskId,
      }), "get-owned RPC");
      return data === null ? null : requireObject(data, "get-owned record");
    },

    async listOwned(ownerId, limit = 50) {
      const data = await call(client, RPC.listOwned, {
        p_owner_user_id: ownerId,
        p_limit: limit,
      });
      if (!Array.isArray(data)) throw new TypeError("list-owned RPC must return an array.");
      return data.map((record) => requireObject(record, "listed record"));
    },

    async claimNextAtomic(input) {
      const data = one(await call(client, RPC.claim, {
        p_owner_user_id: input.ownerId,
        p_worker_id: input.workerId,
        p_workstream: input.workstream,
        p_now: new Date(input.now).toISOString(),
        p_lease_expires_at: new Date(input.leaseExpiresAt).toISOString(),
        p_audit_event: input.auditEvent,
      }), "claim RPC");
      return data === null ? null : requireObject(data, "claim record");
    },

    async recoverExpiredLeases(input) {
      const data = await call(client, RPC.recover, {
        p_owner_user_id: input.ownerId,
        p_now: new Date(input.now).toISOString(),
        p_limit: input.limit,
        p_audit_event: input.auditEvent,
      });
      if (!Array.isArray(data)) throw new TypeError("lease recovery RPC must return an array.");
      return data.map((record) => requireObject(record, "recovered record"));
    },

    async compareAndSwap(input) {
      const data = requireObject(await call(client, RPC.compareAndSwap, {
        p_owner_user_id: input.ownerId,
        p_task_id: input.taskId,
        p_expected_revision: input.expectedRevision,
        p_next_record: input.nextRecord,
        // The deployed RPC reads the fencing token and epoch-ms timestamp from
        // its audit payload, validates them inside the row-locking UPDATE, and
        // strips claimToken before persisting the audit details.
        p_audit_event: {
          ...input.auditEvent,
          claimToken: input.claimToken,
          occurredAt: String(input.now),
        },
      }), "compare-and-swap RPC");
      if (typeof data.updated !== "boolean") throw new TypeError("compare-and-swap RPC must return updated.");
      return {
        updated: data.updated,
        record: data.record === null ? null : requireObject(data.record, "compare-and-swap record"),
      };
    },

    async verifyOwnerDecision(input) {
      return (await verifyOwnerDecision(input)) === true;
    },
  });
}

export const AAHANA_AGENT_TASK_V2_RPC_NAMES = RPC;
