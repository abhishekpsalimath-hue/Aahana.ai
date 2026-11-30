# Stage 1 — Core Assistant Prompt Baseline Gate

Status: **Stage 1 extraction implemented; 72-case byte-equivalence gate and exact-head CI passed; draft review only**

## Immutable source baseline

- Production baseline commit: `5276ca5ea73aaf6c5283e7e81c69b4124fbab9bb`
- Source: `src/app/api/chat/route.js`
- Source blob SHA fetched from `main`: `1127f9237dc33b0321e6143dd8658b47997e9510`
- Package test command: `node --test`
- Package build command: `npm test && next build`

The prompt is assembled inline in `POST` as an array joined with one space. It contains static instruction blocks plus dynamic contributions from `getKnowledgeDepthGuidance(mode)`, `getLanguageGuidance(prompt)`, the selected mode, and the Build-only conditional blocks.

## Required compatibility boundary

Stage 1 must preserve the exact final system-prompt bytes for every covered input. It must not change:
- Student Mode / `learn` behaviour or its separate message handling.
- Private-memory retrieval, opt-in checks, account scoping, or message placement.
- Research intent, retrieval, citation/source handling, or message placement.
- Conversation history selection, ordering, bounds, or image-message handling.
- Provider selection, provider calls, auth, Supabase queries, environment variables, or route responses.
- Any creative-generation or autonomous-agent execution path.

Only the prompt's organisation into named, composable blocks is in scope.

## Snapshot matrix to capture before refactoring

The proposed 72-case matrix is 12 prompt scenarios across each of the six API modes:
`solve`, `create`, `write`, `build`, `improve`, and `learn`.

The 12 scenarios must cover:
1. English plain-language prompt.
2. Kannada native script.
3. Kannada Latin transliteration.
4. Hindi native script.
5. Tamil native script.
6. Telugu native script.
7. Malayalam native script.
8. Mixed English + regional-language prompt.
9. Ambiguous short follow-up.
10. Technical/coding prompt.
11. Current-information/research-intent prompt.
12. Creative/image/video/3D prompt.

Each case records the exact composed system prompt, byte length, SHA-256, selected mode, and language-guidance output. The fixture must not contain user data, credentials, conversation history, or private memories.

## Evidence status and blocker

- The source route was fetched successfully from `main`; its current blob SHA is recorded above.
- The repository's package scripts confirm the native test runner is Node's built-in test runner.
- The previously mentioned `eval/offline-harness` branch and `evals/` directory were not found during the earlier repository inspection. The claimed 440/440 result is therefore **unverified** and is not accepted as a baseline.
- The earlier code-search limitation is historical and does not block this Stage 1 change; no external evaluation score is used as release evidence.
- The 72-case golden snapshot fixture has now been captured on the isolated branch from the exact pinned route and helper blob SHAs listed below. It contains complete prompt text, UTF-8 byte lengths and SHA-256 digests for all six modes × twelve scenarios.
- The prompt builder is extracted into `src/lib/ai/system-prompt.mjs`; the chat route delegates to it. Exact-head GitHub Actions run `46373438280` completed successfully, including the full `npm run build` command (`npm test` and Next.js production build). Independent replay matched 72/72 complete prompt strings, byte lengths and SHA-256 digests. The gate is **implemented and CI-verified**.

## Stage 1 completion and remaining release gate

1. The baseline is pinned to production commit `5276ca5ea73aaf6c5283e7e81c69b4124fbab9bb`.
2. The extracted builder and 72-case fixture are committed on this isolated branch.
3. Exact-head CI passed; independent replay confirmed 72/72 exact matches.
4. Vercel preview creation was rate-limited by the project's daily deployment quota; this is not a successful preview and must not be represented as one.
5. Remaining before release: human review of the route-only diff and, when the preview quota permits, a preview smoke test. Merge/deploy still requires explicit owner approval.

## Parallel workstream boundaries

- **Core Assistant:** Stage 1 prompt extraction and baseline gate are implemented; multilingual transliteration work remains isolated in PR #281.
- **Creative Intelligence:** benchmark hard-failure gate is isolated in PR #283; no provider activation, credential changes, or generation-behaviour changes are authorised.
- **Autonomous Aahana Agent:** owner-gated self-build candidate is isolated in PR #273; authenticated owner-flow E2E and security review remain outstanding. No task execution or permission expansion.
- **Universe:** parked behind the three current priorities.
- **Student Mode:** frozen; no changes.

## Release controls

This branch is isolated from production. No merge, deployment, provider activation, auth/configuration change, migration, or modification of existing users/data/settings is authorised by this Stage 1 approval.

