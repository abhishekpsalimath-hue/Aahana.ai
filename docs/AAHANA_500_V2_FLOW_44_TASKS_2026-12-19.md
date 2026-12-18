# Aahana Flow — 44-task evidence-based workstream inventory

Date: 2026-12-17
Programme: Aahana 500-task successor, allocation from issue #564.
Baseline: `main` at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`.
Branch: `audit/500-task-reconciliation-20261217`.
Owner for all proposed work: Aahana engineering (individual owner assignment remains pending).

## Safety boundary

Flow remains **dry-run and review-request-only**. No live integrations, notifications, external writes, payment actions, messages, schema/RLS/Auth/grant changes, migrations or execution activation are authorized by this inventory. Any future execution capability needs a separate explicit approval and independent safety review.

## Evidence inspected

- `src/app/api/flow/workflows/route.js`, `runs/route.js`, `approvals/route.js`.
- `src/lib/flow/workflow-model.mjs`, `workflow-draft.mjs`, `workflow-planner.mjs`, `approval-decision.mjs`.
- `src/app/flow/flow-workspace.jsx` and `flow.module.css`.
- Existing tests: `server-validation.test.mjs`, `workflow-persistence-guard.test.mjs`, `workflow-draft.test.mjs`.
- Flow's current workspace only permits submission of review requests; saved workflow fingerprints gate dry-run and approval actions.

## Inventory

All 44 records are **proposed**. Existing unit/static tests are baseline evidence only.

| ID | Priority | Measurable acceptance criteria | Source paths | Dependencies / conflict key | Status, evidence, blocker and next action |
|---|---|---|---|---|---|
| `FL-001` | P1 | Workflow validator accepts only the exact top-level keys `id`, `name`, `steps` and rejects prototype-bearing/extra-key objects. | `flow/workflow-model.mjs` | FL-002; workflow schema | proposed; extend exact-key adversarial tests. |
| `FL-002` | P1 | Workflow step IDs are unique, bounded and match the approved identifier pattern; duplicate IDs are rejected. | `flow/workflow-model.mjs` | FL-001; step identity | proposed; add duplicate and boundary tests. |
| `FL-003` | P1 | Workflow has 1–30 steps and only supported trigger/action/approval step types. | `flow/workflow-model.mjs` | FL-001; step count/type | proposed; add boundary matrix. |
| `FL-004` | P1 | Each step accepts only its type-specific keys; unsupported operations and control characters fail validation. | `flow/workflow-model.mjs` | FL-003; operation allowlist | proposed; add per-type exact-key tests. |
| `FL-005` | P1 | Actions requiring human review always have an explicit approval step before any external action can be considered. | `flow/workflow-model.mjs; workflow-model.test.mjs` | FL-004; approval requirement | proposed; add order/absence tests. |
| `FL-006` | P2 | Workflow planner deterministically identifies supported enquiry, invoice, daily, inventory, onboarding and support intents with clear confidence/fallback behaviour. | `flow/workflow-planner.mjs` | FL-007; intent mapping | proposed; add positive/negative phrase matrix. |
| `FL-007` | P2 | Ambiguous or unsupported workflow requests produce a safe draft suggestion or clarification, never an executable workflow. | `flow/workflow-planner.mjs; flow/flow-workspace.jsx` | FL-006; ambiguity | proposed; add ambiguous prompt fixtures. |
| `FL-008` | P2 | Workflow templates have stable IDs, valid step definitions and no hidden external action side effects. | `flow/workflow-draft.mjs; workflow-draft.test.mjs` | FL-004; templates | proposed; add all-template schema test. |
| `FL-009` | P1 | Dry-run planner derives its result from the validated saved workflow definition, not client-supplied result snapshots. | `flow/workflow-model.mjs; api/flow/runs/route.js; server-validation.test.mjs` | FL-010; dry-run authority | proposed; existing static test baseline; add behaviour tests. |
| `FL-010` | P1 | Dry-run execution is deterministic and produces only a simulation plan/result; no connected action, notification, send, write or external call occurs. | `api/flow/runs/route.js; workflow-model.mjs` | FL-009; dry-run side-effect boundary | proposed; instrument all action handlers and assert zero external calls. |
| `FL-011` | P1 | Every run is bound to the exact saved workflow ID and revision; unsaved or stale client definitions are rejected. | `api/flow/runs/route.js; flow-workspace.jsx; workflow-persistence-guard.test.mjs` | FL-012; saved snapshot | proposed; add stale revision route tests. |
| `FL-012` | P1 | Run idempotency prevents duplicate persisted runs for the same owner/workflow revision/request key. | `api/flow/runs/route.js; migration 20261205203741_flow_dry_run_idempotency.sql` | FL-011; idempotency | proposed; add duplicate/replay DB test on isolated test DB. |
| `FL-013` | P1 | Workflow GET/POST are authenticated and every list/read/write query is scoped to the signed-in owner. | `api/flow/workflows/route.js` | FL-014; owner isolation | proposed; add cross-user route tests. |
| `FL-014` | P1 | Workflow create/update validates the complete definition and persists an immutable revision snapshot with revision increment semantics. | `api/flow/workflows/route.js; workflow-model.mjs` | FL-013; revision lifecycle | proposed; add revision concurrency tests. |
| `FL-015` | P1 | Workflow persistence rejects client-supplied owner IDs, foreign workflow IDs and malformed JSON before any database mutation. | `api/flow/workflows/route.js; http/bounded-json-request.mjs` | FL-013; request boundary | proposed; add malformed and spoofed-owner tests. |
| `FL-016` | P2 | Workflow list limit of 100 is explicit and UI does not imply complete history when more records exist. | `api/flow/workflows/route.js; flow-workspace.jsx` | FL-013; list cap | proposed; define pagination/truncation behaviour. |
| `FL-017` | P1 | Run history GET is authenticated and owner-scoped; a user cannot read another user's run snapshots or error summaries. | `api/flow/runs/route.js` | FL-018; run ownership | proposed; add cross-user tests. |
| `FL-018` | P1 | Run history persists a server-generated input snapshot, result snapshot, status and workflow revision; client cannot submit a fabricated result. | `api/flow/runs/route.js; server-validation.test.mjs` | FL-009; audit snapshot | proposed; expand snapshot integrity tests. |
| `FL-019` | P2 | Run history list limit of 200 is explicit and older run visibility is handled without claiming all history is loaded. | `api/flow/runs/route.js; flow-workspace.jsx` | FL-017; history cap | proposed; add pagination contract. |
| `FL-020` | P1 | Approval endpoint accepts only decision `submitted`; approve/reject/execute values are rejected from the current workspace. | `approval-decision.mjs; api/flow/approvals/route.js` | FL-021; review-only | proposed; extend forbidden-decision matrix. |
| `FL-021` | P1 | Approval submission is a review request only and cannot authorize a workflow run or external action by itself. | `api/flow/approvals/route.js; approval-decision.mjs` | FL-020; side-effect boundary | proposed; add no-execution assertions. |
| `FL-022` | P1 | Approval request binds exact saved workflow revision and rejects stale or unsaved workflow snapshots. | `api/flow/approvals/route.js; flow-workspace.jsx; workflow-persistence-guard.test.mjs` | FL-011; revision binding | proposed; add API-level stale approval tests. |
| `FL-023` | P1 | Approval history GET is authenticated, owner-scoped and returns only bounded decision metadata. | `api/flow/approvals/route.js` | FL-020; approval privacy | proposed; add ownership and output-shape tests. |
| `FL-024` | P2 | Approval note is bounded to 2,000 characters and control characters/empty malformed values are normalized or rejected consistently. | `approval-decision.mjs` | FL-020; note validation | proposed; add boundary and Unicode tests. |
| `FL-025` | P1 | Flow API request bodies use bounded JSON parsing and return safe 400/413 errors without partial persistence. | `api/flow/workflows/route.js; api/flow/runs/route.js; api/flow/approvals/route.js` | FL-015; bounded request | proposed; add route-level body limit tests. |
| `FL-026` | P1 | Flow workflow/run/approval data remains owner-isolated through database RLS and server-side query filters; tests cover both layers. | `api/flow/*/route.js; supabase/migrations/*flow*; flow/server-validation.test.mjs` | FL-013..023; data boundary | proposed; inspect deployed policy evidence read-only; no migration changes. |
| `FL-027` | P1 | Flow workspace labels every run as a dry run and clearly states that no external action has been executed. | `flow/flow-workspace.jsx; flow.module.css` | FL-010; user-facing semantics | proposed; add UI text/interaction assertions. |
| `FL-028` | P1 | Workflow editing remains local until explicit Save; unsaved changes cannot be submitted for dry run or approval. | `flow/flow-workspace.jsx; workflow-persistence-guard.test.mjs` | FL-011; local draft state | proposed; preserve exact saved fingerprint guard. |
| `FL-029` | P2 | Saving a new workflow revision invalidates old run retry/idempotency keys and approval fingerprints. | `flow/flow-workspace.jsx; workflow-persistence-guard.test.mjs` | FL-012; revision changes | proposed; add state transition tests. |
| `FL-030` | P2 | Workflow import/export validates schema and strips unknown or unsafe fields before rendering or saving. | `flow/workflow-model.mjs; flow/flow-workspace.jsx` | FL-001; import/export | proposed; add malformed export tests. |
| `FL-031` | P2 | Workflow canvas/list is keyboard navigable with accessible step names, type labels and clear focus order. | `flow/flow-workspace.jsx; flow.module.css` | FL-032; accessibility | proposed; keyboard acceptance. |
| `FL-032` | P2 | Workflow validation errors identify the invalid step and field without exposing raw database/provider errors. | `flow/flow-workspace.jsx; workflow-model.mjs` | FL-031; error feedback | proposed; add UI validation mapping tests. |
| `FL-033` | P2 | Flow run results distinguish succeeded simulation, blocked plan and persistence failure; no blocked plan is presented as successful execution. | `api/flow/runs/route.js; flow-workspace.jsx` | FL-009; status semantics | proposed; add status rendering matrix. |
| `FL-034` | P1 | Flow workspace remains unavailable to unauthenticated users and server route independently enforces auth even when UI is bypassed. | `app/flow/page.jsx; api/flow/*/route.js` | FL-013; route protection | proposed; add direct API tests. |
| `FL-035` | P2 | Flow workspace responsive layout preserves workflow editing, save and review-request controls at mobile widths. | `flow/flow-workspace.jsx; flow.module.css` | FL-027; mobile layout | proposed; add desktop/mobile screenshots. |
| `FL-036` | P1 | Flow records an append-only approval and run history sufficient to reconstruct who submitted a review request and which workflow revision it referenced. | `api/flow/approvals/route.js; api/flow/runs/route.js; flow migrations` | FL-018; auditability | proposed; verify audit persistence semantics. |
| `FL-037` | P1 | Flow persistence guards reject client attempts to set run status, result snapshot, approval outcome or execution mode outside server policy. | `api/flow/runs/route.js; api/flow/approvals/route.js` | FL-018; server authority | proposed; add malicious body tests. |
| `FL-038` | P2 | Planner templates preserve the mandatory human approval step when user requests sending, notifying or changing external records. | `flow/workflow-planner.mjs; workflow-draft.mjs; workflow-model.mjs` | FL-005; safety templates | proposed; add phrase-to-template tests. |
| `FL-039` | P2 | Unsupported connectors and unavailable integrations are clearly labelled as not connected; Flow never simulates a real connection as active. | `flow/flow-workspace.jsx; workflow-draft.mjs` | FL-007; connector truthfulness | proposed; audit UI labels and add tests. |
| `FL-040` | P1 | Dry-run execution can be repeated safely without duplicate audit records or inconsistent status for the same idempotency key. | `api/flow/runs/route.js; flow idempotency migration` | FL-012; idempotency replay | proposed; isolated DB concurrency tests. |
| `FL-041` | P2 | Workflow validation covers maximum label lengths, step operation constraints and malformed nested structures with deterministic errors. | `workflow-model.mjs; workflow-model.test.mjs` | FL-001..005; schema boundaries | proposed; extend property-based boundary suite. |
| `FL-042` | P2 | Flow workspace can reopen a saved workflow and reconstruct the exact saved revision without silently applying unsaved client state. | `flow/flow-workspace.jsx; api/flow/workflows/route.js` | FL-014; resume state | proposed; add browser reload acceptance. |
| `FL-043` | P1 | End-to-end Flow acceptance covers create/edit/save, dry-run, blocked plan, stale revision, review request, history, idempotent retry and proof of zero external effects. | `app/flow/*; api/flow/*; lib/flow/*` | FL-001..042; end-to-end safety | proposed; authenticated desktop/mobile evidence required. |
| `FL-044` | P1 | Flow release gate retains dry-run/review-request-only posture until a separate reviewed owner authorization explicitly approves any future external execution capability. | `app/flow/*; api/flow/*; flow migrations` | FL-001..043; release boundary | proposed; no external execution enabled or authorized. |

## Workstream accounting

- Required Aahana Flow allocation: 44.
- Records in this inventory: 44.
- Proposed: 44.
- Assigned / implemented / CI-tested / preview-verified / browser/device-verified / production-released: 0.
- Shield is the final remaining workstream.


---

## V2 current-main reconciliation note

This V2 copy preserves the V1 workstream inventory and its original evidence baseline. The source inspection recorded in this file was performed against main at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`; it is not represented as a fresh line-by-line audit of current main at `89f7c4419ad531bb91e70c65b220a408fc8552d8`. V2 task status changes, current-main candidate heads and verification blockers are recorded in `docs/AAHANA_500_TASK_MASTER_LEDGER_V2_2026-12-19.md`. Historical V1 files remain unchanged.
