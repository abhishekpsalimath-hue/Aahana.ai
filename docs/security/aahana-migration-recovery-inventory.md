# Aahana migration recovery inventory — 30 November 2026

## Why this inventory exists

The live Supabase project reports 22 applied migration versions. The current `main` branch and Flow/Shield draft branch each contain only two migration SQL files. A search across other Aahana branches found additional historical SQL candidates, but several candidate filenames have timestamps that do not match the applied migration ledger. This document records what was actually found so nobody treats a similarly named file as an authoritative replay source.

No SQL was applied and no schema or data was changed during this inventory.

## Live migration ledger

| Applied version | Applied name | Source status in checked branch history |
|---|---|---|
| 20261114200755 | aahana_core_mvp | Not located |
| 20261114200806 | aahana_security_tuning | Not located |
| 20261114201826 | aahana_free_tier_daily_ai_quota | Not located |
| 20261114201838 | aahana_ai_quota_table_access_lockdown | Not located |
| 20261114202030 | aahana_authenticated_ai_quota_rpc | Not located |
| 20261114202203 | aahana_secure_assistant_message_write | Not located |
| 20261114203504 | aahana_harden_free_quota_limit | Not located |
| 20261115060909 | release_ai_quota_on_gateway_failure | Not located |
| 20261115060933 | lock_release_ai_quota_to_authenticated_users | Not located |
| 20261115062033 | optimize_conversation_rls_auth_checks | Not located |
| 20261116041250 | aahana_private_user_memory | Exact filename found on main and historical branches |
| 20261116052348 | aahana_self_operations_v1 | Similar-name candidate exists, but filename timestamp differs |
| 20261116052925 | aahana_executive_briefs_v1 | Similar-name candidate exists, but filename timestamp differs |
| 20261116053807 | aahana_ops_task_transition_guard_v1 | Similar-name candidate exists, but filename timestamp differs |
| 20261116055058 | aahana_native_task_engine_v1 | Similar-name candidate exists, but filename timestamp differs |
| 20261116055358 | aahana_native_task_engine_user_scoped_rpc_v2 | Similar-name candidate exists, but filename timestamp differs |
| 20261116060237 | aahana_operations_audit_immutability_v1 | Similar-name candidate exists, but filename timestamp differs |
| 20261118034137 | allow_learn_conversation_mode | Not located |
| 20261118034937 | harden_aahana_task_function_search_paths | Not located |
| 20261118035802 | add_creator_cloud_workspace_and_private_assets | Exact filename found on historical branches |
| 20261123062125 | create_aahana_agent_task_ledger | Related queue/table candidates found under different names and timestamps; exact source not located |
| 20261123062219 | add_aahana_agent_queue_worker_functions | Related worker-function candidate found under a different name and timestamp; exact source not located |

## Candidate source locations inspected

- `feat/aahana-agent-worker-phase-b` contains nine migration files, including the private memory, self-operations, executive briefs, task transition guard, native task engine, user-scoped RPC, audit immutability, autonomous agent queue and agent worker phase-B files.
- `feat/aahana-assistant-core` contains the same general operations/task set and an exact-named creator cloud workspace/private assets file.
- `feat/aahana-learning-studio` also contains the creator cloud workspace/private assets candidate.
- `feat/durable-video-job-supabase-adapter` contains the build-lock file and a durable-video-jobs migration. The live migration ledger inspected for this project does not list either of those names.
- The agent worker phase-B branch's migration files include `20261116053000_aahana_self_operations_v1.sql`, `20261116070000_aahana_executive_briefs_v1.sql`, `20261116073000_aahana_ops_task_transition_guard_v1.sql`, `20261116090000_aahana_native_task_engine_v1.sql`, `20261116091500_aahana_native_task_engine_user_scoped_rpc_v2.sql`, and `20261116110000_aahana_operations_audit_immutability_v1.sql`. Their suffixes resemble live migration names, but their version prefixes do not equal the versions recorded in Supabase. They must not be renamed and replayed as if they were the applied source.
- The branch's `20261116130000_aahana_autonomous_agent_queue_v1.sql` and `20261119190000_aahana_agent_worker_phase_b.sql` are related candidates for the later agent task ledger and worker functions, but their names and versions do not match the live ledger entries. They require a content-level diff against the live schema and functions before they can be accepted as historical source.

## Safe recovery decision

The repository has useful partial historical candidates, but it does not yet contain a verified one-to-one source set for all 22 applied versions. In particular, the first ten core/quota/assistant-write migrations and the two November 18 learning/task hardening migrations were not located in the checked branch history.

Before any new migration is authored or applied:

1. Recover the exact original SQL for every applied version from the original deployment artifact, CI artifact, secure backup, or responsible maintainer.
2. Match each SQL file to the exact version and name in the live migration ledger.
3. Compare the recovered DDL, policies, grants, indexes and function bodies against the live schema using read-only inspection.
4. Record checksum/provenance and reconcile repository history without replaying already-applied migrations.
5. Only then design new Flow/Shield tables as a separate reviewed migration, test on a disposable Supabase branch, and request explicit production approval.

**No new migration is included in this PR.** This is a recovery inventory, not a schema change or deployment instruction.
