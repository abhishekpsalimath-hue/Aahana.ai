# Aahana Student Mode — 100% Completion Checklist

> **Purpose:** This is the single acceptance checklist for taking Student Mode from its current implementation to a complete, reliable learning product. It is an execution contract, not a claim that the product is finished.
>
> **Layout freeze:** Preserve the existing Student Mode page structure, section order, navigation, visual hierarchy, and established controls. Improve behaviour, content, accessibility, performance, reliability, and the internals of existing experiences. Any redesign requires separate, explicit approval.

## Status legend

- [x] Verified complete — implementation and acceptance evidence both exist.
- [~] Implemented in a candidate or partially implemented — not yet accepted as complete.
- [ ] Not implemented, not verified, or blocked.
- A passing unit test alone does not complete an end-to-end product requirement.
- Every checked item must link to a test, review, or reproducible QA result in the release evidence.

## Current baseline (source inspection, 1 December 2026)

- [~] The existing `/learn` Student Mode route and Learning Studio are present.
- [~] Existing subject/topic selection and learning activity modes are present.
- [~] Existing quiz, animated lesson, interactive 3D, lesson-history, and private learning-memory paths are present.
- [~] The candidate PR #291 connects existing topic/activity context to safer tutor guidance and adds media/3D hardening.
- [ ] Authenticated desktop and mobile end-to-end QA has not been completed.
- [ ] Student Mode has not passed final release acceptance and is not declared 100%.

## 1. Product contract and layout protection

- [ ] Confirm Student Mode remains a first-class mode alongside Assistance, not a separate product or replacement mode.
- [ ] Freeze the current Student Mode page shell, navigation, section order, spacing, visual hierarchy, and responsive composition.
- [ ] Add screenshot-based regression baselines for desktop, tablet, and mobile.
- [ ] Verify every existing control still works after each Student Mode change.
- [ ] Verify Student Mode changes do not alter Assistance Mode, authentication, billing, or shared chat behaviour.
- [ ] Document explicit exclusions and ensure Student Mode never writes to unrelated user records.
- [ ] Establish a product acceptance owner and a recorded sign-off for any future visual change.

**100% gate:** no unapproved layout changes; all existing routes and controls pass visual and functional regression checks.

## 2. Learner context and personalisation

- [~] Validate the current subject/topic and learning activity before adding them to tutor context.
- [~] Use learner language by default; do not require a language selector for multilingual use.
- [~] Do not guess learner age, school grade, curriculum, or ability when those details were not provided.
- [ ] Let the tutor ask one short, relevant question when missing context materially changes the lesson.
- [ ] Adapt explanation depth from explicit learner context and demonstrated understanding, not stereotypes or writing-style guesses.
- [ ] Keep the selected topic/activity stable during retries and resumed sessions.
- [ ] Verify profile/context survives refresh and reopening without silently overwriting a newer choice.
- [ ] Verify invalid, stale, oversized, or tampered profile values fall back safely.
- [ ] Test English, Kannada, Hindi, Tamil, Telugu, Malayalam, Marathi, Bengali, Urdu, Arabic, and additional supported languages with native-script input/output.
- [ ] Test mixed-language questions and code/math expressions without corrupting scripts or notation.

**100% gate:** a learner receives context-aware explanations without being forced to disclose age or personal information; selected context remains consistent across retries and resumed sessions.

## 3. Tutor intelligence and teaching quality

- [ ] Explain concepts accurately, in steps, with an appropriate mental model before introducing unnecessary terminology.
- [ ] Start with an accessible explanation and adjust depth from learner responses.
- [ ] Detect likely misconceptions from the actual answer, not from assumptions.
- [ ] Explain why an answer is correct or incorrect without shaming the learner.
- [ ] Offer a different explanation/example after repeated misunderstanding.
- [ ] Use analogies that are age-appropriate and explicitly distinguish analogy from scientific fact.
- [ ] Ask useful questions that check understanding rather than repeatedly asking “do you understand?”
- [ ] Support follow-up questions without losing the lesson's context.
- [ ] Distinguish established facts, estimates, uncertainty, and contested interpretations.
- [ ] Avoid claiming official curriculum alignment unless the source and curriculum mapping are verified.
- [ ] Avoid fabricated references, quotations, experiments, historical details, or citations.
- [ ] Keep safety guidance explicit for physical experiments, health topics, and sensitive subjects.
- [ ] Test long sessions for context drift, repeated explanations, and contradictory answers.

