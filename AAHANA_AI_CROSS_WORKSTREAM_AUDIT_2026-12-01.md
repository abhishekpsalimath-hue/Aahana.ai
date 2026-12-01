# Aahana AI — Cross-Workstream Audit Findings

Audit date: 1 December 2026. Scope: source-level inspection of the default branch and the current Student Mode candidate. This is not authenticated browser QA or a live provider test.

## Core assistant
- The chat route authenticates the user and is gated by AAHANA_AI_ENABLED.
- Provider routing is configuration-dependent: Groq uses GROQ_API_KEY; the alternate path uses a Vercel OIDC token. A successful build does not prove the signed-in generation path is operational.
- The route has bounded request parsing, image validation, user-scoped conversation/project checks, and a bounded recent-message context window. End-to-end latency, cancellation, provider failure, and multi-turn quality still need authenticated tests.

## Build intelligence
- Build project and preview APIs are present and feature-flagged. The build project path checks project ownership and source-file metadata, uses a project build lock, and delegates execution to the sandbox engine.
- Sandbox policy explicitly denies network access, does not pass application credentials/environment into the guest, and restricts paths, files, executables, and package installation scripts.
- Remaining evidence gap: no authenticated prompt-to-project-to-preview workflow, cross-user isolation test, device QA, or representative generated-app quality review has been completed in this audit.

## Creative image and video
- Image generation authenticates users, requires Cloudflare account/token configuration, validates bounded input and provider output, and selects a configured image model. The default model is square-only; alternate aspect ratios require a FLUX.2 model.
- Reference image editing is feature-flagged and requires Cloudflare credentials. Image upscale is separately feature-flagged and requires a configured worker URL plus shared secret.
- Video generation is feature-flagged off unless explicitly enabled, requires Cloudflare credentials, validates provider capabilities and reference images, and removes temporary reference-image objects in a finally block.
- Video job lifecycle and owner-scoped repository contracts exist as pure modules, but the repository explicitly requires an external atomic persistence adapter and supplies no database implementation. The current API route performs a synchronous provider request; durable queued job orchestration is not evidenced.
- Remaining evidence gap: no live provider readiness/quality benchmark, identity/reference consistency score, video continuity review, output retention/ownership review, or full creative workflow QA was performed.

## Voice and multimodal
- The source inventory contains speech-language inference and browser speech-voice selection helpers. No dedicated server-side speech transcription or speech synthesis API route appears in the inspected application API tree.
- Treat voice as browser/device-dependent until actual supported-device tests establish input, output, interruption, permission-denial, and multilingual behaviour.

## Autonomous Aahana Agent
- Autonomous progress reporting is a pure formatter over supplied task evidence; its source explicitly states it does not schedule, execute, persist, call providers, write repositories, merge, or deploy.
- The self-build scheduler policy is also pure selection logic, supports only core-assistant, creative-intelligence, and autonomous-agent signals, and selects at most one task per cycle. It does not itself provide a durable queue or worker.
- Therefore, a fully autonomous, persistent, parallel agent is not yet evidenced by these modules. The current self-build safety boundary should be preserved while durable orchestration, independent workstream coverage, checkpointing, and approval gates are designed and tested.

## Shared privacy and memory
- The private memory POST route on main used request.json() without a streaming byte limit. This was corrected in draft PR #293 by reusing the strict bounded JSON reader and limiting requests to 8 KiB.
- The same change makes a memory-settings lookup failure return a server error rather than silently treating it as a normal disabled-consent state.
- PR #293 has not yet completed its full code verification. No memory data, schema, RLS, consent records, or production settings were changed.

## Student / Learn Mode
- PR #291 exact candidate head 34f6ec0ab489955bfb14d19db85cfbdb540f5d4d passed GitHub Actions run 1383: 463 tests passed, 0 failed; production build generated 22 static pages.
- Authenticated desktop/mobile QA, six-mode end-to-end acceptance, accessibility, performance, and subject-matter review remain outstanding. The separate Student Mode checklist remains the detailed acceptance source.

## Next parallel audit/implementation queue
1. Core assistant: run authenticated chat regression matrix and measure cancellation, retries, streaming, language, and attachment paths.
2. Build: test the project lock lifecycle, sandbox failure recovery, preview ownership, and prompt-to-preview acceptance with synthetic projects.
3. Creative: test image provider configuration and aspect-ratio enforcement; add output/reference quality evaluation; design durable video job persistence before enabling queued generation.
4. Voice: map the existing browser speech implementation and define an honest supported-device matrix; add deterministic permission/interruption tests.
5. Autonomous: map the self-build proposal → approval → isolated PR → CI → owner-review lifecycle; do not enable automatic merge/deploy or broaden execution privileges.
6. Shared platform: complete route-by-route auth/ownership/request-size/rate-limit audit; extend memory tests and inspect consent-disable race behaviour without changing existing user data.
7. Student: continue PR #291 acceptance work and keep its existing layout frozen.

