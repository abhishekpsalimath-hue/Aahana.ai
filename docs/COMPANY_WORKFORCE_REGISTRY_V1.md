# Aahana Company Workforce — Registry v1

**Status: role-template foundation only.** No worker identities are provisioned and no autonomous or production execution is enabled.

## Boundary
This registry is separate from Aahana's five-seat agent system (including its two Bii specialists), separate from Bii as one bee product experience, and separate from the 15,000-task engineering ledger. Registry ID: `aahana-company-workforce`.

## Organisation
Executive leadership: CEO, COO, CTO, CFO, CMO, CISO, CPO, CDO, CHRO and CRO.

Thirteen departments: Engineering; Product & Design; Research; Data & Analytics; QA & Reliability; Security; Infrastructure & DevOps; Customer Support & Success; Marketing & Content; Sales & Partnerships; Finance & Procurement; People Operations; Documentation & Knowledge.

Each department has templates for department head, director, manager, team lead, specialist, analyst, coordinator, support associate and intern. Templates include charter, reporting line, capabilities, data scopes, default budget/compute ceilings, KPIs, escalation role and resource ownership.

## Authority and safe defaults
- Templates are not worker instances and do not create identities or credentials.
- Default budget and compute allowances are zero.
- Specialist, analyst, coordinator, support and intern roles are read/draft-only.
- Delegation is constrained by seniority, department, capability subset, data-scope subset and budget/compute ceilings.
- Cross-department delegation requires separate owner approval.
- Role grants require owner authority; self-grants are rejected.
- A delegation evaluation never provisions a worker and always requires owner authorisation.
- No task execution, provider calls, user-data access, messages, publishing, deployments or production mutations are implemented.

## Next phases
1. Review and merge the registry contract after exact-head CI and independent review.
2. Add owner-authenticated worker identity provisioning, audit and revocation.
3. Add durable queue, atomic leases, idempotency, retry/dead-letter and cancellation/recovery.
4. Add per-worker sandbox, scoped credentials and owner-approved resource budgets.
5. Add delegation UI, reporting hierarchy and evidence dashboards.
6. Enable autonomous execution only after issue #827's independent security/recovery acceptance gates pass.
