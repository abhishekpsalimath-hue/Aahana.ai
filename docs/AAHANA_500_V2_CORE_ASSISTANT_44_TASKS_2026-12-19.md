# Core Assistant — 44-task evidence-based workstream inventory

Date: 2026-12-17
Programme: Aahana 500-task successor, allocation from issue #564.
Baseline: `main` at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`.
Branch: `audit/500-task-reconciliation-20261217`.
Owner for all proposed work: Aahana engineering (individual owner assignment remains pending).

## Evidence inspected

- `src/app/api/chat/route.js`: authenticated chat POST, request parsing, daily quota, prompt composition, provider stream, attachment validation, persistence and research intent.
- `src/app/assistant-workspace.jsx`: five modes, chat composer/rendering, attachments, conversation history/resume, speech playback.
- `src/lib/chat/ai-request-quota.mjs` and tests: fixed server-side daily quota RPC and fail-closed behaviour.
- `bounded-json.mjs`, `bounded-multipart.mjs` and tests: bounded request body readers.
- `sse-content-parser.mjs`, `stream-completion.mjs` and tests: provider stream parsing/finalization.
- `reply-persistence.mjs` and tests: UTF-16-safe bounded reply storage.
- `language-guidance.mjs` and tests: script-aware multilingual guidance.
- `knowledge-domain-guidance.mjs` and tests: humanities/arts/science depth; explicit Student Mode exclusion.
- `knowledge-evaluation-cases.mjs` and `knowledge-evaluation-scoring.mjs`: knowledge evaluation corpus and scoring.
- `research-intent.mjs`: freshness/source-seeking intent.
- Existing PR #576 proposes everyday-language intent guidance; it remains draft and must be reviewed/rebased before integration.
- Existing PRs #552/#477 and related stream candidates overlap on chat stream lifecycle; reconcile before any path-level changes.

## Inventory

All 44 records are **proposed**. Existing helper tests and open PRs are baseline evidence only; no proposed task is complete merely because related code exists.

| ID | Priority | Measurable acceptance criteria | Source paths | Dependencies / conflict key | Status, evidence, blocker and next action |
|---|---|---|---|---|---|
| `CA-001` | P1 | Unauthenticated chat POST returns 401 before quota, conversation, message or provider operations. | `api/chat/route.js; chat-route-persistence.test.mjs` | CA-002; auth boundary | proposed; add route-level mocked Supabase/provider test. |
| `CA-002` | P1 | Daily quota is reserved exactly once per accepted request and always uses the server fixed limit of 10. | `api/chat/route.js; ai-request-quota.mjs; ai-request-quota.test.mjs` | CA-001; quota reservation | proposed; existing helper tests are baseline; extend route call-count coverage. |
| `CA-003` | P1 | Quota RPC errors, throws and malformed responses fail closed with 503 and no conversation/message writes. | `ai-request-quota.mjs; ai-request-quota.test.mjs; api/chat/route.js` | CA-002; fail-closed quota | proposed; add route no-write assertions. |
| `CA-004` | P1 | Daily-limit exhaustion returns 429 with server-calculated usage and makes no provider request. | `ai-request-quota.mjs; api/chat/route.js` | CA-002; rate-limit boundary | proposed; add route/provider call-count test. |
| `CA-005` | P1 | JSON requests reject malformed, invalid UTF-8, bad Content-Length and oversized streamed bodies with documented 400/413 outcomes. | `bounded-json.mjs; bounded-json.test.mjs` | CA-006; body parser contract | proposed; extend malformed UTF-8 and missing-header cases. |
| `CA-006` | P1 | Multipart requests require a valid boundary and enforce actual streamed bytes even when Content-Length is absent or misleading. | `bounded-multipart.mjs; bounded-multipart.test.mjs` | CA-005; upload parser | proposed; add mismatched-length and cancel assertions. |
| `CA-007` | P1 | Prompt length is bounded at 8,000 characters and over-limit requests fail before provider execution. | `api/chat/route.js` | CA-005; prompt budget | proposed; add exact boundary and provider-not-called tests. |
| `CA-008` | P1 | Mode values are restricted to the five supported assistant modes; invalid values cannot select hidden or Student Mode prompt layers. | `api/chat/route.js; assistant-workspace.jsx` | CA-009; mode policy | proposed; add mode matrix and fallback tests. |
| `CA-009` | P1 | Student Mode (`learn`) remains isolated from Core Assistant-only knowledge/intent guidance and mode prompt additions. | `api/chat/route.js; knowledge-domain-guidance.mjs; knowledge-domain-guidance.test.mjs` | CA-008; protected prompt boundary | proposed; preserve existing isolation tests and add route-level assertion. |
| `CA-010` | P2 | Language guidance activates only for substantial non-Latin script input and never claims an exact language from script alone. | `language-guidance.mjs; language-guidance.test.mjs` | CA-011; language detection | proposed; add adversarial mixed-script fixtures. |
| `CA-011` | P2 | Short fragments, transliteration, code snippets and mixed-script messages do not cause inappropriate language switching. | `language-guidance.mjs; language-guidance.test.mjs` | CA-010; script thresholds | proposed; add threshold and code-mixed cases. |
| `CA-012` | P2 | All supported script labels are tested against representative user text, including Kannada and other Indian scripts. | `language-guidance.mjs; language-guidance.test.mjs` | CA-010; script coverage | proposed; maintain reviewed fixture corpus. |
| `CA-013` | P2 | Language guidance is passed into the prompt once and does not duplicate or conflict with user-requested output language. | `api/chat/route.js; language-guidance.mjs` | CA-010; prompt composition | proposed; inspect current prompt assembly and add route tests. |
| `CA-014` | P1 | Every ordinary assistant mode receives the knowledge-depth layer while `learn` receives none. | `knowledge-domain-guidance.mjs; knowledge-domain-guidance.test.mjs; api/chat/route.js` | CA-009; knowledge layer | proposed; preserve current unit tests and verify exact route composition. |
| `CA-015` | P2 | Knowledge coverage includes humanities, arts, sciences and interdisciplinary reasoning with evidence/uncertainty guidance. | `knowledge-domain-guidance.mjs; knowledge-evaluation-cases.mjs` | CA-016; knowledge scope | proposed; reconcile cases with actual guidance. |
| `CA-016` | P2 | Knowledge evaluation cases have unique stable IDs, domain labels, coverage criteria and critical failure tags. | `knowledge-evaluation-cases.mjs; knowledge-evaluation-cases.test.mjs` | CA-015; evaluation corpus | proposed; add corpus invariant tests. |
| `CA-017` | P2 | Evaluation scoring rejects unknown cases, invalid dimensions, duplicate critical tags and malformed model identifiers. | `knowledge-evaluation-scoring.mjs; knowledge-evaluation-scoring.test.mjs` | CA-016; scoring schema | proposed; add boundary tests for all dimensions. |
| `CA-018` | P2 | Model comparison reports per-domain and aggregate results without hiding critical failures behind averages. | `knowledge-evaluation-scoring.mjs; knowledge-evaluation-scoring.test.mjs` | CA-017; evaluation report | proposed; add synthetic counterexample fixtures. |
| `CA-019` | P1 | Everyday-language intent understanding is integrated only after its separate PR is rebased, reviewed and verified; no duplicate prompt layers are added. | `api/chat/route.js; PR #576` | CA-020; intent layer integration | proposed; PR #576 currently draft with exact-head CI/Preview but no acceptance. |
| `CA-020` | P1 | Intent guidance distinguishes direct asks, continuation, correction, comparison, transformation, and implicit references using a reviewed evaluation set. | `intent-understanding-guidance.mjs (PR #576); api/chat/route.js` | CA-019; intent classification | proposed; review PR #576 and extend corpus only after dedupe. |
| `CA-021` | P1 | Continuation requests preserve the active task context and do not restart or replace the user's existing work. | `api/chat/route.js; assistant-workspace.jsx; intent-understanding-guidance.mjs (PR #576)` | CA-020; context continuity | proposed; add multi-turn acceptance cases. |
| `CA-022` | P1 | Short imperative prompts and colloquial English are interpreted against the active conversation without inventing missing inputs. | `intent-understanding-guidance.mjs (PR #576); api/chat/route.js` | CA-020; ambiguity handling | proposed; test concise prompts and missing-data behaviour. |
| `CA-023` | P2 | Intent evaluation includes multilingual and code-switched prompts, with no unsupported claim of model accuracy from synthetic-only tests. | `intent-understanding-guidance.mjs (PR #576); language-guidance.mjs` | CA-020; multilingual evaluation | proposed; define human-rated evaluation corpus. |
| `CA-024` | P1 | SSE parser handles fragmented events, CR/LF/CRLF boundaries, multi-line data, comments and `[DONE]` without dropping valid deltas. | `sse-content-parser.mjs; sse-content-parser.test.mjs` | CA-025; SSE parser | CI-tested in draft PR [#605](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/605), exact head `bcb789caa97a6ef075bcb38601a8297c6edbb8bc`; Actions run `50015133137` passed full tests and production build; Preview/device verification pending. |
| `CA-025` | P1 | Oversized SSE event closes parser safely and subsequent pushes fail deterministically without unbounded buffer growth. | `sse-content-parser.mjs; sse-content-parser.test.mjs` | CA-024; event bound | proposed; add limit boundary and post-close tests. |
| `CA-026` | P1 | Provider stream completion persists only non-empty replies and closes exactly once even when persistence or diagnostics fail. | `stream-completion.mjs; stream-completion.test.mjs; api/chat/route.js` | CA-027; stream finalization | proposed; existing helper tests baseline; add route integration assertions. |
| `CA-027` | P1 | Client cancellation aborts upstream work promptly and does not persist a partial assistant response as a completed answer. | `api/chat/route.js; assistant-workspace.jsx; chat-route-persistence.test.mjs` | CA-026; cancellation lifecycle | proposed; reconcile overlapping stale PRs #552/#477 before touching stream paths. |
| `CA-028` | P1 | Assistant reply persistence respects the 64,000 UTF-16 unit limit and never stores an unpaired surrogate. | `reply-persistence.mjs; reply-persistence.test.mjs; api/chat/route.js` | CA-026; reply storage | proposed; existing helper tests baseline; add route integration. |
| `CA-029` | P1 | Conversation update failures are surfaced and newly created conversation cleanup is scoped to the authenticated owner. | `api/chat/route.js; chat-route-persistence.test.mjs` | CA-001; conversation persistence | proposed; existing static tests baseline; add behaviour-level tests. |
| `CA-030` | P1 | User message and assistant reply persistence are atomic from the user's perspective; failures never report a successful saved turn when writes failed. | `api/chat/route.js; chat-route-persistence.test.mjs` | CA-029; message lifecycle | proposed; map each write/error branch and add integration fixtures. |
| `CA-031` | P2 | Conversation history loads only the signed-in user's records and filters by the intended mode in the client. | `api/conversations/route.js; assistant-workspace.jsx` | CA-029; history ownership | proposed; inspect endpoint ownership and add integration tests. |
| `CA-032` | P2 | Resume restores the correct conversation and active mode without accepting malformed or foreign conversation identifiers. | `api/conversations/[id]/route.js; assistant-workspace.jsx` | CA-031; resume lifecycle | proposed; add authenticated resume tests. |
| `CA-033` | P2 | Conversation title and preview derive from bounded persisted content and remain correct for empty/long/multilingual turns. | `api/chat/route.js; api/conversations/route.js` | CA-030; metadata | proposed; add title/preview fixtures. |
| `CA-034` | P1 | Reference images are validated by MIME signature and dimensions before provider calls; invalid images fail without spending. | `api/chat/route.js; creative/image-provider.mjs; creative/image-generation.mjs` | CA-006; attachment boundary | proposed; inspect existing image checks and add route-level no-provider tests. |
| `CA-035` | P1 | Image enhancement, generation and video requests are routed to the correct workflow based on attached files and explicit intent. | `assistant-workspace.jsx; creative/creative-intent.mjs; api/chat/route.js` | CA-034; creative routing | proposed; reconcile merged enhancement fix and open creative PRs. |
| `CA-036` | P2 | File attachments preserve filename, MIME type, size and ownership constraints through upload-to-chat handoff. | `assistant-workspace.jsx; creative/reference-image-file.mjs; build/source-file-policy.mjs; api/chat/route.js` | CA-034; attachment metadata | proposed; add upload handoff integration tests. |
| `CA-037` | P2 | Web research intent triggers only for current/fresh/source-seeking requests and does not trigger on ordinary timeless questions. | `research-intent.mjs; api/chat/route.js` | CA-038; research classifier | proposed; add positive/negative prompt matrix. |
| `CA-038` | P2 | Regional freshness expressions and non-English source-seeking requests are recognized without false positives from quoted text. | `research-intent.mjs` | CA-037; multilingual research intent | proposed; expand reviewed fixtures. |
| `CA-039` | P2 | Research topic extraction preserves the actual named subject and rejects empty, generic or overly broad extracted topics. | `research-intent.mjs; api/chat/route.js` | CA-037; topic extraction | proposed; add adversarial extraction tests. |
| `CA-040` | P2 | Inline Markdown rendering safely handles links, code, emphasis and malformed delimiters without creating unsafe destinations. | `assistant-workspace.jsx` | CA-041; renderer safety | proposed; inspect renderer and add component/security tests. |
| `CA-041` | P2 | Assistant response rendering handles long messages, Unicode, code blocks and streaming updates without layout overflow or dropped text. | `assistant-workspace.jsx; safe-text-boundaries.mjs` | CA-040; rendering lifecycle | proposed; add browser acceptance cases. |
| `CA-042` | P2 | Voice playback can be stopped/restarted without overlapping sessions or speaking stale content. | `assistant-workspace.jsx; browser-speech-playback.mjs; speech-session-gate.mjs` | CA-043; voice lifecycle | proposed; reconcile existing speech helper tests and add workspace integration. |
| `CA-043` | P2 | Speech language and voice selection remain stable for mixed scripts and short fragments; no abrupt locale switching occurs. | `speech-language.mjs; speech-voice-selection.mjs; speech-session-gate.mjs` | CA-042; voice selection | proposed; add code-switch and cancellation cases. |
| `CA-044` | P1 | Core Assistant release acceptance covers all five modes, text and image attachment, quota denial, provider failure, streaming/cancel, history/resume, voice, multilingual prompts and Student Mode isolation. | `api/chat/route.js; assistant-workspace.jsx; src/lib/chat/*` | CA-001..043; release acceptance | proposed; authenticated desktop + Android evidence and independent review required. |

## Workstream accounting

- Required Core Assistant allocation: 44.
- Records in this inventory: 44.
- Proposed: 43.
- CI-tested: 1 (`CA-024`).
- Implemented-only / preview-verified / browser/device-verified / production-released: 0.
- The remaining nine workstreams still require source/issue/PR reconciliation and 44 unique records each (Student Mode already has its separate 60-record inventory).


---

## V2 current-main reconciliation note

This V2 copy preserves the V1 workstream inventory and its original evidence baseline. The source inspection recorded in this file was performed against main at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`; it is not represented as a fresh line-by-line audit of current main at `89f7c4419ad531bb91e70c65b220a408fc8552d8`. V2 task status changes, current-main candidate heads and verification blockers are recorded in `docs/AAHANA_500_TASK_MASTER_LEDGER_V2_2026-12-19.md`. Historical V1 files remain unchanged.
