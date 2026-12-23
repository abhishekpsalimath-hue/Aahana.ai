import test from "node:test";
import assert from "node:assert/strict";
import { persistGeneratedVideoArtifact } from "./video-artifact-persistence.mjs";

const trustedUrl = "https://vidgen.x.ai/private/generated-video.mp4?token=temporary";
const bytes = new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112]);

function makeSupabase({ insertError = null, signedError = null, uploadError = null, uploadThrows = false, insertThrows = false, signedThrows = false, onUpload = null, removeThrows = false, onInsert = null, onSigned = null } = {}) {
  const calls = { uploads: [], removals: [], inserts: [], deletes: [] };
  const supabase = {
    storage: {
      from(bucket) {
        return {
          async upload(path, body, options) {
            calls.uploads.push({ bucket, path, body: [...body], options });
            onUpload?.();
            if (uploadThrows) throw new Error("storage response lost after upload");
            return { error: uploadError };
          },
          async remove(paths) {
            calls.removals.push({ bucket, paths });
            if (removeThrows) throw new Error("storage transport unavailable");
            return { error: null };
          },
          async createSignedUrl(path, expiresIn) {
            calls.signed = { bucket, path, expiresIn };
            onSigned?.();
            if (signedThrows) throw new Error("signing response lost");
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
                  onInsert?.();
                  if (insertThrows) throw new Error("metadata response lost after insert");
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
            return { eq: async () => ({ error: null }) };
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

test("reports cancellation instead of a provider read error when abort occurs during streaming", async () => {
  const controller = new AbortController();
  const response = {
    ok: true,
    url: trustedUrl,
    headers: { get(name) { return name === "content-type" ? "video/mp4" : null; } },
    body: {
      getReader() {
        return {
          async read() {
            controller.abort();
            throw new Error("stream cancelled");
          },
          async cancel() {},
        };
      },
    },
  };
  const { supabase, calls } = makeSupabase();
  const result = await persistGeneratedVideoArtifact({
    supabase,
    userId: "owner-123",
    providerUrl: trustedUrl,
    signal: controller.signal,
    fetchImpl: async () => response,
  });
  assert.deepEqual(result, { ok: false, status: 499, code: "cancelled" });
  assert.equal(calls.uploads.length, 0);
  assert.equal(calls.inserts.length, 0);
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


test("cleans up an uploaded artifact when the request is cancelled during storage upload", async () => {
  const controller = new AbortController();
  const { supabase, calls } = makeSupabase({ onUpload: () => controller.abort() });
  const result = await persistGeneratedVideoArtifact({
    supabase,
    userId: "owner-123",
    providerUrl: trustedUrl,
    signal: controller.signal,
    fetchImpl: async () => videoResponse(),
  });
  assert.equal(result.ok, false);
  assert.equal(result.status, 499);
  assert.equal(result.code, "cancelled");
  assert.equal(calls.uploads.length, 1);
  assert.equal(calls.removals.length, 1);
  assert.equal(calls.inserts.length, 0);
  assert.equal(calls.signed, undefined);
});

test("returns a bounded cleanup failure when cancellation cleanup throws", async () => {
  const controller = new AbortController();
  const { supabase, calls } = makeSupabase({
    onUpload: () => controller.abort(),
    removeThrows: true,
  });
  const result = await persistGeneratedVideoArtifact({
    supabase,
    userId: "owner-123",
    providerUrl: trustedUrl,
    signal: controller.signal,
    fetchImpl: async () => videoResponse(),
  });
  assert.deepEqual(result, {
    ok: false,
    status: 499,
    code: "cancelled-artifact-cleanup-failed",
  });
  assert.equal(calls.removals.length, 1);
  assert.equal(calls.inserts.length, 0);
  assert.equal(calls.signed, undefined);
});

test("compensates metadata and private storage when cancellation arrives during metadata insert", async () => {
  const controller = new AbortController();
  const { supabase, calls } = makeSupabase({ onInsert: () => controller.abort() });
  const result = await persistGeneratedVideoArtifact({
    supabase, userId: "owner-123", providerUrl: trustedUrl, signal: controller.signal,
    fetchImpl: async () => videoResponse(),
  });
  assert.deepEqual(result, { ok: false, status: 499, code: "cancelled" });
  assert.equal(calls.inserts.length, 1);
  assert.equal(calls.deletes.length, 1);
  assert.equal(calls.removals.length, 1);
  assert.equal(calls.signed, undefined);
});

test("does not return a signed URL when cancellation arrives during URL creation", async () => {
  const controller = new AbortController();
  const { supabase, calls } = makeSupabase({ onSigned: () => controller.abort() });
  const result = await persistGeneratedVideoArtifact({
    supabase, userId: "owner-123", providerUrl: trustedUrl, signal: controller.signal,
    fetchImpl: async () => videoResponse(),
  });
  assert.deepEqual(result, { ok: false, status: 499, code: "cancelled" });
  assert.equal(calls.deletes.length, 1);
  assert.equal(calls.removals.length, 1);
  assert.equal(result.videoUrl, undefined);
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



test("compensates an upload whose promise rejects after the object may have been stored", async () => {
  const { supabase, calls } = makeSupabase({ uploadThrows: true });
  const result = await persistGeneratedVideoArtifact({
    supabase, userId: "owner-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse(),
  });
  assert.deepEqual(result, { ok: false, status: 503, code: "private-storage-upload-failed" });
  assert.equal(calls.removals.length, 1);
  assert.equal(calls.inserts.length, 0);
  assert.equal(calls.signed, undefined);
});

test("compensates an ambiguous metadata insert by owner and object path", async () => {
  const { supabase, calls } = makeSupabase({ insertThrows: true });
  const result = await persistGeneratedVideoArtifact({
    supabase, userId: "owner-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse(),
  });
  assert.deepEqual(result, { ok: false, status: 503, code: "video-library-record-failed" });
  assert.equal(calls.deletes.length, 1);
  assert.deepEqual(calls.deletes[0], { table: "user_files", column: "object_path", value: calls.uploads[0].path });
  assert.equal(calls.removals.length, 1);
  assert.equal(calls.signed, undefined);
});

test("compensates metadata and storage when signed URL creation rejects", async () => {
  const { supabase, calls } = makeSupabase({ signedThrows: true });
  const result = await persistGeneratedVideoArtifact({
    supabase, userId: "owner-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse(),
  });
  assert.deepEqual(result, { ok: false, status: 503, code: "video-playback-url-failed" });
  assert.equal(calls.deletes.length, 1);
  assert.equal(calls.removals.length, 1);
  assert.equal(result.videoUrl, undefined);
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
