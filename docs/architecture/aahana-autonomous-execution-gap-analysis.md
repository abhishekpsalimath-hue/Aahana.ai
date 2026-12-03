# Aahana autonomous execution: persistence and runtime gap analysis

**Status:** Draft engineering audit  
**Scope:** Read-only inspection of the existing Aahana Supabase project and the GitHub default branch.  
**Safety:** No database writes, migrations, data changes, merges, or deployments were performed while preparing this document.

## Executive finding

Aahana already has a persistent agent-task queue in the live Supabase project. Do not create a second orchestration queue until the existing queue has been reconciled with the newer application-level orchestration repository contract.

The live database contains:

- `public.aahana_agent_tasks`
- `public.aahana_agent_task_events`
- `public.aahana_system_events`
- Worker RPCs: `aahana_claim_agent_task`, `aahana_heartbeat_agent_task`, `aahana_finish_agent_task`, and `aahana_fail_agent_task`

The database schema includes owner identity, task title/body, status, source, approval state, approved plan, branch/base SHA, retry counters, lease token/expiry, heartbeat, schedule, result, error summary, artifact URL, and idempotency key. It also has a separate task-event ledger.

## Live database observations (read-only)

Project: `aahana-ai`  
Project ref: `hkzgkdtfzrexpiwvodwk`  
Region: `ap-south-1`  
PostgreSQL: `17.11.0.019`  
Project status at inspection: `ACTIVE_HEALTHY`

### Queue state

- The task table currently contains zero rows.
- The task-event ledger currently contains zero rows.
- The task schema has a bounded retry budget (maximum 5), bounded task/result sizes, a unique idempotency key, a lease consistency check, and queue/lease/owner indexes.
- The claim RPC uses `FOR UPDATE SKIP LOCKED`, increments attempts, and creates a fresh lease token.
- Heartbeat, finish, and fail RPCs require the task ID and lease token and reject expired leases.
- Expired running tasks can be reclaimed by the claim RPC.

### Database access controls

- RLS is enabled on all three agent/system tables.
- No RLS policies are defined for these tables.
- Table ACLs observed for the three tables grant access to `postgres` and `service_role`, not `anon` or `authenticated`.
- Worker RPC ACLs observed grant execute to `postgres` and `service_role`, not `anon` or `authenticated`.
- Worker RPCs use `SECURITY DEFINER` with an empty search path.

This means the Supabase security advisor's current warning about signed-in users executing these four worker RPCs does not match the ACLs returned by the live catalog inspection. Re-run the advisor after confirming the exact deployed ACLs and check whether its findings refer to other overloads or stale metadata before changing grants.

The advisor also reports RLS-enabled tables without policies. Given the current ACLs, this appears intentional for service-role-only worker storage; document this design and keep direct client grants revoked. Do not add broad authenticated policies just to silence the informational lint.

### Current task lifecycle constraints

The existing queue is a simpler task engine than the application-level orchestration contract:

- Live statuses: `pending_approval`, `queued`, `running`, `blocked`, `succeeded`, `failed`, `cancelled`.
- The app-level orchestration contract uses richer states such as `checkpointed` and `awaiting-owner-review`, revision-based compare-and-swap transitions, owner-decision verification, and explicit audit events.
- The live task schema uses UUID task IDs and a single globally unique idempotency key; the app contract currently models opaque string task IDs and owner-scoped idempotency keys.
- The live task schema does not yet represent the nine-workstream registry or per-workstream writable path scopes as first-class database constraints.

These differences must be reconciled explicitly; do not silently map states or loosen database constraints.

## GitHub repository observations

The default branch contains the policy and repository facade for multi-workstream orchestration. The repository facade defines an adapter contract for:

- idempotent enqueue,
- owner-filtered reads,
- atomic claim,
- expired-lease recovery,
- compare-and-swap transitions,
- server-verified owner decisions.

It intentionally has no production database adapter. Repository search on the default branch did not find calls to the live `aahana_*_agent_task` RPCs or an integrated autonomous worker entrypoint.

The current isolated registry PR adds nine registered workstreams and keeps Student Mode read-only. Its CI run passed 506 tests and a production build; Vercel deployment remains rate-limited.

## Recommended implementation sequence

1. **Reconcile, do not duplicate.** Define an explicit mapping between the existing live queue and the app orchestration contract. Prefer an adapter over the existing tables/RPCs if the semantics can be made equivalent without weakening invariants.
2. **Resolve the contract mismatches.** Decide how to represent owner-scoped idempotency, revision numbers, checkpoint evidence, owner review, and the nine workstreams. Use additive migrations only after a reviewed compatibility design.
3. **Harden database ownership boundaries.** Keep worker tables and privileged RPCs unavailable to browser roles. Reconcile advisor findings against catalog ACLs and inspect every existing agent RPC, not only the four worker lifecycle functions.
4. **Add a server-only persistence adapter.** Require a server-side Supabase client, validate every RPC response, map database errors into explicit conflict/denied/not-found outcomes, and never return lease tokens or privileged task data to browser code.
5. **Build the worker integration behind a disabled feature flag.** The worker must claim one task at a time initially, validate workstream and path scope before sandbox execution, heartbeat within the lease, fence stale workers, and persist bounded evidence.
6. **Test the real database contract.** Add SQL-level concurrency tests for duplicate claims, simultaneous enqueue, lease expiry, stale-token rejection, retry exhaustion, owner isolation, idempotency, and immutable event append. Add adapter tests against a disposable Supabase branch/database.
7. **Keep the launch gate owner-controlled.** Draft PR only until the migration and adapter tests pass. No production apply, merge, worker activation, provider activation, or deployment without separate owner approval.

## Explicit non-goals

- No second queue or duplicate event ledger.
- No public or browser-accessible worker RPCs.
- No arbitrary workstream IDs or unrestricted file paths.
- No automatic Student Mode edits.
- No automatic merge or production deployment.
- No secrets, prompts, uploaded files, or private user content copied into audit-event metadata.

## Verification limits

This audit used read-only Supabase catalog queries, migration history, advisor output, and GitHub default-branch source search. It did not execute the worker RPCs, create test tasks, inspect or mutate user task content, run database concurrency tests, or verify a deployed worker process. Therefore it does not establish that a complete autonomous worker is running.
