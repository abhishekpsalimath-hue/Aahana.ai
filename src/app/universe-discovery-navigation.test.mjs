import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workspace = readFileSync(new URL("./assistant-workspace.jsx", import.meta.url), "utf8");

test("Universe Lab is discoverable from desktop workspace navigation", () => {
  assert.match(
    workspace,
    /<a className="side-item muted" href="\/universe-lab" aria-label="Explore the Universe">✧ <span>Universe<\/span><\/a>/
  );
});

test("Universe Lab is discoverable from the compact mobile navigation", () => {
  assert.match(
    workspace,
    /<a className="mobile-history-toggle" href="\/universe-lab" aria-label="Explore the Universe">Universe<\/a>/
  );
});

test("Universe navigation points to the existing explorer route without changing Student Mode", () => {
  assert.match(workspace, /href="\/universe-lab"/);
  assert.match(workspace, /href="\/learn">✧ <span>Student Mode<\/span><\/a>/);
});
