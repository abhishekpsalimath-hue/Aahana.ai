# Production agent queue integration — implementation contract

## Decision

Use the existing `public.aahana_agent_tasks` and `public.aahana_agent_task_events` tables. Do not create a second queue.

The current production claim RPC is unsafe as the app repository adapter: it claims the globally highest-priority eligible task and has no owner or workstream argument. The current task schema also lacks first-class workstream, action-scope, revision, checkpoint, and final owner-review fields. Existing statuses (`pending_approval`, `queued`, `running`, `blocked`, `succeeded`, `failed`, `cancelled`) cannot faithfully represent the app contract (`queued`, `claimed`, `checkpointed`, `awaiting-owner-review`, `completed`, etc.).

Therefore, **do not call the existing claim/finish RPCs from an autonomous worker** until a reviewed v2 database contract is deployed.

## v2 persistence contract

The adapter in `src/lib/build/supabase-agent-task-adapter.mjs` calls only these versioned RPCs:

- `aahana_enqueue_agent_task_v2`
- `aahana_get_owned_agent_task_v2`
- `aahana_claim_agent_task_v2`
- `aahana_recover_expired_agent_tasks_v2`
- `aahana_compare_and_swap_agent_task_v2`

Each RPC must be server/service-role only, use a fixed empty search path when SECURITY DEFINER is required, fully qualify object references, and validate all inputs. The claim RPC must filter by owner and workstream in the same transaction as `FOR UPDATE SKIP LOCKED`; it must reject tasks without owner approval and return the newly issued lease token only to the trusted worker. Heartbeat, completion, failure, and recovery must fence stale lease tokens and expired leases.

RPCs return the canonical app record shape `{ revision, task }` so the adapter does not silently map away lifecycle states. Enqueue idempotency must be unique per owner, not globally. Every mutation and state transition must append an immutable bounded event in the same transaction.

## Required database fields and invariants

- `workstream`: one of the nine IDs in `workstream-registry.mjs`
- `action_scope`: `read-only` or `draft-change`; enforce the registry allowlist
- `revision`: monotonic positive integer for compare-and-swap
- `checkpoint_evidence`: bounded structured evidence, never raw prompts, files, secrets, or user content
- `owner_review`: explicit final review decision, approver UUID, evidence reference and timestamp
- owner-scoped unique idempotency key
- Student Mode is read-only with no writable paths; enforce this in both app policy and database RPC
- max concurrency remains one until duplicate-claim, lease-expiry, fencing, and recovery tests pass

## Adapter security

The adapter accepts an injected server-side Supabase client and a separate verifier that derives owner approval from the authenticated server session. Never expose the service-role key, lease token, task body, or internal events to browser code. Never accept an approver ID as proof merely because it appears in a request body.

## Rollout gates

1. Review and test the v2 SQL against a disposable database; do not apply it directly to production.
2. Verify owner isolation, per-workstream scope, owner approval, idempotent enqueue, concurrent claim exclusion, stale-token rejection, lease recovery, retry exhaustion, CAS conflicts, and append-only audit events.
3. Wire the adapter into the existing repository facade behind a disabled-by-default feature flag.
4. Run integration tests with a single worker and synthetic tasks; Student Mode remains read-only.
5. Only after explicit owner approval, apply the migration and deploy the worker. Do not activate paid providers or auto-merge/deploy generated code.

## Environment and activation audit — 2026-12-04

- The Vercel project currently has `SUPABASE_SECRET_KEY` configured for **Preview only**. No production-targeted Supabase secret/service-role key or dedicated worker invocation secret was present in the environment-variable inventory.
- The production environment has the Supabase URL and publishable key only; those credentials are not sufficient for the service-role-only v2 RPCs.
- Do not copy or retarget the Preview secret into Production as a convenience. Production activation requires an explicit owner-controlled secret configuration and a separately reviewed worker authentication mechanism.
- No Supabase Edge Functions are currently deployed. No worker endpoint is active, and no queue task has been executed.
- The v2 migration has a static regression test for CAS lease fencing, PostgreSQL `LIMIT ... FOR UPDATE SKIP LOCKED` ordering, Student Mode read-only scope, and service-role-only RPC grants. This test does not replace executing the migration against a disposable PostgreSQL/Supabase database.

## Owner-authenticated task intake — 2026-12-04

- Added `POST /api/agent/tasks` for one owner-authenticated task request at a time and `GET /api/agent/tasks?taskId=...` for owner-scoped retrieval.
- The API derives `ownerId` from the Supabase server session. The request cannot supply owner ID, task state, attempt count, lease, checkpoints, approval evidence, or arbitrary payload fields.
- Task creation requires same-origin browser requests, a bounded JSON body, an explicit idempotency key, a registered workstream and an allowed action scope. Student Mode draft changes are rejected by the shared task validator.
- The API is disabled unless `AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED=true`; that flag is not configured in Production. It also requires `SUPABASE_SECRET_KEY` on the server and the v2 RPC migration. Do not enable it before the migration and integration gates pass.
- The API only accepts and reads tasks. It does not claim, execute, merge, deploy, or approve task changes. No worker endpoint is active.
- Added unit tests for owner-derived identity, bounded task defaults, unsupported client fields, and Student Mode read-only enforcement.
