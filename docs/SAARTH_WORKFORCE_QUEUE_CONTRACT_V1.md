# SAARTH Workforce Queue Contract v1

**Status: deterministic in-memory reference contract only.** This is not a durable queue, scheduler, worker runtime, or production execution capability.

## Lifecycle

`requested → queued → leased → running → completed`

Failure may return a task to `queued` with bounded exponential backoff, or move it to `dead_letter` when the attempt limit is reached. Owner cancellation moves a non-terminal task to `cancelled`. Expired leases are recovered and retried or dead-lettered. A stale lease token cannot complete a recovered task.

## Required invariants

- Stable task IDs and idempotency keys reject duplicate dispatch.
- Every task records owner, repository and explicit source paths.
- A worker claim carries a lease token and expiry; lifecycle transitions require the current token.
- Conflicting active tasks are rejected by conflict key.
- Retry attempts are bounded (1–5); backoff is exponential and capped.
- Cancellation is owner-scoped.
- Events are append-only within this reference model.
- No task is executable by this module; it performs no I/O and stores no state durably.

## Production adapter requirements (not implemented here)

A production implementation must use a transactional durable store with a unique constraint on idempotency key, atomic compare-and-set lease acquisition, database/server time for expiry, serializable or equivalent conflict-key arbitration, append-only event writes in the same transaction, owner-authenticated cancellation, bounded retry scheduling, stale-lease recovery, and a kill switch. It must prove duplicate concurrent dispatch, lease races, crash recovery, cross-owner access, path conflict, retry cap, cancellation races and audit integrity with integration tests.

Provider invocation must remain a separate approval-gated adapter. This contract does not start Meta Muse, Claude, Grok or Dots, access credentials, create branches, call external services, or spend money.

## Safety boundary

The company workforce remains separate from Aahana's five-agent roster and Bii's two specialist roles. No production database, schema, RLS, Auth, secrets, deployment or customer data is changed.
