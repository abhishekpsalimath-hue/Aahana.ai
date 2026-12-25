import { resolveVideoProvider } from "./video-provider-registry.mjs";

/**
 * Report video readiness without contacting the provider or consuming quota.
 * Credential values are never returned. Entitlement and real output are
 * intentionally separate from configuration readiness.
 */
export function getVideoGenerationReadiness(env = {}) {
  const featureFlagEnabled = env.AAHANA_VIDEO_GENERATION_ENABLED === "true";
  const credentialsConfigured = Boolean(
    typeof env.CLOUDFLARE_ACCOUNT_ID === "string" && env.CLOUDFLARE_ACCOUNT_ID.trim() &&
    typeof env.CLOUDFLARE_API_TOKEN === "string" && env.CLOUDFLARE_API_TOKEN.trim()
  );
  const providerResolution = resolveVideoProvider(env.AAHANA_VIDEO_PROVIDER);
  const providerConfigured = providerResolution.ok === true;
  const blockers = [];
  if (!featureFlagEnabled) blockers.push("video_feature_disabled");
  if (!providerConfigured) blockers.push("video_provider_unavailable");
  if (!credentialsConfigured) blockers.push("video_provider_not_configured");

  let code = "video_ready";
  let message = "Video generation is configured. Provider entitlement and a real playable output have not been verified.";
  if (!featureFlagEnabled) {
    code = "video_feature_disabled";
    message = "Video generation has not been enabled for this environment yet. No generation was started.";
  } else if (!providerConfigured) {
    code = "video_provider_unavailable";
    message = "The configured video provider is not available. No generation was started.";
  } else if (!credentialsConfigured) {
    code = "video_provider_not_configured";
    message = "Video generation is enabled in code, but its private provider connection is incomplete. No generation was started.";
  }

  return Object.freeze({
    enabled: featureFlagEnabled && providerConfigured && credentialsConfigured,
    code,
    message,
    codeReady: true,
    endpointContractReady: true,
    referenceImagePathReady: true,
    artifactDeliveryPathReady: true,
    featureFlagEnabled,
    credentialsConfigured,
    providerConfigured,
    providerId: providerConfigured ? providerResolution.provider.id : null,
    model: providerConfigured ? providerResolution.provider.model : null,
    artifactPersistenceEnabled: env.AAHANA_VIDEO_PERSISTENCE_ENABLED === "true",
    providerEntitlement: "not_verified",
    realOutputVerified: false,
    blockers: Object.freeze(blockers),
  });
}


/**
 * Serialize only public readiness fields. Keep credentials, environment values,
 * provider response details and internal resolver objects out of the API.
 */
export function toVideoGenerationReadinessResponse(status) {
  const blockers = Array.isArray(status?.blockers)
    ? status.blockers.filter((value) => typeof value === "string")
    : [];

  return Object.freeze({
    enabled: status?.enabled === true,
    code: typeof status?.code === "string" ? status.code : "video_not_ready",
    message: typeof status?.message === "string" ? status.message : "Video generation readiness is unavailable.",
    featureFlagEnabled: status?.featureFlagEnabled === true,
    credentialsConfigured: status?.credentialsConfigured === true,
    providerConfigured: status?.providerConfigured === true,
    providerId: typeof status?.providerId === "string" ? status.providerId : null,
    model: typeof status?.model === "string" ? status.model : null,
    artifactPersistenceEnabled: status?.artifactPersistenceEnabled === true,
    providerEntitlement: "not_verified",
    realOutputVerified: false,
    blockers: Object.freeze(blockers),
  });
}
