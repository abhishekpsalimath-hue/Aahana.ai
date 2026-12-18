# Assistance Experience — 44-task evidence-based workstream inventory

Date: 2026-12-17
Programme: Aahana 500-task successor, allocation from issue #564.
Baseline: `main` at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`.
Branch: `audit/500-task-reconciliation-20261217`.
Owner for all proposed work: Aahana engineering (individual owner assignment remains pending).

## Workstream write boundary

The current workstream registry marks Assistance Experience **read-only**, with no writable path prefixes. These 44 tasks are an evidence-based backlog only. They do not authorize autonomous or manual changes to protected UX without the required owner approval. Preserve the established shell, route structure, and Student Mode.

## Evidence inspected

- `src/app/page.jsx` and `src/app/layout.jsx`: request-bound authenticated home and metadata.
- `src/app/assistant-workspace.jsx`: five modes, composer, streaming response rendering, history/resume, attachments, voice and Universe integration.
- `src/app/astronaut-companion.jsx`: floating companion, viewport placement, gestures and quick starts.
- `src/app/globals.css`: shell, responsive layout, typography, controls and visual states.
- `src/lib/build/workstream-registry.mjs`: Assistance Experience is read-only with no writable prefixes.

## Inventory

All 44 records are **proposed**. The existence of current UI code is not proof of acceptance across devices or assistive technology.

| ID | Priority | Measurable acceptance criteria | Source paths | Dependencies / conflict key | Status, evidence, blocker and next action |
|---|---|---|---|---|---|
| `AE-001` | P1 | Home route binds to the incoming request, disables static reuse and redirects unauthenticated users to sign-in. | `app/page.jsx; app/layout.jsx` | AE-002; route auth shell | proposed; add server component route tests. |
| `AE-002` | P1 | Signed-in home receives only the authenticated user's safe display metadata and never exposes claims/token contents to client props. | `app/page.jsx; assistant-workspace.jsx` | AE-001; identity presentation | proposed; add prop-shape and privacy tests. |
| `AE-003` | P1 | App shell renders the same core navigation and workspace entry points across supported desktop/mobile widths without duplicate routes. | `assistant-workspace.jsx; globals.css` | AE-004; shell navigation | proposed; add route/component inventory and browser assertions. |
| `AE-004` | P2 | Navigation state clearly distinguishes current workspace, active mode and current conversation without relying on color alone. | `assistant-workspace.jsx; globals.css` | AE-003; state communication | proposed; add accessible active-state tests. |
| `AE-005` | P2 | Brand/title/description metadata remain consistent across root layout and home workspace; no stale page title is shown after navigation. | `app/layout.jsx; app/page.jsx` | AE-003; metadata | proposed; add metadata assertions. |
| `AE-006` | P1 | Loading, empty, error and signed-out shell states are visually distinct and each has one actionable next step. | `assistant-workspace.jsx; globals.css` | AE-001; state UX | proposed; map all async state branches and add component tests. |
| `AE-007` | P2 | Workspace preserves the established product shell and does not replace the current experience with a new layout during incremental improvements. | `assistant-workspace.jsx; globals.css` | AE-003; protected UX | proposed; capture baseline screenshots for regression comparison. |
| `AE-008` | P2 | The five Solve/Create/Write/Build/Improve modes have distinct selected states and clear descriptions while preserving existing mode IDs. | `assistant-workspace.jsx; globals.css` | AE-004; mode presentation | proposed; add mode selection and visual regression tests. |
| `AE-009` | P1 | Composer input remains usable while streaming and disables only actions that are unsafe for the current request state. | `assistant-workspace.jsx` | AE-010; composer state | proposed; add interaction-state tests. |
| `AE-010` | P1 | Enter/Shift+Enter behaviour, send button and disabled/loading states are consistent across desktop and mobile keyboards. | `assistant-workspace.jsx` | AE-009; keyboard behaviour | proposed; add keyboard interaction tests. |
| `AE-011` | P2 | Composer preserves the complete draft when a request fails or is cancelled and does not clear user text prematurely. | `assistant-workspace.jsx` | AE-009; draft persistence | proposed; add failure/cancel tests. |
| `AE-012` | P2 | Long prompts and pasted multiline content remain readable and scrollable without obscuring send/cancel controls. | `assistant-workspace.jsx; globals.css` | AE-009; responsive composer | proposed; add long-input browser test. |
| `AE-013` | P1 | Streaming assistant output renders incrementally without jumping scroll position or hiding the latest response from the user. | `assistant-workspace.jsx` | AE-014; stream presentation | proposed; add browser scroll acceptance. |
| `AE-014` | P2 | Auto-scroll follows new output only when the user is already near the bottom; manual scroll-up is respected. | `assistant-workspace.jsx` | AE-013; scroll policy | proposed; add scroll-position tests. |
| `AE-015` | P2 | Assistant message renderer safely handles supported inline Markdown links, emphasis and code without unsafe URL schemes. | `assistant-workspace.jsx` | AE-016; markdown renderer | proposed; add DOM/security tests. |
| `AE-016` | P2 | Long code blocks, URLs, tables and multilingual paragraphs wrap or scroll within the message container without horizontal page overflow. | `assistant-workspace.jsx; globals.css` | AE-015; content layout | proposed; add responsive rendering fixtures. |
| `AE-017` | P1 | Error messages distinguish authentication, quota, network/provider, attachment and persistence failures with accurate recovery guidance. | `assistant-workspace.jsx; api/chat/route.js` | AE-006; error presentation | proposed; map server error codes and add UI tests. |
| `AE-018` | P2 | Retrying a failed turn does not duplicate user messages, conversation entries or assistant responses. | `assistant-workspace.jsx; api/chat/route.js` | AE-017; retry UX | proposed; add multi-turn failure/retry acceptance. |
| `AE-019` | P2 | Conversation history loading, empty, error and populated states have consistent layout and accessible labels. | `assistant-workspace.jsx; api/conversations/route.js` | AE-020; history presentation | proposed; add component tests. |
| `AE-020` | P1 | Opening a previous conversation shows a loading indicator, prevents conflicting resume actions and restores the selected conversation state. | `assistant-workspace.jsx; api/conversations/[id]/route.js` | AE-019; resume UI | proposed; add rapid-click and failure tests. |
| `AE-021` | P2 | New conversation action clears only conversation-specific state and preserves global preferences explicitly intended to persist. | `assistant-workspace.jsx` | AE-020; reset semantics | proposed; inventory state fields and test reset matrix. |
| `AE-022` | P2 | Conversation title and message timestamps remain legible on small screens and long titles truncate without hiding controls. | `assistant-workspace.jsx; globals.css` | AE-019; history layout | proposed; add mobile visual assertions. |
| `AE-023` | P1 | Attachment picker exposes supported file types and size constraints before upload; unsupported files show actionable validation. | `assistant-workspace.jsx; build/source-file-policy.mjs` | AE-024; attachment UX | proposed; add picker and invalid-file tests. |
| `AE-024` | P1 | Selected attachments display filename/type/size and can be removed before send without losing the text prompt. | `assistant-workspace.jsx` | AE-023; attachment preview | proposed; add component interaction tests. |
| `AE-025` | P2 | Image reference preview and image-edit intent are clearly distinguished from ordinary file attachment and image-generation requests. | `assistant-workspace.jsx; creative/creative-intent.mjs` | AE-024; creative composer | proposed; add attached-image prompt matrix. |
| `AE-026` | P2 | Attachment upload progress, failure and retry states remain visible and do not falsely imply the file was saved or sent. | `assistant-workspace.jsx` | AE-024; upload lifecycle | proposed; add failure injection tests. |
| `AE-027` | P2 | Drag/drop and file picker paths enforce the same supported-file policy and never bypass server-side validation. | `assistant-workspace.jsx; build/source-file-policy.mjs` | AE-023; input parity | proposed; add browser drag/drop acceptance. |
| `AE-028` | P1 | Astronaut companion placement remains inside the visible viewport across mobile safe areas, orientation changes and virtual keyboard changes. | `astronaut-companion.jsx` | AE-029; responsive positioning | proposed; add viewport-resize device tests. |
| `AE-029` | P2 | Companion open/close panel does not cover composer, send/cancel controls or primary navigation on small screens. | `astronaut-companion.jsx; globals.css` | AE-028; overlay collision | proposed; record mobile screenshots and bounding-box checks. |
| `AE-030` | P2 | Companion animation gestures are bounded and do not trigger excessive render loops or continue when hidden/offscreen. | `astronaut-companion.jsx` | AE-031; animation lifecycle | proposed; inspect animation scheduling and add lifecycle tests. |
| `AE-031` | P2 | Companion respects reduced-motion preference and provides a static accessible representation without losing quick-start functionality. | `astronaut-companion.jsx; globals.css` | AE-030; motion accessibility | proposed; add reduced-motion test. |
| `AE-032` | P2 | Quick-start prompts populate the composer without submitting automatically or overwriting an existing user draft. | `astronaut-companion.jsx; assistant-workspace.jsx` | AE-009; quick-start handoff | proposed; add handoff interaction tests. |
| `AE-033` | P2 | Companion panel supports keyboard focus, escape-to-close and focus restoration to its trigger. | `astronaut-companion.jsx` | AE-029; keyboard accessibility | proposed; add keyboard/focus tests. |
| `AE-034` | P1 | Desktop workspace has no clipped sidebar, composer or message content at 1280×720, 1366×768 and 1920×1080. | `assistant-workspace.jsx; globals.css` | AE-003; desktop layout | proposed; add visual regression captures. |
| `AE-035` | P1 | Mobile workspace has no horizontal page overflow at 360, 390 and 430 CSS-pixel widths. | `assistant-workspace.jsx; globals.css` | AE-003; mobile layout | proposed; add viewport overflow assertions. |
| `AE-036` | P1 | Virtual keyboard open/close preserves composer visibility and scroll position on Android Chrome and iOS Safari. | `assistant-workspace.jsx; astronaut-companion.jsx` | AE-010; mobile keyboard | proposed; device acceptance required. |
| `AE-037` | P2 | Landscape orientation and split-screen widths retain usable navigation, composer and response controls. | `assistant-workspace.jsx; globals.css` | AE-034..036; adaptive layout | proposed; add tablet/landscape screenshots. |
| `AE-038` | P2 | Reduced-motion mode disables non-essential UI transitions while retaining feedback and state-change clarity. | `globals.css; assistant-workspace.jsx; astronaut-companion.jsx` | AE-031; motion policy | proposed; add prefers-reduced-motion visual tests. |
| `AE-039` | P1 | All actionable controls have accessible names, visible focus, sufficient target size and correct disabled semantics. | `assistant-workspace.jsx; astronaut-companion.jsx; globals.css` | AE-033; accessibility | proposed; run keyboard and axe-style audit. |
| `AE-040` | P1 | Color contrast for primary text, muted text, borders and selected states meets WCAG AA for normal text where applicable. | `globals.css; assistant-workspace.jsx` | AE-039; contrast audit | proposed; calculate and record contrast ratios. |
| `AE-041` | P2 | Screen-reader announcements for stream start, completion, cancellation and errors are concise and do not repeat every streamed token. | `assistant-workspace.jsx` | AE-013; live-region policy | proposed; add screen-reader acceptance. |
| `AE-042` | P2 | Workspace retains usable performance on mid-range Android with bounded animation work and no main-thread blocking during message rendering. | `assistant-workspace.jsx; astronaut-companion.jsx; globals.css` | AE-030; performance | proposed; profile device and record interaction latency. |
| `AE-043` | P1 | Assistance Experience regression suite covers sign-in shell, five modes, composer, streaming, history/resume, attachments, companion, keyboard and mobile breakpoints without changing protected UX. | `app/page.jsx; assistant-workspace.jsx; astronaut-companion.jsx; globals.css` | AE-001..042; regression suite | proposed; authenticated desktop + Android acceptance required. |
| `AE-044` | P1 | Assistance Experience workstream stays read-only in autonomous path policy until explicit owner-approved writable paths and review controls are added. | `workstream-registry.mjs; creative-task-review.mjs` | AE-043; autonomous path boundary | proposed; preserve read-only registry; founder approval required for policy expansion. |

## Workstream accounting

- Required Assistance Experience allocation: 44.
- Records in this inventory: 44.
- Proposed: 44.
- Assigned / implemented / CI-tested / preview-verified / browser/device-verified / production-released: 0.
- Three remaining workstreams still require separate audits and 44 records each.


---

## V2 current-main reconciliation note

This V2 copy preserves the V1 workstream inventory and its original evidence baseline. The source inspection recorded in this file was performed against main at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`; it is not represented as a fresh line-by-line audit of current main at `89f7c4419ad531bb91e70c65b220a408fc8552d8`. V2 task status changes, current-main candidate heads and verification blockers are recorded in `docs/AAHANA_500_TASK_MASTER_LEDGER_V2_2026-12-19.md`. Historical V1 files remain unchanged.
