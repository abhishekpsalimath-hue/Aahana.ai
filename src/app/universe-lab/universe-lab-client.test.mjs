import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const client = readFileSync(new URL("./universe-lab-client.jsx", import.meta.url), "utf8");
const css = readFileSync(new URL("./universe-lab.css", import.meta.url), "utf8");

test("Universe discovery panel closes on Escape and clears the shared selection", () => {
  assert.match(client, /event\.key === "Escape"/);
  assert.match(client, /setSelectedName\("\")/);
  assert.match(client, /new CustomEvent\("aahana-universe-selection", \{ detail: "" \}\)/);
});

test("Universe selection and keyboard listeners are removed on unmount", () => {
  assert.match(client, /removeEventListener\("aahana-universe-selection", onSelection\)/);
  assert.match(client, /removeEventListener\("keydown", onKeyDown\)/);
});

test("Universe navigation and discovery controls expose visible keyboard focus", () => {
  assert.match(css, /\.universe-lab-panel a:focus-visible/);
  assert.match(css, /\.universe-lab-close:focus-visible/);
  assert.match(css, /outline: 2px solid #BFA2FF/);
});
