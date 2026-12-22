import test from "node:test";
import assert from "node:assert/strict";
import { persistGeneratedVideoArtifact } from "./video-artifact-persistence.mjs";

const trustedUrl = "https://vidgen.x.ai/private/generated-video.mp4?token=temporary";
const bytes = new Uint8Array([
  0, 0, 0, 24, 102, 116, 121, 112, 105, 115, 111, 109,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
]);

function makeSupabase({ insertError = null, signedError = null, uploadError = null } = {}) {
  const calls = { uploads: [], removals: [], inserts: [], deletes: [] };
  const supabase = {
    storage: {
      from(bucket) {
        return {
          async upload(path, body, options) {
            calls.uploads.push({ bucket, path, body: [...body], options });
            return { error: uploadError };
          },
          async remove(paths) {
            calls.removals.push({ bucket, paths });
            return { error: null };
          },
          async createSignedUrl(path, expiresIn) {
            calls.signed = { bucket, path, expiresIn };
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

test("rejects MP4-labelled payloads without an ISO-BMFF ftyp signature before upload", async () => {
  const { supabase, calls } = makeSupabase();
  const result = await persistGeneratedVideoArtifact({
    supabase, userId: "user-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse({ body: new Uint8Array([0, 0, 0, 24, 60, 104, 116, 109, 108, 62, 33, 45]) }),
  });
  assert.equal(result.code, "provider-container-signature-rejected");
  assert.equal(calls.uploads.length, 0);
  assert.equal(calls.inserts.length, 0);
});

test("rejects truncated MP4 file-type boxes before upload", async () => {
  const { supabase, calls } = makeSupabase();
  const result = await persistGeneratedVideoArtifact({
    supabase, userId: "user-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse({ body: new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112]) }),
  });
  assert.equal(result.code, "provider-container-signature-rejected");
  assert.equal(calls.uploads.length, 0);
});

test("rejects undersized or out-of-bounds MP4 file-type boxes before upload", async () => {
  const { supabase, calls } = makeSupabase();
  const undersized = await persistGeneratedVideoArtifact({
    supabase, userId: "user-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse({
      body: new Uint8Array([0, 0, 0, 12, 102, 116, 121, 112, 105, 115, 111, 109]),
    }),
  });
  const outOfBounds = await persistGeneratedVideoArtifact({
    supabase, userId: "user-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse({
      body: new Uint8Array([0, 0, 0, 40, 102, 116, 121, 112, 105, 115, 111, 109]),
    }),
  });
  assert.equal(undersized.code, "provider-container-signature-rejected");
  assert.equal(outOfBounds.code, "provider-container-signature-rejected");
  assert.equal(calls.uploads.length, 0);
  assert.equal(calls.inserts.length, 0);
});

test("accepts an extended-size ISO-BMFF file-type box with bounded length", async () => {
  const { supabase, calls } = makeSupabase();
  const body = new Uint8Array([
    0, 0, 0, 1, 102, 116, 121, 112,
    0, 0, 0, 0, 0, 0, 0, 24,
    105, 115, 111, 109, 0, 0, 0, 0,
  ]);
  const result = await persistGeneratedVideoArtifact({
    supabase, userId: "owner-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse({ body }),
  });
  assert.equal(result.ok, true);
  assert.equal(calls.uploads.length, 1);
});

test("rejects truncated and out-of-bounds extended-size MP4 file-type boxes", async () => {
  const { supabase, calls } = makeSupabase();
  const truncated = await persistGeneratedVideoArtifact({
    supabase, userId: "user-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse({
      body: new Uint8Array([0, 0, 0, 1, 102, 116, 121, 112, 0, 0, 0, 0, 0, 0, 0, 24]),
    }),
  });
  const outOfBounds = await persistGeneratedVideoArtifact({
    supabase, userId: "user-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse({
      body: new Uint8Array([
        0, 0, 0, 1, 102, 116, 121, 112,
        0, 0, 0, 0, 0, 0, 1, 0,
        105, 115, 111, 109, 0, 0, 0, 0,
      ]),
    }),
  });
  assert.equal(truncated.code, "provider-container-signature-rejected");
  assert.equal(outOfBounds.code, "provider-container-signature-rejected");
  assert.equal(calls.uploads.length, 0);
  assert.equal(calls.inserts.length, 0);
});


test("rejects MP4 file-type boxes with misaligned brand payload lengths", async () => {
  const { supabase, calls } = makeSupabase();
  const regular = await persistGeneratedVideoArtifact({
    supabase, userId: "user-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse({
      body: new Uint8Array([
        0, 0, 0, 17, 102, 116, 121, 112, 105, 115, 111, 109,
        0, 0, 0, 0, 0,
      ]),
    }),
  });
  const extended = await persistGeneratedVideoArtifact({
    supabase, userId: "user-123", providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse({
      body: new Uint8Array([
        0, 0, 0, 1, 102, 116, 121, 112,
        0, 0, 0, 0, 0, 0, 0, 25,
        105, 115, 111, 109, 0, 0, 0, 0, 0,
      ]),
    }),
  });
  assert.equal(regular.code, "provider-container-signature-rejected");
  assert.equal(extended.code, "provider-container-signature-rejected");
  assert.equal(calls.uploads.length, 0);
  assert.equal(calls.inserts.length, 0);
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

test("does not accept unsafe owner identifiers", async () => {
  const result = await persistGeneratedVideoArtifact({
    supabase: makeSupabase().supabase,
    userId: "../another-user",
    providerUrl: trustedUrl,
    fetchImpl: async () => videoResponse(),
  });
  assert.equal(result.code, "invalid-persistence-input");
});
