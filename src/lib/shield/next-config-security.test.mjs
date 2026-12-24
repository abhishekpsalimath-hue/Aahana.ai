import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(process.cwd() + "/package.json");
const config = require("./next.config.js");

test("keeps Next.js build output on the default private directory", () => {
  assert.equal(config.distDir, undefined);
  assert.equal(config.poweredByHeader, false);
});

test("applies the existing security headers to every application path", async () => {
  const rules = await config.headers();
  assert.equal(rules.length, 1);
  assert.equal(rules[0].source, "/:path*");
  const headers = new Map(rules[0].headers.map(({ key, value }) => [key.toLowerCase(), value]));
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(headers.get("x-frame-options"), "DENY");
  assert.equal(headers.get("x-permitted-cross-domain-policies"), "none");
  assert.equal(headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.match(headers.get("strict-transport-security"), /^max-age=31536000/);
  assert.equal(headers.get("permissions-policy"), "camera=(self), microphone=(self), display-capture=(self), geolocation=()");
});
