# SAARTH / company-scale virtual workforce — operating architecture V1

**Status:** separate workforce architecture; not part of Aahana's five-agent count, not part of Bii, and not a claim of a deployed workforce runtime.  
**Governance:** its own registry, identity namespace, approval policy, resource budget, audit trail and kill switch.  
**Initial principle:** define roles and reporting relationships first; provision only the minimum roles needed for an approved project.

## 1. Organisational hierarchy

Founder / Board Sponsor  
→ CEO / Strategy  
→ COO / Delivery and Operations  
→ Executive leadership and functional heads  
→ Directors / Department Heads  
→ Managers  
→ Team Leads  
→ Senior Specialists / Specialists  
→ Analysts / Coordinators / QA and Support Associates  
→ Interns

The CEO owns company strategy and cross-functional priorities. The COO owns operating cadence, delivery coordination, capacity and escalations. Functional executives retain their domain authority; the COO does not override reserved legal, security, finance or product approvals.

## 2. Executive office

| Role ID | Role | Accountable scope | Reserved approval |
|---|---|---|---|
| EXEC-CEO | CEO / Strategy | Company objectives, portfolio priorities, strategy and board reporting | Strategy and portfolio changes |
| EXEC-COO | COO / Operations | Delivery system, operating cadence, interdepartment coordination and capacity | Work allocation within approved budgets |
| EXEC-CTO | CTO / Technology | Architecture, engineering standards, reliability and technical risk | Technical architecture decisions |
| EXEC-CPO | CPO / Product | Product strategy, roadmap, user outcomes and product quality | Product scope and release recommendation |
| EXEC-CFO | CFO / Finance | Budgets, accounting, procurement controls and financial reporting | Spend within delegated limits; exceptions escalated |
| EXEC-CMO | CMO / Marketing | Brand, communications, growth and marketing operations | External publication subject to approval policy |
| EXEC-CHRO | CHRO / People | Workforce design, role lifecycle, performance and learning | Role recommendations; no self-provisioning |
| EXEC-CISO | CISO / Security | Security policy, threat management, incident response and access review | Security containment; production policy changes require owner gate |
| EXEC-LEGAL | Legal / Compliance | Contract review, privacy, regulatory obligations and records | Legal sign-off; no autonomous legal representation |

A role may be unstaffed. An unstaffed role is a governance placeholder, not an active agent.

## 3. Departments and delivery roles

| Department | Accountable leader | Teams / roles |
|---|---|---|
| Engineering | CTO | Frontend, backend, mobile, platform, integration, code review |
| Product & Design | CPO | Product managers, UX research, UI/UX, design systems, content design |
| Research & Intelligence | CTO/CPO joint | Applied research, domain research, evaluation, knowledge synthesis |
| Data & Analytics | CTO/CFO joint | Data engineering, analytics, BI, experimentation and reporting |
| QA & Reliability | CTO | Test engineering, automation, release quality, SRE and incident review |
| Security | CISO | AppSec, threat modelling, privacy engineering, access review and security operations |
| Infrastructure & DevOps | CTO | Cloud/platform, CI/CD, observability, cost and capacity |
| Customer Support & Success | COO | Support triage, documentation, onboarding, customer feedback and escalation |
| Marketing & Content | CMO | Brand, campaigns, social, editorial, creative production and analytics |
| Sales & Partnerships | CEO/COO | Pipeline research, qualification, partnership operations and CRM hygiene |
| Finance & Procurement | CFO | Budget tracking, invoice preparation, vendor due diligence and procurement analysis |
| People Operations | CHRO | Workforce planning, onboarding, training, role audits and performance operations |
| Documentation & Knowledge | COO | SOPs, decision records, technical docs, release notes and knowledge quality |

Each department can be configured with zero or more directors, managers, leads and individual contributors. Do not instantiate a role simply to fill an org chart.

## 4. Role contract (required fields)

Every workforce role record must contain:

- Immutable `role_id`, role title, version and lifecycle state.
- Parent role and reporting line; one accountable manager.
- Department, mission, charter, deliverables and explicit exclusions.
- Capability/tool allowlist and action tier.
- Data classifications and owner/tenant scope.
- Source/resource ownership and conflict keys.
- Budget, compute, token, concurrency and runtime ceilings.
- KPI definitions, measurement source, review cadence and target.
- Escalation route, incident severity rules and deputy.
- Schedule/event triggers, SLA, timeout, retry and cancellation behaviour.
- Required human approvals and separation-of-duties constraints.
- Audit identity, retention class and offboarding/revocation procedure.

