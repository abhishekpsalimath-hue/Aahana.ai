# Aahana Universe — Million-star catalog

The Universe renderer now integrates a deterministic procedural catalog supporting up to **1,000,000 logical stars**.

## Rendering contract

- Generate catalog entries in bounded CPU chunks of at most 100,000 stars.
- Each chunk contains typed position, RGB colour, point-size and opacity attributes.
- Per-star generation is seeded by its global catalog index, so chunk boundaries do not change the result.
- Distribution covers the full sphere, with a denser galactic-plane band and a diffuse halo.
- The renderer uploads the desktop catalog as one GPU `THREE.Points` cloud; it does not create one JavaScript object or scene node per star.
- Desktop target: 1,000,000 rendered points. Compact/mobile currently caps the same deterministic catalog at 180,000 points using the compact breakpoint.

## Verification still required

The code and unit tests establish bounded generation, deterministic chunk boundaries, range safety and renderer integration. They do **not** establish real-device performance. The compact/mobile cap is a conservative breakpoint policy, not a benchmark-derived device tier. Before enabling or tuning this by default, measure frame time, memory, thermal behaviour and visual quality on authenticated desktop and Android devices, including reduced-motion and WebGL fallback/context-loss paths.
