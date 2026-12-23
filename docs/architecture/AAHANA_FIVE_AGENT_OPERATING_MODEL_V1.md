# Aahana five-agent operating model — V1

**Authority:** issue [#827](https://github.com/abhishekpsalimath-hue/Aahana.ai/issues/827), coordinated with [#797](https://github.com/abhishekpsalimath-hue/Aahana.ai/issues/797).  
**Status:** architecture specification only; not runtime registration, scheduling, execution, preview, or production activation.

## Non-negotiable count and boundary

Aahana has exactly five agent seats in this model. Seats 1–3 are the existing agents and must retain their current identity, charter, schedules, and source ownership after an implementation audit maps each seat to its actual existing runtime identity. The three scheduled programme automations are not assumed to be agents and must not be counted as such without evidence.

Seats 4–5 are the only additions and are both members of the same five-agent Aahana system. They are Bii specialists. Bii remains one bee mascot and one product-facing companion; these are engineering responsibilities, not two Bii characters or user-facing assistants.

| Seat | Identity | Responsibility | Change policy |
|---|---|---|---|
| A1 | Existing agent 1 — identity to be reconciled from runtime | Preserve its existing charter and source ownership | No scope change until mapped |
| A2 | Existing agent 2 — identity to be reconciled from runtime | Preserve its existing charter and source ownership | No scope change until mapped |
| A3 | Existing agent 3 — identity to be reconciled from runtime | Preserve its existing charter and source ownership | No scope change until mapped |
| A4 | Bii Experience Specialist | Bee character integration, interaction/state model, animation/rendering, accessibility, responsive and visual quality | New seat; Bii experience paths only |
| A5 | Bii Intelligence Specialist | Voice/listening integration, conversational behaviour, tool/task coordination, action lifecycle, interruption and recovery | New seat; Bii intelligence paths only |

## Seat contracts

Every seat must have a stable ID, immutable charter version, accountable owner, reporting line, permitted workstreams, read/write path allowlist, permitted tools, data classification, resource/spend ceiling, schedule/event triggers, concurrency limit, timeout, retry policy, KPI, escalation target, and audit identity.

### A4 — Bii Experience Specialist

**Owns:** Bii visual/product integration, character state presentation, animation contracts, responsive layout, accessibility and performance tests.  
**Does not own:** voice-provider credentials, conversational policy, autonomous action execution, global assistant UI redesign, or Student Mode.  
**Deliverables:** approved character specification, deterministic state-to-animation mapping, reduced-motion behaviour, mobile performance budgets, visual regression evidence and accessible fallback states.  
**KPIs:** state coverage, visual regression pass rate, animation frame-time budget, accessibility defects, mobile layout defects and unresolved integration blockers.

### A5 — Bii Intelligence Specialist

**Owns:** Bii listening/voice orchestration contracts, turn-taking, interruption, tool-intent classification, action proposals, execution-state reporting and recovery semantics.  
**Does not own:** visual assets/character redesign, provider-secret administration, permission elevation, production execution approval, or autonomous financial/external side effects.  
**Deliverables:** voice adapter contract, deterministic conversation-state transitions, explicit consent/approval boundary, cancellation and timeout behaviour, traceable action proposals and tests using mocked providers by default.  
**KPIs:** turn completion, interruption recovery, action classification precision, timeout/retry correctness, approval-boundary violations (target zero) and trace completeness.

## Shared operating protocol

1. Work is created from approved issue/ledger records with stable IDs, dependencies, conflict keys and measurable acceptance criteria.
2. A scheduler/event source enqueues work; chat messages are not the runtime trigger.
3. A durable queue must use atomic leases, idempotency keys, bounded retries with backoff, dead-letter handling, cancellation and stale-lease recovery.
4. Agents claim only work within their charter and path allowlist. A4 and A5 have separate conflict keys and may not edit the same source path concurrently.
5. Agent outputs are proposals until the relevant approval gate is satisfied. An agent cannot approve its own work or grant itself permissions.
6. Each run records agent ID, charter version, task ID, trigger, input/output hashes, touched paths, tool calls, approvals, resource usage, timestamps, status and evidence links.
7. A supervisor can pause a seat, revoke a lease, quarantine output or stop all workers. Every action is auditable.

## Permission tiers

- **Tier 0 — observe:** read approved source and produce findings.
- **Tier 1 — propose:** create task records, plans, patches or pull requests in isolated branches.
- **Tier 2 — bounded repository write:** only explicitly allowlisted paths, isolated branch, tests and review required.
- **Tier 3 — production/sensitive:** disabled by default; requires trusted owner authorization outside the agent, scoped approval, independent review and release gates.

No seat may self-promote. Student Mode remains read-only/protected. No production database/Auth/RLS/grant/schema changes, secret/provider/billing changes, paid calls, external communications or irreversible actions without specific trusted approval.

## Required implementation sequence

1. Inventory actual agent runtime definitions, schedules, event triggers, ownership and execution logs. Separately inventory the three existing scheduled programme automations.
2. Map the three actual existing agent identities to A1–A3 without changing their charters. Stop if fewer/more than three are verifiably present; resolve the discrepancy before registering A4/A5.
3. Add A4 and A5 to a single five-seat registry. Enforce exact count and unique IDs at startup and in tests.
4. Add disjoint Bii ownership and mocked-provider tests. Keep provider execution disabled.
5. Add scheduler/queue integration only after durable storage, atomic lease, recovery, idempotency, audit and owner authorization are proven.
6. Run security tests for cross-owner access, privilege escalation, prompt injection, secret exfiltration, duplicate execution, stale lease, cancellation and approval bypass.
7. Preview and authenticated desktop/Android acceptance; production rollout remains a separate owner-approved release.

## Current verified baseline and blockers

- The source registry currently inspected is `src/lib/build/workstream-registry.mjs`; it contains product workstreams, not five agent identities.
- `src/lib/build/task-handler-registry.mjs` exposes two read-only handlers: `agent.daily-backlog.prepare` and `agent.workstream.inventory`. These are handlers, not proof of autonomous agent seats.
- Existing programme automations are separate scheduled objects and must not be counted as agent seats.
- The current worker/orchestration remains disabled; the trusted owner-decision verifier and durable queue are not production-ready.
- The actual three runtime agent identities have not yet been evidenced by the source files inspected for this change. Therefore this document deliberately does not invent their names or claim the five seats are registered.
- No production execution is authorized by this architecture document.

## Acceptance tests to implement

- Exactly five registered seat IDs; no sixth seat and no duplicate ID.
- Exactly two seats tagged `bii-specialist`, both in the same Aahana registry.
- A1–A3 mapping is one-to-one with the audited legacy runtime identities and preserves their charter/schedule/ownership hashes.
- A4/A5 path ownership is disjoint; Student Mode is denied to all five unless explicitly authorized by its protected policy.
- Unknown agent, unknown tool, unknown path, missing owner, stale approval and expired lease all fail closed.
- Agent cannot change its charter, permissions, budget, role, owner or allowlist.
- Duplicate event delivery produces one idempotent result; cancellation and stale-lease recovery are deterministic.
- Tests and release evidence are attached to the exact commit SHA; preview/device/production status is recorded separately.
