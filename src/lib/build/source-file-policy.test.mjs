import test from "node:test";
import assert from "node:assert/strict";
import { getSourceFileMimeType, isSupportedSourceFile, isSafePrivateObjectPath, readBoundedUtf8Blob, readBoundedUtf8Response, isTrustedStorageSignedUrl } from "./source-file-policy.mjs";

test("maps web source files to stable text MIME types", () => {
  assert.equal(getSourceFileMimeType("package.json", "application/octet-stream"), "application/json");
  assert.equal(getSourceFileMimeType("src/App.tsx", "video/mp2t"), "text/javascript");
  assert.equal(getSourceFileMimeType("styles.css", ""), "text/css");
  assert.equal(getSourceFileMimeType("index.html", ""), "text/html");
});

test("accepts only known source extensions and text-compatible MIME types", () => {
  assert.equal(isSupportedSourceFile("package.json", "application/json"), true);
  assert.equal(isSupportedSourceFile("src/App.tsx", "text/javascript"), true);
  assert.equal(isSupportedSourceFile("src/App.tsx", "application/octet-stream"), true);
  assert.equal(isSupportedSourceFile("src/App.tsx", "application/x-msdownload"), false);
  assert.equal(isSupportedSourceFile("payload.exe", "application/octet-stream"), false);
});
test("validates private object paths against owner and project boundaries", () => {
  assert.equal(isSafePrivateObjectPath("user-1/project-1/file.js", "user-1", "project-1"), true);
  assert.equal(isSafePrivateObjectPath("user-2/project-1/file.js", "user-1", "project-1"), false);
  assert.equal(isSafePrivateObjectPath("user-1/project-2/file.js", "user-1", "project-1"), false);
  assert.equal(isSafePrivateObjectPath("user-1/project-1/../secret", "user-1", "project-1"), false);
  assert.equal(isSafePrivateObjectPath("user-1/project-1/%2e%2e", "user-1", "project-1"), false);
  assert.equal(isSafePrivateObjectPath("user-1/project-1/a\\b.js", "user-1", "project-1"), false);
  assert.equal(isSafePrivateObjectPath("user-1/project-1/\u0000.js", "user-1", "project-1"), false);
  assert.equal(isSafePrivateObjectPath("user-1/project-1/" + "a".repeat(1025), "user-1", "project-1"), false);
});


test("reads valid UTF-8 source blobs in bounded chunks", async () => {
  const blob = new Blob(["Aahana", " AI"]);
  const content = await readBoundedUtf8Blob(blob, blob.size, 1024);
  assert.equal(content, "Aahana AI");
});

test("rejects oversized or metadata-mismatched blobs before reading", async () => {
  let streamed = false;
  const blob = {
    size: 11,
    stream() {
      streamed = true;
      return new Blob(["hello world"]).stream();
    },
  };
  await assert.rejects(readBoundedUtf8Blob(blob, 11, 10), (error) => error.status === 413);
  assert.equal(streamed, false);
  await assert.rejects(readBoundedUtf8Blob(blob, 10, 20), (error) => error.status === 409);
  assert.equal(streamed, false);
});

test("cancels a stream that exceeds its declared or configured byte ceiling", async () => {
  let cancelled = false;
  const blob = {
    size: 3,
    stream() {
      return new ReadableStream({
        pull(controller) {
          controller.enqueue(new Uint8Array([1, 2, 3, 4]));
        },
        cancel() { cancelled = true; },
      });
    },
  };
  await assert.rejects(readBoundedUtf8Blob(blob, 3, 10), (error) => error.status === 413);
  assert.equal(cancelled, true);
});

test("rejects invalid UTF-8 and already-cancelled reads", async () => {
  const invalidUtf8 = new Blob([new Uint8Array([0xff])]);
  await assert.rejects(readBoundedUtf8Blob(invalidUtf8, 1, 10), (error) => error.status === 400);
  const controller = new AbortController();
  controller.abort();
  const blob = new Blob(["hello"]);
  await assert.rejects(readBoundedUtf8Blob(blob, blob.size, 10, controller.signal), (error) => error.status === 499);
});


test("cancels an in-flight blob stream when the build request aborts", async () => {
  const controller = new AbortController();
  let cancelled = false;
  const blob = {
    size: 5,
    stream() {
      return new ReadableStream({
        cancel() { cancelled = true; },
      });
    },
  };
  const pending = readBoundedUtf8Blob(blob, 5, 10, controller.signal);
  controller.abort();
  await assert.rejects(pending, (error) => error.status === 499);
  assert.equal(cancelled, true);
});


test("allows only signed storage URLs from the configured Supabase origin and bucket", () => {
  const base = "https://project.example.supabase.co";
  assert.equal(isTrustedStorageSignedUrl(
    "https://project.example.supabase.co/storage/v1/object/sign/aahana-private/user/project/file.js?token=opaque",
    base,
    "aahana-private",
  ), true);
  assert.equal(isTrustedStorageSignedUrl(
    "https://attacker.example/storage/v1/object/sign/aahana-private/user/project/file.js?token=x",
    base,
    "aahana-private",
  ), false);
  assert.equal(isTrustedStorageSignedUrl(
    "https://project.example.supabase.co/storage/v1/object/sign/other-bucket/user/project/file.js?token=x",
    base,
    "aahana-private",
  ), false);
  assert.equal(isTrustedStorageSignedUrl(
    "https://user:pass@project.example.supabase.co/storage/v1/object/sign/aahana-private/user/project/file.js",
    base,
    "aahana-private",
  ), false);
});

test("reads signed storage response bodies with declared and actual byte ceilings", async () => {
  const response = new Response("Aahana AI");
  assert.equal(await readBoundedUtf8Response(response, 9, 20), "Aahana AI");
  const oversized = new Response("too large", { headers: { "content-length": "100" } });
  await assert.rejects(readBoundedUtf8Response(oversized, 9, 10), (error) => error.status === 413);
  const mismatched = new Response("short");
  await assert.rejects(readBoundedUtf8Response(mismatched, 9, 20), (error) => error.status === 409);
});
