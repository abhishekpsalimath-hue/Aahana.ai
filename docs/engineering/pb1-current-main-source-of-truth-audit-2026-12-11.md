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