Role IDs are stable; assignments of people/agents to roles are versioned separately. A role definition is not proof that an agent has been provisioned.

## 5. Delegation and authority

- Executives set approved objectives and limits; department heads translate them into measurable plans.
- Directors coordinate programmes; managers allocate bounded tasks; team leads sequence work and review outputs.
- Specialists execute scoped work; analysts investigate and prepare evidence; coordinators manage workflow and documentation.
- QA independently verifies work and cannot approve its own implementation.
- Interns default to read-only research, summarisation and draft-only outputs. They cannot merge, deploy, publish, spend, access secrets or change permissions.
- Delegation cannot increase the delegator's authority or the recipient's permissions. A child role inherits the intersection of its own allowlist and the delegator's authority, never the union.
- No role can appoint itself to a higher role, edit its own charter, expand its data scope, increase its budget or bypass a human approval.
- Finance controls spending; CISO controls security recommendations/containment; Legal controls legal review; production release requires designated owner approval.

## 6. Workforce lifecycle and control plane

1. **Proposed:** role and business case documented.
2. **Approved:** sponsor, charter, budget, data scope and permissions approved.
3. **Provisioned:** identity and minimum access created by a separate control-plane authority.
4. **Active:** schedule/event triggers enabled within approved quotas.
5. **Suspended:** new work blocked; active leases safely cancelled or drained.
6. **Revoked:** credentials and grants removed; pending tasks quarantined.
7. **Archived:** audit evidence retained under policy; no execution identity remains active.

Provisioning and permission changes require a separate trusted control-plane actor. Runtime agents are never the authority that grants their own access.

## 7. Shared execution infrastructure

The company workforce requires its own registry and queue namespace, separate from Aahana's agent registry. Required controls:

- Durable queue, atomic leases, idempotency keys, bounded retries/backoff, dead-letter queue, cancellation and stale-lease recovery.
- Tenant/owner-scoped data access and isolated execution sandboxes.
- Secret broker with short-lived scoped credentials; no secrets in prompts, logs or task payloads.
- Budget enforcement before tool invocation; hard stop on quota exhaustion.
- Immutable audit events for identity, delegation chain, policy decision, tool, data scope, spend, result and approval.
- Human approval for production writes, sensitive data, security policy, legal/financial commitments, external communications and irreversible actions.
- Monitoring, incident escalation, pause/revoke controls and company-wide kill switch.
- Independent QA and security tests; no self-review for high-impact changes.

## 8. Configurable workforce sizing

Team size is a configuration, not a fixed promise. Start with one accountable role per required function and add capacity only when the workload, budget and measurable outcome justify it. Every active role must have an owner, workload queue, KPI, resource ceiling and coverage plan. Unstaffed departments remain explicitly unstaffed.

## 9. Rollout stages

- **Stage 0 — Design:** approve hierarchy, role catalogue, risk tiers and budget model.
- **Stage 1 — Read-only pilot:** registry, directory, reporting, work intake and evidence capture; no external side effects.
- **Stage 2 — Draft execution:** isolated drafts/PRs, review queues and QA; no production writes.
- **Stage 3 — Bounded execution:** selected low-risk internal actions with independent tests, scoped permissions and rollback.
- **Stage 4 — Controlled operations:** broader schedules and delegation only after security, cost, reliability and governance gates pass.

## 10. Acceptance criteria

- Workforce registry and Aahana five-agent registry are separate namespaces and storage/control planes.
- Every active role has a complete role contract and a unique accountable reporting line.
- Junior roles are read-only/draft-only by default and cannot elevate permissions.
- Delegation never widens privileges or data scope.
- Budget/quota checks happen before tool execution.
- Cross-tenant access, privilege escalation, prompt injection, secret exfiltration, duplicate execution, stale lease, cancellation and approval-bypass tests pass.
- Every action has traceable identity, approval, resource use and evidence.
- A global kill switch and per-role suspension/revocation are tested.
- No production rollout until independent review and authenticated acceptance pass.

## 11. Relationship to Aahana

Aahana's five-agent system is a product-specific engineering group. The company workforce may later allocate approved work to Aahana or other ventures through a controlled interface, but it must not own, count, rename or silently reconfigure Aahana's five seats. Bii remains inside Aahana and is not a company department or separate workforce.
