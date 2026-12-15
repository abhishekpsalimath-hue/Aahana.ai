import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workspace = readFileSync(new URL("../app/assistant-workspace.jsx", import.meta.url), "utf8");
const environment = readFileSync(new URL("./aahana-universe-environment.jsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

test("Assistant Universe does not render zoom or reset controls", () => {
  assert.doesNotMatch(workspace, /aahana-universe-controls|aahana-universe-control|Zoom in|Zoom out|Reset view/);
});

test("Universe renderer has no obsolete zoom or reset event handler", () => {
  assert.doesNotMatch(environment, /aahana-universe-control|zoomIn|zoomOut|detail === "reset"/);
});

test("welcome slogan is placed immediately above the composer and dismisses after five seconds", () => {
  assert.match(workspace, /setTimeout\(\(\) => setShowWelcomeSlogan\(false\), 5000\)/);
  assert.match(workspace, /!messages\.length && showWelcomeSlogan/);
  assert.ok(workspace.indexOf("className=\"welcome-slogan\"") < workspace.indexOf("<form className=\"composer\""));
  assert.match(styles, /welcome-slogan-fade/);
});

test("Assistant astronaut companion remains mounted", () => {
  assert.match(workspace, /<AstronautCompanion variant="assistant"/);
});

test("opaque workspace top strip is removed and mobile navigation stays transparent", () => {
  assert.match(styles, /\.shell > \.main-panel > \.topbar\s*\{\s*display:\s*none/);
  assert.match(styles, /\.shell > \.sidebar\s*\{[\s\S]*?background:\s*transparent !important/);
});
