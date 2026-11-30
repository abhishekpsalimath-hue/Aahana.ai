# Aahana Flow + Shield persistence design — 30 November 2026

## Status

**Design only — not a migration.** This document proposes the smallest safe persistence boundary for Flow and Shield based on a read-only inspection of the current Aahana Supabase schema. No SQL, data, grants, RLS policies, Auth settings, or production resources were changed.

## Current database facts

The live `public` schema currently contains 17 tables. Every listed table has RLS enabled. Relevant existing tables include:

- `aahana_agent_tasks`: autonomous-agent task queue, owned by `owner_user_id`, with approval, lease, retry and result fields.
- `aahana_agent_task_events`: event history linked to agent tasks.
- `aahana_system_events`: system-level events.
- `aahana_ops_tasks` and `aahana_ops_events`: earlier user-scoped operations records.
- `aahana_exec_briefs`: user-owned executive briefs.
- `projects`, `conversations`, `creator_workspace_documents`: existing user-owned project/workspace records.

There is currently **no Flow run/step/approval table, no Shield incident/event table, and no workspace or workspace-membership table**. Existing ownership is predominantly direct user ownership via `auth.uid() = user_id` or `owner_user_id`. The current database therefore supports a personal-user ownership model, not a proven multi-member tenant model.

### Existing agent store is not Flow persistence

Do not repurpose `aahana_agent_tasks` as Flow runs. Autonomous agent tasks have worker leases, retries and agent-specific execution semantics. Flow is a user-authored workflow engine with ordered steps, approvals, idempotency and run state. Coupling them would blur cancellation, ownership, retry and audit semantics. Flow may later enqueue an agent task through a narrowly defined adapter, but the records and lifecycle remain separate.

### Current private server-side tables

Read-only privilege inspection confirms that `aahana_agent_tasks`, `aahana_agent_task_events` and `aahana_system_events` currently have table privileges for `service_role` and `postgres`, with no direct table grants to `anon` or `authenticated`. RLS is enabled and there are no policies on those three tables. Preserve this deny-by-default server-only boundary; do not add broad client grants to silence an advisor.

## Recommended first release: personal ownership

Until a real workspace membership model exists, scope Flow and Shield records to the authenticated owner:

- Derive `owner_user_id` from the verified server session using `auth.getUser()`/validated claims; never accept it as an authorization fact from request JSON.
- Do not accept a client-provided `tenantId` or role as proof of access.
- Use a server-only database adapter for privileged writes. Keep the service-role key out of browser code and all `NEXT_PUBLIC_*` variables.
- If direct authenticated reads are later required, expose only the minimum columns and add explicit owner-scoped SELECT policies. Every UPDATE policy must include both `USING` and `WITH CHECK`; inserts must bind ownership to `auth.uid()`.
- Treat the in-memory Flow and Shield contracts as domain validation only; they are not a substitute for authenticated route handlers, persistent transactions, or database constraints.

## Proposed records

These are logical entities for a future reviewed migration. Names and exact column definitions are provisional until the migration history is recovered and a schema diff is reviewed.

### Flow

1. `aahana_flow_runs`
   - `id`, `owner_user_id`, `workflow_key`, `workflow_version`, `status`, `idempotency_key`
   - `created_at`, `started_at`, `finished_at`, `cancelled_at`
   - Bounded, redacted run metadata only; never store provider credentials or raw secrets.

2. `aahana_flow_steps`
   - `id`, `run_id`, `step_key`, `step_order`, `status`, `attempt_count`
   - Opaque input/output references, stable error code, idempotency key, lifecycle timestamps.
   - Unique `(run_id, step_order)`; foreign key to the run; state transitions enforced server-side.

3. `aahana_flow_approvals`
   - `id`, `run_id`, `step_id`, `owner_user_id`, `decision`, `decided_by`, `decision_note`, `decided_at`.
   - Approval must be tied to the same owner and exact run/step; no client-side approval flag can resume a run.

### Shield

1. `aahana_shield_events`
   - `id`, `owner_user_id`, `source`, `event_type`, `severity`, `summary`, redacted `details`, `occurred_at`, `dedupe_key`.
   - Append-only from the application perspective; unique dedupe key per owner/source. No raw access tokens, passwords, session cookies, or unredacted provider payloads.

2. `aahana_shield_incident_reviews`
   - `id`, `owner_user_id`, `event_id`, `status`, `created_by`, `acknowledged_by`, `resolved_by`, notes, evidence reference and timestamps.
   - Monotonic `open → acknowledged → resolved`; resolution requires acknowledgement, human reviewer and evidence reference.

3. `aahana_shield_review_events`
   - Append-only transition history for incident review creation, acknowledgement and resolution.
   - A review's current status is a projection of validated history; never silently rewrite prior reviewer evidence.

## Future multi-user workspaces

Do not implement shared access until the product has a clear workspace lifecycle and the database can enforce it. A future model will need:

- `aahana_workspaces`: stable workspace identity and owner.
- `aahana_workspace_memberships`: user, workspace, role, active/revoked state, invitation/acceptance metadata.
- Server-side membership resolution on every Flow/Shield operation.
- Role and tenant checks in the service layer, with matching database protections.
- Revocation semantics and audit history.

The current `workspace-membership-contract.mjs` is a pure validation contract; it does not read a membership table or prove a user's membership. Do not present it as live authorization.

## Migration-history reconciliation gate

The live migration ledger reports 22 applied versions. The main branch contains only two migration files. A historical agent-worker branch contains nine migration SQL files, but most of those filenames carry timestamps that do not match the corresponding live ledger versions. That branch is useful recovery evidence, not a migration source that can be copied or replayed safely.

Before creating any new migration:

1. Recover the authoritative SQL for all 22 applied versions from Git history, deployment artifacts or the original migration source.
2. Compare each file's exact version, name, checksum and effects against the live schema.
3. Resolve duplicate/renamed versions and any migrations that were applied outside the repository.
4. Reconstruct a complete baseline on a disposable Supabase development branch and verify it matches production.
5. Only then generate a new migration using the Supabase CLI's migration workflow, review the SQL and run advisors/tests. Never edit the live migration ledger to make the lists appear aligned.

## Release gates

- No migration is applied by this design.
- No direct client grants are added to agent/system tables.
- No Flow or Shield provider is activated.
- No cross-tenant feature is advertised until membership resolution is real.
- Flow and Shield remain isolated from Assistant and Student Mode.
- Production merge/deploy remains subject to explicit owner approval.
