import { resolveVideoProvider } from "./video-provider-registry.mjs";

export function getVideoGenerationReadiness(env = {}) {
  if (env.AAHANA_VIDEO_GENERATION_ENABLED !== "true") {
    return Object.freeze({
      enabled: false,
      code: "video_feature_disabled",
      message: "Video generation has not been enabled for this environment yet. No generation was started.",
    });
  }

  const providerResolution = resolveVideoProvider(env.AAHANA_VIDEO_PROVIDER);
  if (!providerResolution.ok) {
    return Object.freeze({
      enabled: false,
      code: "video_provider_unavailable",
      message: "The configured video provider is not available. No generation was started.",
    });
  }

  if (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_API_TOKEN) {
    return Object.freeze({
      enabled: false,
      code: "video_provider_not_configured",
      message: "Video generation is enabled in code, but its private provider connection is incomplete. No generation was started.",
    });
  }

  return Object.freeze({
    enabled: true,
    code: "video_ready",
    message: "Video generation is ready.",
  });
}
