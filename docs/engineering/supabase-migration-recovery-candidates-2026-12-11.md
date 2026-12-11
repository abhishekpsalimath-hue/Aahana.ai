# Supabase migration recovery candidates — 2026-12-11

Status: evidence inventory only. This document does **not** certify migration equivalence, alter the migration ledger, or authorize replay.

## Why this exists

Production records 42 applied migration versions while current `main` has an incomplete migration history. Historical Git branches retain some missing SQL artifacts. The artifacts below are preserved as candidate recovery evidence. Do not rename them into canonical timestamped migrations, replay them, or mark a ledger version reconciled until the original applied SQL is proven.

## Candidate artifacts with original Git provenance

The six files below were found on retained branch `feat/aahana-agent-worker-phase-b` (branch head `e2f1eec92c96546b6595f68290081c10a147f4f0`). For each file, the blob SHA fetched at the introducing commit is identical to the blob SHA fetched from the retained branch head. This proves the retained file matches that commit's file bytes; it does not by itself prove that the file was the exact SQL submitted to Supabase under the applied ledger version.

| Applied Production ledger version (candidate correspondence) | Preserved SQL path | Introducing commit | File blob SHA |
|---|---|---|---|
| `20261116052348_aahana_self_operations_v1` | `supabase/migrations/20261116053000_aahana_self_operations_v1.sql` | `f71104d625fc8e6a326b0ff56c0a1fc38e1b53f5` (created); `884ca4fb4a6c7fcfbb086f574c8810c6e9d246dd` (service-role grant update) | `72a5c40808bf6769e9514c858b1605c7215197a6` |
| `20261116052925_aahana_executive_briefs_v1` | `supabase/migrations/20261116070000_aahana_executive_briefs_v1.sql` | `744091703b697a851bc74974d9f4c7d5e31c71cb` | `b31d02e38dae90e51c52765240b9e967cec3ca38` |
| `20261116053807_aahana_ops_task_transition_guard_v1` | `supabase/migrations/20261116073000_aahana_ops_task_transition_guard_v1.sql` | `60c34fbdede83d2b10c04b940d59e900bf6fa3b0` | `df2f3c420ddf87e6108ce214fed9ff7b025340dd` |
| `20261116055058_aahana_native_task_engine_v1` | `supabase/migrations/20261116090000_aahana_native_task_engine_v1.sql` | `aa957d224602c06b1d8e648af784917b874577da` | `0e43f4cfe3536722ceaf9ab69b004238ca538adf` |
| `20261116055358_aahana_native_task_engine_user_scoped_rpc_v2` | `supabase/migrations/20261116091500_aahana_native_task_engine_user_scoped_rpc_v2.sql` | `f8498f54bed0192d25a34c840baa6fc827c7c648` | `26ff51df716f44b469156a50070b6062c2a28902` |
| `20261116060237_aahana_operations_audit_immutability_v1` | `supabase/migrations/20261116110000_aahana_operations_audit_immutability_v1.sql` | `eebe0e6ff8fe8a9f449cce6146f644e59ae1080c` | `f479290e67970c5f8eec04c520f17f2d48cd8ad2` |

The candidate correspondences above are based on matching migration purpose and chronology. Note that the preserved filenames use different timestamp prefixes from the Production ledger versions. Treat them as leads for reconciliation, not authoritative version mappings.

## Candidate artifact with exact ledger version in its own header

- Production ledger version: `20261118035802_add_creator_cloud_workspace_and_private_assets`
- Preserved path: `supabase/migrations/20261118035802_add_creator_cloud_workspace_and_private_assets.sql`
- Retained branch: `feat/aahana-assistant-core` (head `28564aac2f5ad11e3793ad2d88ecab4ad25d095b`)
- Introducing commit: `7702409d7da0f38d10c1da4883b094ec325f690c`
- File blob SHA: `52a0cd2c58784d90b0b668c531a31c32525457ee`
- The SQL header explicitly states that this migration was applied to the connected Supabase project as version `20261118035802`.

This is stronger provenance than the six timestamp-mismatched candidates, but it still needs content comparison against a trusted original deployment artifact or equivalent recorded checksum before canonical reconciliation.

## Required next validation

1. Recover the original applied SQL payloads or deployment artifacts for each ledger version; preserve their exact bytes and checksums.
2. For every candidate, compare the full SQL and commit ancestry against the original applied artifact, not merely the filename, purpose, or live catalog.
3. Reconcile migration timestamp/name differences without rewriting the already-applied Supabase migration ledger.
4. Restore only verified artifacts to a controlled recovery branch and document any irrecoverable gaps.
5. Run clean PostgreSQL 16 replay and a separate live-like upgrade against an isolated database with effective RLS assertions.
6. Keep Production read-only until all checks pass and a release plan is reviewed.

## Safety boundary

No Production DDL, DML, migration-history edits, environment changes, or deployment promotion were performed as part of this recovery inventory.