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
- Existing draft PRs remain unmerged and require exact-head checks/review:
  - #350 Universe reconciliation on current main; 4 files, draft, mergeable, Vercel and two GitHub workflows green at `9bbf9bdbcb2146cd4b12f06c816401339c0b7142`.
  - #349 server-configured Gateway credential boundary; 3 files, draft, mergeable, Vercel and interactive lab workflow green at `66511457a35568240167d6afe4fb6bbed25580cd`.
  - #346 browser speech playback wiring; 3 files, draft, mergeable, Vercel and two GitHub workflows green at `e4cae08b9a033930cf445a36cddf3746ea125256`.
  - #347 Flow and Shield current-main integration; 71 files, draft, mergeable, Vercel and three GitHub workflows green at `b9c423bdd3a1da38ef5fc5a25e7fba4dc84de50b`.
  - #345 authenticated workspace boundary; draft, mergeable, Vercel green at `9830268252dfe087de2eb33b59af4451f8ced42f`; integration remains blocked on an approved membership resolver.
  - #348 release evidence documentation; draft, mergeable, Vercel green at `da3bf7b863daf95cddf9c351a0724036a37600ac`.
  - #340 older Universe branch is divergent/not mergeable; #350 is the current-main replacement for the relevant scene work. Do not merge #340.

## 25-task improvement register

Status key: **Implemented (code/CI)** means code exists and the cited automated checks passed, not that production/device behaviour is proven. **Partial** means a bounded implementation exists but a required integration or runtime check is outstanding. **Blocked** means the next proof depends on an unavailable environment, approved model, or founder decision. **Queued** means no implementation is claimed yet.

| # | Area | Concrete task | Status / evidence | Next action |
|---:|---|---|---|---|
| 1 | Core Assistant | Remove caller-supplied `x-vercel-oidc-token` as Gateway credential source | Implemented (code/CI), PR #349, commit `6651145`; Vercel + interactive workflow pass | Verify server env token in permitted Gateway test environment |
| 2 | Core Assistant | Exercise Gateway auth failure and success path with server-owned token | Blocked: active project provider is Groq; do not switch provider without approval | Founder-approved staging test with Gateway configured |
| 3 | Core Assistant | Check conversation metadata update errors before message persistence | Queued; main route currently ignores update result in reviewed path | Add route-level regression tests and fail-closed handling on isolated branch |
| 4 | Core Assistant | Test interrupted stream and persistence failure recovery | Partial; stream finalizer and persistence boundary tests exist | Add route-level retry/recovery scenario and signed-in E2E |
| 5 | Core Assistant | Verify file attach/remove/reopen lifecycle in conversation | Blocked on authenticated browser E2E | Run desktop/mobile signed-in flow and capture evidence |
| 6 | Image generation | Build fixed prompt/reference-image accuracy evaluation corpus | Queued | Define repeatable prompts, references, expected subject/composition criteria |
| 7 | Image generation | Test prompt fidelity and reference-image preservation against real outputs | Blocked: provider credentials/quota and approved test context required | Run evaluation with actual provider artifacts and request metadata |
| 8 | Image generation | Test output dimensions, MIME type, empty/corrupt response handling | Queued | Add provider-response fixture tests and malformed payload cases |
| 9 | Image generation | Test cancellation, timeout and retry without duplicate UI results | Queued | Trace current image route/client lifecycle, then add deterministic tests |
| 10 | Video generation | Build short-form continuity benchmark (subject, wardrobe, scene, camera) | Queued | Define multi-shot rubric and reference prompts |
| 11 | Video generation | Verify provider response parsing and artifact URL lifecycle | Blocked: provider/quota/runtime access not established | Run permitted provider-backed integration test |
| 12 | Video generation | Test cancellation/retry and stale-job suppression | Queued | Add mocked async job lifecycle tests before provider run |
| 13 | Voice | Catch voice enumeration and utterance-construction failures | Implemented (code/CI), PR #346, commit `e4cae08`; workflows pass | Browser test on supported and unsupported browsers |
| 14 | Voice | Cancel active speech and prevent stale completion updates | Implemented (code/CI), PR #346; abort tests pass | Verify mobile interruption/restart with actual browser speech engine |
| 15 | Voice | Verify language/voice selection and playback error UX | Partial; selector/playback adapter covered by unit tests | Validate real voices, locale fallbacks and OS-level errors on devices |
| 16 | Universe | Upgrade distant galaxy to four-arm spiral with bulge, dust lanes and turbulent clumps | Implemented (code/CI), PR #350, commit `9bbf9bd`; tests/build pass | Compile and inspect shader on real WebGL devices |
| 17 | Universe | Add procedural terrestrial/gas-giant surfaces, rings, moons and atmospheres | Implemented (code/CI), PR #350 | Check material shader compilation and visual quality on mobile GPUs |
| 18 | Universe | Add deterministic bounded cosmic dust with one point-cloud draw call | Implemented (code/CI); deterministic, bounds and typed-array tests in PR #350 | Profile GPU time and memory at compact/desktop profiles |
| 19 | Universe | Add comet motion, black-hole disk and instanced asteroid belt | Implemented (code/CI), PR #350 | Validate depth sorting, frame time and visual balance on devices |
| 20 | Universe | Verify context loss/restore, visibility pause, resize and reduced motion | Partial; lifecycle handlers in PR #350, automated build green | Trigger real WebGL context loss and background/foreground transitions |
| 21 | Flow | Prevent approval audit state from being forged/reset via direct writes | Implemented (SQL regression/CI), PR #347 | Run signed-in two-account and concurrency/idempotency E2E |
| 22 | Flow | Verify persistent execution lifecycle and approval audit records | Partial; disposable PostgreSQL lifecycle and approval tests pass in PR #347 | Verify production-shaped worker/side-effect boundary in isolated staging |
| 23 | Shield | Verify reviewer authorization and independent-verification audit trail | Partial; disposable PostgreSQL security migration tests pass in PR #347 | Two-account RLS and concurrent revocation/verification tests |
| 24 | Shield | Resolve workspace membership from a trusted existing schema | Blocked; reviewed schema has no approved tenant/workspace membership table | Founder approves an existing membership source or explicit schema design |
| 25 | Student Mode visuals | Improve graphics/VFX only while preserving layout, learning structure, data boundaries and behaviour | Queued for a separate isolated visual-only pass; no Student Mode files changed in PR #350 | Capture baseline screenshots, define visual acceptance checks, then limit diffs to visual assets/styles |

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
