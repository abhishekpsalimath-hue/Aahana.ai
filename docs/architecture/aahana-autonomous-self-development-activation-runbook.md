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


## Daily 50-task autonomous coding worker — 2026-12-10

### Intended operating loop

- The starter backlog contains exactly 50 unique tasks across the registered writable workstreams. All 50 current proposals use the `draft-change` scope; Student Mode is excluded. Task IDs and idempotency keys are stable across calendar days, and the queue reads existing owner-scoped tasks before enqueue so retries and later daily runs do not create duplicate work.
- `.github/workflows/aahana-daily-50-queue.yml` schedules owner-scoped, idempotent persistence at 19:00 Asia/Kolkata (13:30 UTC). It does not run if the explicit API URL, worker environment, or queue feature flags are missing.
- `.github/workflows/aahana-autonomous-coding-worker.yml` checks every 15 minutes and claims at most one task per run. Concurrency is globally limited to one worker.
- GitHub Actions OIDC is verified against the exact repository, workflow filename, `refs/heads/main`, event and audience. No static bearer secret is used.
- Code generation uses the configured server-side Groq provider. Context is bounded to 12 files / 50 KB; output is bounded to 20 files / 2 MB.
- Context and output paths are checked against the registered workstream. Secret-bearing files, protected worker/auth/policy files and symbolic-link paths are excluded or rejected.
- An ephemeral GitHub-hosted Actions runner applies the generated files, runs `npm run build` (the repository build script runs the test suite and Next.js production build), and opens or updates a draft PR.
- A separate finalization step verifies the exact GitHub run, successful coding job, task marker, draft PR, base/head/commit and every changed file before requesting owner review.
- Because the repository is private, finalization also receives the short-lived, workflow-scoped GitHub Actions token through a protected temporary header file for authenticated run/job/PR/file lookups. The token is not logged or exposed to code-generation, test or build steps.
- The worker cannot approve, merge or deploy. Failed tasks are released for bounded retries; stale leases are fenced by the database claim path.

### Required isolated Preview configuration

The coding worker must never write to the shared production Supabase project from a Vercel Preview deployment. The current shared `NEXT_PUBLIC_SUPABASE_URL` and generic `SUPABASE_SECRET_KEY` are deliberately rejected by the coding-worker runtime. The dedicated worker URL must be a distinct HTTPS endpoint from `NEXT_PUBLIC_SUPABASE_URL`; using the same project with a different key is not isolation.

Before any Preview execution, provision a separate isolated Supabase project and configure these Vercel Preview-only variables:

- `AAHANA_WORKER_ENVIRONMENT=isolated-preview`
- `AAHANA_WORKER_SUPABASE_URL` — URL of the isolated worker Supabase project.
- `AAHANA_WORKER_SUPABASE_SECRET_KEY` — service secret for that isolated project.
- `AAHANA_WORKER_OWNER_ID` — owner UUID belonging to that isolated project.
- `AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED=true`
- `AAHANA_WORKER_ENABLED=true`
- `AAHANA_CODING_WORKER_ENABLED=true`
- `AAHANA_DAILY_QUEUE_ENABLED=true`

The GitHub repository variable `AAHANA_API_BASE_URL` must point to the exact reviewed Vercel Preview deployment. The workflows intentionally have no Production URL fallback.

The Preview Supabase project must first receive the reviewed orchestration v2 migrations and the separate draft-change claim migration. Never apply these migrations to Production as part of this worker setup. Validate the migration and SQL lifecycle against disposable PostgreSQL first, then apply only to the dedicated isolated Preview database after owner approval.

- The current 50-item catalog is a one-time starter backlog, not a generator of 50 new unique tasks every day. Once its tasks exist or reach terminal states, the daily queue reports them as already present and does not duplicate them. A separate evidence-driven daily task-signal generator is still required to sustain 50 fresh unique tasks per day after the starter backlog is exhausted.

### Current activation blockers

- The current Vercel environment inventory does not contain the dedicated `AAHANA_WORKER_SUPABASE_URL`, `AAHANA_WORKER_SUPABASE_SECRET_KEY`, `AAHANA_WORKER_ENVIRONMENT`, owner UUID or the four worker/queue feature flags.
- The existing Preview `SUPABASE_SECRET_KEY` is not accepted as a substitute; its paired Supabase URL is shared with the regular app environment and is not proven to be an isolated database.
- Supabase project inventory shows the Aahana project is the active Aahana database, the other active test project belongs to SavorA and must not be repurposed, and the remaining generic project is inactive. No active dedicated Aahana worker-staging project is currently available.
- Exact-head GitHub Actions checks pass on commit `4ecbbb74ec8a591c1a8fba7af206b24b844dd9e8`: unit tests, PostgreSQL lifecycle/concurrency, Flow and Shield quality gate, and interactive lab tests plus production build. The isolated Vercel Sandbox regression suite passed 58/58 targeted tests.
- The GitHub repository variable `AAHANA_API_BASE_URL` must be set to a reviewed Preview deployment URL. The exact-head Vercel Preview deployment is currently blocked by the project's deployment-rate limit.
- The separate draft-change claim migration `20261210020000_aahana_claim_draft_change_agent_task_v1.sql` is part of the open implementation PR and has not been applied to Production.
- No task has been persisted, claimed or executed by this in-product worker. Repository engineering and CI runs are not evidence of Aahana runtime execution.

### Release gates

1. Complete the exact-head GitHub Actions unit, PostgreSQL lifecycle/concurrency, and production-build checks.
2. Review and approve the worker PR and its migration separately from any Production deployment.
3. Provision a dedicated isolated Preview Supabase project and configure only the Preview variables listed above through Vercel's secure environment-variable UI.
4. Apply the migration to that isolated Preview database only after SQL review and disposable PostgreSQL success.
5. Deploy and verify the exact PR head in Vercel Preview; configure the GitHub API URL variable to that deployment.
6. Run a single synthetic daily task end-to-end, verify its draft PR and durable task events, and confirm it stops at `awaiting-owner-review`.
7. Inspect the owner-review, retry, lease-expiry, duplicate-enqueue and Student Mode exclusion paths before allowing the recurring 50-task queue to run.
8. Keep Production flags disabled until a separate explicit Production release decision is made.

Student Mode, production user data, production schema and production deployment remain protected.
