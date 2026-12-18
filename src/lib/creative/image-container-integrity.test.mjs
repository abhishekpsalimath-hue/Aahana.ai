import test from "node:test";
import assert from "node:assert/strict";
import { inspectImageContainer } from "./image-container-integrity.mjs";

const png = new Uint8Array(45);
png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
png.set([0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52], 8);
png.set([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0], 16);
png.set([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82], 33);

test("recognizes a bounded PNG container envelope", () => {
  assert.deepEqual(inspectImageContainer(png, "image/png"), { valid: true, format: "png", reason: null });
});

test("rejects truncated PNG end markers and mismatched signatures", () => {
  assert.equal(inspectImageContainer(png.slice(0, 39), "image/png").valid, false);
  const corrupt = png.slice();
  corrupt[0] = 0;
  assert.equal(inspectImageContainer(corrupt, "image/png").valid, false);
});

test("requires JPEG start and end markers", () => {
  assert.equal(inspectImageContainer(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), "image/jpeg").valid, true);
  assert.equal(inspectImageContainer(new Uint8Array([0xff, 0xd8, 0, 0]), "image/jpeg").valid, false);
});

test("checks WebP RIFF signature and declared container length", () => {
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 4, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  assert.equal(inspectImageContainer(webp, "image/webp").valid, true);
  webp[4] = 5;
  assert.equal(inspectImageContainer(webp, "image/webp").valid, false);
});

test("rejects empty bytes and unsupported MIME types", () => {
  assert.equal(inspectImageContainer(new Uint8Array(), "image/png").valid, false);
  assert.equal(inspectImageContainer(png, "image/gif").valid, false);
});
