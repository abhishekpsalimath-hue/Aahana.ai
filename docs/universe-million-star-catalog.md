# Aahana Universe — Million-star catalog

This module establishes a deterministic procedural catalog of up to **1,000,000 stars**.

## Rendering contract

- Catalog size is logical; generate and upload bounded chunks (maximum 100,000 stars).
- Each chunk contains typed position, RGB colour, point-size and opacity attributes.
- Per-star generation is seeded by its global catalog index, so chunk boundaries do not change the result.
- Distribution covers the full sphere, with a denser galactic-plane band and a diffuse halo.
- The module does not create one JavaScript object or scene node per star.

## Integration still required

The renderer must consume chunks through GPU point buffers / instanced batches, apply view-frustum and distance LOD, and cap visible point density on mobile. This module alone does **not** make one million stars visible in the live app. Verify frame time, memory, thermal behavior and visual quality on real desktop and Android devices before enabling the full catalog by default.