## Non-negotiable safety
- No production merge/deploy, provider activation, billing change, database migration, secrets change, or modification/deletion of existing user data without explicit approval.
- Source-level findings are not presented as proof of live operational behaviour.
- Unknown, untested, or provider-blocked items remain incomplete.

## Additional API input audit
- Project create and update endpoints also used unbounded request.json() despite accepting only small metadata fields. This was corrected in draft PR #294 by applying the shared strict 8 KiB streaming JSON limit to POST /api/projects and PATCH /api/projects/[id].
- The file metadata endpoint already uses bounded JSON; file reads and deletes are owner-scoped and signed file access is short-lived.
- The current GitHub Actions workflow path filters do not include the memory and project API routes, so PRs #293 and #294 have not received the same full test/build run as PR #291. This is a CI coverage gap to fix before treating either API hardening PR as verified.
- PR #293 and PR #294 remain draft. No production data, schema, RLS, or deployment configuration was changed.

## Follow-up verification — 1 December 2026
- Expanded the source inventory to all 18 API route handlers under `src/app/api/**/route.js`.
- Image generation and reference editing already use dedicated bounded JSON/multipart readers; image upscale and video generation also enforce streamed request/response size limits.
- The chat endpoint uses the shared bounded JSON reader, validates uploaded-image size, authenticates the account, and limits recent conversation context. Live provider and authenticated browser behaviour remain unverified.
- Learning-journey POST uses a streaming 64 KiB request bound and checks the user's memory setting before persisting. Reads and deletes are scoped to the authenticated user.
- Conversation and file routes inspected use authenticated user scoping; file-analysis enforces a 10 MiB stored-file ceiling.
- CI path-filter correction is in draft PR #295. Its workflow run 1384 completed successfully, including dependency installation and the production build. This verifies the workflow change itself, not the runtime API behaviour.
- PR #293 and #294 remain draft and mergeable; neither has a PR-triggered workflow run yet. Their code remains unverified until the workflow path change is merged/available to the base workflow or an equivalent test run is triggered.
- The default branch still contains the pre-hardening versions of memory/project metadata handlers until those draft PRs are approved and merged. Do not describe the fixes as live.

## Multi-workstream orchestration foundation — 1 December 2026
- Draft PR #296 adds a separate pure policy module for seven workstreams: core assistant, build intelligence, creative intelligence, voice experience, Student Mode, shared platform, and autonomous agent.
- The policy proposes at most one queued candidate per workstream in a cycle, excludes active workstreams and previously open/completed idempotency keys, uses deterministic priority/tie-breaking, and rotates the starting workstream to reduce fixed-order starvation.
- A separate lifecycle guard defines permitted state transitions and requires the task to enter owner review and receive explicit approval before a draft-change task can be marked complete. Protected action scopes are rejected.
- The new policy is not connected to the existing runtime scheduler. It does not persist tasks, atomically claim work, execute workers, call providers, write repositories, or perform production actions.
- PR #296 workflow run 1385 is in progress at the time of this audit update. Do not count its tests/build as passed until the run reports success.
- Remaining engineering gaps are substantial: durable task records, atomic leases/claims, per-workstream worker isolation, persisted checkpoints, retry/backoff and stale-lease recovery, task dependency/conflict detection, authenticated approval evidence, cancellation, audit events, and safe report generation. Any database schema or existing-user-data changes remain approval-gated.

## Orchestration record contract follow-up — 1 December 2026
- PR #296 now also defines a minimal owner-bound task record: opaque task and owner IDs, one of the seven approved workstreams, bounded title/idempotency key, action scope, lifecycle state, bounded retry counters, monotonic timestamps, optional worker lease, checkpoint evidence references, and optional owner-approval evidence.
- The validator returns only allowlisted fields; arbitrary properties (including prompts/private payloads) are not copied into the record.
- Claimed records require a worker ID, opaque claim token and lease expiry. Non-claimed records cannot retain an active lease. Checkpointed records require checkpoint evidence. Completed draft-change records require recorded owner approval.
- The contract remains pure validation only. It does not provide a database adapter, atomic lease acquisition, transaction isolation, worker scheduling, lease renewal/recovery, authenticated owner identity verification, or persisted audit events.
- CI run 1385 exposed one incorrect duplicate-idempotency test fixture (the fixture used distinct keys); the fixture was corrected. Subsequent workflow runs were cancelled by newer commits before reaching test execution. Latest exact-head run 1390 was pending at this update; no passing result is claimed.
- The repository already has a separate video-job repository contract demonstrating owner-scoped reads, unique idempotency insertion and compare-and-swap revisions, but it explicitly supplies no database implementation. This is a useful design reference, not proof that durable orchestration storage exists.

