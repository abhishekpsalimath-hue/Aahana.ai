# Student Mode — 60-task evidence-based workstream inventory

Date: 2026-12-17
Programme: Aahana 500-task successor, allocation from issue #564.
Baseline: `main` at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`.
Branch: `audit/500-task-reconciliation-20261217`.
Owner for all proposed work: Aahana engineering (individual owner assignment remains pending).

## Protection boundary

These tasks improve learning quality, accuracy, pedagogy, assessment, accessibility, reliability and performance around the existing Student Mode. They do **not** authorize changing its established layouts, navigation, learning structure, prompts, routes, data boundaries or existing behaviour. Any change to those protected invariants needs separate founder approval. No database/schema/RLS/Auth/grant/migration change is included. No paid provider calls or worker activation is authorized.

## Evidence inspected

- `src/app/learn/learning-studio.jsx`: six learning modes; profile setup; quiz flow; retry/hint feedback; history/resume; memory consent/save/delete.
- `src/app/learn/animated-lesson.jsx`: strict motion lesson parser, scene/visual validation and built-in Solar System fallback lesson.
- `src/app/learn/interactive-3d-world.jsx`: Three.js interactive learning visuals and touch/zoom interactions.
- `src/app/learn/school-journey.jsx`: device-local school journey; visible copy explicitly says only the first Grade 1 Mathematics tranche is authored and next subject content is pending.
- `src/lib/learning/learning-catalog.js`: canonical category/subject catalogue and normalized search.
- `src/lib/learning/learning-profile.js` and `learning-profile.test.js`: profile normalization and current unit coverage.
- `src/lib/learning/quiz-bank-policy.mjs`: quiz envelope, 10–20 question bound, four-option validation, visual allowlist and duplicate fingerprints.
- `src/lib/learning/learner-progress-policy.mjs`: bounded concept outcomes and mastery summary policy.
- `src/lib/learning/learning-memory.js`, `learning-memory.test.js`, `quiz-progress-memory.mjs`, `quiz-progress-memory.test.mjs`: saved journey and quiz progress validation.
- `src/app/api/learning-journey/route.js`: signed-in user checks, memory consent gate, bounded JSON, owner-scoped reads/deletes and record caps.

## Inventory

All 60 records below are **proposed**, not assigned, implemented, CI-tested, preview-verified, device-verified or released. The next action for each is stated explicitly. Existing passing tests are baseline evidence only and do not close a task.

| ID | Priority | Measurable acceptance criteria | Source paths | Dependencies / conflict key | Status, evidence, blocker and next action |
|---|---|---|---|---|---|
| `STU-001` | P1 | Profile validation is exercised for every supported grade band; invalid values normalize to `not-sure`. | `learning-profile.js; learning-profile.test.js` | STU-002; profile contract | CI-tested on PR #638 exact head `5b0d59c306421bd1bdf4a9cb43b0ea3537ecafef`; Actions run #50132430734 passed; Preview/review/device acceptance pending. |
| `STU-002` | P1 | School-grade values accept only supported grade numbers and reject script/markup, whitespace-only and out-of-range input. | `learning-profile.js; learning-profile.test.js` | STU-001; profile validation | CI-tested on PR #638 exact head `5b0d59c306421bd1bdf4a9cb43b0ea3537ecafef`; Actions run #50132430734 passed; Preview/review/device acceptance pending. |
| `STU-003` | P1 | All 10 curriculum choices round-trip; unsupported curricula normalize to `Not specified`. | `learning-studio.jsx; learning-profile.js; learning-profile.test.js` | STU-001; curriculum contract | proposed; add exhaustive option tests. |
| `STU-004` | P1 | Language preference accepts supported names and safely falls back for empty, overlong and malformed values. | `learning-profile.js; learning-profile.test.js` | STU-001; localization contract | proposed; add validation matrix. |
| `STU-005` | P1 | Every selected subject resolves to exactly one canonical category; client-supplied category cannot override it. | `learning-catalog.js; learning-profile.js; learning-profile.test.js` | STU-006; catalog identity | proposed; extend subject/category property tests. |
| `STU-006` | P2 | Changing category and subject in the profile UI always leaves a subject valid for the selected category. | `learning-studio.jsx` | STU-005; profile UI state | proposed; add component-level state journey test. |
| `STU-007` | P2 | A saved conversation profile is restored only when every field validates; malformed JSON and partial profiles fall back safely. | `learning-studio.jsx; learning-profile.js` | STU-001..004; local profile restore | proposed; add resume-profile tests. |
| `STU-008` | P2 | Changing grade, curriculum, language or subject before a new lesson updates the complete prompt context; no stale prior profile field remains. | `learning-studio.jsx` | STU-001..007; prompt construction | proposed; capture request payload in tests. |
| `STU-009` | P1 | Every catalogue subject has a unique stable ID across all categories; duplicate IDs fail a test. | `learning-catalog.js` | STU-010; catalogue identity | proposed; add whole-catalog invariant test. |
| `STU-010` | P2 | Every catalogue entry has a non-empty category, subject and explicit discoverability status; invalid entries fail validation. | `learning-catalog.js` | STU-009; catalogue contract | proposed; add schema-like catalogue test. |
| `STU-011` | P2 | Search returns no results below two normalized characters and returns deterministic results at the 2-character boundary. | `learning-catalog.js` | STU-012; search policy | proposed; add boundary tests. |
| `STU-012` | P2 | Search treats case, diacritics and punctuation consistently for supported scripts without corrupting Kannada or other Unicode terms. | `learning-catalog.js` | STU-011; Unicode normalization | proposed; add multilingual search fixtures. |
| `STU-013` | P2 | Search result limit is clamped to 1–50 and defaults to 12 for invalid limits; tests cover negative, fractional and non-finite inputs. | `learning-catalog.js` | STU-011; bounded search | proposed; add limit matrix. |
| `STU-014` | P2 | Prefix matches rank ahead of substring and category matches; ties remain deterministic. | `learning-catalog.js` | STU-011; relevance ordering | proposed; add ranking fixtures. |
| `STU-015` | P2 | Search results preserve canonical subject IDs and expose category/subject/status only; no duplicate result is emitted. | `learning-catalog.js` | STU-009; response contract | proposed; add result-shape tests. |
| `STU-016` | P2 | Catalogue coverage audit reports counts by category and flags empty/underrepresented categories without silently inventing subjects. | `learning-catalog.js` | STU-010; curriculum content review | proposed; produce audited coverage report. |
| `STU-017` | P1 | Motion lesson parser rejects malformed envelopes and scene counts outside 2–6; every rejected payload fails closed. | `animated-lesson.jsx` | STU-018; motion lesson schema | proposed; extract/test parser contract. |
| `STU-018` | P1 | Every scene's caption, narration, visual data and progress fields are length/type/bounds checked with boundary tests. | `animated-lesson.jsx` | STU-017; scene validation | proposed; add parser fixtures for each field. |
| `STU-019` | P1 | Every motion scene has distinct primary and support visuals, valid support explanation and complete action/challenge fields. | `animated-lesson.jsx` | STU-017; scene completeness | proposed; add valid/invalid fixture pairs. |
| `STU-020` | P1 | Three-option scene challenges have exactly three distinct normalized options and a correct index in range. | `animated-lesson.jsx` | STU-019; assessment contract | proposed; normalize duplicate comparison and test. |
| `STU-021` | P2 | All motion visual identifiers map to a registered renderer; unknown identifiers never render a blank or misleading visual. | `animated-lesson.jsx; interactive-3d-world.jsx` | STU-018; visual registry | proposed; create registry parity test. |
| `STU-022` | P2 | Support visual differs from the main visual and communicates the same learning objective in a documented fixture. | `animated-lesson.jsx` | STU-019; instructional design review | proposed; add semantic fixture review. |
| `STU-023` | P1 | Fallback Solar System lesson is fact-checked for eight planets, correct order and terrestrial/giant grouping; every claim has a source note. | `animated-lesson.jsx` | STU-024; science content review | proposed; create reviewed content evidence. |
| `STU-024` | P2 | Fallback lesson challenge answers, hints and explanations agree for every scene; no contradictory or ambiguous answer remains. | `animated-lesson.jsx` | STU-023; content QA | proposed; add answer-consistency test. |
| `STU-025` | P1 | Quiz parser accepts only the versioned quiz envelope and 10–20 questions; boundary cases 9, 10, 20 and 21 are tested. | `quiz-bank-policy.mjs` | STU-026; quiz schema | CI-tested in draft PR [#602](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/602), exact head `e6ac920ff990f01543bf98a43d8ef4218ed37624`; workflow run `50014628101` passed full tests and production build; Preview/device verification pending. |
| `STU-026` | P1 | Each quiz question requires bounded question, hint and explanation text; empty, control-character and over-limit inputs are rejected or normalized as specified. | `quiz-bank-policy.mjs` | STU-025; bounded text | proposed; add per-field tests. |
| `STU-027` | P1 | Each quiz question has exactly four non-empty, normalized-unique options and a correct index from 0 to 3. | `quiz-bank-policy.mjs` | STU-025; option contract | CI-tested in draft PR [#602](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/602), exact head `e6ac920ff990f01543bf98a43d8ef4218ed37624`; workflow run `50014628101` passed full tests and production build; Preview/device verification pending. |
| `STU-028` | P1 | Duplicate question stems are detected after Unicode/punctuation normalization within a quiz pack. | `quiz-bank-policy.mjs` | STU-025; duplicate policy | CI-tested in draft PR [#602](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/602), exact head `e6ac920ff990f01543bf98a43d8ef4218ed37624`; workflow run `50014628101` passed full tests and production build; Preview/device verification pending. |
| `STU-029` | P2 | Quiz visual identifiers and AnimatedVisual renderer identifiers are kept in parity; every accepted quiz visual renders successfully. | `quiz-bank-policy.mjs; animated-lesson.jsx` | STU-021; renderer registry | proposed; add cross-registry contract test. |
| `STU-030` | P2 | Quiz pack fingerprints are stable under documented normalization and change when meaningful question content changes. | `quiz-bank-policy.mjs` | STU-028; fingerprint contract | CI-tested in draft PR [#602](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/602), exact head `e6ac920ff990f01543bf98a43d8ef4218ed37624`; workflow run `50014628101` passed full tests and production build; Preview/device verification pending. |
| `STU-031` | P2 | Duplicate quiz packs are removed against prior fingerprints while preserving the first-seen order of distinct packs. | `quiz-bank-policy.mjs` | STU-030; duplicate pack policy | CI-tested in draft PR [#602](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/602), exact head `e6ac920ff990f01543bf98a43d8ef4218ed37624`; workflow run `50014628101` passed full tests and production build; Preview/device verification pending. |
| `STU-032` | P1 | Invalid or truncated model quiz JSON is never shown as a playable quiz; UI presents a recoverable explanation and retry path. | `learning-studio.jsx; quiz-bank-policy.mjs` | STU-025; response handling | proposed; add component/request failure test. |
| `STU-033` | P1 | A wrong first answer reveals the hint and records `hintUsed` accurately on that same attempt; retry count is not used as a proxy for hint exposure. | `learning-studio.jsx; quiz-attempt-outcome.mjs; quiz-attempt-outcome.test.mjs` | STU-034; attempt telemetry | CI-tested in draft PR [#602](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/602), exact head `e6ac920ff990f01543bf98a43d8ef4218ed37624`; workflow run `50014628101` passed full tests and production build; Preview/device verification pending. |
| `STU-034` | P1 | A question can be retried after an incorrect answer and becomes locked only after a correct answer; attempts and score remain consistent. | `learning-studio.jsx` | STU-033; quiz state machine | proposed; add sequence tests for wrong/wrong/correct. |
| `STU-035` | P2 | Restart clears answers, selected options, attempts, outcomes, current index and save state without changing the validated quiz pack. | `learning-studio.jsx` | STU-034; reset state | proposed; add restart state test. |
| `STU-036` | P2 | Completed quiz score, first-try score, review list and progress bar agree for all-correct, all-retry and mixed attempts. | `learning-studio.jsx` | STU-034; scoring semantics | proposed; add deterministic scoring matrix. |
| `STU-037` | P1 | Outcome validation rejects invalid concept IDs, invalid misconception IDs, malformed flags and attempts outside 1–10. | `learner-progress-policy.mjs` | STU-038; outcome schema | proposed; extend validation matrix. |
| `STU-038` | P1 | Progress summary is deterministic for repeated concepts and reports attempts, accuracy, hints and misconception counts accurately. | `learner-progress-policy.mjs` | STU-037; aggregation contract | proposed; add table-driven aggregation tests. |
| `STU-039` | P2 | Needs-review, developing and secure thresholds are covered at exact boundary values and documented as product policy. | `learner-progress-policy.mjs` | STU-038; mastery thresholds | proposed; add threshold boundary tests. |
| `STU-040` | P2 | Repeated misconception IDs trigger review only at the documented repeat threshold; different wrong choices are not conflated. | `learner-progress-policy.mjs` | STU-038; misconception identity | proposed; add same/different misconception tests. |
| `STU-041` | P1 | Learner progress model receives only bounded concept/misconception identifiers and boolean signals; no learner free text or PII enters the model. | `learner-progress-policy.mjs` | STU-037; privacy invariant | proposed; add forbidden-field tests. |
| `STU-042` | P2 | Progress summaries map to understandable learner-facing next steps and are announced accessibly without exposing internal IDs. | `learner-progress-policy.mjs; learning-studio.jsx` | STU-038; accessible feedback | proposed; add UI mapping tests. |
| `STU-043` | P2 | Revision intervals are presented as recommendations, not scheduled reminders; copy and tests make no claim that notifications are sent. | `learning-studio.jsx` | STU-036; revision guidance | proposed; verify UX wording and tests. |
| `STU-044` | P2 | Quiz completion and saved progress use a stable concept identity instead of per-question positional IDs when concept metadata is available. | `learning-studio.jsx; learner-progress-policy.mjs; quiz-bank-policy.mjs` | STU-037; quiz content schema | proposed; define concept metadata before implementation. |
| `STU-045` | P1 | Learning-memory GET/POST/DELETE return 401 when unauthenticated; tests verify each method's authentication boundary. | `api/learning-journey/route.js` | STU-046; auth boundary | proposed; add route handler tests with mocked Supabase. |
| `STU-046` | P1 | POST rejects save attempts when private memory consent is disabled and performs no insert. | `api/learning-journey/route.js` | STU-045; consent gate | proposed; add no-insert assertion. |
| `STU-047` | P1 | GET and DELETE are owner-scoped for both journey and quiz records; tests prove cross-user IDs cannot be read or deleted. | `api/learning-journey/route.js` | STU-045; ownership boundary | proposed; add cross-user route tests; no RLS/schema change. |
| `STU-048` | P1 | Request body byte limits are enforced for declared and streamed lengths; oversized payloads return 413 and malformed JSON returns 400. | `api/learning-journey/route.js` | STU-045; bounded request parser | proposed; add streaming reader tests. |
| `STU-049` | P2 | GET filters malformed stored journey/quiz records without breaking valid records in the same response. | `api/learning-journey/route.js; learning-memory.js; quiz-progress-memory.mjs` | STU-045; persisted-data parser | CI-tested in draft PR [#610](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/610), exact head `b9ae90b6ac50524d0759d9c267cfa12cd6d3b1b0`; Actions run `50015776018` passed full tests and production build; Preview/device verification pending. |
| `STU-050` | P2 | GET's 50-record limits are surfaced clearly and pagination or explicit truncation is tested before the UI implies full history. | `api/learning-journey/route.js; learning-studio.jsx` | STU-049; history contract | proposed; specify cursor or truncation behaviour. |
| `STU-051` | P1 | DELETE removes only the selected owned journey or quiz item and the UI updates both lists without removing the other type. | `api/learning-journey/route.js; learning-studio.jsx` | STU-047; delete semantics | proposed; add API/UI integration tests. |
| `STU-052` | P2 | Memory load/save/delete failures retain the learner's current lesson and provide retryable, non-misleading feedback. | `learning-studio.jsx` | STU-045..051; async UI state | proposed; add failure-path component tests. |
| `STU-053` | P1 | All profile, quiz, memory and lesson controls are reachable and operable by keyboard with visible focus and correct button semantics. | `learning-studio.jsx; learning-studio.css; animated-lesson.jsx` | STU-054; accessibility audit | proposed; run keyboard acceptance and add tests. |
| `STU-054` | P1 | Quiz progress and school progress expose correct accessible names, values and completion states to assistive technology. | `learning-studio.jsx; school-journey.jsx` | STU-053; semantic progress | proposed; add role/aria assertions. |
| `STU-055` | P2 | After moving to the next quiz question or showing completion feedback, focus remains predictable and does not strand keyboard or screen-reader users. | `learning-studio.jsx` | STU-053; focus management | proposed; add keyboard interaction test. |
| `STU-056` | P2 | Animated lessons respect reduced-motion preferences while preserving captions, narration, challenge content and completion flow. | `animated-lesson.jsx; learning-studio.css` | STU-053; motion accessibility | proposed; inspect existing motion handling then add tests. |
| `STU-057` | P1 | Interactive 3D lesson has a documented low-end/mobile quality tier with bounded geometry, particles and render cost. | `interactive-3d-world.jsx` | STU-058; performance budget | proposed; profile on mid-range Android before tuning. |
| `STU-058` | P2 | WebGL unavailable/context-loss paths show an accessible static or explanatory fallback and allow lesson completion without 3D. | `interactive-3d-world.jsx; learning-studio.jsx` | STU-057; renderer lifecycle | proposed; add mocked WebGL failure tests. |
| `STU-059` | P1 | Touch rotation and page scrolling coexist on mobile; gestures do not trap vertical scroll or require zoom controls to complete learning. | `interactive-3d-world.jsx; learning-studio.css` | STU-057; mobile gestures | proposed; test on Android viewport and device. |
| `STU-060` | P1 | Student Mode acceptance run covers sign-in, profile setup, all six learning modes, quiz, save/disable/delete memory, resume, keyboard and mid-range Android performance without changing protected layout/navigation. | `learn/page.jsx; learning-studio.jsx; animated-lesson.jsx; interactive-3d-world.jsx; api/learning-journey/route.js` | STU-001..059; release acceptance | proposed; authenticated desktop + Android evidence and founder sign-off required. |

## Workstream accounting

- Required Student Mode allocation: 60.
- Records in this inventory: 60.
- Proposed: 57.
- Implemented (draft PR, CI pending): 1 (`STU-033`).
- CI-tested: 2 (`STU-001`, `STU-002`; PR #638 exact-head Actions run #50132430734 passed).
- Preview-verified / device-verified / production-released: 0.
- These are 60 of the 500 planned records only. The remaining ten workstreams still require source/issue/PR reconciliation and 44 unique records each.
- Do not count any task as complete until its exact branch/PR/commit and acceptance evidence are recorded.


---

## V2 current-main reconciliation note

This V2 copy preserves the V1 workstream inventory and its original evidence baseline. The source inspection recorded in this file was performed against main at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`; it is not represented as a fresh line-by-line audit of current main at `89f7c4419ad531bb91e70c65b220a408fc8552d8`. V2 task status changes, current-main candidate heads and verification blockers are recorded in `docs/AAHANA_500_TASK_MASTER_LEDGER_V2_2026-12-19.md`. Historical V1 files remain unchanged.
