# Aahana AI — Master Parallel Completion Checklist

> **Mission:** Complete every approved product idea and every checklist requirement across Aahana AI. Workstreams progress in parallel when dependencies and code ownership are independent. This is an execution and evidence contract, not a claim that the product is complete.
> **Product contract:** Aahana remains one general-purpose AI workspace with Assistance and Student experiences. Creative capabilities belong inside the existing product; do not introduce a separate Creative Studio mode. Preserve established layouts unless the user explicitly approves a redesign.

## Status rules
- [x] Verified complete: implementation exists and acceptance evidence is recorded.
- [~] Partially implemented or candidate-only: not accepted as complete.
- [ ] Not implemented, not verified, or blocked.
- Unknown status is treated as incomplete until audited.
- A passing unit test or successful build alone never proves a user-facing capability is complete.
- Do not infer provider availability from UI or route presence. Verify signed-in end-to-end behaviour.

## Latest verified engineering status — 2026-12-06

This snapshot records verified implementation boundaries. It does not mark any workstream as complete.

| Workstream | Verified progress | Still open / release gate |
|---|---|---|
| 1. Core Assistant | Conversation history and file APIs exist; assistant reply persistence now uses a 64,000-character limit in both application code and the applied database RPC. | Retry idempotency, interrupted-generation recovery, and complete file lifecycle E2E tests remain open. |
| 2. Creative Intelligence | Image prompt composition now enforces the provider's 2,048-character ceiling after subject, series, style, and quality directions. Image edit and video continuity validation have test coverage. | Real provider smoke tests and human-reviewed image/video quality checks remain open; paid video inference stays disabled until explicitly approved. |
| 3. Voice | Browser speech input/output, interruption invalidation, locale detection, and voice selection have unit coverage across multiple languages. | Real-browser/device playback, microphone permission, interruption, and multilingual E2E checks remain open. |
| 4. Build Intelligence | Disposable Vercel sandboxes, deny-by-default networking, registry-only dependency installation, and project file ownership controls exist. Missing Vercel project identity now fails closed instead of using a hard-coded project ID. | End-to-end project persistence, preview resume/expiry, export, and deployment-boundary tests remain open. |
| 5. Flow | Approval decisions are now RPC-only and atomic. Dry-run records are parent-owner scoped at the database layer. | The current run API persists dry-run history only; a durable Flow execution worker and approved integration adapters remain open. |
| 6. Shield | Evidence writes are assessment-owner scoped. Self-attested evidence cannot be promoted to independently verified by the ordinary authenticated write path. | Independent reviewer authorization, revocation, and a verifiable reviewer history workflow remain open. |
| 7. Autonomous Agent | The v2 durable queue, idempotent enqueue, atomic claims, lease recovery, owner approval decisions, and audit events have PostgreSQL lifecycle/concurrency coverage. | Current worker handlers are limited to registered read-only tasks; owner-approved change execution and broader recovery/E2E coverage remain open. |
| 8. Shared Platform | Applied Flow/Shield RLS hardening and optimized the affected auth.uid() predicates. Supabase no longer reports the seven Flow/Shield RLS init-plan performance warnings. | Auth leaked-password protection still needs a dashboard Auth-setting change. Eight SECURITY DEFINER RPC warnings remain under function-by-function authorization review. Full production release verification remains open. |

### Latest evidence and release boundary

- Commit 8f8e1d8: fail-closed Build sandbox project identity.
- Commit ea154988: Core Assistant persistence-limit regression test.
- Latest CI: complete Node unit suite and Flow/Shield PostgreSQL approval/lifecycle checks passed on the latest tested commit; image-upscale and interactive-experience build workflows are still running.
- Supabase migrations applied: flow_approval_audit_rpc_only, flow_shield_child_owner_policies, and align_assistant_reply_persistence_limit.
- Latest preview currently available is for an earlier branch commit; no preview for 8f8e1d8 has been confirmed.
- Production deployment has not been changed. Student Mode has not been edited.
## Parallel workstreams
| Workstream | Scope | Current status |
|---|---|---|
| A. Core AI assistant | Conversation quality, context, multilingual reasoning, streaming, attachments, history, reliability | [~] Existing foundations; full end-to-end capability audit required |
| B. Build intelligence | Coding, websites/apps, project workspace, preview, safe editing, export/deploy boundaries | [~] Existing foundations; workflow and quality audit required |
| C. Creative intelligence | Image generation/edit/upscale, video generation, prompt fidelity, reference consistency, production controls | [~] Existing endpoints/foundations; quality and provider-path audit required |
| D. Voice and multimodal | Speech input/output, interruption, language handling, accessibility, media/file understanding | [~] Browser-dependent voice foundations; end-to-end coverage required |
| E. Autonomous Aahana Agent | Task planning, isolated execution, durable progress, tool boundaries, approvals, reports, safe self-improvement | [~] Separate seven-workstream proposal/lifecycle policy in draft PR #296; no durable queue or execution |
| F. Student / Learn Mode | Six learning activities, tutor quality, quizzes, animated lessons, 3D, memory, accessibility | [~] Candidate work in PR #291; separate Student checklist is authoritative for detailed acceptance |
| G. Shared platform foundations | Auth, privacy, security, cost, rate limits, observability, accessibility, performance, testing, release readiness | [~] Existing controls; systematic audit required |

