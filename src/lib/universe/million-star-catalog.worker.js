import { generateUniverseStarCatalog } from "./universe-star-catalog-generation.mjs";

self.onmessage = (event) => {
  const message = event?.data;
  if (message?.type !== "generate-universe-star-catalog") return;
  try {
    const catalog = generateUniverseStarCatalog({ count: message.target });
    self.postMessage(catalog, [
      catalog.positions.buffer,
      catalog.colors.buffer,
      catalog.sizes.buffer,
    ]);
  } catch {
    self.postMessage({ type: "error" });
  }
};
