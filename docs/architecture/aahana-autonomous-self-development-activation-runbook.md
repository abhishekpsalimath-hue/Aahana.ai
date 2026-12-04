# Aahana Autonomous Self-Development — Activation Runbook

Status: implementation draft; production activation blocked pending migration review and owner approval.

## Current verified state

- The production project already has `public.aahana_agent_tasks`, `public.aahana_agent_task_events`, and `public.aahana_system_events`.
- The queue was empty when inspected: 0 tasks and 0 task events.
- The legacy claim RPC is global: it has no owner or workstream argument. It must not be used by a multi-owner worker.
- The app already contains an owner-scoped orchestration repository and a v2 adapter contract.
- The adapter expects five v2 RPCs: enqueue, owner read, atomic claim, expired-lease recovery, and revision compare-and-swap.
- Student Mode is read-only in the workstream registry and must remain so.
- Worker concurrency remains 1 until atomicity, fencing, idempotency, and recovery are verified.

## Security review correction

Do not revoke authenticated execution from every SECURITY DEFINER function simply because an advisor reports it. Several flagged application RPCs explicitly derive the caller using `auth.uid()` and constrain every task mutation by `user_id = auth.uid()`. These are user-facing, owner-scoped operations; removing their grants without first tracing all callers would break product behavior.

The five new v2 worker RPCs in the draft migration are different: they accept an owner ID from a trusted server-side service-role caller, so their EXECUTE grants are restricted to `service_role`. The service-role key must never be exposed to a browser. The app adapter must verify the authenticated owner before calling them.

## Draft migration contents

`20261204000100_aahana_autonomous_orchestration_v2.sql` adds:
- workstream, canonical versioned orchestration record, revision, and worker identity fields;
- owner-scoped idempotency (replacing the old globally unique idempotency index);
- owner/workstream-scoped queue index;
- v2 RPCs for idempotent enqueue, owner read, atomic owner/workstream claim, expired lease recovery, and revision CAS;
- immutable task event appends and service-role-only RPC execution.

The v2 migration was applied to Supabase Production on 2026-12-04. A live catalog check confirmed all five v2 RPCs exist and are executable by `service_role` only. The disposable PostgreSQL 16 lifecycle and two-session concurrency checks were completed before activation. Keep the worker disabled until the Production service key, dedicated worker credentials, owner identity, and reviewed workstream handlers are configured.

## Required verification before activation

1. Apply the migration only to a staging database cloned from the current schema.
2. Run database tests for two owners, duplicate idempotency keys across owners, same-owner idempotency retries, concurrent claims, stale lease fencing, expired lease recovery, revision conflicts, and owner isolation.
3. Run the repository unit suite and production build.
4. Add an authenticated server route that verifies the session owner and calls the repository; never accept owner identity from an untrusted browser payload.
5. Add a worker entrypoint with bounded concurrency (1), heartbeat, timeout, retry budget, and a strict workstream/path allowlist.
6. Verify draft-only Git changes in an isolated branch and run quality gates before requesting owner review.
7. Keep Student Mode read-only; do not change its UI or writable paths.
8. Deploy only after owner approval; observe queue and worker health before increasing concurrency.

## Not yet complete

- The v2 migration is applied and its five RPCs are present in Production.
- No autonomous worker cycle is active or scheduled in Production.
- No production task has been enqueued or executed.
- No automated self-modification has been merged or deployed.
- The daily founder report is reporting evidence, not proof that a worker is executing.

## Rollback

The migration is additive except for replacing the global idempotency index. Do not run a down migration that drops the new columns or functions after tasks have been enqueued. Before activation, rollback may restore the original global index only if idempotency values remain globally unique. After activation, preserve task records and use a forward corrective migration instead.


## Daily 25-task planning target — 2026-12-04

- The daily autonomous planning policy targets up to **25 evidence-backed tasks per day**. It applies idempotency filtering, deterministic priority ordering, bounded signal counts and the remaining daily quota.
- Draft-change proposals explicitly require owner review. No task is automatically approved, accepted, merged or deployed.
- Student Mode is excluded from this daily batch entirely, including read-only proposals, until the owner separately authorizes work there.
- The daily batch policy is currently a pure planning component. It does not persist the proposals or start a worker. The v2 database migration and authenticated worker rollout gates above remain mandatory.
- Worker concurrency stays at **one active task** until concurrency, lease-fencing, recovery and integration tests pass. A daily target of 25 does not mean 25 simultaneous code executions.


## Guarded worker engine — implementation draft

