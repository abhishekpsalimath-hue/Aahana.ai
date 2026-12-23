# Aahana runtime identity evidence audit — 2026-12-23

**Repository:** `abhishekpsalimath-hue/Aahana.ai`  
**Baseline inspected:** `main` at the time of audit  
**Purpose:** establish whether the repository contains three existing autonomous agent identities that can be mapped to seats A1–A3. This is an evidence inventory, not permission to activate workers.

## Findings

### 1. Worker route and engine exist

- `src/app/api/agent/worker/route.js` exposes a private POST route.
- The route requires both `AAHANA_AUTONOMOUS_ORCHESTRATION_ENABLED=true` and `AAHANA_WORKER_ENABLED=true`, a configured bearer secret, owner UUID and worker ID.
- The route constructs the Supabase adapter with `verifyOwnerDecision: async () => false`. This deliberately fails closed for owner decisions; it is not a production-ready trusted approval verifier.
- `src/lib/build/aahana-worker-engine.mjs` runs one worker cycle using a caller-supplied `workerId` and the `autonomous-agent` workstream. It does not declare three distinct agent identities, charters or schedules.

### 2. Only two registered task handlers are present in the inspected handler registry

`src/lib/build/task-handler-registry.mjs` registers:

1. `agent.daily-backlog.prepare` — read-only; returns a proposal and explicitly does not persist or execute tasks.
2. `agent.workstream.inventory` — read-only; returns the approved workstream inventory and excludes Student Mode.

These are handler IDs, not autonomous agent identities. They cannot be mapped to A1–A3.

### 3. Other registries are not agent identity registries

- `src/lib/build/workstream-registry.mjs` is a product workstream registry.
- `src/lib/build/self-build-scheduler-policy.mjs` defines bounded task scheduling policy, not three independently identified agents.
- `src/lib/build/supabase-agent-task-adapter.mjs` is a persistence adapter for task records; it does not define agent seats.

### 4. No three-seat legacy identity evidence found

The inspected repository tree and source paths did not establish three distinct runtime agent identities with stable IDs, charters, schedules and independent execution/audit identities. The three existing scheduled programme automations are separate control-plane schedules and are not counted as agents.

**Conclusion:** A1–A3 remain unresolved. Do not register A4/A5 as a live five-agent system or infer missing legacy identities from handler IDs, workstreams, task records, or scheduled automations.

## Required evidence to clear the gate

For each of exactly three legacy agents, capture:

- Stable runtime identity and registry record.
- Immutable/current charter and version.
- Trigger/schedule configuration and enabled state.
- Execution entrypoint and permitted tool/path scope.
- Recent run/audit evidence linking identity to execution.
- Existing ownership boundaries and resource limits.

If the audit proves fewer or more than three, stop and reconcile the requested five-seat model with the actual runtime before registering any additional seats.

## Safety status

The worker route remains fail-closed unless its environment flags and credentials are configured. The inspected route's owner-decision verifier always returns false. No worker activation, database migration, secret change, external side effect, production write or deployment was performed by this audit.
