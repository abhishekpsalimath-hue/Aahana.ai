# Aahana 500-task ledger — V4 evidence delta

Date: 2026-12-20
Authority: founder directive issue #564.
Successor: `AAHANA_500_TASK_MASTER_LEDGER_V4_2026-12-20.md`.
Base production main: `89f7c4419ad531bb91e70c65b220a408fc8552d8`.
Previous snapshots V1, V2 and V3 are preserved unchanged. The 500 stable IDs and 11-workstream allocation are unchanged.

## Reconciliation

- Exactly 500 task rows and 500 unique stable IDs.
- Allocation: Student Mode 60; each of the other ten workstreams 44.
- Status totals derived from task rows: 448 proposed; 9 implemented (draft PR); 1 implemented (main); 32 CI-tested; 0 preview-verified; 0 browser/device-verified; 10 production-released.
- No assignment is treated as implementation, and no green build is treated as preview/device acceptance.

## CI-013 — attached-image enhancement routing: production release verified

- PR #563 merged on 2026-12-16; merge commit `c051afe61ef670a7eaf8954f2c86efe70e471e5f`; PR head `c8dfb28b68d8716cdf669794df6b2808793a8960`.
- Exact-head workflows #49828152001 (creative generation) and #49828151610 (interactive experience lab) completed successfully; each passed the full test suite and production build.
- Production deployment `dpl_8FGic6xG449ArihnXJZrcvuqTjXN` is READY on main commit `89f7c4419ad531bb91e70c65b220a408fc8552d8`, created 2026-12-18 18:09:40 UTC. The deployment metadata confirms the production alias `aahana-ai.vercel.app` is attached with no alias error.
- The deployed source at that exact production SHA contains the short enhancement/restoration/retouch/upscale intent patterns in `src/lib/creative/creative-intent.mjs`; the regression tests include concise commands such as “Enhance”, “Improve this photo”, and “Restore this picture”.
- Vercel reports no production runtime error clusters in the preceding 24 hours; the 30-minute error/fatal runtime-log query returned no entries. The log query is not a full functional test.
- No paid provider call and no signed-in attachment-to-output browser/device test was performed. The task is marked production-released for deployed routing code, not as proof that a live image edit succeeded for a user.

## UN-022 — mobile Universe black-wash fix: CI-tested only

- PR #559 branch `fix/mobile-remove-universe-black-wash-20261216`; head `1180239b10336965c4534338a148055bf82d2c5e`; base `6f7808cc2308725ff2736094e50d1986dac4163b`.
- Exact-head interactive experience lab run #49733724703 passed dependency installation, tests and production build.
- Vercel deployment for the exact head was blocked by the daily deployment API limit; no READY exact-head preview exists.
- The branch base predates current production main `89f7c4419ad531bb91e70c65b220a408fc8552d8`. Independent review and authenticated desktop/mid-range Android visual acceptance remain outstanding. The fix is not merged or production-released.
- Next: reconcile the isolated change against current main, rerun exact-head CI, obtain a READY preview when capacity permits, then capture authenticated desktop and Android visual evidence against issue #577.

## Student Mode end-to-end source audit — protected experience unchanged

Reviewed current-main source at `89f7c4419ad531bb91e70c65b220a408fc8552d8`:

- `src/app/learn/page.jsx`: server route authenticates with Supabase `getUser()`, redirects signed-out users to `/login`, and passes the email to the existing learning studio. It does not yet use request-bound `connection()` / claims validation.
- `src/app/learn/learning-studio.jsx`: contains six existing learning modes (Story, Visual Explainer, Play & Solve, Adventure, Talk & Learn, Create & Experiment), ten grade bands, curriculum options, quiz parsing, scoring/retry state and progress-save UI. These structures are protected and were not changed.
- `src/lib/learning/learning-catalog.js`: current category/subject catalogue is present; stable-ID, category and search-quality tasks remain tracked under STU-009..016.
- `src/lib/learning/quiz-bank-policy.mjs`: versioned quiz envelope, bounded fields, question-count, duplicate-stem and fingerprint policies are implemented in source; outstanding task rows include invalid/truncated UI recovery and state/feedback semantics.
- `src/lib/learning/learner-progress-policy.mjs`: bounded concept/misconception identifiers, compact boolean outcomes, attempt limits and deterministic mastery summary are present; boundary and learner-facing feedback tasks remain open.
- `src/app/learn/animated-lesson.jsx`: validates 2–6 scene motion-lesson payloads, primary/support visuals, challenge structure and visual data; contains a built-in Solar System fallback. Fact-check/source-note, consistency and reduced-motion acceptance remain open.
- `src/app/learn/interactive-3d-world.jsx`: contains a Three.js learning world, generated Earth texture from Natural Earth country topology, and the eight named Solar System planets. Low-end performance, context-loss fallback and mobile touch/scroll acceptance remain open.
- Current Student Mode task rows: 60 total; 43 proposed, 6 implemented in draft PRs, 11 CI-tested, 0 preview-verified, 0 browser/device-verified, 0 production-released. The task allocation remains exactly 60.

