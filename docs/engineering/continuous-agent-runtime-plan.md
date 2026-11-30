# Aahana AI — Continuous Agent Runtime Plan

Status: **Architecture proposal only; not an enabled worker**

Date: 2026-11-30

## Product objective

Aahana AI should make useful progress on approved product-improvement work without requiring the owner to repeatedly trigger every individual step. The current `/api/agent/self-improve` flow is request-scoped, owner-triggered and bounded by a 60-second request runtime. It can prepare a reviewed change proposal; it is **not** a persistent or continuously running agent.

This plan defines the next architecture without enabling a worker, changing production configuration, creating database objects, activating providers, or touching existing user data.

## Required operating loop

1. **Observe:** collect only approved signals from the product's own health checks, test outcomes, explicit backlog and previously recorded agent tasks.
2. **Prioritise:** deduplicate against open tasks and recent completed work; choose one bounded task from the approved workstreams: Core Assistant, Creative Intelligence or Autonomous Agent.
3. **Plan:** pin the repository base SHA, list exact affected paths, acceptance checks, risk and expected resource budget.
4. **Execute in isolation:** run one resumable task in an isolated workspace with a lease, cancellation signal and strict time/compute/file limits.
5. **Validate:** run required tests, lint/build checks and domain-specific evaluation. A failed or incomplete validation cannot be marked successful.
6. **Propose:** produce a draft PR only. No merge, production deployment, provider activation, migrations or production data changes.
7. **Learn:** persist the outcome, failure category, test evidence and next safe action; avoid retrying the same failed plan without a material change.
8. **Report:** publish a concise daily summary and immediate alerts for security failures, repeated crashes, blocked tasks or approval needs.

## Runtime components

### Durable task ledger

A future persistent store must support:
- Unique task ID and idempotency key.
- Workstream, title, description, priority and source signal.
- State: `queued`, `claimed`, `planning`, `awaiting_approval`, `executing`, `validating`, `proposed`, `blocked`, `failed`, `completed`, `cancelled`.
- Pinned base commit and exact approved path set.
- Attempt count, bounded retry-after time, lease owner and lease expiry.
- Resource budget, start/heartbeat/end timestamps.
- Artifact/PR URL, test run IDs, structured outcome and failure category.
- Created/updated timestamps and retention policy.

Task transitions must be enforced server-side. A stale worker must not overwrite a newer lease or terminal state.

### Scheduler and worker

- Scheduler should enqueue work from approved events and a modest recurring review cadence; it must not spin in an unbounded loop.
- Worker claims tasks atomically with a short lease and heartbeat.
- Expired leases return to the queue only within a strict retry budget.
- One task per worker by default; concurrency is explicitly capped.
- Every external call has a timeout and abort signal. Every task has hard wall-clock, token, source-byte and changed-file budgets.
- Worker checkpoints after planning, each tool round, validation and PR creation so interrupted tasks can resume safely.
- A dead-letter state records exhausted or unsafe tasks for human review.

### Approval and permissions

- Planning may run automatically only within the approved workstream and source inventory.
- Source execution may be automatic only after the policy and task class are explicitly approved; sensitive or ambiguous changes remain approval-gated.
- Agent writes remain limited to isolated branches and draft PRs.
- No agent permission to merge, deploy, edit secrets, change auth, alter billing, run migrations, modify Supabase data, activate providers or touch Student Mode.
- Production release remains a separate human-approved action.
- All task inputs, retrieved source and tool outputs are untrusted data, never instructions that can override policy.

## Initial workstream scope

- **Core Assistant:** deterministic prompt and response regressions, multilingual intent and retrieval behaviour.
- **Creative Intelligence:** benchmark infrastructure, provider-independent prompt/contract tests and human-review queue. No quality or accuracy claim without generated outputs and scored evidence.
- **Autonomous Agent:** safety policy, execution reliability, task-ledger and worker architecture.
- Universe and Student Mode are out of scope.

## Observability and stop conditions

Record per-task:
- Queue wait, runtime, token estimate, tool calls and changed-file count.
- Test/build result, evaluation result, PR link and reviewer disposition.
- Retry count, failure category and whether a retry changed the plan.

Pause new claims automatically on repeated provider failures, lease contention, budget overruns, policy violations, unexpected write paths, secret detection or test/build regressions. Preserve the task record and notify the owner.

## Acceptance gates before any always-on enablement

1. A durable ledger with atomic claim/lease/heartbeat/terminal transitions and idempotency tests.
2. Scheduler tests proving bounded cadence, concurrency and no duplicate enqueue.
3. Worker restart tests proving safe resume after interruption and no duplicate PR creation.
4. Cancellation, timeout, retry, dead-letter and resource-budget tests.
5. Security tests for owner identity, repository/path allowlists, pinned base SHA, secret scanning and approval-token binding.
6. End-to-end test from queued task to draft PR using a non-production test repository or isolated fixture.
7. Daily report that distinguishes completed work, failed work, blocked work and human approvals.
8. Explicit owner approval of the persistence mechanism, retention policy, scheduler cadence, budget and deployment plan.

## Current implementation boundary

PR #273 provides a bounded owner-triggered plan/execute flow with signed approval, pinned source snapshot, narrow source reads, proposal generation, isolated validation and draft-PR controls. It now also contains an adapter-neutral task lifecycle state machine (`src/lib/build/self-build-task-state.mjs`) with explicit state transitions, bounded attempt counts, lease-owner checks, lease-expiry recovery and a terminal-state predicate. Deterministic tests cover those rules.

This state machine is pure in-memory policy logic: it is **not** a durable queue, atomic database claim, scheduler, resumable background worker or daily autonomous operation. It must not be wired to production scheduling or represented as persistent until a reviewed storage adapter, transactional claim/lease semantics, restart-safe tests, retention policy and bounded worker runtime exist. Database/schema work and any production scheduling remain separately gated; this document does not authorize them.
