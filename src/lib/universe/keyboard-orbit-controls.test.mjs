import test from "node:test";
import assert from "node:assert/strict";
import { getUniverseKeyboardAction } from "./keyboard-orbit-controls.mjs";

test("maps arrow keys to orbit directions", () => {
  assert.equal(getUniverseKeyboardAction("ArrowLeft"), "orbit-left");
  assert.equal(getUniverseKeyboardAction("ArrowRight"), "orbit-right");
  assert.equal(getUniverseKeyboardAction("ArrowUp"), "orbit-up");
  assert.equal(getUniverseKeyboardAction("ArrowDown"), "orbit-down");
});

test("maps plus and minus keys to zoom actions", () => {
  assert.equal(getUniverseKeyboardAction("+"), "zoom-in");
  assert.equal(getUniverseKeyboardAction("="), "zoom-in");
  assert.equal(getUniverseKeyboardAction("-"), "zoom-out");
  assert.equal(getUniverseKeyboardAction("_"), "zoom-out");
});

test("maps Home to a camera reset", () => {
  assert.equal(getUniverseKeyboardAction("Home"), "reset");
});

test("ignores keys outside the supported control set", () => {
  for (const key of ["Tab", "Enter", "Escape", "w", " ", "PageDown"]) {
    assert.equal(getUniverseKeyboardAction(key), null);
  }
});