## Stage 1 implementation checkpoint

- Snapshot source commit: `5276ca5ea73aaf6c5283e7e81c69b4124fbab9bb`.
- Chat route blob: `1127f9237dc33b0321e6143dd8658b47997e9510`.
- Language guidance blob: `239ccb531ea588063b7e112e72ce1133a3563f45`.
- Knowledge-depth guidance blob: `7e3a6370bb9ed4114e85efda15f91792ffe59256`.
- Snapshot fixture: `src/lib/ai/__snapshots__/system-prompt-baseline.json` (72 cases; full prompt text + UTF-8 byte length + SHA-256 per case).
- Extracted builder: `src/lib/ai/system-prompt.mjs`.
- Equality tests: `src/lib/ai/system-prompt.test.mjs`.
- Route change: replaces the inline array with `buildAahanaSystemPrompt(mode, prompt)` and relocates the two guidance imports into the pure builder module.
- No other route logic, auth, Supabase, memory, research, context, provider, creative, Student Mode UI or production settings are in scope.
- Current production `main` still points to the pinned baseline commit. The branch is ahead of production `main` and zero commits behind it as of 2026-11-30 (verified against `main`).

## Additional repository reconciliation findings

### Existing prompt-extraction candidate — PR #95

PR #95 contains a prior `src/lib/ai/system-prompt.mjs` extraction and a provider-direct 100-case runner. It is **not safe to reuse as-is** for this Stage 1 baseline:
- Its head is based on `stage-1/five-dimension-evaluation`, not the pinned production baseline.
- Its extracted prompt function accepts only `mode`; the current production route also composes `getKnowledgeDepthGuidance(mode)` and `getLanguageGuidance(prompt)`.
- The candidate prompt replaces the current script-preserving multilingual guidance with a shorter, materially different block.
- Its route diff is not limited to prompt extraction: the candidate route changes request parsing and other chat-route behavior relative to the current source.
- Its tests assert selected phrases and a dry-run report, but do not establish byte-for-byte equivalence to the current production route across the 72-case matrix.

Conclusion: PR #95 is useful as a reference for an isolated provider-direct evaluation runner, but it is **not a valid baseline or drop-in Stage 1 implementation**. Do not merge, cherry-pick, or stack on it without rebuilding from the pinned production baseline and proving exact output equivalence.

### Creative Intelligence audit

The pinned production tree already includes a broad, test-paired creative subsystem:
- Image prompt direction, subject-specific identity handling, image edit prompting and provider status.
- Image generation, bounded request/response parsing, image validation and upscale helpers.
- Image benchmark cases, sample review, series review, benchmark scoring, regression checks, snapshots, model comparison, and improvement proposals.
- Video prompt/storyboard/render planning, provider capability registry, continuity preflight, generation validation, job lifecycle/repository, and sample review.
- Authenticated image generation/edit/upscale and video generation API routes.

The 110-case image catalogue and the video benchmark catalogue are **offline test inputs**, not proof of generated-image/video accuracy. Human-scored outputs and provider-backed runs are still separate evidence. Do not claim an 80% accuracy result without a completed, reproducible generation-and-review run.

### Creative benchmark implementation — current checkpoint (2026-11-30)

PR #283 is the current isolated hard-failure-gate candidate, based directly on the pinned production `main` commit. Its exact-head CI run `46374337337` passed. It validates hard-failure tags, excludes tagged cases from acceptance even when numeric scores are high, and reports hard-failure count/rate/tags separately. This remains benchmark plumbing only: no provider-backed generation or human-scored output is included, and no accuracy claim is supported. PR #283 remains a draft and is not approved for merge by this Stage 1 task.

### Autonomous Agent audit

The pinned production tree contains Build safety primitives and an autonomous progress-report formatter, but it does **not** contain the full `/api/agent/self-improve` owner workflow. That workflow exists only in competing draft branches/PRs:
- PR #260: earlier mainline reconciliation candidate.
- PR #273: newer owner-only workflow candidate with approval tokens, bounded source proposals, execution journal/outcome, request cancellation and isolated validation.

PR #273 is materially broader than a continuously running autonomous worker: its own release notes describe an owner-triggered, approval-gated draft-PR flow, with authenticated end-to-end owner testing and security review still outstanding. Treat it as a candidate architecture, not an active production agent. Do not enable it, expand its write scope, or treat planning as autonomous execution.

### Parallel workstream checkpoint (2026-11-30)

