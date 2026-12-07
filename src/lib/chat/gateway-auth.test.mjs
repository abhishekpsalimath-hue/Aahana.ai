import test from "node:test";
import assert from "node:assert/strict";
import { getTrustedGatewayToken } from "./gateway-auth.mjs";

test("returns a configured server token", () => {
  assert.equal(getTrustedGatewayToken("server-issued-token"), "server-issued-token");
});

test("trims whitespace around a configured server token", () => {
  assert.equal(getTrustedGatewayToken("  server-issued-token  "), "server-issued-token");
});

test("fails closed when server token is absent or blank", () => {
  assert.equal(getTrustedGatewayToken(undefined), null);
  assert.equal(getTrustedGatewayToken(null), null);
  assert.equal(getTrustedGatewayToken("   "), null);
});
