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
| Status | implemented |
| Branch / PR / commit | `feat/universe-soul-360-entry` / [PR #796](https://github.com/abhishekpsalimath-hue/Aahana.ai/pull/796) / current exact head `c0c798f6f7f7dbb5470b2e405ee895913b59024e`; route regression test and safe Assistant handoff bridge added in later commits |
| CI/build evidence | Prior exact head `c0c798f6f7f7dbb5470b2e405ee895913b59024e`: workflows 51126779215 (full test suite/build), 51126779093 (private image-upscale + app tests/build), 51126779186 (interactive experience lab + app tests/build) all succeeded. The intermediate head `45f2acf86fbd7e9909b7c7e46b9ce06a08062bc2` failed its first CI attempt due an over-broad static assertion that matched the existing composer submit handler; the test was narrowed to the handoff effect. Current head `36b31b9c861f2d7f4956be64f2061daa32e1b09d` has fresh workflows 51127629800, 51127629815 and 51127629860 queued/in progress; no final result is claimed. |
| Preview evidence | Deployment `dpl_3KmiKupXkjDS8NdPCy7tL8QAgPT4` is READY for old SHA `8bf57db5b7690c0764c546b5c977fb07ac6fe0e6`; it does not match current head `45f2acf86fbd7e9909b7c7e46b9ce06a08062bc2`. Vercel explicitly rejected a later deployment with `api-deployments-free-per-day` (>100 in 24h; retry window 24h). No deployment retry was made; exact-head preview is blocked. |
| Browser/device evidence | Not supplied; authenticated desktop and Android/mobile acceptance outstanding |
| Production status | Not released; production remains on main `89f7c4419ad531bb91e70c65b220a408fc8552d8` |
| Blocker | Exact-head CI for current handoff head, restored Vercel deployment window, fresh exact-head preview, independent review, authenticated desktop/Android acceptance, full visual/performance/accessibility review; full end-to-end image/video/research actions remain unconnected and must stay clearly marked as not started |
| Next action | Validate the new test commit; refresh preview; obtain independent review and authenticated device evidence. |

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
