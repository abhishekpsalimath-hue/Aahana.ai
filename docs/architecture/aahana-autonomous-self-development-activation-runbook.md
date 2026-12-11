# Aahana Autonomous Self-Development — Activation Runbook

Status (2026-12-10): orchestration v2 database primitives are present in Production, but the autonomous coding worker is not operational. Production activation remains blocked pending an isolated code-writing executor, authenticated repository access, task lifecycle integration, owner review UX, and owner approval.

> Historical note: dated sections below record the state at the time they were written. The 2026-12-10 operational revalidation at the end of this document supersedes earlier statements about migration deployment and worker readiness.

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

The migration is deliberately not applied to production. It needs SQL review and a staging test first. In particular, verify that the production table's existing constraints/triggers and the application's timestamp/lease conventions match the new record mapping before applying it.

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

- No v2 migration has been applied.
- No Edge Function/worker is deployed.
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
- Production migration, worker activation, deployment and merge remain blocked until the remaining database cases and production-schema compatibility review are complete.


## Expanded database verification — 2026-12-04

- The disposable PostgreSQL lifecycle fixture now mirrors the live queue's status, source, priority, approval, lease, retry, title/task length, idempotency, and audit-event constraints.
- The migration and lifecycle suite passed on PostgreSQL 16 after adding regression checks for same idempotency key across distinct owners, stale claim-token rejection, valid lease checkpointing, revision conflict handling, and owner approval before draft-change completion.
- A separate two-session test now exercises `FOR UPDATE SKIP LOCKED`: while a higher-priority task row is locked by one transaction, a competing worker must claim the next eligible task; after lock release, the first task must become claimable.
- The latest verified application commit also passed the full unit suite and Experience Lab production build. The preview deployment reached READY.
- These checks are not production activation. The migration remains unapplied in Supabase Production; the production-only service key and worker credentials/owner identity are not configured. The owner-review API also has no integrated review UI yet.
- Do not merge or promote this batch as an active autonomous worker release until the concurrency test passes, production secrets are configured directly in the Vercel Production environment, and the owner-review workflow is operational. Student Mode remains untouched.


## Operational revalidation — 2026-12-10

This section is the current operational source of truth and supersedes contradictory historical snapshots above.

### Production orchestration state

- Production migration inventory includes orchestration v2 migration version `20261204085655` and owner-task-list v2 migration version `20261208052449`.
- The six expected v2 worker RPCs were verified present with service-role/postgres execution grants; anon and authenticated roles do not have execute access.
- Production `public.aahana_agent_tasks` and `public.aahana_agent_task_events` exist and each contained 0 rows at the time of inspection.
- Therefore, the database primitives are deployed, but no production task has been enqueued or executed.
- The route `POST /api/agent/worker` remains fail-closed behind both feature flags, a dedicated bearer secret, owner UUID, worker ID, and server-side Supabase secret. The required worker variables were not present in the Vercel Production environment inventory. The Supabase secret key was not exposed or changed.

### Actual worker capability

- The main-branch handler registry still contains exactly two handlers: `agent.daily-backlog.prepare` and `agent.workstream.inventory`. Both are read-only.
- The daily planner can prepare a 50-item proposal batch, but it does not persist tasks, claim them, write code, or execute a build. Proposal generation is not worker execution.
- No integrated code-writing handler, trusted repository-source adapter, sandbox-to-task executor, recurring worker trigger, or verified code-artifact-to-PR path was found on main.
- Draft-change tasks are not eligible for the current worker cycle; unsupported tasks are released without execution. Owner approval remains separate from worker execution.
- Student Mode remains excluded from autonomous writes and must remain unchanged.

### Isolated sandbox capability check

- A disposable Vercel Sandbox session was started in region `bom1`, with one vCPU, a 120-second timeout, no environment variables, no exposed ports, and network policy `deny-all`.
- Node.js execution succeeded. The existing `sandbox-policy.test.mjs` suite was copied into that isolated environment and all 13 tests passed (13 passed, 0 failed).
- The policy tests cover path traversal and secret-file rejection, file-size bounds, command allowlists, package-manifest restrictions, deny-all network configuration, and owner-approval boundaries.
- A direct Git-source clone attempt failed. No repository credential was injected into the sandbox. This trial proves the isolated runtime and policy tests can execute; it does **not** prove Aahana can yet load its private source, generate code, write a task branch, or open a PR.
- The trial sandbox is not connected to the production worker route or task queue. It must not be described as an active autonomous coding worker.

### Remaining engineering gates before a coding worker can run

1. Add a trusted server-side repository-source adapter (prefer a narrowly scoped GitHub App installation token or equivalent backend-mediated source transfer). Never place GitHub credentials, Vercel tokens, Supabase service keys, or production environment variables inside the sandbox.
2. Integrate `createSafeSandboxOptions`, `validateWorkspaceFiles`, `validateSandboxCommand`, and `validatePackageManifest` into a single executor that creates an ephemeral deny-by-default sandbox, transfers only an allowlisted source snapshot, and enforces file, command, time, CPU, memory, and output limits.
3. Add a code-generation step using an approved server-side model/provider, with bounded input/output and no direct production credentials. The sandbox should receive generated files only; it must not receive provider credentials.
4. Persist task claims, leases, checkpoints, failure states, retry limits, and immutable evidence through the owner/workstream-scoped repository. Ensure heartbeat, lease fencing, cancellation, and idempotency are tested under competing workers.
5. Produce changes only on a dedicated non-protected branch and open a draft PR. No automatic merge, production deployment, database migration, secret mutation, permission change, or Student Mode modification.
6. Run repository unit tests and build checks in the isolated environment; collect stdout/stderr, exit codes, changed-file list, and commit/PR identifiers as auditable evidence.
7. Add an owner-facing review surface that shows the exact diff, test results, security boundaries, and approve/reject controls. Re-check approval and revision transactionally at the server boundary.
8. Only after Preview validation and explicit owner approval should any worker feature flag or Production secret be configured. Do not use a scheduled trigger until a single manual, owner-approved task completes end-to-end.

### Current release decision

- **Coding worker:** not operational; do not claim it has started executing Aahana tasks.
- **Sandbox runtime:** isolated runtime verified; policy suite 13/13 passed.
- **Production queue:** present and empty at inspection.
- **Production deployment / PR merges:** none performed by this revalidation.
- **Student Mode:** untouched.
- **Next safe milestone:** complete and test the trusted source-transfer plus sandbox executor on a dedicated branch, then submit a draft PR for review.