## A. Core AI assistant
### A1. Conversation fundamentals
- [ ] Verify signed-in text chat works end-to-end with the configured provider.
- [ ] Verify streaming starts promptly, renders incrementally, and terminates cleanly.
- [ ] Verify stop/cancel halts provider work and does not persist partial/duplicate assistant messages.
- [ ] Verify retries do not duplicate user messages, conversations, tool calls, or saved records.
- [ ] Verify conversation history ordering, pagination, refresh, resume, rename/archive/delete where supported.
- [ ] Verify context uses the correct recent messages and bounded context windows.
- [ ] Verify mode switching does not leak instructions or stale responses across modes.
- [ ] Verify useful empty, loading, offline, provider-error, timeout, rate-limit, and interrupted states.
- [ ] Verify ordinary text chat has no artificial daily product cap; retain abuse and provider-capacity safeguards.
- [ ] Verify responses distinguish facts, estimates, uncertainty, and unsupported claims.
### A2. Intelligence and breadth
- [ ] Evaluate reasoning across mathematics, science, technology, coding, business, law/policy education, history, geography, arts, language, and practical tasks.
- [ ] Test multi-step reasoning, calculations, structured plans, long context, ambiguity, and corrections.
- [ ] Improve answer relevance, depth control, concise/simple explanations, and follow-up continuity.
- [ ] Verify no fabricated citations, tool results, live data, or claims of completed actions.
- [ ] Add representative regression suites and quality scoring with human-reviewed expected outcomes.
### A3. Multilingual
- [ ] Understand and respond in the language used without a mandatory language selector.
- [ ] Test Kannada, Hindi, Tamil, Telugu, Malayalam, Marathi, Bengali, Urdu, Arabic, and additional supported languages.
- [ ] Test code-switching, native scripts, diacritics, RTL, transliteration, and mixed-language technical content.
- [ ] Preserve script and mathematical/code notation in streamed and persisted messages.
- [ ] Verify language behaviour across chat, files, voice, creative prompts, and Student Mode.
### A4. Files and knowledge
- [ ] Verify PDF, DOC/DOCX, XLS/XLSX, CSV, text, and supported image upload limits and parsing.
- [ ] Verify file type is detected from content, not only extension or client MIME.
- [ ] Verify extracted tables, formulas, charts, page structure, and citations remain grounded.
- [ ] Verify large, malformed, encrypted, scanned, and unsupported files fail gracefully.
- [ ] Verify file ownership, download/delete, retention, and cross-user isolation.
- [ ] Verify assistant distinguishes file evidence from inference and does not claim unseen content.

## B. Build intelligence — coding, websites, and apps
### B1. Build workflow
- [ ] Verify prompt-to-project planning and requirements clarification.
- [ ] Verify generation of coherent multi-file codebases rather than isolated snippets when an app is requested.
- [ ] Verify code editing, diffs, undo/recovery, file tree, project persistence, and session resume.
- [ ] Verify preview boot, logs, build errors, restart, and graceful sandbox failure.
- [ ] Verify generated websites/apps are responsive and accessible.
- [ ] Verify export/download of project artifacts where promised.
- [ ] Keep deployment/publishing as an explicit user-approved action; never auto-publish.
- [ ] Verify user-owned projects cannot be read or modified by another account.
### B2. Code quality and safety
- [ ] Add language/framework-specific validation and test execution.
- [ ] Detect missing dependencies, broken imports, syntax errors, unsafe scripts, and insecure defaults.
- [ ] Prevent generated code from accessing secrets or host environment outside approved sandbox boundaries.
- [ ] Add bounded execution time, resource limits, network restrictions, and cleanup.
- [ ] Verify generated code does not silently change auth, billing, database schema, or production configuration.
- [ ] Add project-level regression tests and reproducible preview evidence.
### B3. Build intelligence maturity
- [ ] Improve plan → implement → test → repair loops with bounded retries.
- [ ] Make failures explainable and actionable; never claim success without a verified build/run.
- [ ] Preserve user intent and constraints across iterative edits.
- [ ] Add quality checks for security, performance, SEO, responsive layout, and accessibility.
- [ ] Verify project history and rollback/recovery behaviour.

