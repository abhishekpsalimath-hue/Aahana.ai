# Aahana AI — 15,000-task engineering programme (successor V1)

- Authority: founder directive [issue #797](https://github.com/abhishekpsalimath-hue/Aahana.ai/issues/797).
- Historical continuity: preserve issue #740, PR #741, the 1,500-programme records, and all V1–V4 500-task ledgers, IDs, branches, PRs, commits and evidence unchanged.
- This is a new versioned successor. It does not rewrite or silently supersede historical artifacts.
- Status at inception: allocation is authorized; the full repository/issue/PR/test audit and 15,000-record instantiation are incomplete. This file is not a claim that 15,000 assignments exist or are complete.
- Baseline main: `89f7c4419ad531bb91e70c65b220a408fc8552d8`.

## 1. Exact allocation

| Programme | Share | Target assignments | Grounded records instantiated in this file |
|---|---:|---:|---:|
| Student Mode | 30% | 4,500 | 0 |
| Core Intelligence | 35% | 5,250 | 0 |
| Aahana Flow | 10% | 1,500 | 0 |
| Aahana Shield | 15% | 2,250 | 0 |
| Experience & Visual Engineering | 10% | 1,500 | 1 |
| **Total** | **100%** | **15,000** | **1** |

Targets are exact allocation requirements, not assignment records. Do not use placeholders, ranges, reserved IDs, estimates or capacity rows to inflate the instantiated count.

## 2. Stable ID namespaces

- Student Mode: `SM15-00001` through `SM15-04500`
- Core Intelligence: `CI15-00001` through `CI15-05250`
- Aahana Flow: `FL15-00001` through `FL15-01500`
- Aahana Shield: `SH15-00001` through `SH15-02250`
- Experience & Visual Engineering: `EV15-00001` through `EV15-01500`

An ID may be instantiated only when backed by a distinct source path, observed defect, test gap, issue/PR, user-visible gap or verified requirement. These ranges define the namespace only; they are not records.

## 3. Required record fields

Every instantiated assignment must include: stable ID; programme/category; owner; priority; grounding evidence; measurable acceptance criteria; dependencies; path conflict key; status; branch/PR/commit; exact-head CI/test/build run IDs and outcomes; exact-head preview deployment ID/SHA/state; authenticated desktop and Android/mobile evidence where applicable; production deployment/alias/runtime evidence; blocker; next action.

Statuses are separate evidence stages: proposed, assigned, implemented, CI-tested, preview-verified, browser/device-verified and production-released. Do not advance a status because a later stage is expected.

## 4. First grounded record

| Field | Evidence |
|---|---|
| Stable ID | `EV15-00001` |
| Programme/category | Experience & Visual Engineering / Universe entry and route reachability |
| Owner | Aahana engineering |
| Priority | P0 user-visible access gap |
| Source / requirement | `src/app/universe-lab/page.jsx` redirected users to `/` rather than mounting the existing Universe explorer. Workspace desktop and compact/mobile navigation lacked a Universe destination. Founder directive #797 requires a first-class, usable Universe experience. |
| Acceptance criteria | (1) `/universe-lab` mounts the existing UniverseLab component and does not redirect away. (2) Desktop workspace navigation exposes Universe. (3) Compact/mobile workspace navigation exposes Universe. (4) Student Mode route and protected structure remain unchanged. (5) Exact-head route regression test, full test suite and production build pass. (6) Fresh preview SHA matches the tested head. (7) Authenticated desktop and Android/mobile acceptance verifies navigation, deep link and return to Assistant without losing session. (8) Independent review and release gates pass before production promotion. |
| Dependencies | Existing UniverseLab implementation and authenticated Assistant workspace |
| Conflict key | `src/app/universe-lab/page.jsx + src/app/assistant-workspace.jsx` |
| Status | preview-verified |
| Branch / PR / commit | `feat/universe-soul-360-entry` / [PR #796](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/796) / current exact head `36b31b9c861f2d7f4956be64f2061daa32e1b09d`; includes route regression tests and a bounded, URL-encoded handoff from Universe companion/creation/comparison actions into the Assistant prompt field. User must explicitly press Send; handoff itself triggers no provider call. |
| CI/build evidence | Current exact head: workflows 51127629800 (full test suite and production build), 51127629815 (private image-upscale tests plus application suite/build), and 51127629860 (interactive experience lab suite/build) all completed successfully. Check runs 157889533133, 157889533055 and 157889533047 each report success. The intermediate head `45f2acf86fbd7e9909b7c7e46b9ce06a08062bc2` had an over-broad test assertion; it was narrowed and the current exact head passed. |
| Preview evidence | Exact-head preview: deployment `dpl_AA6Hibh1J5bWEm7YhRsponUwTsSS`, READY, commit SHA `36b31b9c861f2d7f4956be64f2061daa32e1b09d`; preview alias `aahana-ai-git-feat-univ-737ec8-abhishekpsalimath-8291s-projects.vercel.app`. An earlier automatic deployment attempt hit `api-deployments-free-per-day`; no manual retry was made. A later Git-triggered deployment for the current exact head completed READY. |
| Browser/device evidence | Not supplied; authenticated desktop and Android/mobile acceptance outstanding |
| Production status | Not released; production remains on main `89f7c4419ad531bb91e70c65b220a408fc8552d8` |
| Blocker | Independent review, authenticated desktop/Android acceptance, full visual/performance/accessibility review. Full end-to-end image/video/research actions remain unconnected and must stay clearly marked as not started. |
| Next action | Obtain independent review and authenticated desktop/Android acceptance; complete visual, touch, keyboard, reduced-motion, WebGL fallback/context-loss and performance checks. Keep full provider-backed creation actions clearly unstarted until separately authorized. |

## 5. Protected invariants and release safety

- Student Mode layouts, navigation, learning structure, prompts, routes, data boundaries and established behaviour are protected. No redesign/regression without separate explicit approval.
- Core Intelligence must be verified end-to-end; route/UI presence is not proof of capability.
- Flow stays dry-run/review-request-only until separate execution safeguards and release gates pass.
- Shield remains evidence/review-oriented. No unapproved production security-policy, Auth, RLS, grants, schema or data changes.
- Bii remains a bee companion. Autonomous/self-build workers remain disabled until trusted identity, durable queue, atomic lease/recovery, sandbox isolation, owner approval, audit and real trigger are independently proven.
- No paid provider calls/spend, credential/provider/billing changes, external side effects, production migrations or data changes without specific authorization and verified controls.
- Production promotion requires exact-head CI/build, fresh exact-head READY preview, applicable independent review, security/data-integrity checks, no critical regressions, authenticated desktop and Android/mobile acceptance, then production READY/alias/runtime verification.

## 6. Migration and audit plan

1. Preserve and hash/verify historical 500-task V1–V4 and 1,500-task successor records; keep issue #740 and PR #741 intact.
2. Inventory current main source tree, all open/closed issues and PRs, task ledgers, tests, CI runs, previews and production evidence.
3. Map each historical assignment to the 15,000 successor by actual scope and traceability. Mapping is not a second completion credit.
4. Identify distinct unmet user-visible outcomes and instantiate grounded records only.
5. Validate exact allocation totals and unique IDs across exactly 15,000 records before claiming the ledger is complete.
6. Work in isolated branches by conflict key; do not edit overlapping paths concurrently.
7. Promote only after all release gates and post-deploy verification.

## 7. Current accounting

- Target assignments: 15,000.
- Grounded records instantiated in this initial successor file: 1.
- Remaining assignments: not yet grounded/instantiated; do not represent this as a complete task ledger.
- Implemented / CI-tested / preview-verified / browser-device-verified / production-released: track per record only; no aggregate completion is inferred from this inception checkpoint.
- Historical 500 and prior 1,500 programmes remain preserved and are not re-counted as new assignments.
