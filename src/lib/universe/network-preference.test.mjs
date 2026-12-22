import test from "node:test";
import assert from "node:assert/strict";
import { subscribeToNetworkPreferenceChanges } from "./network-preference.mjs";

test("subscribes to network preference changes and cleans up once", () => {
  const listeners = new Map();
  const connection = {
    addEventListener: (type, listener) => listeners.set(type, listener),
    removeEventListener: (type, listener) => {
      if (listeners.get(type) === listener) listeners.delete(type);
    },
  };
  let calls = 0;
  const onChange = () => { calls += 1; };
  const unsubscribe = subscribeToNetworkPreferenceChanges(connection, onChange);

  listeners.get("change")();
  assert.equal(calls, 1);
  unsubscribe();
  unsubscribe();
  assert.equal(listeners.has("change"), false);
});

test("safely no-ops when the Network Information API is unavailable", () => {
  assert.doesNotThrow(() => subscribeToNetworkPreferenceChanges(undefined, () => {}));
  assert.doesNotThrow(() => subscribeToNetworkPreferenceChanges({}, () => {}));
});