## C. Creative intelligence — image, video, and visual production
### C1. Image generation and editing
- [ ] Verify provider configuration, authentication, quota/error handling, and user-visible readiness.
- [ ] Evaluate prompt adherence, subject identity, anatomy, composition, object count, typography, and text rendering.
- [ ] Improve reference-image fidelity and consistency across variations.
- [ ] Verify image edit operations preserve untouched regions and respect requested changes.
- [ ] Verify image upload validation, MIME sniffing, pixel bounds, and decompression/resource limits.
- [ ] Verify upscale output dimensions, quality, and truthful enhancement claims.
- [ ] Add benchmark sets covering people, cultural/religious subjects, products, scenes, diagrams, and typography.
- [ ] Track failures by dimension and use repeatable scoring; do not publish unsupported accuracy percentages.
### C2. Video and motion
- [ ] Verify text/image-to-video request construction, provider status, polling, completion, and failure recovery.
- [ ] Verify duration, aspect ratio, resolution, audio, and output-format claims match actual provider support.
- [ ] Improve subject/scene consistency, motion coherence, camera direction, lighting, and temporal stability.
- [ ] Verify job cancellation, duplicate prevention, timeouts, retries, and artifact persistence.
- [ ] Verify generated assets are accessible only to their owner and have clear status/progress.
- [ ] Add representative quality benchmarks and human review before claiming production readiness.
### C3. Creative workflow
- [ ] Support a coherent brief → prompt refinement → generation → review → edit → export workflow.
- [ ] Keep image/video capabilities within the existing Assistance experience; no separate Creative Studio mode.
- [ ] Provide honest fallback when a provider is unavailable; never silently switch to a paid provider.
- [ ] Document limits, content restrictions, cost exposure, and provider dependencies.

## D. Voice and multimodal interaction
- [ ] Verify speech-to-text start, partial transcript, final transcript, correction, and cancellation.
- [ ] Verify text-to-speech output, playback controls, interruption, and clean stop.
- [ ] Test natural language selection and multilingual speech where supported.
- [ ] Verify voice input/output does not overwrite or duplicate typed messages.
- [ ] Verify permission denial, unsupported browser, noisy audio, silence, and network loss states.
- [ ] Provide text alternatives and accessible controls for all voice-dependent actions.
- [ ] Verify image/file/audio context is passed only when actually attached and supported.
- [ ] Document browser/device/provider limits accurately; do not claim universal voice support without evidence.

## E. Autonomous Aahana Agent
### E1. Planning and execution
- [ ] Translate user goals into bounded, reviewable task plans with explicit acceptance criteria.
- [ ] Maintain durable task state, checkpoints, retries, and recovery after interruption.
- [ ] Execute independent tasks in parallel only when file ownership and dependencies do not conflict.
- [ ] Track task provenance, changed files, tests, artifacts, and blockers.
- [ ] Avoid repeated/duplicate work by checking repository state and prior task history first.
- [ ] Produce useful daily/progress reports with completed, in-progress, blocked, and next items.
### E2. Safety and approvals
- [ ] Enforce least-privilege tool permissions and explicit allowlists.
- [ ] Keep production deploys, merges, provider activation, billing, migrations, secrets, and user-data changes approval-gated.
- [ ] Keep self-build changes in isolated branches and draft PRs.
- [ ] Prevent prompt injection from repository content, external pages, uploaded files, and generated artifacts.
- [ ] Add task cancellation, audit trail, rollback guidance, and safe failure behaviour.
- [ ] Verify agent cannot claim an action occurred without tool confirmation.
### E3. Self-improvement
- [ ] Measure regressions and quality against fixed synthetic benchmarks.
- [ ] Generate proposed fixes from evidence, not arbitrary refactors.
- [ ] Run tests/build/security checks before proposing changes.
- [ ] Keep synthetic benchmark data isolated from user conversations and personal data.
- [ ] Prevent self-modification of its own approval/security boundaries.
- [ ] Report measured progress and unresolved limitations honestly.

## F. Student / Learn Mode
- [ ] Complete all requirements in STUDENT_MODE_100_PERCENT_CHECKLIST.md.
- [ ] Keep current Student Mode layout, page shell, section order, and navigation frozen unless explicitly approved.
- [ ] Verify all six activities end-to-end: Story Mode, Visual Explainer, Play & Solve, Adventure Mode, Talk & Learn, Create & Experiment.
- [ ] Verify tutor accuracy, adaptive teaching, quiz quality, animation/media provenance, 3D accuracy/performance, consent-based memory, and learner safety.
- [ ] Verify Student Mode remains isolated from Assistance, authentication, billing, and unrelated user records.
- [ ] Complete authenticated desktop/mobile and accessibility QA before acceptance.

