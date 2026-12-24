export function createUniverseStarCatalogDelivery() {
  let pendingCatalog = null;
  let applied = false;
  let disposed = false;

  const takePending = () => {
    if (disposed || applied || !pendingCatalog) return null;
    const catalog = pendingCatalog;
    pendingCatalog = null;
    applied = true;
    return catalog;
  };

  return Object.freeze({
    receive(catalog, contextAvailable) {
      if (disposed || applied || !catalog || typeof catalog !== "object") return null;
      pendingCatalog = catalog;
      return contextAvailable === true ? takePending() : null;
    },
    restore() {
      return takePending();
    },
    dispose() {
      disposed = true;
      pendingCatalog = null;
    },
  });
}
