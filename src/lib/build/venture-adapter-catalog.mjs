export const BII_SHARED_IDENTITY = Object.freeze({
  id: "bii",
  displayName: "Bii",
  character: "bee",
});

const ADAPTERS = [
  {
    ventureId: "aahana",
    displayName: "Aahana AI",
    surface: "personal-assistant-and-student-mode",
    capabilities: ["assistant", "student-safe-assistance", "research", "creation", "productivity", "approved-task-execution"],
  },
  {
    ventureId: "butti",
    displayName: "BUTTI",
    surface: "creator-and-educator",
    capabilities: ["learning", "content-creation", "publishing-workflows", "community-support"],
  },
  {
    ventureId: "bandi",
    displayName: "BANDI",
    surface: "customer-and-driver",
    capabilities: ["ride-lifecycle-support", "dispatch-operations-assistance", "issue-resolution"],
  },
  {
    ventureId: "s avora".replace(" ", ""),
    displayName: "SavorA",
    surface: "food-discovery-and-operations",
    capabilities: ["food-discovery", "ordering-assistance", "merchant-operations", "delivery-operations"],
  },
  {
    ventureId: "saarth",
    displayName: "SAARTH Technologies",
    surface: "executive-and-company-operations",
    capabilities: ["executive-operations", "cross-venture-reporting", "coordination", "knowledge-retrieval"],
  },
].map((adapter) => Object.freeze({
  ...adapter,
  capabilities: Object.freeze([...adapter.capabilities]),
  enabled: false,
  executionEnabled: false,
}));

const BY_ID = new Map(ADAPTERS.map((adapter) => [adapter.ventureId, adapter]));

export function listBiiVentureAdapters() {
  return ADAPTERS;
}

export function getBiiVentureAdapter(ventureId) {
  return typeof ventureId === "string" ? BY_ID.get(ventureId) ?? null : null;
}

/** Catalog metadata only. It grants no access and cannot activate an adapter. */
export function isBiiAdapterCapabilityListed(ventureId, capability) {
  const adapter = getBiiVentureAdapter(ventureId);
  return Boolean(adapter && typeof capability === "string" && adapter.capabilities.includes(capability));
}
