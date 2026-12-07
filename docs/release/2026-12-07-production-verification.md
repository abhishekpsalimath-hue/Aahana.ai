# Aahana AI release verification — 2026-12-07

## Scope and safety

This record captures the production release and remaining verification gates. It does not authorize changes to production secrets, authentication settings, database schema/data, billing, provider settings, or Student Mode layout/learning structure/behaviour.

## Production deployment evidence

- Project: `aahana-ai`
- Production deployment: `dpl_CukfnLJNR4QbM5yUZA6FjjG82Zac`
- Deployment state: `READY`
- Target: `production`
- Git branch / commit: `main` / `1a9d3de8d4cb7437f38251bb0e97f3c1fa504f55`
- Commit subject: `perf: preserve Student Mode 3D renderer during interaction`
- Production alias reported by Vercel: `aahana-ai.vercel.app`
- Build command from package.json: `npm test && next build`
- Vercel deployment reached `READY`; therefore the configured build command completed successfully for this deployment.
- This does not prove a separate browser/device smoke test, GPU benchmark, provider-backed generation, or accessibility audit.

## Current repository state

- Latest reviewed `main` commit: `1a9d3de8d4cb7437f38251bb0e97f3c1fa504f55`.
- Compared with prior production commit `a40d611`, latest main is one commit ahead and changes `src/app/learn/interactive-3d-world.jsx` (51 additions, 6 deletions).
- Existing draft PRs remain unmerged and require exact-head checks/review:
  - #347 Flow and Shield workspace foundation; prototype/local review only.
  - #346 browser speech playback wiring; exact-head CI and browser playback validation required.
  - #345 authenticated workspace boundary; concrete membership resolver required against an approved existing schema.
  - #340 Core Assistant Universe; preview build and unit tests reported by PR, while device GPU/memory and runtime shader checks remain outstanding.

## Supabase security findings

The project security linter reports:
- Leaked-password protection disabled (one Auth finding).
- Eleven public SECURITY DEFINER functions executable by the authenticated role.

The affected functions are:
- `aahana_block_failed_task(uuid,text)`
- `aahana_claim_approved_task(uuid)`
- `aahana_complete_approved_task(uuid,jsonb)`
- `aahana_transition_ops_task(uuid,text)`
- `authorize_shield_reviewer(uuid,uuid,text)`
- `flow_record_approval(uuid,text,text)`
- `record_shield_independent_verification(uuid,text)`
- `release_my_ai_request()`
- `reserve_my_ai_request(integer)`
- `revoke_shield_reviewer(uuid,uuid)`
- `save_ai_reply(uuid,text)`

A read-only catalog review found all 11 linter-flagged functions reference `auth.uid()`, pin a search path, and are not executable by `anon`. This is useful evidence, but it is not a substitute for reviewing each complete function body and testing caller/ownership semantics. Do not blanket-revoke EXECUTE or change function security mode without understanding client call sites.

A read-only table catalog review found 24 public tables with RLS enabled and no table with FORCE ROW LEVEL SECURITY enabled. Policies exist for user-owned data, Flow and Shield scopes, and explicit deny policies for agent/system ledgers. RLS enabled does not mean every policy is correct; verify policy expressions and actual cross-user behaviour with disposable non-production identities. Do not enable FORCE RLS globally without checking service-role, owner and worker paths.

The Auth linter also reports leaked-password protection disabled. Changing this is an Auth configuration action and requires explicit founder approval.

## Release gates still open

1. Browser-smoke-test production on desktop and mobile: sign-in, Core Assistant conversation, file lifecycle, navigation, and recovery/error states.
2. Validate image generation against a fixed prompt/reference-image evaluation set using actual provider artifacts; record provider/model, request ID, dimensions, and pass/fail criteria without exposing secrets.
3. Validate video generation and temporal continuity using actual provider artifacts; verify retry and cancellation behaviour.
4. Validate browser speech playback across supported mobile/desktop browsers, including unsupported APIs, interruption, stale completion and playback errors.
5. Benchmark Universe frame time, memory, context loss and shader compilation on representative low/mid/high-tier mobile devices.
6. Reproduce and resolve the reported astronaut overlay/line artifact with before/after captures.
7. Run Flow concurrency/idempotency tests and Shield reviewer/evidence authorization tests against a disposable database with the current schema.
8. Implement PR #345's membership resolver only after mapping it to the approved existing schema; do not invent or migrate a production membership schema.
9. Keep Student Mode visual-only: no layout, learning structure, data boundary, or behaviour changes.
10. Re-run the Supabase security linter after approved remediation and verify effective grants and RLS behaviour using non-production test identities.

## Environment and approval dependencies

- Provider-backed image/video/voice checks require valid provider credentials, available quota, and a permitted test environment.
- Mobile GPU and browser/device checks require real devices or browser automation with GPU/browser support.
- Database concurrency and RLS tests require a disposable test project or isolated test database.
- Leaked-password protection requires an explicit Auth configuration decision.
- Production function permission changes require function-by-function review and explicit approval.

## Evidence discipline

A deployment marked READY proves the configured build command completed; it does not prove every runtime integration or real-device scenario. Do not count a task as complete without a commit plus a passing focused test or reproducible runtime artifact. Keep unresolved items visible as blockers.
