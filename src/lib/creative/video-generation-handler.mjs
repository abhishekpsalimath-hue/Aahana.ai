import {
  parseVideoGenerationInput,
  validateVideoReferenceImage,
  hasCompletedVideoProviderResult,
  parseTrustedVideoArtifactUrl,
  getSafeVideoProviderDiagnostics,
} from "./video-generation.mjs";
import { resolveVideoProvider, validateVideoProviderRequest } from "./video-provider-registry.mjs";
import { getVideoGenerationReadiness } from "./video-generation-readiness.mjs";
import { readBoundedRequestBody, readBoundedResponseJson } from "../http/bounded-request-body.mjs";

const ALLOWED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_VIDEO_REQUEST_BYTES = MAX_IMAGE_BYTES + 128 * 1024;
const jsonResponse = (body, init) => Response.json(body, init);

/**
 * Build the authenticated video-generation endpoint with explicit external
 * dependencies. Production supplies Supabase/Next adapters; tests supply
 * deterministic fakes and never contact a paid provider.
 */
export function createVideoGenerationHandler({
  createClient,
  reserveDailyAiRequest,
  persistGeneratedVideoArtifact,
  fetchImpl = (...args) => fetch(...args),
  getEnv = () => process.env,
  json = jsonResponse,
  logger = console,
} = {}) {
  if (typeof createClient !== "function" ||
      typeof reserveDailyAiRequest !== "function" ||
      typeof persistGeneratedVideoArtifact !== "function" ||
      typeof fetchImpl !== "function" ||
      typeof getEnv !== "function" ||
      typeof json !== "function") {
    throw new TypeError("Video generation handler dependencies are incomplete.");
  }

  return async function POST(request) {
    let supabase;
    let user;
    try {
      supabase = await createClient();
      const { data: { user: authenticatedUser } = {}, error: authError } = await supabase.auth.getUser();
      if (authError || !authenticatedUser) {
        return json({ error: "Please sign in to generate a video." }, { status: 401 });
      }
      user = authenticatedUser;
    } catch {
      logger.error?.("Aahana video authentication verification failed.");
      return json({ error: "Authentication could not be verified. Please try again." }, { status: 503 });
    }

    // Paid video inference stays fail-closed until explicitly enabled and fully configured.
    const env = getEnv();
    const readiness = getVideoGenerationReadiness(env);
    if (!readiness.enabled) {
      return json({ error: readiness.message, code: readiness.code }, { status: 503 });
    }

    const accountId = env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = env.CLOUDFLARE_API_TOKEN;
    const contentType = request.headers.get("content-type") || "";
    if (!/^multipart\/form-data;\s*boundary=(?:"[^"]+"|[^;]+)$/i.test(contentType)) {
      return json({ error: "Invalid video request." }, { status: 400 });
    }

    const boundedBody = await readBoundedRequestBody(request, MAX_VIDEO_REQUEST_BYTES);
    if (request.signal.aborted) return json({ error: "Video generation cancelled." }, { status: 499 });
    if (!boundedBody.ok) {
      return json(
        { error: boundedBody.reason === "too-large" ? "The video request exceeds the 2 MB image-upload limit." : "Invalid video request." },
        { status: boundedBody.reason === "too-large" ? 413 : 400 },
      );
    }

    let input;
    let imageFile = null;
    try {
      const form = await new Response(boundedBody.bytes, { headers: { "content-type": contentType } }).formData();
      input = parseVideoGenerationInput({
        prompt: form.get("prompt"),
        duration: form.get("duration") === null ? undefined : Number(form.get("duration")),
        aspectRatio: form.get("aspectRatio") ?? undefined,
        resolution: form.get("resolution") ?? undefined,
        director: form.get("director") ?? undefined,
        continuity: (() => {
          const raw = form.get("continuity");
          if (raw === null) return undefined;
          if (typeof raw !== "string" || raw.length > 2048) throw new Error("Invalid continuity plan");
          return JSON.parse(raw);
        })(),
        storyboard: (() => {
          const raw = form.get("storyboard");
          if (raw === null) return undefined;
          if (typeof raw !== "string" || raw.length > 12000) throw new Error("Invalid storyboard");
          return JSON.parse(raw);
        })(),
      });
      imageFile = form.get("image");
    } catch {
      return json({ error: "Invalid video request." }, { status: 400 });
    }
    if (request.signal.aborted) return json({ error: "Video generation cancelled." }, { status: 499 });
    if (!input.ok) return json({ error: input.error }, { status: 400 });

    const providerResolution = resolveVideoProvider(env.AAHANA_VIDEO_PROVIDER);
    if (!providerResolution.ok) {
      return json({ error: "The configured video provider is unavailable." }, { status: 503 });
    }
    const provider = providerResolution.provider;
    const capabilityCheck = validateVideoProviderRequest(provider, {
      prompt: input.prompt,
      duration: input.duration,
      aspectRatio: input.aspectRatio,
      resolution: input.resolution,
      hasReferenceImage: Boolean(imageFile),
    });
    if (!capabilityCheck.ok) return json({ error: capabilityCheck.error }, { status: 400 });

    if (imageFile && (typeof imageFile.arrayBuffer !== "function" ||
        !ALLOWED_IMAGE_TYPES.has(imageFile.type) || imageFile.size < 1 || imageFile.size > MAX_IMAGE_BYTES)) {
      return json({ error: "Choose a PNG, JPEG or WebP image up to 2 MB." }, { status: 400 });
    }

    let imageBytes = null;
    if (imageFile) {
      try {
        imageBytes = new Uint8Array(await imageFile.arrayBuffer());
      } catch {
        return json({ error: "Could not read the reference image." }, { status: 400 });
      }
      if (request.signal.aborted) return json({ error: "Video generation cancelled." }, { status: 499 });
      const validation = validateVideoReferenceImage({
        bytes: imageBytes,
        imageType: imageFile.type,
        imageSize: imageFile.size,
      });
      if (!validation.ok) return json({ error: validation.error }, { status: 400 });
    }

    let quota;
    try {
      quota = await reserveDailyAiRequest(supabase);
    } catch {
      logger.error?.("Aahana video quota reservation failed.");
      return json({
        error: "Aahana could not verify your daily request allowance. Please try again shortly.",
        code: "AI_QUOTA_CHECK_UNAVAILABLE",
      }, { status: 503 });
    }
    if (!quota.ok) {
      if (quota.status === 503) logger.error?.("Aahana video quota reservation failed.");
      return json({
        error: quota.error,
        code: quota.code,
        ...(quota.status === 429 ? { requestsUsed: quota.requestsUsed, requestsLimit: quota.requestsLimit } : {}),
      }, { status: quota.status });
    }

    let temporaryObjectPath = null;
    try {
      const providerInput = {
        prompt: input.prompt,
        duration: input.duration,
        aspect_ratio: input.aspectRatio,
        resolution: input.resolution,
      };

      if (imageFile) {
        const extension = imageFile.type === "image/png" ? "png" : imageFile.type === "image/webp" ? "webp" : "jpg";
        temporaryObjectPath = `${user.id}/personal/video-input-${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage.from("aahana-private").upload(
          temporaryObjectPath,
          imageBytes,
          { contentType: imageFile.type, upsert: false },
        );
        if (request.signal.aborted) return json({ error: "Video generation cancelled." }, { status: 499 });
        if (uploadError) {
          logger.error?.("Aahana video input upload failed.");
          return json({ error: "Could not securely prepare the reference image." }, { status: 400 });
        }
        const { data: signed, error: signedError } = await supabase.storage
          .from("aahana-private").createSignedUrl(temporaryObjectPath, 300);
        if (signedError || !signed?.signedUrl) {
          return json({ error: "Could not securely access the reference image." }, { status: 500 });
        }
        providerInput.image = { url: signed.signedUrl };
      }

      if (request.signal.aborted) return json({ error: "Video generation cancelled." }, { status: 499 });
      const response = await fetchImpl(
        `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ model: provider.model, input: providerInput }),
          cache: "no-store",
          signal: AbortSignal.any([request.signal, AbortSignal.timeout(160000)]),
        },
      );

      if (request.signal.aborted) return json({ error: "Video generation cancelled." }, { status: 499 });
      const parsedProviderResponse = await readBoundedResponseJson(response);
      if (request.signal.aborted) return json({ error: "Video generation cancelled." }, { status: 499 });
      const result = parsedProviderResponse.ok ? parsedProviderResponse.value : null;
      const videoUrl = result?.result?.video;
      if (!response.ok || !hasCompletedVideoProviderResult(result) || typeof videoUrl !== "string") {
        const providerStatus = response.status;
        const status = providerStatus === 429 ? 429 : providerStatus >= 500 ? 503 : 502;
        logger.error?.("Aahana video provider request failed:", getSafeVideoProviderDiagnostics({
          status: providerStatus,
          state: result?.state,
          errorCode: result?.errors?.[0]?.code,
        }));
        return json({
          error: providerStatus === 429
            ? "The video service has reached its current usage limit. Please try again later."
            : "Aahana could not generate that video. Please try again.",
        }, { status });
      }

      const parsedUrl = parseTrustedVideoArtifactUrl(videoUrl);
      if (!parsedUrl) {
        logger.error?.("Aahana video provider returned an untrusted artifact address.");
        return json({ error: "The video provider returned an unsupported video address." }, { status: 502 });
      }

      let playableVideoUrl = parsedUrl.toString();
      let file = null;
      let persisted = false;
      if (env.AAHANA_VIDEO_PERSISTENCE_ENABLED === "true") {
        const artifact = await persistGeneratedVideoArtifact({
          supabase,
          userId: user.id,
          providerUrl: parsedUrl.toString(),
          signal: request.signal,
        });
        if (!artifact.ok) {
          logger.error?.("Aahana generated video could not be persisted:", artifact.code);
          return json({
            error: "The video was generated but could not be saved to your private library.",
            code: artifact.code,
          }, { status: artifact.status });
        }
        playableVideoUrl = artifact.videoUrl;
        file = artifact.file;
        persisted = true;
      }

      return json({
        videoUrl: playableVideoUrl,
        ...(file ? { file } : {}),
        persisted,
        model: provider.model,
        duration: input.duration,
        aspectRatio: input.aspectRatio,
        resolution: input.resolution,
        mode: imageFile ? "image-to-video" : "text-to-video",
      }, { headers: { "Cache-Control": "private, no-store" } });
    } catch (error) {
      if (request.signal.aborted || error?.name === "AbortError") {
        return json({ error: "Video generation cancelled." }, { status: 499 });
      }
      logger.error?.("Aahana video generation request failed:", error?.name || "unknown error");
      return json({ error: "Video generation timed out or the provider is unavailable. Please try again." }, { status: 503 });
    } finally {
      if (temporaryObjectPath) {
        try {
          const { error } = await supabase.storage.from("aahana-private").remove([temporaryObjectPath]);
          if (error) logger.error?.("Aahana temporary video image cleanup failed.");
        } catch {
          logger.error?.("Aahana temporary video image cleanup failed.");
        }
      }
    }
  };
}