## G. Shared platform foundations
### G1. Identity, privacy, and data
- [ ] Verify signup, login, logout, session refresh, recovery, and account deletion flows.
- [ ] Verify auth cookies, CSRF/origin protections where applicable, and server-side identity checks.
- [ ] Verify every user-owned table and storage path has effective ownership enforcement/RLS.
- [ ] Verify no service-role key, provider secret, or private token reaches client bundles/logs.
- [ ] Verify memory is opt-in, user-scoped, inspectable, and deletable as promised.
- [ ] Define retention, export, deletion, and backup expectations.
- [ ] Verify logs/telemetry avoid prompts, private files, credentials, and unnecessary personal data.
### G2. Provider and cost governance
- [ ] Inventory all providers, models, endpoints, credentials, feature flags, and fallback paths.
- [ ] Verify provider readiness from real authenticated requests, not environment-variable presence alone.
- [ ] Make free/basic paths explicit and prevent silent paid-provider fallback.
- [ ] Add request limits, timeouts, concurrency bounds, cost estimation, and abuse controls.
- [ ] Verify user-facing limits and error messages match actual provider behaviour.
- [ ] Ensure provider activation or billing changes require explicit approval.
### G3. Security
- [ ] Run dependency vulnerability review and remove/upgrade only with compatibility tests.
- [ ] Review SSRF, unsafe URL/iframe, XSS, injection, file parser, path traversal, and upload attack surfaces.
- [ ] Review authorization on every API route and object-level read/write.
- [ ] Review rate limits and denial-of-service exposure on expensive endpoints.
- [ ] Review sandbox isolation and generated-code execution boundaries.
- [ ] Add security regression tests for each confirmed issue.
- [ ] Do not perform destructive migrations or alter production data as part of audit.
### G4. Reliability and observability
- [ ] Define health/readiness checks for core chat, build, creative, voice, agent, and learning paths.
- [ ] Add privacy-safe error reporting and correlation IDs.
- [ ] Test timeouts, provider outages, malformed responses, rate limits, and network interruptions.
- [ ] Ensure retries are idempotent and bounded.
- [ ] Add operational runbooks and recovery/rollback steps.
- [ ] Verify no unhandled promise rejections, critical console errors, or resource leaks.
### G5. Accessibility, performance, and UX
- [ ] Keyboard and screen-reader coverage for all primary workflows.
- [ ] Contrast, zoom/text scaling, focus order, reduced motion, and responsive layout checks.
- [ ] Test low-bandwidth and low-/mid-range Android devices.
- [ ] Lazy-load expensive creative/3D/editor features without blocking core chat.
- [ ] Set and measure route, interaction, generation, and memory performance budgets.
- [ ] Preserve established layouts unless a separately approved design task exists.
### G6. Quality and release gates
- [ ] Unit tests for validators, policies, state machines, and failure handling.
- [ ] Integration tests for API/provider/storage boundaries.
- [ ] End-to-end tests for each advertised capability.
- [ ] Regression tests for Assistance and Student mode isolation.
- [ ] Human review for creative quality, educational correctness, and critical user journeys.
- [ ] Verify exact candidate commit CI and production build.
- [ ] Record known limitations, release notes, monitoring, and rollback plan.
- [ ] Require explicit user approval before merge or production release.

## Parallel execution protocol
1. Maintain one owner/workstream and one acceptance checklist per capability.
2. Start independent audits and implementation branches in parallel; do not parallel-edit the same files.
3. Resolve shared dependencies (auth, provider routing, persistence, UI state) before dependent feature work.
4. Prefer small isolated draft PRs; link related PRs and avoid duplicate fixes.
5. Keep all changes non-production until the user explicitly approves release.
6. Every status change must include commit/PR, test evidence, and manual QA evidence where relevant.
7. Reopen any item when a regression or contradictory evidence is found.
8. Continue across all workstreams; do not treat one pillar as the sole priority while other independent work remains.

## Initial verified baseline — 1 December 2026
- [x] Repository inventory confirms a Next.js/Supabase app, chat API, build APIs, image generation/edit/upscale APIs, video generation API, learning API, memory API, and Universe Lab route exist on main.
- [~] Route presence does not establish end-to-end operational capability; each path requires authenticated verification.
- [~] README states AI generation is feature-flagged and requires provider configuration; signed-in generation must be verified before calling it operational.
- [x] Student Mode candidate PR #291 exact head 34f6ec0ab489955bfb14d19db85cfbdb540f5d4d: GitHub Actions run 1383 succeeded; 463 tests passed, 0 failed; Next.js production build completed and generated 22 static pages.
- [~] PR #291 remains draft and unmerged; authenticated browser/mobile QA remains outstanding.
- [ ] No full-repository capability audit has yet been completed across all workstreams.
- [ ] No merge, deployment, provider activation, migration, or production data change is authorised by this checklist.