**100% gate:** expert-reviewed lesson sets meet agreed accuracy, clarity, age-appropriateness, misconception-handling, and helpfulness thresholds.

## 4. Learning activity modes

- [ ] Story Mode produces a coherent story that accurately teaches the target concept.
- [ ] Visual Explainer chooses a relevant visual and explains what each visual element means.
- [ ] Play & Solve creates complete, valid, non-duplicated question sets.
- [ ] Adventure Mode progresses through meaningful stages rather than merely changing decorative text.
- [ ] Talk & Learn supports natural back-and-forth tutoring and remembers the immediate learning goal.
- [ ] Create & Experiment proposes safe, feasible experiments or simulations with materials, steps, observations, and precautions.
- [ ] Each mode has a clear completion state and a useful next learning action.
- [ ] Mode switching does not lose the selected topic or prior saved progress.
- [ ] Every mode has graceful fallback behaviour when structured generation is invalid or incomplete.

**100% gate:** all six modes work end-to-end with distinct teaching value and no broken or empty states.

## 5. Quiz and assessment engine

- [~] Validate model-generated quiz packs before rendering.
- [~] Require 10 complete questions for the current Play & Solve flow, each with four distinct options, one answer key, explanation, hint, and supported visual.
- [~] Reject duplicate question stems and malformed answer options.
- [ ] Add subject/topic-specific question-quality evaluation and factual review.
- [ ] Balance recall, understanding, application, reasoning, and transfer questions.
- [ ] Ensure answer keys are correct and explanations support the key.
- [ ] Track first attempts, retries, hints, misconceptions, and completion accurately.
- [ ] Do not reveal answer keys before the learner attempts a question unless an explanation is requested.
- [ ] Make retry behaviour clear and prevent accidental double submissions.
- [ ] Give a useful review of weak concepts and recommend a targeted next activity.
- [ ] Avoid repeating the same quiz pack when a distinct pack is requested.
- [ ] Verify duplicate detection across saved quiz history where consent permits.
- [ ] Test interrupted generation, malformed JSON, partial streams, refresh, and retry.
- [ ] Test keyboard-only operation and screen-reader announcements for every quiz state.

**100% gate:** every displayed quiz is complete, distinct, fact-checked to the agreed standard, scored correctly, recoverable after interruption, and accessible.

## 6. Animated and interactive lesson engine

- [~] Validate structured motion-lesson payloads before rendering.
- [~] Validate supported visual identifiers, scene count, captions, narration, support visual, and challenge structure.
- [~] Support optional educational images and videos only from validated HTTPS allowlisted hosts.
- [~] Derive attribution labels from validated media hosts rather than trusting generated source labels.
- [~] Reject unsafe, malformed, credential-bearing, or non-standard-port media URLs.
- [~] Do not present model-generated transcripts as verified source material.
- [ ] Add a trusted retrieval and provenance path before transcript support is introduced.
- [ ] Verify every image and video actually exists, matches the lesson topic, and is suitable for the learner.
- [ ] Provide graceful fallback when a media asset is unavailable or blocked.
- [ ] Ensure narration and captions communicate the same core idea.
- [ ] Ensure challenges test the concept taught in the current scene.
- [ ] Add reduced-motion support and verify no essential information depends on animation.
- [ ] Test pause/resume, scene changes, retries, and long lessons.

**100% gate:** every scene is pedagogically coherent, accessible, source-safe, and resilient when optional media fails.

## 7. Interactive 3D learning

