# SAARTH Workforce Audit Event Contract v1

Status: deterministic hash-linked event candidate and verifier only. It is not durable, authenticated, immutable storage.

## Event envelope
Each event has a stable event ID, supported event type, owner ID, actor ID, optional task ID, ISO timestamp, bounded non-secret payload, previous hash and SHA-256 hash. The chain starts at GENESIS. Duplicate IDs, broken links, invalid hashes and credential-like payload keys are rejected.

## Security boundary
The module never writes storage, authenticates actors, establishes trusted time, prevents a privileged storage operator from rewriting a whole chain, or proves actor intent. Hash chaining is tamper-evidence, not tamper-proofing. A production adapter must use authenticated owner/worker identity, transactional append-only persistence, restricted write roles, trusted timestamps, retention policy, backups and independent audit access.

No secrets, tokens, passwords, API keys, cookies or credential values belong in event payloads. Store references and non-sensitive metadata only.
