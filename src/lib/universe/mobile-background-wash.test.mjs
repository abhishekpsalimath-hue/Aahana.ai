import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const styles = await readFile(new URL("../../app/globals.css", import.meta.url), "utf8");

test("mobile Universe clears the actual nested space-background gradient", () => {
  const mobileRule = styles.match(/@media\s*\(max-width:\s*900px\)\s*\{[\s\S]*?\.shell\s*>\s*\.main-panel\s*>\s*\.space-background\s*\{([^}]*)\}/);
  assert.ok(mobileRule, "mobile override must target the real .main-panel > .space-background nesting");
  assert.match(mobileRule[1], /background:\s*transparent\s*!important/);
  assert.match(mobileRule[1], /background-color:\s*transparent\s*!important/);
});

test("mobile wash fix preserves the inner Universe scene layers", () => {
  assert.match(styles, /\.space-background\s*\{[^}]*background:\s*radial-gradient/s);
  assert.match(styles, /\.space-background\s*\.universe-webgl/);
  assert.match(styles, /\.space-background\s*\.universe-depth-stars/);
});
