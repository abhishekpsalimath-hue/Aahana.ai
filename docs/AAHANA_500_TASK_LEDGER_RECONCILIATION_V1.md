# Aahana 500-task programme — allocation reconciliation v1

Date: 18 December 2026  
Status: **working reconciliation paper, not the canonical 500-assignment ledger**

## Source of truth and approved allocation

Master directive: GitHub issue #564, “Founder directive: 500-task execution across 11 workstreams (60 Student Mode)”.

The approved allocation is exact:

| Workstream | Target assignments |
| --- | ---: |
| Student Mode | 60 |
| Core Assistant | 44 |
| Files and documents | 44 |
| Creative Intelligence (image + video) | 44 |
| Multilingual and voice | 44 |
| Aahana self-build | 44 |
| Assistance experience | 44 |
| Universe | 44 |
| Sign-in and account journeys | 44 |
| Aahana Flow | 44 |
| Aahana Shield | 44 |
| **Total** | **500** |

The machine-readable workstream registry allocation contract is being added separately in PR #657. That code change does not itself create, assign, implement or complete the 500 detailed records.

## Legacy sources preserved without rewriting

The following planning files remain unchanged and must remain available as historical evidence:

- `docs/AAHANA_50_ISOLATED_DAILY_ASSIGNMENTS_2026-12-10.md` — 50 active records.
- `docs/AAHANA_NEXT_50_QUEUED_ASSIGNMENTS.md` — 50 reserve records.
- `docs/AAHANA_SELF_BUILD_ASSIGNMENTS_2026-12-01.md` and `docs/engineering/25-active-workstreams.md` — earlier planning/evidence sources.
- `src/lib/build/aahana-50-ledger.test.mjs` — existing tests for the legacy 50+50 contract. Do not repurpose these tests to describe the new allocation.

The 100 IDs below are **carryover candidates**, not yet certified as 100 valid assignments in the new programme. Their original titles, acceptance criteria, status, PR/branch/commit and evidence remain in the legacy source files. Review each candidate before including it in the canonical successor ledger.

## Legacy candidate crosswalk

| Workstream | Active candidates | Reserve candidates | Legacy candidates | New slots to reach 44* |
| --- | ---: | ---: | ---: | ---: |
| Core Assistant | 4 | 5 | 9 | 35 |
| Files and documents | 7 | 5 | 12 | 32 |
| Creative Intelligence | 9 | 5 | 14 | 30 |
| Multilingual and voice | 5 | 5 | 10 | 34 |
| Aahana self-build | 4 | 5 | 9 | 35 |
| Assistance experience | 5 | 5 | 10 | 34 |
| Universe | 3 | 5 | 8 | 36 |
| Sign-in and account journeys | 5 | 5 | 10 | 34 |
| Aahana Flow | 4 | 5 | 9 | 35 |
| Aahana Shield | 4 | 5 | 9 | 35 |
| **Ten non-Student workstreams** | **50** | **50** | **100** | **340** |
| Student Mode | 0 | 0 | 0 | 60 |
| **Programme total** | **50** | **50** | **100** | **400** |

* “New slots” is arithmetic only, assuming every one of the 100 legacy candidates survives audit and is accepted into the new allocation. It is not a claim that those records have been reviewed, migrated, or assigned. If a legacy candidate is stale, duplicate, unsafe, or no longer actionable, replace it with a newly grounded assignment in the same workstream and preserve the original record in history.

## Stable legacy IDs by workstream

| Workstream | Preserved legacy IDs |
| --- | --- |
| Core Assistant | `CORE-01`, `CORE-02`, `CORE-04`, `CORE-05`, `CORE-06`–`CORE-10` |
| Files and documents | `FILE-01`–`FILE-03`, `CORE-03`, `FILES-01`–`FILES-03`, `FILES-06`–`FILES-10` |
| Creative Intelligence | `VID-01`–`VID-04`, `IMG-01`, `IMG-02`, `CREATIVE-01`–`CREATIVE-03`, `CREATIVE-06`–`CREATIVE-10` |
| Multilingual and voice | `LANG-01`, `LANG-02`, `VOICE-01`–`VOICE-03`, `VOICE-06`–`VOICE-10` |
| Aahana self-build | `BUILD-01`, `AGENT-01`–`AGENT-03`, `AGENT-06`–`AGENT-10` |
| Assistance experience | `MOTION-01`, `MOTION-02`, `REL-01`, `ASSIST-01`, `ASSIST-02`, `ASSIST-06`–`ASSIST-10` |
| Universe | `UNIV-01`, `UNIVERSE-01`, `UNIVERSE-02`, `UNIVERSE-06`–`UNIVERSE-10` |
| Sign-in and account journeys | `AUTH-01`–`AUTH-03`, `SIGNIN-01`, `SIGNIN-02`, `SIGNIN-06`–`SIGNIN-10` |
| Aahana Flow | `FLOW-01`–`FLOW-04`, `FLOW-06`–`FLOW-10` |
| Aahana Shield | `SHIELD-01`–`SHIELD-04`, `SHIELD-06`–`SHIELD-10` |

Historical `STUDENT-01` remains archived in the legacy ledger as a protected invariant. It is not a writable assignment and does not count toward the new 60 Student Mode records.

## Student Mode protection

The 60 Student Mode records must be grounded in the existing learning catalogue, lesson renderer, quiz validation, learner-progress policy, learning memory, and learning-journey API. The protected invariants remain:

- Existing layout and visual composition.
- Navigation and route structure.
- Learning structure and mode definitions.
- Prompt contracts and established behaviour.
- Data boundaries, consent, owner scoping and privacy.

Student Mode assignments may audit, test, benchmark, review content accuracy, measure accessibility/performance, and propose improvements around these invariants. Do not treat the allocation as permission to redesign protected surfaces or alter data boundaries. Keep the current workstream registry read-only until a separately reviewed, narrowly scoped write policy is approved.

## Carryover acceptance before a record enters the new ledger

For every legacy candidate:

1. Confirm its stable ID appears exactly once across the active and reserve source files.
2. Confirm the workstream matches the founder-approved 11-workstream registry.
3. Re-read its source paths and acceptance criteria against current main; stale historical evidence must remain labelled historical.
4. Check for duplicate intent and overlapping conflict keys against all other assignments.
5. Preserve original status and evidence; do not convert “planned”, “CI passed”, “preview ready”, “browser accepted”, or “released” into one another.
6. Give the successor record a measurable next action and explicit remaining blocker.
7. Do not count a task as implemented, verified, or released merely because a branch, PR, plan, or test exists.

## Canonical successor ledger still required

The canonical ledger must contain exactly 500 unique actionable assignment records and, at minimum, these fields:

- Stable ID and workstream.
- Owner and priority.
- Measurable acceptance criteria.
- Dependencies and conflict key.
- Status with separate proposed / assigned / implemented / CI-tested / preview-verified / browser-device-verified / production-released states.
- Branch, PR and exact commit when applicable.
- Exact-head test/build evidence.
- Remaining blocker and next action.

The final validator must prove:

- Exactly 500 records and 500 unique IDs.
- Exactly 60 Student Mode records.
- Exactly 44 records in each of the other ten workstreams.
- Every record has all required fields.
- No duplicate assignment intent or conflicting active write scope.
- All 100 legacy IDs are either preserved as audited carryovers or explicitly cross-referenced to a replacement without erasing their history.
- Student Mode's protected invariants and read-only policy remain intact.

Until that canonical file and validator exist and pass, the programme's detailed assignment count remains **unreconciled**. This document is a transparent crosswalk only; it does not claim that 500 assignments have been created or completed.
