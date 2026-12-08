import test from "node:test";
import assert from "node:assert/strict";
import { hasExpectedFileSignature } from "./file-signature.mjs";

const bytes = (...values) => Uint8Array.from(values);

test("recognises PDF and Office Open XML container signatures", () => {
  assert.equal(hasExpectedFileSignature(bytes(0x25,0x50,0x44,0x46,0x2d,0x31), "application/pdf"), true);
  assert.equal(hasExpectedFileSignature(bytes(0x50,0x4b,0x03,0x04,0x14,0x00), "application/vnd.openxmlformats-officedocument.wordprocessingml.document"), true);
  assert.equal(hasExpectedFileSignature(bytes(0x50,0x4b,0x03,0x04,0x14,0x00), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"), true);
});

test("recognises PNG, JPEG and WebP image signatures", () => {
  assert.equal(hasExpectedFileSignature(bytes(0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a), "image/png"), true);
  assert.equal(hasExpectedFileSignature(bytes(0xff,0xd8,0xff,0xe0), "image/jpeg"), true);
  assert.equal(hasExpectedFileSignature(bytes(0x52,0x49,0x46,0x46,0x10,0,0,0,0x57,0x45,0x42,0x50), "image/webp"), true);
});

test("rejects MIME/signature mismatches and unsupported types", () => {
  const png = bytes(0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a);
  assert.equal(hasExpectedFileSignature(png, "image/jpeg"), false);
  assert.equal(hasExpectedFileSignature(bytes(0x50,0x4b,0x03,0x04), "application/pdf"), false);
  assert.equal(hasExpectedFileSignature(bytes(0x25,0x50,0x44,0x46,0x2d), "image/png"), false);
  assert.equal(hasExpectedFileSignature(bytes(1,2,3), "application/octet-stream"), false);
  assert.equal(hasExpectedFileSignature(null, "application/pdf"), false);
});

test("accepts valid UTF-8 text but rejects NUL bytes and invalid encodings", () => {
  assert.equal(hasExpectedFileSignature(new TextEncoder().encode("# Aahana\nHello"), "text/markdown"), true);
  assert.equal(hasExpectedFileSignature(bytes(0x41,0x00,0x42), "text/plain"), false);
  assert.equal(hasExpectedFileSignature(bytes(0xff,0xfe), "text/csv"), false);
});