### Student Mode navigation candidate

PR #715 (`fd425be3f41b01cde2d5a2c8f08f6fcd8e378ec9`) replaces full-document workspace anchors with Next.js `Link` prefetch and aligns the Student Mode auth route with request-bound `connection()` and `getClaims()`. Its three exact-head GitHub workflows passed, but the latest Vercel check failed due to `api-deployments-free-per-day`; the earlier READY preview was not built from this exact head. No independent review or authenticated mobile/desktop timing acceptance is recorded. The PR changes navigation/auth plumbing only; it does not redesign the protected Student Mode layout. No merge or completion credit is assigned.

## STU-037 and STU-038 — Student Mode test-only implementations

- STU-037: PR #726, branch `test/student-progress-outcome-validation-stu037-20261220`, head `8827e96576d93cca1b32b41d7c2037b157e2131f`. Adds regression tests for bounded outcome batches, malformed records, Unicode-normalized stable IDs, misconception IDs, booleans, attempts 1–10, compact output and immutability. Exact-head Vercel Preview `dpl_EE4kLcc3HxkdjW2nCkN2kex9hXfy` is READY with no alias error; build logs show `npm run build` (`npm test && next build`) completed. No separate GitHub Actions run was returned.
- STU-038: PR #727, branch `test/student-progress-summary-stu038-20261220`, head `569f7b504234918b512daa032559bcdbdf465559`. Adds tests for deterministic per-concept aggregation, accuracy/hint counts, exact mastery thresholds, repeated misconceptions, 50-concept bound and immutable output. Exact-head Vercel Preview `dpl_9S5t3aAFRHLMigzYw6RE44Pp6Suu` is READY with no alias error; build logs show 811 tests passed and 0 failed, followed by successful Next.js compilation and TypeScript checks. No separate GitHub Actions run was returned.
- Both are test-only draft PRs based on production main; no Student Mode layout, navigation, learning structure, prompts, routes, persistence or data boundaries changed. Exact-head Vercel tests/builds passed and both previews reached READY; independent review remains pending. No browser/device or production credit.

## Bii evidence — no task credit inferred

- PR #693 head `b28dd52b238535033620381322fe0463ec472f6e` passed all three exact-head workflows: #50567624748 (creative generation), #50567624745 (private image upscale), and #50567624730 (interactive experience lab); all verify jobs passed tests and production builds.
- Exact-head Vercel preview deployment `dpl_3FVDUnZ1NGVEkhwEaeFUjpxQ8C41` reached READY. Anonymous route smoke check returned HTTP 200 for `/bii-preview` and rendered the Three.js artwork mount plus SVG fallback.
- Signed-in browser/device rendering, real voice/chat/media lifecycle acceptance, independent review and founder approval of final Bii character direction remain outstanding. No production release. Bii is not credited as a completed 500-task record because no exact row mapping was established.

## Release and safety boundaries

- No paid provider call, production schema/RLS/Auth/grant/migration change, credential/provider/billing change, external side effect or worker activation was performed.
- Flow remains dry-run/review-request-only; Shield remains evidence/review-oriented; self-build worker remains disabled.
- Routine production promotion remains authorized only when all issue #564 gates pass. No merge or promotion was performed in this run.

## 2026-12-21 evidence refresh — STU-032 and UN-022

### STU-032 — invalid quiz recovery implemented; preview READY, CI still pending

- PR #735: [fix(student): recover safely from invalid quiz responses](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/735).
- Branch: `fix/student-invalid-quiz-recovery-stu032-20261221`; exact head `2d340649849b4d86ca4c14ece4e32c1ca1492c99`.
- Changed paths: `src/app/learn/learning-studio.jsx`, `src/lib/learning/quiz-payload.mjs`, `src/lib/learning/quiz-payload.test.mjs`.
- Only schema-valid quiz payloads reach the existing interactive quiz; malformed, truncated and schema-invalid quiz candidates use the existing retry/feedback surface. Tests cover valid JSON, fenced/prefixed JSON, truncated/malformed/schema-invalid payloads and ordinary prose.
- Exact-head Vercel Preview `dpl_2mKKDLsCJEAiP7D3oDBfKQHWmBmV` is READY and the commit's Vercel status is success. GitHub Actions returned no workflow runs for the exact SHA in this audit; do not claim CI-tested.
- No layout, navigation, learning-structure, prompt, route or data-boundary redesign. No authenticated learner/browser/device acceptance or production release.
- Ledger status: implemented (draft PR). Next: exact-head CI/test/build evidence, independent review and authenticated desktop/mobile acceptance.

