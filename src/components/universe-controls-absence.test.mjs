import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workspace = readFileSync(new URL("../app/assistant-workspace.jsx", import.meta.url), "utf8");
const environment = readFileSync(new URL("./aahana-universe-environment.jsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

test("Assistant Universe does not render zoom, reset, or floating control UI", () => {
  assert.doesNotMatch(workspace, /aahana-universe-controls|aahana-universe-control|Zoom in|Zoom out|Reset view/i);
  assert.doesNotMatch(styles, /\\.aahana-universe-controls|\\.aahana-universe-selection/);
});

test("Universe renderer has no obsolete zoom or reset event listener", () => {
  assert.doesNotMatch(environment, /aahana-universe-control|zoomIn|zoomOut|detail === "reset"/);
});

test("welcome slogan remains above the composer and dismisses after five seconds", () => {
  assert.match(workspace, /setTimeout\\(\\(\\) => setShowWelcomeNudge\\(false\\), 5000\\)/);
  assert.match(workspace, /!messages\\.length && showWelcomeNudge[\\s\\S]*?Good ideas start somewhere/);
  assert.ok(workspace.indexOf("welcome-prompt-toast") < workspace.indexOf('<form className="composer"'));
});

test("Assistant astronaut companion remains mounted", () => {
  assert.match(workspace, /<AstronautCompanion variant="assistant"/);
});
