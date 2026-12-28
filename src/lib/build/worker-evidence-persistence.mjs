import { randomUUID } from "node:crypto";

export const AAHANA_WORKER_EVIDENCE_BUCKET = "aahana-private";
export const MAX_AAHANA_WORKER_EVIDENCE_BYTES = 64 * 1024;

function safeSegment(value, label) {
  if (typeof value !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(value)) {
    throw new TypeError(label + " must be a stable opaque identifier.");
  }
  return value;
}

/**
 * Persist bounded, non-user-content worker output in the existing private
 * Supabase Storage bucket. The returned artifact:// reference is stable and
 * contains no signed URL, query string, credential, or public access grant.
 */
export async function persistAahanaWorkerEvidenceArtifact({
  storage,
  ownerId,
  taskId,
  checkpointId,
  handlerId,
  output,
  now = Date.now(),
} = {}) {
  if (!storage || typeof storage.from !== "function") {
    throw new TypeError("A server-side private storage client is required.");
  }
  safeSegment(ownerId, "ownerId");
  safeSegment(taskId, "taskId");
  safeSegment(checkpointId, "checkpointId");
  safeSegment(handlerId, "handlerId");
  if (!Number.isSafeInteger(now) || now < 0) throw new RangeError("now must be a non-negative timestamp.");

  let serialized;
  try {
    serialized = JSON.stringify({
      schema: "aahana.worker-evidence.v1",
      ownerId,
      taskId,
      checkpointId,
      handlerId,
      createdAt: now,
      output,
    });
  } catch {
    throw new TypeError("Worker evidence must be JSON serializable.");
  }
  if (typeof serialized !== "string") throw new TypeError("Worker evidence must be JSON serializable.");
  const bytes = new TextEncoder().encode(serialized);
  if (bytes.byteLength < 1 || bytes.byteLength > MAX_AAHANA_WORKER_EVIDENCE_BYTES) {
    throw new RangeError("Worker evidence exceeds the 64 KB persistence limit.");
  }

  const objectPath = `${ownerId}/agent-evidence/${taskId}/${checkpointId}-${randomUUID()}.json`;
  const { error } = await storage.from(AAHANA_WORKER_EVIDENCE_BUCKET).upload(
    objectPath,
    bytes,
    { contentType: "application/json", upsert: false, cacheControl: "private, no-store" },
  );
  if (error) throw new Error("Private worker evidence upload failed.");

  return Object.freeze({
    evidenceRef: `artifact://${AAHANA_WORKER_EVIDENCE_BUCKET}/${objectPath}`,
    objectPath,
    byteLength: bytes.byteLength,
    remove: () => removeAahanaWorkerEvidenceArtifact({ storage, objectPath }),
  });
}

/** Best-effort rollback for an artifact whose checkpoint was not committed. */
export async function removeAahanaWorkerEvidenceArtifact({ storage, objectPath } = {}) {
  if (!storage || typeof storage.from !== "function" ||
      typeof objectPath !== "string" || objectPath.startsWith("/") || objectPath.includes("..") || objectPath.includes("\\\\")) {
    throw new TypeError("A valid private worker evidence object path is required.");
  }
  const { error } = await storage.from(AAHANA_WORKER_EVIDENCE_BUCKET).remove([objectPath]);
  if (error) throw new Error("Private worker evidence cleanup failed.");
  return true;
}
