# SAARTH Workforce Storage Port Contract v1

Status: interface contract only. No database is connected and no production data is read or written.

A production adapter must provide transaction boundaries, idempotent task insertion, atomic exclusive lease claim, compare-and-set lease updates, append-only audit append, task reads and owner-scoped listing. It must prove unique idempotency keys, atomic lease exclusion, append-only audit permissions, owner isolation, transaction rollback and crash recovery.

The structural inspector checks method names and declared guarantees only. It cannot prove the implementation actually provides those guarantees. Acceptance requires integration tests against the chosen database, concurrent claim races, transaction rollback, process-crash recovery, stale lease invalidation, owner-scope isolation and independent review. Do not connect this contract to production until those gates pass.
