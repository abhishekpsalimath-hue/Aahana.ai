import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const stylesheet = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");

test("Universe space layer does not paint an opaque dark wash", () => {
  const transparentSpaceBackgrounds = stylesheet.match(
    /\.space-background\s*\{\s*background:\s*transparent;\s*\}/g,
  ) || [];

  assert.equal(
    transparentSpaceBackgrounds.length,
    2,
    "desktop and mobile space-background overrides must both remain transparent",
  );
  assert.doesNotMatch(
    stylesheet,
    /\.space-background\s*\{[^}]*background:\s*radial-gradient\([^}]*\}\s*(?:@media|$)/s,
    "the Universe layer must not reintroduce an opaque radial background",
  );
});
