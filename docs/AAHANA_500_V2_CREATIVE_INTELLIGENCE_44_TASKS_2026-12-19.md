# Creative Intelligence (image + video) — 44-task evidence-based workstream inventory

Date: 2026-12-17
Programme: Aahana 500-task successor, allocation from issue #564.
Baseline: `main` at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`.
Branch: `audit/500-task-reconciliation-20261217`.
Owner for all proposed work: Aahana engineering (individual owner assignment remains pending).

## Safety and cost boundary

No paid provider call, billing change, quota change, worker activation, credential change, storage policy change or external side effect is authorized by this inventory. Preview-only or mocked tests should be preferred. The previous video provider attempt returned HTTP 402; do not retry a paid call without specific approval.

## Evidence inspected

- Image routes: `src/app/api/images/generate/route.js`, `edit/route.js`, `upscale/route.js`.
- Video route: `src/app/api/videos/generate/route.js`.
- Image core: `creative-intent.mjs`, `image-generation.mjs`, `image-provider.mjs`, `reference-image-file.mjs`, `image-upscale.mjs`, `creative-director.mjs`.
- Video core: `video-generation.mjs`, `video-generation-readiness.mjs`, `video-continuity-preflight.mjs`, `video-job-lifecycle.mjs`, `video-job-repository.mjs`, `video-artifact-persistence.mjs`, `video-storyboard.mjs`, `video-project.mjs`, `video-render-plan.mjs`.
- Evaluation: image/video benchmark cases, runners, artifact evaluation, sample review, benchmark history/snapshots/comparisons and unified report modules.
- PR #563's attached-image enhancement intent fix is already in mainline; PR #573's video-to-Files handoff is stale-main and requires rebase plus authenticated verification.

## Inventory

The 44 records comprise 40 proposed, three CI-tested (`CI-022`–`CI-024`) and one production-released (`CI-008`). Existing tests and PRs are baseline evidence only.

| ID | Priority | Measurable acceptance criteria | Source paths | Dependencies / conflict key | Status, evidence, blocker and next action |
|---|---|---|---|---|---|
| `CI-001` | P1 | Image generation requires authentication and returns no provider-derived output for unauthenticated requests. | `api/images/generate/route.js` | CI-002; auth boundary | proposed; add route tests with provider-call counters. |
| `CI-002` | P1 | Image generation reserves the fixed daily AI quota once before provider execution; quota failure makes zero provider calls. | `api/images/generate/route.js; chat/ai-request-quota.mjs` | CI-001; quota | proposed; add route integration tests. |
| `CI-003` | P1 | Image prompt is bounded to 2,048 characters and malformed/oversized generation JSON is rejected before provider execution. | `creative/image-generation.mjs; bounded-image-generation-json.mjs; api/images/generate/route.js` | CI-001; input bounds | proposed; add route boundary matrix. |
| `CI-004` | P1 | Image model resolution fails closed for unknown model names and exposes only non-secret configuration status. | `creative/image-provider.mjs; api/images/generate/route.js` | CI-001; model selection | proposed; add model resolution and status response tests. |
| `CI-005` | P1 | Aspect ratio and output dimensions map exactly to the supported ratio table; unsupported model/ratio combinations are rejected. | `creative/image-generation.mjs; creative/image-provider.mjs` | CI-004; aspect ratio | proposed; add exhaustive model × ratio tests. |
| `CI-006` | P1 | Provider response JSON is bounded and rejects invalid base64, oversized payloads and malformed envelopes. | `bounded-image-generation-json.mjs; image-provider.mjs` | CI-003; provider response bound | proposed; expand malformed provider fixture corpus. |
| `CI-007` | P1 | Generated image MIME is inferred from bytes and never trusted solely from the provider's declared content type. | `image-provider.mjs; image-generation.mjs` | CI-006; artifact type | proposed; add route-level MIME mismatch tests. |
| `CI-008` | P1 | PNG/JPEG/WebP artifacts are structurally validated beyond magic bytes; truncated containers are rejected before delivery. | `image-provider.mjs; image-provider.test.mjs; PR #528` | CI-007; container integrity | production-released on main `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`; tests cover complete and truncated PNG/JPEG/WebP containers; Production deployment `dpl_9agSMQMqGdXG8xXDope4JhUABDAe` is READY. Redundant stale PR #528 closed. |
| `CI-009` | P2 | Image generation quality presets apply the selected standard/masterpiece direction without changing exact subject count or placement requirements. | `creative-director.mjs; image-generation.mjs` | CI-010; prompt composition | proposed; add prompt-contract tests. |
| `CI-010` | P2 | Prompt construction preserves exact requested subjects, object counts, attributes, palette, camera angle and spatial relationships. | `creative-director.mjs; creative-director.test.mjs` | CI-009; composition fidelity | proposed; build reviewed prompt fixture suite. |
| `CI-011` | P1 | Reference-based editing requires authentication, explicit feature enablement and configured credentials before quota/provider calls. | `api/images/edit/route.js` | CI-012; edit safety gate | proposed; add no-provider tests for each disabled gate. |
| `CI-012` | P1 | Image edit request parser enforces bounded prompt and valid reference image data, MIME and dimensions. | `bounded-image-edit-request.mjs; image-generation.mjs; api/images/edit/route.js` | CI-011; reference edit input | proposed; expand parser boundary tests. |
| `CI-013` | P1 | Short enhancement instructions with an attached reference image route to image editing; without a reference they do not falsely claim an edit occurred. | `creative-intent.mjs; assistant-workspace.jsx; merged PR #563` | CI-012; attachment intent | proposed; verify production-main behaviour with regression cases. |
| `CI-014` | P2 | Image edit prompt preserves original subject identity and only applies explicitly requested changes. | `creative-director.mjs; api/images/edit/route.js` | CI-012; edit fidelity | proposed; add reference-edit prompt contract tests. |
| `CI-015` | P1 | Reference image conversion enforces PNG/JPEG/WebP, byte and edge limits before creating a browser File object. | `reference-image-file.mjs; reference-image-file.test.mjs` | CI-012; client reference preprocessing | proposed; extend data URL and dimension edge cases. |
| `CI-016` | P1 | Image upscale requires auth, feature flag, safe worker URL and secret before any worker request. | `api/images/upscale/route.js; image-upscale.mjs` | CI-017; upscale safety | proposed; add gate-order and no-fetch tests. |
| `CI-017` | P1 | Upscale input, multipart and output byte limits are enforced on streamed data; redirects and unsafe worker URLs are rejected. | `image-upscale.mjs; api/images/upscale/route.js` | CI-016; worker boundary | proposed; expand streamed-size and redirect tests. |
| `CI-018` | P2 | Image sample review records distinct dimensions for instruction fidelity, composition, artifact validity and visual quality. | `image-sample-review.mjs; image-sample-review.test.mjs` | CI-019; review rubric | proposed; audit rubric coverage and missing-value behaviour. |
| `CI-019` | P2 | Image benchmark cases cover realistic user requests, multilingual prompts, reference edits and exact text/object constraints. | `image-benchmark-cases.mjs; image-benchmark-cases.test.mjs` | CI-018; benchmark corpus | proposed; expand reviewed representative prompts. |
| `CI-020` | P2 | Image benchmark scoring is reproducible and does not treat prompt presence or provider success as proof of visual quality. | `image-benchmark.mjs; image-artifact-benchmark.mjs; tests/image-quality-benchmark.test.mjs` | CI-018..019; image evaluation | proposed; separate structural checks from human visual review. |
| `CI-021` | P1 | Video generation requires authentication and feature/provider/credential readiness before reserving quota or contacting the provider. | `api/videos/generate/route.js; video-generation-readiness.mjs` | CI-022; video safety gate | proposed; add gate-order tests with provider call counters. |
| `CI-022` | P1 | Readiness endpoint reports feature/provider/credential configuration without contacting the provider, exposing secrets or claiming entitlement. | `video-generation-readiness.mjs; api/videos/readiness/route.js` | CI-021; readiness contract | CI-tested; PR #636 commit `38fe64ae3767aa6812dc4b708d036e9c75a9e742`; both exact-head GitHub Actions workflows passed, exact-head Preview READY, unauthenticated GET verified 401/private no-store. Authenticated response review remains outstanding. |
| `CI-023` | P1 | Video input validates prompt length, duration 1–15 seconds, supported aspect ratios and resolutions. | `video-generation.mjs; api/videos/generate/route.js` | CI-021; input schema | CI-tested; PR #636 commit `9ad811a5da62d2fc1807d15db9ca3821bf14f82b`; exact-head creative generation and interactive experience workflows passed tests/build. Vercel Preview rate-limited. |
| `CI-024` | P1 | Reference video image validates MIME, dimensions and 2 MiB size before any provider request. | `video-generation.mjs; api/videos/generate/route.js` | CI-023; reference image | CI-tested; PR #636 commit `9ad811a5da62d2fc1807d15db9ca3821bf14f82b`; exact-head workflows passed tests/build; PNG/JPEG/WebP, dimension and 2 MiB boundary cases covered. Vercel Preview rate-limited. |
| `CI-025` | P1 | Video provider resolution and request validation reject unsupported providers/models/parameters without falling back silently. | `video-provider-registry.mjs; api/videos/generate/route.js` | CI-021; provider contract | proposed; add registry matrix. |
| `CI-026` | P1 | Video request body and provider response JSON are bounded; malformed or oversized payloads fail with explicit safe errors. | `api/videos/generate/route.js; http/bounded-request-body.mjs` | CI-021; response bounds | proposed; add route streaming tests. |
| `CI-027` | P2 | Storyboard compiler validates scene count, durations, shot prompts and total duration against the requested video length. | `video-storyboard.mjs; video-generation.mjs` | CI-023; storyboard contract | proposed; add exact duration-sum tests. |
| `CI-028` | P2 | Continuity preflight validates shot order, movement, camera, subject and reference metadata without claiming computer-vision verification. | `video-continuity-preflight.mjs; video-continuity-preflight.test.mjs` | CI-027; continuity planning | proposed; add malformed and adversarial plans. |
| `CI-029` | P2 | Video benchmark cases specify required shot counts and continuity constraints with unique stable IDs. | `video-benchmark-cases.mjs; video-benchmark-runner.mjs` | CI-028; benchmark corpus | proposed; add corpus invariant tests. |
| `CI-030` | P1 | Video job lifecycle enforces valid transitions, terminal-state immutability and bounded retry count of at most three. | `video-job-lifecycle.mjs; video-job-lifecycle.test.mjs` | CI-031; job state machine | proposed; add transition matrix tests. |
| `CI-031` | P1 | Video job IDs, owner IDs, idempotency keys and timestamps are validated; duplicate idempotency requests cannot create duplicate work. | `video-job-lifecycle.mjs; video-job-repository.mjs` | CI-030; idempotency | proposed; inspect repository adapter and add duplicate-request tests. |
| `CI-032` | P1 | Video job repository preserves owner isolation and durable lifecycle semantics; no in-memory-only state is represented as durable. | `video-job-repository.mjs; video-job-lifecycle.mjs` | CI-031; persistence boundary | proposed; verify adapter and integration contract; no schema change without approval. |
| `CI-033` | P1 | Completed provider output is accepted only when provider result status and trusted artifact URL satisfy the video contract. | `video-generation.mjs; video-provider-registry.mjs` | CI-025; artifact trust | proposed; add untrusted URL and incomplete result tests. |
| `CI-034` | P1 | Video artifact download enforces 100 MiB streamed cap, validates content length and rejects truncated/mismatched responses. | `video-artifact-persistence.mjs` | CI-033; artifact download | proposed; add streamed body and length mismatch tests. |
| `CI-035` | P1 | Video artifact is stored in the private bucket under owner-scoped path and persistence failures never return a false saved state. | `video-artifact-persistence.mjs; api/videos/generate/route.js` | CI-034; private persistence | proposed; add storage failure and owner path tests. |
| `CI-036` | P2 | Saved generated video appears in Files only after durable artifact persistence and can be reopened through the authenticated Files route. | `video-artifact-persistence.mjs; api/files/route.js; PR #573` | CI-035; Files handoff | proposed; PR #573 is stale-main and authenticated provider generation remains unverified; no paid retry. |
| `CI-037` | P2 | Video project model validates scene/asset references and rejects invalid project mutations without losing existing project data. | `video-project.mjs; video-project.test.mjs` | CI-038; project model | proposed; add mutation and invalid-state tests. |
| `CI-038` | P2 | Video render plan enforces supported codecs, formats, dimensions and frame rates; invalid combinations fail before rendering. | `video-render-plan.mjs; video-render-plan.test.mjs` | CI-037; export settings | proposed; add boundary and format matrix. |
| `CI-039` | P2 | Rendered video evaluation distinguishes metadata/technical validity from perceptual quality and human review. | `rendered-video-artifact-evaluation.mjs; rendered-video-artifact-evaluation.test.mjs` | CI-040; output evaluation | proposed; document evidence levels and add false-positive fixtures. |
| `CI-040` | P2 | Video sample review captures human-rated continuity, prompt fidelity, temporal coherence and artifact defects independently. | `video-sample-review.mjs; video-sample-review.test.mjs` | CI-039; review rubric | proposed; audit rubric and reviewer provenance. |
| `CI-041` | P2 | Creative benchmark snapshots preserve provenance, model identity and evaluation versions for reproducible comparisons. | `benchmark-snapshot.mjs; benchmark-history.mjs` | CI-042; benchmark lineage | proposed; add immutable snapshot/provenance tests. |
| `CI-042` | P2 | Model comparisons and regression checks compare like-for-like benchmark versions and flag meaningful quality regressions. | `benchmark-model-comparison.mjs; benchmark-regression.mjs` | CI-041; comparison integrity | proposed; add baseline compatibility tests. |
| `CI-043` | P2 | Unified creative evaluation report keeps image and video metrics separate and labels proposed build tasks as unverified until accepted. | `creative-evaluation-report.mjs; creative-improvement-proposals.mjs; build/creative-build-task-proposals.mjs` | CI-018..042; report semantics | proposed; add report contract and evidence provenance tests. |
| `CI-044` | P1 | Creative release acceptance covers image generation/edit/enhance, reference fidelity, video storyboard/continuity, private artifact persistence, saved Files handoff, provider failure and mobile review; no provider billing retry without approval. | `api/images/*; api/videos/generate/route.js; src/lib/creative/*; assistant-workspace.jsx` | CI-001..043; release acceptance | proposed; authenticated desktop + Android acceptance and explicit provider-cost approval required. |

## Workstream accounting

- Required Creative Intelligence allocation: 44.
- Records in this inventory: 44.
- Proposed: 40.
- CI-tested: 3 (`CI-022`–`CI-024`).
- Production-released: 1 (`CI-008`).
- Assigned / implemented-only / preview-verified / browser/device-verified: 0.
- Six remaining workstreams still require separate audits and 44 records each.


---

## V2 current-main reconciliation note

This V2 copy preserves the V1 workstream inventory and its original evidence baseline. The source inspection recorded in this file was performed against main at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`; it is not represented as a fresh line-by-line audit of current main at `89f7c4419ad531bb91e70c65b220a408fc8552d8`. V2 task status changes, current-main candidate heads and verification blockers are recorded in `docs/AAHANA_500_TASK_MASTER_LEDGER_V2_2026-12-19.md`. Historical V1 files remain unchanged.
