import test from "node:test";
import assert from "node:assert/strict";
import { canAnimateBiiRenderer } from "./bii-renderer-lifecycle.mjs";

test("renderer animation runs only while mounted, visible, and motion is allowed", () => {
  assert.equal(canAnimateBiiRenderer(), true);
  assert.equal(canAnimateBiiRenderer({ visible: false }), false);
  assert.equal(canAnimateBiiRenderer({ documentHidden: true }), false);
  assert.equal(canAnimateBiiRenderer({ reducedMotion: true }), false);
  assert.equal(canAnimateBiiRenderer({ disposed: true }), false);
  assert.equal(canAnimateBiiRenderer({ contextLost: true }), false);
});

test("context loss remains a hard stop even after visibility returns", () => {
  assert.equal(canAnimateBiiRenderer({ contextLost: true, visible: true, documentHidden: false }), false);
  assert.equal(canAnimateBiiRenderer({ contextLost: true, visible: true, documentHidden: true }), false);
});

test("every renderer stop condition fails closed", () => {
  for (const condition of ["disposed", "contextLost", "reducedMotion", "documentHidden"]) {
    assert.equal(canAnimateBiiRenderer({ [condition]: true }), false, condition);
  }
});
