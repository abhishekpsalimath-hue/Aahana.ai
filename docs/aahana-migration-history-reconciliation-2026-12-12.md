# Aahana production migration-history reconciliation — 2026-12-12

## Scope and safety

This is a read-only audit of the connected production Supabase project `aahana-ai` (`hkzgkdtfzrexpiwvodwk`) and the `main` branch at commit `068347e5c06e639c9766178e2d56c59505f09e84`. No production SQL, migration repair, schema DDL, or worker activation was performed.

## Findings

- Production Supabase is `ACTIVE_HEALTHY`.
- The remote migration ledger contains **42 applied versions**.
- The repository had **22 tracked migration files**.
- Five tracked files used timestamps that did not match the corresponding applied version in the remote ledger. Their SQL content was retained and their filenames were aligned to the exact remote version IDs in this branch:
  - `20261204000100_aahana_autonomous_orchestration_v2.sql` → `20261204085655_aahana_autonomous_orchestration_v2.sql`
  - `20261205000100_aahana_user_feedback.sql` → `20261205045422_aahana_user_feedback.sql`
  - `20261207000100_revoke_client_quota_release.sql` → `20261207185537_revoke_client_quota_release.sql`
  - `20261207000200_lock_shield_verification_authority.sql` → `20261207185552_lock_shield_verification_authority.sql`
  - `20261208000100_aahana_list_owned_agent_tasks_v2.sql` → `20261208052449_aahana_list_owned_agent_tasks_v2.sql`
- After those filename corrections, **21 remote-applied versions still have no corresponding migration file in the repository**. These include the initial core/quota/security migrations, self-operations/native task engine migrations, and the original agent task ledger/worker RPC migrations. Their exact SQL must be recovered from trusted source history or a reviewed schema dump; it must not be invented from current table definitions.
- One repository migration, `20261118000100_aahana_build_locks.sql`, is not applied remotely. The corresponding `public.aahana_build_locks` table is absent. It remains pending and was not applied.
- The remote database contains the v2 orchestration columns and service-role-only v2 RPCs. The v2 RPCs inspected are not executable by `authenticated`.
- `public.user_feedback` exists with owner-scoped SELECT and INSERT policies.
- Both `public.aahana_agent_tasks` and `public.aahana_agent_task_events` currently contain **zero rows**.

## Autonomous worker release blocker

The production/preview Vercel environment inventory currently has `SUPABASE_SECRET_KEY` only in Preview. It does not contain the required worker activation/configuration keys:

- `AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED`
- `AAHANA_WORKER_ENABLED`
- `AAHANA_WORKER_SECRET`
- `AAHANA_WORKER_OWNER_ID`
- `AAHANA_WORKER_ID`

The worker endpoint therefore remains disabled/unconfigured. No task was enqueued and no worker cycle was run. Do not copy Preview secrets to Production or enable the worker until the owner-controlled secret setup, worker identity, task approval policy, and integration tests are complete.

## Security review items

Supabase's current linter reports 10 SECURITY DEFINER functions executable by authenticated users. Some are intentionally owner/reviewer-facing RPCs; the warning is not proof of a vulnerability. Review each function's authorization predicate and caller contract before changing grants. In particular, do not blindly revoke reviewer, Flow approval, or assistant persistence RPCs that are part of authenticated product flows.

## Required reconciliation sequence

1. Recover the 21 missing applied migration files from trusted historical sources where available.
2. For any migration whose source cannot be recovered, generate and review a schema baseline from the actual remote schema in a controlled local environment. Do not synthesize a replacement from table summaries.
3. Verify the full migration chain against a disposable database with `supabase db reset`.
4. Compare local and remote migration lists. Use `supabase migration repair` only for a proven history-record mismatch after schema equivalence is established; it changes migration tracking only and does not apply SQL.
5. Keep `20261118000100_aahana_build_locks.sql` pending until its feature is intentionally released.
6. Only then consider production migration changes or worker activation.

## Verification evidence

- Production database status: `ACTIVE_HEALTHY`.
- Remote migration ledger: 42 entries.
- Task queue and event ledger: zero rows each.
- V2 task RPC privileges: `service_role = EXECUTE`, `authenticated = false`.
- Vercel environment inventory inspected with values hidden; only key names and target environments were reviewed.
- No production schema mutation or worker activation was performed.
