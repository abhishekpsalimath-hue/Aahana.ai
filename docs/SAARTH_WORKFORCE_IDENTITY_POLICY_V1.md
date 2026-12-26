# SAARTH Workforce Worker Identity & Permission Policy v1

**Status: pure reference policy model.** This does not authenticate a person or agent, persist identities, provision workers, issue credentials, or execute tasks.

## Identity lifecycle

A proposed worker identity starts as `defined`. Only an explicit owner-authorised transition can move it to `registered`. A registered identity may be `suspended` or `revoked`; a revoked identity is terminal. Suspension and revocation signal that outstanding leases must be invalidated by a future durable runtime.

Every identity is scoped to one owner, venture, role template, allowlisted repository, explicit path set, capabilities and data scopes. Unknown roles, repositories, states and capabilities fail closed.

## Permission rules

- Granted capabilities and data scopes must be subsets of the selected role template.
- Path scopes must be explicit, relative, non-empty and cannot traverse parent directories.
- An identity cannot approve or grant its own authority; the owning authority must explicitly approve registration.
- Repository and path scopes are checked on every proposed action.
- No cross-repository access is inferred from a venture label.
- Provider readiness and a positive budget are necessary but not sufficient.
- Production write, deployment, provider-invocation and secrets-read capabilities remain unavailable in this reference model.

## Not implemented

Authentication, durable identity storage, audit persistence, owner-session verification, credential issuance, lease invalidation in the queue, provider invocation, billing, branch creation, production writes, database/RLS/Auth changes, and deployment are not implemented. A future production runtime must bind these checks to authenticated owner identities, durable transactions, immutable audit records, provider policy, explicit budget limits and a kill switch.

The company workforce remains separate from Aahana's five-agent roster and Bii's two specialist roles. No worker is provisioned by this change.