- [~] Support existing 3D models and guided concept explanations.
- [~] Validate selected molecule and cell-focus states against available structures.
- [~] Show water geometry with an approximately 104.5° H–O–H angle.
- [~] Show carbon dioxide as linear with double C=O bonds.
- [~] Show methane with tetrahedral geometry and ammonia with trigonal-pyramidal geometry.
- [~] Distinguish key cell organelles visually and keep focus highlighting consistent.
- [ ] Review all 3D models against authoritative diagrams or subject-matter review.
- [ ] Add explicit “simplified teaching model / not to scale” guidance where relevant.
- [ ] Verify rotation, zoom, selection, reset, and state changes on touch and mouse.
- [ ] Verify WebGL failure has a useful fallback and does not block the rest of Student Mode.
- [ ] Verify scene cleanup disposes geometry, materials, and textures without memory leaks.
- [ ] Profile GPU, CPU, memory, frame rate, and battery impact on representative low-, mid-, and high-range devices.
- [ ] Verify reduced-motion preferences and constrained-device settings.
- [ ] Test repeated model switching and long sessions for renderer/context leaks.

**100% gate:** models are scientifically defensible at their stated simplification level, interactive on target devices, performant, and safe to exit/re-enter.

## 8. Learning memory and progress

- [~] Require explicit private-memory consent before saving learning progress.
- [~] Save a completed lesson or quiz only after the learner chooses to save it.
- [~] Scope saved records to the authenticated user.
- [~] Validate progress payloads and enforce bounded request sizes.
- [~] Allow learners to delete an individual saved learning record.
- [ ] Verify disabling memory stops all new saves across every Student Mode path.
- [ ] Verify disabling memory does not silently delete existing records.
- [ ] Verify deletion removes the selected record from storage and the UI.
- [ ] Test concurrent save/delete and duplicate submissions.
- [ ] Ensure no free-text answers, names, contact details, or sensitive learner data are placed into compact progress summaries.
- [ ] Build a useful revision path from repeated misconceptions and weak concepts.
- [ ] Verify resumed sessions restore the correct topic and learning context without exposing another user's data.
- [ ] Define retention, export, and deletion expectations for learner progress.

**100% gate:** consent, ownership, saving, resuming, deletion, and progress summaries are tested end-to-end with no cross-user access or unwanted persistence.

## 9. Accessibility, inclusion, and internationalisation

- [ ] Full keyboard navigation across the existing screen and every interactive lesson.
- [ ] Screen-reader labels, landmarks, focus order, error announcements, and live quiz feedback.
- [ ] WCAG contrast and text scaling checks without changing the approved visual design.
- [ ] Reduced-motion support for animated lessons and 3D scenes.
- [ ] Captions or text alternatives for meaningful audio/video content.
- [ ] Clear language handling for native scripts, punctuation, diacritics, and right-to-left text.
- [ ] Math, equations, code, and scientific notation remain readable and correctly ordered.
- [ ] Do not rely on colour alone to communicate correctness or state.
- [ ] Test learners using low bandwidth, older devices, and intermittent connections.

**100% gate:** no learner is blocked from the core learning journey by input method, language, motion preference, or device capability.

## 10. Reliability, performance, and resilience

- [ ] Test slow, failed, interrupted, and rate-limited AI responses.
- [ ] Ensure cancellation and retry do not create duplicate messages or saved records.
- [ ] Add bounded timeouts and clear recoverable error states.
- [ ] Measure initial route load, lesson start latency, quiz generation latency, and 3D readiness.
- [ ] Set performance budgets for mobile CPU/GPU, memory, network payloads, and images.
- [ ] Lazy-load heavy 3D/media components without blocking the text tutor.
- [ ] Test browser refresh, offline/online transitions, backgrounding, and return to session.
- [ ] Monitor client and server errors with privacy-safe telemetry.
- [ ] Verify no unhandled promise rejections or console errors in the learning journey.

**100% gate:** Student Mode remains usable and recoverable under expected failure, device, and network conditions.

## 11. Security and child/learner protection

