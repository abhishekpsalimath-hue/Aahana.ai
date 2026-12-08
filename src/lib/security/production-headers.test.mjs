import test from "node:test";
import assert from "node:assert/strict";
import nextConfig from "../../../next.config.js";

test("Next.js applies baseline security headers to every route", async () => {
  const rules = await nextConfig.headers();
  assert.equal(rules.length, 1);
  assert.equal(rules[0].source, "/:path*");

  const headers = new Map(rules[0].headers.map(({ key, value }) => [key.toLowerCase(), value]));
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(headers.get("x-frame-options"), "DENY");
  assert.equal(headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.equal(headers.get("x-permitted-cross-domain-policies"), "none");
  assert.match(headers.get("strict-transport-security"), /^max-age=31536000/);
  assert.match(headers.get("permissions-policy"), /microphone=\(self\)/);
  assert.match(headers.get("permissions-policy"), /camera=\(self\)/);
  assert.match(headers.get("permissions-policy"), /geolocation=\(\)/);
});
