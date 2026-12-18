# Multilingual and voice — 44-task evidence-based workstream inventory

Date: 2026-12-17
Programme: Aahana 500-task successor, allocation from issue #564.
Baseline: `main` at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`.
Branch: `audit/500-task-reconciliation-20261217`.
Owner for all proposed work: Aahana engineering (individual owner assignment remains pending).

## Evidence inspected

- `src/lib/chat/language-guidance.mjs` and tests: script-aware text-language guidance that avoids assuming exact language from script.
- `speech-language.mjs` and tests: browser speech locale inference across Indian and international scripts.
- `speech-voice-selection.mjs` and tests: installed voice ranking by locale.
- `speech-session-gate.mjs` and tests: monotonic cancellation/restart session guard.
- `speech-utterance-chunks.mjs` and tests: bounded sentence/word chunking.
- `browser-speech-playback.mjs` and tests: injected browser speech adapter with real completion/error events.
- `src/app/assistant-workspace.jsx`: speech playback integration and controls.
- Student Mode language profile and route isolation must remain protected.

## Inventory

All 44 records are **proposed**. Existing helper tests are baseline evidence only; locale inference is not proof of natural speech quality on real devices.

| ID | Priority | Measurable acceptance criteria | Source paths | Dependencies / conflict key | Status, evidence, blocker and next action |
|---|---|---|---|---|---|
| `MV-001` | P1 | Speech language inference returns a valid BCP-47 locale for each supported script fixture and a validated device fallback otherwise. | `speech-language.mjs; speech-language.test.mjs` | MV-002; locale inference | proposed; expand representative script corpus. |
| `MV-002` | P1 | Mixed-script input selects a locale only when the dominant-script threshold is met; ties and short fragments use fallback deterministically. | `speech-language.mjs` | MV-001; dominance threshold | proposed; add boundary/tie fixtures. |
| `MV-003` | P2 | Kannada, Tamil, Telugu, Malayalam, Hindi, Bengali, Gujarati, Punjabi, Odia and Sinhala locale mappings remain distinct and tested. | `speech-language.mjs; speech-language.test.mjs` | MV-001; Indian language coverage | proposed; audit current mapping and add fixtures. |
| `MV-004` | P2 | Arabic-derived text distinguishes Urdu/Persian only on conservative distinctive-letter evidence; ambiguous Arabic remains Arabic fallback. | `speech-language.mjs` | MV-001; Arabic script ambiguity | proposed; add ambiguous and distinctive fixtures. |
| `MV-005` | P2 | Latin-script hints for Vietnamese, Spanish, German, French, Portuguese and Turkish do not overclassify ordinary English text. | `speech-language.mjs; speech-language.test.mjs` | MV-001; Latin locale heuristics | proposed; add false-positive fixtures. |
| `MV-006` | P2 | Speech locale fallback is validated and malformed device locales always resolve to `en-IN`. | `speech-language.mjs; speech-language.test.mjs` | MV-001; fallback | proposed; add BCP-47 edge tests. |
| `MV-007` | P1 | Text-language guidance recognizes the same supported script families while explicitly avoiding exact-language inference from script alone. | `language-guidance.mjs; language-guidance.test.mjs` | MV-008; text guidance | proposed; compare script coverage against speech inference. |
| `MV-008` | P1 | Short script fragments and mixed-language messages do not force a language switch when evidence is below the 25%/two-letter threshold. | `language-guidance.mjs` | MV-007; threshold | proposed; add threshold boundary cases. |
| `MV-009` | P2 | Script labels exposed by language guidance match its actual Unicode Script regex set and contain no unsupported labels. | `language-guidance.mjs; language-guidance.test.mjs` | MV-007; registry parity | proposed; add registry invariant test. |
| `MV-010` | P2 | Regional freshness/source-seeking language cues are tested independently from ordinary translation or general knowledge requests. | `chat/research-intent.mjs; chat/language-guidance.mjs` | MV-007; multilingual search intent | proposed; expand language-specific positive/negative prompts. |
| `MV-011` | P1 | Voice selection prefers exact regional locale before same-language fallback and never selects an unrelated voice. | `speech-voice-selection.mjs; speech-voice-selection.test.mjs` | MV-012; voice ranking | proposed; preserve existing tests and add malformed voice objects. |
| `MV-012` | P2 | Locale tags with underscores, casing and valid aliases normalize consistently; invalid tags return no voice without throwing. | `speech-voice-selection.mjs` | MV-011; locale normalization | proposed; add Intl canonicalization cases. |
| `MV-013` | P2 | Local/default voice preference is only a tie-breaker after locale match quality, with stable browser-order tie handling. | `speech-voice-selection.mjs` | MV-011; ranking policy | proposed; extend tie-break matrix. |
| `MV-014` | P1 | When no installed voice matches, playback uses the requested language tag without pretending a matched voice was selected. | `browser-speech-playback.mjs; browser-speech-playback.test.mjs` | MV-011; playback fallback | proposed; add no-match browser adapter test. |
| `MV-015` | P1 | Speech playback reports unavailable APIs, empty text, actual end, native error and synchronous speak failure as distinct outcomes. | `browser-speech-playback.mjs; browser-speech-playback.test.mjs` | MV-014; playback outcomes | proposed; complete error taxonomy tests. |
| `MV-016` | P1 | Playback promise settles exactly once even if browser emits duplicate end/error events or throws during startup. | `browser-speech-playback.mjs` | MV-015; promise settlement | proposed; add duplicate-event tests. |
| `MV-017` | P1 | Speech session gate invalidates every callback from prior sessions after cancel or restart. | `speech-session-gate.mjs; speech-session-gate.test.mjs` | MV-018; session identity | proposed; preserve existing monotonic gate tests. |
| `MV-018` | P1 | Late callbacks cannot change playback UI, restart stale speech or announce completion for a newer utterance. | `assistant-workspace.jsx; speech-session-gate.mjs` | MV-017; workspace integration | proposed; add component lifecycle tests. |
| `MV-019` | P2 | Long assistant replies split at sentence/word boundaries with no lost, duplicated or empty text chunks. | `speech-utterance-chunks.mjs; speech-utterance-chunks.test.mjs` | MV-020; chunking | proposed; extend punctuation and whitespace fixtures. |
| `MV-020` | P2 | Chunking respects configured max length for Unicode supplementary characters and pathological long tokens without splitting surrogate pairs. | `speech-utterance-chunks.mjs; speech-utterance-chunks.test.mjs` | MV-019; Unicode chunk boundaries | CI-tested in draft PR [#596](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/596), exact head `afca6a88587a1ad31d08955f2be4a681368d3755`; workflow run `50013228868` passed tests and production build; preview/device verification pending. |
| `MV-021` | P1 | Assistant workspace speaks the currently displayed assistant reply only; it never reads user messages, hidden content or stale stream fragments. | `assistant-workspace.jsx; browser-speech-playback.mjs` | MV-018; speech source selection | proposed; add workspace integration acceptance. |
| `MV-022` | P1 | Stop/cancel immediately stops the native speech engine and invalidates callbacks before a new playback session begins. | `assistant-workspace.jsx; speech-session-gate.mjs` | MV-017; cancellation | proposed; verify native cancel order and add tests. |
| `MV-023` | P2 | Speech playback can pause/resume without duplicating already-spoken chunks or skipping the next chunk. | `assistant-workspace.jsx; speech-utterance-chunks.mjs` | MV-019; chunk queue | proposed; inspect current controls and add queue-state tests. |
| `MV-024` | P2 | Speech playback preserves punctuation, paragraph transitions and numerals sufficiently for natural narration without changing visible answer text. | `speech-utterance-chunks.mjs; assistant-workspace.jsx` | MV-019; speech formatting | proposed; create representative spoken-text fixtures. |
| `MV-025` | P1 | Speech controls expose accurate speaking/paused/stopped/error states to screen readers and keyboard users. | `assistant-workspace.jsx` | MV-021; accessibility | proposed; add aria and keyboard acceptance. |
| `MV-026` | P2 | Mobile browser voice lists that load asynchronously are refreshed safely; no unsupported assumption that getVoices is populated on first call. | `browser-speech-playback.mjs; assistant-workspace.jsx` | MV-014; async voice registry | proposed; inspect event lifecycle and add simulated delayed-voice tests. |
| `MV-027` | P2 | Voice selection remains stable for code-switched Kannada-English and Hindi-English responses, following the dominant spoken language without abrupt per-word changes. | `speech-language.mjs; speech-voice-selection.mjs` | MV-002; mixed-language policy | proposed; add code-switch fixtures and manual device review. |
| `MV-028` | P2 | Punctuation-only, emoji-only and numeric-only messages use a safe fallback locale and do not crash speech inference. | `speech-language.mjs; browser-speech-playback.mjs` | MV-001; non-letter input | proposed; add edge-case tests. |
| `MV-029` | P1 | All text and speech language helpers agree on supported script labels where their purposes overlap, while documenting intentional differences. | `language-guidance.mjs; speech-language.mjs` | MV-007; MV-001; language registry | proposed; generate a cross-module parity test. |
| `MV-030` | P2 | New script support is added only with representative language fixtures and explicit shared-script ambiguity notes. | `speech-language.mjs; language-guidance.mjs` | MV-029; script expansion policy | proposed; create reviewed additions checklist. |
| `MV-031` | P1 | The chat route applies text-language guidance once per user turn and does not infer a language from assistant output or attachment OCR text. | `api/chat/route.js; language-guidance.mjs` | MV-007; prompt boundary | proposed; add route-level prompt assembly tests. |
| `MV-032` | P1 | Student Mode's chosen learning language is preserved through profile, prompt, lesson and quiz flows without leaking Core Assistant prompt guidance. | `learning-profile.js; learning-studio.jsx; api/chat/route.js` | MV-031; Student Mode isolation | proposed; add end-to-end language persistence tests. |
| `MV-033` | P2 | Learning profile language accepts supported names/locale aliases consistently and safely handles unsupported or overlong values. | `learning-profile.js; learning-profile.test.js` | MV-032; profile language | proposed; align profile and speech locale mapping. |
| `MV-034` | P2 | Speech output can use the learner's selected language when available, with transparent fallback when the device has no matching voice. | `learning-studio.jsx; assistant-workspace.jsx; speech-voice-selection.mjs` | MV-032; voice integration | proposed; implement only after UX contract review. |
| `MV-035` | P1 | Voice playback is not started automatically for sensitive or unexpected contexts; explicit user action is required for each new reply. | `assistant-workspace.jsx; browser-speech-playback.mjs` | MV-021; consent and activation | proposed; verify gesture gating and add tests. |
| `MV-036` | P2 | Voice playback respects reduced-motion/assistive settings and does not block normal scrolling, navigation or text access. | `assistant-workspace.jsx; speech-session-gate.mjs` | MV-025; accessibility | proposed; add mobile accessibility review. |
| `MV-037` | P2 | Multilingual test corpus includes colloquial requests, transliteration, code-switching, short fragments and regional variants across Indian languages. | `language-guidance.test.mjs; speech-language.test.mjs; speech-voice-selection.test.mjs` | MV-001..036; evaluation corpus | proposed; build reviewed fixture corpus. |
| `MV-038` | P2 | Human-rated language-following evaluation scores language fidelity, script preservation, translation quality and ambiguity handling separately. | `language-guidance.mjs; api/chat/route.js` | MV-037; quality evaluation | proposed; define rubric and baseline dataset. |
| `MV-039` | P2 | Speech intelligibility and naturalness are evaluated on real device/browser combinations, not inferred from locale-selection unit tests. | `browser-speech-playback.mjs; assistant-workspace.jsx` | MV-014..028; device evidence | proposed; record desktop and Android audio acceptance. |
| `MV-040` | P2 | Fallback behaviour is documented when browser speech synthesis is unavailable, voices are missing or autoplay is blocked. | `browser-speech-playback.mjs; assistant-workspace.jsx` | MV-015; fallback UX | proposed; verify visible text remains complete and actionable. |
| `MV-041` | P2 | Voice chunk queue handles cancellation between chunks and never continues speaking after the user navigates away. | `assistant-workspace.jsx; speech-session-gate.mjs; speech-utterance-chunks.mjs` | MV-017..024; lifecycle | proposed; add navigation/cancel acceptance tests. |
| `MV-042` | P2 | Speech errors are logged without exposing spoken private content, credentials or full user messages in diagnostics. | `assistant-workspace.jsx; browser-speech-playback.mjs` | MV-015; privacy-safe diagnostics | proposed; audit logging paths. |
| `MV-043` | P1 | Authenticated multilingual journey covers Kannada/English code-switch, Hindi, Tamil, Telugu, one international script, text response, voice selection, cancel/restart and fallback voice. | `assistant-workspace.jsx; src/lib/chat/*` | MV-001..042; end-to-end acceptance | proposed; desktop + Android evidence required. |
| `MV-044` | P1 | Multilingual and voice release gate requires exact-head CI, device/browser speech tests, no Student Mode regression and independent review. | `src/lib/chat/*; assistant-workspace.jsx; learning-studio.jsx` | MV-001..043; release acceptance | proposed; no production promotion until evidence is complete. |

## Workstream accounting

- Required Multilingual and voice allocation: 44.
- Records in this inventory: 44.
- Proposed: 43.
- CI-tested (draft PR): 1 (`MV-020`).
- Implemented-only / preview-verified / browser/device-verified / production-released: 0.
- Five remaining workstreams still require separate audits and 44 records each.


---

## V2 current-main reconciliation note

This V2 copy preserves the V1 workstream inventory and its original evidence baseline. The source inspection recorded in this file was performed against main at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`; it is not represented as a fresh line-by-line audit of current main at `89f7c4419ad531bb91e70c65b220a408fc8552d8`. V2 task status changes, current-main candidate heads and verification blockers are recorded in `docs/AAHANA_500_TASK_MASTER_LEDGER_V2_2026-12-19.md`. Historical V1 files remain unchanged.