## Evidence ledger
| Date | Workstream | Evidence | Status |
|---|---|---|---|
| 2026-12-01 | Student Mode | PR #291, exact-head CI run 1383, 463 tests passed and production build succeeded | Candidate; manual QA outstanding |
| 2026-12-01 | Core / Build / Creative / Voice / Agent / Shared foundations | Repository routes and README inspected; full authenticated end-to-end audit not yet performed | Audit required |\n| 2026-12-01 | Autonomous Agent / all workstreams | Draft PR #296 exact head 7cda515948561e72b5078f8547a410db6f8ce085; run 1432 passed 471 tests and production build; dependency/conflict-aware selection, audit-event, lease recovery and cancellation contracts included | Candidate only; no real persistence adapter, worker, atomic conflict reservation, or runtime integration |\n| 2026-12-01 | Shared platform / privacy | Source audit found memory-consent check/insert race; transactional remediation requires approval-gated DB change | Finding recorded; no production or data changes |
| 2026-12-01 | Core assistant | Chat route source audit: no daily product cap found; upstream limits remain; user-message retry idempotency gap recorded | Source-level audit only; authenticated retry/stream QA outstanding |
| 2026-12-01 | Creative Intelligence | Draft PR #297 adds sacred iconography scoring, 80% overall/per-category gate, artifact provenance, blind scoring and 10% independent double-scoring; code run 1440 passed 449 tests/build; scoring protocol documented | Evaluation gate only; no provider output generated/scored and evidence metadata is not independently authenticated |
| 2026-12-01 | Voice Experience | Draft PR #298 exact head e7bd536d9ce960aa8e90c52e450210bdee11b835; run 1449 passed 444 tests/build; expanded script locales, stale utterance callback fencing and session-gate tests | Candidate only; locale detection remains heuristic; browser/device manual QA and server-side speech remain outstanding |
| 2026-12-01 | Build Intelligence | Draft PR #299 adds trusted signed-URL streaming with a 1 MiB cap; run 1420 passed 445 tests and production build | Candidate only; authenticated Build Mode QA and sandbox provider readiness remain outstanding |
| 2026-12-01 | Shared platform / memory API | Draft PR #293 exact head ebcf1caad60ddd79a978030597f5c530e97a225f; run 1448 passed 440 tests/build; 8 KiB bounded request parsing | Candidate only; consent race remains approval-gated DB work |
| 2026-12-01 | Shared platform / projects API | Draft PR #294 exact head 44f5e0e643653376e6a1e8a3988b4508fe3b471e; run 1422 passed 438 tests/build; 8 KiB bounded request parsing | Candidate only; no production activation |

## Latest verified engineering update — 6 December 2026 (continued)
- [x] Core Assistant streaming recovery: provider generation is no longer tied to the browser request-abort signal for the streaming path. If the browser disconnects after the provider request starts, the server continues consuming the bounded 45-second provider stream, suppresses further writes to the closed client stream, and attempts to persist the completed assistant reply through the existing owner-checked RPC.
- [x] Added a focused regression test asserting the detached provider timeout, client-delta suppression, persistence callback, and non-cancellation of the upstream reader.
- [~] This is best-effort recovery within the serverless request lifetime, not a durable background job. A hard process termination, provider timeout, persistence failure, or non-streaming research request can still leave an incomplete turn. Durable request idempotency and explicit retry/replay remain open.
- [ ] Exact-head CI and deployment preview for commit `f346ea041e53269e075f3a227353c7ce55d0459d` have not yet been confirmed. Do not merge or deploy based on this source change alone.
- [~] Production remains untouched. Student Mode source and layout remain untouched.

- [x] Shield independent-reviewer backend: applied `shield_independent_reviewer_authorization` migration; assessment-scoped owner grants and revocation; different-account reviewer enforcement; expiry and revocation checks; independent-verification RPC; append-only verification event snapshots; authenticated clients are SELECT-only on reviewer grants/history.
- [x] Added Shield reviewer grant/revoke/list, independent verification, and audit-history API routes plus security regression tests.
- [~] Shield UI for reviewer onboarding, two-account end-to-end verification, and full application CI remain outstanding; do not mark independent verification production-ready until those pass.
- [~] Core Assistant detached-stream recovery remains best-effort within the serverless request lifetime; durable idempotency/replay and non-streaming research recovery remain open.

## Continued implementation update — 6 December 2026
- [x] Shield reviewer workspace now supports owner-issued assessment-specific reviewer grants, revocation, assigned-assessment discovery, evidence reading through reviewer-scoped RLS, independent verification, and visible verification audit history.
- [x] Shield reviewer SELECT policies are constrained to an active reviewer grant, an unarchived assessment, and an unexpired authorization. Reviewers do not receive evidence write permissions.
- [x] Shield verification now locks both the evidence row and reviewer grant during certification, serializing concurrent verification against revocation.
- [x] Applied Supabase migration `shield_authorized_reviewer_read_scope` and `shield_verification_revocation_lock`; verified the reviewer policies are installed and the verification function keeps an empty `search_path`.
- [x] Flow now validates saved workflow definitions server-side and recomputes dry-run plans from the exact persisted workflow revision. Browser-supplied status/result claims are ignored.
- [x] Flow dry-run history now has an account-scoped unique idempotency key. The UI reuses a pending key after interrupted saves; the API returns the prior run on replay and rejects cross-workflow key reuse.
- [x] Applied Supabase migration `flow_dry_run_idempotency`.
- [x] Core Assistant's Tavily research request, research-model request and normal streaming generation are no longer tied to the browser AbortSignal; they retain bounded 10-second research and 45-second model timeouts and can finish persistence after a browser disconnect.
- [x] Added regression coverage for detached research/generation, Flow server validation and Flow retry idempotency.
- [!] The last executed application CI on earlier candidate `a7f7083` found two test defects (an overly broad chat AbortSignal assertion and missing Flow test fixtures); both test defects have been corrected on the later branch commits. Exact latest-head CI is not yet available and must pass before merge.
- [!] Vercel still reports a build-rate-limit failure for the current head; the READY preview available is for older commit `24325dc`, not the current branch head.
- [ ] Remaining release gates: durable Core Assistant request-ledger/idempotency (beyond best-effort detached work), real provider and browser/device E2E, durable Flow live execution worker with explicitly approved integrations, full Build Intelligence persistence/preview tests, Autonomous Agent approved write operations, and production security/performance review.
- Production deployment and merge remain blocked pending these gates. Student Mode remains untouched.

