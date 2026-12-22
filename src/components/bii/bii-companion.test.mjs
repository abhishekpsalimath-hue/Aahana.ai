import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const component = readFileSync(new URL("./bii-companion.jsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("./bii-companion.module.css", import.meta.url), "utf8");

test("Bii exposes a direct, semantic route to its durable agent task workspace", () => {
  assert.match(component, /<a className=\{styles\.agentLink\} href="\/agent" aria-label="Open Bii agent tasks">Agent tasks<\/a>/);
});

test("Bii agent task shortcut remains keyboard-visible and visually distinct", () => {
  assert.match(styles, /\.agentLink:focus-visible\s*\{/);
  assert.match(styles, /\.agentLink:hover\s*\{/);
});
