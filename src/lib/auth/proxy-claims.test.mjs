import test from "node:test";
import assert from "node:assert/strict";
import { refreshProxyClaims } from "./proxy-claims.mjs";

test("reports a successful opportunistic claims refresh", async () => {
  let calls = 0;
  const refreshed = await refreshProxyClaims({
    async getClaims() {
      calls += 1;
      return { data: { sub: "user-1" }, error: null };
    },
  });

  assert.equal(refreshed, true);
  assert.equal(calls, 1);
});

test("does not block navigation when claims refresh throws", async () => {
  const refreshed = await refreshProxyClaims({
    async getClaims() {
      throw new Error("provider-controlled diagnostic must not escape");
    },
  });

  assert.equal(refreshed, false);
});

test("fails closed when the auth client is malformed", async () => {
  assert.equal(await refreshProxyClaims(null), false);
  assert.equal(await refreshProxyClaims({}), false);
});
