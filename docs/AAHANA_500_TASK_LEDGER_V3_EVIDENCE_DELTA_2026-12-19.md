# Aahana 500-task ledger — V3 evidence delta

Date: 2026-12-19
Authority: founder directive issue #564.
Base snapshot: `main` at `89f7c4419ad531bb91e70c65b220a408fc8552d8`.
Purpose: append-only reconciliation of verifiable activity after V2. This file does **not** replace V2, alter historical task IDs, or claim the full 500-task programme is complete.

## Reconciliation rules

- Keep V1 and V2 files and their histories unchanged.
- This delta updates only the task statuses/evidence explicitly listed below.
- A draft PR means implemented candidate, not CI-tested or complete.
- No Actions run means exact-head CI/build evidence is absent, not passed.
- A READY Preview is not authenticated browser/device acceptance.
- Student Mode protected layouts, navigation, learning structure, prompts, routes, data boundaries and established behaviour remain protected.
- No merge, production promotion, paid provider calls, production schema/Auth/RLS/grant/migration/credential changes, external side effects, or worker activation are authorized by this delta. Flow remains dry-run/review-request-only; Shield remains evidence/review-only; self-build worker remains disabled.

## Exact-main baseline

The `main` branch was rechecked on 2026-12-19 and still points to `89f7c4419ad531bb91e70c65b220a408fc8552d8`.

## Task status corrections to V2

V2's canonical master rows currently mark STU-004, STU-005 and STU-010 as proposed. Each now has an open draft PR based on the V2 current-main baseline. Update these rows in the next full ledger revision; do not rewrite V2.

| Task | Current evidence | Correct status | Exact-head verification | Blocker / next action |
|---|---|---|---|---|
| STU-004 | PR #702, branch `test/student-language-preference-validation-stu004-20261219`, head `17fcbda10a729b306cbf988eb83b9c93f9a24f9b`; 12 lines of focused validation tests in `src/lib/learning/learning-profile.test.js`. | Implemented (draft PR; test-only) | GitHub Actions workflow-run query returned no runs for exact head. No preview. | Obtain exact-head CI/build and independent review. |
| STU-005 | PR #705, branch `fix/student-ambiguous-subject-category-stu005-20261219`, head `97eb55369635e03b350f64f015609ab859202db4`; changes `src/lib/learning/learning-profile.js`, `src/lib/learning/learning-profile-category.test.js`, and `src/app/learn/learning-studio.jsx`. Fixes duplicate subject-label category resolution and preserves a valid saved category on resume. | Implemented (draft PR) | GitHub Actions workflow-run query returned no runs for exact head. No verified preview. | Obtain exact-head CI/build, inspect category/resume regression behavior, independent review, then preview. |
| STU-010 | PR #704, branch `test/student-catalogue-contract-stu010-20261219`, head `9f04cfc5f4356fe153d77efdcb743796e2c20cc2`; adds `src/lib/learning/learning-catalog-contract.test.js`. | Implemented (draft PR; test-only) | GitHub Actions workflow-run query returned no runs for exact head. Preview lookup previously returned 403; no preview evidence. | Obtain exact-head CI/build and independent review; retry preview only when permitted Vercel headroom/access exists. |

## Related open candidates — preserve existing status

| PR | Scope | Evidence snapshot | Remaining gate |
|---|---|---|---|
| #695 / STU-003 | Curriculum round-trip tests; head `6b1a6f213a2deacff46e1809086ad67f8191d8b9`. | No exact-head Actions runs reported in latest check. | CI/build, review, preview. |
| #696 / STU-009 | Unique catalogue ID tests; head `6fa34fbe580a5ce09b26589a452e81ef29c0c8d8`. | No exact-head Actions runs reported in latest check. | CI/build, review, preview. |
| #697 / STU-014 | Search relevance tests; head `e93ba2cfd2fbe8838c9cc44afec78508e6accf8c`. | No exact-head Actions runs reported in latest check. | CI/build, review, preview. |
| #699 / SA-043 | Session-revocation evidence review and focused tests; head `db7d551d3820077955ed3d60fbb4400e29808473`. | Exact-head Actions runs #50443273531 and #50443273526 succeeded; Vercel Preview READY. | Authenticated sign-out/session-revocation behavior remains untested; no completion credit. |
| #694 / Universe tablet | Head `a8b495b33d185240d7ea3ef482ad05b0ee2e6d98`. | Exact-head Actions run #50441053462 succeeded; Vercel Preview READY. | Authenticated tablet browser/device acceptance outstanding; keep draft. |
| #559 / Universe mobile | Head `1180239b10336965c4534338a148055bf82d2c5e`. | Actions run #49733724703 succeeded; Preview READY. Branch base `6f7808cc2308725ff2736094e50d1986dac4163b` is behind current main `89f7c4419ad531bb91e70c65b220a408fc8552d8`. | Reconcile/rebase on current main, rerun exact-head checks, authenticated visual acceptance. |
| #698 / V2 ledger | Head `37c3d8e549df00946137c99edf1c0a49074b9c18`. | Exact-head Actions runs #50390114468 and #50390114477 succeeded. | V2 remains a historical baseline; status corrections above belong in a successor. No preview evidence. |

## Reconciliation impact and limits

- The V2 inventory remains exactly 500 records with the approved 60/44×10 allocation. This delta does not add, remove, or renumber assignments.
- Three additional Student Mode tasks (STU-004, STU-005, STU-010) have moved from proposed to implemented-candidate status relative to V2.
- The V2 aggregate counts (466 proposed, 3 implemented draft PRs, 22 CI-tested, 9 production-released) are therefore stale as a current status summary. Do not simply change totals by arithmetic: inspect all 500 task rows and reconcile exact evidence, since several PRs may map to the same task and statuses may have advanced independently.
- No task listed here receives CI-tested, preview-verified, browser/device-verified or production-released credit unless its own exact evidence is recorded.
- No merge or production deployment was performed.

## Next actions

1. Build a full V3 master ledger by parsing all 500 V2 task rows and overlaying exact PR/commit/CI/preview evidence; preserve every V2 file.
2. Run or restore exact-head CI for PRs #695–#697 and #702, #704, #705; investigate why no workflow runs are associated with those heads.
3. Resolve STU-005 through independent review and focused test/build before preview.
4. Reconcile mobile Universe PR #559 against current main before any acceptance decision.
5. Keep tablet/mobile Universe and session-revocation candidates draft until authenticated acceptance is captured.
6. Do not promote production without the full issue #564 release gate.
