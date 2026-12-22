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
  // These are release-readiness blockers, not configuration blockers. Keep
  // them visible until a paid provider check and a playable artifact are proven.
  blockers.push("video_provider_entitlement_not_verified");
  blockers.push("video_real_output_not_verified");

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
 * Whitelist the fields safe for an authenticated status response.
 * Never expose account IDs, API tokens, provider responses, or raw errors.
 */
export function toPublicVideoGenerationStatus(status) {
  return Object.freeze({
    configured: status.enabled === true,
    code: status.code,
    message: status.message,
    provider: status.providerId,
    model: status.model,
    featureFlagEnabled: status.featureFlagEnabled === true,
    credentialsConfigured: status.credentialsConfigured === true,
    providerConfigured: status.providerConfigured === true,
    artifactPersistenceEnabled: status.artifactPersistenceEnabled === true,
    providerEntitlement: status.providerEntitlement,
    realOutputVerified: status.realOutputVerified === true,
    blockers: [...status.blockers],
  });
}