## Universe realism implementation update — 6 December 2026
- [x] Extended the existing Aahana Three.js environment with a dedicated fine interstellar-dust layer: thousands of tiny, individually varied motes distributed across depth, with restrained colour and temporal variation.
- [x] Added a distant black-hole visual with a dark event horizon, photon ring and animated accretion-disk shader; the event horizon is selectable in the existing universe interaction.
- [x] Added a sparse, tilted, instanced asteroid belt with individually scaled fragments and a slow orbit around the distant planet.
- [x] Added a small comet nucleus with a curved tail and slow drift, preserving the scene's scale and negative space.
- [x] Added procedural planetary surface maps with cloud-band variation, terrain noise, and individually seeded crater detail for rocky worlds and the moon.
- [x] Added a Core Assistant-only real-mission scene layer: JWST, Euclid, SPHEREx, Orion/Artemis, JUICE, Parker Solar Probe, DART/Didymos/Dimorphos, Lucy and the Jupiter Trojan swarms.
- [x] Added selectable Event Horizon Telescope landmarks for M87* and Sagittarius A*, including S2's orbit; selected mission objects emit a separate fact-detail event while preserving the existing selection event.
- [x] Added a Parker-spiral solar-wind visual, DART impact replay, schematic mission orbits, dark-matter cosmic-web focus and dark-energy expansion metaphor.
- [x] Added the 5/27/68 cosmic composition reference and guarded science copy against claiming that schematic craft positions are live ephemerides or that Orion/JUICE are currently in the depicted mission phases.
- [x] Added adaptive mobile particle budgets, reduced-motion handling, and explicit disposal for the mission meshes, geometries and materials.

- [x] Mounted the same live Three.js universe on the sign-in screen; the existing CSS universe remains the fallback when WebGL is unavailable.
- [x] Preserved adaptive render quality, reduced-motion behavior and hidden-tab pause; added WebGL context-loss recovery to the CSS fallback and explicit disposal of generated textures, materials and geometry.
- [x] Added src/lib/universe/scene-visual-contract.test.mjs to guard the scene's small-scale star/dust populations, black-hole structure, asteroid/comet detail, resource lifecycle, and shared sign-in environment.
- [x] Latest branch head 85e6d77127b1af33582e8dc02f2c861c8438cb5e passed all three exact-head GitHub Actions workflows: Interactive Experience Lab run 47569552173 (full tests and production build), private image-upscale run 47569552178 (isolated image checks plus app tests/build), and Autonomous Self-Development run 47569552159 (full unit suite, PostgreSQL lifecycle and Flow approval audit).
- [!] Vercel has no deployment record for the latest candidate and continues to report api-deployments-free-per-day / build-rate-limit. No exact-head preview is available for visual review.
- [~] Real-mission layer source and regression coverage are committed; exact-head CI for the new mission candidate is pending. Real browser/mobile visual QA (including low-power GPU and WebGL-fallback paths) remains outstanding.
- Production remains untouched; no merge or deployment. Student Mode remains untouched.


## Core Assistant universe field guide — implementation candidate
- [x] Add the interactive universe field guide as a portal above workspace stacking layers.
- [x] Add accessible Dark Matter and Dark Energy focus toggles wired to the existing mission-layer event.
- [x] Render the shared 5% / 27% / 68% cosmic composition data as a labelled bar and legend.
- [x] Render selected celestial-object facts from the existing selection-detail event and provide a clear-selection action.
- [x] Restrict the overlay to the authenticated Core Assistant `.space-background`; sign-in and Student Mode remain unchanged.
- [x] Add regression assertions for portal placement, toggles, budget rendering and styling.
- [ ] Run exact-head GitHub Actions after these UI commits and review the resulting logs.
- [ ] Obtain an exact-head Vercel preview and complete desktop/mobile browser QA. Vercel currently reports `api-deployments-free-per-day`; no preview is available.
- [ ] Recheck focus order, keyboard operation, small-screen overlap and WebGL context-loss behaviour in a live browser.

