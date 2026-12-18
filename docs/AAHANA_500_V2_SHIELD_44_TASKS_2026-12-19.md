# Aahana Shield — 44-task evidence-based workstream inventory

Date: 2026-12-17
Programme: Aahana 500-task successor, allocation from issue #564.
Baseline: `main` at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`.
Branch: `audit/500-task-reconciliation-20261217`.
Owner for all proposed work: Aahana engineering (individual owner assignment remains pending).

## Safety boundary

Shield remains **evidence and independent-review only**. No scanning, exploitation, credential collection, automatic verification, schema/RLS/Auth/grant changes, migrations or external security operations are authorized. Assessment authorization is explicit and scope-limited; independent verification is a human reviewer attestation, not an automated security scan or guarantee.

## Evidence inspected

- API routes: `assessments`, `evidence`, `history`, `reviewers`, `verify`.
- Core policies: `assessment-scope.mjs`, `security-controls.mjs`.
- UI: `shield-workspace.jsx`, `reviewer-panel.jsx`.
- Tests: assessment scope, independent reviewer security, reviewer workflow, explicit save and database hardening migration contracts.
- Current route contracts enforce owner authentication, exact host scope, explicit evidence save, active reviewer grants, self-review denial and immutable verified evidence.

## Inventory

All 44 records are **proposed**. Existing tests/migrations are baseline evidence only; no proposed task is complete without exact-head and appropriate database/security evidence.

| ID | Priority | Measurable acceptance criteria | Source paths | Dependencies / conflict key | Status, evidence, blocker and next action |
|---|---|---|---|---|---|
| `SH-001` | P1 | Assessment scope accepts only the exact supported keys and rejects unknown fields, arrays and prototype-bearing objects. | `shield/assessment-scope.mjs; assessment-scope.test.mjs` | SH-002; scope schema | proposed; extend adversarial object tests. |
| `SH-002` | P1 | Assessment requires explicit `authorized: true` and a 20–1,000 character authorization note without control characters. | `shield/assessment-scope.mjs` | SH-001; authorization proof | proposed; add note boundary tests. |
| `SH-003` | P1 | Scope contains 1–10 unique exact public DNS hostnames; wildcards, URLs, paths, IP addresses and duplicate hosts are rejected. | `shield/assessment-scope.mjs` | SH-001; asset scope | proposed; expand hostname edge-case matrix. |
| `SH-004` | P1 | Authorization expiry is strictly in the future and no more than 30 days from validation time. | `shield/assessment-scope.mjs; validation/date-only.js` | SH-002; expiry | proposed; test exact 30-day and timezone boundaries. |
| `SH-005` | P1 | Assessment record is immutable, records `networkActivity: false` and starts in an awaiting-independent-review state. | `shield/assessment-scope.mjs` | SH-004; evidence-only posture | proposed; add deep-freeze and no-network assertions. |
| `SH-006` | P1 | Assessment creation API authenticates the owner, bounds JSON payload and revalidates scope server-side before insert. | `api/shield/assessments/route.js` | SH-007; route auth | proposed; add mocked route tests. |
| `SH-007` | P1 | Assessment insert stores the server-normalized authorization scope and rejects mismatched duplicate authorization note/expiry fields. | `api/shield/assessments/route.js` | SH-006; canonical scope | proposed; add normalization mismatch tests. |
| `SH-008` | P1 | Assessment listing returns only owned assessments plus assignments from active reviewer grants, with bounded result count. | `api/shield/assessments/route.js` | SH-006; ownership/reviewer read | proposed; add owner/reviewer route tests. |
| `SH-009` | P1 | Assessment ID inputs are UUID-validated before evidence/history/reviewer queries; malformed IDs cause no database call. | `api/shield/history/route.js; api/shield/reviewers/route.js; api/shield/evidence/route.js` | SH-010; identifier boundary | CI-tested in draft PR [#609](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/609), exact head `25a550777527e57e13ad6298c22e69127e41b4cd`; Flow/Shield quality gate run `50015617779` passed PostgreSQL security regression, full tests and production build; Preview/device verification pending. |
| `SH-010` | P1 | Evidence GET is available only to assessment owners or explicitly authorized active reviewers under RLS; no client-supplied owner filter is trusted. | `api/shield/evidence/route.js; reviewer-workflow.test.mjs; migrations` | SH-009; reviewer read scope | proposed; verify policy with isolated database tests. |
| `SH-011` | P1 | Evidence update requires assessment ownership and known control ID; reviewer accounts cannot write owner evidence. | `api/shield/evidence/route.js` | SH-010; write ownership | proposed; add owner/reviewer no-write tests. |
| `SH-012` | P1 | Evidence status is restricted to not_reviewed, evidence_present or gap_found; invalid values are rejected. | `api/shield/evidence/route.js; shield/security-controls.mjs` | SH-011; status contract | proposed; add exhaustive status tests. |
| `SH-013` | P1 | Evidence reference, remediation owner and due date enforce explicit length/date bounds and reject malformed/control-character values. | `api/shield/evidence/route.js; validation/date-only.js` | SH-011; evidence input | proposed; add boundary and Unicode tests. |
| `SH-014` | P1 | Evidence editing remains local until explicit owner Save; typing alone issues no database request. | `shield/shield-workspace.jsx; evidence-explicit-save.test.mjs` | SH-011; explicit save | proposed; preserve existing test and add UI integration. |
| `SH-015` | P1 | Evidence upsert always labels owner submissions self_attested and clears verifier identity/verification note; client cannot claim independent verification. | `api/shield/evidence/route.js` | SH-011; classification integrity | proposed; add malicious client-field tests. |
| `SH-016` | P1 | Independently verified evidence is locked against owner replacement and race-safe RLS conflicts return 409 without overwriting verification. | `api/shield/evidence/route.js; reviewer-workflow.test.mjs` | SH-015; immutable verified evidence | proposed; add concurrent save/verify database test. |
| `SH-017` | P2 | Evidence review summary accurately counts evidence present, gaps, notes, remediation and not-reviewed controls without double counting. | `shield/security-controls.mjs` | SH-018; summary semantics | proposed; add complete status matrix tests. |
| `SH-018` | P2 | Every security control has a stable unique ID, group, priority, description and concrete evidence examples. | `shield/security-controls.mjs` | SH-017; control catalogue | proposed; add catalogue invariant tests. |
| `SH-019` | P2 | Evidence note and remediation updates reject extra keys, malformed prototypes, overlong text and invalid due dates. | `shield/security-controls.mjs` | SH-013; local validation | proposed; expand own-property/adversarial input tests. |
| `SH-020` | P1 | Reviewer authorization can be created only by the assessment owner for a different authenticated reviewer account. | `api/shield/reviewers/route.js; independent-reviewer-security.test.mjs` | SH-021; grant authority | proposed; extend route/RPC tests. |
| `SH-021` | P1 | Reviewer grants are assessment-scoped, expire with authorization, can be revoked and never grant write access to owner evidence. | `api/shield/reviewers/route.js; migrations; reviewer-workflow.test.mjs` | SH-020; grant lifecycle | proposed; verify DB policies and RPC semantics in isolated tests. |
| `SH-022` | P1 | Self-review is rejected both at route validation and database RPC/policy layer; owner cannot independently verify their own evidence. | `api/shield/reviewers/route.js; api/shield/verify/route.js; migrations` | SH-020; reviewer independence | proposed; add cross-layer self-review tests. |
| `SH-023` | P1 | Revocation immediately blocks subsequent reviewer evidence/history reads and verification writes, including previously loaded browser sessions. | `api/shield/reviewers/route.js; api/shield/evidence/route.js; api/shield/verify/route.js; migrations` | SH-021; revocation lock | proposed; add revoked-session database and browser tests. |
| `SH-024` | P1 | Reviewer assignment listing returns only grants where the signed-in user is owner or reviewer and validates optional assessment UUID. | `api/shield/reviewers/route.js` | SH-020; assignment privacy | proposed; add cross-user output tests. |
| `SH-025` | P1 | Independent verification requires an active, unexpired grant and a valid evidence review UUID plus bounded non-empty verification note. | `api/shield/verify/route.js; independent-reviewer-security.test.mjs` | SH-022; verification input | proposed; add malformed and expired-grant tests. |
| `SH-026` | P1 | Verification RPC rejects owner self-verification, inactive/revoked grants, expired authorization and evidence outside the assigned assessment. | `api/shield/verify/route.js; migrations; independent-reviewer-security.test.mjs` | SH-025; verification authority | proposed; expand isolated DB negative tests. |
| `SH-027` | P1 | Successful verification appends an immutable audit event with owner, verifier, evidence snapshot, note and timestamp. | `api/shield/verify/route.js; api/shield/history/route.js; migrations` | SH-025; audit record | proposed; verify event immutability and provenance. |
| `SH-028` | P1 | Verification history is UUID-validated, authenticated and limited to the authorized assessment scope; unrelated users receive no events. | `api/shield/history/route.js; reviewer-workflow.test.mjs` | SH-009; SH-027; history access | proposed; add RLS-backed owner/reviewer tests. |
| `SH-029` | P1 | History records distinguish grant, revoke and verification actions and never imply that an automated scan occurred. | `api/shield/history/route.js; shield/reviewer-panel.jsx` | SH-027; audit semantics | proposed; add action taxonomy assertions. |
| `SH-030` | P2 | Evidence snapshot is immutable after independent verification and remains readable in history even if a grant is later revoked, according to approved audit policy. | `migrations; api/shield/history/route.js` | SH-027; snapshot retention | proposed; confirm retention semantics with security review. |
| `SH-031` | P1 | Assessment owner can see own assessment history while reviewer can see only explicitly assigned assessments; no broad table listing is exposed. | `api/shield/assessments/route.js; api/shield/reviewers/route.js` | SH-008; SH-024; data scope | proposed; add multi-owner route tests. |
| `SH-032` | P1 | All Shield POST routes use bounded JSON parsing and return safe 400/413 errors before database/RPC writes. | `api/shield/assessments/route.js; api/shield/evidence/route.js; api/shield/reviewers/route.js; api/shield/verify/route.js` | SH-006..025; request bounds | proposed; add oversized/malformed route tests. |
| `SH-033` | P1 | Shield migrations preserve owner/reviewer least privilege and deny client writes to internal audit/verification ledgers except approved RPCs. | `shield/database-hardening-migrations.test.mjs; migrations` | SH-010..030; RLS/grants | proposed; read-only deployed policy verification; no migration changes authorized. |
| `SH-034` | P1 | SECURITY DEFINER RPCs derive caller identity from auth.uid(), validate owner/grant state and constrain every affected row to the authorized assessment. | `migrations; independent-reviewer-security.test.mjs` | SH-033; RPC authority | proposed; independent SQL security review. |
| `SH-035` | P2 | Shield workspace explains that controls and evidence are user-supplied review records, not an automated penetration test or guarantee. | `shield-workspace.jsx; shield/reviewer-panel.jsx` | SH-036; product truthfulness | proposed; audit all labels/disclaimers. |
| `SH-036` | P2 | Assessment creation UI clearly captures exact hostnames, written permission, expiry and explicit no-network/no-scan status before save. | `shield-workspace.jsx; assessment-scope.mjs` | SH-005; scope UX | proposed; add component validation tests. |
| `SH-037` | P2 | Owner evidence UI clearly distinguishes not reviewed, evidence present and gap found, and never shows self-attested evidence as independently verified. | `shield-workspace.jsx; security-controls.mjs` | SH-015; classification UI | proposed; add display-state tests. |
| `SH-038` | P2 | Reviewer panel exposes only assigned assessments, supports grant/revoke, and disables verification when no active grant exists. | `shield/reviewer-panel.jsx; api/shield/reviewers/route.js` | SH-020..025; reviewer UI | proposed; add component workflow tests. |
| `SH-039` | P2 | Reviewer panel records a verification note and presents an explicit immutable verified state after successful RPC response. | `shield/reviewer-panel.jsx; api/shield/verify/route.js` | SH-025; verification UI | proposed; add success/failure state tests. |
| `SH-040` | P2 | Shield UI is keyboard accessible with semantic status, visible focus and readable tables/forms at desktop and mobile widths. | `shield-workspace.jsx; reviewer-panel.jsx; shield.module.css` | SH-035..039; accessibility | proposed; run keyboard and responsive acceptance. |
| `SH-041` | P1 | Assessment scope expiry and reviewer grant expiry are rechecked at every privileged operation, not only at grant creation. | `assessment-scope.mjs; api/shield/verify/route.js; migrations` | SH-004; SH-021; time boundary | proposed; add time-controlled RPC tests. |
| `SH-042` | P1 | No Shield endpoint performs network scanning, exploitation, credential collection or automated verification; all work remains evidence/review-oriented. | `api/shield/*/route.js; shield-workspace.jsx; assessment-scope.mjs` | SH-005; operational boundary | proposed; audit imports/calls and add no-network test. |
| `SH-043` | P1 | End-to-end Shield acceptance covers owner assessment, explicit evidence save, reviewer grant/revoke, independent verification, immutable history, expiry and cross-account denial. | `api/shield/*/route.js; shield/*; migrations` | SH-001..042; end-to-end security | proposed; isolated database tests and authenticated desktop/mobile evidence required. |
| `SH-044` | P1 | Shield release gate requires independent SQL/security review, exact-head CI/build, RLS/RPC verification and founder approval; Shield remains evidence/review-only until then. | `api/shield/*/route.js; src/lib/shield/*; supabase/migrations/*shield*` | SH-033..043; release gate | proposed; no schema changes, merges or production promotion authorized. |

## Workstream accounting

- Required Aahana Shield allocation: 44.
- Records in this inventory: 44.
- Proposed: 43.
- CI-tested: 1 (`SH-009`).
- Implemented-only / preview-verified / browser/device-verified / production-released: 0.
- All ten workstreams now have their assigned task counts represented in separate versioned inventories. Reconcile stable IDs, dependencies and duplicates into the canonical 500-task master ledger before calling the programme complete.


---

## V2 current-main reconciliation note

This V2 copy preserves the V1 workstream inventory and its original evidence baseline. The source inspection recorded in this file was performed against main at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`; it is not represented as a fresh line-by-line audit of current main at `89f7c4419ad531bb91e70c65b220a408fc8552d8`. V2 task status changes, current-main candidate heads and verification blockers are recorded in `docs/AAHANA_500_TASK_MASTER_LEDGER_V2_2026-12-19.md`. Historical V1 files remain unchanged.
