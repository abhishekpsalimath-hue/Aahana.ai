# Aahana AI release verification — 2026-12-07

## Scope and safety

This record captures the production release and the remaining verification gates. It does not authorize changes to production secrets, authentication settings, database schema/data, billing, provider settings, or Student Mode layout/learning structure/behaviour.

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
- This record does not claim a separate browser/device smoke test, GPU benchmark, provider-backed generation, or accessibility audit.

## Current repository state

- Latest reviewed `main` commit: `1a9d3de8d4cb7437f38251bb0e97f3c1fa504f55`.
- Compared with the prior production commit `a40d611`, the latest main commit is one commit ahead and changes `src/app/learn/interactive-3d-world.jsx` (51 additions, 6 deletions).
- Existing draft PRs remain unmerged and require their own exact-head checks and review:
  - #347 Flow and Shield workspace foundation; explicitly prototype/local review only.
  - #346 browser speech playback wiring; requires exact-head CI and browser playback validation.
  - #345 authenticated workspace boundary; concrete membership resolver is still required against an approved existing schema.
  - #340 Core Assistant Universe; preview build and unit tests reported by PR, while device GPU/memory and runtime shader checks remain outstanding.

## Supabase security findings

The Supabase project security linter currently reports:
- Leaked-password protection disabled (one Auth finding).
- Eleven public SECURITY DEFINER functions executable by the authenticated role.

The affected functions reported by the linter are:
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

These are warnings, not proof of an exploitable vulnerability. Before changing grants or function security mode, review each function body, caller expectations, ownership checks, and worker/service-role paths. Do not blanket-revoke EXECUTE or change production Auth settings without explicit founder approval.

## Release gates still open

1. Browser smoke test the production alias on desktop and mobile: sign-in, Core Assistant conversation, file upload lifecycle, navigation, and error/recovery states.
2. Validate image generation against a fixed prompt/reference-image evaluation set using actual provider artifacts; record provider/model, request ID, output dimensions, and pass/fail criteria without exposing secrets.
3. Validate video generation and temporal continuity using actual provider artifacts; verify retry and cancellation behaviour.
4. Validate browser speech playback across supported mobile and desktop browsers, including unsupported APIs, interruption, and stale completion handling.
5. Benchmark Universe frame time, memory, context loss and shader compilation on representative low/mid/high-tier mobile devices.
6. Reproduce and resolve the reported astronaut overlay/line artifact with before/after captures.
7. Run Flow concurrency/idempotency tests and Shield reviewer/evidence authorization tests against a disposable database with the current schema.
8. Implement the PR #345 membership resolver only after mapping to the already-approved schema; do not invent or migrate a production membership schema.
9. Keep Student Mode visual-only: no layout, learning structure, data boundary, or behaviour changes.
10. Re-run the Supabase security linter after any approved remediation and verify effective grants and RLS behaviour using non-production test identities.

## Environment and approval dependencies

- Provider-backed image/video/voice checks require valid provider credentials, available quota, and a permitted test environment.
- Mobile GPU and browser/device checks require real devices or a browser automation environment with GPU/browser support.
- Database concurrency and RLS tests require a disposable test project or isolated test database.
- Leaked-password protection requires an explicit Auth configuration decision.
- Production function permission changes require function-by-function review and explicit approval.

## Evidence discipline

A deployment marked READY proves the configured build command completed; it does not prove every runtime integration or real-device scenario. Do not count a task as complete without a commit plus a passing focused test or reproducible runtime artifact. Keep all unresolved items visible as blockers.
