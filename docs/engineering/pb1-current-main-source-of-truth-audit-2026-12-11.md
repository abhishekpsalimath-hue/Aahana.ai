# PB-1 current-main and Production source-of-truth audit

**Audit date:** 2026-12-11  
**Repository:** `abhishekpsalimath-hue/Aahana.ai`  
**Audited main commit:** `e2e1b54293bbad0158bcca4d22aa77af32b613b7`  
**Supabase project:** `hkzgkdtfzrexpiwvodwk`

## Scope and safety

This is a read-only audit and release-gate record. No Supabase migration, DDL, data mutation, environment-variable change, Git merge, or Production deployment was performed.

## Verified current state

- GitHub `main` resolves to `e2e1b54293bbad0158bcca4d22aa77af32b613b7`.
- Vercel's latest Production deployment is READY for that same commit.
- Supabase reports only the `main` branch; no isolated Preview database branch is available.
- Supabase's recorded migration history contains quota, core schema, orchestration, Flow, and Shield migrations. The current GitHub `supabase/migrations` tree does not contain the full migration history represented by the database. A fresh replay cannot be treated as reproducible from the current repository migration directory alone.
- The uploaded PB-1 package's prior scratch PostgreSQL results are useful evidence, but they were based on an older repository baseline and do not establish a replay against this audited main commit.

## Quota RPC reconciliation

The application module `src/lib/chat/ai-request-quota.mjs` calls:

```js
supabase.rpc("reserve_my_ai_request", {
  p_daily_limit: 10,
});
```

The current repository migration tree contains no migration defining `reserve_my_ai_request` or `reserve_ai_request`. However, a read-only Production catalog inspection confirms that all three functions currently exist:

- `public.reserve_my_ai_request(integer)`: SECURITY DEFINER; callable by `authenticated` and `service_role`. The implementation derives identity from `auth.uid()`, fixes the daily limit at 10, and atomically reserves against `ai_usage_daily`.
- `public.reserve_ai_request(uuid, integer)`: SECURITY DEFINER; callable by `service_role` only.
- `public.release_my_ai_request()`: SECURITY DEFINER; callable by `service_role` only.

**Conclusion:** the earlier concern that the live RPC itself is absent was incorrect. The actual blocker is migration-source completeness: Production has quota functions and quota migration history that are not represented in the current GitHub migration directory. Do not add a speculative duplicate quota function or treat the inert PB-1 release stub as an adequate replacement. Recover and version the canonical quota schema/function migrations, then test their replay and grants.

## PB-1 blockers retained

1. Rebase/reconstruct the baseline against the audited main commit, not the older commit named in the uploaded package README.
2. Resolve the repository-vs-Production migration-history gap before claiming clean-database replay.
3. Repair baseline policy handling: checking only whether a policy exists is insufficient; compare role, command, USING and WITH CHECK predicates, and test the live-like pre-existing-policy path with actual RLS assertions.
4. Include the complete quota contract (`ai_usage_daily`, both reserve functions, release function, indexes, grants and revocations) in the canonical migration lineage. Preserve the verified Production behavior and do not weaken the fixed-limit or owner-identity checks.
5. Expand drift checks to validate function signatures, SECURITY DEFINER/search_path, grants, RLS policy expressions, storage bucket/policies, and required constraints.
6. Resolve the historical migration-source correction through an explicit forward-compatible strategy; do not silently rewrite already-applied migration history.
7. Re-run the full migration replay and security suite against current main in PostgreSQL 16. The available runtime in this audit session does not provide a local PostgreSQL server/client, so no local replay is claimed.

## Related Flow safety work

- PR #467 adds a fail-closed owner self-approval guard. Its exact head `b0b1b36854915560543fa9486bae318399fd5b96` has passing Flow/Shield and autonomous self-development workflow runs.
- PR #468 adds PostgreSQL 16 regression coverage for that guard. Exact head `d71abf7564dd6ee6584c0cbfa41b7914b831c111` has a passing PostgreSQL regression run.
- Both remain draft and unapplied to Production. The owner-scoped approval RPC intentionally rejects `approved` until independent reviewer authorization is implemented.

## Release decision

**PB-1 is not ready for Production application.** The migration-source gap, policy-hardening defect, and current-main replay requirement remain release blockers. Keep Production unchanged until these are resolved and validated against an isolated database or a separately approved controlled release process.


## Additional Production RLS and feature-ledger verification

A second read-only catalog pass inspected the live policies and storage configuration. This corrects an important distinction in the PB-1 review:

- Production `projects`, `conversations`, `messages`, and `user_files` have RLS enabled.
- The live `conversations` INSERT/UPDATE policies enforce that a referenced project belongs to the authenticated user.
- The live `messages` INSERT policy restricts client inserts to `role = 'user'` and checks conversation ownership; SELECT also checks conversation ownership.
- The live `user_files` INSERT/UPDATE policies enforce the user folder prefix and referenced project ownership.
- The private `aahana-private` bucket exists and is not public. Its live SELECT/INSERT/UPDATE/DELETE policies scope access to the authenticated user's folder.
- Agent task, task event, and system event ledgers have RLS enabled and explicit authenticated deny policies (`USING (false)`, `WITH CHECK (false)`).