- [ ] Verify authentication and ownership on every learning API.
- [ ] Validate and bound all client/model-supplied data.
- [ ] Prevent unsafe external media, iframe navigation, script execution, and untrusted URL injection.
- [ ] Verify memory consent is enforced server-side, not only in the UI.
- [ ] Review RLS and access boundaries for learning records.
- [ ] Keep secrets and provider credentials server-side.
- [ ] Apply safe, age-appropriate responses and escalation for harmful or high-risk requests.
- [ ] Avoid collecting unnecessary personal data.
- [ ] Review prompt-injection boundaries for learner text, uploaded material, and external media.
- [ ] Perform dependency and application security review before release.

**100% gate:** security review passes; learner data is isolated; unsafe content and untrusted inputs fail closed.

## 12. QA and release acceptance

- [ ] Unit tests cover every policy, validator, progress rule, and state transition.
- [ ] Integration tests cover Student Mode UI → chat API → model response → validation → renderer.
- [ ] End-to-end tests cover each of the six learning activity modes.
- [ ] End-to-end tests cover save, resume, delete, retry, and memory-disabled paths.
- [ ] Desktop, tablet, and real mobile browser QA completed.
- [ ] Regression suite confirms Assistance Mode and Student Mode remain isolated.
- [ ] Subject-matter review completed for representative maths, science, language, history, geography, coding, and arts lessons.
- [ ] Accessibility review completed.
- [ ] Performance and security reviews completed.
- [ ] Exact release commit has passing CI and a successful production build.
- [ ] Release notes, rollback plan, and known limitations recorded.
- [ ] Production release receives explicit approval; no unfinished candidate is promoted.

**100% gate:** every requirement above has reproducible evidence, no critical/high-severity issue remains open, and release acceptance is signed off.

## Execution rules

1. Work in small, reviewable, non-duplicated changes.
2. Keep Student Mode layout frozen unless explicitly authorised otherwise.
3. Prefer parallel work only when branches and dependencies are genuinely independent.
4. Never mark an item complete based only on code existing or a test being added.
5. Each item must have implementation evidence, automated test evidence where applicable, and manual QA evidence where behaviour is user-visible.
6. Reopen completed items when a regression is found.
7. Do not change production data, migrations, provider activation, or deployment settings as part of this checklist without the required approval.
8. Keep this checklist updated in the same workstream as implementation.

## Release evidence log

| Evidence | Current value |
|---|---|
| Workstream PR | [PR #291](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/291) |
| Candidate branch | `fix/student-mode-profile-personalization-20261201` |
| Latest verified CI | Commit `f5e5c61c60c3614f8599b33e30efab4881373e32`: 454/454 tests passed; production build completed (GitHub Actions run 1377) |
| Latest code verification | Exact code head `f5e5c61c60c3614f8599b33e30efab4881373e32` passed; this checklist update is documentation-only |
| Authenticated browser/mobile QA | Not completed |
| Production deployment | Not performed |
| Student Mode completion | **Not 100% — remains in progress** |


## Engineering work log — 2 December 2026

### Privacy response hardening
- Updated `src/app/api/learning-journey/route.js` so authenticated learning-history, quiz-progress, save, delete, and error responses use the shared `privateNoStoreHeaders` policy.
- This prevents account-specific Student Mode progress from being stored by browser or intermediary caches.
- Implementation commit: `af2a3a0d3e63db94b67826cb2f76521c1c92a8a2`.
- Automated verification for this exact commit: pending; do not mark the Student Mode release gate complete.
- This is a narrow privacy hardening change; it does not establish end-to-end Student Mode completion.

### Current candidate status
- Student Mode recovery PR: [PR #307](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/307).
- Current candidate head: `af2a3a0d3e63db94b67826cb2f76521c1c92a8a2`.
- The prior candidate head `d9c06e094fd91f14317d1644a44163a29a72b092` passed the repository's interactive-experience workflow (run 1471, verify job successful) and Vercel reported success for its preview.
- The latest privacy-hardening commit has not yet produced a completed CI or Vercel preview result.
- Authenticated desktop/mobile end-to-end QA, six-mode acceptance, accessibility, performance, and security review remain outstanding.
