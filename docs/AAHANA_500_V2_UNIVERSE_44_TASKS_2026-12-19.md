# Universe — 44-task evidence-based workstream inventory

Date: 2026-12-17
Programme: Aahana 500-task successor, allocation from issue #564.
Baseline: `main` at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`.
Branch: `audit/500-task-reconciliation-20261217`.
Owner for all proposed work: Aahana engineering (individual owner assignment remains pending).

## Founder acceptance boundary

Universe is **not accepted** (issue #577). Required direction is a genuinely immersive continuous 360° all-sky environment with spatial depth, approaching stars/parallax, volumetric and distinct nebulae, distant galaxies and clusters, non-repeated celestial bodies, exactly one of each eight named planets, no colored-bubble substitute, no opaque black wash, and no zoom/reset controls. Mobile orbit must coexist with native scrolling. Preserve the product shell and Student Mode.

A green CI run or READY Preview does not constitute visual acceptance. Authenticated desktop and mid-range Android evidence plus explicit founder sign-off are required before promotion.

## Evidence inspected

- `src/components/aahana-universe-environment.jsx`, `universe-scene.jsx`, `cosmic-horizon-explorer.jsx`.
- `src/lib/universe/*`: all-sky starfield, starfield, dust, frame policy, render quality, object info, orbital mechanics, solar-system data and touch gesture policy.
- Draft PRs #578–#587 include overlapping orbit, all-sky, nebula volume, galaxy depth, spiral stellar disk and object-selection work. PR #584 is the strongest current integration candidate but remains draft and lacks visual/device acceptance.
- PR #559 is stale-base CSS-only and is not acceptance of the 360° redesign.

## Inventory

All 44 records are **proposed**. Existing CI/Preview evidence is baseline only and is not founder visual acceptance.

| ID | Priority | Measurable acceptance criteria | Source paths | Dependencies / conflict key | Status, evidence, blocker and next action |
|---|---|---|---|---|---|
| `UN-001` | P1 | All-sky starfield covers every tested direction across 8 octants and 8 latitude bands with no unpopulated sector. | `all-sky-starfield-data.mjs; all-sky-starfield-data.test.mjs` | UN-002; all-sky coverage | proposed; reconcile PR #580 test evidence. |
| `UN-002` | P1 | Starfield generation is deterministic for a fixed seed and produces stable, bounded star counts. | `starfield-data.mjs; starfield-data.test.mjs; all-sky-starfield-data.mjs` | UN-001; seeded distribution | proposed; add seed and bound assertions. |
| `UN-003` | P1 | Distinct star layers have measurable depth bands and parallax response rather than a single flat backdrop. | `aahana-universe-environment.jsx; starfield-data.mjs` | UN-004; depth model | proposed; PR #509 and #580 overlap; inspect combined current implementation. |
| `UN-004` | P1 | Approaching-star effect visibly changes position/scale with depth while recycling particles without popping or duplicate flashes. | `aahana-universe-environment.jsx; cosmic-dust-field.mjs` | UN-003; approach animation | proposed; add deterministic particle lifecycle tests and visual capture. |
| `UN-005` | P2 | Cosmic dust density remains bounded and spatially coherent across orbit, resize and visibility changes. | `cosmic-dust-field.mjs; cosmic-dust-field.test.mjs` | UN-004; dust field | proposed; extend distribution tests. |
| `UN-006` | P1 | Five major nebulae use volumetric depth profiles with distinct silhouettes and density distributions, not flat plane cards. | `aahana-universe-environment.jsx; nebula-volume-data.mjs; PR #584` | UN-007; nebula volume | proposed; PR #584 has CI/Preview evidence but no visual acceptance. |
| `UN-007` | P1 | Nebula ellipsoid bounds and particle coordinates remain inside the intended volume for every generated sample. | `nebula-volume-data.mjs; nebula-volume-data.test.mjs` | UN-006; geometry bounds | proposed; reconcile PR #584's corrected bounds and tests. |
| `UN-008` | P2 | Nebula structures remain visually distinct in scale, density and morphology without collapsing into repeated colored bubbles. | `aahana-universe-environment.jsx; nebula-volume-data.mjs` | UN-006; morphology quality | proposed; requires visual review against founder direction. |
| `UN-009` | P1 | Distant galaxies use depth-aware stellar disks with distinct spiral/elliptical/irregular morphology and no flat billboard substitution. | `aahana-universe-environment.jsx; galaxy-stellar-depth-data.mjs; PR #584` | UN-010; galaxy geometry | proposed; PR #584 integration candidate lacks device visual acceptance. |
| `UN-010` | P1 | Galaxy stellar depth particles remain parented to their galaxy mesh so cluster transforms move stars and structure together. | `aahana-universe-environment.jsx; galaxy-stellar-depth-data.mjs` | UN-009; transform hierarchy | proposed; inspect PR #584 exact-head implementation and test transforms. |
| `UN-011` | P2 | Galaxy arms, bulges and disks use coherent density distributions and no visible duplicated particle clusters. | `galaxy-stellar-depth-data.mjs; galaxy-stellar-depth-data.test.mjs` | UN-009; galaxy distribution | proposed; add overlap and morphology tests. |
| `UN-012` | P2 | Celestial object catalogue has unique stable IDs and no duplicate named planets or repeated object identity. | `solar-system-data.mjs; solar-system-data.test.mjs; object-info.mjs` | UN-013; object identity | proposed; extend uniqueness test across scene object registry. |
| `UN-013` | P1 | The eight named planets remain present exactly once and in correct order/identity; no extra duplicate planet meshes are introduced. | `solar-system-data.mjs; aahana-universe-environment.jsx` | UN-012; planetary uniqueness | proposed; preserve current eight-planet baseline. |
| `UN-014` | P2 | Non-planet deep-space structures include galaxies, clusters and nebulae beyond the solar system with distinct metadata and selection identity. | `aahana-universe-environment.jsx; object-info.mjs` | UN-012; object catalogue | proposed; PR #587 selection feature remains draft. |
| `UN-015` | P2 | Selecting a deep-space object shows accurate identity and contextual facts without changing camera state unexpectedly. | `object-info.mjs; aahana-universe-environment.jsx; PR #587` | UN-014; selection UX | proposed; add selection-state and content review. |
| `UN-016` | P1 | Camera yaw remains continuous across full rotations and pitch remains within safe bounds without snap-back. | `orbital-mechanics.mjs; PR #579; PR #586` | UN-017; orbit continuity | proposed; reconcile #579/#586 overlapping orbit changes. |
| `UN-017` | P1 | Orbit state remains numerically stable over long sessions and repeated drag gestures; no drift or discontinuity after thousands of updates. | `orbital-mechanics.mjs; PR #586` | UN-016; long-session stability | proposed; exact-head CI exists for PR #586; visual/device evidence pending. |
| `UN-018` | P1 | Desktop pointer drag orbits the full sky smoothly and releases pointer capture safely when pointer leaves the canvas. | `aahana-universe-environment.jsx; touch-orbit-gesture.mjs` | UN-016; pointer interaction | proposed; add browser interaction tests. |
| `UN-019` | P1 | Mobile single-finger orbit coexists with native vertical page scrolling; gestures classify consistently at touch start and release. | `touch-orbit-gesture.mjs; touch-orbit-gesture.test.mjs; aahana-universe-environment.jsx` | UN-020; touch-scroll policy | proposed; existing tests baseline; mid-range Android review required. |
| `UN-020` | P2 | Touch gesture thresholds distinguish intentional orbit from taps, vertical scroll and multi-touch without sticky capture. | `touch-orbit-gesture.mjs` | UN-019; gesture classification | proposed; add noisy/slow diagonal gesture fixtures. |
| `UN-021` | P1 | No zoom-in, zoom-out or Reset View controls are rendered anywhere in the Universe experience. | `universe-controls-absence.test.mjs; assistant-workspace.jsx; aahana-universe-environment.jsx` | UN-022; prohibited controls | production-released on main `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`; source-level regression test verifies absence of controls and obsolete camera event handlers; Production deployment `dpl_9agSMQMqGdXG8xXDope4JhUABDAe` is READY. PR #529 also contains additional stale layout changes and remains open for separate review. |
| `UN-022` | P1 | No opaque black wash, navigation strip or overlay obscures the Universe scene on desktop or mobile. | `assistant-workspace.jsx; globals.css; aahana-universe-environment.jsx; PR #559` | UN-021; overlay regression | proposed; PR #559 stale-base CSS-only and not visual accepted. |
| `UN-023` | P1 | Universe remains a continuous 360° environment with orbit in all directions, not a rotating flat backdrop or limited carousel. | `aahana-universe-environment.jsx; universe-scene.jsx` | UN-001..020; 360° acceptance | proposed; founder explicitly rejected current visual design; screenshot/device proof required. |
| `UN-024` | P2 | Camera initial orientation, orbit speed and pitch limits feel deliberate and preserve access to celestial objects across the full sphere. | `aahana-universe-environment.jsx; orbital-mechanics.mjs` | UN-016; camera tuning | proposed; tune only after desktop/Android visual review. |
| `UN-025` | P1 | Render profile selects quality tiers using actual device capability signals and keeps modern phones on full 3D when capable. | `render-quality.mjs; render-quality.test.mjs; aahana-universe-environment.jsx` | UN-026; device quality | proposed; profile mid-range Android. |
| `UN-026` | P1 | Frame scheduler pauses or reduces work when tab is hidden, scene is offscreen or reduced-motion preference is enabled. | `frame-policy.mjs; frame-policy.test.mjs; aahana-universe-environment.jsx` | UN-025; render lifecycle | proposed; preserve static redraw and resume tests. |
| `UN-027` | P1 | WebGL context loss and renderer initialization failure produce a visible, accessible fallback and recover cleanly when context returns. | `aahana-universe-environment.jsx; universe-scene.jsx` | UN-025; WebGL recovery | proposed; add simulated context-loss tests. |
| `UN-028` | P2 | Resize and orientation changes update renderer size, camera aspect and pixel ratio without memory leaks or stretched geometry. | `aahana-universe-environment.jsx; universe-scene.jsx` | UN-025; resize lifecycle | proposed; add repeated resize browser test. |
| `UN-029` | P2 | GPU resources, geometries, materials, textures, event listeners and animation frames are disposed on unmount. | `aahana-universe-environment.jsx; universe-scene.jsx` | UN-026; resource cleanup | proposed; audit teardown and add lifecycle tests. |
| `UN-030` | P1 | Mid-range Android sustains agreed frame-time and memory budgets during orbit, star approach and selected-object interactions. | `aahana-universe-environment.jsx; render-quality.mjs` | UN-025..029; mobile performance | proposed; capture device profiling evidence. |
| `UN-031` | P2 | Reduced-motion mode preserves navigable static celestial context without continuous animation or loss of essential information. | `frame-policy.mjs; aahana-universe-environment.jsx` | UN-026; reduced motion | proposed; add visual and preference tests. |
| `UN-032` | P2 | All celestial selection targets have accessible labels and keyboard/tap alternatives; interaction is not pointer-only. | `assistant-workspace.jsx; object-info.mjs; aahana-universe-environment.jsx` | UN-015; accessibility | proposed; add keyboard and screen-reader acceptance. |
| `UN-033` | P2 | Selected-object information uses concise, fact-checked descriptions and labels model-dependent or uncertain astronomical values. | `object-info.mjs` | UN-015; astronomy content QA | proposed; review content against trusted astronomy references. |
| `UN-034` | P2 | Universe controls and object-selection UI remain usable at 360–430 CSS-pixel widths without covering the orbit canvas. | `assistant-workspace.jsx; globals.css` | UN-021; mobile layout | proposed; device screenshot assertions. |
| `UN-035` | P2 | Universe scene avoids visual repetition in nebula silhouettes, galaxy morphology, star clusters and planet materials across the same viewport. | `aahana-universe-environment.jsx; solar-system-data.mjs; nebula-volume-data.mjs; galaxy-stellar-depth-data.mjs` | UN-008..014; visual uniqueness | proposed; visual review and perceptual similarity checks. |
| `UN-036` | P2 | Astronomical scale and orbit relationships are clearly framed as illustrative where rendering distances are compressed or non-scale. | `orbital-mechanics.mjs; solar-system-data.mjs; object-info.mjs` | UN-013; scientific accuracy | proposed; audit labels/tooltips for scale disclaimers. |
| `UN-037` | P1 | All-sky, star-depth, orbit, object-uniqueness and prohibited-control regression tests run on the exact integrated candidate head. | `src/lib/universe/*; universe-controls-absence.test.mjs` | UN-001..036; test gate | proposed; consolidate overlapping PR #580/#579/#584/#585/#586/#587. |
| `UN-038` | P1 | Integrated Universe candidate has exact-head CI and production build success; isolated PR successes are not substituted for the combined head. | `aahana-universe-environment.jsx; src/lib/universe/*` | UN-037; exact-head CI | proposed; rerun after final consolidation. |
| `UN-039` | P1 | Integrated Universe candidate has a READY exact-head Preview with runtime logs checked for client/server errors. | `Vercel Preview; aahana-universe-environment.jsx` | UN-038; preview | proposed; conserve Hobby preview quota; wait for confirmed headroom. |
| `UN-040` | P1 | Authenticated desktop visual review proves 360° orbit, depth, distinct nebula/galaxy morphology, no prohibited controls and no black overlay. | `assistant-workspace.jsx; aahana-universe-environment.jsx` | UN-039; desktop visual acceptance | proposed; screenshots/video and founder sign-off required. |
| `UN-041` | P1 | Authenticated mid-range Android review proves touch orbit/scroll coexistence, depth, no overlay, acceptable frame time and no GPU failure. | `assistant-workspace.jsx; aahana-universe-environment.jsx` | UN-039; Android visual acceptance | proposed; real-device evidence required. |
| `UN-042` | P1 | Universe remains compatible with the existing product shell and does not change protected Student Mode layouts, navigation, routes or data boundaries. | `assistant-workspace.jsx; app/learn/*` | UN-040..041; regression boundary | proposed; cross-workstream regression review. |
| `UN-043` | P1 | Founder explicitly accepts the visual design after reviewing the exact Preview screenshots/video; CI or preview readiness alone is insufficient. | `issue #577; exact Preview artifacts` | UN-040..042; founder approval | proposed; founder visual sign-off pending. |
| `UN-044` | P1 | Production promotion occurs only after independent review, exact-head CI/build, READY preview, desktop/Android acceptance and post-deploy alias/runtime verification. | `issue #577; Vercel deployment evidence` | UN-037..043; release gate | proposed; no merge or promotion authorized by this inventory. |

## Workstream accounting

- Required Universe allocation: 44.
- Records in this inventory: 44.
- Proposed: 43.
- Production-released: 1 (`UN-021`).
- Assigned / implemented-only / CI-tested / preview-verified / browser/device-verified: 0.
- Two remaining workstreams still require separate audits and 44 records each.


---

## V2 current-main reconciliation note

This V2 copy preserves the V1 workstream inventory and its original evidence baseline. The source inspection recorded in this file was performed against main at `bab4713ea13e2c26ba79f3eb4d33f0845e7d2b15`; it is not represented as a fresh line-by-line audit of current main at `89f7c4419ad531bb91e70c65b220a408fc8552d8`. V2 task status changes, current-main candidate heads and verification blockers are recorded in `docs/AAHANA_500_TASK_MASTER_LEDGER_V2_2026-12-19.md`. Historical V1 files remain unchanged.
