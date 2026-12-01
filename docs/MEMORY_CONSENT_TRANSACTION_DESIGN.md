# Private Memory Consent Transaction Design

**Status:** Design proposal only. Requires explicit owner approval before any SQL migration, permission change, route switch or production rollout.

## Verified current write paths

The source audit confirms at least two application write paths into `public.user_memories`:

1. `POST /api/memories` checks `user_memory_settings.enabled`, then inserts a user-authored memory.
2. `POST /api/learning-journey` checks the same setting, then inserts learning journey or quiz-progress records with `source = 'conversation'`.

Both checks and inserts are separate requests. A user can disable consent after the check but before the insert. The second route has the same race, so fixing only the first route would be incomplete.

The existing initial migration grants authenticated users direct INSERT on `user_memories`, which also means a future route-only guard would not be a complete database-level enforcement boundary.

## Required atomicity contract

Every memory insert must serialize against consent changes using the same per-user settings row lock:

- Resolve the user from `auth.uid()`; never accept a caller-supplied owner ID.
- Lock that user's `user_memory_settings` row with `SELECT ... FOR UPDATE`.
- If no row exists or `enabled IS NOT TRUE`, reject without inserting.
- Validate content length, category and source inside the database function as a second line of defence.
- Insert the memory and return only the inserted record fields needed by the caller.
- The consent disable update must update the same settings row, thereby taking the same row lock.
- Both application writer routes must call the same RPC; no direct table INSERT path should remain for authenticated clients.

This defines a clear ordering: if the save transaction obtains the lock first, its insert commits before disable can complete; if disable obtains the lock first, the later save sees disabled consent and is rejected. Once disable has committed, no later insert can pass the locked check.

## Database implementation proposal

A reviewed migration should:
1. Create a narrowly scoped `SECURITY DEFINER` function with a fixed safe `search_path`.
2. Derive the user exclusively from `auth.uid()`; reject null identity.
3. Lock the caller's settings row and enforce enabled consent before insert.
4. Validate category/source/content bounds and return a minimal row projection.
5. Revoke function execution from `PUBLIC` and grant it only to `authenticated`.
6. Revoke direct INSERT on `user_memories` from `authenticated`; retain only required SELECT/DELETE permissions and existing owner-scoped RLS.
7. Keep consent enable/disable on the same settings row so its UPDATE serializes with the RPC.
8. Add SQL integration tests for concurrent save-vs-disable ordering, missing settings, disabled settings, cross-user attempts, malformed categories/sources, and both user-authored and learning-progress writes.

The function must not accept a user ID parameter. Do not use a service-role client in application routes as a shortcut around RLS. Review function ownership, grants, RLS bypass semantics and Supabase role behavior before applying.

## Rollout and compatibility

- Deploy the database migration and route updates as one reviewed release; do not ship the route changes before the RPC exists.
- Confirm all current writers and any background jobs have migrated to the RPC before revoking direct INSERT.
- Verify that reads, user deletion, memory deletion and learning-progress deletion still work with least-privilege grants.
- Preserve existing memory records and consent settings; this design does not delete or rewrite user data.
- Do not reinterpret disabling consent as deletion. Existing retention/deletion semantics must remain unchanged unless the owner explicitly approves a separate policy change.

## Required acceptance evidence

- SQL-level concurrency tests demonstrate that no insert can commit after a disable transaction has completed.
- Both API writers pass authenticated integration tests with consent enabled and return a clear rejection with consent disabled.
- A direct authenticated INSERT attempt is denied.
- Cross-user RPC attempts are impossible because the function derives ownership from `auth.uid()`.
- Existing owner-scoped read/delete and Student Mode learning-memory behavior pass regression tests.
- Migration rollback and recovery procedure reviewed before production use.

## Current status

No migration, permission change, RPC, route change or production data mutation is included here. The existing consent race remains open until explicit approval and a complete transactional implementation.