- Core Assistant: Stage 1 extraction remains exact-byte equivalent across 72/72 snapshots; PR #281 extends transliterated Kannada/Hindi intent detection. Its latest run `46378085216` failed one regression test ("Teach me the meaning of samachar" was routed as news); the fix is being applied on the isolated PR #281 branch and must pass a fresh exact-head CI run before acceptance.
- Creative Intelligence: PR #283 is the current mainline-based hard-failure-gate candidate; exact-head CI run `46374337337` passed. Provider-backed image generation and human review remain outstanding.
- Autonomous Agent: PR #273 is an owner-triggered, approval-gated draft-proposal workflow, not a continuously running worker. Security review and authenticated owner-flow E2E remain outstanding. A persistent queue, scheduler, resumable worker and progress ledger are a separate future implementation stage requiring explicit data-retention and operational boundaries.
- Universe remains parked. Student Mode remains frozen.

## Further parallel audit — evidence and integration gaps

### Creative Intelligence — current evidence boundary

- The production image benchmark uses a 110-case synthetic catalogue. A separate route-contract regression file contains at least 50 varied prompts. These are test inputs, not generated outputs.
- The current scorer has five dimensions and a case-level threshold, but `main` does not yet enforce explicit hard-failure tags. PR #277 adds that gate directly on `main`; PR #280 adds essentially the same gate on a separate Core Intelligence base and additionally normalizes tag whitespace in its summary.
- Both PR #277 and #280 have successful reported CI check-runs on their respective heads. Their branch ancestry is different, so the patches must be reconciled once—not merged as two independent changes. No live-provider image generation or human scoring is proven by those checks.
- The benchmark guide is stale: it says “32 prompts” while the current route-contract regression set asserts at least 50 cases and the separate synthetic catalogue contains 110. Update the guide during the benchmark reconciliation, not in this prompt-only Stage 1 PR.
- No verified image-accuracy percentage is available from the inspected repository evidence. Report accuracy only after a controlled provider-backed run with outputs, blinded human scores, failure tags and model/settings recorded.

### Autonomous Aahana Agent — integration and release gaps

- PR #273 has two successful CI check-runs, but its own description still requires authenticated owner-flow E2E, GitHub App permission review and abuse/security testing.
- PR #273 now adds a server-rendered `/experience-lab` page that mounts the self-build panel. The earlier component-only integration gap is closed in the latest candidate; authenticated owner-flow reachability is still not verified.
- PR #260 also adds the panel component; its only `assistant-workspace.jsx` hunk is a blank line, not a component import/render. It does not close the UI integration gap.
- The owner-only backend candidate has meaningful controls (short-lived approval tokens, pinned base SHA, path allowlist, bounded proposals, isolated validation, no merge/deploy). Those controls do not substitute for proving the UI is wired, the owner flow works end-to-end, or the GitHub App installation has least-privilege permissions.
- The current production tree has only a pure autonomous progress-report formatter. It does not schedule tasks or run an autonomous worker. Do not describe Aahana as continuously self-building yet.

### Adjacent Core Assistant PR #281

- PR #281 adds transliterated Kannada/Hindi live-research intent detection and tests. Its exact-head `verify` check is successful.
- Keep it separate from the Stage 1 prompt extraction. Review its intent-routing behaviour independently; do not silently fold it into this byte-equivalence change.


### Creative Intelligence — current provider capability facts from source

- Image generation code defaults to Cloudflare FLUX.1 Schnell when `AAHANA_IMAGE_MODEL` is unset. It supports explicit server-side selections for FLUX.2 Klein 4B and FLUX.2 Dev; the latter uses 25 steps and guidance 4. The deployed environment's actual selection is not visible from repository source, so do not assume which model production currently uses.
- The default Schnell path is square-only in the current capability check. Alternate aspect ratios require one of the FLUX.2 models.
- The 4K image-upscale route is explicitly gated by `AAHANA_IMAGE_UPSCALE_ENABLED` and requires a private worker URL and shared secret. The route's existence is not evidence that the worker is configured or that 4K enhancement is live.
- The only implemented video provider in the current registry is Cloudflare's `xai/grok-imagine-video`: up to 15 seconds, 480p/720p, text-to-video and image-to-video. The registry declares no audio generation, voiceover, captions or native multi-shot capability.
- The storyboard compiler produces one bounded provider prompt and explicitly disclaims guaranteed shot boundaries. The renderer-neutral EDL supports up to 3840-pixel dimensions but explicitly reports `execution: not-rendered`; it is not a video renderer.
- Therefore the production-readiness gap is not simply “add more effects”: it is verified model/config selection, provider-backed quality runs, human-rated image evidence, and a real render/export pipeline with honest capability reporting. Do not market 4K video, native multi-shot or voiceover as active based on these source files.

