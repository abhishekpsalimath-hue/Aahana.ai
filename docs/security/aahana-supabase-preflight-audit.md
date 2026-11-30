# Aahana Supabase preflight audit — 30 November 2026

## Purpose and safety boundary

Read-only preflight for the proposed Aahana Flow + Shield backend work. This review inspected the live project's migration ledger, public table metadata, grants, selected function definitions, and Supabase security/performance/health advisors.

**No SQL was executed that changes schema or data.** No migration was applied, no auth or project setting was changed, and no user records were read or modified. This document is an audit record, not a migration.

## Findings

### 1. Migration history is not represented completely in the repository

- The live database migration ledger reports **22 applied migration versions**.
- Both `main` and `feat/aahana-flow-shield-foundation` currently contain only **2 SQL files** under `supabase/migrations/`.
- The two checked-in files are `20261116041250_aahana_private_user_memory.sql` and `20261118000100_aahana_build_locks.sql`.
- The live ledger includes additional migrations for the core MVP, quota controls, secure assistant writes, self-operations, executive briefs, native task engine, audit immutability, creator workspace assets, and agent task queue functions.

**Decision:** migration creation is blocked until the missing migration source files are recovered and the repository's migration history is reconciled with the live database. Do not invent new migration versions, replay old DDL, or apply a new schema change against this incomplete history.

### 2. Agent/system tables are private to privileged server-side access

The advisor reports RLS enabled with no policies on:

- `public.aahana_agent_tasks`
- `public.aahana_agent_task_events`
- `public.aahana_system_events`

A read-only privilege check found no SELECT, INSERT, UPDATE, or DELETE table grants for either `anon` or `authenticated` on these three tables. `service_role` and `postgres` have table privileges. The empty policy set therefore currently aligns with a server-only access model; it is not evidence that ordinary signed-in clients can directly read these tables.

**Decision:** preserve the deny-by-default posture. Do not add broad authenticated policies just to silence the advisor. Before wiring a UI or API, document the server-side service-role boundary, verify that privileged credentials never enter browser bundles, and add only narrowly scoped user-facing read/write paths if product requirements actually need them.

### 3. Seven SECURITY DEFINER RPCs need context-aware review, not blanket revocation

Supabase flags these authenticated-callable functions:

- `aahana_block_failed_task`
- `aahana_claim_approved_task`
- `aahana_complete_approved_task`
- `aahana_transition_ops_task`
- `release_my_ai_request`
- `reserve_my_ai_request`
- `save_ai_reply`

The inspected definitions all set an empty search path and explicitly require `auth.uid()`. Task transitions constrain updates by the caller's `user_id`; assistant reply writes first verify ownership of the conversation; quota operations key their writes to the authenticated user. The inspected ACLs grant execute to `authenticated` and `service_role`, not `anon` or `PUBLIC`.

**Decision:** the advisor warning is real and deserves ongoing review, but the inspected bodies show intentional user-scoped RPC patterns. Do not revoke authenticated execution without tracing callers and validating the intended product flows. Add regression tests for unauthenticated calls, cross-user task IDs, invalid transitions, and payload limits before extending these functions.

### 4. Auth configuration warning

The security advisor reports that leaked-password protection is disabled. This is an Auth project setting, not a code-only change.

**Decision:** record it for owner review. Do not change the existing Auth setting as part of this draft work.

### 5. Other advisor results

- Security advisor: the three RLS/no-policy findings, seven SECURITY DEFINER warnings, and the leaked-password-protection warning described above.
- Performance advisor: eight indexes are currently reported as unused. Do not remove them based on this snapshot; several may be newly introduced or serve infrequent workloads.
- Health advisor: no findings returned at the time of this audit.

## Required sequence before Flow/Shield persistence

1. Recover the missing migration SQL from the authoritative source and reconcile all 22 live migration versions with version-controlled files.
2. Produce and review a schema diff without applying it to production.
3. Define tenant/workspace membership from trusted server-side identity; never accept a client-supplied tenant ID as authorization.
4. Design separate persisted records for Flow runs/steps/approvals and Shield events/reviews, with tenant ownership, append-only audit history where appropriate, and explicit retention limits.
5. Keep service-role operations server-only. For any authenticated Data API surface, grant only required privileges and write row-scoped RLS policies; do not expose internal agent event/task tables by default.
6. Add integration tests for cross-tenant access, missing membership, revoked membership, unauthenticated requests, approval bypass, and audit immutability.
7. Run Supabase security/performance advisors and application tests against a disposable development branch before any production approval.

## Release status

**Draft only.** No provider integration was activated. No Flow or Shield persistence was created. No production deploy, merge, migration application, auth-setting change, or existing-user/data change was performed.

## Migration source recovery follow-up

The branch inventory was expanded after the initial preflight. Although `main` and this draft branch each contain only two migration SQL files, historical Aahana branches contain additional candidate SQL. Several filenames resemble live applied migrations but use different version prefixes, and several applied versions still have no source candidate. The exact per-version inventory and branch provenance are recorded in `docs/security/aahana-migration-recovery-inventory.md`. This improves recovery visibility but does not remove the migration-history blocker: no candidate should be replayed or renamed without exact provenance and schema/function comparison.

## Follow-up schema and ownership inspection — 30 November 2026

A second read-only inspection confirmed 17 public tables, all with RLS enabled. There is no dedicated Flow run/step/approval persistence, no Shield event/incident persistence, and no workspace or workspace-membership table. Existing autonomous work is represented by `aahana_agent_tasks` and `aahana_agent_task_events`, with agent-specific lease and worker semantics; these should not be repurposed as Flow runs.

The agent task, agent event and system event tables have privileges only for `service_role` and `postgres` in the inspected table grants. No direct grants were found for `anon` or `authenticated`. The absence of RLS policies on these three tables is therefore consistent with the current private server-only model. Keep it that way unless a narrowly scoped, reviewed access path is required.

The migration recovery investigation found one historical agent-worker branch with nine migration files. Only the private-user-memory filename exactly matches one live migration version; the other source filenames carry different timestamps from the corresponding live ledger entries. They are recovery clues, not safe files to copy/replay. Several live migration versions still have no recovered SQL source.

The proposed Flow/Shield record model and ownership boundaries are documented separately in `docs/architecture/aahana-flow-shield-persistence-design.md`. This is a design proposal only. No table, policy, grant, function, Auth setting or user data was changed.
