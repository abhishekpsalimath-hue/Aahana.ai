import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workspace = readFileSync(new URL("../app/assistant-workspace.jsx", import.meta.url), "utf8");
const environment = readFileSync(new URL("./aahana-universe-environment.jsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

test("Universe workspace does not render zoom or reset controls", () => {
  assert.doesNotMatch(workspace, /aahana-universe-controls|aahana-universe-control|Zoom in|Zoom out|Reset view/);
});

test("Universe renderer does not expose zoom or reset event commands", () => {
  assert.doesNotMatch(environment, /aahana-universe-control|zoomIn|zoomOut|detail === "reset"/);
});

test("Universe styles contain no obsolete zoom-control UI", () => {
  assert.doesNotMatch(styles, /aahana-universe-controls/);
});