## Orchestration CI verification — 1 December 2026
- Exact PR #296 head `ef9d1d9a3101daf35fedad9fa287e744333887c2`, GitHub Actions run 1395: **453 tests passed, 0 failed**; Next.js production build compiled successfully and generated 22 static pages.
- PR #296 remains a draft and unmerged. This is unit/build verification of the isolated policy and record contract only, not evidence of a live queue, database adapter, worker, or autonomous runtime.

## Additional memory-consent race finding — 1 December 2026
- Source review of `src/app/api/memories/route.js` found that a memory POST checks `user_memory_settings.enabled` and then inserts into `user_memories` in a separate request sequence. A concurrent disable operation can occur between the consent read and insert.
- The current `user_memories_insert_own` RLS policy checks ownership (`auth.uid() = user_id`) but does not atomically enforce that the corresponding memory setting is still enabled. Therefore the consent check is not transactionally coupled to the insert.
- This is a source-level race condition; no exploit or live data loss was observed. PR #293's bounded-body hardening does not resolve this concurrency issue.
- A reliable fix requires a database-transactional consent-and-insert boundary (for example, a narrowly scoped security-reviewed RPC/function or equivalent policy design) and corresponding concurrency tests. That would require a database migration/schema change, so it is recorded as blocked pending explicit approval. No migration or user-data change was made.
- Existing GET behaviour returns a user's stored memory records even when the setting is disabled; this preserves user access to inspect/delete previously stored records. Do not silently equate disabling consent with deleting historical memory.

## Orchestration repository contract and lease recovery — 1 December 2026
- PR #296 adds an owner-scoped repository facade contract around an explicit persistence adapter: idempotent enqueue, owner-scoped reads, atomic claim-next, atomic expired-lease recovery, compare-and-swap state transitions, and server-side owner-decision verification.
- The facade validates returned snapshots, requires monotonic revisions, rejects identity/owner changes, and fences stale workers when an expired lease is recovered and the revision advances.
- Fake-adapter tests exercise idempotency, owner isolation, claims, checkpoint/review/approval/completion, rejection, release/requeue, CAS conflicts, lease expiry, retry exhaustion, and stale-worker fencing.
- Exact PR #296 head `7ba9693602cafd4ff3b7f0d03785b2681391a40d`, workflow run 1409: **464 tests passed, 0 failed**; production build compiled successfully and generated 22 static pages.
- This remains an adapter contract plus fake-adapter verification. No Supabase/Postgres adapter, migration, database transaction, real worker, scheduler integration, or runtime autonomous execution exists in this PR. A real adapter requires a reviewed database transaction design and explicit approval before schema changes.

## Core assistant request-path follow-up — 1 December 2026
- The inspected chat handler contains no artificial daily message counter or fixed daily allowance. The request still has an 8,000-character prompt bound, bounded payload/image limits, a 20-message history window, a 24,000-character context budget, and a 45-second upstream timeout; provider-side 429/rate limits still apply.
- The Basic/default provider path selects Groq and does not silently fall back to the paid Vercel AI Gateway when Groq fails. A different configured provider explicitly selects the gateway path; actual provider readiness depends on server configuration and a signed-in end-to-end request.
- User messages are saved before the provider response is received. A provider/network failure can therefore leave the user message saved without an assistant reply; no request-idempotency contract was evidenced in this route, so retry duplication remains an end-to-end test item.
- The streaming path cancels the upstream reader on client cancellation and persists the assistant reply only after a completed non-empty stream. This is source-level evidence, not authenticated browser QA.

