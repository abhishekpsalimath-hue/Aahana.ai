import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const route = readFileSync(new URL("./page.jsx", import.meta.url), "utf8");

test("Universe Lab route mounts the existing explorer instead of redirecting away", () => {
  assert.match(route, /import UniverseLab from ["']\.\/universe-lab["']/);
  assert.match(route, /return\s*<UniverseLab\s*\/>/);
  assert.doesNotMatch(route, /redirect\s*\(/);
});

test("Universe Lab remains dynamically rendered for the authenticated workspace", () => {
  assert.match(route, /export const dynamic = ["']force-dynamic["']/);
  assert.match(route, /export const revalidate = 0/);
});