**Interpretation:** Production currently has stronger owner/project/path predicates than the simplified hypothetical policies in `live_like_setup.sql`. This does not make the PB-1 helper safe: the package's generic “policy exists for command” shortcut would still skip validation/reconciliation of existing predicates. The test fixture must model the actual live predicates and assert the effective policies, rather than only checking that catalog entries remain unchanged.

### Actual feature-ledger state

Read-only row counts on Production:

| Table | Rows |
|---|---:|
| `aahana_agent_tasks` | 0 |
| `aahana_agent_task_events` | 0 |
| `flow_workflows` | 0 |
| `flow_execution_runs` | 0 |
| `shield_assessments` | 0 |
| `shield_evidence_reviews` | 0 |
| `shield_verification_events` | 0 |

The `aahana_draft_changes` relation is absent. These results mean the database contains the supporting schema for some features, but there is no durable task, Flow execution, or Shield assessment evidence demonstrating those features have been used end-to-end. The autonomous coding worker is therefore not activated or proven operational.

### Migration lineage comparison

Supabase's migration ledger currently lists 42 applied versions. The repository `supabase/migrations` directory contains only the more recent subset plus a test file. The mismatch must be reconciled from authoritative migration artifacts/version control before a clean database can be reproducibly built. Do not fabricate replacement SQL from live catalog snapshots alone.


## Vercel live alias verification

The current Production deployment `dpl_3qGjRWrBvSCMPLibbv6VDqsQVJro` is READY on `main` at the audited commit. Vercel confirms these aliases on that deployment:

- `https://aahana-ai.vercel.app`
- `https://aahana-ai-git-main-abhishekpsalimath-8291s-projects.vercel.app`

The project-domain inventory currently contains only `aahana-ai.vercel.app`; no custom `aahana.ai` domain is attached to this Vercel project. Do not claim the custom domain is live or change DNS without confirming domain ownership and the intended routing.


### Exact migration-version divergence (read-only comparison)

The current comparison found **42 versions in Supabase's migration ledger** and **22 timestamped SQL migration files in the audited Git tree**.

Applied versions present in Supabase but absent from the repository:

| Version | Applied migration name |
|---|---|
| 20261114200755 | aahana_core_mvp |
| 20261114200806 | aahana_security_tuning |
| 20261114201826 | aahana_free_tier_daily_ai_quota |
| 20261114201838 | aahana_ai_quota_table_access_lockdown |
| 20261114202030 | aahana_authenticated_ai_quota_rpc |
| 20261114202203 | aahana_secure_assistant_message_write |
| 20261114203504 | aahana_harden_free_quota_limit |
| 20261115060909 | release_ai_quota_on_gateway_failure |
| 20261115060933 | lock_release_ai_quota_to_authenticated_users |
| 20261115062033 | optimize_conversation_rls_auth_checks |
| 20261116052348 | aahana_self_operations_v1 |
| 20261116052925 | aahana_executive_briefs_v1 |
| 20261116053807 | aahana_ops_task_transition_guard_v1 |
| 20261116055058 | aahana_native_task_engine_v1 |
| 20261116055358 | aahana_native_task_engine_user_scoped_rpc_v2 |
| 20261116060237 | aahana_operations_audit_immutability_v1 |
| 20261118034137 | allow_learn_conversation_mode |
| 20261118034937 | harden_aahana_task_function_search_paths |
| 20261118035802 | add_creator_cloud_workspace_and_private_assets |
| 20261123062125 | create_aahana_agent_task_ledger |
| 20261123062219 | add_aahana_agent_queue_worker_functions |
| 20261204085655 | aahana_autonomous_orchestration_v2 |
| 20261205045422 | aahana_user_feedback |
| 20261207185537 | revoke_client_quota_release |
| 20261207185552 | lock_shield_verification_authority |
| 20261208052449 | aahana_list_owned_agent_tasks_v2 |

Conversely, six timestamped SQL files in the current repository are not represented by the same version in the live ledger: `20261118000100_aahana_build_locks`, `20261204000100_aahana_autonomous_orchestration_v2`, `20261205000100_aahana_user_feedback`, `20261207000100_revoke_client_quota_release`, `20261207000200_lock_shield_verification_authority`, and `20261208000100_aahana_list_owned_agent_tasks_v2`.

A GitHub commit-history lookup for the missing migration paths returned no recoverable commits. Their authoritative SQL must therefore be recovered from the original migration artifacts, backups, or another approved source. Do not synthesize replacements or rewrite the ledger based on migration names alone.