## Creative Intelligence — sacred iconography evaluation follow-up
- Draft PR #297 adds a dedicated `culturalIconographyFidelity` score for the existing sacred benchmark category, which includes 10 synthetic prompts such as Ardhanarishvara, Shiva, Ganesha and Hanuman.
- Sacred cases must provide this additional 0–5 score; non-sacred cases cannot use it. The score contributes to sacred case acceptance and sacred-category averages, so a high general image score cannot mask poor iconographic fidelity.
- Exact PR #297 head `4505b94df30808373cdf6d7a98a499c7df0bc990`, workflow run 1410: **442 tests passed, 0 failed**; Next.js build compiled and generated 22 static pages.
- No provider was called and no images were generated. This improves evaluation specificity only; actual accuracy remains unmeasured until benchmark prompts are generated and outputs manually scored.

## Creative Intelligence — 80% readiness gate follow-up
- PR #297 now includes an explicit readiness gate for manually scored image outputs: at least 100 cases, at least 80% case acceptance overall and in every benchmark category, at least five cases per category, sacred iconography average at least 4/5, and typography exact-text success at least 80%.
- The gate reports reasons when sample size, category coverage, case acceptance, sacred iconography, or typography text performance falls below target. It does not call a provider or generate images.
- Exact PR #297 head `63959f833c371c45ad9207999fc7f5d116e671ab`, workflow run 1412: **446 tests passed, 0 failed**; Next.js build compiled and generated 22 static pages.
- The 80% target is now a defined acceptance criterion, not a measured result. The 110 synthetic prompts still need real provider outputs and manual scoring before any model can be declared ready.

## Voice Experience implementation follow-up
- Draft PR #298 fixes the Assistance voice controls: recording can now be stopped, active recognition is retained and cancelled safely, stale callbacks are ignored, final transcript segments are appended, and speech activity is cleaned up on workspace unmount.
- Recognition locale is inferred from an existing typed prompt's script, with the browser locale as fallback; active recognition is stopped before sending or speaking a response.
- Exact PR #298 head `ba75009c2a167c4c9d92dcc9735741d1df4d55e0`, workflow run 1413: **438 tests passed, 0 failed**; Next.js production build compiled and generated 22 static pages. Additional isolated image-upscale workflow run 226 also passed 15 tests and the application build.
- Browser speech input/output remains device-dependent; no server-side speech provider was added. Manual QA across Android/desktop browsers, permissions, interruption, backgrounding and regional languages is still required.

## Build Intelligence — bounded private source-file streaming follow-up
- Draft PR #299 now uses a short-lived server-generated signed URL and fetches the private object with redirect rejection, no-store caching, and request cancellation. The response body is streamed under a 1 MiB ceiling; content-length hints and actual byte counts are checked against metadata, and invalid UTF-8 is rejected before the workspace is populated.
- The signed URL is checked against the configured Supabase origin and expected private bucket path; it is never returned to the browser or logged.
- Exact PR #299 head `7dec776e21f2937d3c21ca399623b87b7ce9f864`, workflow run 1420: **445 tests passed, 0 failed**; Next.js production build compiled and generated 22 static pages.
- No schema, RLS, user files, or production data were changed. Authenticated Build Mode workflow QA and sandbox provider readiness remain outstanding.

## Memory and project API hardening verification
- PR #293 exact head `f9a0e6951a5b474b581ddbddbfd1efccb14e703b`, run 1421: **438 tests passed, 0 failed**; production build compiled and generated 22 static pages.
- PR #294 exact head `44f5e0e643653376e6a1e8a3988b4508fe3b471e`, run 1422: **438 tests passed, 0 failed**; production build compiled and generated 22 static pages.
- Both PRs include the same corrected workflow path filters from PR #295 so their target routes are tested. All remain draft and unmerged; the fixes are not live.
- PR #293 does not resolve the separately documented memory-consent read/insert race; that still requires an approval-gated transaction-level DB change.

## Autonomous task cancellation verification
- PR #296 adds an explicit terminal `cancelled` task state and cancellation transitions from queued, claimed, checkpointed, owner-review, blocked and failed states.
- The repository facade clears an active lease when a claimed task is cancelled; tests verify the cancelled task cannot be reclaimed.
- Exact PR #296 head `7c61a1334e41104905f5f4290b2991a0eef3aad4`, workflow run 1426: **466 tests passed, 0 failed**; production build compiled and generated 22 static pages.
- This is still a policy/repository contract with a fake adapter. Durable audit-event persistence, real atomic database operations, worker cancellation and scheduler integration remain unimplemented.

## Orchestration audit-event contract verification
- PR #296 now passes a privacy-minimal audit event into each persistence mutation contract: enqueue, claim, lease expiry recovery and compare-and-swap transition. The fake adapter verifies successful mutations append events and CAS conflicts do not append them; task titles/prompts are not included.
- The real adapter is still required to append these events immutably in the same database transaction as the corresponding task mutation. No durable audit table or database adapter is present.
- Exact PR #296 head `8fdc1adb90cb999ba852f9b70477a71f0a21c3c9`, run 1430: **468 tests passed, 0 failed**; production build compiled and generated 22 static pages.

