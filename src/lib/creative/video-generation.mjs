import { buildVideoContinuityPrompt, buildVideoPrompt, VIDEO_DIRECTOR_PRESETS } from "./creative-director.mjs";
import { getReferenceImageDimensions } from "./image-generation.mjs";
import { compileVideoStoryboard } from "./video-storyboard.mjs";
export const VIDEO_MODEL = "xai/grok-imagine-video";
export const MAX_VIDEO_PROMPT_LENGTH = 2000;
export const MAX_VIDEO_DURATION_SECONDS = 15;
export const VIDEO_ASPECT_RATIOS = Object.freeze(["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3"]);
export const VIDEO_RESOLUTIONS = Object.freeze(["480p", "720p"]);

export function parseVideoGenerationInput(body) {
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt || prompt.length > MAX_VIDEO_PROMPT_LENGTH) {
    return { ok: false, error: "Describe the video in 1–2,000 characters." };
  }

  let storyboardPlan = null;
  if (body?.storyboard !== undefined) {
    try {
      storyboardPlan = compileVideoStoryboard(body.storyboard, prompt);
    } catch (error) {
      return { ok: false, error: error?.message || "Check the storyboard and try again." };
    }
  }

  const duration = body?.duration === undefined
    ? (storyboardPlan?.durationSeconds ?? 5)
    : body.duration;
  if (!Number.isInteger(duration) || duration < 1 || duration > MAX_VIDEO_DURATION_SECONDS) {
    return { ok: false, error: "Video duration must be between 1 and 15 seconds." };
  }

  const aspectRatio = body?.aspectRatio === undefined ? "16:9" : body.aspectRatio;
  if (!VIDEO_ASPECT_RATIOS.includes(aspectRatio)) {
    return { ok: false, error: "Choose a supported video aspect ratio." };
  }

  const resolution = body?.resolution === undefined ? "480p" : body.resolution;
  if (!VIDEO_RESOLUTIONS.includes(resolution)) {
    return { ok: false, error: "Choose 480p or 720p video resolution." };
  }

  const director = body?.director === undefined ? "cinematic" : body.director;
  if (!VIDEO_DIRECTOR_PRESETS.includes(director)) {
    return { ok: false, error: "Choose a supported video direction." };
  }
  const directedPrompt = buildVideoPrompt(prompt, director);
  const continuityPrompt = body?.continuity === undefined ? "" : buildVideoContinuityPrompt(body.continuity);
  if (continuityPrompt === null) {
    return { ok: false, error: "Check the video continuity fields and keep each to 180 characters or fewer." };
  }
  if (storyboardPlan && storyboardPlan.durationSeconds !== duration) {
    return { ok: false, error: "The selected video duration must match the total storyboard shot duration." };
  }
  const storyboardPrompt = storyboardPlan?.prompt || "";
  const finalPrompt = [directedPrompt, continuityPrompt, storyboardPrompt].filter(Boolean).join("\n\n");
  if (!directedPrompt || finalPrompt.length > MAX_VIDEO_PROMPT_LENGTH) {
    return { ok: false, error: "This video prompt is too long for the selected direction. Shorten it and try again." };
  }

  return { ok: true, prompt: finalPrompt, duration, aspectRatio, resolution, director, ...(storyboardPlan ? { storyboard: storyboardPlan } : {}) };
}


export const MAX_VIDEO_REFERENCE_IMAGE_BYTES = 2 * 1024 * 1024;
export const MAX_VIDEO_REFERENCE_IMAGE_DIMENSION = 4096;
export const MAX_VIDEO_REFERENCE_IMAGE_PIXELS = 16777216;
const VIDEO_REFERENCE_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export function validateVideoReferenceImage({ bytes, imageType, imageSize } = {}) {
  if (!VIDEO_REFERENCE_IMAGE_TYPES.has(imageType) || !(bytes instanceof Uint8Array) || !Number.isInteger(imageSize) || imageSize < 1 || imageSize > MAX_VIDEO_REFERENCE_IMAGE_BYTES || bytes.byteLength !== imageSize) return { ok: false, error: "Choose a valid PNG, JPEG or WebP reference image up to 2 MB." };
  const dimensions = getReferenceImageDimensions(bytes, imageType);
  if (!dimensions || !Number.isInteger(dimensions.width) || !Number.isInteger(dimensions.height) || dimensions.width < 1 || dimensions.height < 1 || dimensions.width > MAX_VIDEO_REFERENCE_IMAGE_DIMENSION || dimensions.height > MAX_VIDEO_REFERENCE_IMAGE_DIMENSION || dimensions.width * dimensions.height > MAX_VIDEO_REFERENCE_IMAGE_PIXELS) return { ok: false, error: "The reference image is invalid or exceeds the 4,096-pixel / 16-megapixel limit." };
  return { ok: true, dimensions };
}

export function hasCompletedVideoProviderResult(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value) &&
    value.state === "Completed" && value.result && typeof value.result === "object" &&
    !Array.isArray(value.result) && typeof value.result.video === "string" && value.result.video.trim());
}


const TRUSTED_VIDEO_HOSTS = Object.freeze([
  "examples.aig.cloudflare.com",
  "vidgen.x.ai",
]);

/**
 * Accept only HTTPS MP4 artifacts served by the documented video-provider
 * output hosts. Provider output is data, not an instruction to trust any URL.
 */
export function parseTrustedVideoArtifactUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password ||
      (url.port && url.port !== "443") || url.hash ||
      !url.pathname.toLowerCase().endsWith(".mp4")) return null;
  const host = url.hostname.toLowerCase();
  const trusted = TRUSTED_VIDEO_HOSTS.some((domain) =>
    host === domain || host.endsWith("." + domain)
  );
  return trusted ? url : null;
}

/**
 * Convert provider HTTP failures into stable, safe user-facing diagnostics.
 * Never forward provider response bodies or raw error messages to clients.
 */
export function classifyVideoProviderFailure(status) {
  if (status === 402) {
    return {
      status: 503,
      code: "video_provider_credits_exhausted",
      message: "The video provider has insufficient credits. Restore Cloudflare Workers AI credits, then try again.",
    };
  }
  if (status === 401 || status === 403) {
    return {
      status: 503,
      code: "video_provider_credentials_rejected",
      message: "The video provider connection needs attention. No further generation was attempted.",
    };
  }
  if (status === 429) {
    return {
      status: 429,
      code: "video_provider_rate_limited",
      message: "The video service has reached its current usage limit. Please try again later.",
    };
  }
  if (status >= 500) {
    return {
      status: 503,
      code: "video_provider_unavailable",
      message: "The video service is temporarily unavailable. Please try again later.",
    };
  }
  return {
    status: 502,
    code: "video_provider_generation_failed",
    message: "Aahana could not generate that video. Please review the prompt and try again.",
  };
}