## Continued implementation update — 6 December 2026
- [x] Flow now binds approval and server-persisted dry-run controls to the exact current saved workflow snapshot. Unsaved edits cannot approve or record a server dry run; saving a new revision clears the prior retry identity.
- [x] Flow restores persisted approval and dry-run history on workspace load and displays the most recent account-scoped records.
- [x] Added regression coverage for saved-snapshot gating, retry-key invalidation, history restoration, and visible history.
- [x] Shield reviewer onboarding is integrated into the Shield workspace: owner grant/revoke, reviewer assignments, read-only evidence review, independent verification, and audit-history display.
- [x] Fixed the universe portal visual-contract test to assert the body-mounted assistant controls after portal rendering; the previous selector assertion was stale.
- [x] Added and applied foreign-key indexes for Flow approval/run joins and Shield evidence/reviewer joins. Supabase no longer reports the five unindexed-FK findings.
- [x] Exact candidate preview `c4bcf74635aebf8a3b86c3a934313180cdacc29c` reached Vercel READY after the configured `npm test && next build` command.
- [~] Supabase still reports 11 authenticated-callable SECURITY DEFINER functions. Function-by-function review confirms empty search_path, no anonymous EXECUTE, and authenticated ownership/auth checks; these are intentional owner-scoped RPCs and should not be blindly revoked.
- [ ] Supabase Auth leaked-password protection remains disabled. The available project connector cannot change Auth dashboard settings; enable it under Authentication → Settings / Password Security when the Supabase plan supports the feature.
- [ ] Durable Core Assistant request idempotency/replay, hard-process termination recovery, live Flow worker/integrations, real provider/device E2E, and full release gates remain open.
- [x] The additive FK-index migration was applied to the connected Supabase database and committed to `main` before being mirrored into this candidate branch. This automatically triggered Vercel production deployment `dpl_9SkWEMRS3fp98xLqp3xweriPBNni`, which reached READY. The main commit changed only the SQL migration file; no application source files changed in that deployment. PR #347 remains unmerged.


## Security follow-up — AI daily quota release RPC — 6 December 2026
- [x] Live database ACL audit found `public.release_my_ai_request()` was executable by the `authenticated` role. The zero-argument function decremented the caller's daily usage counter without proving that a specific reservation was pending or had failed; this allowed an authenticated client to repeatedly reduce its own quota count.
- [x] Source audit of `src/app/api/chat/route.js` found no caller of this RPC. Repository code search also returned no application references.
- [x] Added candidate migration `20261206001000_revoke_unscoped_ai_quota_release.sql` to revoke EXECUTE from `PUBLIC`, `anon`, and `authenticated`, with a post-migration assertion that all three privileges are absent.
- [~] Candidate-only change on `work/aahana-flow-shield-current-main`; not applied to production. Exact-head CI and Vercel preview still need verification. If a future quota rollback is needed, replace this RPC with a reservation-ID/lease-bound release operation rather than a user-callable counter decrement.


## Shield verification concurrency follow-up — 6 December 2026
- [x] Audited the installed independent-verification RPC after reviewing the owner/reviewer RLS policies.
- [x] Found a race in which the verifier locked the evidence row and reviewer grant, but did not lock the parent assessment row while checking its archived/expiry state. An owner update to archive or expire the assessment could therefore race with certification.
- [x] Added candidate migration `20261206001100_shield_verification_assessment_lock.sql`; verification now locks the assessment, evidence row, and reviewer grant together before certification and audit-event insertion.
- [x] Added a migration postcondition that inspects the installed function definition and fails unless all three rows are included in the lock clause.
- [~] Candidate-only migration; not applied to production. Exact-head CI, preview build, and a two-account concurrent archive/verification test remain required.


## Core Assistant stream recovery follow-up — 6 December 2026
- [x] Found a user-visible reliability gap: the server completed provider generation but swallowed a failed `save_ai_reply` operation and closed the plain-text stream normally. The UI then treated the response as saved, cleared history state, and discarded the selected image attachment.
- [x] The chat route now emits a private terminal persistence-failure marker only when the browser is still connected and reply persistence fails.
- [x] The Assistant workspace strips the marker, displays the generated answer with an explicit not-saved warning, retains conversation history and the selected attachment, and does not clear history as if the write had succeeded.
- [x] Updated detached-stream regression coverage for the new close path and persistence failure signal.
- [~] Exact-head Vercel build/test is running for the current branch commit; earlier candidate builds failed because the old regression test expected the previous one-line close expression. That test has now been updated. Do not treat the failed intermediate builds as passing.
- [ ] Durable request-ID idempotency/replay is still not implemented. This change makes save failure visible and preserves retry context; it does not prevent duplicate provider calls on a user retry.