## Dependency and file-conflict-aware orchestration verification
- PR #296's pure selector now accepts explicit completed dependency IDs and active/open conflict keys. A candidate is withheld until all dependencies are complete; selected tasks cannot overlap conflict keys; and the selector falls back to the next safe candidate within a workstream when its highest-priority candidate conflicts.
- Duplicate/self-dependencies and duplicate conflict keys are rejected. This is still proposal policy only; a real scheduler must populate these inputs from durable task and lock state.
- Exact PR #296 head `7cda515948561e72b5078f8547a410db6f8ce085`, run 1432: **471 tests passed, 0 failed**; production build compiled and generated 22 static pages.

## Dependency and conflict-aware orchestration verification
- PR #296 exact current head `7cda515948561e72b5078f8547a410db6f8ce085`, run 1432: **471 tests passed, 0 failed**; production build compiled and generated 22 static pages.
- Selector proposals now exclude tasks with incomplete dependencies and tasks whose conflict keys are already active/open. When the highest-priority task in a workstream conflicts with a selected task, the selector can fall back to the next safe candidate.
- Tests cover missing prerequisites, completed prerequisites, self-dependency, duplicate/oversized dependency lists, overlapping conflict keys and safe fallback.
- This remains a pure candidate-selection policy. It does not itself reserve conflict keys in a database; a real atomic adapter must enforce conflict-key reservation at claim time to close cross-worker races.

## Creative image-evaluation evidence hardening
- PR #297 adds evidence-gated image readiness: every scored output must carry an opaque artifact reference, SHA-256 syntax, pseudonymous scorer ID, rubric version, blind-scoring declaration and reviewer count; at least 10% of the minimum sample must be independently double-scored.
- Added `docs/IMAGE_BENCHMARK_SCORING_PROTOCOL.md` with score anchors, category-specific scoring guidance, reproducibility and reporting requirements.
- Exact code/test head `92a6d4babbe50378802a06e7e120ab642f6afec4`, run 1440: **449 tests passed, 0 failed**; production build compiled and generated 22 static pages. Documentation-only follow-up commit `0709417746cdee3738904c8836380dfdafbc897f`.
- This is still an evaluation gate, not a generation improvement. No images were generated. Metadata checks do not independently authenticate artifact bytes, scorer identity or reviewer independence.

## Assistance voice race-condition hardening
- PR #298 adds a monotonic speech-session gate. Late `onend`/`onerror` callbacks from a cancelled utterance cannot reset the state of a newer utterance.
- Added pure tests for current-session acceptance, cancellation invalidation, monotonic session renewal and malformed tokens.
- Exact PR head `70e5d558c8741744b51467503c5f7e9016774d48`, run 1439: **442 tests passed, 0 failed**; production build compiled and generated 22 static pages. Separate isolated image-upscale workflow run 231 passed.
- Browser/device microphone and speech output QA is still required; SpeechRecognition/speechSynthesis remain device dependent and there is no server-side transcription/synthesis path.

## Latest exact-head verification (2026-12-01)
- PR #298 Assistance voice expanded script-locale coverage and speech-session cancellation fencing: exact head `e7bd536d9ce960aa8e90c52e450210bdee11b835`, run 1449 **444 tests passed, 0 failed**, production build compiled and generated all 22 static pages. This remains heuristic locale detection and browser/device-dependent speech; no server transcription/synthesis.
- PR #293 memory API bounded request parsing: exact head `ebcf1caad60ddd79a978030597f5c530e97a225f`, run 1448 **440 tests passed, 0 failed**, production build compiled and generated all 22 static pages. Consent-disable vs insert race remains unresolved and requires an approval-gated transactional database change.
- PR #294 project API bounded request parsing: exact head `44f5e0e643653376e6a1e8a3988b4508fe3b471e`, run 1422 **438 tests passed, 0 failed**, production build compiled and generated all 22 static pages.
- PR #299 Build Mode bounded private source-file download remains verified at exact head `7dec776e21f2937d3c21ca399623b87b7ce9f864`, run 1420 **445 tests passed, 0 failed**, production build generated all 22 static pages.
- All referenced PRs remain draft; successful CI is not a substitute for authenticated end-to-end, browser/device or production acceptance testing.
