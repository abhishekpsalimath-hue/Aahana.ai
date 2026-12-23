import { parseTrustedVideoArtifactUrl } from "./video-generation.mjs";

export const VIDEO_ARTIFACT_BUCKET = "aahana-private";
export const MAX_VIDEO_ARTIFACT_BYTES = 100 * 1024 * 1024;

async function readBoundedVideoResponse(response, maxBytes) {
  const declaredLength = response.headers.get("content-length");
  if (declaredLength !== null) {
    if (!/^\d+$/.test(declaredLength)) return { ok: false, reason: "invalid-length" };
    if (Number(declaredLength) > maxBytes) return { ok: false, reason: "too-large" };
  }
  if (!response.body || typeof response.body.getReader !== "function") {
    return { ok: false, reason: "invalid-body" };
  }

  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!(value instanceof Uint8Array)) {
        await reader.cancel();
        return { ok: false, reason: "invalid-body" };
      }
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return { ok: false, reason: "too-large" };
      }
      chunks.push(value);
    }
  } catch {
    try { await reader.cancel(); } catch {}
    return { ok: false, reason: "read-failed" };
  }

  if (declaredLength !== null && Number(declaredLength) !== total) {
    return { ok: false, reason: "length-mismatch" };
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, bytes };
}

async function removeUploadedArtifact(supabase, objectPath) {
  try {
    await supabase.storage.from(VIDEO_ARTIFACT_BUCKET).remove([objectPath]);
  } catch {
    // Compensation is best-effort; never expose storage internals to the caller.
  }
}

async function removeLibraryRecord(supabase, userId, fileId) {
  try {
    await supabase.from("user_files").delete().eq("id", fileId).eq("user_id", userId);
  } catch {
    // Compensation is best-effort; never expose database internals to the caller.
  }
}

/**
 * Download a completed provider artifact and save it to the user's private
 * library. The caller must pass an authenticated Supabase session client.
 */
export async function persistGeneratedVideoArtifact({
  supabase,
  userId,
  providerUrl,
  fetchImpl = fetch,
  signal,
  maxBytes = MAX_VIDEO_ARTIFACT_BYTES,
} = {}) {
  if (!supabase || typeof supabase.storage?.from !== "function" ||
      typeof supabase.from !== "function" || typeof userId !== "string" ||
      !userId || userId.includes("/") || userId.includes("\\") ||
      !Number.isInteger(maxBytes) || maxBytes < 1 || maxBytes > MAX_VIDEO_ARTIFACT_BYTES) {
    return { ok: false, status: 400, code: "invalid-persistence-input" };
  }

  const trustedUrl = parseTrustedVideoArtifactUrl(providerUrl);
  if (!trustedUrl) return { ok: false, status: 502, code: "untrusted-provider-url" };

  let response;
  try {
    const timeout = AbortSignal.timeout(30000);
    const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
    response = await fetchImpl(trustedUrl.toString(), {
      method: "GET",
      redirect: "error",
      cache: "no-store",
      headers: { Accept: "video/mp4" },
      signal: requestSignal,
    });
  } catch (error) {
    return {
      ok: false,
      status: signal?.aborted ? 499 : 502,
      code: signal?.aborted ? "cancelled" : "provider-download-failed",
    };
  }

  if (!response?.ok) return { ok: false, status: 502, code: "provider-download-failed" };
  if (response.url) {
    const finalUrl = parseTrustedVideoArtifactUrl(response.url);
    if (!finalUrl || finalUrl.toString() !== trustedUrl.toString()) {
      return { ok: false, status: 502, code: "provider-redirect-rejected" };
    }
  }
  const contentType = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (contentType !== "video/mp4") {
    return { ok: false, status: 502, code: "provider-content-type-rejected" };
  }

  const downloaded = await readBoundedVideoResponse(response, maxBytes);
  if (!downloaded.ok) {
    return {
      ok: false,
      status: downloaded.reason === "too-large" ? 413 : 502,
      code: downloaded.reason === "too-large" ? "video-too-large" : "invalid-provider-video",
    };
  }
  if (signal?.aborted) return { ok: false, status: 499, code: "cancelled" };

  const objectPath = `${userId}/personal/${crypto.randomUUID()}.mp4`;
  let uploadResult;
  try {
    uploadResult = await supabase.storage.from(VIDEO_ARTIFACT_BUCKET).upload(
      objectPath,
      downloaded.bytes,
      { contentType: "video/mp4", upsert: false },
    );
  } catch {
    // A transport exception can happen after the object was accepted. Remove
    // the owner-scoped path defensively so a lost response cannot orphan it.
    await removeUploadedArtifact(supabase, objectPath);
    return { ok: false, status: 503, code: "private-storage-upload-failed" };
  }
  if (uploadResult?.error) {
    await removeUploadedArtifact(supabase, objectPath);
    return { ok: false, status: 503, code: "private-storage-upload-failed" };
  }

  let insertResult;
  try {
    insertResult = await supabase.from("user_files").insert({
      user_id: userId,
      project_id: null,
      bucket_id: VIDEO_ARTIFACT_BUCKET,
      object_path: objectPath,
      original_filename: "aahana-generated-video.mp4",
      mime_type: "video/mp4",
      size_bytes: downloaded.bytes.byteLength,
    }).select("id, project_id, original_filename, mime_type, size_bytes, created_at").single();
  } catch {
    await removeUploadedArtifact(supabase, objectPath);
    return { ok: false, status: 503, code: "video-library-record-failed" };
  }
  const { data: file, error: insertError } = insertResult || {};
  if (insertError || !file) {
    await removeUploadedArtifact(supabase, objectPath);
    return { ok: false, status: 503, code: "video-library-record-failed" };
  }

  let signedResult;
  try {
    signedResult = await supabase.storage
      .from(VIDEO_ARTIFACT_BUCKET).createSignedUrl(objectPath, 3600);
  } catch {
    await removeLibraryRecord(supabase, userId, file.id);
    await removeUploadedArtifact(supabase, objectPath);
    return { ok: false, status: 503, code: "video-playback-url-failed" };
  }
  const { data: signed, error: signedError } = signedResult || {};
  if (signedError || !signed?.signedUrl) {
    await removeLibraryRecord(supabase, userId, file.id);
    await removeUploadedArtifact(supabase, objectPath);
    return { ok: false, status: 503, code: "video-playback-url-failed" };
  }

  return {
    ok: true,
    file,
    videoUrl: signed.signedUrl,
    persisted: true,
  };
}