## Eight-workstream release gates — current evidence
1. **Core Assistant:** stream persistence failure is now visible and context is retained; durable request ledger/replay and end-to-end reconnect recovery remain open.
2. **Creative Intelligence:** provider request validation, image/video prompt and continuity preflights exist; real provider response/e2e tests and rendered-output evaluation remain open. No paid provider test was initiated.
3. **Voice:** browser speech input/output, language selection, interruption invalidation and unit tests exist; device/browser/multilingual end-to-end verification remains open.
4. **Build Intelligence:** bounded private source loading, fail-closed sandbox identity and per-project build lock exist; durable build session persistence/resume/export/deployment boundary tests remain open.
5. **Flow:** persisted workflow/approval history, revision-bound approval and idempotent dry-run exist; a durable live worker and approved integration adapters are not implemented.
6. **Shield:** owner-scoped reviewer grant/revoke and auditable independent verification exist; the new assessment-row concurrency lock is candidate-only and two-account concurrent archive/revoke verification remains open.
7. **Autonomous Agent:** v2 queue, idempotent enqueue, atomic claim, lease recovery and audit events exist; current worker executes only two explicitly registered read-only handlers. Owner-approved write execution is not enabled or implemented.
8. **Shared platform/release:** additive FK indexes applied; security advisor review is documented; leaked-password protection still requires dashboard action where plan supports it. Full runtime monitoring, cost/performance budgets, and exact-head release checks remain open.

Student Mode was not changed by this follow-up. No PR merge or production deployment was performed.


## Migration integration coverage added — 6 December 2026
- [x] Added `supabase/tests/ai-quota-shield-security-migrations.sql`, a disposable PostgreSQL fixture that applies both candidate security migrations, verifies the quota-release RPC is not executable by API roles, verifies an authorized independent reviewer can record one auditable verification, and verifies archived assessments fail closed.
- [x] Added a dedicated `shield-security-migrations` CI job to `.github/workflows/aahana-autonomous-self-development.yml`. It runs against a fresh PostgreSQL 16 service and does not touch the connected production Supabase project.
- [~] Workflow runs for commit `4fbcb1ca217b00749774b70055678bfe145b8443` have been created and are pending runner start. Migration integration test has not yet passed.


## Parallel reliability and visual-quality update — 6 December 2026
- [x] Universe resize now reapplies the adaptive render profile instead of overriding its constrained-device pixel-ratio cap with a looser hard-coded value. Added a regression test for the resize contract.
- [x] Flow dry-run requests now carry the exact saved workflow revision. The API rejects stale revisions and prevents a prior idempotency key from replaying a run for another revision. The workspace sends and tracks the persisted revision.
- [x] Image generation now inspects the decoded provider output dimensions and rejects an image whose actual frame differs from the requested width/height. It no longer reports requested dimensions as if they were verified output dimensions. Added exact-frame and out-of-bounds regression tests.
- [~] Exact-head GitHub Actions for the latest candidate are running: interactive experience tests/build, private image-upscale tests/application build, and autonomous self-development unit + PostgreSQL lifecycle/security checks. No pass is claimed until all complete.
- [!] No Vercel deployment record exists for the latest candidate SHA; the latest available READY preview is still an older commit. Exact-head visual browser QA remains blocked by preview availability.
- [~] Image/video real-provider quality evaluation, browser/device voice testing, Flow live worker/adapters, Shield two-account concurrency E2E, and Student Mode visual/game QA remain open. Student Mode layout and source were not changed in this update.
- Production migrations, production deployment, and PR merge remain approval-gated.


## Further parallel hardening — 6 December 2026
- [x] Reference-based image editing now validates the decoded provider output's actual dimensions against the requested 1024×1024 frame before returning it. Mismatched aspect/frame outputs are rejected rather than silently accepted.
- [x] Flow run, Flow approval, Shield reviewer grant/revoke, and Shield independent-verification mutation endpoints now parse JSON through a 16 KiB streaming body limit, reject non-JSON bodies, malformed UTF-8, oversized payloads, arrays, and primitives before business logic.
- [x] Added reusable bounded JSON request parser and tests for declared/streamed oversize, malformed JSON/UTF-8, and invalid content types.
- [x] Added route regression coverage for bounded Flow/Shield payload handling and image-edit frame validation.
- [~] Exact-head CI and Vercel preview verification for this latest batch are pending. No pass is claimed until the updated commit finishes all workflows.
- [~] Core Assistant durable request-id idempotency/replay, real provider image/video quality, device voice tests, Flow live worker/adapters, Shield two-account concurrency E2E, and remaining browser/device visual QA remain open.
- [!] No production deployment, migration application, or PR merge is authorized by this work. Student Mode layout/content remains untouched.


### Verification result for candidate 93e6842352e467fff07a6e00816687010bf7e158
- [x] All three GitHub Actions workflows passed.
- [x] Complete Node suite: 630 tests passed, 0 failed.
- [x] Both application workflows completed Next.js production builds successfully.
- [x] Isolated image-upscale checks passed.
- [x] Shield AI-quota ACL / verification migration PostgreSQL integration passed.
- [x] Flow approval-audit SQL checks passed.
- [x] Autonomous orchestration PostgreSQL lifecycle, lease recovery, and concurrent SKIP LOCKED claim checks passed.
- [!] Exact-head Vercel preview could not be created: Vercel returned 402 payment_required (api-deployments-free-per-day; retry after 24 hours). The last READY preview remains the earlier ed6edab commit; browser/device QA for this candidate is therefore still open.
