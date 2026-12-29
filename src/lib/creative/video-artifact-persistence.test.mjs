import test from "node:test";
import assert from "node:assert/strict";
import { persistGeneratedVideoArtifact } from "./video-artifact-persistence.mjs";

const trustedUrl = "https://vidgen.x.ai/private/generated-video.mp4?token=temporary";
const bytes = new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112]);

function makeSupabase({ insertError = null, signedError = null, uploadError = null, throwOnInsert = false, throwOnSigned = false, throwOnUpload = false, throwOnDelete = false, throwOnRemove = false } = {}) {
  const calls = { uploads: [], removals: [], inserts: [], deletes: [] };
  const supabase = {
    storage: {
      from(bucket) {
        return {
          async upload(path, body, options) {
            calls.uploads.push({ bucket, path, body: [...body], options });
            if (throwOnUpload) throw new Error("private storage upload diagnostic");
            return { error: uploadError };
          },
          async remove(paths) {
            calls.removals.push({ bucket, paths });
            if (throwOnRemove) throw new Error("private storage cleanup diagnostic");
            return { error: null };
          },
          async createSignedUrl(path, expiresIn) {
            calls.signed = { bucket, path, expiresIn };
            if (throwOnSigned) throw new Error("private signed URL diagnostic");
            return { data: signedError ? null : { signedUrl: "https://private.example/signed-video" }, error: signedError };
          },
        };
      },
    },
    from(table) {
      return {
        insert(row) {
          calls.inserts.push({ table, row });
          return {
            select() {
              return {
                async single() {
                  if (throwOnInsert) throw new Error("private database insert diagnostic");
                  return { data: insertError ? null : {
                    id: "file-123",
                    project_id: null,
                    original_filename: row.original_filename,
                    mime_type: row.mime_type,
                    size_bytes: row.size_bytes,
                    created_at: "2026-12-08T00:00:00.000Z",
                  }, error: insertError };
                },
              };
            },
          };
        },
        delete() {
          return { eq(column, value) {
            calls.deletes.push({ table, column, value });
            return { eq: async () => {
              if (throwOnDelete) throw new Error("private database cleanup diagnostic");
              return { error: null };
            } };
          } };
        },
      };
    },
  };
  return { supabase, calls };
}

function videoResponse({ body = bytes, type = "video/mp4", url = trustedUrl, length } = {}) {
  const headers = { "content-type": type };
  if (length !== undefined) headers["content-length"] = String(length);
  return new Response(body, { status: 200, headers });
}

test("rejects untrusted provider URLs before making a network request", async () => {
  let called = false;
  const result = await persistGeneratedVideoArtifact({
    supabase: makeSupabase().supabase,
    userId: "user-123",
    providerUrl: "https://attacker.example/video.mp4",
    fetchImpl: async () => { called = true; return videoResponse(); },
  });
  assert.equal(result.code, "untrusted-provider-url");
  assert.equal(called, false);
});

test("rejects non-MP4 content and does not upload it", async () => {
  const { supabase, calls } = makeSupabase();
  const result = await persistGeneratedVideoArtifact({
    supabase, userId: "user-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse({ type: "text/html" }),
  });
  assert.equal(result.code, "provider-content-type-rejected");
  assert.equal(calls.uploads.length, 0);
});

test("rejects declared and streamed artifacts above the configured size bound", async () => {
  const { supabase, calls } = makeSupabase();
  const declared = await persistGeneratedVideoArtifact({
    supabase, userId: "user-123", providerUrl: trustedUrl, maxBytes: 4,
    fetchImpl: async () => videoResponse({ length: 5 }),
  });
  assert.equal(declared.code, "video-too-large");

  const streamed = await persistGeneratedVideoArtifact({
    supabase, userId: "user-123", providerUrl: trustedUrl, maxBytes: 4,
    fetchImpl: async () => videoResponse({ body: new Uint8Array([1, 2, 3, 4, 5]) }),
  });
  assert.equal(streamed.code, "video-too-large");
  assert.equal(calls.uploads.length, 0);
});

test("persists MP4 to the authenticated owner's private library and returns a signed URL", async () => {
  const { supabase, calls } = makeSupabase();
  const result = await persistGeneratedVideoArtifact({
    supabase, userId: "owner-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse(),
  });
  assert.equal(result.ok, true);
  assert.equal(result.persisted, true);
  assert.equal(result.file.id, "file-123");
  assert.equal(result.videoUrl, "https://private.example/signed-video");
  assert.equal(calls.uploads[0].bucket, "aahana-private");
  assert.match(calls.uploads[0].path, /^owner-123\/personal\/[0-9a-f-]+\.mp4$/i);
  assert.equal(calls.uploads[0].options.contentType, "video/mp4");
  assert.equal(calls.inserts[0].table, "user_files");
  assert.equal(calls.inserts[0].row.user_id, "owner-123");
  assert.equal(calls.inserts[0].row.size_bytes, bytes.byteLength);
  assert.equal(calls.signed.expiresIn, 3600);
});

test("removes an uploaded object if its library record cannot be created", async () => {
  const { supabase, calls } = makeSupabase({ insertError: { message: "database unavailable" } });
  const result = await persistGeneratedVideoArtifact({
    supabase, userId: "owner-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse(),
  });
  assert.equal(result.code, "video-library-record-failed");
  assert.equal(calls.removals.length, 1);
});

test("removes both metadata and object if signed playback URL creation fails", async () => {
  const { supabase, calls } = makeSupabase({ signedError: { message: "signing unavailable" } });
  const result = await persistGeneratedVideoArtifact({
    supabase, userId: "owner-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse(),
  });
  assert.equal(result.code, "video-playback-url-failed");
  assert.equal(calls.deletes.length, 1);
  assert.equal(calls.removals.length, 1);
});


test("converts thrown storage upload failures to a safe result and attempts compensation", async () => {
  const { supabase, calls } = makeSupabase({ throwOnUpload: true, throwOnRemove: true });
  const result = await persistGeneratedVideoArtifact({
    supabase, userId: "owner-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse(),
  });
  assert.equal(result.code, "private-storage-upload-failed");
  assert.equal(result.status, 503);
  assert.equal(JSON.stringify(result).includes("private storage"), false);
  assert.equal(calls.removals.length, 1);
});

test("compensates a thrown library insert without exposing database diagnostics", async () => {
  const { supabase, calls } = makeSupabase({ throwOnInsert: true });
  const result = await persistGeneratedVideoArtifact({
    supabase, userId: "owner-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse(),
  });
  assert.equal(result.code, "video-library-record-failed");
  assert.equal(result.status, 503);
  assert.equal(JSON.stringify(result).includes("private database"), false);
  assert.equal(calls.uploads.length, 1);
  assert.equal(calls.removals.length, 1);
});

test("best-effort compensation handles thrown signed URL and cleanup failures", async () => {
  const { supabase, calls } = makeSupabase({ throwOnSigned: true, throwOnDelete: true, throwOnRemove: true });
  const result = await persistGeneratedVideoArtifact({
    supabase, userId: "owner-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse(),
  });
  assert.equal(result.code, "video-playback-url-failed");
  assert.equal(result.status, 503);
  assert.equal(JSON.stringify(result).includes("private"), false);
  assert.equal(calls.deletes.length, 1);
  assert.equal(calls.removals.length, 1);
});

test("does not accept unsafe owner identifiers", async () => {
  const result = await persistGeneratedVideoArtifact({
    supabase: makeSupabase().supabase,
    userId: "../another-user",
    providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse(),
  });
  assert.equal(result.code, "invalid-persistence-input");
});
