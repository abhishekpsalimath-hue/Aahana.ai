import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const client = readFileSync(new URL("./universe-lab-client.jsx", import.meta.url), "utf8");
const css = readFileSync(new URL("./universe-lab.css", import.meta.url), "utf8");

test("Universe discovery panel closes on Escape and clears the shared selection", () => {
  assert.ok(client.includes('event.key === "Escape"'));
  assert.ok(client.includes('setSelectedName("")'));
  assert.ok(client.includes('new CustomEvent("aahana-universe-selection", { detail: "" })'));
});

test("Universe selection and keyboard listeners are removed on unmount", () => {
  assert.ok(client.includes('removeEventListener("aahana-universe-selection", onSelection)'));
  assert.ok(client.includes('removeEventListener("keydown", onKeyDown)'));
});

test("Universe navigation and discovery controls expose visible keyboard focus", () => {
  assert.ok(css.includes(".universe-lab-panel a:focus-visible"));
  assert.ok(css.includes(".universe-lab-close:focus-visible"));
  assert.ok(css.includes("outline: 2px solid #BFA2FF"));
});
