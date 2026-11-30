const MIME_BY_EXTENSION = Object.freeze({
  js: "text/javascript", jsx: "text/javascript", ts: "text/javascript", tsx: "text/javascript",
  mjs: "text/javascript", cjs: "text/javascript", css: "text/css", html: "text/html", htm: "text/html",
  json: "application/json", py: "text/x-python", md: "text/markdown", txt: "text/plain",
  toml: "text/plain", yaml: "text/plain", yml: "text/plain", sql: "text/plain",
});

function extensionOf(filename) {
  if (typeof filename !== "string") return "";
  const name = filename.trim().split(/[\\/]/).pop() || "";
  const index = name.lastIndexOf(".");
  return index > 0 ? name.slice(index + 1).toLowerCase() : "";
}

export function getSourceFileMimeType(filename, reportedMimeType = "") {
  return MIME_BY_EXTENSION[extensionOf(filename)] || reportedMimeType || "";
}

export function isSupportedSourceFile(filename, mimeType) {
  const expected = MIME_BY_EXTENSION[extensionOf(filename)];
  return Boolean(expected && (mimeType === expected || mimeType === "application/octet-stream" || mimeType === "text/plain"));
}
export function isSafePrivateObjectPath(objectPath, userId, projectId) {
  if (typeof objectPath !== "string" || typeof userId !== "string" || typeof projectId !== "string" ||
      !userId || !projectId || userId.includes("/") || projectId.includes("/") ||
      objectPath.length > 1024 || objectPath.includes("%") || objectPath.includes("\\") ||
      /[\u0000-\u001f\u007f\u2044\u2215\u29f8\uff0f]/u.test(objectPath)) return false;
  const parts = objectPath.split("/");
  return parts.length === 3 && parts[0] === userId && parts[1] === projectId &&
    Boolean(parts[2]) && parts.every((segment) => segment !== "." && segment !== "..");
}



function sourceReadError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export function isTrustedStorageSignedUrl(signedUrl, supabaseUrl, bucket) {
  if (typeof signedUrl !== "string" || typeof supabaseUrl !== "string" ||
      typeof bucket !== "string" || !/^[a-z0-9_-]{1,100}$/.test(bucket)) return false;
  try {
    const signed = new URL(signedUrl);
    const base = new URL(supabaseUrl);
    return signed.origin === base.origin &&
      signed.protocol === base.protocol &&
      !signed.username && !signed.password &&
      signed.pathname.startsWith("/storage/v1/object/sign/" + bucket + "/");
  } catch {
    return false;
  }
}

/** Read a ReadableStream under a hard byte ceiling and decode only verified UTF-8. */
export async function readBoundedUtf8Stream(stream, expectedBytes, maxBytes = 1024 * 1024, signal) {
  if (!stream || typeof stream.getReader !== "function" ||
      !Number.isSafeInteger(expectedBytes) || !Number.isSafeInteger(maxBytes) ||
      expectedBytes < 1 || maxBytes < 1) {
    throw sourceReadError("The stored source file stream is invalid.", 400);
  }
  if (expectedBytes > maxBytes) throw sourceReadError("The stored source file exceeds the build file-size limit.", 413);
  if (signal?.aborted) throw sourceReadError("Build cancelled.", 499);

  const reader = stream.getReader();
  const abortRead = () => { reader.cancel().catch(() => {}); };
  signal?.addEventListener?.("abort", abortRead, { once: true });
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      if (signal?.aborted) {
        await reader.cancel().catch(() => {});
        throw sourceReadError("Build cancelled.", 499);
      }
      const { done, value } = await reader.read();
      if (signal?.aborted) throw sourceReadError("Build cancelled.", 499);
      if (done) break;
      if (!(value instanceof Uint8Array)) throw sourceReadError("The stored source file stream is invalid.", 400);
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes || totalBytes > expectedBytes) {
        await reader.cancel().catch(() => {});
        throw sourceReadError("The stored source file exceeded its declared size while downloading.", 413);
      }
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    signal?.removeEventListener?.("abort", abortRead);
    reader.releaseLock();
  }

  if (totalBytes !== expectedBytes) {
    throw sourceReadError("The stored source file size changed while downloading.", 409);
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw sourceReadError("The stored source file is not valid UTF-8 text.", 400);
  }
}

/** Read a private project source Blob with metadata and streamed byte checks. */
export async function readBoundedUtf8Blob(blob, expectedBytes, maxBytes = 1024 * 1024, signal) {
  if (!blob || typeof blob !== "object" || typeof blob.stream !== "function" ||
      !Number.isSafeInteger(blob.size) || !Number.isSafeInteger(expectedBytes) ||
      !Number.isSafeInteger(maxBytes) || expectedBytes < 1 || maxBytes < 1) {
    throw sourceReadError("The stored source file is invalid.", 400);
  }
  if (blob.size > maxBytes || expectedBytes > maxBytes) {
    throw sourceReadError("The stored source file exceeds the build file-size limit.", 413);
  }
  if (blob.size !== expectedBytes) {
    throw sourceReadError("The stored source file size no longer matches its metadata.", 409);
  }
  return readBoundedUtf8Stream(blob.stream(), expectedBytes, maxBytes, signal);
}

/** Enforce response length hints, then verify the actual streamed response bytes. */
export async function readBoundedUtf8Response(response, expectedBytes, maxBytes = 1024 * 1024, signal) {
  if (!response || !response.body) throw sourceReadError("The storage response did not contain a file stream.", 502);
  const contentLength = response.headers?.get?.("content-length");
  if (contentLength !== null && contentLength !== undefined && /^\d+$/.test(contentLength)) {
    const hintedBytes = Number(contentLength);
    if (Number.isSafeInteger(hintedBytes) && hintedBytes > maxBytes) {
      await response.body.cancel().catch(() => {});
      throw sourceReadError("The stored source file exceeds the build file-size limit.", 413);
    }
  }
  return readBoundedUtf8Stream(response.body, expectedBytes, maxBytes, signal);
}