- Added a server-side worker-cycle library with a single-task claim limit and a bounded lease duration (5 seconds to 5 minutes).
- Worker authorization uses a dedicated bearer secret with constant-time comparison; it returns false unless the explicit worker feature flag is `true` and the configured secret is at least 32 characters.
- The engine dispatches only two exact read-only handler titles: `Prepare daily backlog proposal` and `List approved autonomous workstreams`. It does not accept a handler ID, command, path, provider request, or code from the task body.
- Draft-change tasks and unknown read-only task titles are released without execution. Draft-change work remains subject to a separate owner-review and approval path.
- The v2 claim query filters to `actionScope=read-only` and `scheduled_at <= p_now`, preventing draft-change queue starvation and early execution of future-scheduled tasks.
- Successful read-only work must write a checkpoint before completion. The repository and database CAS layer remain responsible for revision checks and lease fencing.
- Unit tests cover worker authentication, one-task dispatch, draft-change release, unknown-handler release and lease bounds.

This library is **not an active worker endpoint**. It must not be called from a public route or scheduled job until the v2 migration has passed disposable-database integration tests, the server-only secret and owner identity are configured under owner control, and a dedicated authenticated route has been reviewed. No production migration, worker activation or production deployment has occurred.

- Added a private `POST /api/agent/worker` entrypoint. It accepts no task payload; owner ID and worker ID are server-configured, and it requires both `AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED=true` and `AAHANA_WORKER_ENABLED=true`, plus a dedicated bearer secret.
- The worker route's owner-decision verifier always denies approval; the worker cannot approve draft changes. Route configuration and this boundary have static regression coverage.
- The route remains disabled unless both flags and credentials are explicitly configured. Do not configure or invoke it until the v2 migration and disposable-database tests pass.
- Added `POST /api/agent/tasks/[taskId]/decision` for owner-authenticated approve/reject decisions. It derives the approver from the verified session, checks same-origin, bounds the payload, enforces the expected revision, and cannot be used by the worker. No task decision has been submitted.


## Disposable PostgreSQL migration gate — 2026-12-04

- CI now starts an isolated PostgreSQL 16 service, builds a minimal disposable baseline schema, applies the v2 migration with `ON_ERROR_STOP=1`, and runs SQL lifecycle assertions.
- The current lifecycle suite checks idempotent enqueue, owner-scoped reads, read-only/due-time claim filtering, owner isolation during claim, and expired-lease recovery.
- This is a real PostgreSQL execution test, not a production migration and not a clone of the production schema. It does not yet prove simultaneous competing claims, stale-token CAS rejection, revision-conflict behavior, or compatibility with every production trigger/constraint.
- Production migration is complete. Worker activation remains blocked until Production secrets, worker identity, reviewed handlers, and an owner-review workflow are ready.


## Expanded database verification — 2026-12-04

- The disposable PostgreSQL lifecycle fixture now mirrors the live queue's status, source, priority, approval, lease, retry, title/task length, idempotency, and audit-event constraints.
- The migration and lifecycle suite passed on PostgreSQL 16 after adding regression checks for same idempotency key across distinct owners, stale claim-token rejection, valid lease checkpointing, revision conflict handling, and owner approval before draft-change completion.
- A separate two-session test now exercises `FOR UPDATE SKIP LOCKED`: while a higher-priority task row is locked by one transaction, a competing worker must claim the next eligible task; after lock release, the first task must become claimable.
- The latest verified application commit also passed the full unit suite and Experience Lab production build. The preview deployment reached READY.
- These checks are not production activation. The migration is applied in Supabase Production and all five v2 RPCs were verified. The Production environment still lacks `SUPABASE_SECRET_KEY`, `AAHANA_WORKER_SECRET`, `AAHANA_WORKER_OWNER_ID`, `AAHANA_WORKER_ID`, and the two worker enablement flags. The task and event queues were empty at the latest check. The owner-review API has no integrated review UI yet. The owner-review API also has no integrated review UI yet.
- Do not merge or promote this batch as an active autonomous worker release until the concurrency test passes, production secrets are configured directly in the Vercel Production environment, and the owner-review workflow is operational. Student Mode remains untouched.


## Production verification refresh — 2026-12-04

- Vercel Production deployment is READY and aliases `aahana-ai.vercel.app`; the deployed main commit is `ee07a09741e17bc02137b57a14f1ca954cc73b84` (Core Assistant reply persistence and stream completion fix).
- Supabase migration history includes `20261204085655 aahana_autonomous_orchestration_v2`.
- Live catalog inspection confirmed all five v2 RPCs: enqueue, owner read, atomic claim, expired-lease recovery, and compare-and-swap. Their EXECUTE grants are service-role-only; anon and authenticated roles do not have EXECUTE.
- The production task, task-event, and system-event queues were empty at the latest count.
- Vercel Production currently has no `SUPABASE_SECRET_KEY`, worker bearer secret, worker owner UUID, worker ID, or worker enablement flags. Preview-only credentials are not copied into Production.
- Therefore the web app and database foundation are live, but no autonomous worker is currently running. Do not report Core, Flow, Shield, Student or Universe as autonomous until their actual handlers, permissions, tests and monitored execution are delivered. Student Mode remains read-only and must not be modified by the worker.
