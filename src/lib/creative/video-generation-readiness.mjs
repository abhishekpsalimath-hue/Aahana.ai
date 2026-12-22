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
  let message = "Video provider configuration is present. Provider entitlement, durable job persistence, and a real playable output have not been verified.";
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
    // This flag is configuration only; it does not prove a durable adapter is installed.
    artifactPersistenceEnabled: env.AAHANA_VIDEO_PERSISTENCE_ENABLED === "true",
    durableJobPersistenceVerified: false,
    // Configuration can be enabled while the end-to-end delivery path remains unverified.
    deliveryReady: false,
    deliveryBlockers: Object.freeze(["video_job_persistence_not_verified"]),
    providerEntitlement: "not_verified",
    realOutputVerified: false,
    blockers: Object.freeze(blockers),
  });
}
