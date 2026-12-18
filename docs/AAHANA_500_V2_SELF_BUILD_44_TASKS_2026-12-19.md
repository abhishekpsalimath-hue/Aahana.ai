# Aahana self-build — 44-task evidence-based workstream inventory

Date: 2026-12-17
Programme: Aahana 500-task successor, allocation from issue #564.
Baseline: `main` at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`.
Branch: `audit/500-task-reconciliation-20261217`.
Owner for all proposed work: Aahana engineering (individual owner assignment remains pending).

## Non-negotiable activation boundary

The self-build worker remains **disabled**. This inventory does not authorize production schema/RLS/Auth/grant changes, migrations, credential changes, paid calls, external side effects, worker activation, merging or deployment. Flow remains dry-run/review-request-only; Shield remains evidence/review-only; Student Mode stays read-only to autonomous draft changes. The legacy global claim RPC must not be used.

## Evidence inspected

- Agent routes: task enqueue/list, owner decision, private worker and owner-only readiness.
- Build routes: preview, project execution and status.
- Core policy: worker engine, owner-approved build plan, owner-requested task, scheduler, sandbox, preview, orchestration policy/repository, Supabase queue adapter, task handler registry and workstream registry.
- Activation runbook and production queue integration contract.
- Existing tests cover worker authorization, task policy, sandbox, orchestration, approvals and readiness. Production v2 queue compatibility and activation gates remain unverified.

## Inventory

All 44 records are **proposed**. The existence of worker/queue code is not evidence that the worker is active or safe to activate.

| ID | Priority | Measurable acceptance criteria | Source paths | Dependencies / conflict key | Status, evidence, blocker and next action |
|---|---|---|---|---|---|
| `SB-001` | P1 | Worker route returns 503 unless explicit enablement and all required private credentials are configured; default remains disabled. | `api/agent/worker/route.js; aahana-worker-engine.mjs` | SB-002; worker gate | proposed; add default-disabled route tests. |
| `SB-002` | P1 | Bearer authorization rejects missing, malformed, short, wrong and timing-mismatched secrets without leaking comparison details. | `aahana-worker-engine.mjs; aahana-worker-engine.test.mjs` | SB-001; token verification | proposed; extend constant-time auth cases. |
| `SB-003` | P1 | Worker owner identity is verified from authenticated server-side session/owner configuration and never accepted from task payload. | `api/agent/worker/route.js; api/agent/tasks/route.js; aahana-worker-engine.mjs` | SB-001; trusted identity | proposed; add spoofed-owner route tests. |
| `SB-004` | P1 | Worker execution remains disabled until trusted identity, durable queue/lease, sandbox, approval, audit and trigger gates are all independently true. | `aahana-readiness-status.mjs; aahana-readiness-status.test.mjs; aahana-worker-engine.mjs` | SB-001..003; activation gate | proposed; add conjunctive gate matrix; no activation. |
| `SB-005` | P1 | Readiness endpoint is private, owner-only, no-store and exposes no credential values or sensitive task payloads. | `api/agent/status/route.js; aahana-readiness-status.mjs` | SB-003; status privacy | proposed; add unauthorized/foreign-owner response tests. |
| `SB-006` | P2 | Readiness output distinguishes code presence, configuration, migration state, worker activation and verified runtime evidence. | `aahana-readiness-status.mjs; autonomous-progress-report.mjs` | SB-005; evidence semantics | proposed; audit labels and add status matrix. |
| `SB-007` | P1 | Worker cycle claims at most one task per cycle and never exceeds the configured five-minute lease bound. | `aahana-worker-engine.mjs; aahana-worker-engine.test.mjs` | SB-008; lease | proposed; extend cycle-bound tests. |
| `SB-008` | P1 | Worker refuses unsupported task titles/handlers and unknown actions fail closed without executing arbitrary code. | `aahana-worker-engine.mjs; task-handler-registry.mjs` | SB-007; handler allowlist | proposed; add unknown-handler tests. |
| `SB-009` | P1 | Worker validates task IDs, owner IDs and lease timestamps before any handler executes. | `aahana-worker-engine.mjs` | SB-007; input validation | proposed; add malformed identity/time tests. |
| `SB-010` | P1 | Task claim/lease renewal/recovery is owner-scoped, atomic and fenced by revision; legacy global claim RPC is never invoked. | `supabase-agent-task-adapter.mjs; multi-workstream-orchestration-repository.mjs; production-agent-queue-integration.md` | SB-011; durable queue | proposed; v2 database contract remains unverified; no migration/worker activation. |
| `SB-011` | P1 | Expired leases recover safely without allowing a stale worker to overwrite a newer revision or owner decision. | `multi-workstream-orchestration-repository.mjs; multi-workstream-orchestration-policy.mjs` | SB-010; lease recovery | proposed; add concurrency/fencing tests against approved v2 adapter contract. |
| `SB-012` | P1 | Task idempotency keys prevent duplicate enqueue/execution across retry and replay paths. | `supabase-agent-task-adapter.mjs; multi-workstream-orchestration-policy.mjs` | SB-010; idempotency | proposed; add duplicate request/concurrency tests. |
| `SB-013` | P1 | Task state transitions follow the canonical state machine and reject illegal/skipped transitions. | `multi-workstream-orchestration-policy.mjs; multi-workstream-orchestration-repository.mjs` | SB-010; lifecycle | proposed; add exhaustive transition matrix. |
| `SB-014` | P1 | Every task state change produces an append-only audit event with stable owner/task identity and revision. | `multi-workstream-orchestration-repository.mjs; autonomous-progress-report.mjs` | SB-013; audit trail | proposed; verify persistence adapter event semantics; no schema change. |
| `SB-015` | P1 | Evidence references accept only approved opaque schemes and bounded safe resource identifiers; raw arbitrary URLs are rejected. | `multi-workstream-orchestration-policy.mjs; agent/tasks/[taskId]/decision/route.js` | SB-014; evidence trust | proposed; add scheme/path traversal tests. |
| `SB-016` | P1 | Owner approval binds exact task ID, owner ID, base SHA, changed paths, test plan and diff hash; any changed input invalidates approval. | `owner-approved-build-plan.mjs; owner-approved-build-plan.test.mjs` | SB-017; approval binding | proposed; expand exact-field and hash mutation tests. |
| `SB-017` | P1 | Approval decision endpoint accepts only authenticated owner decisions and rejects expired, replayed or foreign-task approvals. | `api/agent/tasks/[taskId]/decision/route.js; owner-task-decision-route.test.mjs` | SB-016; approval route | proposed; add route-level replay/ownership tests. |
| `SB-018` | P1 | Owner-requested tasks validate exact allowed keys, registered workstream, bounded action scope and idempotency key. | `owner-requested-task.mjs; owner-requested-task.test.mjs` | SB-013; task creation | proposed; add unknown-key and scope matrix. |
| `SB-019` | P2 | Workstream registry path permissions are explicit, non-overlapping where required and Student Mode remains read-only. | `workstream-registry.mjs; workstream-registry.test.mjs` | SB-020; path policy | proposed; add path-boundary and protected Student Mode tests. |
| `SB-020` | P1 | Files/Documents and Multilingual/Voice remain read-only until their own path/handler/approval gates are reviewed. | `workstream-registry.mjs; self-build-scheduler-policy.mjs` | SB-019; capability allowlist | proposed; add registry action-scope tests. |
| `SB-021` | P1 | Autonomous scheduler accepts only known signal sources, unique idempotency keys and registered draft-change workstreams. | `self-build-scheduler-policy.mjs; self-build-scheduler-policy.test.mjs` | SB-018; scheduler policy | proposed; add unknown-source and duplicate-key tests. |
| `SB-022` | P1 | Scheduler enforces minimum 30-minute interval, maximum 100 signals and one task per cycle. | `self-build-scheduler-policy.mjs` | SB-021; rate bound | proposed; add exact boundary tests. |
| `SB-023` | P1 | Scheduler never schedules Student Mode writes and cannot override read-only workstream scopes. | `self-build-scheduler-policy.mjs; workstream-registry.mjs` | SB-019; protected stream | proposed; add explicit Student Mode rejection tests. |
| `SB-024` | P2 | Daily backlog generation creates proposals only, with bounded output and no implicit assignment or worker trigger. | `daily-autonomous-backlog.mjs; daily-autonomous-backlog.test.mjs` | SB-021; proposal generation | proposed; test proposal-only semantics. |
| `SB-025` | P2 | Daily work batch respects configured workstream, conflict keys, task caps and source signal provenance. | `daily-autonomous-work-batch.mjs; daily-autonomous-work-batch.test.mjs` | SB-024; batch planner | proposed; add conflict-key tests. |
| `SB-026` | P1 | Creative task proposals are restricted to approved writable paths and remain review proposals, not code execution authority. | `creative-build-task-proposals.mjs; creative-build-task-proposals.test.mjs` | SB-019; creative proposal policy | proposed; preserve allowlist and add path escape tests. |
| `SB-027` | P1 | Creative task review validates proposal completeness, target-path conflicts and reviewer decision before any draft write. | `creative-task-review.mjs; creative-task-review.test.mjs` | SB-026; proposal review | proposed; add duplicate/conflicting path tests. |
| `SB-028` | P1 | Sandbox rejects absolute paths, traversal, blocked directories, environment/credential files and unsupported executables. | `sandbox-policy.mjs; sandbox-policy.test.mjs` | SB-029; sandbox isolation | proposed; extend adversarial path/command corpus. |
| `SB-029` | P1 | Sandbox enforces file count, per-file/total byte limits, argument bounds and command timeout before execution. | `sandbox-policy.mjs` | SB-028; resource limits | proposed; add exact boundary matrix. |
| `SB-030` | P1 | Sandbox package install runs with scripts disabled and restricted npm command set; arbitrary shell commands cannot be invoked. | `api/build/preview/route.js; sandbox-policy.mjs` | SB-028; command allowlist | proposed; add route-level command injection tests. |
| `SB-031` | P1 | Build preview is owner-scoped, private and no-store; source files are validated before sandbox creation. | `api/build/preview/route.js; source-file-policy.mjs` | SB-030; preview boundary | proposed; add no-sandbox-on-invalid-input tests. |
| `SB-032` | P1 | Build preview creation and cleanup are deterministic; failed setup discards sandbox and does not persist a false READY state. | `api/build/preview/route.js; preview-policy.mjs` | SB-031; sandbox lifecycle | proposed; add failure injection tests. |
| `SB-033` | P1 | Build execution requires explicit feature flag, authenticated owner and quota approval before sandbox/provider work. | `api/build/project/route.js; build-engine.mjs` | SB-031; execution gate | proposed; add no-execution gate-order tests. |
| `SB-034` | P1 | Build engine validates every changed file against allowed source paths and records exact diff/test outputs before owner review. | `build-engine.mjs; source-file-policy.mjs; owner-approved-build-plan.mjs` | SB-033; build artifact | proposed; add changed-path and diff evidence tests. |
| `SB-035` | P1 | Owner-approved build plan rejects extra permissions, excess files/diff size/tests and invalid base commit hashes. | `owner-approved-build-plan.mjs` | SB-016; plan schema | proposed; add all bound and exact-key tests. |
| `SB-036` | P1 | Preview policy supports only known Next.js/Vite dev commands and rejects manifests with unsafe/missing scripts. | `preview-policy.mjs; sandbox-policy.mjs` | SB-030; preview command | proposed; add manifest adversarial tests. |
| `SB-037` | P2 | Progress reports distinguish proposed, assigned, implemented, tested, previewed, device-verified and released states without inflating counts. | `autonomous-progress-report.mjs; autonomous-progress-report.test.mjs` | SB-014; evidence accounting | proposed; add status-state reconciliation tests. |
| `SB-038` | P2 | 50-task historical ledgers are preserved and versioned successor ledgers do not overwrite or silently migrate prior IDs. | `aahana-50-ledger.test.mjs; docs/AAHANA_50_ISOLATED_DAILY_ASSIGNMENTS_2026-12-10.md` | SB-037; ledger history | proposed; reconcile test contract with 500-task successor. |
| `SB-039` | P2 | Multi-workstream orchestration supports exact 500 task records, unique IDs, bounded evidence, dependency/conflict metadata and valid transitions. | `multi-workstream-orchestration-policy.mjs; multi-workstream-orchestration-repository.mjs` | SB-013; 500-task contract | proposed; add whole-programme uniqueness/aggregation tests. |
| `SB-040` | P1 | Concurrency tests prove atomic claim, no duplicate ownership, lease expiry recovery and stale revision rejection under parallel workers. | `supabase/tests/aahana-orchestration-v2-concurrency.sh; supabase/tests/aahana-orchestration-v2-lifecycle.sql` | SB-010..014; concurrency proof | proposed; run only against isolated test database; no production migration. |
| `SB-041` | P1 | Production queue migration readiness is reviewed against deployed schema/RPC definitions before any v2 adapter call is enabled. | `docs/architecture/aahana-autonomous-self-development-activation-runbook.md; supabase-agent-task-adapter.mjs` | SB-010; schema compatibility | proposed; obtain read-only production schema evidence and independent review. |
| `SB-042` | P1 | Worker trigger source is authenticated, owner-approved, rate-limited and auditable; public unauthenticated triggers are impossible. | `api/agent/worker/route.js; aahana-worker-engine.mjs` | SB-001..004; trigger security | proposed; add negative route tests; keep disabled. |
| `SB-043` | P1 | Readiness report accurately lists unresolved activation gates and never labels the worker autonomous/active when execution is disabled. | `aahana-readiness-status.mjs; api/agent/status/route.js` | SB-004..006; readiness truthfulness | proposed; add explicit disabled-state assertions. |
| `SB-044` | P1 | Self-build activation gate requires independent security review, durable queue proof, sandbox proof, owner approval, audit proof and founder's separate explicit activation approval. | `aahana-autonomous-self-development-activation-runbook.md; aahana-worker-engine.mjs; aahana-readiness-status.mjs` | SB-001..043; activation sign-off | proposed; activation intentionally blocked; no worker start. |

## Workstream accounting

- Required Aahana self-build allocation: 44.
- Records in this inventory: 44.
- Proposed: 44.
- Assigned / implemented / CI-tested / preview-verified / browser/device-verified / production-released: 0.
- Four remaining workstreams still require separate audits and 44 records each.


---

## V2 current-main reconciliation note

This V2 copy preserves the V1 workstream inventory and its original evidence baseline. The source inspection recorded in this file was performed against main at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`; it is not represented as a fresh line-by-line audit of current main at `89f7c4419ad531bb91e70c65b220a408fc8552d8`. V2 task status changes, current-main candidate heads and verification blockers are recorded in `docs/AAHANA_500_TASK_MASTER_LEDGER_V2_2026-12-19.md`. Historical V1 files remain unchanged.
