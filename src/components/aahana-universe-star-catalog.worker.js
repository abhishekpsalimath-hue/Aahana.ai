import { createUniverseStarCatalogData } from "../lib/universe/star-catalog-generation.mjs";

self.onmessage = (event) => {
  if (event?.data?.type !== "generate-universe-star-catalog") return;
  const target = event.data.target;
  try {
    const catalog = createUniverseStarCatalogData({ count: target });
    self.postMessage(
      { type: "universe-star-catalog-ready", buffers: catalog },
      [catalog.positions.buffer, catalog.colors.buffer, catalog.sizes.buffer],
    );
  } catch {
    self.postMessage({ type: "error" });
  }
};