### UN-022 — current-main mobile wash candidate and exact preview

- PR #703: [fix(universe): remove mobile radial background wash](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/703).
- Branch: `fix/mobile-universe-gradient-current-main-20261219`; exact preview SHA `c6b1c638e18e0cbd79e67403852d48fdadd00e68`; based on production main `89f7c4419ad531bb91e70c65b220a408fc8552d8`.
- Changed paths: `src/app/globals.css` and `src/lib/universe/mobile-background-wash.test.mjs`. The selector targets the actual `.shell > .main-panel > .space-background` element; tests assert WebGL, depth-star and nebula layers remain present.
- Exact-head Vercel Preview `dpl_tGFCnbJNAkE9VcwWeJEXKtEHY1YG` is READY and the Vercel status is success. No exact-head GitHub Actions run was returned.
- PR #559 remains historical evidence only: its older-head CI pass is not transferred to PR #703. No independent review, authenticated desktop/Android visual acceptance or production release.
- Ledger status: implemented (draft PR). Next: exact-head CI/build, independent review and authenticated desktop plus mid-range Android visual acceptance required by issue #577.

### Reconciled V4 status totals

- Student Mode: 42 proposed, 7 implemented (draft PR), 11 CI-tested.
- Universe: 42 proposed, 1 implemented (draft PR), 0 CI-tested on the current candidate.
- Programme total: 448 proposed; 9 implemented (draft PR); 1 implemented (main); 32 CI-tested; 0 preview-verified; 0 browser/device-verified; 10 production-released. Exactly 500 stable records remain; no ID or historical ledger was removed.
- These are assignment-state counts, not 500 completed tasks. READY previews do not substitute for CI or authenticated visual acceptance.


## 2026-12-21 STU-032 exact-head evidence refresh

- PR #735 remains an open draft; latest branch head is `91c39a17c3ac7df030300e12ddfd91e702d9fbe3`.
- Added balanced top-level JSON extraction to tolerate unrelated braces in surrounding prose and escaped quote/brace characters inside JSON strings. Added regression tests for both cases. Student Mode's existing protected layout, navigation, learning structure, prompts, routes and data boundaries were not changed.
- Exact-head Vercel Preview `dpl_HFT5R8oUPj3CSU5gouz72eQQhH8G` is READY with no alias error. Build logs confirm `npm run build` ran `npm test && next build`: 813 tests passed, 0 failed; Next.js compiled and deployment completed.
- No GitHub Actions run was returned for this SHA. Record as CI-tested based on exact-head Vercel test/build evidence; do not claim a GitHub Actions pass.
- No authenticated learner/browser/device acceptance, independent review or production release. No paid provider call or production data/configuration change.
- STU-032 status moves from implemented (draft PR) to CI-tested. Student Mode status: 42 proposed, 6 implemented (draft PR), 12 CI-tested. Programme status: 448 proposed, 8 implemented (draft PR), 1 implemented (main), 33 CI-tested, 0 preview-verified, 0 browser/device-verified, 10 production-released. Total remains exactly 500 unique records.
- Next: independent review and authenticated desktop/mobile learner acceptance; do not merge or promote before all issue #564 release gates pass.


## 2026-12-21 CI-036 saved-video Files handoff evidence refresh

- PR #573 adds a saved-video handoff: after a successful persisted MP4 response, the assistant adds verified file metadata to the Files list and exposes an "Open saved file" action. Provider HTTP 402 is mapped to a safe, actionable billing-block message; no raw provider error is shown.
- Exact head `3c45512087e8d5048c6a54b622841d02db48094d`; exact-head GitHub workflows #49975991848, #49975989783 and #49975989766 all completed successfully. Exact-head Vercel Preview `dpl_4mrfQ2D95sK3DyWTzGowcTTRYxoP` is READY with no alias error.
- PR base `b8b03f8c8b6d786757ba54c8fd9892c4da0e4a93` predates production main `89f7c4419ad531bb91e70c65b220a408fc8552d8`. PR remains draft. Independent review, rebase/current-main reconciliation and authenticated saved-file reopen acceptance remain outstanding.
- No provider was invoked; no paid spend or production data/configuration change occurred. Status for CI-036 moves from proposed to CI-tested, not preview-verified, browser/device-verified or production-released.
- Creative Intelligence status: 38 proposed, 4 CI-tested, 2 production-released. Programme status after STU-032 and CI-036 evidence updates: 447 proposed, 8 implemented (draft PR), 1 implemented (main), 34 CI-tested, 0 preview-verified, 0 browser/device-verified, 10 production-released. Total remains exactly 500 unique records.
