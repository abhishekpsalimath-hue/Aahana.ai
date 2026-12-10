import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { createGitHubAppJwt, validateAahanaGeneratedFiles } from "./aahana-coding-executor.mjs";

test("creates a short-lived signed GitHub App JWT", () => {
  const { privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  const jwt = createGitHubAppJwt({ appId: "123456", privateKey, now: 100_000 });
  const parts = jwt.split(".");
  assert.equal(parts.length, 3);
  assert.ok(parts.every((part) => part.length > 10));
});

test("accepts only bounded code files inside the registered workstream", () => {
  const files = validateAahanaGeneratedFiles([
    { path: "src/lib/build/worker.mjs", content: "export const worker = true;" },
    { path: "src/lib/build/worker.test.mjs", content: "import test from 'node:test';" },
  ], "autonomous-agent");
  assert.equal(files.length, 2);
  assert.equal(files[0].path, "src/lib/build/worker.mjs");
});

test("rejects Student Mode, secret paths and cross-workstream edits", () => {
  assert.throws(() => validateAahanaGeneratedFiles([
    { path: "src/lib/build/worker.mjs", content: "x" },
    { path: "src/app/student-mode/page.jsx", content: "x" },
  ], "autonomous-agent"), /outside the workstream/);
  assert.throws(() => validateAahanaGeneratedFiles([
    { path: ".env.production", content: "secret" },
  ], "autonomous-agent"));
  assert.throws(() => validateAahanaGeneratedFiles([
    { path: "src/app/api/chat/route.js", content: "x" },
  ], "autonomous-agent"), /outside the workstream/);
});

test("rejects empty, oversized and malformed generated file sets", () => {
  assert.throws(() => validateAahanaGeneratedFiles([], "autonomous-agent"), /between 1 and 20/);
  assert.throws(() => validateAahanaGeneratedFiles([
    { path: "src/lib/build/one.mjs", content: "x".repeat(750 * 1024) },
    { path: "src/lib/build/two.mjs", content: "y".repeat(750 * 1024) },
    { path: "src/lib/build/three.mjs", content: "z".repeat(750 * 1024) },
  ], "autonomous-agent"), /exceeds the 2 MB/);
});
